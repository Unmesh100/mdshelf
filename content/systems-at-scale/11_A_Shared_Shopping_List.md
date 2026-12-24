# 11. A Shared Shopping List

Two people share a list. One is at home adding eggs, and the other is in a shop basement with no signal, ticking off milk. When the phone comes back online, both changes should survive. The app is small, but it raises one of the harder questions in the field: what do you do when two changes were made without knowing about each other?

Most designs in this book lean on a server to settle such questions, because the server sees every request and decides the order. Here that is not enough. A phone in a basement cannot ask the server anything, and nobody will accept "you cannot tick milk until you have signal". Each phone must accept changes on its own and agree with the others later.

## Questions to ask first

These are the questions from Chapter 1, Asking Better Questions, that matter here, with the answers assumed:

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| Who shares a list? | A household: 2 to 6 people with one to three devices each. Rarely a club of 50 | Each change goes to a handful of devices; one list fits easily on one machine |
| Must it work with no signal? | Yes, fully, for as long as needed: a week in a cottage with no reception | Every device keeps its own copy and a queue of changes; merging is unavoidable |
| What can people change? | Add, rename, set a quantity, tick, untick, delete, move | Changes are small and each touches one field of one item |
| How soon should others see a change? | Within 2 seconds when both are online | A live connection, not polling |
| May a change ever be lost? | Never silently. Two edits to the same field may clash; then one wins, the same one everywhere | A queue that survives restarts; a merge rule every device shares |
| Which clients? | Phones and a web page | The merge must be simple enough to write identically in several languages |

The second row shapes everything. Once a phone may be offline for a week, changes made in ignorance of each other are not an edge case. They are Saturday morning.

## Requirements

People create and share lists, change items online or not, and see each other's changes within seconds while online. The non-functional requirements carry the weight:

- **Convergence.** Any two devices that have received the same set of changes show the same list, whatever order the changes arrived in. This is called *strong eventual consistency*: not "the copies agree at every moment", but "copies that have heard the same news agree".
- **No silent loss.** Once the screen shows a change, it reaches the server eventually, even if the app is closed or a request fails halfway.
- **Instant on the phone.** Making a change never waits for the network.
- **Quick between phones.** When both are online, 95% of changes reach other members within 2 seconds.
- **Kind to batteries.** No polling in the background.

Editing long text together is out of scope; it returns near the end, because it shows where this design stops.

## Rough numbers

These figures are illustrative: plausible for a popular app, not taken from one. Chapter 2, Rough Numbers, explains the method.

| Quantity | Assumption | Result |
| --- | --- | --- |
| People active on a day | 6 million of 30 million accounts | |
| Changes per active person | 20 a day: adding through the week, ticking in the shop | 120 million a day |
| Average rate | 120,000,000 ÷ 86,400 | about 1,400 changes a second |
| Peak | Saturday morning, four times the average | about 5,600 a second |
| Size of one stored change | ids, field, value, stamp: about 150 bytes, 250 with indexes | 30 GB of log a day |
| Current state | 40 million lists, 60 items, 5 fields each, 60 bytes a field | 18 KB a list, 720 GB in all |
| Live connections at peak | 10% of the day's users at once | 600,000 |
| Connection servers | 50,000 mostly idle connections each, run at half that | 24 |

None of these numbers is frightening: a few thousand small writes a second suits a modest partitioned database. Compare Chapter 12, Backing Up Photos, where one day brings 150 TB. The difficulty here is agreement, not volume.

## The API

| Call | What it does |
| --- | --- |
| `POST /lists` | Create a list; returns its id |
| `POST /lists/{id}/invites` | Make an invitation link that expires in 7 days |
| `POST /invites/{code}/accept` | Join a list |
| `DELETE /lists/{id}/members/{user}` | Remove a member |
| `POST /lists/{id}/changes` | Send a batch of changes; returns the sequence number given to each |
| `GET /lists/{id}/changes?after=N&limit=500` | Changes numbered after N, oldest first, and whether more remain |
| `GET /lists/{id}/snapshot` | The whole merged list, and the number it is correct up to |
| `WS /live` | One connection per device; it names its lists and the last number it has for each, and the server pushes every new change |

A change on the wire:

```json
{
  "id": "tom-phone:318",
  "item": "i-4k9q",
  "field": "name",
  "value": "oat milk",
  "time": [1767001234567, 0],
  "device": "tom-phone"
}
```

