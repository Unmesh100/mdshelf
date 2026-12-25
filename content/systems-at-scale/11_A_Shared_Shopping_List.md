# 11. A Shared Shopping List

Two people share a list. One is at home adding eggs, and the other is in a shop basement with no signal, ticking off milk. When the phone comes back online, both changes should survive. The app is small, but it raises one of the harder questions in the field: what do you do when two changes were made without knowing about each other?

Most designs in this book lean on a server to settle such questions, because the server sees every request and decides the order. Here that is not enough. A phone in a basement cannot ask the server anything, and nobody will accept "you cannot tick milk until you have signal". Each phone must accept changes on its own and agree with the others later.

Priya and Tom will do most of the shopping in this chapter, with Tom's mother Jean on the same list. They, their lists, the incidents and all the traffic figures and prices are invented. Output shown from code is real: it comes from running the listings printed here.

## How to read this chapter

This is one design from first question to ten times the size. Chapters 1 to 7 explain the tools, and Chapter 4 of *Apps in Your Pocket*, Working Without a Signal, covers the inside of an offline app: its outbox, its crashes and its sync screen. Here the subject is the whole system, in which several people and devices must end up with one list.

| Stretch | From | What you take away |
| --- | --- | --- |
| The brief | "Questions to ask first" to "High-level design" | Requirements, sizes, an API and tables that run |
| Agreeing | "Send changes, not whole lists" to "Two people in one sentence" | A merge rule, its proof, and five places where a correct merge gives a wrong list |
| The server | "The server's part" to "One Saturday, played through" | Numbering, live updates, forgetting, restoring, sharing and privacy |
| Judgement | "When things go wrong" to "Three neighbours" | Tests that find merging bugs, rejected designs, incidents, costs, growth |
| Practice | The mock interview, questions and exercises | Saying it aloud |

For a first reading, take the brief, then "When the same item changes twice", "Whose clock?", "The server's part" and "How long to remember". That is the design. The rest is what a team learns in its first two years. The night before an interview, read the mock interview, the questions and "Two designs turned down", and work exercises 3, 6, 8 and 11 on paper.

## Questions to ask first

The brief is one line long: "a shopping list that a household can share". The engineer has forty minutes with Hannah, who runs the product, and has read Chapter 1, Asking Better Questions.

> **Engineer:** Who shares a list?
>
> **Hannah:** A household. Two people, usually. Four or five if there are teenagers. Somebody will use it for a scout camp.
>
> **Engineer:** Where are they when they use it?
>
> **Hannah:** On the sofa when they add things. In the shop when they tick things. Half the shops I know have no signal at the back by the dairy.
>
> **Engineer:** So it has to work with no signal. For how long? A minute, or a week?
>
> **Hannah:** Does it matter?
>
> **Engineer:** A minute I can hide with a spinner. After a week, two people have been changing the same list without hearing from each other, and I have to combine two weeks' worth of work.
>
> **Hannah:** We went to a cottage in August with no reception for eight days. I'd expect it to work there.
>
> **Engineer:** Say Tom renames "milk" to "oat milk" and Priya renames it to "whole milk", both without signal. What should the list say afterwards?
>
> **Hannah:** The later one, I suppose. Don't ask them. Nobody wants a dialogue box about milk.
>
> **Engineer:** And if Tom buys milk in one shop while Priya buys milk in another?
>
> **Hannah:** Can you stop that?
>
> **Engineer:** Not while either of them has no signal. When both have one, Priya sees the tick within a second or two.
>
> **Hannah:** Then that's what we promise.
>
> **Engineer:** Last one. Tom moves out. Priya removes him from the list on Tuesday, while his phone is off. On Wednesday it comes on, with nine changes he made on Monday. Do we take them?
>
> **Hannah:** Oh. I don't know. Is that a real case?
>
> **Engineer:** With 30 million people, it happens every hour.

Three of those answers decide the design. "Eight days" makes merging unavoidable. "Don't ask them" means that a program must settle every clash, and the same way on every phone. And the double milk is a promise *not* made: the engineer has said plainly what no design can do. The question about Tom gets its own section, "Joining, leaving and being removed".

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

People create and share lists, change items online or not, and see each other's changes within seconds while online. The other requirements carry the weight, and each is written so that a test can fail it:

| Requirement | Meaning | How it is tested |
| --- | --- | --- |
| Convergence | Any two devices that have received the same set of changes show the same list, whatever order the changes arrived in | Random histories on simulated phones; digests compared in the field |
| No silent loss | Once the screen shows a change, it reaches the server eventually, even if the app is closed or a request fails halfway | Kill the app and drop replies at every step |
| Instant on the phone | Making a change never waits for the network | Every action works with the radio off |
| Quick between phones | When both are online, 95% of changes reach other members within 2 seconds | Two robot phones on one list, all day |
| Kind to batteries | No polling in the background | Count wake-ups in a night |
| My own work stays | A phone always shows the changes its owner made and has not yet sent | A check after every step of the random test |

The first is called *strong eventual consistency*. It does not say that the copies agree at every moment. It says that copies which have heard the same news agree, with no vote and no waiting. The name and a precise definition come from Shapiro, Preguiça, Baquero and Zawirski (2011).

The last row was added late, after a fault that the first row could not see. "When things go wrong" tells how.

Editing long text together is out of scope. It returns in "Two people in one sentence", because it shows where this design stops.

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
| Openings of the app | 5 a day each, 7 minutes long on average, because the phone lies open in the trolley | 30 million a day; 1,400 a second at peak |
| Live connections at peak | 10% of the day's users at once | 600,000 |
| Connection servers | 50,000 mostly idle connections each, run at half that | 24 |
| Deliveries | Each change goes to 1.2 other listening devices on average | 6,700 pushes a second at peak |

Two of these rows check each other. By Little's law, 30 million openings a day of 7 minutes each keep $30{,}000{,}000 \times 7 / 1{,}440 \approx 146{,}000$ people connected on average, and four times that at peak is 583,000. The guess of 10% was sound.

None of these numbers is frightening: a few thousand small writes a second suits a modest partitioned database. Compare Chapter 12, Backing Up Photos, where one day brings 150 TB. The difficulty here is agreement, not volume.

One line deserves a second look. At the peak there are 5,600 changes a second, and 1,400 people a second open the app and ask what is new on each of their lists. With three lists each, that is 4,200 questions a second, and for most of them the answer is "nothing". So the commonest request in the whole system is a question whose answer is no. It should cost one small lookup and no more, and that is why the design below keeps the number of the latest change on the list's own row.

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

The `id` is the device's name and a counter, unique without asking anyone. The item id is random and made on the phone, so an item can be created in a basement. The `time` is a stamp from the clock in "Whose clock?". Sending is *idempotent*, meaning that doing it twice has the same effect as once: the server recognises a change id it has seen and returns the number it gave before.

A batch holds changes made hours apart, and one bad change must not hold up the good ones behind it. So the reply answers each change separately:

```json
{
  "epoch": 1,
  "answers": [
    {"id": "tom-phone:318", "seq": 812},
    {"id": "tom-phone:319", "refused": "clock_ahead"},
    {"id": "tom-phone:320", "seq": 813}
  ]
}
```

`seq` is the change's number in this list's log. `epoch` is explained in "The server that went back in time". A phone does something different for each refusal, so each has a name:

| Answer | Meaning | What the phone does |
| --- | --- | --- |
| `seq` | Stored, now or on an earlier attempt | Takes the change out of its queue |
| `clock_ahead` | The stamp is more than 5 minutes in the future | Asks the person to set the clock, stamps the change again, resends |
| `too_old` | Stamped more than 90 days ago | Loads a snapshot, asks "Apply these 3 changes from March?", stamps them again |
| `id_reused` | A different change already has this id | Takes a new device name: this phone was copied from a backup |
| HTTP 404 for the whole batch | No such list, or you are not a member | Stops sending, keeps a private copy, says so |
| HTTP 409 with a new `epoch` | The server was restored from a backup | Follows "The server that went back in time" |
| HTTP 429 or 503 | Too many requests, or trouble | Waits as `Retry-After` says; the changes stay queued |

Look at the 404. The server knows the difference between a list that does not exist and one you may not see, and it does not tell. Otherwise anybody could test list ids for existence. The same goes for `id_reused`: without it, a phone restored from last week's backup would count from 312 again, and the server would take seven new changes for repeats of old ones and throw them away with a friendly answer.

What is missing from the API is as telling as what is there. There is no `PUT /lists/{id}` that replaces a list, and no `DELETE` for an item. Everything that happens to an item is a change to one of its fields.

## Data model

The server keeps six tables in a relational database, for the reasons in Chapter 3, Choosing Where Data Lives. Here they are in SQLite's dialect, so that the listing runs on your own machine. PostgreSQL needs few alterations.

```python
import sqlite3

SCHEMA = """
create table lists   (list_id text primary key, name text not null, epoch integer not null default 1,
                      latest_seq integer not null default 0, floor integer not null default 0);
create table members (list_id text not null references lists, user_id text not null,
                      role text not null check (role in ('owner', 'member')), joined_at integer not null,
                      primary key (list_id, user_id)) without rowid;
create index members_by_user on members (user_id);
create table changes (list_id text not null, seq integer not null, change_id text not null, item text not null,
                      field text not null, value text not null, stamp text not null, by_user text not null,
                      primary key (list_id, seq), unique (list_id, change_id)) without rowid;
create table fields  (list_id text not null, item text not null, field text not null, value text not null,
                      stamp text not null, primary key (list_id, item, field)) without rowid;
create table cursors (list_id text not null, device_id text not null, seen_seq integer not null,
                      last_contact integer not null, primary key (list_id, device_id)) without rowid;
create table invites (code_hash text primary key, list_id text not null, made_by text not null,
                      expires_at integer not null, uses_left integer not null) without rowid;
"""
```

`changes` is the numbered log of everything accepted; `fields` is the merged result, which a snapshot returns. Every key except the invitation's starts with `list_id`, so one list's rows sit together and the database can later be split by list, as Chapter 6, Splitting and Copying, describes. `cursors` records how far each device has read. The phone keeps its own `fields` table, a `pending` table of unsent changes, and per list the last number it has seen and its clock. The screen reads only from this local database.

Each index exists for a question. The right-hand column is what SQLite prints for `explain query plan`, shortened:

| Question | Asked | Answered by |
| --- | --- | --- |
| Changes after N, in order | On every opening | `changes` by key: `list_id=? and seq>?` |
| Have I seen this change id? | For every change sent | The unique index, without touching the table |
| Is this person a member? | On every request | `members` by key |
| Which lists is Tom on? | At sign-in | `members_by_user`, without touching the table |
| The whole merged list | First load, or far behind | `fields` by key: `list_id=?` |
| Who has read past the delete? | Nightly clean-up | `cursors` by key: `list_id=?` |

No row is ever looked up by item name, by value or by stamp across lists, so there are no indexes for those. An index nobody asks costs a write on every change.

### One column for the stamp

On the wire a stamp is two numbers and a device name. In the tables it is one piece of text, made so that its alphabetical order *is* the merge order.

#### Python
```python
def stamp_text(ms, count, device):
    """A stamp as text whose alphabetical order is the merge order: time first, then counter, then device."""
    if not (0 <= ms < 2 ** 48 and 0 <= count < 2 ** 16):
        raise ValueError(f"does not fit: {ms}, {count}")
    return f"{ms:012x}-{count:04x}-{device}"
```

#### TypeScript
```typescript
/** A stamp as text whose alphabetical order is the merge order: time first, then counter, then device. */
function stampText(ms: number, count: number, device: string): string {
  if (!(ms >= 0 && ms < 2 ** 48 && count >= 0 && count < 2 ** 16)) throw new RangeError(`does not fit: ${ms}, ${count}`);
  return `${ms.toString(16).padStart(12, "0")}-${count.toString(16).padStart(4, "0")}-${device}`;
}
```

`stamp_text(1767001234567, 0, "tom-phone")` is `019b697b1c87-0000-tom-phone`. The fixed width does the work: "9" sorts after "10" as text, but "09" does not. As 48 bits of milliseconds last nearly 9,000 years, twelve hexadecimal digits are enough.

Text has a trap of its own, and the merge depends on avoiding it. Databases can sort text the way people expect, with "Tom" beside "tom" and "é" beside "e", and which way they do it depends on a setting. PostgreSQL uses the locale chosen when the database was created, unless a column says otherwise. A phone's `>` compares raw codes. If the two disagree about which of two device names comes first, the server and the phone pick different winners in a tie, and neither notices. So declare the column `collate "C"` in PostgreSQL, which compares bytes. SQLite does that by default. And keep device names to small letters, digits and hyphens, where every method agrees.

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

Notice where the thinking is. The same merge rule runs in three places: on Tom's phone, in the server's `fields` table and on Priya's phone. The server's copy is a convenience for snapshots. If it vanished, any phone's copy would be as good, and "The server that went back in time" makes use of that.

## Send changes, not whole lists

If each phone uploads its copy of the whole list, the last upload wins and the other person's work disappears:

| Time | Priya, online | Tom, in the basement | Server's copy |
| --- | --- | --- | --- |
| 09:50 | | Has milk, bread | milk, bread |
| 09:55 | | Ticks milk on his phone | milk, bread |
| 10:00 | Adds eggs; uploads milk, bread, eggs | | milk, bread, eggs |
| 10:05 | | Signal returns; uploads milk (ticked), bread | milk (ticked), bread |

The eggs are gone, and neither person did anything wrong. Uploading copies forces the server to choose between two lists, when the right answer combines both. A version check that refuses stale copies saves the eggs but makes Tom redo his tick, and offline every upload is stale. So send the individual changes instead: *add eggs*, *tick milk*. Changes to different items never get in each other's way.

Each phone keeps a queue of changes that have not been sent. It applies them to the screen at once and sends them when it can. The queue must survive the app being closed, which is why a change and its queue entry are written in one local transaction. Three more rules make it dependable. Every change carries an id, so after a lost reply the phone resends and the server returns the number it already gave. A change leaves the queue only once numbered. And changes to the same field can be squashed: if Tom renames milk three times in a tunnel, only the last rename matters.

What about a change that touches two things at once, such as dragging an item to another list? There is no transaction across two lists, and there cannot be one offline. Moving bread from "Home" to "Cottage" is a delete in one list and an add in the other, and for a moment, or for a week, one of the two may have arrived without the other. Send the add first. Bread on two lists is a small nuisance. Bread on neither is a lost change.

## When the same item changes twice

Now one person ticks milk while the other renames it to "oat milk". Look at the item as a set of separate fields, each with its own version. The tick and the new name touch different fields, so both can be kept.

![Two copies of one item, field by field; the merged copy takes the newer stamp in each field](11-field-merge.svg)
<p align="center">Figure 2: Merging field by field keeps both people's work; only a change to the same field can clash</p>

A real clash needs a rule. For a shopping list, *the later change wins* is good enough. Two details make it dependable:

- Ties must be settled the same way everywhere, for example by comparing device names.
- A deleted item leaves a marker behind. Otherwise a phone that was offline will bring it back.

Each change carries a stamp: a time, and the name of the device that made it. Where the times come from is the subject of "Whose clock?"; for now they are numbers that grow.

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

### Why the phones cannot end up different

Take one field. Every change ever made to it has a stamp, and stamps are in a strict order: of two different stamps, one is always the larger. Whatever a phone has received so far, `merge` keeps the change with the largest stamp among them. So a phone's value for the field is simply *the maximum of the set of changes it has heard*.

A maximum does not care how you look for it. Take the numbers 4, 9 and 2 in any order, in any groups, and count the 9 twice if you like: the answer is 9. That one sentence contains all three properties that the textbooks ask for. The merge is *commutative* (A then B equals B then A), *associative* (how you group three merges does not matter) and *idempotent* (twice equals once). Two phones that have heard the same set of changes hold the same maximum in every field, which is what the requirement asked. A data structure whose merge has these properties is a *CRDT*, a conflict-free replicated data type, and a map of last-writer-wins fields is among the simplest.

The argument leans on two things, and it is worth breaking each.

*Any two different changes have different stamps.* Suppose the merge compared times only. Then two changes at time 9 are equal, neither is the maximum, and each phone keeps whichever it met first. Priya's says 2 and Tom's says 3, for ever, because no later message will ever change it. The device name rules this out between phones. Within one phone, the clock must never give the same stamp twice, even after a restart, so its last stamp is saved in the same transaction as the change.

*Every copy uses the same order.* A server that sorts device names by a different alphabet, or a web page that rounds the times, has a merge with all three properties and still ends up with a different maximum. The first incident in this chapter is of that kind.

