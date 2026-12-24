# 10. Tracking Parcels

A courier scans each parcel at every stop, and customers want to know where theirs is. There are far more scans than questions, they come from handheld devices with poor signal, and they often arrive in the wrong order.

Storage here is modest. The hard part is meaning: working out what a pile of late, repeated and disordered facts says about one parcel, and telling the right people exactly once.

## Questions to ask first

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| Who asks, and what? | Recipients check status; senders' systems want every change; depot managers want counts; support staff want full history | Several read paths from one set of facts |
| What is a scan? | A barcode read at a place: collected, arrived, sorted, loaded, out for delivery, failed attempt, delivered, returned | The event types |
| How fresh? | Status within a minute of a scan reaching us | Processing must keep up with the peak |
| How long is history kept? | 90 days for customers, 2 years for claims, then deleted (an illustrative policy) | Hot and cold storage |
| Can scanners be offline? | For hours: rural roads, tunnels, basements | The device must store scans and send them later |
| Delivery estimates? | Out of scope; the Learning Systems book covers them in Promising a Delivery Time | Nothing here |

## What has to be true

- Every scan a courier records reaches us eventually, exactly as recorded.
- Anyone with a tracking number sees the parcel's status and history.
- Recipients hear about two events, out for delivery and delivered, once each.
- Senders receive each change; depots see what is inside them; staff hear about parcels that stop moving.

| Quality | Target |
| --- | --- |
| No lost scans | A scan stored on a handheld survives a day offline and is never lost |
| Order independence | The same scans give the same status, whatever order they arrive in |
| Freshness | Status reflects a scan within 60 s of its arrival, for 99% of scans |
| Reads | A status lookup answers within 200 ms at the 99th percentile |
| Catch-up | After a two-hour outage, statuses are fresh again within an hour |

The second row is the unusual one, and it shapes everything after it.

## Size it up

Suppose there are 5 million parcels a day and 12 scans for each one. That is 60 million scans a day, or about 700 per second on average. Allow for 5,000 at the evening peak. At 200 bytes each, a year comes to around 4.4 TB.

So the design must take in a steady flood of small writes, and answer questions about one parcel at a time. The other numbers, all illustrative, change the design more than the scans do:

| Quantity | Working | Result |
| --- | --- | --- |
| Customer lookups | 5 million parcels × 4 looks ÷ 86,400 s | About 230 a second; perhaps 2,500 in the morning rush |
| Senders polling | 2.5 million of their parcels in transit × a poll every 30 minutes | About 1,400 a second |
| Notifications | 2 per parcel; most "out for delivery" between 7 and 9 am | 10 million a day; about 700 a second at 8 am |
| Delivery photos | 5 million × 150 KB | 750 GB a day, 270 TB a year |
| Status rows for 90 days | 5 million × 90 × 250 bytes | 450 million rows, about 110 GB |

Senders' systems that poll outnumber customers six to one, so pushing changes to them is worth building. Photos outweigh scans sixty to one, so they belong in object storage. And the status table, at about 110 GB, would fit on one large machine; it is split by parcel anyway, so that catch-up writes spread across machines.

## The API

| Call | Who | What it does |
| --- | --- | --- |
| `POST /v1/scans` | Handhelds and conveyors | Up to 100 scans; the reply lists the ids now safely stored |
| `GET /v1/time` | Handhelds | The server's clock, so the device can measure its own error |
| `GET /v1/parcels/{tracking}` | Anyone with the number | Status, place, last update and recent events |
| `GET /v1/depots/{depot}/inside` | Depot managers | How many parcels are inside now |
| `POST` to the sender's address | Us, to senders | One signed event per change |

One scan looks like this:

```json
{"id": "H0417-982", "device": "H0417", "seq": 982, "parcel": "PX7K29QF",
 "type": "out_for_delivery", "place": "depot:LDS2", "device_time": 1767255120}
```

The id is the device's name plus its own running number, so it is unique without asking anyone. The reply to a batch names the ids stored, and the device deletes only those.

## Record what happened, then work out what it means

Keep every scan as a fact that never changes: *parcel, place, type, time on the device, time received*. The current status is not a fact. It is a conclusion drawn from the scans, and it can be worked out again whenever the rules improve.

![Scanners send to a log, which feeds a history store, a status table and alerts](parcel-pipeline.svg)
<p align="center">Figure 1: One stream of scans feeds several views</p>