The `id` is the device's name and a counter, unique without asking anyone. The item id is random and made on the phone, so an item can be created in a basement. The `time` is a stamp from the clock in Deep dive 3. Sending is *idempotent*, meaning that doing it twice has the same effect as once: the server recognises a change id it has seen and returns the number it gave before.

## Data model

The server keeps five tables in a relational database, for the reasons in Chapter 3, Choosing Where Data Lives:

```text
lists    (list_id, name, owner_id, latest_seq)
members  (list_id, user_id, role, joined_at)               key (list_id, user_id)
changes  (list_id, seq, change_id, item, field, value, time, device)
                                                           key (list_id, seq); unique (list_id, change_id)
fields   (list_id, item, field, value, time, device)       key (list_id, item, field)
cursors  (device_id, list_id, seen_seq, last_contact)      key (device_id, list_id)
```

`changes` is the numbered log of everything accepted; `fields` is the merged result, which a snapshot returns. Every key starts with `list_id`, so one list's rows sit together and the database can later be split by list, as Chapter 6, Splitting and Copying, describes. `cursors` records how far each device has read. The phone keeps its own `fields` table, a `pending` table of unsent changes, and per list the last number it has seen and its clock. The screen reads only from this local database.

## High-level design

![Phones send queued changes to API servers, which number and store them; a per-list channel lets connection servers push them to other phones](11-architecture.svg)
<p align="center">Figure 1: Changes flow from a phone's queue to the numbered log and out to the other phones</p>

Follow one tick through Figure 1:

1. Tom ticks milk. His phone writes the change into `fields` and into `pending` in one local transaction, then redraws: Chapter 3's outbox pattern, on a phone.
2. When there is a connection, the sync engine sends pending changes in a batch.
3. An API server checks that Tom is a member. For each change whose id is new, it takes the list's next sequence number, appends the change to `changes` and merges it into `fields`, in one transaction.
4. It replies with the numbers, and Tom's phone deletes those changes from `pending`.
5. It announces "list 81 has change 812" on the list's channel, and every connection server holding a socket for one of the list's devices pushes the change down it.
6. Priya's phone merges the change into its own `fields` and redraws.

Reading is one question: "give me everything after the last number I saw".

Live connections get their own servers, so the API can be deployed ten times a day without dropping every phone's socket. Handing out a list's numbers needs one writer at a time, which the row lock taken by `update lists set latest_seq = latest_seq + 1` provides; a busy list sees about one change a second, so nobody waits.

## Deep dive 1: Send changes, not whole lists

If each phone uploads its copy of the whole list, the last upload wins and the other person's work disappears:

| Time | Priya, online | Tom, in the basement | Server's copy |
| --- | --- | --- | --- |
| 09:50 | | Has milk, bread | milk, bread |
| 09:55 | | Ticks milk on his phone | milk, bread |
| 10:00 | Adds eggs; uploads milk, bread, eggs | | milk, bread, eggs |
| 10:05 | | Signal returns; uploads milk (ticked), bread | milk (ticked), bread |

The eggs are gone, and neither person did anything wrong. Uploading copies forces the server to choose between two lists, when the right answer combines both. A version check that refuses stale copies saves the eggs but makes Tom redo his tick, and offline every upload is stale. So send the individual changes instead: *add eggs*, *tick milk*. Changes to different items never get in each other's way.

Each phone keeps a queue of changes that have not been sent. It applies them to the screen at once and sends them when it can. The queue must survive the app being closed, which is why a change and its queue entry are written in one local transaction. Three more rules make it dependable. Every change carries an id, so after a lost reply the phone resends and the server returns the number it already gave. A change leaves the queue only once numbered. And changes to the same field can be squashed: if Tom renames milk three times in a tunnel, only the last rename matters.

## Deep dive 2: When the same item changes twice

Now one person ticks milk while the other renames it to "oat milk". Look at the item as a set of separate fields, each with its own version. The tick and the new name touch different fields, so both can be kept.

![Two copies of one item, field by field; the merged copy takes the newer stamp in each field](11-field-merge.svg)
<p align="center">Figure 2: Merging field by field keeps both people's work; only a change to the same field can clash</p>

A real clash needs a rule. For a shopping list, *the later change wins* is good enough. Two details make it dependable:

- Ties must be settled the same way everywhere, for example by comparing device names.
- A deleted item leaves a marker behind. Otherwise a phone that was offline will bring it back.

Each change carries a stamp: a time, and the name of the device that made it. Where the times come from is the next deep dive; for now they are numbers that grow.