If you would rather see it than believe it: the tests for this chapter take seven changes, four of them to one field, and apply them in all 5,040 orders. They give one result.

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

`visible_items` gathers each item's fields, drops deleted items, and sorts by the `pos` field from "Keeping items in order", with unpositioned items last and the item id breaking ties.

An item can also be *incomplete*. The changes that create it, its name, its quantity and its position, are separate, and a phone may be shown the item between the first and the last. Two small rules keep the screen calm: the creating changes always travel in one batch, and an item without a name is not drawn.

## A clean merge that is still wrong

The proof says that all phones agree. It does not say that what they agree on makes sense. Here are three merges without a single clash.

**Two grams of flour.** An early version kept the number and the unit in separate fields. The list says 1 kg of flour. At 09:00 Tom, without signal, changes it to 750 g for a cake. At 09:05 Priya makes it 2 kg.

| Field | Start | Tom, 09:00 | Priya, 09:05 | Merged |
| --- | --- | --- | --- | --- |
| number | 1 | 750 | 2 | 2 |
| unit | kg | g | | g |

Every field has its latest value, and the list asks for 2 g of flour, which nobody wrote. The cure is to put things that only make sense together into one field. `quantity` therefore holds "2 kg" as one value. A useful test when you cut a record into fields: could a person change one of these without looking at the other? If not, they are one field.

**The wrong milk, ticked.** At 10:10 Priya renames "milk" to "oat milk", because Jean is coming to stay and does not drink cow's milk. At 10:12 Tom, by the dairy shelf and out of signal, ticks "milk" and puts two pints in the trolley. The merge keeps both, correctly, and every phone shows *oat milk, ticked*. Nobody buys oat milk.

Making `name` and `ticked` one field would be worse, because then the rename or the tick would vanish. The trouble is that Tom's tick was a statement about what his screen said, and the merge has moved it onto different words. So let the tick carry the words with it. Its value becomes a small record of what was on the screen, and `False` when the item is not ticked:

```python
def changed_since_tick(item):
    """What has changed since this item was ticked: {field: (what was ticked, what it says now)}."""
    seen = item.get("ticked")
    if not isinstance(seen, dict):
        return {}
    return {field: (then, item.get(field)) for field, then in seen.items() if item.get(field) != then}
```

For the milk, `ticked` is `{"name": "milk", "quantity": "2 pints"}` and `changed_since_tick` returns `{'name': ('milk', 'oat milk')}`. The screen shows the row as in Figure 3, under "Look again", and whoever sees it first decides.

![Two phone screens side by side. The left, with a plain tick, shows oat milk ticked and struck through. The right shows oat milk under a heading Look again, with the note: Tom ticked milk at 10:12, it now says oat milk](11-tick-words.svg)
<p align="center">Figure 3: The same merge, shown two ways. A tick that remembers its words lets the app admit its doubt</p>

**One became three.** Tom ticks eggs, 1 box. Four minutes later Priya, who has decided to bake, makes it 3. The record in the tick catches this too: `quantity` was "1 box" and now says "3 boxes".

Hannah's rule was "don't ask them", and this keeps it. There is no dialogue box and nothing is blocked. The program settles every clash by itself and then points at the two or three rows a month where its answer deserves a glance. That division of work suits most merges of this kind: let the machine guarantee that everybody sees the same thing, and let it say where it is unsure of the meaning.

## Whose clock?

"The later change wins" needs a meaning for *later*. Phone clocks drift, and people change them: a phone ten minutes fast wins every clash for ten minutes, and one set to 2031 wins until 2031. The server's clock on arrival is no better, since an offline phone cannot ask it.

Use a counter that moves forward instead: whenever a device sees a change, it sets its own counter to one more than the highest it has seen. A change made after seeing another will then always count as later. This is a *Lamport clock*: if Priya saw Tom's change before making her own, hers wins. What it does not do is order changes made apart by when they happened, as Figure 4 shows.

![Priya's Tuesday change and Tom's offline Wednesday change, judged by a counter and by a hybrid stamp](11-clock-trace.svg)
<p align="center">Figure 4: A counter lets Tuesday's change beat Wednesday's; a hybrid stamp follows real time</p>

Priya edits the list all week, so her counter is at 40 on Tuesday when she sets milk to 2. Tom went offline on Monday evening at 12, and on Wednesday he sets milk to 1, stamped 13. On Thursday he syncs, and 40 beats 13. Neither saw the other, so nothing is broken, but Tom calls it a bug.

A *hybrid logical clock*, described by Kulkarni and others in 2014, puts real time in front of the counter. Its stamp is a pair: milliseconds from the phone's clock, and a counter that counts only when the clock has not moved on. Tom's Wednesday stamp beats Priya's Tuesday one, as people expect. And because a device never issues a stamp lower than one it has seen, a change made after seeing another still always wins.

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

### Four rules, one household

How much does the choice matter? Let four phones share a list for ten weeks and count. One phone has a perfect clock, one is a second slow, one is 95 seconds fast, and the last is 11 minutes slow, because somebody set it by hand. Each goes out of signal now and then, for 45 minutes on average. Every time a phone changes something that a *different* phone changed last, the simulation knows which edit was really the later, and asks each rule who wins.

```python
import heapq
import random


class OwnClock:
    """A phone that trusts its own clock and learns from nobody."""

    def __init__(self, wall):
        self.wall = wall

    def now(self):
        return self.wall()

    def observe(self, stamp):
        pass


def wrong_winners(rule, errors=(0, -1, 95, -660), edits=20_000, seed=1):
    """Play one to four phones. {had it seen the older edit?: (later edits that lose to it, later edits of that kind)}."""
    rng, now, phones = random.Random(seed), 0.0, range(len(errors))
    clock = {"own clock": OwnClock, "arrival": OwnClock, "counter": lambda wall: LamportClock(), "hybrid": HybridClock}[rule]
    clocks = [clock(lambda error=error: int((now + error + 10_000) * 1000)) for error in errors]
    log, read, unsent, online = [], [0 for _ in phones], [[] for _ in phones], [True for _ in phones]
    events = [(rng.expovariate(1 / 7200), "signal", p) for p in phones] + [(0.0, "edit", -1)]
    heapq.heapify(events)
    latest, pairs = {}, []
    while events:
        now, what, p = heapq.heappop(events)
        if what == "signal":                                   # lost, or found again
            online[p] = not online[p]
            heapq.heappush(events, (now + rng.expovariate(1 / (7200 if online[p] else 2700)), "signal", p))
        else:
            p, thing = rng.choices(phones, (8, 4, 2, 1)[:len(phones)])[0], rng.randrange(12)
            edit, before = {"by": p, "stamp": clocks[p].now(), "arrived": None}, latest.get(thing)
            if before and before["by"] != p:
                seen = before["arrived"] is not None and before["arrived"] < read[p]
                pairs.append((seen, before, edit))
            latest[thing] = edit
            unsent[p].append(edit)
            edits -= 1
            if edits > 0:
                heapq.heappush(events, (now + rng.expovariate(1 / 300), "edit", -1))
            else:
                events, online = [], [True for _ in phones]    # the end: everybody comes home
        for q in phones:
            if online[q]:
                for edit in unsent[q]:
                    edit["arrived"] = len(log)
                    log.append(edit)
                unsent[q] = []
        for q in phones:
            if online[q]:
                for edit in log[read[q]:]:
                    clocks[q].observe(edit["stamp"])
                read[q] = len(log)

    def loses(older, later):
        if rule == "arrival":
            return older["arrived"] > later["arrived"]
        return (older["stamp"], older["by"]) > (later["stamp"], later["by"])

    return {kind: (sum(loses(older, later) for seen, older, later in pairs if seen is kind),
                   sum(seen is kind for seen, _, _ in pairs)) for kind in (True, False)}
```

The first column counts the serious mistakes: a person looked at a value, corrected it, and the correction lost.

| Rule for "later" | Had seen the older edit: 9,625 cases | Had not seen it: 2,746 cases |
| --- | --- | --- |
| Each phone's own clock | 156 lose, 1.6% | 118 lose, 4.3% |
| Order of arrival at the server | none | 1,244 lose, 45.3% |
| Lamport counter | none | 898 lose, 32.7% |
| Hybrid logical clock | none | 109 lose, 4.0% |