A durable log sits in the middle. Scanners need only one thing from it, which is confirmation that a scan has been stored. Everything after the log can fall behind and catch up without losing anything.

The log is split into 64 partitions by parcel number, so every scan of one parcel lands in the same partition and is read by one consumer in arrival order. Per-parcel updates then never race. At the peak each partition sees only about 80 scans a second; the number is set by catch-up, when each must manage about 300. Each partition feeds a history writer, a *projector* that turns scans into status, depot counts and announcements, and an archiver for old history. The log keeps seven days, about 84 GB before copies, so any consumer can fall a week behind and still recover.

| Record | Kind | Kept |
| --- | --- | --- |
| Scan | A fact, never changed, stored by parcel and time | 2 years |
| Parcel | Sender, recipient and address: personal data | 90 days after delivery; erasable on request |
| Status | A conclusion, one row per parcel | 90 days |
| Depot counts, quiet-parcel timers | Conclusions held by the projector | Rebuilt on restart |
| Announcements made | Which scans customers have heard about | 30 days |

Scans carry the parcel's number, never a name or address. Erasing a person means erasing the parcel record, after which their scans are anonymous facts about a box.

## Deep dive 1: getting scans off the handheld

![A handheld sends scans 980 and 981, the server stores them and confirms, and the handheld deletes them; it sends 982 and 983, the server stores them but the reply is lost, so the handheld keeps them and sends them again; the server recognises the repeats and nothing changes](10-handheld-sync.svg)
<p align="center">Figure 2: The handheld keeps every scan until the server confirms it, so a lost reply costs only a harmless resend</p>

A courier taps "delivered" in a basement with no signal. The tap must succeed, so the handheld writes the scan to its own storage first and shows a tick at once. A background sender wakes every 30 seconds, or when signal returns, and sends the oldest unsent scans as one batch. The server writes the batch to the log, waits until three machines hold it, then replies with the stored ids, and only then does the device delete them. If the reply is lost, the batch is sent again, and the repeats are harmless because everything downstream recognises a scan by its id. Batching also matters for the battery, because waking the radio costs far more than sending a few kilobytes; the Apps in Your Pocket book covers that side in Working Without a Signal. A courier's day is a few hundred scans, well under a megabyte, so even a week offline fits easily.

| Approach | Good | Bad |
| --- | --- | --- |
| Send each scan at once; refuse it with no signal | Simple | Couriers cannot work in basements; scans typed in later are wrong |
| Store on the device, send in batches, delete on confirmation | Nothing lost; few radio wake-ups | Status lags while offline; repeats must be handled |
| Relay through the van's own unit, which has a better aerial | Works where the handheld is weak but the van is not | Another device that can fail; still needs confirmation end to end |

The second is the base; the third can be added on top, as long as the handheld deletes a scan only when the server, not the relay, confirms it.

The device numbers its scans 1, 2, 3 and so on, and keeps the counter in storage that survives a restart. The numbering buys three things: ids that need no coordination, a cheap check for repeats, and a way to notice scans that never arrived.

```python
class SequenceTracker:
    """For each handheld, which of its numbered scans have arrived. Doubles as a cheap
    way to spot repeats, and shows which scans are missing."""

    def __init__(self):
        self.upto = {}     # device -> every number from 1 to this has arrived
        self.ahead = {}    # device -> numbers above upto that arrived early

    def seen(self, device, seq):
        """Record one scan number. False if it had already arrived."""
        upto = self.upto.get(device, 0)
        ahead = self.ahead.setdefault(device, set())
        if seq <= upto or seq in ahead:
            return False
        ahead.add(seq)
        while upto + 1 in ahead:                # close the gap behind the new arrival
            upto += 1
            ahead.remove(upto)
        self.upto[device] = upto
        return True

    def missing(self, device):
        """Numbers below the highest one seen that have not arrived yet."""
        ahead = self.ahead.get(device)
        if not ahead:
            return []
        upto = self.upto.get(device, 0)
        return [n for n in range(upto + 1, max(ahead)) if n not in ahead]
```

