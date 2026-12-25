# 10. Tracking Parcels

A courier scans each parcel at every stop, and customers want to know where theirs is. There are far more scans than questions, they come from handheld devices with poor signal, and they often arrive in the wrong order.

Storage here is modest. The hard part is meaning: working out what a pile of late, repeated and disordered facts says about one parcel, and telling the right people once.

The company in this chapter, its numbers and all its incidents are invented. Its tables of measurements come from running the listings on invented parcels, so they show how the design behaves and not what any real carrier sees.

## How to read this chapter

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| The shape | From "Twenty minutes of questions" to "The photo at the door" | Take the design from questions to tables, and lose nothing on the way in |
| The meaning | From "Late, doubled and out of order" to "One scan, four hundred parcels" | Write a rule whose answer cannot depend on the order of arrival, and prove it |
| The clockwork | From "Catching up in the right order" to "When the rules change" | Recover quickly, count honestly, notice silence, and change your mind |
| The outside | From "Telling people, once" to "Three designs we turned down" | Deal with customers, senders, other carriers, snoopers and critics |
| The years after | From "How do you test a thing like this?" to the summary | Test it, run it, pay for it, grow it, and defend it in an interview |

On a first reading, take the first two stretches and skip the code of `CageJoin`. A second reading is for the simulations and the incidents. The night before an interview, read "Three designs we turned down", the mock interview and the questions, and do exercises 1, 3, 5 and 7 with a pen.

Chapters 1 to 6 are assumed: rough numbers, stores and indexes, logs and queues, followers and partitions. Where one of them did the groundwork, this chapter names it and moves on.

## Twenty minutes of questions

You have been asked to replace the tracking system of a parcel company. In the room are Dilys, who runs operations, and Tom from customer service.

**You:** What is a scan, exactly?

**Dilys:** Somebody or something reads the barcode. The belt in the depot does it, the courier does it at the door.

**You:** So it's a statement: this reader saw this parcel here, at this time. Can it be wrong?

**Dilys:** The belts misread a label now and then. And couriers tap the wrong parcel. One delivery in five hundred, about, and mostly they notice within a few minutes.

**You:** What can they do about it?

**Dilys:** At the moment? Ring the depot.

**Tom:** Who then ring me.

> A question about the noun turned up a requirement nobody had written: facts can be wrong, and there must be a way to take one back.

**You:** When a courier has no signal, what happens?

**Dilys:** The device beeps red. They write it on paper and type it in at the depot, in the evening.

**You:** With what time?

**Dilys:** With whatever time it is when they type it.

**You:** Tom, what do people ring you about?

**Tom:** Three things. "It says delivered and I haven't got it." "It hasn't moved for three days." And "it said out for delivery, then delivered, then out for delivery again". That last one takes ten minutes to explain, because I don't understand it either.

**You:** Does anybody find out about the parcel that hasn't moved, before the customer rings?

**Dilys:** No. How would we? There's nothing to see.

Three calls, three parts of the design: evidence for a delivery, a watch for silence, and a status that never runs backwards by accident. The rest of the questions went faster.

| Question | Answer assumed | What it changes |
| --- | --- | --- |
| Who asks, and what? | Recipients check status; senders' systems want every change; depot managers want counts; support staff want full history | Several read paths from one set of facts |
| Which kinds of scan are there? | Collected, arrived, sorted, loaded, out for delivery, failed attempt, delivered, returned | The event types |
| How fresh? | Status within a minute of a scan reaching us | Processing must keep up with the peak |
| How long is history kept? | 90 days for customers, 2 years for claims, then deleted (an illustrative policy) | Hot and cold storage |
| Can scanners be offline? | For hours: rural roads, tunnels, basements | The device must store scans and send them later |
| Do parcels travel with other carriers? | One in twelve finishes its journey abroad, with a partner | Scans that are not in our format |
| Delivery estimates? | Out of scope; the Learning Systems book covers them in Promising a Delivery Time | Nothing here |

## What has to be true

- Every scan a courier records reaches us eventually, exactly as recorded.
- Anyone with a tracking number sees the parcel's status and history.
- Recipients hear about two events, out for delivery and delivered, once each.
- Senders receive each change; depots see what is inside them; staff hear about parcels that stop moving.
- A mistaken scan can be withdrawn, and stays on record as withdrawn.

| Quality | Target |
| --- | --- |
| No lost scans | A scan stored on a handheld survives a day offline and is never lost |
| Order independence | The same scans give the same status, whatever order they arrive in |
| Freshness | Status reflects a scan within 60 s of its arrival, for 99% of scans |
| Reads | A status lookup answers within 200 ms at the 99th percentile |
| Catch-up | After a two-hour outage, statuses are fresh again within an hour |

The second row is the unusual one, and it shapes everything after it. Notice also where the freshness clock starts: at the scan's *arrival*. Nobody can promise a time from the scan itself while the scanner is in a basement, and a promise that includes other people's basements will be broken every day.

## Size it up

Suppose there are 5 million parcels a day and 12 scans for each one. That is 60 million scans a day, or about 700 per second on average. Allow for 5,000 at the evening peak, when 180 depots all sort at once. At 200 bytes each, a year comes to around 4.4 TB.

So the design must take in a steady flood of small writes, and answer questions about one parcel at a time. The other numbers, all illustrative, change the design more than the scans do:

| Quantity | Working | Result |
| --- | --- | --- |
| Customer lookups | 5 million parcels × 4 looks ÷ 86,400 s | About 230 a second; perhaps 2,500 in the morning rush |
| Senders polling | 2.5 million of their parcels in transit × a poll every 30 minutes | About 1,400 a second |
| Notifications | 2 per parcel; most "out for delivery" between 7 and 9 am | 10 million a day; about 700 a second at 8 am |
| Delivery photos | 5 million × 150 KB | 750 GB a day, 270 TB a year |
| Status rows for 90 days | 5 million × 90 × 250 bytes | 450 million rows, about 110 GB |
| Parcels on their way | 5 million a day × 2.5 days each, by Little's law | 12.5 million |

Senders' systems that poll outnumber customers six to one, so pushing changes to them is worth building. Photos outweigh scans sixty to one, so they belong in object storage. And the status table, at about 110 GB, would fit on one large machine; it is split by parcel anyway, so that catch-up writes spread across machines.

Now look at the same scans from the devices' side. About 40,000 couriers are out on a working day, each with one handheld. A courier delivers some 125 parcels, and with the morning's loading and the afternoon's collections makes a few hundred scans. That is under 100 KB, so a handheld could hold a year of them without noticing. The belts and gates in the depots make most of the rest, on wired networks.

Which of these numbers would hurt if it were wrong by a factor of three? Scans at 180 million a day would need more partitions and no new idea. Lookups at three times the rate would still be modest. But if the *peak* were 15,000 a second and the system could process 20,000, catching up after an outage would take four times as long as planned, because only the difference between the two clears a backlog. The awkward number is the gap between peak and capacity, and it gets a section of its own.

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
{"id": "H0417.2-982", "device": "H0417.2", "seq": 982, "parcel": "PX7K29QF4MTR",
 "type": "out_for_delivery", "place": "depot:LDS2", "device_time": 1772524067}
```

The id is the device's name plus its own running number, so it is unique without asking anyone. (The `.2` in the name is explained when the handheld gets its own section.) The reply to a batch names the ids stored, and the device deletes only those.

```text
POST /v1/scans        a batch of 100 from H0417.2
200 OK
{"stored": ["H0417.2-982", "H0417.2-983", ...], "not_yet": ["H0417.2-1009"], "received": 1772533812.4}
```

`stored` has one exact meaning, "we hold this and will never ask you for it again". A batch holds scans of a hundred different parcels, which belong to many partitions of the log, and one partition may be unable to take its share just then. So a batch can succeed in part, and the device keeps whatever is not named.

What about a scan the server cannot make sense of: an unknown type, a label with a sign that no label contains? The natural reply is an error. Think about what the device does with it. It keeps the scan, sends it again in 30 seconds, is refused again, and goes on until its battery is flat. If the server refuses the *batch* because one scan is bad, 99 good scans wait behind it for ever. So the server stores what it does not understand, marks it for a person to look at, and confirms it. **Confirming a scan means that we have it, and not that we agree with it.**

| Reply | When | What the device does |
| --- | --- | --- |
| 200, all in `stored` | The usual case, including scans we have had before | Deletes them |
| 200, some in `not_yet` | A partition is unavailable | Keeps those, sends them with the next batch |
| 401 | We do not know this device | Keeps everything, tells the courier to report it |
| 413 | More than 100 scans, or over 64 KB | Halves the batch |
| 429 or 503, with `Retry-After` | Too much at once, or a failure on our side | Keeps everything, waits as told |

No reply tells the device to throw a scan away, and that is deliberate. A bug in the server can then delay a scan but never destroy one.

A lookup answers the question people have, "where is it?", and then shows the evidence.

```text
GET /v1/parcels/PX7K29QF4MTR
200 OK
{"status": "delivered", "at": "2026-03-03T10:05:00Z", "place": "LS6",
 "events": [{"type": "delivered", "at": "2026-03-03T10:05:00Z", "place": "LS6"},
            {"type": "out_for_delivery", "at": "2026-03-03T07:50:00Z", "place": "Leeds"},
            {"type": "sorted", "at": "2026-03-03T06:30:00Z", "place": "Leeds"}],
 "as_of": "2026-03-03T10:30:19Z"}
```

Times are when things happened. `as_of` is when we last heard anything, and the page prints it, because "out for delivery at 07:50" reads differently at noon if we last heard from the van at 11:58 or at 07:51. Scans that did not count are left out here: the customer has no use for the misread label, and Tom's team see it on their own page, greyed, with the reason.

An unknown number gets a 404 with a sentence that is true in both of the cases that cause it: "We have no parcel with this number yet. If the sender has just given it to you, try again this evening."

## Record what happened, then work out what it means

Keep every scan as a fact that never changes: *parcel, place, type, time on the device, time received*. The current status is not a fact. It is a conclusion drawn from the scans, and it can be worked out again whenever the rules improve.

![Scanners send to a log, which feeds a history store, a status table and alerts](parcel-pipeline.svg)
<p align="center">Figure 1: One stream of scans feeds several views</p>

The difference is easy to blur, because the first is often written down as if it were the second. "Scanned at the Leeds belt at 06:30 as PX7K29QF4MTR" is a fact, even if the belt misread the label: the belt did report that. "The parcel is in Leeds" is a conclusion. When a conclusion turns out wrong, you want to be able to go back to what was reported and think again. A system that stores only conclusions has nothing to go back to.

A durable log sits in the middle. Scanners need only one thing from it, which is confirmation that a scan has been stored. Everything after the log can fall behind and catch up without losing anything.

The log is split into 64 partitions by parcel number, so every scan of one parcel lands in the same partition and is read by one consumer in arrival order. Per-parcel updates then rarely race, and we will deal with the times when they do. At the peak each partition sees only about 80 scans a second; the number is set by catch-up, when each must manage about 300. Each partition feeds a history writer, a *projector* that turns scans into status, depot counts and announcements, and an archiver for old history. The log keeps seven days, about 84 GB before copies, so any consumer can fall a week behind and still recover.

### Do we need a log at all?

Not because of the rate. 5,000 scans a second in batches of 100 are 50 transactions a second and one megabyte. A single relational database takes that without effort, and a table of scans with a growing number is already most of a log: readers remember how far they have come and ask for what follows. At 200,000 parcels a day I would build exactly that.

Two things change the answer at this size. The first is independence. The database that serves lookups, depot screens and rebuilds will have a bad evening sooner or later, and on that evening 40,000 handhelds must still get their confirmations. A log does one simple job, appending to a file on three machines, and has few ways to fail at it. The second is the number of readers. Status, history, archive, gap tracking, the cage join and any experiment of next year each read all scans at their own speed. In a database every one of them is more load on the machine that everybody shares.

The price is a second system to run, and the delay between storing a scan and seeing it. The freshness target of 60 seconds was the question that decided whether we can pay it. Had Dilys said "at once, always", this design would look different.

### Why sixty-four?

The number of partitions is a small calculation with two sides. From below: a projector talks to a store over the network several times per batch, and suppose that lets one of them process about 500 scans a second. To catch up at 20,000 a second takes at least 40 projectors, and one partition is read by one projector, so there must be at least 40 partitions. From above: every partition is a file to keep open on three machines, a position to store and a batch that gets smaller as they multiply. At 1,000 partitions the evening peak would bring each one five scans a second, and nearly every batch would hold a single scan.

Sixty-four gives each projector 312 a second while catching up, about 60% of what it can do. On an ordinary afternoon sixteen processes can share the work, four partitions each, and nobody has to touch the log when evening comes. Processes are added until there are 64 of them. After that, more machines would stand idle.

### What is kept, and what can be thrown away

| Record | Kind | Kept |
| --- | --- | --- |
| Scan | A fact, never changed, kept together by parcel | 2 years |
| Parcel | Sender, recipient and address: personal data | 90 days after delivery; erasable on request |
| Status | A conclusion, one row per parcel | 90 days |
| Depot counts, quiet-parcel timers | Conclusions held by the projector | Rebuilt on restart |
| Announcements made | A fact: what customers have been told | 30 days |

Everything marked "conclusion" may be thrown away on a bad day. Nothing marked "fact" may. When somebody proposes a new table, ask which of the two it is, and most arguments about how carefully to store it are over.

## The tables, and the questions they answer

Written as SQL, the views are four small tables. The version here runs in SQLite, which is enough for one partition and for every test in this chapter. At the company's size each table lives in a store split by parcel number.

```python
VIEWS = """
create table if not exists scans (            -- facts: added, never changed
    parcel   text not null,
    id       text not null,
    type     text not null,
    place    text,
    at       real not null,                   -- when it happened, on the server's clock
    received real not null,                   -- when it reached us
    voids    text,                            -- for a void: the id of the scan it cancels
    primary key (parcel, id)
) without rowid;

create table if not exists status (           -- conclusions: one row per parcel, may be rebuilt
    parcel text primary key,
    type   text not null,
    place  text,
    at     real not null,
    known  integer not null                   -- how many scans this was concluded from
) without rowid;
create index if not exists status_by_place on status (place, type, at);

create table if not exists announcements (    -- one row per message owed or sent
    scan_id text primary key,
    parcel  text not null,
    type    text not null,
    owed_at real not null,
    sent_at real
) without rowid;
create index if not exists announcements_owed on announcements (owed_at) where sent_at is null;

create table if not exists positions (part integer primary key, next integer not null);
"""


def conclude(db, parcel, now):
    """Draw one parcel's status from all of its scans, and note a message if customers should hear of it."""
    columns = ("id", "type", "place", "at", "voids")
    rows = db.execute(f"select {', '.join(columns)} from scans where parcel = ?", (parcel,)).fetchall()
    top = deciding_scan(standing([dict(zip(columns, row)) for row in rows]))
    if top is None:                                                # every scan has been voided
        db.execute("delete from status where parcel = ?", (parcel,))
        return
    db.execute("insert into status values (?, ?, ?, ?, ?) on conflict do update set type = excluded.type, "
               "place = excluded.place, at = excluded.at, known = excluded.known where excluded.known >= status.known",
               (parcel, top["type"], top["place"], top["at"], len(rows)))
    if top["type"] in NOTIFY:
        db.execute("insert into announcements values (?, ?, ?, ?, null) on conflict do nothing",
                   (top["id"], parcel, top["type"], now))