### Python
```python
def merge(mine, theirs):
    """Each side maps (item, field) to (time, device, value). The newest wins."""
    result = dict(mine)
    for key, change in theirs.items():
        if key not in result or change[:2] > result[key][:2]:
            result[key] = change
    return result
```

### TypeScript
```typescript
type Change = { time: number; device: string; value: unknown };
type Fields = Record<string, Change>;

const newer = (a: Change, b: Change) => a.time > b.time || (a.time === b.time && a.device > b.device);

/** Each side maps "item/field" to its latest change. The newest wins. */
function merge(mine: Fields, theirs: Fields): Fields {
  const result = { ...mine };
  for (const [key, change] of Object.entries(theirs)) {
    if (!(key in result) || newer(change, result[key])) result[key] = change;
  }
  return result;
}
```

`change[:2]` is (time, device), and Python compares tuples element by element, so the time decides and the device settles a tie. Figure 2 as numbers, plus a real clash:

| Field | Starting value | Priya's change | Tom's change | Result on both phones |
| --- | --- | --- | --- | --- |
| name | milk (5, priya) | oat milk (9, priya) | | oat milk |
| ticked | false (5, priya) | | true (8, tom) | true |
| quantity | 1 (5, priya) | 2 (9, priya) | 3 (9, tom) | 3: equal times, and "tom" sorts after "priya" |

The last row is arbitrary, and that is fine. What matters is that every device makes the same arbitrary choice.

This merge has a pleasant property. It gives the same result in any order, and merging the same changes twice does no harm. It is *commutative* (A then B equals B then A), *associative* (how you group three merges does not matter) and *idempotent* (twice equals once). Phones hear news in different orders and sometimes twice, and these properties make that irrelevant. So the phones can sync in any sequence, as often as they like, and still end up equal. A data structure whose merge has all three properties is a *CRDT*, a conflict-free replicated data type, and a map of last-writer-wins fields is the simplest one.

A merge that ignores devices keeps whichever change arrived first on a tie, so two phones can disagree for ever; the randomised test later in this chapter catches that in about one run in five.

### Deleted items

Why keep a marker instead of removing the item? Suppose Priya deletes bread and the server removes its rows. Tom, offline, ticks bread. When his tick arrives, nothing stops it creating a fresh `ticked` field for an item with no name: a ghost row appears on everyone's list. With a marker, the delete is itself a field, `deleted = true`, and the tick merges harmlessly into an item that stays hidden.

Some apps let any later edit revive a deleted item, which suits shared documents, where losing an edit is worse than seeing a deleted thing again. For a shopping list, the delete should win unless someone restores the item, and that falls out of the field model for free. `deleted` is a field like any other, the screen hides items whose `deleted` is true, and "undo delete" sets it back to false with a new stamp.

```python
def visible_items(state):
    """Turn the field map into the list a person sees: deleted items left out, in position order."""
    items = {}
    for (item, field), (_, _, value) in state.items():
        items.setdefault(item, {"id": item})[field] = value
    shown = [fields for fields in items.values() if not fields.get("deleted")]
    return sorted(shown, key=lambda f: (f.get("pos") is None, f.get("pos") or "", f["id"]))
```

`visible_items` gathers each item's fields, drops deleted items, and sorts by the `pos` field from Deep dive 5, with unpositioned items last and the item id breaking ties.

## Deep dive 3: Whose clock?

"The later change wins" needs a meaning for *later*. Phone clocks drift, and people change them: a phone ten minutes fast wins every clash for ten minutes, and one set to 2031 wins until 2031. The server's clock on arrival is no better, since an offline phone cannot ask it.

Use a counter that moves forward instead: whenever a device sees a change, it sets its own counter to one more than the highest it has seen. A change made after seeing another will then always count as later. This is a *Lamport clock*: if Priya saw Tom's change before making her own, hers wins. What it does not do is order changes made apart by when they happened, as Figure 3 shows.

![Priya's Tuesday change and Tom's offline Wednesday change, judged by a counter and by a hybrid stamp](11-clock-trace.svg)
<p align="center">Figure 3: A counter lets Tuesday's change beat Wednesday's; a hybrid stamp follows real time</p>

Priya edits the list all week, so her counter is at 40 on Tuesday when she sets milk to 2. Tom went offline on Monday evening at 12, and on Wednesday he sets milk to 1, stamped 13. On Thursday he syncs, and 40 beats 13. Neither saw the other, so nothing is broken, but Tom calls it a bug.