For each device the tracker keeps a *high-water mark*, `upto`, below which everything has arrived, and a small set of numbers that arrived early. Trace handheld H0417 with `upto` at 979. Scans 980 and 981 arrive and the mark moves to 981. Then 983 and 985 arrive early, perhaps through the van's relay, so `ahead` is {983, 985} and `missing` reports [982, 984]. When 982 turns up, the mark sweeps forward to 983 and only 984 is missing. A repeat of 981 is below the mark, so `seen` returns `False`.

Random ids would also be unique, but they reveal nothing about what is missing, and spotting repeats would mean remembering every id: 60 million a day. The tracker needs one number per device, perhaps 40,000 of them, plus a handful of early arrivals. It runs in a small consumer that reads all scans keyed by device. A gap that lasts an hour after later scans have arrived means scans were lost, usually from a device that was reset or broken, and someone can go and find it while the scans may still be on it.

## Deep dive 2: late, doubled and out of order

A van drives through a tunnel. When it comes out, the scanner sends an hour of scans at once, and some of them twice. If the status table just kept the last thing to arrive, a delivered parcel could go back to "on the van".

Use the time on the device to decide what is newest, and a scan identity to ignore repeats. *Delivered* gets special treatment, because nothing except a return should follow it.

### Python
```python
FINAL = {"delivered"}
AFTER_FINAL = {"returned"}

def current_status(scans):
    unique = {scan["id"]: scan for scan in scans}
    status = None
    for scan in sorted(unique.values(), key=lambda s: (s["at"], s["id"])):
        if status in FINAL and scan["type"] not in AFTER_FINAL:
            continue
        status = scan["type"]
    return status
```

### TypeScript
```typescript
type Scan = { id: string; at: number; type: string };

const FINAL = new Set(["delivered"]);
const AFTER_FINAL = new Set(["returned"]);

function currentStatus(scans: Scan[]): string | null {
  const unique = [...new Map(scans.map((s) => [s.id, s])).values()];
  unique.sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  let status: string | null = null;
  for (const scan of unique) {
    if (status !== null && FINAL.has(status) && !AFTER_FINAL.has(scan.type)) continue;
    status = scan.type;
  }
  return status;
}
```

Because the function looks at all the scans for one parcel, the order of arrival makes no difference. A parcel has a dozen scans, so the cost is tiny.

The dictionary keyed by id drops repeats. Sorting by device time, with the id breaking ties, puts the scans in the order they happened, so the same set always gives the same answer. The loop then walks forward, letting each scan replace the status, except that once the parcel is delivered only a return may follow.

![Five scans for one parcel shown twice: in the order they happened, and in the order they arrived, with the out-for-delivery scan resent after the delivered scan and a misread depot scan arriving last](10-arrival-order.svg)
<p align="center">Figure 3: What happened, and the order in which the server heard about it</p>

Figure 3 shows one parcel's morning. A conveyor sorts it at 06:30. The driver's handheld, parked in the depot's basement, records "out for delivery" at 07:50 and "delivered" at 10:05, but only reaches the server at 10:30, and resends the 07:50 scan because a reply was lost. At 14:02 a depot scanner misreads a label and records "sorted" for this parcel by mistake:

| Arrives | Scan, by device time | Last to arrive wins | `current_status` |
| --- | --- | --- | --- |
| 06:31 | sorted, 06:30 | sorted | sorted |
| 10:30 | out for delivery, 07:50 | out for delivery | out for delivery |
| 10:30 | delivered, 10:05 | delivered | delivered |
| 10:31 | out for delivery, 07:50, again | out for delivery | delivered: a repeat |
| 14:02 | sorted, 14:00 | sorted | delivered: nothing but a return follows delivery |

The fourth row is fixed by ordering on device time and dropping repeats; the fifth only by the rule about delivery. Each simpler rule fails somewhere on this one morning:

| Rule | Result | Why it fails |
| --- | --- | --- |
| Last to arrive wins | sorted | Arrival order is not event order |
| Latest device time wins | sorted | One wrong scan overrides a delivery |
| Rank the types; never move backwards | delivered | Breaks second attempts, returns and re-sorting after a parcel goes to the wrong depot |
| Latest device time; delivery final except for a return | delivered | Holds up, and needs only one special case |

Ranking types looks attractive until real journeys appear: a parcel that fails delivery goes back to the depot and is sorted again, which a ranking calls going backwards.

### One projector, several views

Status is only one conclusion. Depot counts, customer announcements and quiet-parcel timers all depend on the same question, "which scan decides this parcel's state?", so one projector per partition answers it once and updates every view:

```python
from collections import Counter

NOTIFY = {"out_for_delivery", "delivered"}
INSIDE = {"arrived", "sorted"}           # the parcel is inside the depot named by `place`


def deciding_scan(scans):
    """The scan that sets a parcel's status, by the same rules as current_status."""
    unique = {scan["id"]: scan for scan in scans}
    top = None
    for scan in sorted(unique.values(), key=lambda s: (s["at"], s["id"])):
        if top is not None and top["type"] in FINAL and scan["type"] not in AFTER_FINAL:
            continue
        top = scan
    return top


class Projector:
    """One consumer of the log. Keeps each parcel's scans and updates every view from them."""

    def __init__(self, watch):
        self.scans = {}            # parcel -> {scan id: scan}
        self.top = {}              # parcel -> its deciding scan
        self.depot = {}            # parcel -> the depot it is inside, or None
        self.in_depot = Counter()  # depot -> parcels inside it now
        self.told = set()          # ids of scans already announced to customers
        self.watch = watch         # told about every change, to spot parcels that go quiet

    def apply(self, scan):
        """Take one scan, in any order, any number of times. Returns a scan to announce, or None."""
        parcel = scan["parcel"]
        known = self.scans.setdefault(parcel, {})
        if scan["id"] in known:
            return None                          # a repeat
        known[scan["id"]] = scan
        top = deciding_scan(known.values())
        if parcel in self.top and self.top[parcel]["id"] == top["id"]:
            return None                          # older news: nothing anyone sees has changed
        self.top[parcel] = top
        self.watch.update(parcel, top["type"], top["at"])
        place = top["place"] if top["type"] in INSIDE else None
        old = self.depot.get(parcel)
        if place != old:                         # move the parcel between depot counts
            if old is not None:
                self.in_depot[old] -= 1
            if place is not None:
                self.in_depot[place] += 1
            self.depot[parcel] = place
        if top["type"] in NOTIFY and top["id"] not in self.told:
            self.told.add(top["id"])
            return top
        return None
```

`deciding_scan` applies `current_status`'s rules but returns the whole scan, so the projector knows where and when, not just what. For clarity the projector keeps every scan in memory; a real one keeps only parcels still moving, and loads a parcel's history from the store when a scan arrives for one it has dropped. `apply` stores the new scan, drops it if it is a repeat, and finds the deciding scan. If that has not changed, the new scan was older news and nothing visible changes. Otherwise it tells the quiet-parcel watch, moves the parcel between depot counts, and decides whether to announce.

Depot counts show why "decide first, then update" matters. The obvious counter adds one on "arrived" and subtracts one on "loaded". If "loaded" is processed before a late "arrived", the count dips below zero; with the misread label above, a delivered parcel adds one to a depot for ever. Deriving the place from the deciding scan and moving the parcel from its old depot to its new one keeps every count exact in any arrival order. In this chapter's tests, 1,500 random trials of up to six journeys each, with repeats and shuffled arrival, always end with counts equal to a recount from scratch, and no count ever goes negative.

Announcements follow one rule: announce the deciding scan if customers care about its type and it has not been announced. A late "out for delivery" after "delivered" is never the deciding scan, so it stays silent. A parcel that goes out on Monday, fails, and goes out again on Tuesday gets two announcements, because they are two different scans. `apply` returns the announcement instead of sending it, which matters when history is replayed later. One more rule is worth adding: do not announce "out for delivery" if the scan is more than four hours old, because by then it misleads more than it informs.

## Deep dive 3: whose clock?

Device clocks can be wrong. Compare each one with the server's clock when it connects, and store the difference.

![The handheld sends a request at 10:00:00.000 by its own clock; the server stamps 10:02:13.400; the reply reaches the handheld at 10:00:00.600; the midpoint gives an offset of 133.1 seconds, give or take 0.3](10-clock-offset.svg)
<p align="center">Figure 4: The server's stamp falls somewhere inside the round trip, so its midpoint is the best guess</p>

The handheld notes its own time, asks the server for the time, and notes its own time again when the reply arrives. The server's stamp was taken somewhere between those two moments. Guessing the midpoint is wrong by at most half the round trip, so the quickest of several exchanges gives the best answer:

```python
def estimate_offset(samples):
    """How far the server's clock is ahead of the device's, from (device sent, server time,
    device received) triples. Uses the quickest exchange. Returns (offset, largest error)."""
    sent, server, received = min(samples, key=lambda s: s[2] - s[0])
    return server - (sent + received) / 2, (received - sent) / 2


def corrected_times(scans, offset, received_at):
    """Each scan's time on the server's clock, as (id, time). Times follow the device's own
    numbering, never run backwards, and are never later than the batch's arrival."""
    out, latest = [], None
    for scan in sorted(scans, key=lambda s: s["seq"]):
        at = min(scan["device_time"] + offset, received_at)
        if latest is not None and at < latest:
            at = latest                          # the clock jumped back; trust the numbering
        out.append((scan["id"], at))
        latest = at
    return out
```

In Figure 4 the device sends at 10:00:00.000 by its own clock, the server stamps 10:02:13.400, and the reply arrives at 10:00:00.600. The midpoint is 10:00:00.300, so the server is 133.1 seconds ahead, give or take 0.3 seconds. A second exchange that took 3.2 seconds is ignored, because its error could be more than five times larger. In tests with random, lopsided network delays, the true offset always lies within the error the function reports.

`corrected_times` applies the offset to a batch, with two guards. A scan cannot have happened after it reached the server, so times are capped at the batch's arrival. And the device's numbering is more trustworthy than its clock, so a time that would run backwards is raised to the previous scan's. Suppose a courier swaps a battery and the clock resets: scans numbered 1 to 4 read 1,000, 1,060, 5 and 65 seconds. With an offset of 200 they become 1,200, 1,260, 1,260 and 1,260. The last two have the wrong times, but they stay in the right order, which is what the status depends on. The offset itself is measured again at the next connection.

The `at` that `current_status` sorts on is this corrected time. Across different devices, corrected times are compared directly. An error of a few tenths of a second matters little when real events for one parcel are minutes apart, and the scan id settles exact ties consistently.

| Time source | Problem |
| --- | --- |
| When the server received the scan | Hours late after an offline spell, and a whole batch gets nearly one time |
| The device clock as it is | Drifts, resets, and is sometimes set by hand to the wrong time |
| The device clock plus a measured offset | Needs a connection now and then; error of a fraction of a second |
| Satellite time from the device's GPS | Accurate, but unavailable indoors, where many scans happen |

The third is the default, with satellite time as a cross-check when it is available.

## Where things are kept

| Data | Store | Size |
| --- | --- | --- |
| History, last 90 days | A wide-column store split by parcel number, sorted by time within a parcel (Chapter 3, Choosing Where Data Lives) | About 1.1 TB, kept three times |
| History, older | Object storage: one file per day per group of partitions, with a small index | Up to 2 years |
| Status | A key-value table, one row per parcel, split by parcel (Chapter 6, Splitting and Copying) | About 110 GB |
| Delivery photos | Object storage, moved to a cheaper class after 30 days | 270 TB a year |

One parcel's scans sit together, so its history is one short read. Old lookups take a second or two, which suits support staff and claims; customers rarely ask about a parcel delivered three months ago. Status could even be computed on every read from history, since a dozen rows is cheap, but the status table is what makes questions across parcels possible, such as "which parcels at this depot are still out for delivery?".

## Deep dive 4: noticing what did not happen

Alerts read the same log and spot parcels that have not moved for two days.

That sounds like reading the log, but a stuck parcel produces no scans at all. Silence has to be detected with timers: each parcel gets a deadline from its latest scan, and something must notice deadlines passing. There are three common ways:

| Approach | Cost | Delay |
| --- | --- | --- |
| A nightly query over every status row | Reads 450 million rows | Up to a day |
| A `due` column with an index, queried every 5 minutes | One more indexed write per change | Up to 5 minutes |
| A heap of deadlines in each projector | Memory, rebuilt from status rows on restart | Seconds |

The heap answers fastest; the indexed column is a good backstop that survives anything.