def project(db, part, start, scans, now=0):
    """Apply records start, start + 1, ... of one partition to every view, all or nothing.
    False: the position is not `start`, so another projector has this partition and this one must stop."""
    db.execute("begin immediate")
    try:
        db.execute("insert into positions values (?, 0) on conflict do nothing", (part,))
        mine = db.execute("update positions set next = ? where part = ? and next = ?",
                          (start + len(scans), part, start)).rowcount == 1
        for scan in scans if mine else []:
            db.execute("insert into scans values (:parcel, :id, :type, :place, :at, :received, :voids) "
                       "on conflict do update set at = excluded.at where excluded.at < scans.at", {"voids": None, **scan})
        for parcel in dict.fromkeys(scan["parcel"] for scan in scans if mine):
            conclude(db, parcel, now)
    except BaseException:
        db.execute("rollback")
        raise
    db.execute("commit")
    return mine
```

`conclude` and `project` use rules defined in the next stretch; read them again after "A projector that can be killed, or doubled". For now, look at the tables and at what each key makes cheap. These are the plans SQLite prints for the five questions the system asks all day:

| Question | Asked by | Plan |
| --- | --- | --- |
| All scans of one parcel | The projector, a tracking page | `SEARCH scans USING PRIMARY KEY (parcel=?)` |
| One parcel's status | Every lookup | `SEARCH status USING PRIMARY KEY (parcel=?)` |
| Parcels still out for delivery from Leeds, oldest first | The depot manager, at five | `SEARCH status USING COVERING INDEX status_by_place (place=? AND type=?)` |
| How many are inside Leeds? | The depot manager, all evening | `SEARCH status USING COVERING INDEX status_by_place (place=? AND type=?)` |
| Messages owed but not sent | The message sender | `SCAN announcements USING INDEX announcements_owed` |

The last line says SCAN and is still cheap, because that index contains only rows with no `sent_at`. It is as long as the queue of unsent messages, which is usually a few dozen entries, however many million rows the table has.

**Why is the key of `scans` the parcel and the id, and not the parcel and the time?** A history sorted by time looks tidier, and the first version of this design had it. The trouble comes with repeats. The same scan can reach the server twice with slightly different corrected times, for reasons that the section on clocks explains. With the time in the key those are two rows, and the parcel has been sorted twice. With the id as the key the second copy finds the first. The price is sorting a dozen rows in memory when they are read, which costs a few millionths of a second. An identity belongs in the key; an estimate does not.

**Why does `status` exist at all?** A dozen rows are quick to read, and `current_status`, which you will meet shortly, could run on every lookup. For lookups alone I would do that, and drop a table. The third and fourth questions decide it. "Which parcels are still out for delivery from Leeds?" cannot be answered from scans without reading every parcel's.

**What is `known`?** The number of scans that the conclusion was drawn from. It looks like a curiosity and will turn out to do three jobs: settling races between two projectors, telling senders' systems which of two messages is newer, and surviving a rebuild.

### A parcel that everybody watches

An ordinary parcel is looked up four times in two and a half days, by one person. A cache in front of the lookups would nearly always miss, since by the second look the first answer is hours old. So the service reads the status table, one row by its key, and 2,500 of those a second is a quiet morning for a store split over a few machines.

Then a radio station sends a giant cardboard bear around the country by parcel, and publishes the number. 300,000 people keep the page open, and it asks again every ten seconds. That is 30,000 lookups a second for a single row on a single machine. For this day, and for hardly any other, there is a small cache: each web server remembers an answer for ten seconds, and 20 web servers then ask the store twice a second between them. Chapter 4, Caching With Care, has the details. What belongs here is `as_of`, which travels inside the cached answer. A page that is ten seconds old says so, and nobody has to wonder which of two screens is right.

### How much is a day?

| Data | Store | Size |
| --- | --- | --- |
| History, last 90 days | A wide-column store split by parcel number (Chapter 3, Choosing Where Data Lives) | About 1.1 TB, kept three times |
| History, older | Object storage: one file per day, with a small index | Up to 2 years |
| Status | One row per parcel, split by parcel (Chapter 6, Splitting and Copying) | About 110 GB |
| Delivery photos | Object storage, moved to a cheaper class after 30 days | 270 TB a year |

### Two years in a cupboard

After 90 days nobody looks at a parcel's scans except to settle a claim, a few hundred times a day. Four terabytes a year in a database, kept three times, is a lot of furniture for that. The archive is a file per day in object storage instead. Two demands seem to conflict: it should be small, which wants big compressed blocks, and one parcel should be found without reading the whole file, which wants small ones. Sorting settles it.

```python
import zlib
from itertools import groupby


def write_archive(scans, per_block=2_000):
    """One day's scans as (file, index). Blocks hold whole parcels, sorted by number, about `per_block` scans each;
    the index has the first parcel, the start and the length of every block."""
    data, index, lines, first = bytearray(), [], [], None

    def close():
        block = zlib.compress("\n".join(lines).encode(), 9)
        index.append((first, len(data), len(block)))
        data.extend(block)

    ordered = sorted(scans, key=lambda s: (s["parcel"], s["at"]))
    for parcel, group in groupby(ordered, key=lambda s: s["parcel"]):
        if len(lines) >= per_block:
            close()
            lines, first = [], None
        first = first or parcel
        lines.extend(json.dumps(scan, separators=(",", ":")) for scan in group)
    if lines:
        close()
    return bytes(data), index


def find_in_archive(data, index, parcel):
    """(the parcel's scans, bytes read from the file). Reads one block, or none."""
    at = bisect.bisect_right([first for first, _, _ in index], parcel) - 1
    if at < 0:
        return [], 0
    _, start, length = index[at]
    rows = map(json.loads, zlib.decompress(data[start:start + length]).decode().splitlines())
    return [row for row in rows if row["parcel"] == parcel], length
```

The function sorts a day's scans by parcel, cuts them into blocks of about 2,000 and compresses each block by itself. The index has one line per block. To find a parcel, look in the index for the last block that starts at or before it, fetch that range of bytes and unpack it.

I ran it on the scans of 20,000 invented parcels, 244,549 rows of 110 bytes each as plain JSON:

| Layout | Bytes a scan | Read to find one parcel |
| --- | --- | --- |
| Plain, in order of arrival | 110 | The whole file |
| Compressed whole, in order of arrival | 18.2 | The whole file |
| Sorted by parcel, compressed in 122 blocks | 19.2 | One block, 38 KB |

Finding a parcel costs 38 KB of reading in place of 4.7 MB, and the file grows by 5%. The index is 3.5 KB for these 122 blocks; for the company's 60 million scans a day it would be under a megabyte, small enough to keep in memory for the days people ask about.

A claim comes with an approximate date, so support looks in three or four daily files, which takes a second or two. And the layout makes one more job trivial. When a day is two years old, its file is deleted. Nobody has to go through a table looking for rows that have expired.

## Getting scans off the handheld

![A handheld sends scans 980 and 981, the server stores them and confirms, and the handheld deletes them; it sends 982 and 983, the server stores them but the reply is lost, so the handheld keeps them and sends them again; the server recognises the repeats and nothing changes](10-handheld-sync.svg)
<p align="center">Figure 2: The handheld keeps every scan until the server confirms it, so a lost reply costs only a harmless resend</p>

A courier taps "delivered" in a basement with no signal. The tap must succeed, so the handheld writes the scan to its own storage first and shows a tick at once. A background sender wakes every 30 seconds, or when signal returns, and sends the oldest unsent scans as one batch. The server writes the batch to the log, waits until three machines hold it, then replies with the stored ids, and only then does the device delete them. If the reply is lost, the batch is sent again, and the repeats are harmless because everything downstream recognises a scan by its id. Batching also matters for the battery, because waking the radio costs far more than sending a few kilobytes; the Apps in Your Pocket book covers that side in Working Without a Signal.

| Approach | Good | Bad |
| --- | --- | --- |
| Send each scan at once; refuse it with no signal | Simple | Couriers cannot work in basements; scans typed in later are wrong |
| Store on the device, send in batches, delete on confirmation | Nothing lost; few radio wake-ups | Status lags while offline; repeats must be handled |
| Relay through the van's own unit, which has a better aerial | Works where the handheld is weak but the van is not | Another device that can fail; still needs confirmation end to end |

The second is the base; the third can be added on top, as long as the handheld deletes a scan only when the server, not the relay, confirms it.

```python
import json
import sqlite3


class Handheld:
    """The part of a handheld that must not forget. A scan is on its own storage before the courier sees a tick."""

    def __init__(self, path, device):
        self.device = device
        self.db = sqlite3.connect(path, isolation_level=None)      # each statement is a transaction of its own
        self.db.execute("pragma synchronous = full")               # "committed" survives a dead battery
        self.db.execute("create table if not exists outbox "
                        "(seq integer primary key autoincrement, scan text not null)")

    def record(self, parcel, kind, place, now):
        """Store one scan and return its id. The tick may be shown once this has returned."""
        scan = {"device": self.device, "parcel": parcel, "type": kind, "place": place, "device_time": now}
        seq = self.db.execute("insert into outbox (scan) values (?)", (json.dumps(scan),)).lastrowid
        return f"{self.device}-{seq}"

    def batch(self, limit=100, newest_first=False):
        """Up to `limit` scans that no server has confirmed yet. Asking again gives the same ones."""
        rows = self.db.execute(f"select seq, scan from outbox order by seq {'desc' if newest_first else 'asc'} limit ?",
                               (limit,))
        return [{"id": f"{self.device}-{seq}", "seq": seq, **json.loads(scan)} for seq, scan in rows]

    def confirmed(self, ids):
        """The server holds these, so forget them. A scan it did not name stays."""
        for one in ids:
            device, _, seq = one.rpartition("-")
            if device == self.device:
                self.db.execute("delete from outbox where seq = ?", (int(seq),))
```

It is under forty lines, and three of its details are the kind that get lost in review.

`synchronous = full` makes the database wait for the storage at every commit. SQLite has a faster and very popular pairing, write-ahead logging with `synchronous = normal`, and its documentation says plainly what it gives up: the file stays consistent, but a transaction that was committed just before a power loss may be gone afterwards. On a server with a battery behind it that is often a fair trade. On a device whose battery the courier pulls out when the screen freezes, it breaks the only promise the tick makes.

`autoincrement` looks like decoration, since SQLite numbers rows by itself. Without the word it gives a new row the largest number in the table plus one, and an *empty* table starts again at 1. This table is empty several times an hour, whenever everything has been confirmed. The next scan would be number 1 again, with the id of the morning's first scan, and the server would drop it as a repeat. With `autoincrement` the database remembers the highest number it ever gave out.

`batch` returns the same scans until they are confirmed, and changes nothing. A sender that marks scans as "sent" when it sends them has to unmark them when no reply comes, and will one day crash between the two.

The tests for this chapter run a dozen handhelds through sixty random steps each: recording, sending, losing half of the replies, and pulling the battery. Every scan arrives, and no number is used twice.

### Which scans have arrived?

The numbering buys three things: ids that need no coordination, a cheap check for repeats, and a way to notice scans that never arrived.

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

### A device that starts again at one

Suppose H0417 is dropped in a puddle, repaired and wiped. Its database is gone, and with it the counter. Its first scan is number 1, and `seen("H0417", 1)` says `False`, a repeat. So would the next thousand or so be, and all of them would vanish without an error anywhere.

The cure is in the name. When a device is set up, the server gives it a name that has never been used: H0417.1 when it was bought, H0417.2 after the puddle. The part after the dot is an *enrolment*, and every counter belongs to one enrolment. The tracker needs no change, since to it H0417.2 is simply a device it has not met.

And keep an alarm for the cases nobody thought of. Two scans with the same id and *different parcels* cannot be a repeat. The gap tracker reads everything a device sends, so it can keep a short fingerprint of each of the last thousand scans and compare. That count should be zero for ever. "An incident with a repaired handheld", later in this chapter, is about a company that had the ids and not the alarm.

## The photo at the door

Along with "delivered" goes a photo of the parcel where it was left. A scan is 200 bytes and a photo 150,000, so one photo weighs as much as 750 scans. It would be natural to put both into the same outbox, and it would go wrong in exactly the places the outbox was made for.

Take a village where the signal manages 20 KB a second, for 40 seconds between two hills. A scan needs a hundredth of a second, a photo seven and a half. If ten deliveries wait in one queue, each with its photo, the batch needs 75 seconds. It breaks off at 40, starts again in the next village and breaks off again. Nothing arrives all morning, although each of those windows had room for all the scans several hundred times over.

So the device has two queues. Scans always go first. Photos follow when no scan is waiting, one at a time and in pieces of 64 KB, so that a broken connection costs one piece. What is left in the evening goes over the depot's own network. A courier with 125 deliveries comes home with at most 19 MB. All of them together are the 750 GB of our estimate, and spread over two hours and 180 depots it is about 0.6 MB a second for each.

Now the scan arrives hours before its photo. How do the two find each other? The device computes a fingerprint of the photo, a SHA-256 hash of its bytes, and writes it into the scan. The photo is stored under that same fingerprint as its name. Four things follow at no further cost:

- The page can say "photo to follow", because the scan knows there is one.
- Sending a photo twice stores the same bytes under the same name, which is as harmless as a repeated scan.
- The store can check on arrival that the bytes match the name, so a damaged upload is noticed.
- Nobody can exchange the photo afterwards without the name giving it away. For a disputed delivery that is worth a good deal.

The bytes go straight from the device to object storage. The service only hands out permission, in the form of an address that is valid for a few minutes and for one name. 750 GB a day would otherwise pass through machines that have nothing to add to it.

The device deletes a photo when the store has confirmed it, by the same rule as for scans. And there is an alarm of the same family as the sequence gaps: a scan whose photo has not come after 24 hours. It usually means a broken device, and now and then a courier who has found out how to photograph nothing.

## Late, doubled and out of order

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

Figure 3 shows the morning of parcel PX7K29QF4MTR, Tuesday 3 March. A conveyor sorts it at 06:30. The driver's handheld, parked in the depot's basement, records "out for delivery" at 07:50 and "delivered" at 10:05, but only reaches the server at 10:30, and resends the 07:50 scan because a reply was lost. At 14:02 a depot scanner misreads a label and records "sorted" for this parcel by mistake:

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

How often does it matter? In the 20,000 invented journeys used through this chapter, 15% of handheld scans meet a dead spot and 3% are sent twice. Of 244,549 arrivals, 1,936 are repeats and only 198 come in behind a later scan of the same parcel: fewer than one in a thousand. That smallness is a trap. A system that shows the last thing to arrive passes every demonstration and nearly every test. At four in the afternoon of the delivery day it is wrong about 125 of the 20,000 parcels, nearly all of them delivered and shown as something else. For 5 million parcels that would be 31,000 people looking at the wrong answer, and Tom's telephone.

## Why the order cannot matter

"Makes no difference" is a claim about every possible order, so it deserves an argument and not only an example. The argument has two halves.

First, the server's knowledge of a parcel is a *set* of scans. When a scan arrives, it is added to the set. Adding to a set has three useful properties. It does not matter which of two scans is added first. It does not matter whether they are added one by one or merged from two sets collected elsewhere. And adding the same scan again changes nothing. So whatever the tunnels, relays and resends did, once the same scans have arrived, the same set is there.

Second, the status is worked out from the set and from nothing else. `current_status` sorts before it walks, and ties are broken by id, so it cannot tell in which order the set was filled. The same set gives the same answer.

Each half has a condition hidden in it, and dropping either condition breaks the result.

**The summary must not forget.** Suppose you store one row per parcel, and overwrite it when a scan with a later device time comes in. To respect deliveries, only a return may overwrite "delivered". That is one conditional update in SQL, with no history to keep, and it looks equivalent. The program below tries every order of arrival.

```python
from itertools import permutations

RANK = ["collected", "arrived", "sorted", "out_for_delivery", "failed", "delivered", "returned"]


def last_to_arrive(scans):
    return scans[-1]["type"]