A *hybrid logical clock* puts real time in front of the counter. Its stamp is a pair: milliseconds from the phone's clock, and a counter that counts only when the clock has not moved on. Tom's Wednesday stamp beats Priya's Tuesday one, as people expect. And because a device never issues a stamp lower than one it has seen, a change made after seeing another still always wins.

```python
class LamportClock:
    """A counter that only moves forward and always passes any stamp it has seen."""

    def __init__(self):
        self.count = 0

    def now(self):
        self.count += 1
        return self.count

    def observe(self, stamp):
        self.count = max(self.count, stamp)


class HybridClock:
    """Stamps of (milliseconds, counter): close to real time, and still later than anything seen."""

    def __init__(self, wall):
        self.wall = wall              # a function returning this device's time in milliseconds
        self.last = (0, 0)

    def now(self):
        ms = self.wall()
        if ms > self.last[0]:
            self.last = (ms, 0)
        else:
            self.last = (self.last[0], self.last[1] + 1)
        return self.last

    def observe(self, stamp):
        self.last = max(self.last, tuple(stamp))


def stamp_allowed(stamp, server_ms, ahead_ms=5 * 60 * 1000):
    """The server refuses stamps from a clock running far ahead; they would win every clash."""
    return stamp[0] <= server_ms + ahead_ms
```

`now` stamps a new change; `observe` is called for every change received. `HybridClock.now` uses the wall clock when it has moved past the last stamp, and otherwise bumps the counter, so with the clock stuck at 1,000 ms three changes get (1000, 0), (1000, 1) and (1000, 2). `observe` keeps the larger stamp, so the next `now` is larger still.

A hybrid clock still trusts phone clocks for changes made apart, so the server limits that trust. `stamp_allowed` refuses any stamp more than five minutes ahead of the server's clock, and the app asks the person to fix the time. As a bonus, 48 bits of milliseconds last nearly 9,000 years, so a stamp packs into one 64-bit integer with a 16-bit counter.

| Clock | A change made after seeing another wins? | Changes made apart ordered by real time? | Problems |
| --- | --- | --- | --- |
| Phone's wall clock | Not if clocks disagree | Roughly | A wrong clock wins or loses everything |
| Server's clock on arrival | Yes | No, by arrival | Cannot stamp offline; old offline work overwrites new |
| Lamport counter | Yes | No | Surprises like Figure 3 |
| Hybrid logical clock | Yes | Roughly | Needs a guard against clocks far ahead |
| Version vector: a counter per device | Yes, and it can tell "made apart" from "made after" | No | Grows with every device that ever edited |

A version vector earns its size only when the right answer to a clash is to ask a person, and nobody wants to be asked about milk.

## Deep dive 4: The server's part

The server gives each accepted change a sequence number within its list. A phone remembers the last number it saw and asks for everything after it. That one question covers the first load, a quick refresh and a week offline.

Why not ask for "changes stamped after X"? Because stamps decide who wins, not what you have seen. Tom's Wednesday change reaches the server on Thursday, after changes with later stamps have been delivered to Priya; asking by stamp, her phone would never fetch it. Sequence numbers are handed out on arrival, so "after 811" never skips a change. Stamps are for winning; numbers are for catching up.

Open lists keep a live connection to receive changes at once. If the connection drops, the same question fills the gap, so the live path never has to be perfect. Each pushed change carries its number, and a phone that has 805 and is pushed 807 knows it missed 806.

![A numbered server log; one phone notices a gap and asks for what it missed, another is sent to a snapshot](11-catch-up.svg)
<p align="center">Figure 4: The live path may lose messages; a numbered log lets every phone notice and catch up</p>