```python
import heapq


class StuckWatch:
    """Finds parcels that have gone quiet for too long, without looking at every parcel."""

    def __init__(self, limits):
        self.limits = limits     # status -> seconds it may last before someone should look
        self.due = {}            # parcel -> when it counts as stuck, unless news arrives
        self.heap = []           # (due, parcel), soonest first; may hold out-of-date entries

    def update(self, parcel, status, at):
        """Called whenever a parcel's deciding scan changes."""
        limit = self.limits.get(status)
        if limit is None:
            self.due.pop(parcel, None)           # delivered, returned, or not watched
            return
        self.due[parcel] = at + limit
        heapq.heappush(self.heap, (at + limit, parcel))

    def stuck(self, now):
        """Parcels whose time ran out by now, each reported once."""
        found = []
        while self.heap and self.heap[0][0] <= now:
            due, parcel = heapq.heappop(self.heap)
            if self.due.get(parcel) == due:      # skip entries that later news replaced
                del self.due[parcel]
                found.append(parcel)
        return found
```

Each status gets its own limit: a sorted parcel may wait a day, one out for delivery only 14 hours. `update` records the new deadline and pushes it onto a *heap*, a structure that always gives up its smallest entry first, in logarithmic time. It does not remove the old entry, which would mean searching the heap. Instead `stuck` pops every entry that is due and keeps only those that still match the parcel's current deadline in `due`; the rest are out of date and dropped. This is *lazy deletion*: cheap updates, with stale entries cleaned up when they surface.

Trace it. A parcel sorted at hour 0 is due at 24. It goes out for delivery at hour 4, so it is due at 18, and a second entry joins the heap. At hour 18 that entry matches and the parcel is reported. At hour 24 the old entry surfaces, no longer matches anything, and is dropped. Had the parcel been delivered at hour 12, `update` would have removed its deadline, and both entries would be dropped unreported. Parcels spend about two and a half days in transit, so some 12.5 million are watched at once. Spread over 64 projectors, each heap holds about 200,000 live entries, a few tens of megabytes.

## Deep dive 5: when the rules change

The rules for "delayed" change, or a bug in the projector produced wrong statuses for a week. Because statuses are conclusions, the fix is to work them out again:

1. Run the corrected projector over stored history, from the oldest day the change affects, into a new status table, with announcements switched off.
2. Compare the old and new tables. Count the differences by kind and read a sample, so that "12,400 parcels changed from in transit to delayed" is expected and "3 million parcels changed" is caught before anyone sees it.
3. Point reads at the new table, and keep the old one for a week.

Ninety days of history is 5.4 billion scans. At 200,000 scans a second across 64 projectors, about 3,000 each, a full rebuild takes 7 or 8 hours, so plan it overnight. Step 1 is why `apply` returns an announcement instead of sending one: a replay must not text five million people about parcels delivered last month. The same rebuild is how a new view starts, such as a count of parcels per postcode.

The alternative is a one-off script that patches the affected rows in place. It is quicker to write, but it runs once, untested, with no way back, and the next rule change needs another. A rebuild is the same code as normal running, can be repeated until the comparison looks right, and leaves the old table as the way back.

## Telling the customer

Most people check once or twice a day, so a page that fetches the status when opened is enough. Send a push message for the two events they care about: out for delivery, and delivered.

Senders' systems get webhooks instead of polling. Each event carries an event id and the scan's corrected time, and is signed so the sender can check it came from us. Delivery is retried with growing waits (Chapter 7, When Things Fail), so senders must expect repeats and drop events older than the latest they hold. Polling remains, with a limit per sender (Chapter 8, Fair Use Limits), for those who cannot receive webhooks.

## When things go wrong

| Failure | How you notice | What to do |
| --- | --- | --- |
| A handheld offline for hours | Device silent while on shift | Nothing is lost; statuses update when it reconnects; alert after 4 hours |
| The log is unavailable | Ingest errors | Devices keep buffering; afterwards consumers catch up |
| A projector bug | Spot checks, complaints | Fix it and rebuild, as in deep dive 5 |
| A malformed scan | Parse errors | Set it aside for a person (Chapter 5, Work That Can Wait) rather than blocking the partition |
| A clock reset | Offsets far outside normal | Clamp times as `corrected_times` does; flag the device |
| Scans lost on a device | A sequence gap that persists | Find the device while the scans may still be on it |

After a two-hour outage at the evening peak, 36 million scans wait in handhelds and the log. If the consumers can handle 20,000 a second while 5,000 a second keep arriving, the backlog shrinks by 15,000 a second and clears in 40 minutes, inside the one-hour target. Processing capacity of four times the peak is what the catch-up requirement costs.

## From a local courier to a national one