def highest_rank(scans):
    return max((scan["type"] for scan in scans), key=RANK.index)


def guarded_update(scans):
    """One row per parcel, overwritten only by a later device time; after a delivery, only by a return."""
    at = status = None
    for scan in scans:
        if at is not None and scan["at"] <= at:
            continue
        if status in FINAL and scan["type"] not in AFTER_FINAL:
            continue
        at, status = scan["at"], scan["type"]
    return status


def wrong_orders(rule, journey, right):
    """(orders of arrival after which `rule` shows something other than `right`, all orders)"""
    scans = [{"id": str(n), "at": n, "type": kind} for n, kind in enumerate(journey)]
    orders = list(permutations(scans))
    return sum(rule(list(order)) != right for order in orders), len(orders)
```

`guarded_update` is that single row. `wrong_orders` numbers the scans of a journey in the order in which they happened, shuffles them in every way, and counts the orders after which a rule shows the wrong thing.

| Rule | Misread after delivery | Failed, back at the depot | Sent back |
| --- | --- | --- | --- |
| Last to arrive | wrong in 18 of 24 | 12 of 24 | 18 of 24 |
| Latest device time | 24 of 24 | 0 | 0 |
| Highest rank | 0 | 24 of 24 | 0 |
| Guarded update of one row | 12 of 24 | 0 | 0 |
| `current_status` | 0 | 0 | 0 |

![A grid with four rows of 24 cells, one row per rule and one cell per order of arrival. Last to arrive is wrong in 18, latest device time in all 24, the guarded update in 12 and current_status in none](10-orders-grid.svg)
<p align="center">Figure 4: Four rules against all 24 orders in which the morning's four scans can arrive</p>

The guarded row is the interesting one in Figure 4. It is wrong exactly when the misread label is heard of before the delivery. The row then holds "sorted, 14:00", the delivery of 10:05 comes in, and it is *older*, so it is refused and thrown away. When the row was overwritten, it forgot that there had been a time before 14:00 in which a delivery could fit. The rule needs to know what was there before, and one row cannot say.

A maximum, a minimum and "the latest one" can be kept in a single row and still not depend on order or on repeats. Rules with an exception, such as "final unless", usually cannot. If you are tempted by the compact version, run it through `wrong_orders` first. It takes a second.

**The rule must not look at anything else.** A status of "delayed" that means "no scan for two days" depends on the scans *and on when you ask*. Work it out twice and you get two answers, both correct. Keep such things out of the stored status, and compute them when showing the page, or in the part of the system that owns a clock. The same goes for the position in the log, the name of the machine, and a random number.

## Two copies, and a scan taken back

### Copies that disagree

The proof assumed that a repeat *is* a repeat. It is not always. The handheld sends a scan with its own clock's time, and the server adds the measured error of that clock. If the first reply is lost and the scan goes again ten minutes later, the error has been measured afresh, and the second copy may come out a fifth of a second different. Which copy is kept then depends on which arrived first, and our proof has a hole the width of a fifth of a second.

It almost never changes a status. It does make a rebuild differ from the original in a few dozen rows a day, and a comparison that always reports a few dozen differences is one that people stop reading.

A deterministic choice closes it. Any will do, so long as it does not depend on arrival. Here the earliest claim stands.

```python
def one_copy_each(scans):
    """One copy of every scan. If copies disagree about the time, the earliest claim stands."""
    kept = {}
    for scan in scans:
        if scan["id"] not in kept or scan["at"] < kept[scan["id"]]["at"]:
            kept[scan["id"]] = scan
    return list(kept.values())


def standing(scans):
    """The scans that still count: one copy of each, without the voided ones and without the voids themselves."""
    unique = one_copy_each(scans)
    voided = {scan["voids"] for scan in unique if scan["type"] == "void"}
    return [scan for scan in unique if scan["type"] != "void" and scan["id"] not in voided]
```

In the SQL version the same rule is one clause: `on conflict do update set at = excluded.at where excluded.at < scans.at`. Taking the smaller of two numbers is, like adding to a set, indifferent to order and repetition, so the proof is whole again.

### Taking a scan back

One delivery in five hundred is tapped for the wrong parcel. That is 10,000 a day, and the courier usually notices when the next label does not match. What should the button "that was wrong" do?

Deleting the scan is the first idea, and it breaks everything above. The set no longer only grows. If the deletion arrives before the scan, there is nothing to delete, and then the scan turns up and stays. A copy resent after a lost reply would rise from the dead.

So taking back is a fact as well, "scan H0417.2-1041 was a mistake", with an id of its own and a type of its own, `void`. `standing` leaves out every scan that some void names. Void first and scan later, both twice, any order: the result depends only on the set. The test tries 1,500 random mixtures.

Three decisions go with the button. A void cannot itself be voided; if the first tap was right after all, scan the parcel again. A courier may void a scan of their own for ten minutes, and after that a supervisor must, because a delivery that can be un-delivered at the end of the week is an invitation. And the original stays visible to support staff, crossed out, beside the device that crossed it.

The industry's own standard arrived at the same place. EPCIS, the GS1 standard for sharing this kind of event between companies, keeps the time an event happened apart from the time it was recorded, and corrects mistakes with an *error declaration*: the earlier event is not modified, and a new one says that its assertions were wrong. There is one detail to watch if you ever receive such events, and the section on partners comes to it.

## One projector, several views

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

    def __init__(self, watch, decide=deciding_scan):
        self.scans = {}            # parcel -> {scan id: scan}
        self.top = {}              # parcel -> its deciding scan
        self.depot = {}            # parcel -> the depot it is inside, or None
        self.in_depot = Counter()  # depot -> parcels inside it now
        self.told = set()          # ids of scans already announced to customers
        self.watch = watch         # told about every change, to spot parcels that go quiet
        self.decide = decide       # the rule: from a parcel's scans to the one that decides, or None

    def apply(self, scan):
        """Take one scan, in any order, any number of times. Returns a scan to announce, or None."""
        parcel = scan["parcel"]
        known = self.scans.setdefault(parcel, {})
        copy = known.get(scan["id"])
        if copy is not None and copy["at"] <= scan["at"]:
            return None                          # a repeat
        known[scan["id"]] = scan
        top, before = self.decide(known.values()), self.top.get(parcel)
        if top and before and (top["id"], top["at"]) == (before["id"], before["at"]):
            return None                          # older news: nothing anyone sees has changed
        self.top[parcel] = top
        self.watch.update(parcel, top and top["type"], top and top["at"])
        place = top["place"] if top and top["type"] in INSIDE else None
        old = self.depot.get(parcel)
        if place != old:                         # move the parcel between depot counts
            if old is not None:
                self.in_depot[old] -= 1
            if place is not None:
                self.in_depot[place] += 1
            self.depot[parcel] = place
        if top and top["type"] in NOTIFY and top["id"] not in self.told:
            self.told.add(top["id"])
            return top
        return None
```

`deciding_scan` applies `current_status`'s rules but returns the whole scan, so the projector knows where and when, not just what. For clarity the projector keeps every scan in memory; a real one keeps only parcels still moving, and loads a parcel's history from the store when a scan arrives for one it has dropped. `apply` drops a repeat, unless the copy claims an earlier time, stores the scan, and finds the deciding one. If the decision has not changed, the new scan was older news and nothing visible changes. Otherwise it tells the quiet-parcel watch, moves the parcel between depot counts, and decides whether to announce.

The rule itself is a parameter. By default it is `deciding_scan`; the company runs it as `lambda scans: deciding_scan(standing(scans))`, so that voids count. If a parcel's every scan has been voided, the rule returns `None` and the parcel leaves all the views.

Depot counts show why "decide first, then update" matters. The obvious counter adds one on "arrived" and subtracts one on "loaded". If "loaded" is processed before a late "arrived", the count dips below zero; with the misread label above, a delivered parcel adds one to a depot for ever. Deriving the place from the deciding scan and moving the parcel from its old depot to its new one keeps every count exact in any arrival order. In this chapter's tests, 1,500 random trials of up to six journeys each, with repeats and shuffled arrival, always end with counts equal to a recount from scratch, and no count ever goes negative.

Announcements follow one rule: announce the deciding scan if customers care about its type and it has not been announced. A late "out for delivery" after "delivered" is never the deciding scan, so it stays silent. A parcel that goes out on Monday, fails, and goes out again on Tuesday gets two announcements, because they are two different scans. `apply` returns the announcement instead of sending it, which matters when history is replayed later. One more rule is worth adding: do not announce "out for delivery" if the scan is more than four hours old, because by then it misleads more than it informs.

### Starting with an empty memory

A projector stops, for a new release or because its machine has died, and another process takes over the partition with nothing in memory. What does it need before it can process the first scan?

| In memory | Where it comes from | How much |
| --- | --- | --- |
| Position in the log | `positions` | One row |
| Deciding scan of each parcel in transit | `status` | About 200,000 rows |
| Depot counts | The same rows, counted | |
| Deadlines for silence | The same rows, each with its limit | 200,000 heap entries |
| Scans of a parcel | `scans`, when the next scan of that parcel arrives | A dozen rows at a time |

If the store delivers 50,000 rows a second, that is four seconds of silence for one parcel in 64. Everything in the projector's memory is a copy of something, or can be counted from it. That was a decision, and it needs defending in every review, because sooner or later somebody will want to keep a small convenient thing in memory only. A list of "parcels already announced", say. After the next restart the list is empty, and everybody gets a message.

### What depends on the order after all

One subtle point about "in any order". The final status is the same for every order of arrival; the *messages* are not. If "out for delivery" arrives, is announced, and then "delivered" arrives, the customer has two messages. If they arrive the other way round, only one. That is right, since a message is something that happened at a moment in our own office and cannot be undone by a better understanding later. It also means that the list of messages sent is itself a fact, and belongs with the facts.

## A projector that can be killed, or doubled

The projector in memory loses everything when its machine stops. The version in SQL, `project`, writes to tables, and the listing near the start of the chapter can now be read properly. It takes a batch of records from the log, and in one transaction moves its position, adds the scans, and draws a new conclusion for each parcel that was touched.

**What if it dies half-way?** The position in the log and the views change in the same transaction, so after a crash either all of the batch counts or none of it, and reading starts again from the stored position. To check it I took a batch of 40 scans, which needs 120 statements, and stopped the program at each statement in turn. In all 120 cases, going on from the stored position gave the same four tables as a run without a crash, message rows included.

Chapter 5, Work That Can Wait, explains the usual advice: commit the position after the work, and expect to do some of it twice. That would have been safe here too. Scans are recognised by id, status is worked out from the set, and a message has the scan's id as its key, so doing a batch twice changes nothing. Keeping the position beside the data is a second lock on the same door. It is worth having because it stops a different visitor.

**What if there are two of them?** Log consumers are given partitions, and when one goes quiet, its partitions pass to another. Quiet is not dead. Projector A may be paused by its operating system for forty seconds, lose partition 7 to projector B, wake up and carry on with what it was doing.

In SQLite, A's next batch finds that the position is no longer where it left it. The `update` matches no row, `project` returns `False`, and A must stop. In a large store split over many machines, though, there is often no transaction that covers several tables. Then storing a scan, reading the parcel's scans and writing the status are three separate steps, and the steps of A and B can mix.

```python
def two_projectors(guarded):
    """Two projectors handle one new scan each, for the same parcel, in a store without transactions.
    Returns (interleavings that end with a status drawn from only one scan, all interleavings)."""
    wrong = total = 0
    for turns in sorted(set(permutations("AAABBB"))):
        stored, read, status, steps = set(), {}, set(), {"A": 0, "B": 0}
        for who in turns:
            if steps[who] == 0:
                stored.add(who)                                    # 1. store the scan
            elif steps[who] == 1:
                read[who] = set(stored)                            # 2. read all the parcel's scans
            elif not guarded or len(read[who]) >= len(status):
                status = read[who]                                 # 3. write the conclusion
            steps[who] += 1
        total += 1
        wrong += status != stored
    return wrong, total
```

`two_projectors(False)` returns 2 of 20. Figure 5 shows one of the two.

![Three lanes. Projector A stores its scan, reads one scan and pauses. Projector B stores the delivery, reads two scans and writes delivered with known 2. A then writes out for delivery with known 1. Without the number the row stays wrong; with it the write is refused](10-two-projectors.svg)
<p align="center">Figure 5: A paused projector finishes its work too late. The number of scans behind each conclusion settles who knew more</p>

Both scans are stored. The status was drawn from one of them, and nothing will correct it until another scan arrives, which for a delivered parcel is never.

Here `known` earns its place. Each conclusion carries the number of scans it was drawn from. Scans are only ever added, so of two conclusions about one parcel, the one drawn from more scans has seen everything the other has. The write says "only if my number is not smaller than the one there", which even simple key-value stores can do for a single row. `two_projectors(True)` returns 0 of 20.

Why is there no third case, in which A saw one scan, B saw the other, and the numbers are equal? Because each stores before it reads. Whichever of them stored second reads after both are there. The order of the first two steps carries the proof, and swapping them, "read, then store", would look just as sensible in a review.

## Whose clock?

Device clocks can be wrong. Compare each one with the server's clock when it connects, and store the difference.

![The handheld sends a request at 10:00:00.000 by its own clock; the server stamps 10:02:13.400; the reply reaches the handheld at 10:00:00.600; the midpoint gives an offset of 133.1 seconds, give or take 0.3](10-clock-offset.svg)
<p align="center">Figure 6: The server's stamp falls somewhere inside the round trip, so its midpoint is the best guess</p>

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

In Figure 6 the device sends at 10:00:00.000 by its own clock, the server stamps 10:02:13.400, and the reply arrives at 10:00:00.600. The midpoint is 10:00:00.300, so the server is 133.1 seconds ahead, give or take 0.3 seconds. A second exchange that took 3.2 seconds is ignored, because its error could be more than five times larger. In tests with random, lopsided network delays, the true offset always lies within the error the function reports. The internet's time protocol, NTP, rests on the same two ideas: half the round trip bounds the error, and of the last eight samples from a server the one with the shortest delay is believed.

This is why the scan in the API section says 1772524067, which is 07:47:47, for something that happened at 07:50.

`corrected_times` applies the offset to a batch, with two guards. A scan cannot have happened after it reached the server, so times are capped at the batch's arrival. And the device's numbering is more trustworthy than its clock, so a time that would run backwards is raised to the previous scan's. Suppose a courier swaps a battery and the clock resets: scans numbered 1 to 4 read 1,000, 1,060, 5 and 65 seconds. With an offset of 200 they become 1,200, 1,260, 1,260 and 1,260. The last two have the wrong times, but they stay in the right order, which is what the status depends on. The offset itself is measured again at the next connection.

The `at` that `current_status` sorts on is this corrected time. Across different devices, corrected times are compared directly.

| Time source | Problem |
| --- | --- |
| When the server received the scan | Hours late after an offline spell, and a whole batch gets nearly one time |
| The device clock as it is | Drifts, resets, and is sometimes set by hand to the wrong time |
| The device clock plus a measured offset | Needs a connection now and then; error of a fraction of a second |
| Satellite time from the device's GPS | Accurate, but unavailable indoors, where many scans happen |

The third is the default, with satellite time as a cross-check when it is available.

### A counter nobody can set

After the battery swap we know the order of the last two scans but not their times, and "delivered some time after 08:52" is a poor answer when a customer disputes it. The information exists, though. Besides its clock, a device keeps a counter of the time since it was switched on, and no person and no network can set that. Android calls it `elapsedRealtime`: it includes the time the device sleeps, and it is guaranteed never to run backwards.

So record both with every scan: the clock, and the pair "which start of the device, and how long since". At every exchange with the server, note the same pair beside the server's time.