```python
class TooFarBehind(Exception):
    """The changes a device asked for have been compacted away; it must load a snapshot."""


class ListLog:
    """The server's copy of one list: every accepted change, numbered in order, and the merged state."""

    def __init__(self):
        self.log = []              # (seq, change), oldest first, with no gaps
        self.floor = 0             # changes numbered up to here have been compacted away
        self.latest = 0
        self.ids = {}              # change id -> seq, so a change sent twice is stored once
        self.state = {}

    def submit(self, changes):
        """Accept a batch from a device and return each change's sequence number."""
        seqs = []
        for change in changes:
            if change["id"] not in self.ids:
                self.latest += 1
                self.log.append((self.latest, change))
                self.ids[change["id"]] = self.latest
                key = (change["item"], change["field"])
                self.state = merge(self.state, {key: (change["time"], change["device"], change["value"])})
            seqs.append(self.ids[change["id"]])
        return seqs

    def since(self, after, limit=500):
        """Changes numbered after `after`, oldest first, and whether more remain."""
        if after < self.floor:
            raise TooFarBehind(after)
        start = after - self.floor
        return self.log[start:start + limit], start + limit < len(self.log)

    def snapshot(self):
        return dict(self.state), self.latest

    def compact(self, upto):
        """Forget the change records numbered up to `upto`. The merged state keeps their effect."""
        cut = max(0, min(upto, self.latest) - self.floor)
        for _, change in self.log[:cut]:
            del self.ids[change["id"]]
        self.log = self.log[cut:]
        self.floor += cut


class Device:
    """One phone's copy of a list: what it shows, its clock, and the changes it has not yet sent."""

    def __init__(self, name, clock):
        self.name = name
        self.clock = clock
        self.state = {}
        self.pending = []          # changes made here and not yet numbered by the server
        self.seen = 0              # highest sequence number applied from the server
        self.made = 0

    def edit(self, item, field, value):
        self.made += 1
        change = {"id": f"{self.name}:{self.made}", "item": item, "field": field,
                  "time": self.clock.now(), "device": self.name, "value": value}
        self.pending = [c for c in self.pending if (c["item"], c["field"]) != (item, field)]
        self.pending.append(change)
        self.apply(change)
        return change

    def apply(self, change):
        self.clock.observe(change["time"])
        key = (change["item"], change["field"])
        self.state = merge(self.state, {key: (change["time"], change["device"], change["value"])})

    def push(self, send, batch=50):
        """Send unsent changes. They leave the queue only after the server has numbered them."""
        while self.pending:
            sending = self.pending[:batch]
            send(sending)                       # may raise; then the same changes go next time
            del self.pending[:len(sending)]

    def pull(self, server):
        """Fetch every change after the last one seen, or a snapshot if those are gone."""
        try:
            more = True
            while more:
                page, more = server.since(self.seen)
                for seq, change in page:
                    self.apply(change)
                    self.seen = seq
        except TooFarBehind:
            self.state, self.seen = server.snapshot()
            for change in self.pending:         # unsent work survives the reload
                self.apply(change)
            for (_, _), (time, _, _) in self.state.items():
                self.clock.observe(time)

    def receive(self, seq, change):
        """A change pushed over the live connection. False means a gap: call pull() to fill it."""
        if seq <= self.seen:
            return True                         # already have it
        if seq > self.seen + 1:
            return False
        self.apply(change)
        self.seen = seq
        return True
```

`ListLog` is one list's share of the server's tables, in memory for clarity. `submit` numbers each new change id and merges it; a repeat gets its old number back. Numbers have no gaps, so `since` turns one straight into a position in the log, and refuses anything below the floor that `compact` leaves.

`Device` mirrors it. `edit` stamps a change, squashes any unsent change to the same field, queues it and applies it. `push` removes changes only after `send` returns. `pull` reads pages until none remain; if the server has compacted past `seen`, it loads a snapshot, reapplies its unsent changes and raises its clock past every stamp it now holds. A phone gets its own changes back through `pull`, and merging them again does nothing. `receive` ignores repeats and reports anything beyond the next number as a gap.

The basement story through these classes:

| Step | Tom's phone | Server | Priya's phone |
| --- | --- | --- | --- |
| Both online | seen 4 | latest 4 | seen 4 |
| Tom goes underground, ticks milk | pending: tick | latest 4 | seen 4 |
| Priya adds eggs | pending: tick | numbers it 5 | `receive(5)`: seen 5 |
| Tom's signal returns; `push` | reply lost; tick still pending | numbers the tick 6 | `receive(6)`: seen 6 |
| Tom's `push` again | pending empty | id known; answers 6 | |
| Tom's `pull` | applies 5 and 6; seen 6 | | |

Both phones end with eggs and ticked milk. The lost reply cost one repeated request and no harm. How the live path itself is built is a trade:

| Way to hear about changes | Delay | Cost |
| --- | --- | --- |
| Poll every 10 seconds | 5 s on average | 60,000 requests a second at peak, nearly all "nothing new" |
| Long polling: the server holds each request until there is news | Under a second | A reconnect after every answer |
| One WebSocket per device | Under a second | One idle connection per open app: the choice here |
| The phone system's push notifications | Seconds, not guaranteed | Rate-limited; for apps in the background only |

## Deep dive 5: Keeping items in order

People drag items into shop order: vegetables, then dairy, then the freezer. Two people may drag at once, offline. How should the order be stored?