| Stage | Numbers | What changes |
| --- | --- | --- |
| Local | 2,000 parcels a day | One relational database; status computed on read; no log |
| Regional | 200,000 a day | A queue between ingest and processing; a status table; push messages |
| National | 5 million a day | A partitioned log; wide-column history; archive in object storage; webhooks |
| With partners | 50 million a day | Partners' scans mapped to our ids; a log per region |

The rule that status is a conclusion from facts holds at every stage, which is what makes each step an addition rather than a rewrite.

## Monitoring

| Measure | Worry when |
| --- | --- |
| Time from a scan's arrival to its status, 99th percentile | Over 60 s |
| Consumer lag, per partition | Growing for more than a few minutes |
| Share of scans that are repeats, or arrive out of order | A sudden change: a device or network problem |
| Device clock offsets | Any over 5 minutes |
| Sequence gaps older than an hour | Any |
| Stuck parcels per depot | A jump at one depot: a lost cage or a closed road |

## Questions an interviewer may ask you

**Why not just update a status column on each scan?**
Because scans arrive late, twice and out of order, and the last to arrive is often not the latest. Deriving status from all of a parcel's scans gives the same answer whatever the order, and lets you recompute when rules change.

**Do you get exactly-once processing?**
Delivery is at least once, from the handheld to the log to the consumers. The effect is exactly once because every view keys on the scan id and recomputes from the set of scans, so a repeat changes nothing.

**Why split the log by parcel rather than by device?**
Every view is about a parcel, so one consumer should see all of a parcel's scans. Splitting by device would scatter a parcel across consumers. The one per-device job, gap tracking, reads its own stream.

**How would you add a live map of the van?**
As separate data. GPS points every few seconds are a different stream, useful for minutes and then discarded, and should not be mixed into scans, which are kept for years.

**A damaged box is repacked with a new label. What happens?**
The depot records a "relabelled" scan on the old parcel naming the new number. Lookups of the old number follow the link, and the old parcel's status shows "relabelled", which counts as final for the stuck-parcel watch. Senders hear about the new number through their webhook.

**A large sender wants every event for a million parcels each morning.**
That is a bulk export, not a million webhooks: a nightly job reads the day's history for that sender's parcels and writes one file to object storage, with a signed link. Webhooks stay for changes they need at once.

## Exercises

1. A parcel's scans arrive in this order: delivered (10:05), sorted (06:30), out for delivery (07:50), returned (16:00), delivered (10:05) again. What does `current_status` return after each arrival?
2. A handheld's three time exchanges are (sent, server, received): (500.0, 610.4, 500.8), (900.0, 1010.1, 900.2) and (1300.0, 1411.0, 1302.0). What offset does `estimate_offset` return, and how sure is it?
3. The consumers can handle 12,000 scans a second. After a one-hour outage at a peak of 5,000 a second, how long until they have caught up?

### Answers

**1.** Delivered; delivered, since sorted happened earlier; delivered again for the same reason; returned, the one type allowed after delivery; returned, since the repeat is dropped.

**2.** The round trips are 0.8, 0.2 and 2.0 seconds, so the second is used. Its midpoint is 900.1, so the offset is 1010.1 − 900.1 = 110.0 seconds, give or take 0.1.

**3.** The backlog is 18 million scans. It shrinks by 12,000 − 5,000 = 7,000 a second, so it clears in about 2,570 seconds, roughly 43 minutes, assuming the peak continues.

## What to say in an interview

Start from the shape: a flood of small facts that arrive late, twice and out of order, and a few kinds of question about one parcel. Then the decisions. Store scans as facts in a log partitioned by parcel; make handhelds keep every scan until it is confirmed; derive status from all of a parcel's scans by device time, so arrival order cannot matter; correct device clocks from timed exchanges; detect silence with timers; and rebuild any view from history when rules change. Back each with a number: 700 scans a second on average, 5,000 at peak, 40 minutes to catch up after an outage.

## Summary

Tracking parcels is about turning unreliable facts into reliable conclusions. Keep every scan unchanged; let handhelds store scans until the server confirms them, and number them so repeats and gaps are cheap to spot. Decide status from all of a parcel's scans, ordered by corrected device time, so lateness, repeats and disorder change nothing, and let one projector derive status, depot counts and announcements from the same deciding scan. Correct clocks with timed exchanges, notice silence with timers, push news to customers and senders once, and keep the power to recompute everything from history when the rules change.