```python
import math
from statistics import NormalDist


def anchored_time(scan, exchanges):
    """When a scan happened, on the server's clock, from the device's uptime counter. `exchanges` holds
    (boot, uptime, server time) triples, earlier or later than the scan. None if there is none from the same boot."""
    same_boot = [(abs(uptime - scan["uptime"]), server - uptime)
                 for boot, uptime, server in exchanges if boot == scan["boot"]]
    if not same_boot:
        return None
    _, ahead = min(same_boot)                    # the nearest exchange has had least time to drift
    return scan["uptime"] + ahead


def swap_chance(gap, error):
    """Chance that two events `gap` seconds apart, timed by two devices, come out in the wrong order.
    Each clock is off by a random amount: bell-shaped, with a standard deviation of `error` seconds."""
    if error == 0:
        return 0.0 if gap > 0 else 0.5
    return NormalDist(0, error * math.sqrt(2)).cdf(-gap)
```

![A timeline of a morning. Boot 1 has an exchange with the server at 06:10 and scans at 07:50 and 08:55. The battery is changed and the clock shows midnight. Boot 2 has scans at 09:30 and 10:05 and an exchange at 11:40, from which both are dated backwards](10-uptime.svg)
<p align="center">Figure 7: The clock on the screen is wrong from the battery change on. Counting backwards from the next exchange gives the true times</p>

In Figure 7 the two scans after the battery change say 00:18 and 00:53. At 11:40 the device reaches the server and learns the true time. The counter says that the first of the two was 2 hours 10 minutes before that moment, so it happened at 09:30. An exchange is as good for the past as for the future. Only a start in which the device never spoke to the server leaves nothing to count from. For those scans `anchored_time` returns `None`, and `corrected_times` does what it can.

How far does such a counter drift? A common figure for the quartz crystals in small devices is 20 parts in a million, about a minute a month and less than two seconds a day. A handheld that is offline for a whole shift is still right to within a second or two.

### How right does it have to be?

It depends on what happens in between. Order within one device is settled by its numbering. Order between two devices rests on two clocks, and it comes out wrong when their errors are larger than the time between the events. If each clock is off by a random amount with standard deviation $\sigma$, the difference of two such errors has standard deviation $\sigma\sqrt{2}$, and `swap_chance` is the chance that it exceeds the gap.

| Time between the events | Clocks good to 2 s | To 1 minute | To 5 minutes | To 30 minutes |
| --- | --- | --- | --- | --- |
| 10 seconds | 0.02% | 45% | 49% | 50% |
| 1 minute | 0 | 24% | 44% | 49% |
| 10 minutes | 0 | 0 | 8% | 41% |
| 1 hour | 0 | 0 | 0 | 8% |

![Three falling curves of the chance of a wrong order against the time between events, for clocks off by 2 seconds, 1 minute and 30 minutes. Each stays near one half until the gap is about the size of the error, then drops to zero](10-swap-chance.svg)
<p align="center">Figure 8: Order between two devices is a coin toss until the gap is several times the clocks' error</p>

A parcel changes hands every twenty minutes at the quickest, so clocks good to a few seconds are far better than needed, and uncorrected clocks, some of which are half an hour out, are far worse. That is a satisfying place to be. Milliseconds would cost real effort and change no answer.

The table also says what *not* to conclude. Two belts in one depot may see a parcel eight seconds apart. If they are timed by separate clocks with an error of a minute, their order is a guess, and a report on "time between belts" would be made of noise. Give the machines of one depot one clock.

## One scan, four hundred parcels

Twelve scans per parcel does not mean that somebody holds each parcel up to a reader twelve times. For the journey between depots, parcels travel in wheeled cages of about 400. When a cage goes onto a lorry, one beep says "cage C0552 loaded", and 400 parcels have moved. Four of the twelve scans are made this way: 20 million scans a day from 50,000 beeps.

The beep is about a cage, and every view is about parcels. Where should one become the other?

| Approach | Good | Bad |
| --- | --- | --- |
| At the moment of reading: a parcel's status is worked out from its own scans and those of the cages it was in | One row per beep | Every lookup reads several partitions; "what is inside this depot" becomes a hard question |
| At the moment of writing: each beep is turned into 400 scans of parcels | Everything downstream stays as it is | More writes; and what if the list of parcels is not complete yet? |
| Nobody scans cages; every parcel is scanned at the lorry | Simple | Twenty million more beeps a day, by people in a hurry |

The writes are affordable: they are in the 60 million already. The worry in the second row is the real one. "Parcel put into cage C0552" is a scan by a person with a handheld, and the cage beeps at a gate with a wire. The gate's news regularly overtakes the handheld's. And a parcel taken out again just before departure may be heard of hours later.

By now the remedy should be familiar. Do not process the beep as an instruction, "move whatever is in the cage at this moment". Keep both kinds of fact, and derive the parcels' scans from the *set* of them.

```python
from bisect import insort


class CageJoin:
    """Turns a scan of a cage into a scan of each parcel inside it, whichever of the facts arrives first."""

    def __init__(self):
        self.stays = {}      # cage -> {parcel: sorted [(at, scan id, True if put in, False if taken out)]}
        self.moves = {}      # cage -> {scan id: a scan of the cage itself}

    @staticmethod
    def _inside_since(marks, at):
        """The id of the scan that put the parcel where it was at that moment, if that was in the cage."""
        earlier = [mark for mark in marks if mark[0] <= at]
        return earlier[-1][1] if earlier and earlier[-1][2] else None

    @staticmethod
    def _derived(move, parcel, since):
        return {"id": f"{move['id']}/{since}", "parcel": parcel, "type": move["type"],
                "place": move["place"], "at": move["at"], "received": move["received"]}

    def apply(self, scan):
        """Take a "caged" or "uncaged" scan of a parcel, or any scan of a cage. Returns the scans to add to the log."""
        stays = self.stays.setdefault(scan["cage"], {})
        moves = self.moves.setdefault(scan["cage"], {})
        if scan["type"] not in ("caged", "uncaged"):
            if scan["id"] in moves:
                return []
            moves[scan["id"]] = scan
            inside = {parcel: self._inside_since(marks, scan["at"]) for parcel, marks in stays.items()}
            return [self._derived(scan, parcel, since) for parcel, since in inside.items() if since]
        marks = stays.setdefault(scan["parcel"], [])
        mark = (scan["at"], scan["id"], scan["type"] == "caged")
        if mark in marks:
            return []
        before = {key: self._inside_since(marks, move["at"]) for key, move in moves.items()}
        insort(marks, mark)
        out = []
        for key, move in moves.items():
            since = self._inside_since(marks, move["at"])
            if since == before[key]:
                continue
            if before[key]:                                   # it was not in the cage after all: take the scan back
                out.append({"id": f"void/{key}/{before[key]}", "parcel": scan["parcel"], "type": "void", "place": None,
                            "at": move["at"], "received": scan["received"], "voids": f"{key}/{before[key]}"})
            if since:
                out.append(self._derived(move, scan["parcel"], since))
        return out
```

A parcel was in the cage at a moment if the latest "in" or "out" at or before that moment is an "in". Whenever a new fact changes that answer for some beep, the join emits what follows: a derived scan if the parcel turns out to have been inside, and a `void` for an earlier derived scan if it turns out not to have been.

![Lanes for a cage and three parcels. The cage left Leeds at 19:10 and arrived at the hub at 22:30. Two parcels were inside both times and get two derived scans each. The third was taken out at 18:40, but the news came at 23:15, so its two derived scans are crossed out](10-cage.svg)
<p align="center">Figure 9: Two beeps of a cage become scans of the parcels inside. Late news of a removal takes two of them back</p>

In Figure 9 the third parcel was taken out at 18:40, by a colleague whose handheld was offline until 23:15. For four hours its page says that it is on its way to the hub. Then the late scan arrives, two voids follow, and the page says what is true: still in Leeds.

The id of a derived scan joins the id of the beep to the id of the "in" scan it rests on. That makes it the same in every replay, and it makes a withdrawal final. Once a later fact shows that this "in" was not the last word before that beep, no further fact can make it so again. If the parcel was put back a second time, that is another "in" with another id.

The join has to see everything about one cage, so its input is keyed by cage, and its output goes back into the log keyed by parcel. A lorry with 40 cages arriving at the hub becomes 16,000 derived scans in a second, spread over 64 partitions, 250 to each: less than a second's work at the pace they can go.

There is one question the design leaves open on purpose. What if nobody scanned the parcel *into* the cage? Then the beep does not move it, and its page stays at the last depot until the next belt sees it. The page is a few hours behind and never wrong. A cleverer system would guess that it was in the usual cage. Guesses of that kind are right 98 times in a hundred and make the other two cases impossible to explain.

## Catching up in the right order

At 18:00 the log becomes unavailable, and it stays that way for two hours, through the worst of the evening. Handhelds keep their scans. So do the small machines in each depot that stand between the belts and the network. At 20:00 the log is back, with 36 million scans waiting to be read and 5,000 more arriving every second.

If the projectors together can handle 20,000 a second, the backlog shrinks by 15,000 a second and is gone in 40 minutes. That is inside the one-hour target, and capacity of four times the peak is what the target costs. The arithmetic stops there. The people looking at the tracking page do not: *which* of the 36 million are done first decides what they see during those 40 minutes.

A log is read from the oldest record to the newest, and most programs that read logs could not do otherwise. An account balance has to apply its entries in sequence. Our projectors have no such need. The conclusion is the same for every order, so the order is free to be chosen for some other reason.

```python
import random
from collections import deque


def catch_up(newest_first, parcels=12_000, arriving=5, capacity=20, outage=7_200, after=3_600, seed=1):
    """A thousandth of the company: nothing is processed for `outage` seconds, then `capacity` scans a second.
    Returns (share of parcels showing an old status at the end of each minute, times that a shown status changed)."""
    rng, waiting = random.Random(seed), deque()
    latest, shown = [-1] * parcels, [-1] * parcels             # number of each parcel's newest scan, made and processed
    old = changes = number = 0
    history = []
    for second in range(outage + after):
        for _ in range(arriving):
            parcel = rng.randrange(parcels)
            waiting.append((number, parcel))
            old += latest[parcel] == shown[parcel]             # what is shown has just become out of date
            latest[parcel] = number
            number += 1
        for _ in range(min(capacity, len(waiting)) if second >= outage else 0):
            scan, parcel = waiting.pop() if newest_first else waiting.popleft()
            if scan > shown[parcel]:                           # an older scan would change nothing
                shown[parcel] = scan
                changes += 1
                old -= scan == latest[parcel]
        if second % 60 == 59:
            history.append(old / parcels)
    return history, changes
```

`catch_up` plays the outage at a thousandth of the company's size: 12,000 parcels, five scans a second, capacity for twenty. A parcel shows an old status if its newest scan has not been processed.

| Time | Oldest first | Newest first |
| --- | --- | --- |
| 20:00, processing starts | 95% of parcels show an old status | 95% |
| 20:05 | 93% | 57% |
| 20:10 | 89% | 33% |
| 20:20 | 77% | 11% |
| 20:30 | 52% | 3% |
| 20:40 | 0 | 0 |

![Two curves of the share of parcels showing an old status. Both rise to 95 per cent during a two-hour outage. Afterwards the curve for newest first drops to a third within ten minutes, while the curve for oldest first stays high and falls only at the end](10-catch-up.svg)
<p align="center">Figure 10: The same work in a different order. Both finish at 20:40, and only one of them is any use at 20:10</p>

Both finish at the same moment, having done the same number of scans. In between they are far apart, for a simple reason. Going forwards, a parcel with six waiting scans is brought up to date only by the sixth, after five statuses that were already history when they were shown. Going backwards, the first one processed is the right one, and the other five change nothing visible.

There is a second gain. Reading forwards changed a shown status 54,000 times in the simulation, and reading backwards 26,896 times. Each change may cause a message to a sender, and "out for delivery" sent to a recipient at 20:15 for a parcel that was handed over at 18:30 is worse than no message.

How do you read a log backwards? In blocks. On restart, a projector that finds itself more than a few minutes behind notes where the log ends, and starts reading *there*, so that new scans are handled at once. With the rest of its capacity it fetches the backlog in blocks of a few thousand records, starting from the block nearest the end. Its position is then no longer one number but two or three: "done up to here, and also from here to here". Those ranges are kept in the `positions` table, in the same transaction as before, and merge into one when the hole is filled.

The scheme is allowed only because the order does not matter. It is a good example of why such a property is worth paying for: you get it for correctness, and later it lets you do something nobody had in mind.

## When is an hour finished?

Every evening at seven the manager of the Leeds depot looks at one number: parcels sorted between six and seven. She compares it with yesterday's and decides whether to call in two more people.

Which scans belong to that hour? Those that *happened* in it, by their corrected times, and not those that arrived in it. Otherwise the outage above would show a depot asleep for two hours and then working at five times its normal speed. So the hour can only be counted once its scans are here, and nobody can say for certain when that is. A handheld may still be in a van in a basement with three of them.

```python
import bisect

HOUR, DAY = 3600, 86_400


def make_journeys(parcels, seed=1, repeats=0.03, misreads=0.003):
    """Invented scans of parcels on their way through three depots, in the order in which they reach the server.
    `at` and `received` are seconds since midnight before the day of collection."""
    rng, scans = random.Random(seed), []

    def scan(parcel, kind, place, at, by_hand=False):
        late = rng.uniform(0.2, 3)                             # belts and gates are wired
        if by_hand:
            late = rng.uniform(0, 30)                          # a handheld sends every 30 seconds
            if rng.random() < 0.15:
                late += rng.expovariate(1 / (40 * 60))         # no signal just then
            if rng.random() < 0.0005:
                late += 14 * HOUR                              # left in the van overnight
        one = {"id": f"S{len(scans)}", "parcel": parcel, "type": kind, "place": place,
               "at": round(at, 3), "received": round(at + late, 3)}
        scans.append(one)
        if by_hand and rng.random() < repeats:                 # the reply was lost: the same scan again
            scans.append({**one, "received": round(one["received"] + rng.uniform(30, 600), 3)})

    for n in range(parcels):
        parcel = f"P{n:06d}"
        first, last = (f"depot:{rng.randrange(180):03d}" for _ in range(2))
        at = rng.uniform(9, 17) * HOUR
        scan(parcel, "collected", first, at, by_hand=True)
        at = max(at + rng.uniform(0.5, 2) * HOUR, rng.uniform(17, 19) * HOUR)
        for depot in (first, f"depot:hub{rng.randrange(5)}", last):
            scan(parcel, "arrived", depot, at)
            at += rng.uniform(0.1, 1) * HOUR
            scan(parcel, "sorted", depot, at)
            at += rng.uniform(0.2, 1.5) * HOUR
            scan(parcel, "loaded", depot, at)
            at += rng.uniform(1, 3) * HOUR
        at = max(at, DAY + rng.uniform(7, 9) * HOUR)
        while True:
            scan(parcel, "out_for_delivery", last, at, by_hand=True)
            at += rng.uniform(0.5, 9) * HOUR
            if rng.random() < 0.94:
                break
            scan(parcel, "failed", last, at, by_hand=True)
            at = (at // DAY + 1) * DAY + rng.uniform(7, 9) * HOUR
        scan(parcel, "delivered", last, at, by_hand=True)
        if rng.random() < misreads:                            # a belt takes another label for this one
            scan(parcel, "sorted", first, at + rng.uniform(1, 8) * HOUR)
    return sorted(scans, key=lambda one: one["received"])
```