| Approach | How a move is recorded | What goes wrong |
| --- | --- | --- |
| Index numbers 1, 2, 3 | Renumber the items between the old and new places | Two moves made apart rewrite the same numbers; items swap or duplicate |
| Each item points at the one before it | Change one or two pointers | Two items inserted after the same item clash |
| A position that is a fraction | Change the moved item's position only | Positions grow longer, slowly |
| No manual order: sort by aisle | Nothing to record | A product decision; worth asking about first |

A fractional position turns a move into an ordinary change of one field, `pos`, which merges like any other. Write the fraction's digits as a string: "5" means 0.5 and "75" means 0.75, and between "5" and "6" lies "55". Text order then matches number order, as long as no position ends in 0.

```python
def between(before=None, after=None):
    """A position that sorts strictly between two others; None stands for either end of the list.

    Positions are decimal fractions written without the "0.": "5" is 0.5 and "75" is 0.75.
    None ends in 0, so there is always room for another position between any two.
    """
    for p in (before, after):
        if p is not None and not (p.isdigit() and p[-1] != "0"):
            raise ValueError(f"bad position {p!r}")
    if before is not None and after is not None and not before < after:
        raise ValueError(f"{before!r} must sort before {after!r}")
    if after is None and before is not None:          # at the end: step the last digit up
        return before[:-1] + str(int(before[-1]) + 1) if before[-1] != "9" else before + "1"
    if before is None and after is not None:          # at the start: step the last digit down
        return after[:-1] + str(int(after[-1]) - 1) if after[-1] != "1" else after[:-1] + "09"
    lo, hi, out, i = before or "", after, "", 0
    while True:
        low = int(lo[i]) if i < len(lo) else 0
        high = int(hi[i]) if hi is not None else 10
        if high - low > 1:
            return out + str((low + high) // 2)
        out += str(low)
        if high - low == 1:
            hi = None                                 # anything longer that starts with `out` is below `after`
        i += 1
```

Adding at the end is the commonest move, so it has a short path: step the last digit up, or add a digit when it is already 9. Adding at the start mirrors it. Between two positions, the loop walks both digit by digit, treating missing digits of `before` as 0 and a missing `after` as 10. Where the digits differ by two or more, the midpoint digit fits and the answer is complete. Where they differ by one, any continuation of `before`'s digit is already below `after`, so `after` stops mattering.

| Call | Walk | Result |
| --- | --- | --- |
| `between("5", "6")` | 5 and 6 differ by one; then 0 and 10 | "55" |
| `between("5", "51")` | 5 and 5 equal; 0 and 1 differ by one; then 0 and 10 | "505" |
| `between("9")` | at the end, last digit already 9 | "91" |
| `between(None, "1")` | at the start, last digit 1 | "09" |

Positions grow slowly: sixty items added at the end reach eight digits.

Now the original puzzle. Two people drag the same item to different places: two changes to one `pos` field, so the later stamp wins and the item ends in one place everywhere. Two people add different items into the same gap while offline: both may get the same position, the item id breaks the tie, and both appear in the same order on every phone. If each adds three items to one gap, their items may interleave. In text that would be gibberish; on a shopping list nobody notices.

## Deep dive 6: How long to remember

The numbered log and the deletion markers both pile up, and are forgotten on different rules.

The log is only for catching up. After 30 days, `compact` drops old records while the merged `fields` keep their effect. A phone asking for numbers below the floor gets `TooFarBehind`, loads an 18 KB snapshot and reapplies its unsent changes on top. That is safe because merging is idempotent: if the snapshot already holds some of those changes, applying them again does nothing. Thirty days of log is about 900 GB.

Markers are harder, because forgetting one too early resurrects the item. A marker must outlive every copy that might still send a change for the item. Waiting until every device has read past the delete, using `cursors`, fails because a phone lost down the back of a sofa never reads again. So add a time limit: forget markers after 90 days, and refuse any change stamped earlier than that. A phone back from a long absence loads a snapshot and, after asking "These 3 changes were made in March. Apply them now?", sends them with new stamps. Only hybrid stamps make this possible; nobody can say which Lamport counter is "90 days old".

```python
def forget_deleted(state, horizon):
    """Drop every field of items deleted before `horizon`, the oldest stamp a device may still send."""
    gone = {item for (item, field), (time, _, value) in state.items()
            if field == "deleted" and value and time < horizon}
    return {key: change for key, change in state.items() if key[0] not in gone}
```