![Bars for four rules. Edits lost after seeing the older one: 1.6 percent with each phone's own clock, zero for the others. Edits lost without having seen it: own clock 4.3, arrival 45.3, counter 32.7, hybrid 4.0 percent](11-who-wins.svg)
<p align="center">Figure 5: How often a later edit loses to an older one, for four meanings of "later" in the same simulated household</p>

The 1.6% looks small and is the worst number in the table. Of the 156 cases, 130 belong to the phone that is 11 minutes slow. Its owner sees Priya's new quantity, taps to correct it, and the screen does not change, because the phone's stamp is older than Priya's. She taps again. Nothing. No message explains it, and it lasts for eleven minutes.

Arrival order is a coin toss between edits made apart, for a plain reason: whoever has no signal arrives last. The hybrid's 4% comes entirely from wrong clocks. With all four set right, the same run gives no wrong winner at all for the hybrid, while arrival stays at 45% and the counter at 33%.

### How far to trust a phone

A hybrid clock still trusts phone clocks for changes made apart, so the server limits that trust. `stamp_allowed` refuses any stamp more than five minutes ahead of the server's clock, and the app asks the person to fix the time. A phone's reading of the *server's* clock is better than its own, and *Apps in Your Pocket* shows how to work out when something happened from the running clock that nobody can set. If a phone has spoken to the server since it was started, use that for `wall`, and the slow phone above becomes an accurate one.

| Clock | A change made after seeing another wins? | Changes made apart ordered by real time? | Problems |
| --- | --- | --- | --- |
| Phone's wall clock | Not if clocks disagree | Roughly | A wrong clock wins or loses everything |
| Server's clock on arrival | Yes | No, by arrival | Cannot stamp offline; old offline work overwrites new |
| Lamport counter | Yes | No | Surprises like Figure 4 |
| Hybrid logical clock | Yes | Roughly | Needs a guard against clocks far ahead |
| Version vector: a counter per device | Yes, and it can tell "made apart" from "made after" | No | Grows with every device that ever edited |

A version vector earns its size only when the right answer to a clash is to ask a person, and nobody wants to be asked about milk.

## Clear the ticked ones

After the shop, somebody presses "Clear ticked" and eleven rows disappear. It looks like the simplest button in the app. Its obvious implementation is eleven deletes.

| Time | Tom, no signal | Priya, at home | Shown on all phones at 10:40 |
| --- | --- | --- | --- |
| 10:12 | Ticks milk; the tick is sent before the signal goes | Sees the tick | |
| 10:20 | The carton leaks. Puts it back, unticks milk | | |
| 10:25 | | Presses "Clear ticked": milk is deleted | |
| 10:40 | Signal returns | | Milk is gone |

The delete has done its duty and hidden an item that Tom still needs. Letting any later edit revive a deleted item would not help, since his untick was *earlier* than her delete. And if it did help here, it would hurt elsewhere, by bringing back things that were deleted on purpose.

Listen to what Priya meant. She did not say "no more milk". She said "this tick is dealt with". So record that: a field `cleared`, whose value names the tick she was looking at.

```python
import json


def stamp_label(change):
    """The stamp of a change as one string, so that another field can refer to it."""
    return json.dumps(change[:2])


def on_screen(state):
    """The visible items, except those whose present tick has been cleared away."""
    def cleared(item):
        tick, clear = state.get((item, "ticked")), state.get((item, "cleared"))
        return bool(tick and tick[2] and clear and clear[2] == stamp_label(tick))

    return [item for item in visible_items(state) if not cleared(item["id"])]


def ticks_to_clear(state):
    """What "Clear ticked" writes: for each ticked item on the screen, the label of the tick being dealt with."""
    return {item["id"]: stamp_label(state[(item["id"], "ticked")]) for item in on_screen(state) if item.get("ticked")}
```

An item is hidden only while its *present* tick is the one that was cleared. Tom's untick replaces the tick, the label no longer matches, and milk is back on every phone when his signal returns. If he later ticks it for good, that is a third stamp, and the row waits for the next "Clear ticked". Undoing a clear is easy as well: write the field again with an empty value.

![Two timelines of one row. With a delete, Tom's untick at 10:20 arrives and the row stays hidden. With cleared naming the tick of 10:12, the untick replaces that tick and the row is shown again](11-clear-ticked.svg)
<p align="center">Figure 6: "Clear ticked" as a delete, and as a reference to one tick</p>

The idea is a small relative of the set that remembers who asked, in *Apps in Your Pocket*: an action that refers to what the person saw, and touches nothing they had not seen. Look for it whenever a button acts on several things at once. "Mark all as read", "accept all" and "delete the finished ones" have the same hole.

There is one cost. A cleared item is hidden but not deleted, so nothing would ever tidy it away. A nightly job turns every clear older than a week into a real `deleted`, stamped by a device called `server`. After a week, Tom has noticed that he has no milk.

## Two boxes of eggs

The list says one box of eggs. Priya wants another for a cake and presses +. Tom, in the shop without signal, has the same thought and presses + as well. Both phones now say 2, both send "count is 2", and the merge agrees with both. They needed 3.

Last-writer-wins keeps the last *result*, and here the two people meant *steps*. Sending "+1" as a message would fix the sum and break everything else: a message delivered twice counts twice, three presses in a tunnel can no longer be squashed into one, and a snapshot does not say which steps it contains.

A trick turns steps back into results. Give each device a field of its own, holding the total of everything it has ever added to this item. Nobody else writes to that field, so it never clashes. Sending it twice is harmless, because a total is a total. The amount on the screen is the sum over all devices.

What if somebody types a number? "Make it 4" has to replace all the steps its author had seen, and must not swallow the ones they had not. So the typed value remembers the totals it saw:

```python
def added(state, item):
    """How much each device has added to this item, in all: {device: running total}."""
    return {field.removeprefix("added:"): change[2] for (i, field), change in state.items()
            if i == item and field.startswith("added:")}


def set_count(state, item, number):
    """The change for typing a number: it replaces every step taken so far, as far as this phone knows."""
    return "count", {"set": number, "saw": added(state, item)}


def add_to_count(state, item, step, device):
    """The change for pressing + or -: this device's own running total."""
    return f"added:{device}", added(state, item).get(device, 0) + step


def count_of(state, item):
    """The number on the screen: what was typed last, plus every step its author had not seen."""
    base = state[(item, "count")][2] if (item, "count") in state else {"set": 0, "saw": {}}
    return base["set"] + sum(total - base["saw"].get(device, 0) for device, total in added(state, item).items())
```

![A table of three fields for eggs on three phones: count set 1, added by priya 1, added by tom 1. Each phone sums them to 3. Then Jean types 4, having seen priya's step but not tom's, and every phone shows 5](11-eggs.svg)
<p align="center">Figure 7: Steps kept per device add up; a typed number absorbs the steps its author had seen</p>

In Figure 7, Priya's field says 1 and Tom's says 1. With the typed 1, the sum is 3. Then Jean, whose phone has Priya's step but not yet Tom's, types 4. Her change says "set 4, having seen priya: 1". When Tom's step arrives, everybody's sum is $4 + (1 - 1) + (1 - 0) = 5$. Is 5 right? Jean wanted four and did not know that Tom wanted one more. It is the reading that loses nobody's wish.

The machinery underneath did not change by one line. The three kinds of field go through the same `merge`, the same log and the same digest. This is known as a counter CRDT, and it is a general lesson about this design: you can often get a cleverer merge by choosing better *fields*, and leave the merge alone.

Is it worth it here? The team shipped it for things bought in pieces and kept "2 kg" as plain text, since nobody presses + on two kilos of flour.

## Is it the same milk?

Priya, on a train, adds "milk". Tom, in a tunnel, adds "Milk". Each phone makes its own random item id, so two rows appear. Should they be one?

The tempting answer is to make them one by construction: derive the item's id from the list and the normalised name, so that both phones arrive at the same id and their changes merge field by field. It costs nothing and needs no extra messages. Before choosing it, follow a derived id through a month.

| Week | What happens | With ids derived from the name |
| --- | --- | --- |
| 1 | Milk is added, ticked and cleared | One item, `milk` |
| 2 | Milk is added again | The *same* item wakes up. It is still ticked from week 1, so adding must also reset the tick, the quantity and the position: four fields for one word |
| 2 | Priya renames it to "oat milk" | The id still says `milk`, the name says otherwise |
| 2 | Tom adds "milk" for the tea | His add lands on Priya's oat milk and renames it back. One of them wanted something, and it is gone |
| 3 | Jean wants two entries, one for the cake and one for the freezer | She cannot have them |

A name is a thing people edit, and an identity must not change when it is edited. The derived id treats them as one, and the fourth row is where that catches up with it. There is something on the other side of the scale, though. A household buys perhaps 150 different things in a year, so derived ids would keep 150 rows a list where random ones leave a thousand deletion markers.

The team chose random ids and an offer. When two open rows have the same name, the app shows "Milk is here twice. Make it one?" Comparing names needs a little care, and so does the word "one".

```python
import unicodedata


def thing(name):
    """Two spellings of one thing give the same text: case, spacing and letter variants are ignored."""
    text = unicodedata.normalize("NFKC", name).casefold()
    return " ".join(unicodedata.normalize("NFKC", text).split())


def twins_to_drop(state):
    """Ids of open items that repeat another. Every phone drops the same ones: all but the smallest id."""
    groups = {}
    for item in on_screen(state):
        if item.get("name") and not item.get("ticked"):
            groups.setdefault(thing(item["name"]), []).append(item["id"])
    return sorted(twin for ids in groups.values() for twin in sorted(ids)[1:])
```

`thing` treats "MILK", "  milk " and the full-width letters of a Japanese keyboard as one, and "Crème fraîche" the same whether its accents were typed as one character or two.

![Two phones each show Milk twice. On the left each phone keeps its own row and deletes the other's, and after merging both rows are deleted. On the right both phones keep the row with the smaller id, i-2c, and one row is left](11-twins.svg)
<p align="center">Figure 8: "Keep mine" on two phones deletes both. "Keep the smaller id" deletes one</p>

Now the race. Priya and Tom both see the offer while apart, and both tap yes. If each phone kept *its own* milk and deleted the other's, the two deletes would merge perfectly, and the list would have no milk at all, as on the left of Figure 8. So the survivor must not depend on who taps. Keeping the smallest id works, even when the phones see different rows. Suppose there are three, `i-2c`, `i-7f` and `i-b0`, and Priya's phone knows the first two and Tom's the last two. She drops `i-7f`, he drops `i-b0`. The smallest id of all is never the larger of any pair, on any phone, so nobody ever drops it.

Whenever two phones may do the same helpful thing at the same time, they need to be helpful in the same way.

A ticked row is left out on purpose. If one milk is in the trolley and one is open, somebody may want two.

## Keeping items in order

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

Now the original puzzle. Two people drag the same item to different places: two changes to one `pos` field, so the later stamp wins and the item ends in one place everywhere. Two people add different items into the same gap while offline: both may get the same position, the item id breaks the tie, and both appear in the same order on every phone.

### The drag that crashed

That last sentence hides a fault, and it reached real phones in this story. Bread and butter both have position "55", side by side, in the same order everywhere. A month later Tom drags jam between them. His phone calls `between("55", "55")`, there is nothing between two equal numbers, and the app stops with an error.

A rule for breaking ties in the *display* is not a rule for making room. When the gap lies between equals, some of the equals have to move too:

```python
def make_room(order, index):
    """Drop an item at `index` of a sorted list of positions: (its position, new ones for neighbours that share one)."""
    before = order[index - 1] if index > 0 else None
    end = index
    while before is not None and end < len(order) and order[end] == before:
        end += 1                                      # these stand level with the item above the gap
    after = order[end] if end < len(order) else None
    mine = last = between(before, after)
    moved = {}
    for i in range(index, end):
        last = moved[i] = between(last, after)
    return mine, moved
```

`make_room(["5", "55", "55", "6"], 2)` returns `("57", {2: "58"})`: jam goes to 57, butter moves from 55 to 58, and bread stays. That is two changes for one drag, in a case that is rare and becomes rarer if phones avoid equal positions in the first place. They can, cheaply. When a phone makes a position, it may append three random digits of its own, the last not zero, and the result still lies in the gap. Two phones then collide once in 900 times instead of always.

The random digits bring a second gift. Say Priya and Tom each add three things at the end of the list while apart. With plain positions both get 6, 7 and 8, and their items come out interleaved: hers, his, hers, his. With random digits on the *first* of a run, Priya's three are 6314, 6315 and 6316, Tom's are 6871, 6872 and 6873, and each person's items stay together.

Every item needs a position before `make_room` is called. Give one, at the end of the list, to any item that arrived without.

### How long can a position get?

Positions grow when things are squeezed into the same gap again and again. The next function plays that out on a list of 20 items: take one out at random, drop it into a gap chosen by `where`, and note the longest position.

```python
def longest_after(moves, where, items=20, seed=1):
    """Longest position after each of `moves` drags in a list of two or more. `where` picks a gap, given the length."""
    rng, order, lengths = random.Random(seed), [], []
    for _ in range(items):
        order.append(between(order[-1] if order else None, None))
    for _ in range(moves):
        order.pop(rng.randrange(1, len(order)))
        gap = where(rng, len(order))
        order.insert(gap, make_room(order, gap)[0])
        lengths.append(max(map(len, order)))
    return lengths
```

| Drags | Into a random gap | Always to the end | Always just below the first item |
| --- | --- | --- | --- |
| 10 | 4 | 4 | 5 |
| 50 | 5 | 8 | 15 |
| 100 | 6 | 13 | 31 |
| 200 | 4 | 24 | 62 |
| 500 | 8 | 55 | 157 |

![Longest position against number of drags. Random gaps stay under 10 digits, always to the end climbs in small steps to 55, always below the first item climbs in a straight line to 157](11-growth.svg)
<p align="center">Figure 9: Growth of the longest position over 500 drags, for three habits. Only squeezing the same gap grows fast</p>

Ordinary use costs nothing. The steep line in Figure 9 is somebody who always puts the newest thing second from the top: each drag halves the gap and costs about a third of a digit. A position of 157 characters works but wastes space, so when one passes 50 the server spreads the list's positions out again at a quiet moment, stamped by its own device name. A drag made offline just before that may land a few rows from where it was dropped. Why the server and not the phones? Two phones that both tidied, from slightly different lists, would leave a mixture of two orders.

## Two people in one sentence

Each item has a small note: "2 pints". Priya makes it "2 pints of oat milk". At the same time Tom makes it "3 pints, not the blue one". The note is one field, so one of the two is thrown away. For a note of three words that is acceptable. For a page of text it is not, and "The later change wins" is then the wrong rule. What would the right machinery look like?

The unit has to become the letter. Positions such as "the eighth character" are useless, because the other person's typing shifts them. So give each letter a name that never changes, made of a counter and a device, and store with it the name of the letter it was typed after. Erasing marks a letter and removes nothing. This is close to the method called RGA, from Roh and others in 2011, on which several libraries build.

```python
class Letters:
    """Text two people may type in at once. A letter has a name of its own and remembers which letter it follows."""

    def __init__(self):
        self.letters = {}                      # (count, device) -> (the letter it was typed after, character)
        self.erased = set()

    def names(self):
        """All letters in reading order, the erased ones included."""
        followers = {}
        for name, (after, _) in self.letters.items():
            followers.setdefault(after, []).append(name)
        order, waiting = [], sorted(followers.get(None, []))
        while waiting:
            name = waiting.pop()               # of several that follow one letter, the newest comes first
            order.append(name)
            waiting += sorted(followers.get(name, []))
        return order

    def shown(self):
        return [name for name in self.names() if name not in self.erased]

    def text(self):
        return "".join(self.letters[name][1] for name in self.shown())

    def type(self, device, at, text):
        """Insert `text` so that it begins at position `at` of what is shown."""
        after = self.shown()[at - 1] if at else None
        count = max((n for n, _ in self.letters), default=0)
        for character in text:
            count += 1
            self.letters[(count, device)] = (after, character)
            after = (count, device)

    def erase(self, at, length=1):
        self.erased.update(self.shown()[at:at + length])

    def merged(self, other):
        both = Letters()
        both.letters = {**self.letters, **other.letters}
        both.erased = self.erased | other.erased
        return both
```

![A tree of letters. The run "2 pints" is a chain; after its last letter hang two runs, Tom's ", not the blue one" and Priya's " of oat milk". Tom's 3 hangs from the start and is read first; the 2 is erased](11-letters.svg)
<p align="center">Figure 10: Each run of typing hangs from the letter it followed. Reading takes the newest branch first</p>

Figure 10 shows the letters as a tree. Merging joins two sets of letters, which cannot clash, and reading walks the tree. Both runs survive whole, in the same order on both phones. The result of the example is:

```text
3 pints, not the blue one of oat milk
```

Nothing was lost, both phones agree, and it is nonsense. The machine has kept every letter and has no idea what a sentence is. It is still the right behaviour for a document, where people notice and repair.

Two further facts explain why teams take a library for this and do not write one. The first is size. The 37 letters on screen need 38 named records, erased ones included, each many times the size of a letter; real libraries store runs of letters under one name. The second is that the order is subtler than it looks. Typing forwards, two people's runs stay whole. Let each type *backwards*, putting every letter in front of the last, one writing "only" and the other "just", and this class merges them to "jounslty". Weidner and Kleppmann studied that defect in "The Art of the Fugue" (2023), found forms of it in many published algorithms, and designed one that avoids it.

The older family of methods, operational transformation, has a server adjust each edit against the edits it crossed. It keeps no names, and needs that server in the middle.

So the list keeps its rule. Match the machinery to what a lost change would cost: a word in a note about milk, or an afternoon's writing.

## The server's part

The server gives each accepted change a sequence number within its list. A phone remembers the last number it saw and asks for everything after it. That one question covers the first load, a quick refresh and a week offline.

Why not ask for "changes stamped after X"? Because stamps decide who wins, not what you have seen. Tom's Wednesday change reaches the server on Thursday, after changes with later stamps have been delivered to Priya; asking by stamp, her phone would never fetch it. Sequence numbers are handed out on arrival, so "after 811" never skips a change. Stamps are for winning; numbers are for catching up.

Open lists keep a live connection to receive changes at once. If the connection drops, the same question fills the gap, so the live path never has to be perfect. Each pushed change carries its number, and a phone that has 805 and is pushed 807 knows it missed 806.

![A numbered server log; one phone notices a gap and asks for what it missed, another is sent to a snapshot](11-catch-up.svg)
<p align="center">Figure 11: The live path may lose messages; a numbered log lets every phone notice and catch up</p>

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
            numbered = {change["id"] for change in sending}
            self.pending = [change for change in self.pending if change["id"] not in numbered]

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

Both phones end with eggs and ticked milk. The lost reply cost one repeated request and no harm.

### A thousand changes at once

`apply` merges one change by copying the whole state, which keeps the class short and is wasteful for a phone that has been away. For list 81, with 300 fields and 160 changes after a week, that is 48,000 small copies and nobody notices. A scout camp's list of 5,000 items has 25,000 fields. If 3,000 changes are waiting, one at a time means 75 million copies. Gather the page first and merge once:

```python
def merge_page(state, changes):
    """The state after many changes. The state is copied once, however many there are."""
    page = {}
    for change in changes:
        key, new = (change["item"], change["field"]), (change["time"], change["device"], change["value"])
        if key not in page or new[:2] > page[key][:2]:
            page[key] = new
    return merge(state, page)
```

On the laptop this was written on, the first way took about two seconds for the camp's list and the second a few milliseconds. That the two give the same result needs no new argument: grouping does not matter to a maximum.

In the phone's database, a page is one transaction, and the new `seen` is written in that same transaction. A phone that stored `seen` first and was then killed would never ask for those changes again.

### The same thing against the tables

`ListLog.submit` becomes one transaction. The refusals of the API are here too, and the merge has turned into a condition on an `insert`.

```python
class NotAMember(Exception):
    """No such list, or not for you. The caller is told the same in both cases."""


def accept(db, list_id, user, changes, now_ms, oldest_ms=0):
    """Store one batch. Returns, for each change, {"id", "seq"} or {"id", "refused": reason}."""
    answers = []
    with db:
        db.execute("begin immediate")                     # PostgreSQL: select ... from lists where ... for update
        if not db.execute("select 1 from members where list_id = ? and user_id = ?", (list_id, user)).fetchone():
            raise NotAMember(list_id)
        for change in changes:
            stamp, value = stamp_text(*change["time"], change["device"]), json.dumps(change["value"])
            row = (list_id, change["item"], change["field"], value, stamp)
            known = db.execute("select seq, item, field, value, stamp from changes where list_id = ? and change_id = ?",
                               (list_id, change["id"])).fetchone()
            if known:
                answer = {"seq": known[0]} if known[1:] == row[1:] else {"refused": "id_reused"}
            elif change["time"][0] < oldest_ms:
                answer = {"refused": "too_old"}
            elif not stamp_allowed(change["time"], now_ms):
                answer = {"refused": "clock_ahead"}
            else:
                seq, = db.execute("update lists set latest_seq = latest_seq + 1 where list_id = ? returning latest_seq",
                                  (list_id,)).fetchone()
                db.execute("insert into changes values (?, ?, ?, ?, ?, ?, ?, ?)",
                           (list_id, seq, change["id"], *row[1:], user))
                db.execute("""insert into fields values (?, ?, ?, ?, ?)
                              on conflict (list_id, item, field) do update
                              set value = excluded.value, stamp = excluded.stamp
                              where excluded.stamp > fields.stamp""", row)
                answer = {"seq": seq}
            answers.append({"id": change["id"], **answer})
    return answers


def news(db, list_id, user, epoch, after, limit=500):
    """What a phone asks on opening. ("changes", rows, more?) or ("snapshot", epoch, latest number, rows)."""
    with db:
        db.execute("begin")                               # one consistent view of all the tables
        if not db.execute("select 1 from members where list_id = ? and user_id = ?", (list_id, user)).fetchone():
            raise NotAMember(list_id)
        current, latest, floor = db.execute("select epoch, latest_seq, floor from lists where list_id = ?",
                                            (list_id,)).fetchone()
        if epoch != current or after < floor:
            rows = db.execute("select item, field, value, stamp from fields where list_id = ?", (list_id,)).fetchall()
            return "snapshot", current, latest, rows
        if after >= latest:
            return "changes", [], False                   # by far the commonest answer
        rows = db.execute("""select seq, change_id, item, field, value, stamp from changes
                             where list_id = ? and seq > ? order by seq limit ?""", (list_id, after, limit + 1)).fetchall()
        return "changes", rows[:limit], len(rows) > limit
```

Three lines carry most of the weight.

The lock comes first, before the membership is checked. If the check came first, Priya could remove Tom between the check and the insert, and a change by somebody who is no longer a member would be stored. Removing a member takes the same lock, so one of the two happens wholly before the other.

`where excluded.stamp > fields.stamp` *is* the merge. It compares the text stamps of "One column for the stamp", and a change that loses updates nothing. It is still written to the log, because other phones must hear that it was made: a phone that never received it would have heard a different set of changes, and its proof of agreement would no longer apply.

And the number comes from the list's own row, inside the transaction that stores the change. A database sequence would be faster and wrong. Such numbers are given out when asked for and not when the transaction commits, so 813 can become visible before 812, and a phone that reads in between moves past 812 and never asks for it again; PostgreSQL's documentation also warns that they leave gaps when a transaction fails. *Apps in Your Pocket* measures how often a busy table loses changes that way. Here the row lock makes the order of numbers the order of commits.

With the log and the tables fed the same random batches, the tests for this chapter compare every number and every field. They agree.

## Hearing about it at once

| Way to hear about changes | Delay | Cost |
| --- | --- | --- |
| Poll every 10 seconds | 5 s on average | 60,000 requests a second at peak, nearly all "nothing new" |
| Long polling: the server holds each request until there is news | Under a second | A reconnect after every answer |
| One WebSocket per device | Under a second | One idle connection per open app: the choice here |
| The phone system's push notifications | Seconds, not guaranteed | Rate-limited; for apps in the background only |

A WebSocket is a connection that stays open and carries messages both ways. The phone's side of it, with its silences and reconnections, is in *Apps in Your Pocket*. This section is about the server's side: 600,000 sockets on 24 machines, and one change that has to find the right two.

### Listen first, then ask

When a phone opens a list it does two things: it subscribes to the list's channel, and it asks for everything after the last number it has. The server also does two things for each change: it saves it, and it announces it. Does the order matter? There are few enough orders to try them all.

```python
import itertools


def unheard(phone_steps, server_steps):
    """(orders of events that leave the phone without the change, all orders)."""
    missed = total = 0
    for turns in itertools.combinations(range(4), 2):
        phone, server = iter(phone_steps), iter(server_steps)
        saved = listening = heard = False
        for turn in range(4):
            step = next(phone if turn in turns else server)
            if step == "save":
                saved = True
            elif step == "listen":
                listening = True
            elif step == "ask":
                heard = heard or saved              # the answer contains whatever is saved by now
            elif step == "announce":
                heard = heard or listening          # nobody keeps announcements for later
        total += 1
        missed += not heard
    return missed, total
```

| | Server saves, then announces | Server announces, then saves |
| --- | --- | --- |
| Phone asks, then listens | 1 of 6 orders | 4 of 6 |
| Phone listens, then asks | **0 of 6** | 1 of 6 |

![A timeline of the one losing order: the phone asks at 811, the server saves 812 and announces it, and only then does the phone start listening](11-listen-first.svg)
<p align="center">Figure 12: Ask, save, announce, listen. The answer was too early for 812 and the subscription too late</p>

Figure 12 is the one losing order of the first row. Milliseconds decide it, so it will never show in a demonstration, and on a Saturday it happens somewhere every second. The phone is not wrong for ever, because the next change to the list arrives as a gap. But in a quiet household the next change may come tomorrow. Listen first, then ask; save first, then announce. Both halves are needed, and what they cost is that a change may now arrive twice, which `receive` ignores.

### Finding the two phones

An API server has just stored change 812 of list 81. Priya's phone hangs on connection server 7 and the kitchen tablet on server 19. Who tells 7 and 19?

One way is a channel per list, as Figure 1 draws it. When Priya's phone connects, server 7 subscribes to the channels of her three lists, and unsubscribes when the last of its phones for a list has gone. The announcement reaches exactly the servers that need it. The price is a great many subscriptions: 600,000 phones with three lists each are up to 1.8 million, and each opening and closing of the app changes three.

The crude way is to send everything to everybody. Each of the 24 servers receives every change, looks in a dictionary from list to sockets, and usually finds nothing. That sounds wasteful until you multiply. The peak is 5,600 changes a second of about 300 bytes with their envelope: 1.7 MB a second into each server, and 5,600 dictionary lookups, which is a fraction of one core. There are no subscriptions to keep, so none can be wrong. For this product at this size, the crude way is the better way to begin.

It stops being better in a predictable way. The work per server grows with *total* traffic, while its useful share is one part in 24. At ten times the size each of 240 servers would look at 56,000 changes a second to deliver a few hundred. Somewhere before that, switch to channels, and send each list's channel by hash to one of a few brokers. Since the announcement is only a hint, the two can run side by side during the change.

### What to send, and when to believe it arrived

The push carries the whole change and its number. It could carry the bare words "list 81 has news", after which the phone asks. That keeps one path for data, at the price of a round trip on the slowest link and 6,700 more questions a second. The full change is under 300 bytes, and a phone that notices a gap falls back to asking anyway.

A write to a dead socket succeeds. The operating system accepts the bytes, and nobody learns for a minute or more that the phone went into a lift. So the server never treats a push as delivered. `cursors.seen_seq` moves only when the phone itself says "I have everything up to 812", and to avoid a database write for each delivery, it says so when it disconnects and at most once a minute in between. Being a minute behind costs nothing, since the number is used only for clean-up.

Two seconds are plenty for all of this. A typical change waits 300 ms on the phone, spends about 100 ms on the way up, 20 ms in the transaction, 10 ms between servers, and 100 ms on the way down. The 95th percentile is made by phones with one bar of signal, not by servers.

### How long should a phone wait before it sends?

Send every tap at once, and "oat milk" costs eight requests, seven of them out of date on arrival. Wait too long, and Priya sees nothing while Tom types. The usual rule is to send after a short silence, with an upper limit for people who never pause.

```python
import math


def send_times(taps, quiet, longest=2000):
    """When a phone sends: after `quiet` ms without a tap, but at most `longest` ms after the first unsent one."""
    sends, first, last = [], None, None
    for tap in [*taps, math.inf]:
        if first is not None and tap > min(last + quiet, first + longest):
            sends.append(min(last + quiet, first + longest))
            first = None
        if first is None:
            first = tap
        last = tap
    return sends


def evening(seed=1, items=12):
    """(tap times in ms, times at which a word or tick was finished): names typed letter by letter, then ticks."""
    rng, now, taps, ends = random.Random(seed), 0.0, [], []
    for _ in range(items):
        now += rng.uniform(1500, 5000)                     # thinking
        for _ in range(rng.randint(4, 12)):
            now += max(60, rng.gauss(220, 80))             # a letter
            taps.append(now)
        ends.append(now)
    for _ in range(items):
        now += rng.uniform(400, 2000)                      # a tick
        taps.append(now)
        ends.append(now)
    return taps, ends
```

Averaged over 200 invented evenings, each with 12 names typed and 12 ticks, about 108 taps:

| Silence before sending | Requests | Wait after a finished word or tick, average | Longest |
| --- | --- | --- | --- |
| None | 108 | 0 | 0 |
| 100 ms | 102 | 100 ms | 100 ms |
| 300 ms | 37 | 297 ms | 300 ms |
| 600 ms | 26 | 590 ms | 1.1 s |
| 1 second | 23 | 961 ms | 1.9 s |
| 2 seconds | 20 | 1.15 s | 2 s |

A tenth of a second achieves nothing, because letters are about a fifth of a second apart. Three tenths bridges the gap between letters and removes two requests in three. After that, each further saving is paid for in seconds, out of a budget of two. The number to know before choosing is the time between a person's taps, and it can be measured.

### The row that moved under the thumb

Fast updates have a victim. Tom's thumb is on its way to "milk" when Priya's eggs arrive and are sorted in above it. Every row moves down by one, and the thumb lands on "butter". He has ticked the wrong thing, does not notice, and the merge spreads his mistake faithfully to every phone.

The team found this in the data before anybody complained: 2% of ticks on lists with two phones open were undone within three seconds, against 0.5% on lists with one. (Both figures are invented, like all measurements of people here.) The network was innocent. The remedy is to separate *knowing* from *showing*. A change is merged into the phone's tables the moment it arrives. The screen applies it at once if it alters a row in place, such as a tick or a new quantity. A change that would move rows waits until no finger has touched the screen for a second, and then the rows glide to their new places instead of jumping.

A tick also names its item by id from the moment the finger goes *down*. If the rows have moved by the time it is lifted, the app does what the person saw.

### Restarting a room full of open lines

A new version of the connection server must go out. Each machine holds 25,000 sockets, and closing them all at once sends 25,000 phones to the other 23 at the same moment, each with a list of questions. Closing everything in one go would send 600,000.

Ordinary Saturday traffic already brings 1,400 openings a second. Allow the restart another 250 a second and a machine empties in 100 seconds; the whole fleet, one after another, takes 40 minutes. The server closes each socket with code 1012, which is registered as "Service Restart", and the phone treats that as an invitation to reconnect at a random moment in the next ten seconds, elsewhere. A crash gives no such courtesy, so the phones' own random waiting, from Chapter 7, When Things Fail, has to cover that case. The questions that follow are cheap by design: one row read per list, and "nothing new".

## How long to remember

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

![A time axis from day 0, when bread is deleted, to day 120. The log record lasts to day 30 and the marker to day 90. A phone returning on day 12 gets the change, on day 50 a snapshot containing the marker, on day 120 a snapshot without bread, and its old tick for bread is refused](11-marker-life.svg)
<p align="center">Figure 13: What a phone meets when it returns, depending on how long it was away</p>

Take three phones that all hold an unsent tick for bread, which Priya deleted on day 0.

The phone that returns on day 12 asks for changes after its number and receives the delete among them. Its tick goes up and merges into a hidden item. On day 50 the log no longer reaches back, so the phone loads a snapshot. The snapshot still contains the marker, and the result is the same. On day 120 the marker is gone, bread is absent from the snapshot, and the tick is stamped before the horizon. The server answers `too_old`. Without that refusal, a `ticked` field for an unknown item would enter the tables and never leave them: a ghost, kept off the screen only by the rule that nameless items are not drawn.

The refusal and the forgetting must use the same moment, or there is a gap between them. If the clean-up runs at 89 days while refusals begin at 91, then for two days a ghost can walk in. Compute one number, today minus 90 days, store it, and give it to both.

### What it weighs

A marker and the fields it hides take about 300 bytes. If one change in five is a delete, 24 million items a day go this way: 7 GB a day, or 650 GB for 90 days, about as much as all the live lists together. A single busy household deletes perhaps 1,000 items a year, which would be 300 KB against 18 KB of live items if nothing were ever forgotten.

| Thing kept | Kept for | Afterwards |
| --- | --- | --- |
| Unsent changes on a phone | Until the server numbers them | Gone from the queue |
| Numbered log on the server | 30 days | A far-behind phone loads a snapshot |
| Cleared items | 7 days | Turned into deleted ones |
| Deletion markers | 90 days by stamp | Older changes are refused; the phone re-stamps them after asking |

### Forgetting makes honest copies differ

Every quiet night, phones and server compare fingerprints of their lists, as "When things go wrong" explains. When marker clean-up was switched on, 400,000 lists a night were reported as different. None was. The server had forgotten its old markers at 02:00 and the phones had not, so the same list had two states.

A phone may forget late, or never. Two copies are equal if they are equal *after forgetting*. So the server sends its horizon along with the question, and both sides compute `state_digest(forget_deleted(state, horizon))` with the same number. The alarm went back to zero and could be believed again, which mattered: a check that cries every night is switched off within a week.

## The server that went back in time

One Tuesday, in this invented account, a database machine dies with its disk, its standby turns out to have stopped copying at 10:31, and the team brings back the partition from the standby at 10:47. Sixteen minutes of accepted changes are gone. List 81 had reached number 812. It is now at 790.

A web shop in this position has lost 16 minutes of orders. Here something stranger happens. Watch what the phones do, all of which have seen 812:

| Step | What the server does | What the phones do |
| --- | --- | --- |
| Tom opens the app: "after 812?" | Has nothing above 790: "nothing new" | Believe it |
| Priya adds bread | Stores it as 791 | Priya's phone takes it out of its queue |
| The server pushes 791 | | Tom's phone: 791 is not above 812, "already have it" |
| Twenty more changes follow | Numbers 792 to 811 | All ignored, silently, on every phone |

The numbers have been given out twice. Each phone is certain that it is up to date and no error appears anywhere. When the count passes 812 again everything looks normal, and what was numbered 791 to 812 the second time is still missing from every phone but its author's. Making the numbers jump forward after a restore, say by a million, stops the silent part. It still leaves the 22 lost changes missing from the server.

So name the server's memory. Each list has an *epoch*, 1 to begin with, sent with every answer and every push. Restoring from a copy raises it, and so does promoting a follower that was behind. A phone that remembers `(epoch 1, 812)` and hears epoch 2 knows that its number means nothing any more.

What then? It must not throw away its state for the server's, because at this moment the phone knows more than the server. Merge the two, and send back the difference.

```python
def newer_than(mine, theirs):
    """The fields in which `mine` beats `theirs`: exactly what the other side has not heard."""
    return {key: change for key, change in mine.items() if key not in theirs or change[:2] > theirs[key][:2]}


def heal(phone, server):
    """After the server was restored from an older copy: join both states, and give back what the server lost."""
    theirs, latest = server.snapshot()
    lost = newer_than(phone.state, theirs)
    phone.state, phone.seen = merge(theirs, phone.state), latest
    server.submit([{"id": f"again:{device}:{time}", "item": item, "field": field,
                    "time": time, "device": device, "value": value}
                   for (item, field), (time, device, value) in lost.items()])
    phone.pending = []                                 # unsent changes were part of its state, so they went too
    return len(lost)
```

![Three lanes. The server reaches 812, falls back to 790 and starts epoch 2. Tom's and Priya's phones still hold the state of 812. Tom's phone sends back 22 changes, Priya's then finds nothing missing, and all three agree at 813](11-back-in-time.svg)
<p align="center">Figure 14: The phones remember what the server lost, and any one of them can give it back</p>

Playing the story through the classes above, with 790 changes before the copy, 22 after it and Priya's bread, gives: Tom's phone returns 22 changes, Priya's then finds that nothing is missing, the server stands at 813, and all three digests are equal. The changes keep their original stamps, so an old name does not win over a newer one merely by arriving late. The ids are made from the stamps, so two phones that return the same change return it under the same id, and it is stored once.

This is the reward for a merge without order. The server is one more copy, better connected than the others. Any phone that heard the news can teach it.

Two limits. A list whose only phone was offline during those 16 minutes has nothing to give back, but then nothing of its was lost either. And a phone that has not been in touch for 90 days must not heal anybody: it may hold items whose markers everyone else has forgotten. The server therefore accepts returned changes under the same `too_old` rule as any others.

## Joining, leaving and being removed

Everything so far could be settled by merging. Membership cannot. If two people, both owners, remove each other while offline, a merge could keep both removals, or neither, or one by the alphabet, and all three are absurd. The questions "who may read this?" and "who may change this?" need one place that answers, at one moment. So joining, inviting, removing and changing roles go to the server, need a signal, and say so. Knowing which few facts are of this kind is a large part of designing anything that works offline.

### An invitation is a key

Priya taps "Invite" and sends Jean a link through whatever messaging app they use. Whoever holds the link can join, so the code in it is a password that travels through other people's systems.

How long must it be? Six characters from an alphabet of 32 look like plenty, with about a billion combinations. But the attacker does not need *Priya's* code. If 2 million invitations are open at any time, one guess in 537 opens somebody's list. With 128 random bits there is nothing to guess.

```python
import hashlib
import secrets


def code_hash(code):
    return hashlib.sha256(code.encode()).hexdigest()


def make_invite(db, list_id, user, now, days=7, uses=5):
    """A code for the link. The table keeps only its hash, so a leaked table opens no lists."""
    code = secrets.token_urlsafe(16)                      # 128 random bits
    with db:
        db.execute("begin immediate")
        if not db.execute("select 1 from members where list_id = ? and user_id = ?", (list_id, user)).fetchone():
            raise NotAMember(list_id)
        db.execute("insert into invites values (?, ?, ?, ?, ?)", (code_hash(code), list_id, user, now + days * 86_400, uses))
    return code


def join(db, code, user, now):
    """Use an invitation: the list's id, or None if the code is unknown, expired, used up or withdrawn."""
    with db:
        db.execute("begin immediate")
        found = db.execute("select list_id from invites where code_hash = ? and expires_at > ? and uses_left > 0",
                           (code_hash(code), now)).fetchone()
        if not found:
            return None
        fresh = db.execute("insert or ignore into members values (?, ?, 'member', ?)", (found[0], user, now)).rowcount
        db.execute("update invites set uses_left = uses_left - ? where code_hash = ?", (fresh, code_hash(code)))
        return found[0]


def leave(db, list_id, by, user):
    """Members may leave; an owner may remove others. The last owner hands on the role, or the list goes with them."""
    with db:
        db.execute("begin immediate")
        roles = dict(db.execute("select user_id, role from members where list_id = ? order by joined_at, user_id", (list_id,)))
        if user not in roles or by not in roles or (by != user and roles[by] != "owner"):
            raise NotAMember(list_id)
        db.execute("delete from members where list_id = ? and user_id = ?", (list_id, user))
        db.execute("delete from invites where list_id = ? and made_by = ?", (list_id, user))
        rest = [other for other in roles if other != user]
        if rest and not any(roles[other] == "owner" for other in rest):
            db.execute("update members set role = 'owner' where list_id = ? and user_id = ?", (list_id, rest[0]))
        return rest
```

Small decisions hide in these lines. Tapping the link twice joins once and uses up one of the five places. All failures look the same from outside, so a guesser learns nothing. When somebody leaves, the invitations they made die with their membership; otherwise a removed person walks back in through their own link. And if the only owner leaves, the longest-standing member takes over, because a list that nobody can manage is a support ticket.

Opening the link must not join anything. It shows "Priya invites you to Home. Join?", and only the button sends the `POST`. HTTP counts `GET` as a safe method, and all kinds of machinery rely on it. Messaging services fetch links to draw a preview; Slack's documentation, for example, says that its servers must fetch every URL in a message. The third incident shows what a joining `GET` leads to.

### Tom is removed while his phone is off

This was the engineer's last question to Hannah. Tom makes nine changes without signal on Monday. On Tuesday Priya removes him. On Wednesday his phone comes on.

![A timeline from Monday to Wednesday: Tom's nine changes on Monday, his removal on Tuesday, his phone's first contact on Wednesday, when the changes are refused and the phone keeps a private copy](11-removed.svg)
<p align="center">Figure 15: The server judges a change by who is a member when it arrives</p>

There are two honest answers. The server could compare stamps and accept the nine, since he was a member when he made them. Or it could judge by membership on arrival and refuse. The first sounds fairer. But stamps come from Tom's phone, and a person who has been removed for a reason can set the clock back and go on writing for 90 days. Permission must never rest on something the person asking can choose. So the second: refuse, as `accept` does.

"No silent loss" still holds, because the phone does not discard anything. It answers the refusal by keeping the list as a private copy, with the nine changes in it, under the words "You are no longer on this list. This is your own copy." The server cannot force it to do otherwise. Tom's phone has the data, he has read it, and no message can make him forget it. Some products promise to wipe a removed person's phone. What they can promise is that a well-behaved app will do so when it next hears from the server, and that nothing *new* will reach it.

### Too much of a good thing

Limits follow Chapter 8, Fair Use Limits. These numbers are the team's own guesses, set at about ten times what the busiest honest household does:

| Limit | Value | Without it |
| --- | --- | --- |
| Changes from one device | 120 a minute, bursts of 600 | One script fills everybody's log |
| Changes to one field from one device | 10 a minute, after squashing | Two app versions argue for ever: the second incident |
| Items on a list, markers included | 5,000 | A snapshot nobody can load over a weak signal |
| Length of a value | 500 characters | Somebody stores photographs as text |
| Members of a list | 50 | One change becomes thousands of pushes |
| Invitations made by one account | 20 a day | See below |

The last guards against a trick that many services with an invite button have met. A stranger names a list "You have won, visit" and an address, then invites ten thousand people by email. The messages come from *your* domain, with your good reputation. So an invitation sent by the service shows no text written by its sender: no list name, only "Somebody has invited you to a shopping list". A link that Priya sends by herself, from her own phone, needs no such care.

A burst of 600 looks generous until Tom comes back from eight days in the cottage. His phone sends 160 changes at once, and it must not be punished for having been away.

## What the server may know

A shopping list looks harmless. Read a year of one and you know who is pregnant, who has stopped drinking, who is diabetic, which festivals the family keeps, and which weeks the house stands empty. In Europe and the United Kingdom, health and religion are among the kinds of data that the law protects specially. The team never set out to collect them, and holds them all the same.

The cheapest protection is not to look. Logs hold list ids and field names, never values. Support staff see counts and stamps, not items. Nothing is computed from the contents, and "people who buy this also buy" was turned down in the first month for that reason.

Deleting has to mean it. "Delete my account" under European and British data-protection law must be acted on without undue delay, and within a month at the latest in the ordinary case. This design has a trap for it. A deletion *marker* hides an item, but the `name` field beside it still says what was hidden, for up to 90 days, as do the log for 30 and the backups for as long as those are kept. The marker needs only the item's id. So a week after a delete, when nobody will press undo any more, the nightly job writes empty values into the item's other fields. It does this with ordinary changes, stamped by `server`, so that the phones empty theirs as well and the digests still agree. The log's records expire by themselves, and the list of who was deleted when is kept outside the backups, so that a restore can repeat the deletions.

### Lists the server cannot read

You can go further, because the server hardly needs to read anything. Go through `accept` and `news` again. They look at ids, field names, stamps and numbers. They never look inside a value. Encrypt the values on the phone, and the whole design works unchanged: merging, numbering, catching up, healing. One job does look. The nightly clean-up must see which items are `deleted`, so that field stays readable, and phones turn their own cleared items into deleted ones.

The hard part is the key, which every member must have and the server must not. It can travel in the invitation link, after a `#`. A browser keeps that part of an address to itself and leaves it out of the request, so the server delivers a page whose script reads the key, and never sees it.

| Question | Answer |
| --- | --- |
| Which key encrypts a list? | A random one per list, made by the phone that creates it, stored in each member's phone |
| Somebody is removed | They knew the key. The remaining members' phones make a new one, encrypt it for each other, and use it for changes from now on. What was readable before stays readable to the one who left |
| All phones are lost | The list is lost. A recovery phrase on paper, or nothing |
| What the server still sees | Who shares with whom, when, how often, how long each value is. "Two people, 30 short items, Saturdays" |
| What stops working | The website without a key, search on the server, clean emails with the list in them |

Two details catch people out. A clash on a tick is settled by stamps, so the server can still merge ticks it cannot read. But an id *derived* from a name, as in "Is it the same milk?", gives the name away even when the value is encrypted, since anybody can hash "milk", "bread" and ten thousand other words and compare. Use random ids, or a hash with the list's own key in it. And lengths leak: a value of 4 bytes is probably "milk" or "eggs". Pad every value to 32 bytes.

The team did not ship this at first. It wanted the web page to work on any computer, and judged that people would lose more lists to forgotten recovery phrases than to a curious server. It wrote down the opposite choice beside it, with what would change its mind. A reader building for a women's refuge, or for a country where the list of medicines can be dangerous, should start from the encrypted side.

## One Saturday, played through

The parts have been explained one at a time. Before trusting them, play twenty-five minutes of list 81 with all of them together. Tom's phone is 90 seconds slow. He is in the basement from 10:06 to 10:12, and his first message from there gets through while its reply does not. (`state_digest`, which makes the short fingerprints at the end, is printed in the next section.)

```python
def saturday(clearing=ticks_to_clear):
    """Twenty-five minutes of list 81, played through this chapter's classes. Returns the diary as lines of text."""
    minute, diary, server = 0.0, [], ListLog()

    def clock(error):                                      # milliseconds, on a phone that is `error` seconds out
        return HybridClock(lambda: round((minute * 60 + error + 600) * 1000))

    def do(phone, item, field, value):
        change = phone.edit(item, field, value)
        seconds, count = change["time"][0] // 1000 - 600, change["time"][1]
        diary.append(f"10:{int(minute):02} {phone.name:5} {item}.{field} = {json.dumps(value)}"
                     f"  stamp 10:{seconds // 60:02}:{seconds % 60:02}+{count}")

    def sync(*phones, lose_reply=False):
        def send(batch):
            numbers = server.submit(batch)
            diary.append(f"10:{int(minute):02} {phone.name:5} sends {len(batch)}, gets {numbers}{', reply lost' * lose_reply}")
            if lose_reply:
                raise ConnectionError
        for phone in phones:
            try:
                phone.push(send)
                phone.pull(server)
            except ConnectionError:
                pass

    priya, tom = Device("priya", clock(0)), Device("tom", clock(-90))
    for item, name, quantity in (("i-3m", "milk", "2 pints"), ("i-8b", "bread", "1")):
        do(priya, item, "name", name)
        do(priya, item, "quantity", quantity)
    sync(priya, tom)
    minute = 6                                             # Tom is in the basement from here on
    do(priya, "i-3m", "name", "oat milk")
    sync(priya)
    minute = 8
    do(tom, "i-3m", "ticked", {"name": "milk", "quantity": "2 pints"})
    do(tom, "i-5e", "name", "Eggs")
    minute = 10
    do(priya, "i-1e", "name", "eggs")
    sync(priya)
    minute = 12                                            # one bar of signal
    sync(tom, lose_reply=True)
    minute = 13
    sync(tom, priya)
    for phone in (tom, priya):                             # both are asked "Make it one?" and both say yes
        for twin in twins_to_drop(phone.state):
            do(phone, twin, "deleted", True)
    sync(tom, priya, tom)
    minute = 20
    do(priya, "i-8b", "name", "rye bread")
    sync(priya, tom)
    minute = 20.5
    do(tom, "i-8b", "name", "brown bread")
    sync(tom, priya)
    minute = 25
    for item, tick in clearing(priya.state).items():
        do(priya, item, "cleared", tick)
    sync(priya, tom)
    for phone in (priya, tom):
        rows = ", ".join(row["name"] for row in on_screen(phone.state))
        diary.append(f"{phone.name}: {rows}; seen {phone.seen}, digest {state_digest(phone.state)}")
    return diary
```

```text
10:00 priya i-3m.name = "milk"  stamp 10:00:00+0
10:00 priya i-3m.quantity = "2 pints"  stamp 10:00:00+1
10:00 priya i-8b.name = "bread"  stamp 10:00:00+2
10:00 priya i-8b.quantity = "1"  stamp 10:00:00+3
10:00 priya sends 4, gets [1, 2, 3, 4]
10:06 priya i-3m.name = "oat milk"  stamp 10:06:00+0
10:06 priya sends 1, gets [5]
10:08 tom   i-3m.ticked = {"name": "milk", "quantity": "2 pints"}  stamp 10:06:30+0
10:08 tom   i-5e.name = "Eggs"  stamp 10:06:30+1
10:10 priya i-1e.name = "eggs"  stamp 10:10:00+0
10:10 priya sends 1, gets [6]
10:12 tom   sends 2, gets [7, 8], reply lost
10:13 tom   sends 2, gets [7, 8]
10:13 tom   i-5e.deleted = true  stamp 10:11:30+0
10:13 priya i-5e.deleted = true  stamp 10:13:00+0
10:13 tom   sends 1, gets [9]
10:13 priya sends 1, gets [10]
10:20 priya i-8b.name = "rye bread"  stamp 10:20:00+0
10:20 priya sends 1, gets [11]
10:20 tom   i-8b.name = "brown bread"  stamp 10:20:00+1
10:20 tom   sends 1, gets [12]
10:25 priya i-3m.cleared = "[[990000, 0], \"tom\"]"  stamp 10:25:00+0
10:25 priya sends 1, gets [13]
priya: eggs, brown bread; seen 13, digest 2c0f58cd5d6be291
tom: eggs, brown bread; seen 13, digest 2c0f58cd5d6be291
```

Read it slowly once; most of the chapter is in it.

At 10:08 Tom's tick is stamped 10:06:30, because his phone is slow. No harm: nobody else touched that field. At 10:12 his two changes are stored as 7 and 8, he does not hear of it, and at 10:13 he sends them again and gets the same numbers.

At 10:13 both phones offer to join the eggs, both owners agree, and both drop `i-5e`, because `i-1e` is the smaller id. That makes two deletes of one item, 9 and 10, and one row of eggs.

At 10:20 comes the moment for which the hybrid clock exists. Priya writes "rye bread" at 10:20:00. Half a minute later Tom, who has seen it, corrects it to "brown bread". His clock says 10:19:00. The stamp is `10:20:00+1`: her time and one count more, so his correction wins, as it should. With his own clock alone it would have lost, and he would have tapped in vain.

At the end both phones have seen 13 and their digests are equal. Everything has worked, and the list is wrong.

Look at the last two lines again. There is no milk. Tom bought cow's milk under the old name, Priya wanted oat milk, and the row had been shown under "Look again" since 10:13. Then she pressed "Clear ticked", and it went with the others. The record inside the tick works. Clearing by reference works. Nobody had thought about the two together.

```python
def safe_to_clear(state):
    """As ticks_to_clear, but rows that say something else now than when they were ticked stay for a second look."""
    doubtful = {item["id"] for item in visible_items(state) if changed_since_tick(item)}
    return {item: tick for item, tick in ticks_to_clear(state).items() if item not in doubtful}
```

`saturday(safe_to_clear)` ends with "tom: eggs, oat milk, brown bread". No proof about the merge could have found this, and neither could the random test, which checks promises about copies. It was found by somebody who wrote out one ordinary morning and read the last line as if she had to cook from it. Do that for every design of this kind, with names, times and things to eat.

## When things go wrong

| Failure | What happens | Recovery |
| --- | --- | --- |
| The app is killed after showing a change | The change is in `pending`, written with it | Sent at the next launch |
| The request arrives, the reply is lost | The phone sends the change again | The server knows the id and returns the same number |
| A live message or connection server is lost | A gap, or a dead socket | Ask "after N" on the next push or reconnect |
| A phone's clock is hours ahead | Its stamps would win every clash | Refused by `stamp_allowed`; the person is asked to fix the time |
| A phone was away longer than the log | `TooFarBehind` | Snapshot, then its own unsent changes on top |
| The partition holding some lists is down | Those lists cannot sync | Phones carry on locally; queues grow; nothing is lost |
| The partition comes back older than it was | Numbers are given out twice | A new epoch; phones return what is missing |
| A bug makes copies differ | Nobody notices | The digest check below finds it; the phone reloads a snapshot |

The last row is the one to worry about, since the other seven announce themselves. Merging bugs hide from hand-written tests, because they need unlucky orderings. A randomised test finds them: phones make random edits, go on and offline, lose requests and replies, fall behind compaction, and at the end every copy must equal the server's.

```python
from collections import Counter


def state_digest(state):
    """A short fingerprint of a merged list. Two copies with the same changes give the same digest."""
    rows = sorted([item, field, list(change)] for (item, field), change in state.items())
    text = json.dumps(rows, separators=(",", ":"), sort_keys=True)
    return hashlib.sha256(text.encode()).hexdigest()[:16]


def simulate(seed, devices=3, steps=300, noticed=None):
    """Random edits, dropped requests, lost replies and gaps. True if every copy ends up the same.
    If `noticed` is a set, other promises that were broken on the way are added to it."""
    rnd = random.Random(seed)
    server = ListLog()
    phones = [Device(f"p{n}", LamportClock()) for n in range(devices)]
    online = [True] * devices

    def tap(phone):
        item = f"i{rnd.randrange(6)}"
        field, value = rnd.choice([("name", rnd.choice(["milk", "eggs", "oat milk"])),
                                   ("ticked", rnd.random() < 0.5), ("deleted", rnd.random() < 0.3)])
        phone.edit(item, field, value)
        if noticed is not None and phone.state[(item, field)][2] != value:
            noticed.add("what I do, I see")

    def push(phone):
        def flaky_send(batch):
            if rnd.random() < 0.2:
                raise ConnectionError("request lost")
            server.submit(batch)
            if rnd.random() < 0.1:
                tap(phone)                               # people go on tapping while a request is under way
            if rnd.random() < 0.2:
                raise ConnectionError("reply lost")      # stored, but the phone does not know
        try:
            phone.push(flaky_send)
        except ConnectionError:
            pass

    for _ in range(steps):
        n = rnd.randrange(devices)
        phone, roll = phones[n], rnd.random()
        if roll < 0.5:
            tap(phone)
        elif roll < 0.6:
            online[n] = not online[n]
        elif online[n]:
            push(phone)
            phone.pull(server)
            for change in phone.pending if noticed is not None else ():
                shown = phone.state.get((change["item"], change["field"]), (0, ""))
                if shown[:2] < (change["time"], change["device"]):
                    noticed.add("my unsent work stays")
        if rnd.random() < 0.05:
            server.compact(server.latest - rnd.randrange(5))
    for phone in phones:                                 # everyone comes back online at the end
        while phone.pending:
            push(phone)
    for phone in phones:
        phone.pull(server)
    return len({state_digest(p.state) for p in phones} | {state_digest(server.state)}) == 1
```

`state_digest` writes the state in a fixed order as compact JSON and hashes it, so a phone written in Swift or Kotlin can produce the same digest. `simulate` uses only six items so that clashes are frequent, loses a fifth of requests and a fifth of replies, and compacts often enough that phones regularly take the snapshot path. With this chapter's classes, every seed converges.

### Is the test any good?

A test that has never failed might be unable to. So break the program on purpose, one piece at a time, and see who notices.

```python
def seeds_that_notice(name, broken, seeds=300):
    """Put `broken` in place of a function or class of this program, and count the seeds that find each promise broken."""
    whole, found = globals()[name], Counter()
    globals()[name] = broken
    try:
        for seed in range(seeds):
            noticed = set()
            try:
                if not simulate(seed, noticed=noticed):
                    noticed.add("copies agree")
            except Exception:
                noticed.add("it stopped with an error")
            found.update(noticed)
            found["any"] += bool(noticed)
    finally:
        globals()[name] = whole
    return dict(found)
```

| Planted fault | Copies agree | My unsent work stays | What I do, I see | Seeds of 300 that notice |
| --- | --- | --- | --- | --- |
| None | | | | 0 |
| The merge compares times only and ignores the device | 55 | 69 | | 114 |
| Items are really deleted on the server, with no marker | 271 | | | 271 |
| `since` ignores the floor | 277 | | | 277 |
| Changes leave the queue before the reply | 175 | | | 175 |
| After a snapshot, unsent changes are not applied again | | 260 | | 260 |
| The clock never listens to other stamps | | | 264 | 264 |
| Changes leave the queue by count, not by id | 17 | | | 17 |

The middle columns say which promise was found broken. Look at rows six and seven. In both, every copy agrees at the end in every single run. The convergence test, on which everybody relies, passes. Yet in one, a person's work vanishes from her own screen until the next sync, and in the other she taps and nothing happens. Convergence is a statement about the end of the story. The two other promises have to be checked at every step, and they were added after people had written in about exactly these two things.

The last row is a confession. An earlier edition of this chapter printed `del self.pending[:len(sending)]`, and its own random test passed for every seed. Follow it with one item. Tom renames milk to "oat milk", and the phone sends that. While the request is under way he renames it again, "oat milk, 2 litres". Squashing replaces the first rename in the queue by the second. Then the reply arrives, and the phone removes *one* change from the front of the queue: the second one, which the server has never seen. The old test could not find this because its simulated people politely waited for every reply. One line in `flaky_send`, a tap while the request is under way, brings the count from 0 to 17 of 300. When you write such a test, the thing to work on is the list of what may happen in it, and "a person does something in the middle" belongs at the top.

### One rule in three languages

The test above breaks this program. The merge also exists in Swift, in Kotlin and in TypeScript, and the proof of agreement is about all of them together. Random histories cannot easily run across three languages. A file of small questions can. Each case is a pair of stamps and the answer to "is the first one later?", made from values that have caused trouble somewhere.

```python
def merge_cases(count=200, seed=1):
    """[(stamp, stamp, is the first later?)] for every program that merges. Most pairs differ in one part or two."""
    rng, cases = random.Random(seed), []
    parts = ([0, 1, 0xFFF, 0x1000, 1767001234567, 1767001234568, 2 ** 48 - 1], [0, 1, 8, 9, 10, 0xFF, 0x100, 0xFFFF],
             ["0-import", "a", "a-1", "a0", "ab", "priya", "tom", "tom-phone"])
    while len(cases) < count:
        one = [rng.choice(values) for values in parts]
        other = [rng.choice(values) if rng.random() < 0.4 else same for values, same in zip(parts, one)]
        if one != other:
            cases.append((one, other, one > other))
    return cases


def wrong_answers(later, cases):
    return sum(later(one, other) != answer for one, other, answer in cases)
```

The values are chosen with a purpose. `0xFFF` and `0x1000` sit where hexadecimal text grows by a digit. Counters 8 and 9 fall on different sides of a rounding step in a browser. `a-1` and `a0` come in one order by raw codes and in the other if hyphens are ignored, which is how some languages' sorting rules treat them.

| A program that | Wrong answers of 200 |
| --- | --- |
| Compares the parts, or `stamp_text` | 0 |
| Compares times only | 56 |
| Leaves out the counter | 33 |
| Packs time and counter into one browser number | 6 |
| Writes the text without leading zeros | 16 |
| Ignores hyphens in device names | 1 |

The last row was 0 in the first version of the file, which had no `a0` in it. A set of cases is as good as the troubles somebody thought of, so each new incident adds its values to the list.

## Two designs turned down

### Let the server's order decide

The strongest rival throws the clocks away. Phones send changes, and the server applies them in the order in which they arrive. That order *is* the truth. A phone shows the server's state with its own unsent changes replayed on top, and when news comes in, it takes the new state and replays them again. Engineers at Figma have described their editor in much this way: for each property of each object the server keeps the latest value it was sent, and no timestamps are needed.

It has a lot to offer.

- One merge, in one place, instead of the same rule in Swift, Kotlin and TypeScript.
- No stamps, no guard against fast clocks, no markers: a change for an item that is gone is simply ignored.
- The server can say no. "At most 50 items", or "only the owner deletes", are one `if`, because every change passes a single judge.
- "Clear ticked" could mean "clear whatever is ticked when this arrives".

The experiment in "Whose clock?" shows the bill. Among edits made apart, arrival order lets the older one win 45% of the time, against 4% for hybrid stamps. In an office, where everybody is online and "apart" means half a second, nobody could tell. In a household where Tom has been in a cottage since Friday, his Friday rename lands on Priya's from Sunday, and it wins because he came home last.

There is a second cost, on the screen. When news arrives and the phone replays its own changes on top, a row may jump back and forth. And a restored server has the only truth, so what it loses is lost.

The team would have chosen this design for a kitchen's order board, a seating plan, or anything whose users sit in one building with good Wi-Fi. What decided against it was one answer: eight days.

### One ready-made document per list

Libraries exist that keep a whole document in many copies and merge anything, down to the letter. Make each list one such document, let the library produce its updates, and let the server store and forward opaque blobs. A small team could have had a working app in a fortnight, with undo and history for nothing, and far fewer pages of this chapter to worry about.

They built a trial and measured. Three things came up. The history that makes such a document mergeable grows with every tick ever made, and trimming it safely needs the same knowledge as this chapter's markers: who might still come back? The server could no longer answer simple questions, such as which items are deleted, without running the library itself. And the library had bindings for two of the three languages, of differing age.

None of these is fatal, and each project's answer will change over the years. The real argument was about fit. The list needs five small fields and one rule. The library brings the ability to merge paragraphs. A team building shared notes should start from the library, and add this chapter's sections on epochs, removal and forgetting, which no library decides for you.

The way back was kept open: `change`, `log` and `snapshot` would carry a library's updates as well as their own.

## Four incidents

These four are invented. Each is put together from things that commonly go wrong.

### The page that disagreed with one phone

Priya sees on her phone that Tom wrote "milk, 1". She changes it to 2. Her phone says 2, Tom's phone says 2. The web page, open on the laptop at Tom's office, says 1, and goes on saying 1 after every reload.

*Believed:* the web page is served from an old cache. Somebody shortens its lifetime. Three weeks pass, with four more complaints of the same kind. Nobody on the team can reproduce it.

*True:* the three programs did not have the same merge. To save space, stamps were sent as one 64-bit integer: milliseconds in the upper 48 bits, the counter in the lower 16. JavaScript keeps ordinary numbers as 64-bit floating point, which holds whole numbers exactly only up to $2^{53}$, about nine quadrillion. These stamps are thirteen times larger. At that size the representable numbers are 16 apart.

```text
Tom's stamp       (1767001234567, 0)   115802192908582912
Priya's stamp     (1767001234567, 1)   115802192908582913
in the browser    115802192908582913 === 115802192908582912   true
```

![A number line of counters 0 to 24. On phones each is a separate point. In the browser counters 0 to 8 fall on one point, 9 to 23 on the next and 24 on the third](11-web-stamp.svg)
<p align="center">Figure 16: What a browser's number type does to neighbouring stamps. Counters 0 to 8 become the same number</p>

To the browser the two changes were a tie, so the device name decided, and `tom-phone` sorts after `priya-phone`.

Why only Priya? A counter above 0 appears only when a phone's clock is *behind* a stamp that it has seen. Priya's phone was two minutes slow. Each time she corrected something Tom had just done, her stamp was his plus one count. On the team, every phone had the right time.

*Changed afterwards:* stamps travel as a pair of numbers or as the text of `stamp_text`, and never as one large number. The web page joined the nightly digest check, which would have found the fault on its first night. And the merge got the shared file of cases described in "One rule in three languages". Six of its 200 would have failed the web page's build.

### Milk, milk, Milk

| Time | Event |
| --- | --- |
| Thursday 18:00 | Version 5.2 goes to 1% of phones. When an item arrives, it writes the name back with a capital letter: "Milk" |
| Friday 09:00 | To 10%. Changes a second are up a little. Fridays are busy |
| Friday 19:00 | The rate is twice that of an ordinary Friday evening |
| Saturday 09:30 | 12,000 changes a second stored against a normal 5,600, and seven times as many waiting. Database at its limit, phones hot to the touch |
| Saturday 09:50 | Somebody sorts lists by their latest number. One has gained 41,000 changes since Friday |
| Saturday 09:55 | The server is told to refuse more than 10 changes a minute to one field from one device. The rate falls within a minute |
| Saturday 10:30 | The tidying is switched off by its remote flag |

*Believed*, until 09:50: a good Saturday. *True:* the previous version, 5.1, also tidied names on arrival, to lower case, so that they matched its table of aisles. Each version was stable by itself. A list with both had an argument. "Milk", said one phone. "milk", said the other, and between them they made about five changes a second for as long as both were open.

The size of the thing follows from one small formula. If a share $f$ of phones has the new version, two phones on a list differ with probability $2f(1-f)$. The team supposes that 100,000 lists have two phones open at the same moment on a Saturday morning.

$$2 \times 0.1 \times 0.9 \times 100{,}000 \times 5 = 90{,}000 \text{ changes a second}$$

![Extra changes per second against the share of phones on the new version: a hump from 0 through 9,900 at 1 percent and 90,000 at 10 percent to 250,000 at 50 percent, and back to 0 at 100 percent. A line marks the normal peak at 5,600](11-argument.svg)
<p align="center">Figure 17: The argument needs both versions, so it is worst when half the phones have the new one</p>

At 1% the extra load would already have been nearly twice the normal Saturday peak. But 1% was reached on a Thursday evening, when few lists have two phones open, and nobody looked. The strange shape in Figure 17 tempts people to rush on to 100%, where the trouble ends. Phones do not all update, so 100% never comes.

*Changed afterwards:* one rule, which every reviewer now looks for. **A phone never writes because of something it received.** Tidy a name when a person types it, or tidy it for display. And changes per list, per device and per field have limits and a graph, watched at every step of a release.

### The link that was used before it was tapped

Jean cannot join. "This invitation has already been used", says the page, the first time she taps it. Support tells Priya to send another, and the same thing happens.

*Believed:* Jean tapped twice. *True:* invitations were good for one person, and opening the address was enough to use one up. The messaging service through which Priya sent it opened the link first, as such services do, to draw a preview.

The first repair was made on a Friday in ten minutes: invitations may now be used any number of times. That cured Jean. In November a student house posts its link in the residence's public group, so that all eleven can find it. By the end of term the list has 340 members, whose tastes run to jokes.

Two mistakes, and the second came from treating the first as a matter of counting. The right repair was to separate *looking* from *joining*: a `GET` shows the invitation and changes nothing, a button sends the `POST`. After that, a limit of five uses hurts nobody. The owner can now also see who joined through which link, and withdraw a link, which removes it at once.

### Four quiet days

Version 5.4 has a fault on phones set to a right-to-left language: building the batch of changes fails, so nothing is ever sent. Pulling works. Those people see everybody's changes, nobody sees theirs, and their own screens look perfect.

The dashboard has a graph for precisely this case, "age of the oldest unsent change", and it is flat. After four days a woman writes that her husband keeps buying the wrong things.

*Believed:* the graph would show it. *True:* phones reported that number together with each batch of changes. A phone that could not send a batch could not complain either. The graph had only ever described phones that were well.

No change was lost. When version 5.4.1 arrived, the queues of 61,000 phones emptied in an afternoon, some with 200 changes. It was a good day for the queue, and a bad week for the monitoring.

*Changed afterwards:* the number now travels with the *question*, on the path that still worked. And the server counts, for each version and language, how many devices asked for news today and how many sent something. A group that asks and never sends stands out within an hour. Whenever you design a health report, ask what a patient too ill to write would look like in it.

## Running it

| Measure | Why | Alarm when |
| --- | --- | --- |
| Time from accepting a change to delivering it to other online devices | The 2-second promise | p95 above 2 s |
| Age of the oldest unsent change, reported with each question | A phone that cannot send is otherwise invisible | Rising for one app version |
| Devices that ask but never send, by version | Finds what the row above cannot | Twice the usual share |
| Repeats found by change id | Lost replies, retry storms | A sudden jump |
| Snapshots loaded per hour | Whether the log window fits | Rising steadily |
| Stamps refused as too far ahead | Clock trouble | Concentrated in one device model |
| Changes per list, the busiest 100 | Two programs arguing | Any list above 500 an hour |
| Digest mismatches | Copies that should agree and do not | Above zero |

The digest check is the most valuable line. A phone with nothing unsent reports its digest and its `seen` number; if the list has not moved on, the server compares. Most lists are quiet, so millions of comparisons happen a day, and any mismatch is a merging bug caught in the field. When one occurs, the phone does not simply reload. It first sends its whole state, all 18 KB, to a place where an engineer can compare the two field by field, then calls `heal`. A reload alone would cure the patient and destroy the evidence.

Averages over millions of lists hide a small group in trouble, as the fourth incident showed. The team therefore also runs a household of robots: five real phones in a drawer, on one list, in different versions and languages. A script changes something on one every minute and times how long each of the others takes to show it.

### A page for the person on call

1. **Is it one list, one partition, or everything?** Sort refusals and delays by partition and by app version before touching anything.
2. **Everything slow:** look at accepted changes a second. Well above the usual for this hour means that something writes by itself: find the busiest lists, then the version they share.
3. **One partition down:** let it fail over, and check that the epoch went up. Phones are safe with their queues for hours, so there is no reason to hurry into a restore. Tell people with a banner: "Your changes are kept on this phone and will be sent."
4. **It was restored from an older copy:** raise the epoch for its lists *before* it takes traffic. If it already has, raise it now. Later is worse, and never too late.
5. **Digest mismatches:** stop any release in progress. Keep ten examples. Do not switch the check off.

The third line is a rare luxury. In most systems an outage loses work by the second. Here the phones carry the business, and the person on call has time to think. Use it.

### A load test that also checks the answer

A load test usually asks how fast. Here a fast server that merges wrongly would pass with honours, so every run ends with a comparison of copies.

The team's test drives 60,000 pretend phones, a tenth of a Saturday, against a copy of the system a tenth of the size. Its shape matters more than its size. Nine in ten sessions open the app, hear "nothing new" and lie there for seven minutes. One in ten is a shopping trip of 25 ticks, half of it without signal, which ends in a burst. One list in a thousand has 2,000 items, because such lists exist and their snapshots are a hundred times heavier. Then things are broken while it runs: a connection server is killed at minute 10, the partition's leader at minute 20.

| At the end | Must be |
| --- | --- |
| Every pretend phone's digest against the server's | Equal, for every list |
| Changes made on phones, minus squashed ones, against numbers given out | Equal |
| Delivery time, 95th percentile, outside the two broken minutes | Under 2 seconds |
| Unsent changes left on phones five minutes after the last break | None |

The first run failed in the first row. After the leader's death a follower took over, as planned. It had been a fifth of a second behind, lacked the last 40 changes, and gave out their numbers again. This is the server that went back in time, in a small dose. The team had raised the epoch in its procedure for *restoring* and had not thought of an ordinary failover as the same event. Now a new leader raises the epoch of its lists unless it can show that it has everything the old one confirmed.

### Practising

Each drill has a prediction, written down beforehand, and is run first on a copy and then for real on a quiet morning.

| Drill | Expected |
| --- | --- |
| Kill one connection server | 25,000 phones back elsewhere within 30 seconds; delivery p95 under 4 s for a minute |
| Stop the channel broker for 10 minutes | Nothing pushed; phones show changes when reopened; no digest mismatch afterwards |
| Restore one partition from last night's copy | Epoch raised; within a day every active list equals its phones |
| Set a robot phone's clock an hour ahead | Its changes refused, its owner asked, nothing else affected |
| Keep one robot offline for 100 days | `too_old`, one question, no ghosts |

The last takes patience. It is worth starting on the first day.

## Moving from whole lists

The team did not start with this design. The first app uploaded the whole list, as in "Send changes, not whole lists", and two million people used it. How do you change the engine while they drive?

You cannot change the phones. Some will run the old app for years. So the server has to speak both languages, and turn what an old phone sends into what the new system understands.

An old phone sends a complete list. Compare it with what? Against the server's current list, Tom's upload without eggs looks like a deletion of eggs. That comparison brings back the original fault. The right question is what *Tom* changed, and it can only be answered against the copy that Tom's phone last downloaded.

```python
def diff_upload(base, uploaded):
    """What the user of an old app did: the copy it last downloaded against the copy it sends. [(item, field, value)]."""
    changes = [(item, "deleted", True) for item in base if item not in uploaded]
    for item, fields in uploaded.items():
        before = base.get(item, {})
        changes += [(item, field, value) for field, value in fields.items() if field not in before or before[field] != value]
        changes += [(item, field, None) for field in before if field not in fields]
    return changes
```

For the story at the start, the base is milk and bread, the upload is milk (ticked) and bread, and the function returns one change: milk is ticked. The eggs are not in the base, so their absence says nothing.

So the server keeps, for each old device, the copy it last sent. At 18 KB each, two million of them are 36 GB, a price worth paying for a year or two. Changes made this way are stamped by the server on arrival, since old phones have no stamps, and carry a device name of their own such as `old-7731`.

| Step | What happens | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Give every item an id | The old store gains ids. Old apps do not send them back, so the server matches the rows of an upload by name; a rename becomes a delete and an add | No item without an id for a week | Drop the column |
| 2. Remember what was sent | Each download to an old app is kept as its base | The number of bases matches the number of old devices | Stop storing |
| 3. Write twice | Each upload is stored as before and also turned into changes for the new tables. Nobody reads those | Nightly comparison of the two stores: every difference is explained | Stop the second write |
| 4. Turn it round | The new tables become the truth. The old store is written from them | Two weeks with one Saturday peak each | Read from the old store again; it is up to date |
| 5. New app to 1%, 10%, 50% | New phones send changes and listen | Delivery times, refusals and digests as predicted | Remote flag: the app falls back to whole lists |
| 6. Stop keeping the old store | When few old apps remain | | None. This is the step without a way back |

In step 3 the comparison found something every night for two weeks, and each difference taught the team a rule of the old app that nobody had written down. The best was that an item named with a leading dash was meant as a heading. Three hundred thousand people did that.

Existing fields need stamps too. Give them the time of the import and a device name that loses every tie, such as `0-import`. Any real edit made afterwards has a later stamp and wins. And do not copy the old "last changed" time of the *list* into every field as if somebody had touched them all at that moment. It looks more truthful and says something false about 59 of 60 items.

Changing the merge rule itself is harder than any of this, since the proof needs the *same* rule on every copy. A new kind of field is easy: old phones store fields that they do not know, pass them on, and leave them off the screen. A new rule for an old field is a different matter. Introduce it as a new field beside the old one, as `count` came beside `quantity`, and let both live until the old apps are gone.

## What it costs

The prices are invented; put in your own. A database machine is £620 a month, any other machine £90, a gigabyte of disk 10p a month and a gigabyte sent to phones 7p. One database leader is taken to manage 4,000 of these small transactions a second and is run at 60% of that, with two followers.

```python
def monthly_bill(daily_users, machine=90, database=620, disk=0.10, traffic=0.07):
    """Pounds a month for each part, at this chapter's volumes per person and this section's prices."""
    changes = 20 * daily_users
    peak = 4 * changes / 86_400
    leaders = math.ceil(peak / (0.6 * 4_000))
    log, markers, lists = 30 * 250 * changes, 90 * 300 * 0.2 * changes, 120_000 * daily_users          # bytes
    sent = 30 * (changes * 1.2 * 300 + daily_users * 5 * 1_000)
    return {"databases": 3 * leaders * database, "disks": 3 * (log + markers + lists) / 1e9 * disk,
            "connection servers": math.ceil(daily_users * 0.10 / 25_000) * machine,
            "API servers": (math.ceil(peak / 700) + 2) * machine, "channels": 3 * machine,
            "traffic": sent / 1e9 * traffic}
```

| Daily users | Databases | Disks | Connection servers | API servers | Channels and traffic | Total |
| --- | --- | --- | --- | --- | --- | --- |
| 20,000 | £1,860 | £2 | £90 | £270 | £271 | about £2,500 |
| 1 million | £1,860 | £113 | £360 | £360 | £296 | about £3,000 |
| 6 million | £5,580 | £680 | £2,160 | £900 | £424 | about £9,700 |

At six million daily users the machines cost a sixth of a penny per person per month. The people who keep them running cost more. A design with a merge in three languages, an on-call rota and a nightly check needs, say, a day and a half of somebody's time every working day. At £400 a day that is about £13,000 a month.

So the question that saves money is not how to need 20 connection servers instead of 24. It is whether the team can have one merge instead of three. A shared library in one language, compiled for all three clients, was the best saving anybody found. It was done in the second year, with the 200 shared cases as its safety net.

## From one household to millions

| Stage | Numbers | Design |
| --- | --- | --- |
| Friends and family | 1,000 lists | One server and one database; open apps poll every 15 seconds |
| A real product | 1 million daily users, about 1,000 changes a second at peak | Separate connection servers with WebSockets; every change sent to all of them; a standby database |
| Large | 6 million daily users, 5,600 changes a second, 600,000 sockets | The database split by list id; about 24 connection servers; a channel per list when sending everything to all becomes the larger cost; compaction and marker clean-up as background jobs |
| Ten times that | 60 million daily users, 56,000 changes a second, 6 million sockets | 24 database partitions, 240 connection servers, several regions |

The data model never changes. Every key starts with the list id, so growing means adding partitions, not redesigning.

Look at what happens at the first stage. For a thousand lists there is no reason to build the live path at all. But the change log, the ids, the stamps and the markers must be there from the first day, because those are in the phones, and phones cannot be taken back. Build early what is hard to change, and late what is only hard to scale.

### The question that does not split

Splitting by list id serves every question in the data model except one: "which lists is Tom on?" Tom's three lists may lie on three partitions, and `members_by_user` on each knows only its own. Asking all 24 whenever somebody signs in would work and grow worse with every partition added.

So keep a second copy of that one fact, a small table `lists_of_user` split by *user* id. The `members` row on the list's partition stays the truth. When somebody joins or leaves, the transaction also writes a note, and a relay carries it to the user's partition: Chapter 3's outbox once more. For a second or so the two disagree, and it is worth deciding now what each disagreement looks like. If the copy names a list that Tom has left, his phone asks for it, gets a 404 and removes it from the menu. If the copy lacks a list he has just joined, he is looking at that list anyway, because the reply to his joining contained it. Neither gives anybody access, since `accept` and `news` ask the truth. A nightly job compares the two tables and repairs the few rows whose note was lost.

### Farther, and larger still

Ten times larger, the new difficulty is distance. A household lives in one place, so each list gets a home region, the one where it was created, and its log, its lock and its numbers stay there. Jean, on holiday in Lisbon, is served by her list's home region with 60 ms more delay, which her phone hides since nothing on it ever waits for the network. Few designs can shrug at distance like this, and it comes free with having made the phones independent. A list whose members have moved can be moved too, in the way Chapter 6 describes for a partition: copy, follow the log, take the lock, switch.

A hundred times larger is more than there are people who shop. It would mean that the app has become something else, a general store for small shared records, and that brings a different trouble: one list with ten million changes. Then limits per list matter more than the number of machines.

## Asked for in the second year

Two requests came from people who had used the app for a year. Both can be built from the parts that exist, and both have a trap.

### Milk every Friday

"Put milk on the list every Friday." Who adds it? The server could, but then a household in a cottage has no milk on its list. If the phones add it, three phones will add three.

Three milks are welcome if they are the *same* milk. Earlier in this chapter an id derived from a name was a mistake, because people edit names. A repeating rule has an identity that nobody edits: this rule, this week. So let every phone work out the same item, under the same id, with the same stamps.

```python
WEEK = 7 * 86_400_000


def due_this_week(rules, state, now_ms):
    """The changes that create this week's items. Every phone that runs this makes exactly the same ones."""
    changes = []
    for rule in rules:                                     # {"id", "version", "from_ms", "fields": {field: value}}
        week = (now_ms - rule["from_ms"]) // WEEK
        item, device = f"{rule['id']}-w{week}", f"0-rule-{rule['version']:06}"
        if week >= 0 and (item, "name") not in state:
            for field, value in rule["fields"].items():
                changes.append({"id": f"{item}:{field}:{rule['version']}", "item": item, "field": field, "value": value,
                                "time": (rule["from_ms"] + week * WEEK, 0), "device": device})
    return changes
```

Whichever phone wakes first sends the item. The others send the same change ids and get the same numbers back. The stamp is the moment at which the item was *due* and not the moment at which a phone noticed, so anything a person has done to it since is later and wins. If Priya deletes this week's milk on Friday morning and Tom's phone, asleep until Sunday, creates it again, his copy carries Friday's stamp and sinks quietly under her delete.

The version of the rule is in the device name for a reason. Suppose the rule is changed to oat milk while Tom is offline. Two phones then create the item of the same week with different names. Were the stamps equal, the merge would have no way to choose, and the copies would differ for ever. This way the newer rule wins the tie.

This also passes the test that the capital letters failed. A phone writes here because of the calendar, not because of something it received, and all phones write the same.

### The order you walk

"It should know my shop." People tick things in the order in which they pass them, so each finished trip is a walk through the shop, written down. Average the walks and the list can sort itself.

Averages need sums from several phones, which is the problem of the eggs again, and it has the same answer: each device keeps its own running totals. For each thing they are two numbers, the places added up and the number of trips, where a place runs from 0 for the first thing ticked to 1,000 for the last.

```python
def trip_totals(state, shop, ticked, device):
    """After a trip: `ticked` names in order. Returns [(item, field, value)], this device's new totals for each thing."""
    names, changes = list(dict.fromkeys(thing(name) for name in ticked)), []
    for n, name in enumerate(names):
        key = (f"{shop}/{name}", f"walk:{device}")
        places, trips = state[key][2] if key in state else (0, 0)
        changes.append((*key, [places + round(1000 * n / max(1, len(names) - 1)), trips + 1]))
    return changes


def by_walk(state, shop, names):
    """Names in the order of past trips through this shop, all devices together. Things never seen there come last."""
    def place(name):
        totals = [change[2] for (item, field), change in state.items()
                  if item == f"{shop}/{thing(name)}" and field.startswith("walk:")]
        trips = sum(count for _, count in totals)
        return (trips == 0, sum(places for places, _ in totals) / trips if trips else 0, thing(name))

    return sorted(names, key=place)
```

The totals live in a second list that has the same members and is never shown. It syncs, merges, catches up and heals like any other, and no line of server code was written for it.

Whole numbers were chosen with care. Had the totals been fractions such as 0.3333, two languages might print them with different numbers of digits, and the digests of equal lists would differ.

The trap is in the ticks. Somebody who ticks everything at the till, or on the sofa the evening before, teaches the app nonsense. A trip counts only if at least five things were ticked over at least five minutes, and a shop's order is used after three trips. Even so it is offered as a button, "Sort as you walk", and never done unasked, because it moves rows while someone is reading them.

## Three neighbours

Each of these looks like the same problem. In each, one answer changes, and a part of the design with it.

**Counting swabs.** An operating theatre keeps a shared count of what has gone into the patient, on two tablets. One nurse enters 12, the other 11, at nearly the same moment. Here "the later wins" would be a disgrace. The clash *is* the information: two trained people disagree, and somebody must count again. So the merge must not choose. Keep both values with their authors, show both in red, and let only a third entry, made by somebody who has seen both, replace them. That takes version vectors, or a value that names the stamps it replaces, as `cleared` does. And the entries stay for ever; nothing is compacted.

**A festival kitchen.** Forty cooks feed 3,000 people from tents in a field. All stand within 200 metres, and the internet connection is a rumour. Everything on the list must reach the other cooks within seconds *without* the server in the cloud. Because the merge does not care who tells whom, the design bends easily: one tablet in the tent plays the server, numbers the changes for the local phones, and is itself an ordinary device towards the cloud when there is a signal. The numbers belong to whoever gave them, so each phone remembers how far it has read *per source*. Stamps, markers and digests stay as they are. Try to do this with the design in which the server's order decides, and there are two servers with two orders.

**Food parcels.** A food bank's volunteers promise items from the shelves to families by telephone, in three rooms. There are nine tins of baby milk. The count could be a merged counter, as for eggs, and it would add up correctly to minus two. A sum that is right after the fact is no help to the eleventh family. Whenever a number must not fall below zero, somebody has to say no *before* the promise, so that step belongs to a server, as in Chapter 9, Selling the Last Seat. If the rooms must work without a connection, share out the tins in advance: four to one room, three and two to the others. Each room can then promise its own without asking.

The question that separates them is what a clash means. For groceries it is an accident to be settled quietly. For swabs it is a finding. For the last tin it must never happen.

## A mock interview: who brings the gazebo?

Forty-five minutes, shortened. The lines set apart say what the interviewer is weighing.

**Interviewer:** Streets hold parties in the summer. We offer them a sign-up sheet on the phone: who brings what, who does which job. Neighbours fill it in over a few weeks. Design it.

**Candidate:** May I start with how it's used? How many people are on one sheet, and how many sheets are there?

**Interviewer:** Up to 120 households on a street. Ten thousand streets, and nearly all of them hold the party on the same weekend in June.

**Candidate:** So over a million households, but tiny groups. How much does one household change?

**Interviewer:** Say five things in six weeks. More on the day.

**Candidate:** That's 6 million changes in 42 days, under two a second on average. Even if a tenth of all of it falls into two hours on the Saturday, that's 600,000 in 7,200 seconds, about 80 a second. One ordinary database, with a standby. I won't talk about splitting it unless you want me to.

> A minute of arithmetic has removed half of the usual drawing. The interviewer notes that the candidate said what *not* to discuss, and why.

**Candidate:** Does it have to work without signal?

**Interviewer:** On the day there are a few hundred people in one road, and the mobile network gives up around noon. People still want to see the sheet and tick things off.

**Candidate:** Then every phone needs its own copy, and changes queue on the phone. When two phones have changed things apart, we have to combine them. I'd treat the sheet as a set of items, each with a few fields: what it is, who brings it, how many, done or not. A change touches one field of one item. Each carries a stamp, and the later stamp wins, with the device name deciding a tie. Changes to different fields never clash.

**Interviewer:** What's in the stamp?

**Candidate:** The phone's time, pushed forward whenever it sees a later one, plus a small counter. So if I've seen your change and then change it, mine is later, even if my clock is slow.

**Interviewer:** And if somebody's clock is a day fast?

**Candidate:** The server refuses stamps more than a few minutes ahead, and the app asks them to fix it.

> Compact and correct. The interviewer has heard this part before from others, and now moves to what this problem has and a shopping list has not.

**Interviewer:** The sheet says "gazebo: one needed". Anna taps "I'll bring it" at ten. Ben, two doors down with no signal, tapped it at five to ten. What happens?

**Candidate:** It's a field, "who brings it". Both write it. Anna's stamp is later, so... hm. The later one wins, so Anna has it, and Ben's claim disappears when his phone comes back.

**Interviewer:** Is that what you want?

**Candidate:** No. For a claim the *first* should win. I could turn the rule round for that field: the earlier stamp wins. It's still a consistent rule, everybody ends with the same answer.

**Interviewer:** So Ben has it. When does Anna find out?

**Candidate:** When Ben's phone gets signal.

**Interviewer:** That was at two in the afternoon. Anna bought a gazebo at noon. It cost £80.

> This is the question the whole interview was built around. The candidate's rule converges, and convergence is of no use to Anna.

**Candidate:** Right. So any rule that merges later can take something away that a person has already acted on. It doesn't matter whether the first or the last wins. The trouble is that a claim is a promise, and a promise has to be made by something that can see both of them.

**Interviewer:** Go on.

**Candidate:** I'd split the sheet in two kinds. "I'm bringing potato salad" is an addition. Two people bringing potato salad is fine, so that merges, offline, no questions. "I'm bringing *the* gazebo" is a claim on something there's one of. That's decided by the server, in the order in which claims arrive, and once it's confirmed it's never taken away by something that arrives later. Offline, the button still works, but it says "Asked for. Not yours until confirmed."

**Interviewer:** So Ben, who tapped first, loses.

**Candidate:** Yes. He tapped first and the server heard him second. I think that's defensible, because his screen never told him he had it. And Anna's confirmation was true. The rule I'd write down is: the app never shows a promise that it may have to break.

> The strongest moment. The candidate has moved from "which rule?" to "who may promise?", and has worded it so that a designer could use it. Note that the earlier mistake cost nothing, because it was dropped as soon as its consequence was visible.

**Interviewer:** The organiser deletes the gazebo from the sheet, because somebody's uncle has one. Anna had it confirmed.

**Candidate:** Deleting is a mark on the item, not a removal, so nothing comes back by accident. But I wouldn't let a confirmed item vanish quietly. The delete goes to the server, which sees the claim and answers "Anna is bringing this. Tell her?" If the organiser is offline, it's a request like the claim.

**Interviewer:** You now have two mechanisms. Is it worth it?

**Candidate:** The second one is small: one column with a conditional update, "set owner to Anna where owner is empty". I'd rather have two simple rules than one that's wrong for half the sheet. But I'd ask how many things on a sheet are really unique. If it's three or four, the organiser could also just assign them by hand, and the app only needs the merging half.

**Interviewer:** Would you suggest that?

**Candidate:** For the first version, yes. It's a street party. I'd build the merge now, because it's in the phones and hard to change, and add claims when somebody has bought a second gazebo.

> Proportion. The candidate knows the machinery and is willing to leave it out.

**Interviewer:** How do phones hear about changes?

**Candidate:** The server numbers the changes on each sheet. A phone remembers the last number it has and asks for everything after it, when it opens and when it gets signal. For the six weeks before, that's enough: open the app, ask, done. For live updates on the day I could keep connections open, but the network's jammed at exactly that time. A push that can't arrive is no use. I'd ask every 30 seconds while the app is on screen and spend the effort on making the request small.

**Interviewer:** A child ticks "bouncy castle collected" by mistake, and it isn't. How does that end?

**Candidate:** Anyone can untick it, and that's a later stamp. I'd show who ticked it and when, since the change carries both. For something important I'd like the tick to remember what the item said at the time, so that "collected" doesn't slide onto a different description if the organiser edits it.

**Interviewer:** Five minutes left. How do you know that all phones show the same sheet?

**Candidate:** Before release, a simulation: a few pretend phones making random changes, losing requests and replies, and at the end all copies must be equal. I'd also check on the way that a person always sees their own changes, because copies can agree in the end and still have swallowed something for an hour. In production, a phone with nothing left to send tells the server a fingerprint of its sheet, and the server compares. That should never differ.

**Interviewer:** And what would you worry about?

**Candidate:** The Saturday. All ten thousand streets on one day means that one bad hour ruins the product for a year, and I can't practise it with real people. So I'd freeze releases from the Wednesday, rehearse with a script at five times the load, and make sure that a phone which can't reach us still shows the whole sheet. If the server were down all afternoon, the parties should go on.

> A good last answer names the risk that belongs to this product. "The database might fail" would have been true of any.

What decided it was the gazebo. Candidates who know the merge and nothing else tend to defend it at that point. This one asked what the person at the other end had been told, and the design followed from the answer.

### What to say in an interview

Start from offline: "Phones accept changes with no signal, so each keeps a copy and a queue, and every copy needs the same merge rule." Then cover changes not copies, field-wise last-writer-wins with a tie-break, hybrid stamps, and a per-list numbered log. Say why the merge is safe: each field ends up with a maximum. Name the costs: markers, compaction, and no merging of text. And say which facts are *not* merged, because one place must decide them: membership, and anything there is only one of.

## Questions an interviewer may ask you

**Two people add "milk" while offline. What happens?**
Two items called milk appear, because each phone made its own item id. Offer to join them, and let every phone keep the same one, such as the smaller id. Deriving the id from the name joins them for free, but it ties identity to something people edit, and it rules out two separate milk entries, one for the cake and one for tea.

**Do you need the numbered log at all?**
Hardly. You could keep only `fields`, give each row the number of its latest change, and answer "after N" with the rows whose number is above N. A phone that was away for a month gets the final value of each field and is spared the steps. There is no log to compact. You lose the record of what happened, which support likes to have, and the simple gap rule: numbers now have holes where a field was overwritten, so each push must also carry the number before it. For a new product I would start there. Exercise 12 builds it.

**Why does a change need an id, when its stamp is already unique?**
They answer different questions. The id says "have you had this from me?", and must stay the same through every retry. The stamp says "how late is this?", and changes when a refused change is stamped again. If the stamp were the only name, a phone that re-stamps after a lost reply would have its change counted as two.

**Can the list be end-to-end encrypted?**
Yes, with little change. The server merges using ids, field names and stamps, never values, so phones can encrypt values with a key the members share. What needs work is the key: handing it to a new member, replacing it when somebody leaves, and surviving the loss of every phone. Server features that read values are lost.

**How does undo work?**
As a new change that sets the field back, with a fresh stamp. If someone else changed the field since, that would overwrite their work, so the phone first checks that the field still holds its own change; if not, it says "Priya has changed this since".

**What if a list had 5,000 members, for a school fair?**
Each change now goes to thousands of devices, so fan-out is the cost. Batch deliveries, limit how often each member may write, and consider letting only organisers edit. Per-list numbering still works, since even a busy list sees only a few changes a second.

**Tom is removed from a list. His phone still has an open connection. Does he keep hearing?**
He would, if membership were checked only when the connection opens. The removal must be announced on the list's channel like any change, and each connection server drops the subscriptions of the person named. Since announcements can be lost, the servers also re-check membership for each open subscription every few minutes. The request path checks on every call, inside the transaction.

**Could two phones sync directly, without a server?**
The merge allows it. Two phones exchange the fields in which each beats the other, as in `newer_than`, and both end up equal. What the server adds is being awake: two phones are rarely on at the same time and near each other. It also decides membership and holds the numbers. A design with direct exchange needs a count of what has been read from each source.

**What does this kind of consistency *not* give you?**
Any rule that spans more than one field or person. "At most 50 items", "the total stays under £40" and "only one person buys the cake" can each be true on every phone and false after merging. If such a rule matters, one place must check it before the promise is made. If it matters a little, let it break and show it.

**Priya deletes the whole list. Is that a merge too?**
No. It belongs with membership: one place decides, and it needs a signal. The server marks the list as deleted and keeps it for 30 days, in case it was a mistake or a quarrel. The other members' phones learn of it as they would of being removed, and each offers to keep a private copy. A list with several owners might ask for two of them to agree.

**Where is the change if I drop my phone into a river before it had signal?**
Gone, and no design can help. The app can make it unlikely, by sending within a second when it can, and it can be honest: a small mark on rows that are not yet sent. Some people will walk to the door of the shop when they see it.

**Jean signs in on a new phone. What is sent, and in what order?**
First the names of her lists, so that the screen has something to show, and then a snapshot of the list she opens. The others follow in the background. Three snapshots are 54 KB, a second or two on a poor connection. The live subscription starts before the first snapshot is asked for, for the reason in Figure 12.

**Is a WebSocket necessary? What about server-sent events?**
Server-sent events would do. They carry messages one way, from server to phone, over an ordinary HTTP answer that does not end, and here changes travel up by `POST` anyway. A WebSocket saves the second connection and lets the phone say "I now have 812" on the same line. Either is replaceable, because the numbered question does the real work.

**How would you add "remind me to buy this on Friday"?**
As one more field with a time in it, which merges like the rest. The interesting part is who rings. If the server sends a notification, it needs the time and knows more about the household. If each phone sets its own alarm, it works offline, but three phones ring for one loaf. Let the reminder belong to a person and not to the item, and only that person's phones ring.

**Do time zones or summer time disturb the stamps?**
No. A stamp is a count of milliseconds since a fixed moment, the same everywhere on Earth. Zones come in only when a time is shown to a person. What does disturb it is a person who, instead of changing the zone when travelling, sets the clock itself forward by two hours. On such phones the guard of five minutes earns its place.

**How do you change the merge rule in version 6 when version 3 is still in use?**
You do not. All copies must use one rule, or they drift apart with no error. Put the new behaviour in a new field, which old versions store and ignore, and have the new version fill both for as long as the old ones matter. Then stop reading the old field, and much later stop writing it.

**The product manager wants to see "who deleted the birthday cake?"**
The log has it for 30 days: the change, the user and the time. Showing it is a decision about a household, not about a database, since "who did this" can be a cruel question between two people. The team shows who ticked an item, because it helps in a shop, and nothing else. Support can look, when a member asks.

**What would you cut if you had one month?**
The live path, clearing by reference, counters, twins and position spreading. I would keep ids, stamps, the queue, the per-list numbers, markers and the random test. The first group can be added later on the server, or in an update. The second is inside phones and stored data from the first day, and changing it means living with both versions for years.

## Exercises

1. Two people drag the same item to different positions while offline. What should happen?
2. How long should you keep the markers for deleted items?
3. Three phones hold `name` for item i9 as ("tea", 4, "ann"), ("coffee", 6, "bob") and ("cocoa", 6, "amy"), written as (value, time, device). What does every phone show after syncing?
4. Ann's phone clock is three hours slow, and she uses hybrid stamps. What happens to her changes?
5. Work out `between("7", "71")` and `between("7", "8")`.
6. Milk was ticked at 10:12, and everybody has seen it. Offline, Tom unticks it at 10:20. At home, Priya presses "Clear ticked" at 10:25. Offline, Jean ticks it again at 10:30. All three sync. What do the phones show, with deletes and with `cleared`?
7. An app has 900,000 daily users who make 40 changes a day, with a peak at six times the average and 8% of them connected at once. Work out the peak, the number of database leaders by this chapter's rule, and the number of connection servers.
8. A server is restored from an older copy and stands at 40. Phone A had seen 52. Phone B had seen 45, has been offline since, and holds two unsent changes. Phone C had seen 38. They come back in the order A, B, C, all following `heal`. What does each give, and what does each receive?
9. Write `bring_back(phone, server, horizon, ask)` for a phone with integer Lamport stamps that has been away for longer than the markers live. Unsent changes older than `horizon` may be sent only if `ask(change)` says yes, and then with a new stamp.
10. A colleague proposes a different rule for `quantity`: the larger value wins. Do all copies converge? Would you use it?
11. Invitation codes have 8 characters from an alphabet of 32, and 500,000 are open at any time. An attacker controls 1,000 addresses, each limited to 10 guesses a minute. How long until the first list opens, on average? What do you change?
12. Build the server without a log: keep only the merged fields, each with the number of its latest change. What must a phone be told so that it can notice a gap?
13. Eggs were typed as 2. Then, all offline from each other: Priya presses + twice, Tom presses − once, and Jean, who has seen nothing of either, types 6. What does everyone show at the end? What if Jean had seen Priya's steps before typing?
14. Write a test that catches phones which answer received changes with changes of their own, as in the second incident.

### Answers

**1.** Each drag changes the item's `pos` field, so the later stamp wins and the item sits in one place everywhere. A kind app briefly highlights an item whose move lost.

**2.** Until no copy can still send a change for the deleted item. Track how far each device has read, and since lost phones never catch up, add a time limit, 90 days here: refuse changes stamped before it, and let a long-absent phone reload and re-stamp its unsent changes after asking.

**3.** "coffee". Time 6 beats 4, and between the two at 6, "bob" sorts after "amy". Every phone compares the same stamps, so every phone agrees.

**4.** Changes she makes after seeing others still win, because `observe` lifts her clock past every stamp she has seen. Against changes she has not seen, her stamps look three hours old and tend to lose. A slow clock hurts only its owner, so the guard ignores it.

**5.** `between("7", "71")`: 7 and 7 are equal; 0 and 1 differ by one, giving "70" with `after` dropped; then 0 and 10 give "705". As fractions, 0.7 < 0.705 < 0.71. `between("7", "8")` gives "75".

**6.** With deletes, milk is hidden for good: `deleted` is true with the stamp of 10:25, and no edit to `ticked` touches it. With `cleared`, the field names the tick of 10:12, while the latest tick is Jean's of 10:30. They do not match, so milk is shown, ticked. That is right, as nobody has yet cleared *her* tick. The next "Clear ticked" removes it.

**7.** 36 million changes a day are 417 a second on average and 2,500 at the peak. A leader is run at 2,400 a second, so you need two, and barely: at 5% less traffic one would do, which is a good moment to ask how sure you are of the factor of six. 72,000 connections at 25,000 a server make three, or four so that one may fail.

**8.** A joins its state with the server's and returns the fields whose latest change was among 41 to 52. It receives nothing new. B returns its two unsent changes, which `heal` finds because they are part of its state, and nothing else, since A has already returned 41 to 45. B receives the effect of 46 to 52. C has nothing the server lacks and receives everything since 38, including B's two. Had B come first, it would have returned 41 to 45 and A the rest, and the end would be the same.

**9.** Take the snapshot first, so that the clock has passed every stamp in it before anything new is stamped.

```python
def bring_back(phone, server, horizon, ask):
    """Return a phone that was away longer than markers live. Gives the unsent changes that were dropped."""
    waiting, phone.pending = phone.pending, []
    phone.state, phone.seen = server.snapshot()
    for time, _, _ in phone.state.values():
        phone.clock.observe(time)
    dropped = []
    for change in waiting:
        if change["time"] >= horizon:
            phone.pending.append(change)                   # recent enough: goes as it is
            phone.apply(change)
        elif ask(change):
            phone.edit(change["item"], change["field"], change["value"])
        else:
            dropped.append(change)
    return dropped
```

One case needs thought in the app: a change for an item that has been deleted and forgotten meanwhile creates a row without a name. Ask in terms of the item, "Bread was deleted while you were away. Add it again?", and send its name as well.

**10.** They converge. "The larger wins" is a maximum too, so order, grouping and repeats do not matter. It is still a bad rule: once somebody has typed 12 by mistake, nobody can ever make it 2. Convergence is easy to get and says nothing about whether the result is wanted. For the same reason a rule like "deleted always wins" converges, and makes undo impossible.

**11.** There are $32^8 \approx 1.1 \times 10^{12}$ codes, and one in 2.2 million is open. The attacker makes 10,000 guesses a minute, so the first list opens after about 220 minutes, on average. The limit per address did little, because the attacker has many addresses. Longer codes cost nothing: with 128 random bits the same attack would take longer than the age of the universe. Keep the limit for other reasons.

**12.** The merged table gets one more column, and "after N" becomes a filter.

```python
class FieldTable:
    """A server that keeps no log: the merged fields, each with the number of the change that wrote it last."""

    def __init__(self):
        self.latest, self.rows = 0, {}         # (item, field) -> (seq, time, device, value)

    def submit(self, change):
        """Returns (number before, number now) for the push to other phones, or None if it changed nothing."""
        key = (change["item"], change["field"])
        old = self.rows.get(key)
        if old and (change["time"], change["device"]) <= old[1:3]:
            return None                        # older, or a repeat: nobody needs to hear it
        self.latest += 1
        self.rows[key] = (self.latest, change["time"], change["device"], change["value"])
        return self.latest - 1, self.latest

    def since(self, after):
        """The present value of every field written after `after`, oldest first, and the latest number."""
        return sorted((row[0], key, row[1:]) for key, row in self.rows.items() if row[0] > after), self.latest
```

If a field is written as 5 and again as 9, a phone that asks after 4 receives only 9, so a jump from 4 to 9 is normal in an answer. In a *push* it would be a gap. Telling the two apart needs the number before: a push says "from 8 to 9", and a phone standing at 4 knows that it has missed something. Repeats need no ids any more, because a change that is not newer than the row changes nothing. After a restore, epochs are needed exactly as before.

**13.** Jean's change is "set 6, having seen nothing". Priya's field holds +2 and Tom's −1, so everybody shows $6 + 2 - 1 = 7$. Had Jean seen Priya's two steps, the screen would have said 4 when she typed, and her change would say "set 6, having seen priya: 2". Then the total is $6 + (2 - 2) - 1 = 5$.

**14.** Put two phones with their rewriting rules on one list, and see whether the talking stops.

```python
def rounds_until_quiet(rewrite_one, rewrite_two, name="milk", limit=50):
    """Two phones rewrite names on arrival. Rounds until neither has anything to say, or None if they never stop."""
    server = ListLog()
    phones = [(Device("one", LamportClock()), rewrite_one), (Device("two", LamportClock()), rewrite_two)]
    phones[0][0].edit("i1", "name", name)
    for turn in range(1, limit + 1):
        before = server.latest
        for phone, rewrite in phones:
            phone.push(server.submit)
            phone.pull(server)
            shown = phone.state[("i1", "name")][2]
            if rewrite(shown) != shown:
                phone.edit("i1", "name", rewrite(shown))
        if server.latest == before and not any(phone.pending for phone, _ in phones):
            return turn
    return None
```

`rounds_until_quiet(str.capitalize, str.capitalize)` is 3, and `rounds_until_quiet(str.capitalize, str.lower)` is `None`. Run it for every pair of versions still in use, not only for the newest with itself. A stricter test forbids the pattern altogether: apply a change that came from the server, and fail if `pending` is not empty afterwards.

## Summary

A shared list must accept changes on phones that cannot reach anyone, then make every copy agree. Send changes, not copies, from a queue that survives restarts, with ids that make resending safe. Merge field by field, newest stamp first with a fixed tie-break. Each field then holds the maximum of what its phone has heard, so order and repeats stop mattering.

Agreement is not yet sense. Put things that only mean something together into one field. Let a tick remember the words it was made for, let "clear" name the tick it saw, keep steps in a total per device, and have every phone tidy in the same way.

Stamp with a hybrid clock, and refuse clocks far ahead. In the experiment here, arrival order picked the wrong winner in 45% of edits made apart, hybrid stamps in 4%.

Number changes per list, inside the transaction that stores them, so "everything after N" catches up any phone. Listen first and then ask; save first and then announce. Store order as fractional positions, and make room when two are equal. Keep deletions as markers, and refuse what is older than the oldest marker.

When a server comes back older than it was, raise its epoch and let the phones return what it lost. Membership is never merged: one place decides it, at the moment a change arrives. Text needs letter-level merging, and anything there is only one of needs a server that can say no.

Check three promises with random histories: copies agree, my unsent work stays, and what I do, I see. Break the program on purpose to learn whether the test can fail. In the field, compare digests every night, and never let a phone write because of something it received.