```python
class HourlyCounts:
    """Scans per place and hour, by the time they happened. An hour is published `wait` seconds after it ends.
    What arrives later goes on a second sheet, so a published figure never changes without a trace."""

    def __init__(self, wait):
        self.wait = wait
        self.published, self.corrections = Counter(), Counter()

    def add(self, scan):
        hour = int(scan["at"] // HOUR)
        in_time = scan["received"] <= (hour + 1) * HOUR + self.wait
        (self.published if in_time else self.corrections)[scan["place"], hour] += 1


def complete_after(scans, wait):
    """Share of scans that are here `wait` seconds after the end of the hour in which they happened."""
    return sum(s["received"] <= (s["at"] // HOUR + 1) * HOUR + wait for s in scans) / max(1, len(scans))
```

`make_journeys` invents the scans used for the measurements in this chapter, and `complete_after` asks how much of an hour is here at a given time after its end:

| Wait after the hour | All scans here | Belts and gates | Handhelds |
| --- | --- | --- | --- |
| None | 97.73% | 99.95% | 91.5% |
| 15 minutes | 98.57% | 100% | 94.6% |
| 1 hour | 99.52% | 100% | 98.2% |
| 4 hours | 99.98% | 100% | 99.9% |

![A curve that rises from 97.9 per cent at one minute after the hour to 100 per cent at sixteen hours, with marks at 15 minutes, publish, and 4 hours, close](10-hour-complete.svg)
<p align="center">Figure 11: How complete an hour is, by how long you wait. Every extra nine costs hours</p>

There is no moment at which the count becomes final, only a price list. Three uses of the same count want three different entries from it.

The *screen at seven o'clock* wants an answer now. Sorting is done by belts, whose scans are all but complete when the hour ends, so it shows the number at once. For a count that depends on handhelds, such as deliveries, it adds "about 92% in so far", a figure that yesterday's data provides.

The *daily report* is published 15 minutes after each hour and may be corrected. That is what `HourlyCounts` does. A scan that arrives in time counts towards the published figure. One that arrives later goes on a second sheet. The report shows both, "4,120, and 37 since", so nobody finds that a number they quoted at breakfast has silently become another by lunch.

The *invoice* to a sender, or a bonus for a team, waits four hours and then closes. The two scans in ten thousand that come later are carried into the next period, as every bookkeeper has done since long before computers.

The rule "after this long, treat the hour as complete" has a name in the systems that process streams of events: a *watermark*, a statement that no more events older than a given time are expected. The paper that made the idea popular, the Dataflow Model by Akidau and colleagues (2015), describes the choice much as the table does, as a trade between being correct, being quick and being cheap. Watermarks can be guessed from the data in clever ways. A fixed wait, chosen from a curve like Figure 11, is easier to explain to a depot manager.

Two warnings about counters. A set does not mind repeats, but a counter does, so `add` must be called only for scans that were new to the `scans` table. And a voided scan has to be subtracted, from the published sheet if its hour is still open and from the corrections if it is not. If that sounds fiddly, recount the hour from the `scans` table when it closes. The scans of one depot in one hour are a small query, and a recount cannot drift.

## Noticing what did not happen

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