A marker and the fields it hides take about 300 bytes. A busy household deletes about 1,000 items a year: 300 KB a list against 18 KB of live items, and if every one of 40 million lists were that busy, 12 TB a year of things nobody can see.

| Thing kept | Kept for | Afterwards |
| --- | --- | --- |
| Unsent changes on a phone | Until the server numbers them | Gone from the queue |
| Numbered log on the server | 30 days | A far-behind phone loads a snapshot |
| Deletion markers | 90 days by stamp | Older changes are refused; the phone re-stamps them after asking |

## Is this enough for a document editor?

No. "The later change wins" would throw away sentences when two people type in the same paragraph. Text needs a method that merges at the level of letters: a sequence CRDT, which gives every letter its own id and position and keeps runs of typing from interleaving, or operational transformation, where a server adjusts each edit against the edits it crossed. Counting is another case. If Priya and Tom each add a box of eggs offline, last-writer-wins on `quantity` gives one box, not two; a *counter CRDT* keeps a total per device and shows their sum. Match the machinery to what a lost change would cost.

## When things go wrong

| Failure | What happens | Recovery |
| --- | --- | --- |
| The app is killed after showing a change | The change is in `pending`, written with it | Sent at the next launch |
| The request arrives, the reply is lost | The phone sends the change again | The server knows the id and returns the same number |
| A live message or connection server is lost | A gap, or a dead socket | Ask "after N" on the next push or reconnect |
| A phone's clock is hours ahead | Its stamps would win every clash | Refused by `stamp_allowed`; the person is asked to fix the time |
| A phone was away longer than the log | `TooFarBehind` | Snapshot, then its own unsent changes on top |
| The partition holding some lists is down | Those lists cannot sync | Phones carry on locally; queues grow; nothing is lost |
| A bug makes copies differ | Nobody notices | The digest check below finds it; the phone reloads a snapshot |

Merging bugs hide from hand-written tests, because they need unlucky orderings. A randomised test finds them: phones make random edits, go on and offline, lose requests and replies, fall behind compaction, and at the end every copy must equal the server's.

```python
import hashlib
import json
import random


def state_digest(state):
    """A short fingerprint of a merged list. Two copies with the same changes give the same digest."""
    rows = sorted([item, field, list(change)] for (item, field), change in state.items())
    text = json.dumps(rows, separators=(",", ":"), sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def simulate(seed, devices=3, steps=300):
    """Random edits, dropped requests, lost replies and gaps. True if every copy ends up the same."""
    rnd = random.Random(seed)
    server = ListLog()
    phones = [Device(f"p{n}", LamportClock()) for n in range(devices)]
    online = [True] * devices

    def flaky_send(batch):
        if rnd.random() < 0.2:
            raise ConnectionError("request lost")
        server.submit(batch)
        if rnd.random() < 0.2:
            raise ConnectionError("reply lost")      # stored, but the phone does not know

    for _ in range(steps):
        n = rnd.randrange(devices)
        phone = phones[n]
        roll = rnd.random()
        if roll < 0.5:
            item = f"i{rnd.randrange(6)}"
            field, value = rnd.choice([("name", rnd.choice(["milk", "eggs", "oat milk"])),
                                       ("ticked", rnd.random() < 0.5), ("deleted", rnd.random() < 0.3)])
            phone.edit(item, field, value)
        elif roll < 0.6:
            online[n] = not online[n]
        elif online[n]:
            try:
                phone.push(flaky_send)
            except ConnectionError:
                pass
            phone.pull(server)
        if rnd.random() < 0.05:
            server.compact(server.latest - rnd.randrange(5))
    for phone in phones:                             # everyone comes back online at the end
        while phone.pending:
            try:
                phone.push(flaky_send)
            except ConnectionError:
                pass
    for phone in phones:
        phone.pull(server)
    digests = {state_digest(p.state) for p in phones} | {state_digest(server.state)}
    return len(digests) == 1
```

`state_digest` writes the state in a fixed order as compact JSON and hashes it, so a phone written in Swift or Kotlin can produce the same digest. `simulate` uses only six items so that clashes are frequent, loses a fifth of requests and a fifth of replies, and compacts often enough that phones regularly take the snapshot path. With this chapter's `merge`, every seed converges. Swap in a merge that compares only times, and about one seed in five ends with copies that differ. A few hundred seeds in a test suite leave such bugs nowhere to hide.

## From one household to millions