![Two entries in the heap for one parcel. The first, from sorting at hour 0, is due at 24. The second, from going out at hour 4, is due at 18, matches the parcel's deadline and is reported. When the first surfaces at 24 it matches nothing and is dropped](10-silence.svg)
<p align="center">Figure 12: The old deadline is never searched for. It is thrown away when it comes up</p>

Trace Figure 12. A parcel sorted at hour 0 is due at 24. It goes out for delivery at hour 4, so it is due at 18, and a second entry joins the heap. At hour 18 that entry matches and the parcel is reported. At hour 24 the old entry surfaces, no longer matches anything, and is dropped. Had the parcel been delivered at hour 12, `update` would have removed its deadline, and both entries would be dropped unreported. Parcels spend about two and a half days in transit, so some 12.5 million are watched at once. Spread over 64 projectors, each heap holds about 200,000 live entries, a few tens of megabytes.

### What is "now"?

`stuck` is given the time, and the obvious thing to give it is the clock on the wall. Think back to 20:00 after the outage. The clock says that a parcel sorted yesterday at seven has been silent for 25 hours. The truth is that it was scanned an hour ago and the scan is waiting in the backlog. A watch that trusts the wall clock would report every such parcel in its first minute, and each report would be wrong.

Silence is a statement about what we have heard, so it must be measured against how far we have listened. The projector passes `stuck` the arrival time of the newest scan before which nothing is waiting. While it is behind, that time stands still and so does the watch.

### How long is too long?

It is tempting to look at the data and set the limit where 99.9% of parcels have moved on. Each parcel is sorted about three times, which makes 15 million waits a day, and one in a thousand of them is 15,000 alarms, or 83 for every depot, every day. The person who receives 83 a day stops reading them by Thursday.

So turn it round. Ask how many parcels one person per depot can go and look for in a day, say ten. That is 1,800 for the company, about one wait in 8,000. Then find the limit that lets through that many. The limit comes from the capacity to act and not from the shape of the data, and if it comes out so long that customers ring first, the company needs more people or a better question, not a shorter limit.

A better question is often available. A parcel's limit can depend on its next step: one bound for the islands waits for a boat that goes twice a week. And time in which nothing moves should not count.

```python
def due_after(at, hours, closed):
    """The moment when `hours` of working time have passed since `at`. `closed` holds the day numbers
    (whole days since the epoch) on which nothing moves."""
    left = hours * HOUR
    while True:
        midnight = (at // DAY + 1) * DAY
        if at // DAY not in closed:
            if at + left <= midnight:
                return at + left
            left -= midnight - at
        at = midnight


def quiet_groups(stuck, last_scan, usual):
    """Stuck parcels gathered by the lorry or belt that saw them last, where there are far more than usual.
    `usual` is the number expected for one place; four standard deviations above it is far more."""
    places = Counter(last_scan[parcel] for parcel in stuck)
    return [(place, count) for place, count in places.most_common() if count > usual + 4 * math.sqrt(usual)]
```

A parcel sorted on Saturday at 20:00 with a limit of 24 hours is due on Sunday at 20:00 by the clock. If the depot is closed on Sunday, it is due on Monday at 20:00. Without `due_after`, every Monday would begin with a false alarm for each parcel that had waited quietly behind a locked door, and a bank holiday would bring two days' worth.

### One cause, many parcels

Sixteen parcels that go quiet in the same hour are one problem if they were all on lorry 7. `quiet_groups` gathers stuck parcels by where they were last seen and picks out the places that have far more than usual. If a lorry usually leaves about six, a chance count above sixteen would be very rare, since counts of independent accidents vary by about the square root of their average; four times that above the average is a reasonable place to start. The alarm then says "2,300 parcels, all last seen on the 21:40 to Carlisle", which somebody can act on with one telephone call.

Things other than parcels fall silent too, and usually explain the rest: a belt that has reported nothing for ten minutes during working hours, a handheld that is signed out to a courier and has not called for four hours. These use the same class with different names in it. `StuckWatch` does not know that it is watching parcels.

## When the rules change

The rules for "delayed" change, or a bug in the projector produced wrong statuses for a week. Because statuses are conclusions, the fix is to work them out again:

1. Run the corrected projector over stored history, from the oldest day the change affects, into a new status table, with announcements switched off.
2. Compare the old and new tables. Count the differences by kind and read a sample, so that "12,400 parcels changed from in transit to delayed" is expected and "3 million parcels changed" is caught before anyone sees it.
3. Point reads at the new table, and keep the old one for a week.

Ninety days of history is 5.4 billion scans. At 200,000 scans a second across 64 projectors, about 3,000 each, a full rebuild takes 7 or 8 hours, so plan it overnight. That is ten times the rate of normal running, which is possible because a rebuild reads whole parcels in sequence and writes one status for each, where the live projector goes to the disk for every scan.

Step 1 is why `apply` returns an announcement instead of sending one: a replay must not text five million people about parcels delivered last month. Chapter 5 draws the general rule from another case; here it is one line in the program that starts the rebuild, and a test that the line is there.

The same rebuild is how a new view starts, such as a count of parcels per postcode.

```python
def compare_views(old, new, examples=3):
    """Where two status tables disagree: {(old status, new status): (how many, some of the parcels)}"""
    found = {}
    for parcel in sorted(old.keys() | new.keys()):
        pair = old.get(parcel), new.get(parcel)
        if pair[0] != pair[1]:
            found.setdefault(pair, []).append(parcel)
    return {pair: (len(parcels), parcels[:examples])
            for pair, parcels in sorted(found.items(), key=lambda item: -len(item[1]))}
```

Suppose somebody proposes to simplify the rule to "the scan with the latest device time wins". On the 20,000 invented parcels, `compare_views` returns one line:

```text
{('sorted', 'delivered'): (49, ['P000279', 'P000668', 'P000977'])}
```

Forty-nine parcels would change from delivered to sorted. Look at one of the three examples, and there is the misread label. A total, "0.2% of statuses change", would have looked harmless; the pair of statuses tells the story. If the new rule were right, the pairs and their counts would be what somebody predicted *before* the run. Write the prediction down first. It is surprisingly hard to be alarmed by a number that you see for the first time in the output of your own program.

### Joining the past to the present

While the rebuild runs, new scans keep arriving. The new table needs them too, exactly once in effect, and there must be no gap between the end of history and the start of the live feed. In most systems this handover is the delicate part.

![History covers ninety days up to an hour ago and the log the last seven days, so they overlap. The new projector reads history, then the log, into a second status table, which is compared with the old one before reads are moved](10-rebuild.svg)
<p align="center">Figure 13: The two sources overlap by days, and nobody has to find the seam</p>

Here it is hardly a step at all. Note the log's position, then read history, then read the log from a point well *before* the note, a whole day if you like. Scans in the overlap are met twice, and adding a scan to a set that already contains it does nothing. Being careless in the safe direction costs a few minutes of reading.

The new table's rows were concluded under new rules, and the senders' systems hold copies made under the old ones. A sender that compares only `known`, the number of scans, would see the same number with a different status and not know which to believe. So a conclusion is labelled with two numbers: the version of the rules, which is the same for a whole table, and `known`. A higher version wins; within one version, more scans win. The next section puts this label into the messages.

The alternative to all this is a one-off script that patches the affected rows in place. It is quicker to write, but it runs once, untested, with no way back, and the next rule change needs another. A rebuild is the same code as normal running, can be repeated until the comparison looks right, and leaves the old table as the way back.

## Telling people, once

Most people check once or twice a day, so a page that fetches the status when opened is enough. Send a push message for the two events they care about: out for delivery, and delivered. Those who have no app get an email or, where the sender has paid for it, a text.

The projector does not send anything. It writes a row into `announcements`, in the same transaction as the status, and a separate sender reads the rows whose `sent_at` is empty. The key of that table is the id of the scan, so one scan can cause at most one row, however often it is processed. One gap remains, and no design closes it: the sender may hand a message to the telephone company and stop before writing `sent_at`. Then the message goes twice, about as often as machines crash at that very instant. Chapter 5 discusses which way to lean. For "your parcel has arrived", twice is better than never.

Some rules concern the reader and not the machine. Nothing is sent before eight in the morning or after nine at night; the row waits. "Out for delivery" is dropped if the scan is more than four hours old by the time it could go. And if both messages for one parcel are waiting, only the second is sent.

### What the page says

The status is a word in a table. The customer reads a sentence, and most of Tom's calls are about the gap between the two.

| We know | The page says |
| --- | --- |
| Out for delivery at 07:50; the van was last heard from at 11:58 | "On the van since 07:50. We last heard from the van at 11:58." |
| The same, but nothing since 07:51 | "On the van since 07:50. The van has had no signal since then, so this may be out of date." |
| Sorted in Leeds, 26 hours ago, past its limit | "In Leeds since yesterday, longer than usual. We are looking for it, and you need not call." |
| Delivered at 10:05, photo not here yet | "Delivered at 10:05. A photo will follow this evening." |
| Delivered, then voided | "We told you at 10:05 that this was delivered. That was our mistake. It is on the van." |

Every sentence has a time in it, and three of the five admit to something. That takes some courage from the people who own the brand. But the customer in the second row *will* look at the empty doorstep and then at the page. If the page claims to know, she rings. If it says what it does not know, she waits an hour and looks again.

The third row may only be shown if it is true. Somebody has to be looking, and the limits from "How long is too long?" were chosen so that somebody can.

### When "delivered" is not true

Ten thousand times a day a courier taps "delivered" on the wrong parcel. A minute later somebody at work reads that a parcel is on their doorstep, and it is still in the van. What can be done, and what does it cost?

| Approach | Wrong messages a day | Cost |
| --- | --- | --- |
| Send at once, never correct | 10,000 | Tom's telephone |
| Hold every "delivered" for 4 minutes | About 6,500 | 5 million people hear later, and the ones at the door hear after they have unpacked |
| Send at once, and send a correction when the scan is voided | 10,000, of which 7,000 are put right | 7,000 more messages |
| Make the handheld doubt the tap | A few hundred, perhaps | A sentence on a screen for the courier |

The middle rows assume that seven couriers in ten notice, half of those within four minutes, which is the sort of thing to measure and not to assume. The last row attacks the cause. The handheld knows where it is and which address the parcel is going to. If they are 300 metres apart, it asks "This one is for Mill Lane. Deliver it here?" before it takes the tap.

Do the last, and the third for whatever gets through. The correction says what happened: "At 10:05 we told you that your parcel had been delivered. That was our mistake. It is still with the courier." To know whom to tell, keep what was announced and compare it with what still stands; exercise 9 asks you to write that function.

There is also a free gift from the outbox. The handheld sends every 30 seconds, and offers "undo" straight after each tap. A tap undone within those seconds travels in the same batch as its void. `project` stores all of a batch before it draws conclusions, so neither the status nor the recipient ever hears of it.

### What a parcel company must not send

"Your parcel could not be delivered. Rearrange here", with a link, is one of the most common scam messages there is. The National Cyber Security Centre has published guidance about exactly this one: the links lead to pages that collect bank details or install a hostile app, and people are told to go to the company's own site instead. Its advice to businesses that send texts follows from that: leave links out if you can, never use shortened ones, use as few sender names as possible, and do not ask for personal details.

So our texts contain no link. They give the tracking number and say what happened, and a customer who wants more goes to the site or the app as usual. If the company never sends a link, any text with a link is known to be false, and the website can say so in one sentence. The marketing department will ask for an exception. The rule is worth something only as long as it has none.

Texts have one more trap, and it is in the invoice. A text holds 160 characters if all of them are in the telephone network's small alphabet, and 70 if a single one is not. A longer message is cut into parts, of 153 or 67 characters, and each part is billed. Somebody pastes a sentence from a word processor, with its curly apostrophe, and a text of 150 characters that used to be one part is now three. Check the length and the alphabet of every template in a test.

### Telling the senders' systems

Senders' systems get webhooks instead of polling. The mechanics, which are signing, retrying with growing waits, and setting a dead receiver aside, are in Chapter 5 and Chapter 7, When Things Fail. What belongs here is the meaning of the message, because it will arrive late, twice and out of order too. We have just built a system to survive that from our own couriers, and it would be poor manners to pass the problem on.

```json
{"parcel": "PX7K29QF4MTR", "rules": 7, "known": 3, "status": "delivered", "at": "2026-03-03T10:05:00Z"}
```

The sender should keep the newest conclusion for each parcel. Newest by what? The tempting answer is `at`, and the advice "drop events older than the latest you hold" can be found in many manuals. It fails in the case that matters most. When a mistaken delivery is voided, the status goes back from "delivered, 10:05" to "out for delivery, 07:50". The correction carries an *earlier* time than the mistake, and a sender that compares times throws the correction away.

`known` has no such trouble. A void is one more scan, so the corrected conclusion was drawn from four scans and the mistaken one from three. Higher wins. If the rules themselves were changed and everything was rebuilt, `rules` goes up, and that wins over any number of scans.

```typescript
type TrackingEvent = { parcel: string; rules: number; known: number; status: string; at: number };

/** A sender's own table of statuses. It ends up right whatever order the events arrive in, and however often. */
class SenderCopy {
  private rows = new Map<string, TrackingEvent>();

  /** True if the event was news. Repeats, and events overtaken by a later conclusion, are ignored. */
  take(event: TrackingEvent): boolean {
    const held = this.rows.get(event.parcel);
    const older = held && (event.rules < held.rules || (event.rules === held.rules && event.known <= held.known));
    if (older) return false;
    this.rows.set(event.parcel, event);
    return true;
  }

  status(parcel: string): string | null {
    return this.rows.get(parcel)?.status ?? null;
  }
}
```

We give this class to senders as an example, and it is all most of them need. It accepts events in any order and any number of times. The checks try all 120 orders of five events, including one from newer rules, and it ends up right every time.

Polling remains, with a limit per sender (Chapter 8, Fair Use Limits), for those who cannot receive webhooks. The answer to a poll has the same five fields, so a sender may mix the two.

## Scans that are not ours

One parcel in twelve is handed to another carrier, who sends us its own scans: a file every quarter of an hour, or a call to our API, in the partner's vocabulary.

| Their message | The trouble | What we do |
| --- | --- | --- |
| `DLV2` | Their code, one of 90 | A table per partner from their codes to our eight types; an unknown code is stored as "other" and reported, never guessed |
| `3SABC0099182` | Their number | A link made when the parcel is handed over: our number, their number, the partner |
| `2026-10-25T01:30` | Local time without a zone | The zone is agreed in the contract, and one hour a year needs more than that |
| No id at all | The same file is sent twice | An id made from the contents |

```python
import hashlib
from datetime import datetime, timezone
from zoneinfo import ZoneInfo


def partner_time(text, zone, received):
    """A partner's local time without a zone, as seconds since the epoch. In the hour that comes twice in autumn,
    the later reading, unless that would be after the message was received."""
    local = datetime.fromisoformat(text).replace(tzinfo=ZoneInfo(zone))
    early, late = (local.replace(fold=fold).timestamp() for fold in (0, 1))
    return late if early <= late <= received else early


def partner_scan_id(partner, fields):
    """An id for a message that came without one: the same message always gets the same id."""
    text = "\x1f".join(f"{name}={str(fields[name]).strip().upper()}" for name in sorted(fields))
    return f"{partner}-{hashlib.sha256(text.encode()).hexdigest()[:20]}"
```

`partner_time` handles the last Sunday in October. In London, 01:30 happens twice that night, an hour apart, and the text cannot say which one it means. The receiving time sometimes can: if the message reached us before the second 01:30, it can only mean the first. Otherwise the function takes the later reading, which is wrong at most by an hour, for one hour a year, and is the same in every replay. Better still is to ask for the offset in the message. EPCIS has a separate field for it, and so should any format you design.

`partner_scan_id` turns the message into its own identity. The same message gives the same id, whatever the order of its fields and whether or not somebody's export added capitals and trailing spaces, and so a file sent twice is harmless. The danger is on the other side: two real events with exactly the same contents would count as one. For scans, which carry a parcel, a place and a time to the minute, that loses nothing anybody could miss.

Now the detail about EPCIS promised earlier. An event in that standard may have an id, and an error declaration, which says that an earlier event was wrong, repeats the contents of that event *including its id*. A receiver that drops repeats by id, as this whole chapter recommends, would take the correction for a copy and drop it. So the translator looks for the declaration first and turns it into one of our own: a scan of type `void`, with the id `void/` plus theirs, that names theirs.

Partners are also outsiders. Their key allows them to add scans only for parcels that were handed to them, and each of their scans is marked with its origin. When a partner's mistake marks 40,000 parcels as delivered, one query finds them, and 40,000 voids take them back.

## Devices you cannot trust

At 14:20 on a Wednesday a van is broken into, and a handheld goes missing. It is signed in. What can the thief do with it?

Look at what a scan can bring about. "Delivered" ends the search for a parcel. Whoever can send that scan can steal a parcel and have the system report that all is well. So the question of who may *write* deserves more thought than the question of who may read, and usually gets less.

**Every device has its own key.** When a device is enrolled as H0417.2, it makes a pair of keys in the part of its hardware that does not give keys away. We store the public one beside the name. Each batch is signed. A shared password for all handhelds would be simpler, until the first one is stolen and 40,000 have to be visited.

**A signature says who, and not whether it is true.** So each kind of device may claim only certain things. A courier's handheld cannot say "arrived at the hub". A belt cannot say "delivered". A handheld that says "delivered" for a parcel which it never had out for delivery, or a mile from the address, or for the fortieth time in one minute, is believed for the moment and put on a list for a person.

**Withdrawing a key needs a time.** If the key of H0417.2 is simply switched off at 14:20, the reply is 401 and the morning's honest scans, still in its outbox, are lost to us with it. So the server goes on accepting what the device sends and stores it apart, as *doubtful*. No view sees it. A supervisor looks at the list, releases what was done before 14:20, and leaves the rest. If the thief was quick, and three false deliveries got through before anyone rang, they are voided like any other mistake.

**Somebody records a batch and sends it again.** This is the classic attack on signed messages, and here it does nothing at all. Every scan in the batch is known by its id, and the reply says so. The property that we wanted because of tunnels protects us against people as well.

The harder case is a courier who taps "delivered" for a parcel in his own bag. The key is right, the place is right, and no rule in the software can tell. What helps is evidence, in the form of the photo and the position, and the patience to look at numbers per round over weeks: five customers in a month who say that nothing came, on a round where others have none. Such a number is a reason to ask a question. It is no proof, and a system that turned it into an automatic sanction would sooner or later punish the courier with the worst stairwells in town.

## Who may look

The tracking page has no login. Anyone who has the number may look, because the recipient got the number from a shop and has no account with us. That makes the number a key, and two questions follow: can it be guessed, and what does it open?

If numbers were handed out in sequence, one parcel would reveal its neighbours, and two parcels bought a week apart would tell a competitor how many we carry. So they are random. How long?

```python
import secrets

LETTERS = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"             # 31 signs: no 0, 1, I, L or O to confuse


def weighted(text):
    return sum(place * LETTERS.index(sign) for place, sign in enumerate(text, 1)) % len(LETTERS)


def tracking_number(choose=secrets.choice, length=12):
    """A random number of `length` signs, the last of which makes the weighted sum divisible by 31."""
    body = "".join(choose(LETTERS) for _ in range(length - 1))
    return body + next(sign for sign in LETTERS if weighted(body + sign) == 0)


def well_formed(number, length=12):
    """True if every sign is one of ours and the check comes out. It says nothing about whether the parcel exists."""
    return len(number) == length and all(sign in LETTERS for sign in number) and weighted(number) == 0
```

The alphabet leaves out 0, 1, I, L and O, which people misread to one another over the telephone. The last sign is a check: it makes the weighted sum divisible by 31, and because 31 is prime, one wrong sign or two exchanged signs always spoil it. A typing mistake is caught in the browser, before it becomes a lookup.

With $n$ signs there are $31^{\,n-1}$ possible numbers, since the last is determined by the others. At any time 450 million of them belong to parcels we still show. The average number of guesses needed to hit one is the first divided by the second.

![Bars for numbers of 8 to 12 signs. With 8 signs 61 guesses find a live parcel, in 0.6 seconds at 100 a second. With 12 signs it takes 56 million guesses, or 7 days](10-guesses.svg)
<p align="center">Figure 14: What each extra sign on the label buys</p>

Eight signs look long to a person and are worthless: one guess in 61 finds somebody's parcel. Twelve signs need 56 million guesses on average. At 100 a second, which the limits of Chapter 8 would stop long before, that is a week's work to see one stranger's parcel. PX7K29QF4MTR has twelve.

Now the second question. The number is printed on the outside of the box, and it will be seen by neighbours, photographed for online auctions and thrown away with the cardboard. It is a weak key however long it is, so it must open little:

| Shown to | Status, times, town | Name and address, photo of the door | Raw scans, with their devices |
| --- | --- | --- | --- |
| Anyone with the number | Yes | No | No |
| The same person, who also types the postcode or signs in | Yes | Photo, through a link that expires in minutes | No |
| The sender's system, with its key | For its own parcels | The proof of delivery it is owed | No |
| Support staff | Yes | Yes, and each look is recorded | Yes |

A photo of an open front door, with a face in it, is the most sensitive thing in the system. It is easy to forget, because it lives in object storage and looks like a file.

### The couriers are in the data too

Every scan from a handheld says where a person was at a given second. Put a day's scans of one handheld in order and you have a record of that person's route, pace and lunch. The company collected them to find parcels. Using them to rank people is another purpose, and in Britain the Information Commissioner's guidance on monitoring workers expects the employer to have told them, to have weighed whether something less intrusive would do, and to have assessed the impact beforehand.

The design can make the honest use easy and the other one awkward. Scans carry the device and not the person. Who had H0417 on Tuesday is in the depot's sign-out table, kept 30 days, readable for a reason that is written down. Nothing in this chapter needs the name: gap tracking, clock correction and voids all work on devices.

### Forgetting

The scan rows hold a parcel number and places, and no names. The parcel record holds the sender, the recipient and the address, and is erased 90 days after delivery, or on request where the law gives a right to it. After that our own scans describe a journey of a numbered box.

Are they then anonymous? Not quite. The shop that sent the parcel still has its order with the number and the name, so somebody could join them again. In the terms of the General Data Protection Regulation, data that can be tied to a person with additional information held elsewhere is *pseudonymised*, and remains personal data. That is one reason why scans have an end date too, and why the archive has one file per day: at two years, a file is deleted, and the numbers go with it.

## Three designs we turned down

Each of these was proposed by somebody sensible, and each is right for some other company.

### One row per parcel, updated in place

Keep only the current status. Overwrite it when a scan with a later device time comes in, and let only a return overwrite "delivered". There is no history to store, no set to read, and a scan costs one conditional write. The `status` table is all there is.

"Why the order cannot matter" showed the first crack: the row is wrong in 12 of 24 orders when a misread belongs to the journey. The deeper problems need no bad luck. A void cannot be honoured, since taking away the last scan means knowing the one before it. When the rules change, there is nothing to run the new rules over. And "why does it say this?" has no answer, because the evidence has gone.

It is the right design where only the newest value matters and nobody will ask how it came about: the last temperature of a refrigerated lorry, the battery level of a handheld. For those, history would be a cost with no return.

### Wait a little, sort, then apply in order

If disorder is the trouble, remove it at the door. Hold every scan for a while, sort what has gathered by device time, and pass it on in the right order. Everything behind the buffer can then be simple.

How long is a while? In the invented journeys, 4.55% of scans arrive more than a minute after they happen, 2.74% more than 15 minutes, and 0.89% more than an hour. Hold everything for a minute, and the freshness target is spent before the work begins, with 2.7 million scans a day still arriving too late to be sorted. Hold everything for an hour, and customers see the morning's news at lunch, and there are still about 540,000 late scans a day. For those, the simple system behind the buffer needs the very logic that the buffer was meant to save.

Waiting does make sense when the result is expensive and cannot be corrected, as with the invoice for an hour's work, and there we do wait. It is a poor way to decide what to *show*.

### A strict table of allowed steps

Write down every legal journey as a diagram: collected, arrived, sorted, loaded, and so on. Check each scan against it, and refuse any that does not fit. Misread labels are caught at once, and the data stays clean.

The trouble is that scans go missing. Suppose one in a hundred is never made, because a label is torn, or because a person is in a hurry. A parcel with twelve scans has eleven that something must follow. The chance that none of the eleven is missing is $0.99^{11} \approx 0.895$. So for about one parcel in ten, 520,000 a day, a true scan is refused because an earlier one was never made, and then the next is refused too. A system that insists on a perfect past stops believing in the present.

The diagram is still worth having, as an alarm and not as a gate. Accept the scan, notice that "delivered" came without "out for delivery", and count it. If a depot shows 1% of such jumps every day and 9% today, a scanner at one of its doors is broken.

## How do you test a thing like this?

The usual test, "send these three scans, expect this status", proves very little here. The failures live in the order of arrival, in the crash between two statements, in the second copy with another time. Nobody thinks of those cases one by one, so the tests have to produce them.

**Try everything, where everything is small.** A journey of four scans has 24 orders and a batch has 120 places to stop. Both can be run completely, and then there is nothing left to argue about.

**Shuffle, where it is not.** For longer journeys the tests draw scans at random, add repeats, voids and copies that disagree, shuffle, and compare the result with a second implementation of the rule. The second one is written differently on purpose. `deciding_scan` walks forward and remembers; the version in the tests cuts the sorted list at the first delivery, looks for a return after it, and starts again from there. It would be too slow for production and is hard to get wrong in the same way. Print the seed when a trial fails, or you will not see that trial again.

**Break the code, and see whether the tests notice.** For this chapter I made 118 small changes to the Python listings, one at a time: a `<` for a `<=`, an `or` for an `and`, a plus for a minus. After each one the tests ran. They noticed 105. Two of the other 13 were real holes. In one of them, `guarded_update` could have taken a second scan with the same time as "later", and nothing would have complained. Both have a test now.

The remaining 11 were more interesting than expected, because they change nothing. Five compare a random number with a limit it practically never hits exactly. The other six replace something by its equal. One of those is the `>=` that protects the status in `two_projectors`. Make it a `>` and the result is the same, as "A projector that can be killed, or doubled" claimed: two conclusions drawn from equally many scans are drawn from the same scans. It is pleasant to have an argument confirmed by a failure to break it.

**Go on testing after the release.** Every night, pick 10,000 parcels at random, work out their status from their scans, and compare it with the table. Count the parcels in each depot from the status rows, and compare that with the projectors' counts. Any difference at all is a fault, since no amount of lateness explains it. This job costs next to nothing, and it finds the mistakes that no test imagined: the row that somebody corrected by hand, the release that ran for eleven minutes and was withdrawn.

**Rehearse with yesterday.** The log keeps seven days. A new version of the projector can be fed yesterday's scans, in the order in which they really arrived, with all the strangeness of a real Tuesday. `compare_views` then says what it would have changed.

## When things go wrong

| Failure | How you notice | What to do |
| --- | --- | --- |
| A handheld offline for hours | Device silent while on shift | Nothing is lost; statuses update when it reconnects; alert after 4 hours |
| The log is unavailable | Ingest errors | Devices keep buffering; afterwards consumers catch up, newest first |
| A projector bug | Spot checks, complaints | Fix it and rebuild, as in "When the rules change" |
| A malformed scan | Parse errors | Set it aside for a person (Chapter 5, Work That Can Wait) rather than blocking the partition |
| A clock reset | Offsets far outside normal | Clamp times as `corrected_times` does; flag the device |
| Scans lost on a device | A sequence gap that persists | Find the device while the scans may still be on it |
| The message sender is down | Oldest row with no `sent_at` grows old | Restart it; the four-hour rule drops what has gone stale |
| The status store loses a machine | Failed writes for some parcels | A follower takes over (Chapter 6, Splitting and Copying); `known` refuses anything stale that a late writer brings |

Look down the last column. Most of the entries say, in different words, "wait, then carry on". That is what the design bought with its insistence on facts. The exceptions are the bug and the lost device, and those are the two to rehearse.

### A drill: one parcel in sixty-four

Try this on paper with the people who will be on call. It takes half an hour.

*14:02.* An alarm: partition 17 is three minutes behind and falling further back. The other 63 are fine. *What do customers see?* One parcel in 64 has stopped changing, about 200,000 of those in transit. Nobody has complained yet.

*14:04.* The projector for partition 17 has restarted nine times. Every time it stops at the same record: a partner's scan dated in the year 0001, which the date library refuses. *Why does restarting not help?* Because the position is stored only when a batch succeeds. The program is doing what it was told, which is not to lose anything.

*14:07.* Somebody proposes to move the position forward by one. *Is that safe?* In a system that applies changes in order, it would be a decision with consequences: everything after the skipped record would build on a state that lacks it. Here the record can be copied to a table of oddities and skipped, and when it has been repaired next week it can be put back into the log. It will be late, and late is a thing we handle.

*14:09.* Partition 17 is moving, and catches up in under a minute. *What is left to do?* Check at the entrance what broke at the exit. A date outside the last 30 days is marked when the scan is received, so that a person sees it before a projector does. And the projector itself should set aside a record that has failed three times without asking anyone.

The question to end on: how would you have noticed if the alarm had been on the *average* lag of the 64 partitions? Three minutes on one of them is an average of under three seconds.

## Four incidents

These are invented, and each is assembled from mistakes that are easy to make with this design or with one close to it.

### An incident with a repaired handheld

A customer in Hexham rings: her parcel says "out for delivery" and it is on her kitchen table. The next day there are eleven such calls, all from Hexham. The status page of the system is green.

Support looks up the parcels. Every one of them was delivered by the same courier, and none of them has a "delivered" scan. The courier shows her handheld: green ticks, nothing waiting. So the server confirmed those scans. Where are they?

They had been dropped as repeats. The device, H0288, had been repaired three weeks before, and its storage replaced. Its counter began again at 1, the server's mark for H0288 stood at 8,412, and everything below the mark was known already. At some 300 scans a day it would have taken 28 working days to get past it, after which the trouble would have ended by itself, and nobody would ever have known what it was.

*Why did no alarm ring?* The share of repeats is watched, and is normally 0.8% of all scans. One device out of 40,000 cannot move that figure. For H0288 alone it had been 100% for three weeks.

*What could be recovered?* The log keeps everything it is sent, repeats included, for seven days. Those scans were given new ids and fed in again. Two weeks of earlier ones had to be reconstructed from the delivery photos.

*What changed?* The enrolment number in the name, so that a repaired device is a new device. An alarm when an id comes back with a different parcel. And the share of repeats is now worked out for each device, where a value above a half for an hour is impossible in healthy operation.

### The rebuild that rang twice

A mistake in the rule for returns had been corrected, and the weekend's rebuild went as planned. The comparison showed the 3,100 changes that everybody expected. On Sunday at 11:00 the reads were moved to the new tables. At 11:01 the first customer wrote to ask why her parcel from the week before last had "just been delivered".

The rebuild had filled *all* the tables of the new schema, `announcements` included. That was deliberate, because it let the two lists be compared. The projector sent nothing, exactly as the rule demands. Then the reads moved, and the message sender was one of the readers. It found a month of announcements without a `sent_at`, and set to work at 700 a second. The rule about stale messages covered only "out for delivery".

It was stopped after 11 minutes, at 462,000 messages. About 46,000 were texts, which cost £1,150. The apology cost more.

The immediate cause was a missing condition, and there was a deeper one. "This status is delivered" is a conclusion, and may be rebuilt at will. "We told this customer at 10:31" is a fact about the world. The table had been filed on the wrong side of the line that this chapter began with. Now there is one list of messages, shared by every version of the projector, never rebuilt, and carried over untouched. The sender has a rule of its own as well: whatever the table says, nothing older than a day is sent without a person.

### Sorted in the year 2036

A belt controller in Bristol failed on a Thursday night, and a spare was put in. For the rest of that night, 9,400 parcels went over the belt. On Friday morning they were loaded, driven out and delivered. The tracking pages said "sorted, Bristol" all day, and then, abruptly, "delivered". Nobody received an "out for delivery" message.

The spare's clock said 2036. The times of handhelds are corrected and capped; belts had been exempted, since they are wired and "always right". A scan from 2036 is later than anything that a courier does in 2026, so by the rule it decides the status. Only "delivered" broke through, because the rule about deliveries does not care what comes after.

Something else was quieter, and worse. For those parcels the stuck-parcel watch had a deadline in 2036. Had one of them been lost that day, no alarm would have rung for ten years.

The repair was pleasant, for once. The 9,400 scans were sent again with the same ids and the right times. Of two copies of one scan the earlier claim stands, so the corrected copies replaced the wrong ones, and the statuses were right within a minute. (Had the clock been *slow*, that would not have worked. The wrong time would have been the earlier one, and each scan would have needed a void and a fresh copy.)

The cap, that nothing can have happened after we heard of it, was moved to the one place that every scan passes, whoever sends it. An exception for a source that is always right saves one comparison. It costs you the only defence on the day the source is wrong.

### The bank holiday and the lost lorry

The limit for a sorted or loaded parcel was 24 hours by the clock. It was the Sunday of a long weekend, nothing had moved since Saturday night, and by evening the list of stuck parcels had 61,000 entries. The staff on duty knew what they were looking at. It had happened at Easter as well. There was a button, "select all, dismiss".

On Thursday the calls began. A lorry that had left for Carlisle on Saturday night, with 2,300 parcels, had broken down and been towed to a yard, where it stood locked. The driver had reported the lorry. Nobody had reported the parcels, since the system would.

And the system had. All 2,300 were on Sunday's list, among 58,700 others.

What do you fix? The calendar, obviously. With `due_after` the long weekend would have passed without an alarm, and Tuesday evening's list would have held the 2,300 and little else. Then the grouping, so that they appear as one line with a lorry's name. But the most interesting candidate is the button. Somebody built it because the list was often wrong, and with that, the list was over. Whenever you find that people have made themselves a quick way to dismiss an alarm, the alarm has already failed, and you have been told so by the most reliable source there is.

## Running it

| Measure | Worry when |
| --- | --- |
| Time from a scan's arrival to its status, 99th percentile | Over 60 s |
| Consumer lag, per partition | Growing for more than a few minutes |
| Share of scans that are repeats, or arrive out of order, in total and per device | A sudden change: a device or network problem |
| Device clock offsets | Any over 5 minutes |
| Sequence gaps older than an hour | Any |
| Stuck parcels per depot | A jump at one depot: a lost cage or a closed road |
| Oldest unsent announcement, by day | Over 5 minutes |
| Two different scans with one id | Any |

### Where the sixty seconds go

A limit such as "worry when the lag exceeds a few thousand" should be derived and not chosen. Freshness starts when a scan reaches us and ends when a page shows it.

| Step | Typical | Comment |
| --- | --- | --- |
| Written to the log and held by three machines | 0.05 s | |
| Waiting to be fetched by the projector | 0.5 s | It fetches twice a second |
| Batch processed, status stored | 0.3 s | |
| Page answered from a cache (Chapter 4, Caching With Care) | up to 10 s | A limit we chose for popular senders' pages |
| Together | about 11 s | |

Of the 60 seconds, 49 are left for falling behind. At the peak of 5,000 scans a second that is 245,000 scans in all, or about 3,800 for each partition. So 3,800 is the number at which the promise breaks, and an alarm at half of it leaves time to act. If somebody makes the cache hold pages for 40 seconds, the same sum says that the alarm has to move to 700. The figures are illustrative; the subtraction is the method.

### A parcel that is always on its way

The measures above come from inside. One comes from outside and is worth all of them on a bad night. A small program owns a parcel that does not exist. Every minute it sends a scan for it through the public interface, as a handheld would, then opens the tracking page until the new scan appears, and notes how long that took. There is one such parcel for each of the 64 partitions, with a new number every day, because 1,440 scans are plenty for one parcel. So the drill's partition 17 would have shown up as one red square in a grid of green.

Its scans carry a depot that is on no map, `depot:TEST`, so that they are left out of every count. The first version of this program used a real depot. For a week the manager in Leeds could not explain how she sorted 92,160 parcels a day more than reached her door.

### What the person on call needs

Three questions decide nearly everything, and the first page of the runbook asks them in this order. *Are scans still being stored?* If they are, nothing is being lost, and you have time to think. *Is the delay the same in all partitions?* All of them points to the log, the store or a new release; one points to a bad record or a bad machine. *Are messages going out that should not?* The switch that stops the sender is one command. Stopping it is always safe, since the rows wait.

Twice a year, on a Sunday morning, stop the projectors on purpose for 20 minutes and time the recovery. Capacity of four times the peak was paid for. Software grows slower with every release, and a drill is the only thing that notices when 20,000 a second has become 9,000.

## Moving from the old system

The old system holds one status per parcel and no scans. It is wrong in ways that people have become used to, and it cannot be switched off for a night, because parcels are always on their way.

| Step | What happens | How to go back |
| --- | --- | --- |
| 1. Listen | Every scan goes to the old system as before, and a copy to the new log | Stop copying |
| 2. Compare | The new projector runs unseen. `compare_views` runs each night against the old status table | Nothing to undo |
| 3. Devices | Handhelds get the new software, one depot a week, then ten a week | A device goes back to the old software when its outbox is empty |
| 4. Read | The tracking page reads the new status, for 1% of numbers, then all | A switch per share of numbers |
| 5. Speak | Messages move to the new sender | The switch goes the other way; the list of what was sent is shared |
| 6. Stop | The old system is read-only for 90 days, then removed | |

Step 2 is where the weeks go. The two systems *will* disagree, by design, since the old one shows the last thing to arrive. So write down what you expect: about 0.6% of parcels at four in the afternoon, nearly all "out for delivery" in the old table and "delivered" in the new. Anything of another kind is a discovery. In projects like this it is often a rule that nobody wrote down, such as a depot that uses "failed" to mean "customer will collect".

Parcels already on their way when a depot moves have a past that the new system never saw. Do not try to invent it. Import the old status as a single scan of its own type with the time it claims, and let the next real scan take over. After about a week, nothing in transit remembers the old world.

Step 5 comes late for a reason. A wrong status on a page can be put right before most people look. A wrong message has been read by the time anybody notices.

## What it costs

```python
def monthly_bill(parcels, by_text, text=0.025, push=0.0002, machine=240, per_machine=170_000, photo_gb=0.000_15, gb_month=0.012):
    """Pounds a month for `parcels` a day, if a share `by_text` of messages go as texts and the rest by push or email.
    Photos are kept for two years, so the bill for them is that of a system two years old."""
    messages = parcels * 2 * 30
    return {"machines": math.ceil(parcels / per_machine) * machine,
            "photos": parcels * 730 * photo_gb * gb_month,
            "texts": messages * by_text * text,
            "push and email": messages * (1 - by_text) * push}
```

The prices are round, invented ones: a machine at £240 a month, 2.5 pence for a text, a fiftieth of a penny for a push message or an email. What the figure shows does not depend on their exact values.

![Bars for the monthly bill at 5 million parcels a day: photos £6,570, machines £7,200, push and email £54,000, texts £750,000](10-bill.svg)
<p align="center">Figure 15: A month's bill when one message in ten is a text. The database everybody argues about is in the second bar</p>

The log, the projectors, the history and the status table together come to a little over £7,000 a month. Texts cost a hundred times as much. Every hour spent on a cleverer storage format saves pounds, and every percentage point of recipients who move from texts to the app saves £74,000 a month. At a share of 2%, the text bill would be £150,000.

That does not mean that texts are waste. Some people have no app and no email, and among them are many who most need to know when somebody will be at the door. It does mean that the choice of channel is the largest engineering decision in the budget, and it is usually made by whoever writes the message template.

## From a local courier to a national one, and beyond

| Stage | Numbers | What changes |
| --- | --- | --- |
| Local | 2,000 parcels a day | One relational database; status computed on read; no log |
| Regional | 200,000 a day | A queue between ingest and processing; a status table; push messages |
| National | 5 million a day | A partitioned log; wide-column history; archive in object storage; webhooks |
| With partners | 50 million a day | Partners' scans mapped to our ids; a log per region |

The rule that status is a conclusion from facts holds at every stage, which is what makes each step an addition rather than a rewrite.

The local courier deserves a second look, because most companies are that size. 2,000 parcels make 24,000 scans a day, one every four seconds. The four tables of this chapter run on the smallest machine you can rent, `project` is called with one scan at a time straight from the request, and the partition number is always 0. By the same prices the bill is £240 for the machine and £300 for texts. Do not build the log until something needs to be read twice.

**At ten times the national size**, 50 million parcels a day, scans arrive at 50,000 a second in the evening. The log needs more partitions, and changing their number is awkward in most systems: a key moves from one partition to another, and for a while two consumers may handle the same key. Here that is harmless. Two projectors that both work on a parcel are the case in Figure 5, and `known` settles it. What does start to hurt is `status_by_place`. A hub that holds half a million parcels is one range of one index, and it is written thousands of times a second. The count of parcels inside then moves to where the depot counts already are, in the projectors, each of which knows its share. The 64 partial counts are added up when somebody asks.

**At a hundred times**, 500 million a day, one place for everything stops making sense, and this has little to do with load. Laws differ on where data about people may be kept, and a scanner in one part of the world should not depend on a cable to another. Each region runs a complete copy of this design for the scans made there. A parcel that crosses a border has scans in two regions, and somebody must combine them.

By now you can guess how. The regions exchange scans, and each adds what it receives to its own set. A union does not mind the order, or repeats, or which side starts. When both have everything, both reach the same conclusion without ever having talked about it. Between machines in one depot, between a handheld and a server, between two carriers, between two continents, it has been the same idea each time.

## A mock interview: samples on their way to the laboratory

Forty-five minutes, written down at about a third of its length. The question is related to this chapter and deliberately smaller, so that a memorised answer would be the wrong one. Notes between the lines are what the interviewer wrote afterwards.

**Interviewer:** A hospital laboratory receives blood samples from doctors' surgeries. Vans collect them. Sometimes a sample arrives too late to be tested, or not at all, and nobody finds out until the doctor asks for the result. Design something that helps.

**Candidate:** Let me first see how big it is. How many surgeries, and how many tubes a day?

**Interviewer:** 400 surgeries, 40,000 tubes a day.

**Candidate:** And where can a tube be scanned?

**Interviewer:** You tell me what you need.

**Candidate:** When it is taken, when the van picks it up, at the laboratory's door, at the bench, when it is tested, and when it is thrown away. Six scans, so 240,000 a day. That is under three a second on average. Most will come in the late morning when the vans return, so say thirty a second at the worst. Then one relational database with a follower is enough, and I will not draw a log or a cluster unless something you say later makes me.

> Good. Many candidates have the pipeline on the board before they know the rate, and spend the remaining time defending it.

**Interviewer:** Fine. What is hard about it, then?

**Candidate:** The interesting event is the one that doesn't happen: a tube that was taken and never reached the bench. No scan tells us. And time matters more than for a parcel. Does every test have the same limit?

**Interviewer:** No. Some must be processed within four hours, others keep for two days. The laboratory has a table.

**Candidate:** From when it's taken? Then the time of that first scan matters a lot. If the surgery's scanner is an hour wrong, we would test a sample that is spoilt, or throw away a good one. So I want to store both times, the device's and ours, and measure each device's error when it connects. If we could not measure it, I would rather show the tube as "time uncertain" than pretend.

> Linked the clock to a consequence in the domain. I had this down as a follow-up question and could cross it out.

**Candidate:** For the data: one table of scans that is only ever added to, with tube, kind, place, device time, corrected time, received time, and an id made by the device. One table of tubes, with the test, the time limit and the surgery. The status of a tube is worked out from its scans. There are six, so I do it when somebody asks, and store nothing.

**Interviewer:** No status table? You'll have to find the late ones somehow.

**Candidate:** Right, that is the one question I can't answer from one tube's scans. I would keep a `due` column on the tube, with an index, holding the moment by which it must be on the bench. A scan at the bench clears it. Every minute I ask for rows with `due` in the next hour that have not cleared.

**Interviewer:** In the *next* hour?

**Candidate:** Yes. An alarm at the deadline tells you that the sample is spoilt. An hour before, somebody can still ring the van. How early is something I'd ask the laboratory, since it depends on how long it takes to do anything about it.

> This is the best moment of the interview. The deadline is not when to alert.

**Interviewer:** The vans drive through valleys with no signal.

**Candidate:** Then the device must keep each scan until we confirm it, and send it again if in doubt. Every scan has an id from the device, so a repeat is dropped. It also means that scans arrive late and out of order. That is why I want the status to come from the whole set, sorted by corrected time, and not from the last thing that came in.

**Interviewer:** Show me a case in which the last thing that came in is wrong.

**Candidate:** The van collects a tube at ten, with no signal. It is scanned at the laboratory's door at eleven, on the hospital's network. At five past eleven the van's device finds the wireless and sends "collected". If the last one wins, the tube is in the van again, and at the bench somebody goes to look for it.

**Interviewer:** And your alarm? If "taken" itself arrives late?

**Candidate:** Hm. Then I don't know that the tube exists, so there is no row and no `due`. *(Pauses.)* The surgery orders the test on its computer before the blood is taken. That order could create the row, with `due` empty, and I can also ask for orders that are older than half a day and have no scan at all. That gives a second kind of silence: ordered, and never taken.

> Did not have the answer, said so, and found it in the domain and not in a tool.

**Interviewer:** A nurse scans the wrong tube as "taken". What now?

**Candidate:** I'd delete the... no. If the scan is deleted here and the device sends it once more, it comes back. A correction should be another scan that names the first one and cancels it. Both stay visible. In a laboratory I assume that somebody will want to see who corrected what.

**Interviewer:** The tubes come in bags of twenty. The driver won't scan twenty tubes.

**Candidate:** He scans the bag. Somebody at the surgery has to scan the tubes into it. A tube's events are then its own, plus the bag's events during the time it was in the bag. With twenty tubes I would work that out when reading, with a join, and not copy the event twenty times. If "in the bag" arrives after the bag's own scan, the join finds it on the next read without any extra work.

> The opposite choice from a parcel company's, for the right reason: the numbers.

**Interviewer:** What if your program that looks for late tubes stops?

**Candidate:** Then there are no alarms, which looks exactly like a good day. I'd have it write the time of its last successful run, and something else, on another machine, complain if that is over five minutes old. And I would put a fake tube through every hour that must cause an alarm. If the laboratory does not see the test alarm, they know.

**Interviewer:** Who is the "something else"? What if that stops?

**Candidate:** The screen in the laboratory. It shows "last checked at 11:42" and turns red by itself when that is old. A person who sees nothing on the screen will notice too. At some point the chain has to end with somebody looking.

**Interviewer:** Privacy?

**Candidate:** The label should carry a number and nothing about the patient. Scans only have the number. The table that joins it to a person stays with the laboratory's records, and the driver's app never sees it. The van's screen says "tube 4 of bag 7, warm by 13:10".

**Interviewer:** The region wants this for thirty laboratories.

**Candidate:** That would be about 1,000 scans a second at the busiest. One good database can still do that. I'd be more worried about one failure stopping thirty laboratories. So I would give each laboratory its own database, all with the same software, and share only the table of tests. Nothing crosses between them, except a sample sent on from one to another, and that is a scan "sent to" here and a scan "arrived from" there.

**Interviewer:** Last one. You have two weeks and one developer. What do you build?

**Candidate:** The scan at the surgery, the scan at the bench, and the list of tubes that will miss their limit. With only two scans we already know about every tube that is late, though not where it is. If that list is empty most days, the rest is less urgent than we think.

The candidate was hired. The notes at the end say: "Sized it, kept it small, found the hard part, and asked the laboratory's questions rather than the computer's. Missed: how to stop the alarm list from filling with tubes that nobody will ever find. Would have got there."

### What to say in an interview

Start from the shape: a flood of small facts that arrive late, twice and out of order, and a few kinds of question about one parcel. Then the decisions. Store scans as facts in a log partitioned by parcel; make handhelds keep every scan until it is confirmed; derive status from all of a parcel's scans by device time, so arrival order cannot matter; correct device clocks from timed exchanges; detect silence with timers; and rebuild any view from history when rules change. Back each with a number: 700 scans a second on average, 5,000 at peak, 40 minutes to catch up after an outage.

If there is time for only one deep dive, choose the order of arrival. Draw the five scans of Figure 3, let the interviewer pick a rule, and show the order that breaks it.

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

**Two scans have exactly the same time. Which one wins?**
The one with the later id, which is arbitrary and always the same. What matters is that both projectors, and the rebuild next month, choose alike. If the pair comes from one device, the device's own numbering can say which was first, as long as it is compared as a number; the next question is about that.

**You sort by id for ties. Is "H0417.2-1000" after "H0417.2-999"?**
Not as text: it sorts before it. Mostly that does no harm, since a tie-break only has to be the same everywhere. After a clock reset, though, `corrected_times` gives a run of scans one and the same time, the ids then decide the status, and between 999 and 1000 they decide it wrongly. So in production, write the number with leading zeros from the start, or compare device and number as a pair. The listings here leave it out.

**How do you test that order does not matter?**
Take the scans of a journey and try every order; six scans have 720. For longer lists, shuffle at random and keep the seed. Add repeats, voids and copies with other times, and compare the result with a second implementation that is written differently and as simply as possible. Then break the rule on purpose, and see that the test fails.

**Is it not wasteful to read all of a parcel's scans for every new one?**
A dozen rows, side by side on one page, for each write. The projector also keeps parcels on the move in memory, so usually it reads nothing. Where a list can grow without limit, as with a sensor that reports every second, this approach would be wrong, and you would keep a running summary.

**A courier taps "delivered", opens the tracking page, and it still says "out for delivery". Is that a bug?**
No, and it will be reported as one. The scan may still be in the outbox, or on its way through the log. The courier's own app should show its own scans at once, from its own storage, marked "not sent yet". The public page can take its 60 seconds.

**What happens to a parcel that a sender announces and never hands over?**
There is an order with a number, and no scan. The page says "The sender has told us about this parcel. We don't have it yet", which stops a great many calls. After ten days the watch reports it to the sender and not to a depot, since nobody at a depot can find something that never came.

**Why not use a ready-made system for processing streams?**
It is a good choice if you have one already. Such a system gives you partitions, checkpoints, timers and windows with watermarks, which are five sections of this chapter. It does not give you the rule for a status, the voids, the cages or the clocks. The interviewer wants to hear that you know which parts are bought and which are yours.

**Could each handheld talk to the database directly?**
It could write, and then 40,000 devices with keys would be able to reach your storage. Whenever a table changed, every device would need new software on the same day. The small service in between checks who is calling, writes to the log, and gives you one place for the cap on times.

**How do you delete the data of one person who asks?**
Erase the parcel records that name them, and the photos. The scans hold only the parcel's number. If the law or your policy wants those gone as well, 90 days of history can be deleted by key, and in the archive a list of removed numbers is applied when a day's file is next rewritten, and at every lookup until then.

**A customer says, "It says delivered, and I haven't got it."**
Then the status is a claim and the evidence decides. Support sees the device's position at the tap, the distance to the address, the photo, whether the courier scanned another parcel at the same second, and whether a neighbour's parcel was delivered next. Two of those five usually point the same way. This is what the raw scans are kept for.

**What would you leave out of the first version?**
Cages, partners, hourly corrections and the archive. I would not leave out the ids made on the device, the outbox, the received time beside the device time, or the raw scans. The first list can be added in any month. The second cannot be added to scans that have already been thrown away.

## Exercises

1. A parcel's scans arrive in this order: delivered (10:05), sorted (06:30), out for delivery (07:50), returned (16:00), delivered (10:05) again. What does `current_status` return after each arrival?
2. A handheld's three time exchanges are (sent, server, received): (500.0, 610.4, 500.8), (900.0, 1010.1, 900.2) and (1300.0, 1411.0, 1302.0). What offset does `estimate_offset` return, and how sure is it?
3. The consumers can handle 12,000 scans a second. After a one-hour outage at a peak of 5,000 a second, how long until they have caught up?
4. A new device's scans arrive with the numbers 1, 2, 5, 4, 2, 7. What does `seen` return each time, where is the high-water mark at the end, and what is missing?
5. Which of these can be kept as a single value, without keeping the scans or their ids, and still be right after any order and any repeats? (a) The latest temperature reported by a lorry. (b) The number of different scans of a parcel. (c) The earliest moment at which anybody saw the parcel. (d) The average weight measured by the belts. (e) Whether the parcel was ever at the Leeds depot.
6. A device's exchanges with the server are (start number, uptime, server's time): (1, 400, 9000), (2, 100, 20000) and (2, 700, 20603). A scan was made in start 2 at uptime 500. What does `anchored_time` return? What would the other exchange have given, and what do you make of the difference?
7. Cage C arrives at the hub at 19:00, and that scan reaches us at 19:00. The parcel went into the cage at 18:00, which we hear of at once. At 21:00 we learn that it was taken out at 18:30, and at 22:00 that it was put back at 18:45. What does the cage join emit, and when?
8. The limit is 24 working hours. When is a parcel due that was sorted (a) on Friday at 18:00, if Sunday is closed; (b) on Saturday at 20:00, if Sunday is closed; (c) on Saturday at 20:00, if Sunday and Monday are closed?
9. Write `corrections_owed(announced, scans)`: given the ids of the scans that recipients were told about, and all of a parcel's scans, return the ids for which a correction has to be sent.
10. Marketing wants numbers of ten signs. How many guesses does a live parcel take on average, and how long is that for somebody who is limited to ten guesses a minute from each address and has 1,000 addresses?
11. In November a handheld is found in a drawer. It was last used in June, and it sends 40 scans as soon as it is charged. Follow one of them through the system. What goes wrong, and where would you stop it?
12. A parcel with a crumpled label goes round a belt for a whole night and is scanned 4,000 times. Write a function that keeps fewer scans in the projector's memory without changing any conclusion, now or after any later scan.
13. The clock of one depot fails. For a day all its belts are (a) 40 minutes fast; (b) 40 minutes slow. The belts are wired, so their scans arrive within seconds. What does the cap on times do in each case?

### Answers

**1.** Delivered; delivered, since sorted happened earlier; delivered again for the same reason; returned, the one type allowed after delivery; returned, since the repeat is dropped.

**2.** The round trips are 0.8, 0.2 and 2.0 seconds, so the second is used. Its midpoint is 900.1, so the offset is 1010.1 − 900.1 = 110.0 seconds, give or take 0.1.

**3.** The backlog is 18 million scans. It shrinks by 12,000 − 5,000 = 7,000 a second, so it clears in about 2,570 seconds, roughly 43 minutes, assuming the peak continues.

**4.** True, true, true, true, false, true. The mark stays at 2, because 3 has not come; 4, 5 and 7 wait in `ahead`. Missing are 3 and 6. Number 8 or a higher one may be missing too, but no numbering can tell you about a scan after the last one you have seen.

**5.** (a) Yes: keep the value with the latest time, and break ties by a fixed rule. (b) No. A counter cannot tell a repeat from news. (c) Yes, the smallest time so far. (d) No, for the same reason as (b): a repeat would be weighed twice. (e) Yes. "Ever" only goes from no to yes. A void would spoil (a), (c) and (e), because taking one away means knowing what remains.

**6.** Both exchanges are from start 2. The one at uptime 700 is nearer, 200 seconds away, so the scan was at 20603 − 200 = 20403. From the other exchange it would be 20000 + 400 = 20400. Between the two exchanges the device counted 600 seconds and the server 603. A counter that is wrong by one part in 200 would be broken, so the likelier cause is a slow network during one of the exchanges. It is a reason to store the error of each exchange beside it and to prefer the surest, when they are equally near.