| Stage | Numbers | Design |
| --- | --- | --- |
| Friends and family | 1,000 lists | One server and one database; open apps poll every 15 seconds |
| A real product | 1 million daily users, about 1,000 changes a second at peak | Separate connection servers with WebSockets; a channel per list; a standby database |
| Large | 6 million daily users, 5,600 changes a second, 600,000 sockets | The database split by list id; about 24 connection servers; several regions; compaction and marker clean-up as background jobs |

The data model never changes. Every key starts with the list id, so growing means adding partitions, not redesigning.

## Monitoring

| Measure | Why | Alarm when |
| --- | --- | --- |
| Time from accepting a change to delivering it to other online devices | The 2-second promise | p95 above 2 s |
| Age of the oldest unsent change, reported by phones | A phone that cannot send is otherwise invisible | Rising for one app version |
| Repeats found by change id | Lost replies, retry storms | A sudden jump |
| Snapshots loaded per hour | Whether the log window fits | Rising steadily |
| Stamps refused as too far ahead | Clock trouble | Concentrated in one device model |
| Digest mismatches | Copies that should agree and do not | Above zero |

The digest check is the most valuable line. A phone with nothing unsent reports its digest and its `seen` number; if the list has not moved on, the server compares. Most lists are quiet, so millions of comparisons happen a day, and any mismatch is a merging bug caught in the field.

## What to say in an interview

Start from offline: "Phones accept changes with no signal, so each keeps a copy and a queue, and every copy needs the same merge rule." Then cover changes not copies, field-wise last-writer-wins with a tie-break, hybrid stamps, and a per-list numbered log. Say why the merge is safe, and name the costs: markers, compaction, and no merging of text.

## Questions an interviewer may ask you

**Two people add "milk" while offline. What happens?**
Two items called milk appear, because each phone made its own item id. Either accept that and offer to merge duplicates, or derive the item id from the list id and the normalised name, so both adds become one item and merge field by field. The second is neater but rules out two separate milk entries, one for the cake and one for tea.

**Can the list be end-to-end encrypted?**
Yes, easily. The server merges using ids, field names and stamps, never values, so phones can encrypt values with a key the members share. Server features that read values are lost.

**How does undo work?**
As a new change that sets the field back, with a fresh stamp. If someone else changed the field since, that would overwrite their work, so the phone first checks that the field still holds its own change; if not, it says "Priya has changed this since".

**What if a list had 5,000 members, for a school fair?**
Each change now goes to thousands of devices, so fan-out is the cost. Batch deliveries, limit how often each member may write, and consider letting only organisers edit. Per-list numbering still works, since even a busy list sees only a few changes a second.

## Exercises

1. Two people drag the same item to different positions while offline. What should happen?
2. How long should you keep the markers for deleted items?
3. Three phones hold `name` for item i9 as ("tea", 4, "ann"), ("coffee", 6, "bob") and ("cocoa", 6, "amy"), written as (value, time, device). What does every phone show after syncing?
4. Ann's phone clock is three hours slow, and she uses hybrid stamps. What happens to her changes?
5. Work out `between("7", "71")` and `between("7", "8")`.

### Answers

**1.** Each drag changes the item's `pos` field, so the later stamp wins and the item sits in one place everywhere. A kind app briefly highlights an item whose move lost.

**2.** Until no copy can still send a change for the deleted item. Track how far each device has read, and since lost phones never catch up, add a time limit, 90 days here: refuse changes stamped before it, and let a long-absent phone reload and re-stamp its unsent changes after asking.

**3.** "coffee". Time 6 beats 4, and between the two at 6, "bob" sorts after "amy". Every phone compares the same stamps, so every phone agrees.

**4.** Changes she makes after seeing others still win, because `observe` lifts her clock past every stamp she has seen. Against changes she has not seen, her stamps look three hours old and tend to lose. A slow clock hurts only its owner, so the guard ignores it.

**5.** `between("7", "71")`: 7 and 7 are equal; 0 and 1 differ by one, giving "70" with `after` dropped; then 0 and 10 give "705". As fractions, 0.7 < 0.705 < 0.71. `between("7", "8")` gives "75".

## Summary

A shared list must accept changes on phones that cannot reach anyone, then make every copy agree. Send changes, not copies, from a queue that survives restarts, with ids that make resending safe. Merge field by field, newest stamp first with a fixed tie-break, so order and repeats stop mattering. Stamp with a hybrid clock, and refuse clocks far ahead. Number changes per list, so "everything after N" catches up any phone. Store order as fractional positions, keep deletions as markers, and forget old log entries and markers on separate rules. Check convergence with randomised tests and digests. Text needs letter-level merging, and counts need counters.