**7.** At 18:00 nothing, since the cage has not moved. At 19:00 one scan, "arrived at the hub, 19:00", which rests on the "in" of 18:00. At 21:00 a void of that scan. At 22:00 a second "arrived at the hub, 19:00", with another id, since it rests on the "in" of 18:45. The status goes to the hub, back, and to the hub again; at each moment it was the best conclusion from what was known.

**8.** (a) Saturday at 18:00: Saturday is a working day here. (b) Monday at 20:00: four hours of Saturday, and twenty of Monday. (c) Tuesday at 20:00.

**9.** The announced scans, less those that still stand. A void of a scan that nobody was told about asks for nothing.

```python
def corrections_owed(announced, scans):
    """Ids of announced scans that no longer stand, so that somebody has been told something untrue."""
    return sorted(set(announced) - {scan["id"] for scan in standing(scans)})
```

**10.** $31^9 \approx 2.6 \times 10^{13}$ possible numbers over 450 million live ones is about 58,800 guesses. The thousand addresses together make 10,000 a minute, so it takes about six minutes. With twelve signs the same attacker needs almost four days for one parcel. The limit and the length only work together.

**11.** The device sends it, the server stores and confirms it, and so far everything is right. The projector has dropped the parcel, and its history has left the 90-day store. So it sees a parcel with a single scan, "out for delivery" in June, and writes that as the status. The four-hour rule keeps the message back, and the stuck-parcel watch reports a parcel that is five months overdue. The place to stop it is the entrance, where scans dated more than 30 days back are already marked for a person. After a look they are added to the archive, as a small extra file for their day.

**12.** Of a run of scans with the same type at the same place, only the last can decide anything, provided nothing of another kind lies between them. A delivery is the exception: the *first* one is final, and a later scan may still land between two of them, so the function keeps them all.

```python
def thinned(scans):
    """Fewer scans with the same conclusion, now and after any later scan: of a run of the same type
    at the same place only the last is kept. Deliveries are all kept."""
    kept = []
    for scan in sorted(one_copy_each(scans), key=lambda s: (s["at"], s["id"])):
        if kept and scan["type"] not in FINAL and all(kept[-1][name] == scan[name] for name in ("type", "place")):
            kept.pop()
        kept.append(scan)
    return kept
```

The 4,000 become one. Do this in memory only. The table keeps every scan, because the number of scans behind a conclusion, `known`, must never go down.

**13.** (a) Every scan claims to have happened 40 minutes after it was received. The cap cuts it to the moment of receipt, which for a wired belt is right to within seconds. (b) A time in the past is possible, so the cap does nothing, and the scans are 40 minutes early. A parcel that arrived by handheld scan at 18:00 and was sorted at 18:10 appears to have been sorted at 17:30, before it arrived. The offset, measured at each connection as for the handhelds, would have found both.

## Summary

Tracking parcels is about turning unreliable facts into reliable conclusions. Keep every scan unchanged; let handhelds store scans until the server confirms them, and number them so repeats and gaps are cheap to spot. Decide status from all of a parcel's scans, ordered by corrected device time, so lateness, repeats and disorder change nothing, and let one projector derive status, depot counts and announcements from the same deciding scan. Correct clocks with timed exchanges, notice silence with timers, push news to customers and senders once, and keep the power to recompute everything from history when the rules change.

Behind most of it is one property. A set of scans is the same whatever order it was filled in, and a conclusion drawn from the whole set inherits that. Mistakes are taken back by adding a scan, never by removing one. A cage's movements become scans of its parcels, which can be withdrawn if late news says so. The number of scans behind a conclusion settles which of two projectors, or two messages, knew more. And since order is free, it can be chosen: newest first after an outage, or a whole history again on a Sunday.

What has been *told* to people is a fact of its own. It is kept with the facts, never rebuilt, and corrected in words when it was wrong.
