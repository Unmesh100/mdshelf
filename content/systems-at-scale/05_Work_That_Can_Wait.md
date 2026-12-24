# 05. Work That Can Wait

When someone places an order, they need to know that it was accepted. They do not need to wait while a receipt is drawn, an email is sent and a report is updated. A queue lets you say "accepted" now and do the rest shortly after.

![A web server adds jobs to a queue, workers take them, and failures go to a holding area](queue-flow.svg)
<p align="center">Figure 1: The web server's job ends when the work is safely in the queue</p>

The running example is an online plant nursery. When an order is placed, four things follow: a confirmation email, a printable care card for the plants, loyalty points for the customer, and a line on the greenhouse staff's picking list. With illustrative timings, the card payment takes 0.6 s, the email 0.3 s, the care card 0.8 s, the points 0.02 s and the picking list 0.08 s.

The nursery and every other organisation in this chapter are invented, and so are their numbers and their incidents. Program output is real: it came from running the listings you see. Timings of the listings were taken on one laptop, so read them as proportions.

## How to read this chapter

It starts with a complete job queue, small enough to read in ten minutes, and then keeps asking what could go wrong with it. The first half answers that question for one job at a time: it runs twice, its worker dies, its provider is down for an hour, its lease is too short. The second half is about many jobs together: which goes first, who has to wait, how many workers there should be, and how all of it is watched, changed and paid for. Four case studies end in four different designs, and one of them has no waiting jobs at all.

*First reading:* take the sections in order as far as "Jobs that never succeed", then "How many workers?" and "Watch the age, not only the length". That is enough to build a queue and trust it.

*Second reading, with a queue of your own to look after:* the sections on leases, order, checkpoints and progress pages, then the case studies, the five handlers and the four incidents. Most of the simulations are twenty or thirty lines, so change their numbers to yours.

*The night before an interview:* "Every place a worker can die", "Failure modes", the mock interview and the questions, and exercises 2, 3, 7 and 12 on paper.

## What a queue buys you

- **Quick replies.** The slow work happens after the response. Doing everything in the request takes about 1.8 seconds; taking the payment, saving the order and queueing four jobs takes about 0.62.
- **Smoother load.** A burst makes the queue longer instead of making the workers fail. The web servers must keep up with the peak; the workers only need to keep up with the average over the next half hour.
- **Separation.** If the email provider is down, orders still go through. The emails wait and go out when it recovers.

The price is that things are briefly unfinished, and the product has to be honest about it. "We are preparing your receipt" is better than a link that does not work yet. There is a second price: a failure that happens later cannot be shown on the page that caused it. If the care card cannot be made, someone must be told by another route, an email or a note in the account, so every piece of background work needs a way back to the person.

## Deciding what can wait

Ask three questions of each piece of work. Does the person need its result before they can carry on? Must it succeed before you can honestly say yes? And if it fails later, is there a remedy? Work can wait only when the answers are no, no and yes.

| Work | Can it wait? | Why |
| --- | --- | --- |
| Charging the card | No | The order is only accepted if payment succeeds |
| Checking stock | No | Saying yes to a plant you do not have is the failure to avoid |
| Confirmation email | Yes | A few seconds late is fine; it can be retried |
| Care card | Yes | Show "being prepared" and email it when ready |
| Loyalty points | Yes | Nobody checks points in the next minute |
| Monthly sales report | Yes, for hours | Batch it overnight |

Some work sits in between. A payment can be split: *authorise* the card now, which reserves the money and gives an answer, and *capture* it later in the background when the plants ship.

### A pitch by the lake

A campsite with 180 pitches rebuilt its booking page. The developer had learned that writes belong in a queue, so the page saved a request, answered "We are finding you a pitch", and left a worker to choose one and send an email.

On the first warm Friday in May, 31 families asked for a pitch between four and five o'clock, and nine were free. Under the old page, the last 22 would have been told "fully booked" while they were still looking at the screen. Now each of them read an encouraging sentence, closed the browser and started packing the car. The apology arrived a few minutes later. Some read it at the gate.

What had the queue saved? Choosing a pitch and recording it takes one short transaction, about 20 ms. Saving the request takes one short transaction, about 20 ms. The request had become no faster, the database did twice the work, and the only thing that moved into the future was *the answer*. By the three questions the job fails twice: the family needs the result before it can carry on, and there is no remedy for a family at the gate.

They put the choice of pitch back into the request and kept the queue for the welcome email with its map. A queue moves work in time. It removes none of it, so it helps when the work is slow, uneven or likely to fail, and it only harms a quick write that decides something. If ten thousand families had wanted those nine pitches in the same minute, the problem would have been a different one, a crowd at a door, and Chapter 9, Selling the Last Seat, is about that.

## The parts of a queue

A *producer* adds a message, here called a *job*, to the queue. A *worker*, also called a consumer, takes a job, does it, and then *acknowledges* it, which tells the queue it can be forgotten. While a worker holds a job, the job is hidden from other workers for a set time, called a *lease* or *visibility timeout*. If the worker does not acknowledge in time, the queue assumes it died and offers the job to someone else. Jobs that fail too often are moved to a *dead-letter queue*, the holding area in Figure 1.

There are two families of tools. A *job queue* hands each job to one worker and deletes it when done. A *log*, also called a stream, keeps an ordered record of messages for days, and any number of readers each move through it at their own pace, remembering their position. Figure 2 shows the difference.

![Left: a job queue where each job goes to one of several workers and is deleted when done. Right: a log where two groups of readers read the same messages, each at its own position](05-queue-vs-log.svg)
<p align="center">Figure 2: A job queue gives each job to one worker; a log lets many readers read everything</p>

| | Job queue | Log |
| --- | --- | --- |
| Each message goes to | One worker | Every group of readers |
| After processing | Deleted | Kept for a set time; readers remember a position |
| Order | Roughly first in, first out | Strict within each partition |
| Re-reading old messages | Not possible | Move the position back |
| One message keeps failing | Retried alone, with a delay | Holds up everything behind it, so it is moved aside |
| Suits | Tasks: "send this email" | Facts many systems react to: "order 812 was placed" |

The nursery's jobs are tasks, so a job queue fits. If later the warehouse, the analytics team and the email system all want to react to "order placed", a log of order events lets each read it independently.

Where the queue lives is a separate choice:

| Where | Strength | Limit |
| --- | --- | --- |
| A table in your own database | A job is added in the same transaction as the data it is about; inspect it with SQL; no new system | Workers poll it; a busy table queue tops out at roughly a few thousand jobs a second |
| A queue service | Built for leases, delays and dead letters; scales a long way | Another system to run; adding a job is not part of your database transaction |
| A log | Many readers, replay, very high rates | Retrying one message is awkward |

A table is a fine start, and it shows every mechanism in plain view.

### The queue inside your program

There is a fourth place, and it is where most background work begins: the web server's own memory. Hand the job to a thread, answer the customer, carry on. It needs nothing installed and adds no delay at all.

It also forgets. Every release, crash and restart throws away whatever was waiting, and nobody is told. So the test for this place is a blunt one: would you mind if the job never ran? For refreshing a cached page, warming a search index or counting a visit, no. For a customer's receipt, yes, and then it belongs in a table.

Where forgetting is fine, one danger remains, and it is the *unlimited* list. Suppose each waiting job holds a 10 MB photograph and the resizing service slows down. Two thousand waiting jobs are 20 GB, and the process that dies of it was also serving the shop. Give the list a limit, and decide what happens when it is full.

```python
import queue
import threading


class SmallQueue:
    """Background work inside one process, for jobs that may be lost. When it is full it says so."""

    def __init__(self, handle, room=100, workers=2):
        self.handle, self.jobs, self.failed, self.closing = handle, queue.Queue(max(1, room)), 0, False
        self.threads = [threading.Thread(target=self._work, daemon=True) for _ in range(workers)]
        for thread in self.threads:
            thread.start()

    def offer(self, job):
        """True if the job was taken. False means: skip it, do it now, or tell the caller to come back."""
        if self.closing:
            return False
        try:
            self.jobs.put_nowait(job)
            return True
        except queue.Full:
            return False

    def _work(self):
        while (job := self.jobs.get()) is not self:        # the queue itself is the signal to stop
            try:
                self.handle(job)
            except Exception:
                self.failed += 1                           # an error must not end the thread

    def close(self):
        """Finish what has been taken, then stop. Call it on an orderly shutdown."""
        if self.closing:
            return
        self.closing = True
        for _ in self.threads:
            self.jobs.put(self)
        for thread in self.threads:
            thread.join()
```

`offer` never waits, so a slow resizing service cannot slow down the page. The `except` in `_work` guards against the quietest failure of all: a thread that dies of an exception takes its share of the work with it, nothing restarts it, and the list fills up behind it for the rest of the week.

## A queue in a database table

```python
import json
import sqlite3
from contextlib import contextmanager

JOBS = """
create table if not exists jobs (
    id           integer primary key,
    kind         text    not null,
    payload      text    not null,                  -- JSON
    unique_key   text    unique,                    -- optional: at most one job per key
    lane         text,                              -- optional: jobs of one lane run one after another
    state        text    not null default 'ready'
                 check (state in ('ready', 'running', 'done', 'dead')),
    run_after    real    not null,                  -- not before this time, in seconds
    attempts     integer not null default 0,
    max_attempts integer not null default 5,
    token        integer not null default 0,        -- one more at every claim, and never less
    worker       text,
    lease_until  real,
    last_error   text
);
create index if not exists jobs_due on jobs (state, run_after, id);
"""

NEXT_DUE = """
select id from (
    select * from (select id, run_after from jobs
                   where state = 'ready' and run_after <= :now order by run_after, id limit 1)
    union all
    select * from (select id, run_after from jobs
                   where state = 'running' and lease_until <= :now order by run_after, id limit 1))
order by run_after, id limit 1
"""


@contextmanager
def write_transaction(db):
    """A transaction that takes the write lock at once, so workers queue for it instead of colliding."""
    db.execute("begin immediate")
    try:
        yield db
    except BaseException:
        if db.in_transaction:
            db.execute("rollback")
        raise
    else:
        db.execute("commit")


def enqueue(db, kind, payload, now, delay=0, unique_key=None, max_attempts=5, lane=None):
    """Add a job. Call it inside the transaction that makes the change the job is about.
    Returns the new job's id, or None if a job with this unique_key already exists."""
    cursor = db.execute(
        """insert into jobs (kind, payload, unique_key, lane, run_after, max_attempts)
           values (?, ?, ?, ?, ?, ?) on conflict (unique_key) do nothing""",
        (kind, json.dumps(payload), unique_key, lane, now + delay, max_attempts))
    return cursor.lastrowid if cursor.rowcount else None


def claim(db, worker, now, lease=30, choose=NEXT_DUE):
    """Take the next due job, or one whose last worker's lease ran out. None if there is nothing to do.
    `choose` is the query that picks the job, so the queue's policy lives in one place."""
    with write_transaction(db):
        db.execute(
            """update jobs set state = 'dead', last_error = 'lease ran out on the last attempt'
               where state = 'running' and lease_until <= ? and attempts >= max_attempts""", (now,))
        row = db.execute(
            f"""update jobs set state = 'running', attempts = attempts + 1, token = token + 1,
                                worker = :worker, lease_until = :until
                where id = ({choose})
                returning id, kind, payload, attempts, token""",
            {"worker": worker, "until": now + lease, "now": now}).fetchone()
    if row is None:
        return None
    job_id, kind, payload, attempt, token = row
    return {"id": job_id, "kind": kind, "payload": json.loads(payload), "attempt": attempt, "token": token}


def finish(db, job):
    """Mark a claimed job done. False if its lease ran out and another worker has claimed it since."""
    with write_transaction(db):
        return db.execute(
            """update jobs set state = 'done', lease_until = null
               where id = ? and state = 'running' and token = ?""",
            (job["id"], job["token"])).rowcount == 1


def extend(db, job, now, lease=30):
    """A heartbeat from a long job: push its lease forward. False if the lease has already been lost."""
    with write_transaction(db):
        return db.execute(
            "update jobs set lease_until = ? where id = ? and state = 'running' and token = ?",
            (now + lease, job["id"], job["token"])).rowcount == 1
```

Each job is a row. `state` moves through `ready`, `running`, `done` and `dead`; `run_after` is the earliest time it may run; `lease_until` is when a running job's worker is presumed dead. Time is passed in as `now`, in seconds, so tests can control it.

`write_transaction` begins with `begin immediate`, which takes the database's write lock at the start. Eight workers claiming at once then take turns rather than reading the same row and colliding. `enqueue` inserts a row and deliberately does not commit: it runs inside the caller's transaction, a point the section on losing jobs returns to. A `unique_key` lets a caller say "at most one such job ever"; `on conflict ... do nothing` turns a second attempt into a no-op, and the function returns `None`.

`claim` does two updates in one transaction. The first buries any job whose lease has run out on its last allowed attempt. The second is the heart of the queue: in one statement it picks the oldest job that is due, or that is running with an expired lease, marks it running, adds one to `attempts`, records the worker and sets the lease, and returns the row. Because finding and taking happen in one statement under the write lock, two workers can never take the same job at the same moment. In PostgreSQL the same claim is usually written with `for update skip locked`, so that workers skip rows another worker holds instead of waiting for them. Its manual warns that skipping locked rows gives an inconsistent view of a table and names queue-like tables as the case where that is acceptable.

Every claim also adds one to `token`. This is a *fencing token*, a number that proves which claim a worker holds. Suppose worker A claims job 41 and gets token 1, then stalls for longer than its lease. Worker B claims job 41, gets token 2 and finishes it. When A wakes and calls `finish`, the `token = ?` condition no longer matches, nothing changes, and `finish` returns `False`. Without the check, A could overwrite B's result or mark a job done that B later fails.

Why not use the attempt number for this? It also goes up by one at each claim. But two functions later in the chapter set `attempts` *back*, one when a person gives a buried job a fresh start and one when a job is returned unharmed. After that, two different claims could carry the same attempt number, and the stalled worker would be let in. A fencing token must never repeat, so it needs a column that nothing else touches.

`extend` is the heartbeat for long jobs: a worker that expects to take two minutes calls it every 20 seconds, and if it learns the lease is already lost, it should stop.

The worker's own loop, and what happens on failure, come later in the chapter. So does the meaning of `lane` and of passing a different `choose`.

### What the queue itself costs

`NEXT_DUE` looks clumsy. The natural way to write it is one condition with an `or`:

```text
select id from jobs
where (state = 'ready' and run_after <= :now) or (state = 'running' and lease_until <= :now)
order by run_after, id limit 1
```

This gives the same answer, and in a test with a hundred jobs it is just as quick. It hides a trap. To satisfy the `or`, the database collects *every* due job and sorts them to find the first. The two-part version asks two questions that the index can answer from its first entry: the oldest ready job, and the oldest job with an expired lease, of which there are never more than a few. Here is one claim with its finish, on a file kept by SQLite in write-ahead mode:

| Jobs due | Jobs already done | With `or` | Two questions | Two questions, no index |
| --- | --- | --- | --- | --- |
| 100 | none | 0.13 ms | 0.19 ms | 0.08 ms |
| 18,000 | none | 2.1 ms | 0.21 ms | 3.4 ms |
| 18,000 | 1,000,000 | 2.1 ms | 0.13 ms | 170 ms |

Look at the middle row. With 18,000 jobs waiting, which is what the nursery will see later in this chapter, the natural query is more than ten times slower than with 100. The queue slows down *because* it is behind, and so falls further behind. A cost that grows with the backlog is one to hunt for in any queue: the same mistake hides in a `count(*)` on every page of a dashboard and in a worker that loads all waiting jobs in order to choose one.

The last column shows the other trap. Finished jobs stay in the table, and without an index each claim wades through a million of them. With the index they cost space and little else, but they still have to go eventually. Delete them in small batches, so that no single transaction holds the write lock for long:

```python
def tidy(db, before, batch=1000):
    """Delete up to `batch` finished jobs that were last due before this time. Returns how many went."""
    with write_transaction(db):
        return db.execute(
            """delete from jobs where id in
               (select id from jobs where state = 'done' and run_after < ? order by run_after limit ?)""",
            (before, batch)).rowcount
```

A nightly run calls it until it returns less than a full batch. How long to keep them is decided by what else relies on the rows. A `unique_key` protects only while its row exists.

The other cost is asking when there is nothing to do. Eight workers that each sleep for a second between looks make eight small queries a second, which no database will notice. What does the sleep do to a new job? The eight wake at different moments, so on average the first of them comes by after $1/(8+1) \approx 0.11$ seconds. Polling has a poor reputation, and at this size it is undeserved.

It grows into a nuisance with hundreds of workers, or when jobs must start within milliseconds. Then let the database call. PostgreSQL can send a notification to connections that asked for it, and delivers it when the transaction commits, which is precisely when the new job becomes visible. A connection that is not listening at that moment hears nothing, though, so the notification only shortens the sleep: keep polling, every 20 seconds or so, for the ones that were missed. Queue services offer *long polling* for the same reason. The request waits at the server until a job turns up or, on Amazon's SQS, for at most 20 seconds.

## Expect every job twice

A worker finishes a job and crashes before saying so. The queue cannot tell that apart from a worker that never did the job, so it hands the job out again. Most queues promise *at least once*, and you should plan for twice.

| Promise | How it is achieved | What goes wrong | Use for |
| --- | --- | --- | --- |
| At most once | Acknowledge, then do the work | A crash in between loses the job | Samples for metrics; "someone is typing" |
| At least once | Do the work, then acknowledge | A crash in between repeats the job | Nearly everything |
| Effectively once | At least once, with a handler that ignores repeats | Effects outside your database can still repeat | Money, points, stock |

No queue can deliver *exactly once* on its own, because the acknowledgement and the work are two separate events and a crash can fall between them. What you can build is the third row: repeats that change nothing.

The answer is to make a repeat harmless. Give each job an identity and record it in the same transaction as the result.

```python
def add_points(db, job_id, member, points):
    """Safe to run again: a job that has been recorded changes nothing."""
    with db:  # one transaction
        added = db.execute(
            "INSERT OR IGNORE INTO finished_jobs (id) VALUES (?)", (job_id,)
        ).rowcount
        if added:
            db.execute(
                "UPDATE members SET points = points + ? WHERE name = ?", (points, member)
            )
    return bool(added)
```

`with db:` makes the block one transaction: it commits if the block finishes and rolls back if it raises. (That is true of a connection opened with `sqlite3`'s default settings. "Five handlers under review" shows what happens with others.) `INSERT OR IGNORE` adds the job's id to `finished_jobs`, whose primary key refuses duplicates; `rowcount` is 1 if the row was new and 0 if the id was already there. Only a new id adds points. The function returns whether this call changed anything.

If the record and the update were in separate transactions, a crash between them would lose the points or award them twice. Figure 3 walks through the places a worker can crash.

![A worker's steps for one job: claim, begin, record the job id, add the points, commit, mark done. A crash before the commit undoes everything and the retry adds the points once; a crash after the commit leaves the record, so the retry changes nothing](05-crash-points.svg)
<p align="center">Figure 3: Wherever the worker crashes, the points are added exactly once</p>

Crash at A, before the commit: the database throws away the half-finished transaction, the lease runs out, another worker runs the job, and the points are added once. Crash at B, after the commit but before `finish`: the job is handed out again, the insert finds the id, and nothing changes. The tests deliver randomly chosen jobs up to four times each, in shuffled order, and the total always equals one award per job.

Two details matter in practice. The record must live in the same database as the effect, or the transaction cannot cover both. And the records can be cleaned up, but only after the job can no longer be repeated: keep them for well over the longest time a job can wait, say seven days, and delete older ones nightly.

Some effects cannot join a database transaction. An email, once sent, is sent. If the job sends and then records, a crash between the two sends a second email; if it records and then sends, a crash loses the email. For a confirmation, a rare duplicate is better than none, so send first. Many email and payment providers accept an *idempotency key*, a unique value that makes them ignore a repeat; pass the job id as the key and the duplicate disappears at the provider. Chapter 7, When Things Fail, covers idempotency keys in more detail.

## Every place a worker can die

"It crashes in between" is easy to say about one gap. A handler with four steps has several gaps, a worker can die on the second delivery as well as the first, and the mind's eye skips cases. So let a program do it. The trick is a fuse: a little object that the handler calls before each step, and that kills the process at a chosen one.

```python
import copy
from collections import Counter


class Crash(BaseException):
    """The process dies here. Not an Exception, so no handler can catch it and carry on."""


class Fuse:
    """Lets `steps` things happen and dies at the next one."""

    def __init__(self, steps):
        self.steps, self.used = steps, 0

    def __call__(self):
        if self.used == self.steps:
            raise Crash
        self.used += 1


class World:
    """What survives a crash: our own database, the outside world, and the queue."""

    def __init__(self):
        self.recorded = False                  # our database: "this job has been done"
        self.effects = 0                       # how often the email was sent, or the points were added
        self.keys = set()                      # keys the email provider has seen
        self.acknowledged = False              # the queue has been told

    def send(self, key=None):
        if key is None or key not in self.keys:
            self.effects += 1
        if key is not None:
            self.keys.add(key)


def acknowledge_first(world, step):
    step(); world.acknowledged = True
    step(); world.send()


def no_record(world, step):
    step(); world.send()
    step(); world.acknowledged = True


def record_then_send(world, step):
    if not world.recorded:
        step(); world.recorded = True
        step(); world.send()
    step(); world.acknowledged = True


def send_then_record(world, step):
    if not world.recorded:
        step(); world.send()
        step(); world.recorded = True
    step(); world.acknowledged = True


def send_with_key(world, step):
    if not world.recorded:
        step(); world.send(key="job 41")
        step(); world.recorded = True
    step(); world.acknowledged = True


def one_transaction(world, step):              # the effect is a row in our own database
    if not world.recorded:
        step()                                 # begin, and write both: nothing is visible yet
        step(); world.recorded = True; world.effects += 1
    step(); world.acknowledged = True


def endings(design, crashes, world=None):
    """{times the effect happened: number of histories}, over every way of dying at most `crashes` times."""
    world = world or World()
    if world.acknowledged:                     # the queue will not deliver it again
        return Counter([world.effects])
    whole = copy.deepcopy(world)
    fuse = Fuse(10 ** 9)
    design(whole, fuse)                        # this delivery survives
    found = Counter([whole.effects])
    if crashes:
        for steps in range(fuse.used):         # this one dies after so many steps
            broken = copy.deepcopy(world)
            try:
                design(broken, Fuse(steps))
            except Crash:
                found += endings(design, crashes - 1, broken)
    return found
```

Six ways of writing the same handler, and `endings` plays each to every possible end: no crash, a crash after each step, and then a crash after each step of the *next* delivery too. A plain count of how often the effect happened is the verdict.

![A grid with six handler designs as rows and the crash point of the first delivery as columns. Acknowledge first and record then send each have a cell with 0 effects; no record and send then record each have a cell with 2; send with a key and one transaction show 1 everywhere](05-crash-grid.svg)
<p align="center">Figure 4: The worker dies once, at each possible place, and the job is delivered again. Only two designs show a 1 in every cell</p>

Figure 4 shows the histories with one crash. With up to two crashes the counts are:

| Design | Lost | Once | Twice | Three times |
| --- | --- | --- | --- | --- |
| Acknowledge, then send | 2 | 3 | | |
| Send, then acknowledge, no record | | 3 | 3 | 1 |
| Record, then send | 3 | 6 | | |
| Send, then record | | 6 | 4 | 1 |
| Send with a key, then record | | 11 | | |
| Effect and record in one transaction | | 11 | | |

Four things can be read off. "Record, then send" keeps a careful-looking ledger and still loses the email, exactly as acknowledging first does. Adding a record *after* the send barely helps: it shortens the gap between sending and acknowledging without closing it. There is no order of the two steps that has neither a 0 nor a 2, which is the reason nobody can sell you exactly-once delivery. And the two designs that do pass have something in common. In both, the effect and the memory of the effect are one act, performed by one party: your database in the last row, the provider in the row above it.

The habit is worth taking to real handlers, and it costs little. Give the handler a hook that does nothing in production, call it between steps, and let a test put a `Fuse` there. For code that talks only to a database you need not touch the handler at all: wrap the connection, so that each statement burns a step. Run against `add_points`, that kills it before the insert, before the update and before the commit, and each time the next delivery leaves the right total. When a colleague's handler comes for review, "show me the test that kills it at every step" ends more arguments than any diagram.

## Do not lose the job on the way in

There is a similar gap at the start. If you save an order and then add a job to the queue, a crash in between leaves an order with no receipt. Write the job into a table in the *same database transaction* as the order, and let a small process copy rows from that table to the queue. This is known as an outbox, and Chapter 3, Choosing Where Data Lives, shows its relay in full.

With the queue in the same database, the jobs table *is* the outbox, and no relay is needed:

```python
ORDERS = """
create table if not exists orders (
    id integer primary key, customer text not null, total integer not null check (total > 0),
    placed_at real not null, cancelled integer not null default 0);
"""


def place_order(db, customer, total, now):
    """Save an order and the work it causes in one transaction: both happen, or neither does."""
    with write_transaction(db):
        order_id = db.execute(
            "insert into orders (customer, total, placed_at) values (?, ?, ?)",
            (customer, total, now)).lastrowid
        enqueue(db, "send_confirmation", {"order": order_id}, now)
        enqueue(db, "make_care_card", {"order": order_id}, now)
        enqueue(db, "award_points", {"order": order_id, "member": customer, "points": total // 100}, now)
        enqueue(db, "add_to_picking_list", {"order": order_id}, now)
    return order_id
```

The order and its four jobs commit together. If the order breaks a rule, such as a total of zero that the table's check refuses, the jobs vanish with it, and if the process dies halfway, nothing is saved. Points are one per pound, from a total in pence. Note that the payload carries the order's id, not a copy of the order: the worker reads the order when it runs, so it sees the latest state, which matters for ordering, below.

When the queue later moves to a separate service, keep the same shape: write jobs to the table in the order's transaction, and let a relay copy them to the service.

## Jobs that never succeed

Some jobs fail every time, perhaps because of a malformed address. Limit the attempts, then move the job to a holding area where a person can look at it. Without a limit, one bad job can keep a worker busy forever.

Failures come in two kinds. A *transient* failure, such as a timeout or a provider saying "try again later", may succeed next time, so retry after a delay that grows with each attempt. A *permanent* failure, such as an address with no postcode, will fail identically every time, so bury it at once.

```python
import time


def fail(db, job, now, error, permanent=False, first_delay=30):
    """Record a failed attempt: try again later, waiting four times longer each time,
    or bury the job if the failure is permanent or no attempts are left."""
    delay = first_delay * 4 ** (job["attempt"] - 1)
    with write_transaction(db):
        return db.execute(
            """update jobs set
                   state = case when ? or attempts >= max_attempts then 'dead' else 'ready' end,
                   run_after = ?, lease_until = null, last_error = ?
               where id = ? and state = 'running' and token = ?""",
            (permanent, now + delay, str(error), job["id"], job["token"])).rowcount == 1


def postpone(db, job, now, delay=0):
    """Put a claimed job back without counting the attempt: the job itself has done nothing wrong."""
    with write_transaction(db):
        return db.execute(
            """update jobs set state = 'ready', attempts = attempts - 1, run_after = ?, lease_until = null
               where id = ? and state = 'running' and token = ?""",
            (now + delay, job["id"], job["token"])).rowcount == 1


class Permanent(Exception):
    """A failure that trying again cannot fix, such as a malformed address."""


class NotNow(Exception):
    """Nothing is wrong with the job, but something it needs is down. Carries the seconds to wait."""

    def __init__(self, seconds=60):
        super().__init__(f"not now, try again in {seconds} s")
        self.seconds = seconds


def work_once(db, worker, handlers, clock=time.time, lease=30):
    """Claim one job, run its handler and record the outcome. The job's id, or None if there was no work."""
    job = claim(db, worker, clock(), lease)
    if job is None:
        return None
    handler = handlers.get(job["kind"])
    try:
        if handler is None:
            raise Permanent(f"no handler for {job['kind']}")
        handler(job["id"], job["payload"])
    except NotNow as wait:
        postpone(db, job, clock(), wait.seconds)
    except Permanent as error:
        fail(db, job, clock(), error, permanent=True)
    except Exception as error:
        fail(db, job, clock(), error)
    else:
        finish(db, job)
    return job["id"]


def replay(db, job_id, now):
    """After a person has fixed the cause, give a buried job a fresh set of attempts."""
    with write_transaction(db):
        return db.execute(
            """update jobs set state = 'ready', attempts = 0, run_after = ?, last_error = null
               where id = ? and state = 'dead'""", (now, job_id)).rowcount == 1
```

`fail` sets the job back to `ready` with a later `run_after`, or to `dead`, in one conditional update that also checks the fencing token. The delays are 30 seconds, 2 minutes, 8 minutes and 32 minutes, so five attempts span about 42 minutes. Real systems also add randomness to each delay, as Chapter 7 explains, so that a thousand jobs that failed together do not all retry in the same second.

`work_once` is one turn of a worker's loop. It claims a job, looks up the handler for its kind, and runs it with the job's id, which an idempotent handler like `add_points` uses as its record. A `Permanent` error buries the job; `NotNow`, explained below, puts it back unharmed; any other error schedules a retry; success marks it done. A job of an unknown kind is buried rather than retried, since retrying cannot teach the worker a new kind. A real worker calls `work_once` in a loop and sleeps briefly whenever it returns `None`.

Notice where attempts are counted: in `claim`, not in `fail`. Some jobs do not fail politely. A care card for an order of 3,000 seedlings might use so much memory that the worker process is killed, and then `fail` never runs. Because the attempt was counted when the job was taken, a job that kills its worker every time still reaches its limit and is buried by the next `claim`, instead of killing workers for ever. Such a job is called a *poison message*.

Figure 5 puts the states together.

![Job states: ready to running when claimed; running to done on success; running back to ready on a transient failure or when the lease runs out; running to dead when attempts run out or the failure is permanent; dead back to ready when a person replays it](05-job-states.svg)
<p align="center">Figure 5: The life of a job</p>

A dead job is not the end. Alert when the count of dead jobs rises above zero, read `last_error`, fix the cause, perhaps by correcting the address, and call `replay`, which gives the job a fresh set of attempts. A dead-letter queue nobody reads is a slow way of losing data. In a queue service it can be a quick one: SQS throws messages away after four days unless told otherwise and never keeps them longer than 14, and in its standard queues a message moved to the dead-letter queue keeps its *original* age. If both queues keep messages for four days, one that spent three of them failing has a day left to be noticed.

### An outage longer than your patience

Forty-two minutes is a decision, and it should be compared with something. The nursery's email provider was once down for 70 minutes on a Saturday. What happens to 150 confirmations a minute?

```python
def retry_times(first_delay=30, factor=4, attempts=5):
    """Seconds after the first attempt at which each attempt of a failing job is made."""
    times = [0]
    for n in range(attempts - 1):
        times.append(times[-1] + first_delay * factor ** n)
    return times


def through_an_outage(outage, times, jobs_per_second):
    """(jobs buried, calls wasted) when everything fails for `outage` seconds and jobs keep arriving."""
    buried = calls = 0
    for n in range(int(outage * jobs_per_second)):
        left = outage - n / jobs_per_second              # how much of the outage this job still has to sit through
        failed = sum(t < left for t in times)
        calls += failed
        buried += failed == len(times)
    return buried, calls
```

`retry_times()` is `[0, 30, 150, 630, 2550]`. A job is buried if all five moments fall inside the outage, so every confirmation asked for in its first 27.5 minutes is lost to the holding area, and every later one gets through.

| Outage | Jobs in that time | Buried | Calls to a provider that is down |
| --- | --- | --- | --- |
| 20 minutes | 3,000 | 0 | 9,975 |
| 40 minutes | 6,000 | 0 | 21,975 |
| 70 minutes | 10,500 | 4,125 | 44,100 |
| 2 hours | 18,000 | 11,625 | 81,600 |

![Six horizontal rows, one for each of six orders placed 0, 10, 20, 30, 45 and 60 minutes into a 70-minute outage. Dots mark each order's five attempts. The first three rows have all five dots inside the shaded outage and end in the word buried; the later rows have a filled dot after the outage and the word sent](05-outage-retries.svg)
<p align="center">Figure 6: Five attempts against a 70-minute outage. The orders placed early use up their patience before the provider is back</p>

Two remedies suggest themselves. You could stretch the schedule: `retry_times(60, 4, 6)` reaches 5.7 hours. But that slows down the ordinary retry, when the provider hiccuped for a second and the customer is waiting, and it still sends some 38,000 calls into the void. The better remedy notices what the retry count is *for*. Attempts are limited because a job may be bad. In an outage no job is bad. All of them fail for one shared reason, and counting that against each job separately is a mistake about whose fault it is.

So separate the two. The circuit breaker of Chapter 7 already knows when a dependency is down. A handler that finds it open raises `NotNow(60)`, and `postpone` puts the job back with its attempts restored. One probe a minute goes to the provider and everything else stays put. In a 70-minute outage that is about 70 calls where there were 44,100, and nothing is buried. Better still, let the worker look at the breaker *before* claiming a job of a kind that cannot run, and work on care cards meanwhile.

One caution. A job that is never counted can be postponed for ever, and a breaker stuck open by a bug looks just like a long outage. The alarm on the age of the oldest job, which comes later in the chapter, is what ends that. And a job that waited out a long outage may no longer be worth doing, so put a time in its payload after which the handler quietly gives up. "Your table is ready" has a short life. An invoice has none.

## How long should a lease be?

The default lease in `claim` is 30 seconds, which happens also to be the default of SQS. Is it right for the nursery's slowest job? A customer who buys for a whole garden can ask for a *planting plan*, a drawing of beds and distances. It usually takes 10 seconds, sometimes 40, and once in a while more than a minute.

The two ways of being wrong are easy to name. Too long, and when a worker dies its job lies untouched until the lease runs out. Too short, and a second worker starts on a job whose first worker is still busy. The second sounds like mere waste. Work through it with the fencing token in place, for a plan that needs 50 seconds:

| Time | What happens |
| --- | --- |
| 0 s | A claims the plan, token 1 |
| 30 s | The lease runs out. B claims it, token 2 |
| 50 s | A finishes. `finish` refuses token 1 |
| 60 s | B's lease runs out. C claims it, token 3 |
| 80 s | B finishes and is refused |
| 150 s | The fifth lease runs out and the job is buried as dead. Its fifth worker will finish drawing, correctly, at 170 s |

A job that takes longer than its lease does not finish late. It *never* finishes, and on the way to not finishing it keeps one or two workers busy for nearly three minutes. The error message, "lease ran out on the last attempt", makes it look as if workers were crashing.

How often this happens depends on the spread of the running times, so simulate it. Plans take 10 seconds at the median with a long tail, a worker dies once in 20,000 seconds of work, and there are five attempts.

```python
import math
import random


def lease_trial(lease, seconds, dies, heartbeat=False, attempts=5):
    """One job that takes `seconds`. dies() gives the moment, from the start, at which this worker will die.
    Returns (when the job was finished, or None if it was buried; seconds of work done in all)."""
    start = work = 0.0
    for _ in range(attempts):
        death = dies()
        if death < seconds:
            work += death
            start += (death if heartbeat else 0) + lease       # silence, until the lease runs out
        elif heartbeat or seconds <= lease:
            return start + seconds, work + seconds
        else:
            work += seconds                                    # it does finish, but nobody listens any more
            start += lease
    return None, work


def lease_study(lease, heartbeat=False, jobs=200_000, median=10.0, spread=0.6, death_every=20_000.0, seed=1):
    """(jobs buried per 100,000; work done per second of useful work; average seconds lost when a worker died)."""
    rng = random.Random(seed)
    buried = work = useful = died = lost = 0
    for _ in range(jobs):
        seconds = median * math.exp(rng.gauss(0, spread))
        deaths = []

        def dies():
            deaths.append(rng.expovariate(1 / death_every))
            return deaths[-1]

        finished, spent = lease_trial(lease, seconds, dies, heartbeat)
        work += spent
        useful += seconds
        buried += finished is None
        if finished is not None and deaths[0] < seconds:
            died += 1
            lost += finished - seconds
    return buried / jobs * 100_000, work / useful, lost / max(1, died)
```

| Lease | Buried, though nothing was wrong, per 100,000 | Work done, against work needed | Delay when a worker dies |
| --- | --- | --- | --- |
| 10 s | 50,100 | 3.9 times | 10 s |
| 30 s | 3,355 | 1.44 times | 30 s |
| 60 s | 127 | 1.03 times | 60 s |
| 120 s | 3 | 1.00 | 120 s |
| 300 s | 0 | 1.00 | 300 s |
| 15 s, renewed while working | 0 | 1.00 | 23 s |

At 30 seconds, one plan in thirty can never be delivered, and the workers do 44% more work than there is. Both figures improve quickly with a longer lease, and the price is paid by the unlucky job whose worker dies. Figure 7 shows the two pulling against each other.

![Two curves against the length of the lease from 10 to 120 seconds. Jobs that can never finish fall steeply from half to almost none by 90 seconds, while the delay after a crash climbs in a straight line. A separate mark at 15 seconds shows that a renewed lease has neither problem](05-lease-choice.svg)
<p align="center">Figure 7: A fixed lease trades one harm for the other. A short lease that is renewed escapes the trade</p>

The last row leaves the trade altogether. If the worker calls `extend` every few seconds, the lease says nothing about how long a job takes. It only says how long the queue should wait before believing that silence means death, and 15 seconds is plenty for that. Its delay of 23 seconds is made of 15 seconds of silence and about 8 of work that died with the worker and has to be done again. In the rows above, that lost work is already inside the lease, which was counted from the moment of claiming. Renew at a third of the lease, so that one lost heartbeat does no harm.

This is what the products do, each with its own numbers. Google's Pub/Sub gives 10 seconds by default, and its client libraries keep extending a message's deadline in the background for up to an hour. SQS lets a message be hidden for 12 hours at most, counted from the first receipt, however often the timeout is extended. RabbitMQ holds a message for a consumer until the connection drops, but for no more than 30 minutes by default (since version 4.3 that limit applies to quorum queues only). In a Kafka consumer group a reader that does not come back for more within five minutes is taken for dead. Look up the number for yours before a job takes 31 minutes for the first time.

A heartbeat has a weakness of its own. It is usually sent by a background thread, and it proves that the *process* is alive. If the handler is stuck, waiting without a time limit for a server that will never answer, the thread goes on saying "still here" until somebody restarts the machine. So either send the heartbeat from the work itself, once per batch or per page, or cap the number of renewals at some multiple of the slowest honest run.

### The worker that comes back

The token stops a slow worker from *reporting* an old result. It does nothing about what the worker writes elsewhere before reporting. Suppose the finished card goes to a file store, and the order keeps the file's address.

![Two lanes. Worker A claims the job with token 1, then pauses for 50 seconds. Worker B claims it with token 2, saves the card's address and finishes. Worker A wakes and tries to save its own address with token 1, and the table refuses it because token 2 has been seen](05-zombie.svg)
<p align="center">Figure 8: Worker A was not dead, only asleep. The table that holds the result has to recognise it, since the queue is not asked</p>

Worker A may have paused for the dullest of reasons: its machine was short of memory, or was being moved to another host. It checked its lease just before the pause and everything was in order. No check on A's side can help, because the pause can always fall between the check and the write. The party that receives the write must be the one to refuse it, so give it the token.

```python
CARDS = """
create table if not exists cards (order_id integer primary key, address text not null,
                                  job integer not null, token integer not null);
"""


def keep_card(db, order_id, address, job):
    """Record where an order's card is stored, unless a later claim has already recorded one."""
    with write_transaction(db):
        return db.execute(
            """insert into cards values (?, ?, ?, ?)
               on conflict (order_id) do update set address = excluded.address, job = excluded.job, token = excluded.token
               where (excluded.job, excluded.token) >= (cards.job, cards.token)""",
            (order_id, address, job["id"], job["token"])).rowcount == 1
```

The pair matters. Tokens count the claims of *one* job, so the second claim of this morning's job and the first claim of tonight's re-made card cannot be compared by token alone. Job numbers grow with time, and comparing the job first and the token second puts them in the right order.

Is all this needed for a care card? Hardly: both workers drew the same card. It is needed when the late write differs from the one it replaces, such as a price list, a stock count, or the address of a file that has since been deleted. Ask of each handler what the worst moment would be for it to wake up and carry on. For most the answer is "no harm", and that is worth knowing too.

## Keeping things in order

Most queues do not promise order across workers. Two jobs added a second apart can run in either order, or at the same time. That matters when jobs are about the same thing. A customer places an order and cancels it 20 seconds later, while the queue is busy. The cancellation email goes first; then the confirmation job runs and sends "Thank you for your order" about an order that no longer exists.

There are three common fixes. The simplest is to **check the current state when the job runs**: the confirmation handler reads the order and does nothing if it is cancelled. That is why payloads carry ids rather than copies. The second is to **send everything about one key through one ordered lane**, so that jobs about the same order run one after another. The third is to **carry version numbers** and ignore anything older than what has been applied, as the search copy in Chapter 3 does.

The first covers most cases. Try it before the others, because it needs no promise from the queue at all. The second is for work where every step counts and no step can be skipped.

### One lane for each customer

The nursery sells vouchers, and a voucher's history is a list of steps: issued, topped up, spent, refunded. A small service in a partner's shop must be told of each, in order, and refuses a "spent" for a voucher it has not heard of. The step before must therefore be *finished* before the next one starts.

A log does this by cutting the stream into partitions, choosing the partition from the key, and giving each partition to one reader. All steps of one voucher land in one partition and are read in order. The table can do something finer. Fill in the `lane` column with the voucher's number, and change the question that `claim` asks:

```python
UNBLOCKED = """not exists (select 1 from jobs as earlier where earlier.lane = jobs.lane and earlier.id < jobs.id
                             and earlier.state in ('ready', 'running'))"""

NEXT_IN_LANE = f"""
select id from (
    select * from (select id, run_after from jobs
                   where state = 'ready' and run_after <= :now and {UNBLOCKED} order by run_after, id limit 1)
    union all
    select * from (select id, run_after from jobs
                   where state = 'running' and lease_until <= :now order by run_after, id limit 1))
order by run_after, id limit 1
"""

LANES = "create index if not exists jobs_lane on jobs (lane, id) where state in ('ready', 'running');"
```

`claim(db, "w1", now, choose=NEXT_IN_LANE)` now skips any job that has an unfinished one ahead of it in the same lane. An earlier job that is waiting for its retry counts as unfinished, so the lane waits with it. Jobs without a lane block nobody, because in SQL nothing equals a missing value. One policy is one query, and the rest of the queue has not changed.

The difference between a partition and a lane shows on the day one message fails. Say 600 voucher steps arrive each minute, spread over 12 partitions, 50 a minute in each. One step fails on all five attempts, which takes 42.5 minutes.

![Left, a log partition: one failing message at the front and a row of other vouchers' messages waiting behind it. Right, lanes per voucher: only the failing voucher's own second step waits, while the other lanes empty](05-lanes.svg)
<p align="center">Figure 9: What waits behind one failing step. In a partition it is everyone who shares it, in a lane only the same voucher</p>

| | Partitions by voucher | A lane for each voucher |
| --- | --- | --- |
| Messages held up behind the failing one | $42.5 \times 50 = 2{,}125$, of a twelfth of all vouchers | The later steps of one voucher, usually none |
| Most that can run at once | 12 | As many as there are workers |
| Cost of choosing the next job | Next to nothing: read on from the position | A look at the lane for each candidate |

That last cell is real. With 18,000 jobs due, a claim takes 0.05 ms when lanes are mostly free. With 5,000 of them stuck in one lane at the front of the line, every claim walks past all 5,000 and takes 3.7 ms. So keep ordered work in a queue of its own, where it cannot slow down work that needs no order.

One decision is left, and it belongs to whoever owns the data: when a step is buried, should the lane carry on? The query above lets it. For emails that is right, because the cancellation should go out even if the confirmation never could. For vouchers it is wrong: "spent" would arrive without "topped up", be refused, and be buried in turn. There the lane must stop until a person has looked, which takes one more word, `'dead'`, in the query's list of states and in the index's. It also takes an alarm, since a stopped lane is silent.

## When you cannot serve everybody in time

A queue absorbs a burst by making people wait. That is the bargain, and it assumes that the work is still wanted after the wait. For some work it is not.

The nursery's customers sign in with a six-digit code sent by email. The code is good for 10 minutes. The nursery's share of the email provider lets it send 3 codes a second, which is plenty until the spring sale, when 5 customers a second ask for one, for 20 minutes. After that it is one a second. Which waiting request should be served next?

```python
from collections import deque


def serve(arrivals, per_second, newest_first=False, useful_for=None, room=None):
    """Second by second, how long each request waited: a list of waits in seconds, with None for a request
    that was refused at the door (when `room` are already waiting) or dropped after `useful_for` seconds."""
    line, waits, free = deque(), [], 0.0
    for now in range(len(arrivals) * 10):
        for _ in range(arrivals[now] if now < len(arrivals) else 0):
            waits.append(None)
            if room is None or len(line) < room:
                line.append((now, len(waits) - 1))
        free = min(free, 1.0) + per_second                    # an idle worker cannot save up its time
        while line and free >= 1:
            asked, who = line.pop() if newest_first else line.popleft()
            if useful_for is not None and now - asked > useful_for:
                continue                                      # too old to be any use: skip it, at no cost
            waits[who] = now - asked
            free -= 1
        if now >= len(arrivals) and not line:
            break
    return waits


def shares(waits, soon=60, late=600):
    """Shares of the requests answered within `soon` seconds, within `late`, later than that, and never."""
    n = len(waits) or 1
    quick = sum(w is not None and w <= soon for w in waits) / n
    slow = sum(w is not None and soon < w <= late for w in waits) / n
    useless = sum(w is not None and w > late for w in waits) / n
    never = sum(w is None for w in waits) / n
    return quick, slow, useless, never
```

Four policies, and what happened to the 6,000 people who asked during the rush:

| Policy | Code within a minute | Within 10 minutes | Too late to use | Not sent |
| --- | --- | --- | --- | --- |
| Oldest first | 7.6% | 67.5% | 24.9% | 0% |
| Oldest first, dropping expired codes | 7.6% | 82.4% | 0% | 10.0% |
| Newest first | 61.0% | 9.0% | 30.0% | 0% |
| At most 180 waiting, the rest told to come back | 62.9% | 0% | 0% | 37.1%, told at once |

![Four horizontal bars of 100 percent. Oldest first is nearly all slow or too late; dropping expired codes makes nearly all slow; newest first and a bounded queue serve about 62 percent within a minute, the bounded one refusing the rest at once](05-serve-order.svg)
<p align="center">Figure 10: The same 6,000 requests and the same sender. Only the choice of whom to serve next differs</p>

No policy can send more than 3 codes a second, so about 40% of the rush cannot be served while it lasts, whatever you do. The policies only decide who bears that, and how.

"Oldest first" is fair, and it is the worst. It shares the shortage out so evenly that nearly everybody gets a bad result: the line grows by two a second, and by the end of the rush each new request waits over 13 minutes for a code that has already expired. Dropping expired requests looks like an obvious repair, and it stops the wasted sending. But look at what remains. The line now settles just short of ten minutes, so people receive codes that have seconds left to live. A queue with a time limit under overload gives everyone a wait just inside the limit.

"Newest first" sounds outrageous and does far better. Those who have just asked are still looking at the screen. Those at the back have mostly given up, or have pressed the button again and are now at the front. It is unfair in the strict sense, and a kindness in the practical one, provided that nobody is waiting out of sight for something they need: never use it for refunds.

The best of the four is the plainest. Work out how long an answer is useful, divide by the time each takes, and let no more than that many wait: $60 \times 3 = 180$. The 181st hears "we are very busy, please try in a few minutes" straight away. That is an honest answer, delivered while the person can still do something about it. This is *backpressure*, a refusal at the front instead of a disappointment at the back, and Chapter 8, Fair Use Limits, goes further into whom to refuse.

### Deadlines, and which jobs to give up

Codes are all alike. Often the waiting jobs differ in length and in when they are needed, and there is a small body of theory about whom to serve first that deserves to be better known among people who run queues.

An observatory processes the night's pictures for six astronomers, each of whom needs them at a different time in the morning. One machine does the work, starting at six.

| Job | Minutes of work | Needed after |
| --- | --- | --- |
| Ada | 50 | 60 min |
| Ben | 30 | 90 min |
| Cho | 40 | 100 min |
| Dov | 20 | 130 min |
| Eve | 35 | 150 min |
| Fay | 25 | 170 min |

The natural rule is *earliest deadline first*. It has a strong property: if any order at all meets every deadline, this one does. The argument is an exchange. Take two neighbours in the line where the one with the later deadline goes first, and swap them. The one that moves forward is better off, and the other now ends when the pair used to end, which was early enough for the more urgent of the two.

This morning there are 200 minutes of work and the last deadline is at 170. Something must be late. Earliest deadline first finishes Ada at 50 and Ben at 80, and then Cho at 120, Dov at 140, Eve at 175 and Fay at 200. Four of six are late. When the rule fails, it fails like dominoes, because it spends its first hours on jobs whose lateness is then handed down the line.

If the aim is that as few people as possible are let down, there is a method that finds the best choice with almost no work. J. Michael Moore published it in 1968, and T. J. Hodgson suggested the simple form used here. Go through the jobs by deadline. Whenever the one just added would be late, take out the *longest* job so far.

```python
import heapq


def fewest_late(jobs):
    """(names finished in time, in order; names given up). jobs: (name, minutes of work, needed after so many minutes).
    Names must differ."""
    kept, now = [], 0                                      # a heap with the longest job on top
    for name, minutes, due in sorted(jobs, key=lambda job: job[2]):
        heapq.heappush(kept, (-minutes, name, due))
        now += minutes
        if now > due:
            now += heapq.heappop(kept)[0]                  # adds a negative number
    names = [name for _, name, due in sorted(kept, key=lambda job: job[2])]
    return names, [job[0] for job in jobs if job[0] not in names]
```

It keeps Ada and Ben, finds that Cho would end at 120, and drops the longest so far, which is Ada. From then on everything fits: Ben at 30, Cho at 70, Dov at 90, Eve at 125, Fay at 150. One astronomer is let down instead of four. She can be told at six in the morning, when it still helps her, and her pictures are made last.

The rule treats all six as equal. If Ada's telescope time cost ten times as much, dropping her would be wrong, and choosing by worth as well as by length is a harder problem, of the kind that Chapter 13 of Problem Patterns solves. But the two lessons carry over to any overloaded queue. Giving up *one large* job early can save several small ones. And the choice must be made before the work, not discovered after it.

### Ask what a late answer is worth

Ask, for each kind of job, when it stops being worth doing. Codes, "your taxi is outside" and price alerts have a short life. Confirmations have a day. Refunds, invoices and points never expire, and for those oldest first is right, together with more workers. And do not mix the two kinds in one queue, since no single order suits both.

## A log, opened up

The nursery grows, and four systems want to know about orders: the greenhouse, the analytics team, the email system and a new forecast of how many seedlings to sow. Four job queues would mean writing four jobs for every order and touching the shop's code for a fifth. A log turns it round. The shop writes one fact, "order 812 was placed", and each reader takes it from there.

A log is simpler inside than a job queue, because it does less. Here is one in memory, with everything that matters.

```python
import zlib


class FellBehind(Exception):
    """The records a reader wants next have already been thrown away."""


class EventLog:
    """An append-only log in partitions. Groups of readers each keep their own position in every partition."""

    def __init__(self, partitions=4):
        self.records = [[] for _ in range(partitions)]     # each a list of (time, key, value)
        self.first = [0] * partitions                      # number of the oldest record still kept
        self.positions = {}                                # (group, partition) -> number of the next record

    def append(self, now, key, value):
        partition = zlib.crc32(key.encode()) % len(self.records)
        self.records[partition].append((now, key, value))
        return partition, self.first[partition] + len(self.records[partition]) - 1

    def read(self, group, partition, most=100):
        """The next records for this group as (number, time, key, value). Reading does not move the position."""
        start = self.positions.get((group, partition), 0)
        if start < self.first[partition]:
            raise FellBehind(f"{group} wants {start}, the oldest kept is {self.first[partition]}")
        at = start - self.first[partition]
        return [(start + n, *record) for n, record in enumerate(self.records[partition][at:at + most])]

    def commit(self, group, partition, number):
        """This group has dealt with everything before `number`. A smaller number than before is a rewind."""
        self.positions[group, partition] = number

    def lag(self, group):
        """Records this group has still to read."""
        return sum(first + len(records) - self.positions.get((group, p), 0)
                   for p, (first, records) in enumerate(zip(self.first, self.records)))

    def forget(self, before):
        """Throw away records older than `before`, whether anybody has read them or not."""
        for p, records in enumerate(self.records):
            gone = next((n for n, record in enumerate(records) if record[0] >= before), len(records))
            del records[:gone]
            self.first[p] += gone
```

There are no leases, no attempts and no states. A record is never "done"; a *reader* is somewhere. All the bookkeeping for a million records and one group is one number for each partition, which is why logs are fast and why they cannot retry a single message. Everything else about them follows from this class.

**The position is the acknowledgement.** Read, do the work, then `commit`. A crash in between means that the whole batch is read again, so a reader of a log expects repeats just as a worker does. Commit first and a crash loses the batch. Kafka's consumer commits by itself in the background unless told otherwise, so find out what your client library considers "done with" before you rely on it.

**A group can use no more readers than there are partitions**, because two readers in one partition would share one position. If each message takes 20 ms, one reader does 50 a second, and 600 a second needs at least 12 partitions. Choose more than you need today. Adding some later moves keys to new places, as `% len(self.records)` shows, and for a while one key's old messages sit in one partition and its new ones in another, read by different readers in no particular order.

**Keys are uneven.** A partition is as busy as its busiest keys. If one garden-centre chain places a third of all orders and the key is the customer, one reader gets a third of the work and the other eleven share the rest. Use the order number as the key when order between a customer's orders does not matter, which is usual.

**A slow reader loses data, silently.** `forget` looks at the clock and not at the readers. Kafka keeps a week by default. A reader that was switched off for eight days finds that its next record is gone, and what happens then deserves a test of its own. The class above raises `FellBehind`. Kafka's consumer, by its default setting for this case, starts again from the *newest* record: it skips everything it missed, reports a lag of zero and looks perfectly well. Set it to fail instead, and alarm on lag measured in hours, compared with the hours kept.

The line between the two families is getting thinner. Since version 4.2, released in February 2026, Kafka offers *share groups* as ready for production. In these, several consumers may take messages from the same partition, each message is held under a lock for 30 seconds by default, and deliveries are counted, much as in our `jobs` table. You pay with the order inside the partition. The ideas in this chapter will outlast the product boundaries: whatever the tool is called, ask who remembers what has been done, one message at a time or one position for all.

## How many workers?

Little's law from Chapter 2, Rough Numbers, says the number of jobs being worked on equals the arrival rate times the time per job. The nursery's four jobs take 1.2 seconds of work per order, 0.3 seconds per job on average. On a normal Saturday, 150 orders a minute create 600 jobs a minute, 10 a second, so $10 \times 0.3 = 3$ workers are busy on average. Eight workers handle $8 \times 60 / 0.3 = 1{,}600$ jobs a minute.

At 09:00 one spring Saturday, the nursery emails a discount to its mailing list. For 15 minutes orders arrive at 700 a minute, 2,800 jobs a minute, then fall back to 150 orders a minute. How far behind do the workers fall?

```python
def backlog_by_minute(arrivals, capacity):
    """Jobs still waiting at the end of each minute, given jobs arriving each minute
    and how many the workers can finish in a minute."""
    backlog, history = 0, []
    for arriving in arrivals:
        backlog = max(0, backlog + arriving - capacity)
        history.append(backlog)
    return history
```

Each minute adds the new arrivals and removes what the workers can finish, never going below zero. `backlog_by_minute([2800] * 15 + [600] * 30, 1600)` grows by 1,200 a minute to 18,000 at 09:15, then shrinks by 1,000 a minute and is empty at 09:33. A job that arrives at 09:15 has 18,000 jobs ahead of it, which take $18{,}000 / 1{,}600 = 11.25$ minutes. Figure 11 shows the shape.

![Backlog over time: rising in a straight line from 0 at 09:00 to 18,000 at 09:15, then falling to 0 at 09:33](05-backlog.svg)
<p align="center">Figure 11: The 09:00 rush with eight workers. The queue absorbs it, at the cost of an 11-minute delay</p>

Is an 11-minute delay acceptable? For care cards and points, yes. For confirmation emails, probably not: customers who hear nothing for 11 minutes place the order again. Give confirmation emails their own queue with four workers of their own. During the rush they need $700 \times 0.3 = 210$ worker-seconds a minute, about 3.5 busy workers, so every email goes within seconds, and the other jobs, still on the original eight workers, catch up by about 09:22. Separate queues for urgent and bulk work are one of the most useful habits in this chapter: a newsletter to 80,000 subscribers in the same queue as password resets means a password reset can wait two hours.

More workers help only if workers are the bottleneck. Had the email provider accepted only 10 messages a second, 600 a minute, the 700 confirmation emails a minute during the rush would build a backlog however many workers ran, and extra workers would only collect more "slow down" replies. The real capacity is the smallest of three things: the workers, the database the workers use, and the services they call.

### How much to take at once

A worker spends part of its time asking for work and reporting it done. For the nursery that part is invisible: 5 ms of round trip beside 300 ms of work. For small jobs it decides everything. Say a job takes 2 ms, and claiming and finishing cost one trip of 5 ms to a queue in another building. Taking jobs singly, a worker does $1/0.007 \approx 143$ a second and is idle most of the time. Taking 20 with each trip, it does $20/0.045 \approx 444$. Taking 100, it does 488, and the limit is 500.

The first step from 1 to 20 triples the speed, and everything after it buys a tenth. That matters because large helpings have a price. A worker that holds 100 jobs of which the first is slow keeps 99 waiting while its neighbours have nothing to do, and if it dies, all 100 come back together. Many client libraries fetch ahead by a generous default without mentioning it, which explains a common mystery: seven idle workers, one busy one, and a queue that claims to be empty. The jobs are not in the queue. They are in the busy worker's pocket.

So take one at a time when jobs last longer than a tenth of a second, and otherwise enough to fill about ten round trips. The other dial is how many jobs one *process* does side by side. Work that mostly waits, like the emails, can share a process: fifty at once cost little more than one. Work that computes, like the care cards, needs a core for each.

### Workers that follow the queue

Fourteen workers would keep up with the rush exactly, and 18 would do it with a little room, but for the rest of the day four are enough. Hosting services can start and stop machines by a rule, so let the number follow the work. By which rule?

Processor load, the usual signal for web servers, is the wrong one: a worker waiting for an email provider uses almost none while the queue grows. The queue itself is the signal. That settles what to look at, and leaves the harder question of what to do about it, because a new worker takes time to start. Suppose it is four minutes from asking to working.

```python
def run_fleet(arrivals, decide, per_worker=200, start=4, startup=4, least=2, most=60):
    """Minute by minute, (jobs waiting, workers running). decide(waiting, arriving, running, coming) says how many
    workers it wants; new ones begin `startup` minutes after they are asked for, and leavers go at once."""
    waiting, running, coming, history = 0, start, deque(), []
    for minute, arriving in enumerate(arrivals):
        while coming and coming[0][0] <= minute:
            running += coming.popleft()[1]
        waiting = max(0, waiting + arriving - running * per_worker)
        history.append((waiting, running))
        on_order = sum(n for _, n in coming)
        wanted = min(most, max(least, decide(waiting, arriving, running, on_order)))
        if wanted > running + on_order:
            coming.append((minute + startup, wanted - running - on_order))
        elif wanted < running:
            running = wanted
    return history


def longest_wait(arrivals, history):
    """Whole minutes that the unluckiest job waited, when jobs are taken in order."""
    finished, arrived = [], 0
    for arriving, (waiting, _) in zip(arrivals, history):
        arrived += arriving
        finished.append(arrived - waiting)                 # jobs finished by the end of this minute
    worst = minute = arrived = 0
    for asked, arriving in enumerate(arrivals):
        arrived += arriving
        while minute < len(finished) and finished[minute] < arrived:
            minute += 1
        worst = max(worst, minute - asked)
    return worst


def nudge(waiting, arriving, running, coming):
    """Four more while over a minute's work is waiting; two fewer when nothing is."""
    if waiting > running * 200:
        return running + coming + 4
    return running - 2 if waiting == 0 else running


def plan(waiting, arriving, running, coming):
    """Enough for what arrives now, at 80% busy, and for clearing the backlog in ten minutes."""
    return math.ceil(arriving / 160 + waiting / 2000)
```

`nudge` is the rule most people write first, and it reads sensibly: behind, so add some; idle, so remove some. `plan` works out a number from the two rates and the backlog. Run both over ten quiet minutes, the 15-minute rush and 50 quiet minutes:

| Rule | Longest wait | Most workers | Worker-minutes paid for |
| --- | --- | --- | --- |
| Always 8 | 12 min | 8 | 600 |
| Always 18 | 0 | 18 | 1,350 |
| `nudge` | 2 min | 30 | 704 |
| `plan` | 3 min | 21 | 479 |

![Two staircases of workers running over 75 minutes. The nudge rule swings between 2 and 14 before the rush, climbs to 30 just as the rush ends, and goes on swinging. The plan rule stays at 4, steps to about 20 during the rush, and returns to 4](05-fleet.svg)
<p align="center">Figure 12: Two rules for the same rush. The shaded band is the rush itself; the dashed line is the number actually needed</p>

Figure 12 shows what the table hides. `nudge` never settles. In the quiet stretches it removes workers until too few are left, notices, orders four, and four more each minute until the first of them arrives, by which time it has far too many. Its best moment is an accident: a swing happened to have 14 workers running when the rush began. Its peak of 30 comes in the first minute after the rush, when three would do. Anyone who has tried to set the temperature of a shower with a long pipe knows this behaviour. With eight minutes of starting time it reaches 40 workers.

`plan` differs in one respect that matters. It says how many workers *in total*, and `run_fleet` subtracts those already on their way, so asking twice for the same reason has no effect. Its longest wait is three minutes, about the time a worker takes to start. No rule that reacts can beat that delay by much, which leaves two ways to improve: make workers start faster, or do not wait to react. The nursery knows when it sends its discount. A line in the calendar, "18 workers from 08:55 to 09:20", costs 650 worker-minutes and has no wait at all. The cheapest forecast is asking marketing.

Two limits belong in every such rule. A *ceiling*, set by the slowest dependency: 60 workers would send emails no faster than 10 a second. And a *floor* that is not zero for urgent queues, because the first job after a quiet night would otherwise wait for a machine to start. If the queue is allowed to scale to nothing, say so in the promise you make about it.

## Watch the age, not only the length

A queue of 10,000 jobs is fine if it clears in a minute. The number that matters to users is how long the oldest job has been waiting. Raise an alarm on that.

```python
def queue_health(db, now):
    """The numbers worth an alarm: jobs due, how long the oldest has waited, jobs running, and jobs buried."""
    due, oldest = db.execute(
        "select count(*), min(run_after) from jobs where state = 'ready' and run_after <= ?",
        (now,)).fetchone()
    counts = dict(db.execute("select state, count(*) from jobs group by state").fetchall())
    return {"due": due, "oldest_wait": 0 if oldest is None else now - oldest,
            "running": counts.get("running", 0), "dead": counts.get("dead", 0)}
```

`oldest_wait` measures from `run_after`, the moment the job became due, so a job deliberately delayed for a retry does not look late. Call it once or twice a minute from one place and store the answer. It counts rows, so a dashboard that runs it for every viewer would itself become the kind of cost that grows with the backlog. Watch these numbers together with the rate at which jobs finish and fail:

| Signal | Alarm when | Usually means |
| --- | --- | --- |
| Oldest wait | Above what users tolerate, such as 2 minutes for emails | Workers or a dependency cannot keep up |
| Jobs dead | Above zero | A bug, bad data or a long outage; someone must look |
| Failure rate | A sudden rise | A dependency is failing; retries will follow |
| Finished per minute | Falls while jobs are due | Workers are stuck or crashing |
| Leases lost | Above a handful | The lease is shorter than the slowest job |

When work arrives faster than it can be done, no queue is long enough. You need more workers, less work or a way to refuse some of it. Less work can mean batching, such as one email for all of a customer's plants, or dropping work whose value has expired, such as a "price changed" notice for a price that has since changed again.

## Work for later, and work that takes long

The `run_after` column already gives delayed jobs: "email the customer in ten minutes if the basket is still full" is a job with a ten-minute delay. For delays of weeks there is usually something better, and one of the case studies is about it. Queue services set their own bounds here; SQS will delay a message by 15 minutes at the most.

Recurring work needs care. Suppose the van drivers' delivery list must be built at 18:00 every day, and you run the scheduler on two machines so it survives one failing. Both will add the job. Give it a unique key such as `van-list:2026-04-18`, and the second insert changes nothing.

The key does more than stop doubles. It names the *occasion*, so a scheduler that was down from 17:50 to 18:40 can look back, find that the 18th has no list, and add it. A scheduler that only asks "is it 18:00 now?" skips the day in silence.

```python
from datetime import date, datetime, timedelta, timezone
from zoneinfo import ZoneInfo


def daily_runs(first, last, hour, minute, zone="Europe/London"):
    """[(key, moment in UTC)] for every local date from first to last, at the time a wall clock there shows."""
    runs = []
    for n in range((last - first).days + 1):
        day = first + timedelta(days=n)
        local = datetime(day.year, day.month, day.day, hour, minute, tzinfo=ZoneInfo(zone))
        runs.append((day.isoformat(), local.astimezone(timezone.utc)))
    return runs
```

Each time it wakes, the scheduler lists the runs since the last one it recorded, and enqueues those whose moment has passed. For the van list it should add only the latest, since yesterday's list is of no use. For a daily bank statement it should add them all.

Look at the last days of March 2026. The list for the 28th is built at 18:00 UTC, those for the 29th and 30th at 17:00, because clocks in Britain went forward in between and the drivers go by the clock on the wall. "Every 24 hours" would have drifted by an hour, twice a year. Beware of times in the small hours. 01:30 did not exist in London on that Sunday, and in October it comes round twice. Going by *date* gives exactly one run for each day in both cases, though in March it happens when the clock says 02:30. Schedule nightly work away from the hours between one and three, and the question does not arise.

### How often to save

Long jobs need two things. A heartbeat, `extend`, keeps the lease alive while the job is making progress. And a *checkpoint* lets a retried job continue rather than restart: a monthly report over 400,000 orders works in batches of 5,000, recording the last order id done after each batch, so a crash at batch 60 restarts at batch 61.

How big should a batch be? Saving costs a little each time, and not saving costs a lot now and then. Neither extreme can be right, and the best point between them has a formula, published by John Young in 1974 for programs on machines that failed every few hours. If a save takes $c$ seconds and failures come every $M$ seconds on average, save after about

$$T = \sqrt{2\,c\,M}$$

seconds of work. The reasoning is short. In a stretch of length $T$ you pay $c$ for the save, a fraction $c/T$. A failure lands somewhere in a stretch, on average half-way, so it costs $T/2$, and that happens $1/M$ times a second, a fraction $T/2M$. The sum $c/T + T/2M$ is least where the two parts are equal.

```python
def best_interval(cost, between_failures):
    """Seconds of work between saves that wastes least, by Young's rule. `cost` is the time one save takes."""
    return math.sqrt(2 * cost * between_failures)


def expected_time(work, every, cost, between_failures, restart=0.0):
    """Average time to finish `work` seconds of work saved in equal pieces of `every` seconds."""
    piece = (between_failures + restart) * math.expm1((every + cost) / between_failures)
    return work / every * piece


def run_with_failures(work, every, cost, between_failures, restart, rng):
    """One simulated run. A failure throws away everything since the last save."""
    clock = done = 0.0
    until_failure = rng.expovariate(1 / between_failures)
    while done < work:
        piece = min(every, work - done)
        if until_failure >= piece + cost:
            clock, until_failure, done = clock + piece + cost, until_failure - piece - cost, done + piece
        else:
            clock += until_failure + restart
            until_failure = rng.expovariate(1 / between_failures)
    return clock
```

Try it on a harsh case: three hours of work on a machine that is taken away every two hours on average, 20 seconds to save, three minutes to start again. The rule says 537 seconds, about nine minutes. Twenty thousand simulated runs at each interval agree with `expected_time` to within one per cent:

| Save after every | Average time | Slowest run in a hundred |
| --- | --- | --- |
| 30 seconds | 5.14 h | 5.4 h |
| 2 minutes | 3.62 h | 3.9 h |
| 5 minutes | 3.35 h | 3.7 h |
| 9 minutes | 3.32 h | 3.8 h |
| 30 minutes | 3.54 h | 5.0 h |
| 1 hour | 4.02 h | 7.4 h |
| Never | 7.2 h | 25 h |

![A U-shaped curve of total time against minutes between saves, on a scale from half a minute to three hours. It falls from over five hours to a flat bottom of 3.3 between 5 and 15 minutes and climbs past seven. Dots from the simulation lie on the line](05-checkpoint.svg)
<p align="center">Figure 13: Average time for three hours of work, against how often it is saved. The bottom of the curve is wide</p>

Two things in Figure 13 are worth more than the formula. The bottom is flat: anything from 5 to 15 minutes is within one per cent of the best, so a rough guess at $M$ will do. And the average is not the worst of it. Without saves the unlucky run takes 25 hours, because a long job has to find a gap between failures that is longer than itself. For the nursery's report, on a server that fails perhaps once a month, the same rule with a save of a tenth of a second gives 12 minutes. Its batches of 5,000 take a few seconds each, which is far more careful than necessary and costs almost nothing.

The checkpoint must be written in the same transaction as the results it covers. Otherwise you have the two-step gap of "Every place a worker can die" once more, with 5,000 orders in it.

### A chain that can run backwards

A chain of steps, such as pick, pack and dispatch, is a sequence of jobs where each handler records its result and adds the next job in the same transaction. The interesting chains are those in which a late step can say no.

The nursery sells planting as a service: set the plants aside, book a gardener for the day, take a deposit. The three live in different systems, so no transaction covers them. If the card is refused at the third step, the plants and the gardener have to be released. Each step therefore comes as a pair, an action and its *compensation*, and the chain needs a memory of where it is and which way it is going.

```python
CHAINS = """
create table if not exists chains (id integer primary key, name text not null, data text not null,
                                   step integer not null default 0, way integer not null default 1,
                                   state text not null default 'running');
"""


def start_chain(db, name, data, now):
    """Call it inside a transaction, like enqueue."""
    chain = db.execute("insert into chains (name, data) values (?, ?)", (name, json.dumps(data))).lastrowid
    enqueue(db, "chain_step", {"chain": chain, "step": 0, "way": 1}, now, unique_key=f"chain:{chain}:0:1")
    return chain


def chain_step(db, chains, payload, now):
    """Do or undo one step, then move the chain on and add the next job in one transaction.
    chains[name] is a list of (do, undo). Both take (key, data) and must be safe to repeat with the same key."""
    chain, step, way = payload["chain"], payload["step"], payload["way"]
    name, data, at, going, state = db.execute(
        "select name, data, step, way, state from chains where id = ?", (chain,)).fetchone()
    if (at, going, state) != (step, way, "running"):
        return                                             # a repeat: the chain has already moved on
    do, undo = chains[name][step]
    try:
        (do if way == 1 else undo)(f"{chain}:{step}", json.loads(data))
        next_step, next_way = step + way, way
    except Permanent:
        if way == -1:
            raise                                          # an undo must not fail: a person has to look
        next_step, next_way = step, -1                     # turn round, and undo this step as well
    state = "done" if next_step == len(chains[name]) else "undone" if next_step < 0 else "running"
    with write_transaction(db):
        moved = db.execute("update chains set step = ?, way = ?, state = ? where id = ? and step = ? and way = ?",
                           (next_step, next_way, state, chain, step, way)).rowcount
        if moved and state == "running":
            enqueue(db, "chain_step", {"chain": chain, "step": next_step, "way": next_way}, now,
                    unique_key=f"chain:{chain}:{next_step}:{next_way}")
```

The first check makes a repeated job harmless, and the update at the end, which insists on the old position, makes two simultaneous ones harmless. The actions talk to other systems, so they carry a key made from the chain and the step, and the crash grid applies to each of them: the effect and the memory of it belong to the party that performs it.

One choice deserves an explanation. When a step fails, the chain undoes *that step too*, and not only the ones before it. A refused card is clear. But a handler may also raise `Permanent` because it has given up after an hour of timeouts, and then nobody knows whether the gardener was booked. Only an `undo` that copes with "there was nothing to undo" is safe in both cases. Write compensations as "make sure that no booking with this key exists". (A step that merely runs out of attempts is buried like any other job, and the chain stands still until somebody replays it.)

I tested it as the crash section suggests: three steps, each allowed to refuse, with the process killed at each possible place, once and then twice. In every history the customer ends with all three or with none. (In between there is a time when the gardener is booked and the deposit is not yet taken, and anybody who looks can see it. A chain is not a transaction, and the page should say "arranging your planting day".)

Put the step most likely to refuse as early as the business allows, and one that cannot be undone, such as posting a letter, last. Chapter 9, Selling the Last Seat, deals with the hardest case of this kind, a payment that arrives after the seat has gone.

## One job that becomes eighty thousand

The monthly newsletter goes to 80,000 subscribers. As one job, it is a loop that runs for over two hours, and a failure at subscriber 61,204 leaves a question no log can answer: who has had it? As 80,000 jobs it is safe, and the table fills with rows that differ in one number. In between lies the usual answer, a job for each page of 500, and three small problems at the joins.

**Splitting must be repeatable.** The job that creates the 160 pages can itself die after 90 of them. Give each page a key made from the batch and its number, and running the split again adds only the missing ones.

**Somebody must notice the end.** The editor wants a message when everything has gone. Which of 160 jobs, running on eight workers, is the last? Each could count the finished pages and speak up at 160, and if the last two finish together, each may count 159, because neither can see the other's row before it is committed. So recording a page and counting must be one transaction that excludes others.

```python
BATCHES = """
create table if not exists batches (name text primary key, parts integer not null);
create table if not exists parts_done (batch text not null, part integer not null, primary key (batch, part));
"""


def split_up(db, name, recipients, size, now):
    """One job per `size` recipients, and a note of how many there must be. Safe to run again after a crash.
    An empty list creates nothing, and so no closing job either."""
    pages = range(0, len(recipients), size)
    for part, start in enumerate(pages):
        with write_transaction(db):
            db.execute("insert into batches values (?, ?) on conflict do nothing", (name, len(pages)))
            enqueue(db, "send_page", {"batch": name, "part": part, "to": recipients[start:start + size]},
                    now, unique_key=f"{name}:{part}")
    return len(pages)


def part_done(db, name, part, now):
    """Record one finished part. The call that completes the batch adds its closing job in the same transaction."""
    with write_transaction(db):
        batch = db.execute("select parts from batches where name = ?", (name,)).fetchone()
        if batch is None:
            raise KeyError(f"no batch called {name}")
        if db.execute("insert into parts_done values (?, ?) on conflict do nothing", (name, part)).rowcount == 0:
            return False                                   # a repeat: already counted
        done, = db.execute("select count(*) from parts_done where batch = ?", (name,)).fetchone()
        if done == batch[0]:
            enqueue(db, "close_batch", {"batch": name}, now, unique_key=f"{name}:close")
        return done == batch[0]
```

`part_done` counts rows rather than lowering a number, so a page delivered twice cannot be counted twice. If a page is buried, the batch never closes. That is honest, provided something asks after batches that are still open a day later.

**One bad apple.** Many providers take a list of messages in one call, which is far quicker than 500 calls, and some refuse the *whole* list if one address is malformed. Marking 500 people as failed for one typing mistake is absurd, and so is going back to 500 single calls. Halve the list and try each half.

```python
def send_together(items, send):
    """Send items in one call. If the call is refused, halve them until each bad item stands alone.
    Returns (calls made, the bad items)."""
    if not items:
        return 0, []
    try:
        send(items)
        return 1, []
    except Permanent:
        if len(items) == 1:
            return 1, list(items)
    half = len(items) // 2
    left, right = send_together(items[:half], send), send_together(items[half:], send)
    return 1 + left[0] + right[0], left[1] + right[1]
```

For a page of 500, averaged over many random positions:

| Bad addresses | 0 | 1 | 2 | 5 | 10 | 50 | 100 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Calls | 1 | 19 | 33 | 68 | 116 | 365 | 556 |

One bad address costs 19 calls, about twice the number of halvings. Before a fifth of the list is bad, the search costs more than sending one by one, so give up after a hundred calls and send the rest singly; and if a tenth of a mailing list is bad, stop and ask where the list came from. The halves that succeed have really been sent, so the page's record of who has had the newsletter must be written half by half. A crash after three halves must not start again with the first.

## Telling the person who is waiting

Some background work has somebody watching. The planting plan takes 10 seconds, sometimes a minute, and its customer sits in front of the page. Neither a frozen button nor "we will email you" is good enough. HTTP has an answer made for this case, and Figure 14 shows the exchange.

![A browser and a server. The browser sends POST planting-plans; the server answers 202 with an address for the plan's progress. The browser asks that address, hears waiting, seven ahead, then working, then is redirected with 303 to the finished file](05-status.svg)
<p align="center">Figure 14: The request ends at once. A second address answers the question "how far is it?"</p>

```text
POST /planting-plans            {"garden": 3107, "request": "c81e..."}

202 Accepted
Location: /planting-plans/9f2c4e

GET /planting-plans/9f2c4e

200 OK
{"state": "waiting", "ahead": 7, "ready_in_about": 25, "ask_again_in": 5}
```

`202 Accepted` means what it says: the server has taken the request and promises nothing about the outcome. The address it returns belongs to this one piece of work. When the plan is ready, the same address answers `303 See Other` and points to the file. When it has failed for good, it answers 200 with a state of `failed` and a sentence for the customer, because the *question* succeeded even though the plan did not. Keep the answer for a few days, since people come back to open tabs.

What should the page say meanwhile? Something true. A bar that creeps to 95% and stops teaches people to distrust bars. The queue knows how many are ahead.

```python
def progress(db, job_id, seconds_each, workers):
    """What to tell somebody who asks how far their job is. For a queue whose jobs take about the same time."""
    row = db.execute("select state, run_after from jobs where id = ?", (job_id,)).fetchone()
    if row is None:
        return {"state": "unknown"}
    state, run_after = row
    if state != "ready":
        return {"state": {"running": "working", "done": "ready", "dead": "failed"}[state]}
    ahead, = db.execute("select count(*) from jobs where state = 'ready' and (run_after, id) < (?, ?)",
                        (run_after, job_id)).fetchone()
    return {"state": "waiting", "ahead": ahead, "ready_in_about": math.ceil((ahead / max(1, workers) + 1) * seconds_each)}
```

With seven ahead, eight workers and 13 seconds each on average, it says 25 seconds. Round it up in the display, since nobody complains about being early. If the work has pages or steps, let the handler write "4 of 11 beds drawn" to its row, which also gives the heartbeat something real to report.

The browser's part is a loop that asks, waits as long as it is told, and knows when to stop. The `ask` that it is given fetches the address and turns the reply into one of three shapes.

```typescript
type Progress =
  | { state: "waiting" | "working"; askAgainIn: number }
  | { state: "ready"; address: string }
  | { state: "failed"; message: string };

/** Ask until the work is ready or has failed. Null: still not done after `patience` seconds, so offer an email instead. */
async function waitForWork(
  ask: () => Promise<Progress>,
  sleep: (seconds: number) => Promise<void>,
  patience = 120,
): Promise<Progress | null> {
  let waited = 0;
  let missed = 0;
  while (waited < patience) {
    let pause: number;
    try {
      const answer = await ask();
      if (answer.state === "ready" || answer.state === "failed") return answer;
      pause = Math.max(1, answer.askAgainIn);
      missed = 0;
    } catch {
      missed += 1; // one lost answer means nothing: the work goes on without us
      pause = Math.min(30, 2 ** missed);
    }
    await sleep(pause);
    waited += pause;
  }
  return null;
}
```

The server decides the pace. When a thousand people are waiting, `ask_again_in` can rise from 5 to 20, and no browser needs an update. A lost answer is not a failure of the work, so the loop slows down and carries on. And after two minutes the page stops pretending and offers to send an email, for which the handler needs one more line at its end.

Two traps, both about identity. The customer who presses the button twice must get one plan, so the request carries a key made by the page and the server passes it to `enqueue` as `unique_key`; the second press gets the same address back. And the address must not be guessable. If it were `/planting-plans/8841`, the neighbour's garden would be at 8842. Use a random name, and check who is asking as well.

## Delivering to other people's servers

The nursery's plants are also sold by 340 garden centres on their own websites, and they want to know at once when an order is packed or a plant is out of stock. So the nursery calls *them*: it sends a small message to an address each partner has given. Such a call is known as a *webhook*. It is an ordinary job with one new difficulty, which is that the far end belongs to somebody else and may be asleep for a week.

Start with a sum. A healthy partner answers in 0.1 s. On a typical day five of the 340 are down, and a call to a dead server takes the whole time limit, say 10 s. Each event for a dead partner is tried five times. The average worker time per event is

$$\underbrace{\tfrac{335}{340} \times 0.1}_{0.099 \text{ s}} + \underbrace{\tfrac{5}{340} \times 5 \times 10}_{0.735 \text{ s}}$$

Fifteen in every thousand events take 88% of the workers. If the workers were sized for five dead partners, a sixth makes everybody's messages late, and the fault looks like the nursery's.

So the living must be shielded from the dead. Cut the time limit to 3 seconds. Let no partner occupy more than two workers at once. After five failures in a row, stop calling that partner, postpone its jobs, and try one of them every few minutes. After three days, write to the partner's technical contact and stop altogether.

What about the messages missed meanwhile? Do not store up a week of them and pour them over a server that has just got back on its feet. Number the events, and let partners ask for "everything after 88,140" when they return. Once that list exists, the call becomes a hint, "there is something new", and losing a hint is no disaster. Many designs of this kind improve when the push is allowed to fail and the pull is made reliable.

The same thought settles order and repeats. A message that says "order 812: packed" may arrive after "order 812: sent", because the first was retried. A message that says "order 812 changed, now at version 6" can come late, twice or after its successor, and the partner simply fetches the order's present state.

Finally, the partner must be able to tell the nursery's calls from anybody else's. Sign them.

```python
import hashlib
import hmac


def sign(secret, sent_at, body):
    """A signature over the moment of sending, in whole seconds, and the exact bytes of the body."""
    return hmac.new(secret, f"{sent_at}.".encode() + body, hashlib.sha256).hexdigest()


def genuine(secret, sent_at, body, signature, now, tolerance=300):
    """True if the body was signed with our secret and sent within the last few minutes."""
    return abs(now - sent_at) <= tolerance and hmac.compare_digest(sign(secret, sent_at, body).encode(), str(signature).encode())
```

The time is part of what is signed, so a message caught today cannot be played back next month with a fresh date. Compute the signature over the bytes as received, before any parsing, since a parser that reorders two fields changes the bytes. (The comparison is made on bytes because `compare_digest` raises an error for text with accents in it, and the signature you receive is whatever a stranger sent.) And check the addresses that partners give you. A webhook makes *your* server call an address chosen by an outsider, and one that points into your own network is an old way of reaching things that were never meant to be public.

## Case study: report cards for 900 schools

A small firm turns teachers' marks into printed report cards for 900 schools. Making one PDF takes about 2 seconds, and 20 workers make 10 a second. In the last week of term the queue is hardly ever empty, and support receives the same complaint each afternoon, always from small schools: "I pressed the button for my class and nothing happened for half an hour."

One Tuesday's log explains it. At 15:05 a trust that runs a dozen large schools asks for 22,000 reports in one go. At 15:06 a village school asks for 60, and at 15:10 a town school for 400. The queue is a fair queue in the oldest sense, first come, first served. So the village teacher waits for the trust's last report.

**First idea: more workers.** To finish the trust's 22,000 within a minute takes 730 workers. They would be idle for the rest of the year.

**Second idea: a fast lane for small requests.** Anything under 100 reports goes to its own queue with its own five workers. It works on Tuesday. On Wednesday the trust's schools learn the trick and send their reports class by class. And 40 small schools at once still wait for one another in a queue that has fewer workers than before, while the other 15 may be idle.

**Third idea: ask who is waiting, and not how much.** Give each school a line of its own and let the lines take turns. A school that asks for 60 then gets half of the workers for a few seconds, and is done. How the turns are counted needs some thought, so here it is in code, beside the queue they had.

```python
class OneLine:
    """First come, first served, whoever they are."""

    def __init__(self):
        self.line = deque()

    def put(self, who, job):
        self.line.append((who, job))

    def take(self, estimate=1.0):
        return self.line.popleft() if self.line else None

    def settle(self, who, difference):
        pass


class FairLines:
    """One line per customer. The next job comes from whoever has used the least working time so far."""

    def __init__(self):
        self.lines, self.used, self.level = {}, {}, 0.0

    def put(self, who, job):
        line = self.lines.setdefault(who, deque())
        if not line:                                       # nobody saves up turns while away
            self.used[who] = max(self.used.get(who, 0.0), self.level)
        line.append(job)

    def take(self, estimate=1.0):
        waiting = [who for who, line in self.lines.items() if line]
        if not waiting:
            return None
        who = min(waiting, key=lambda name: self.used[name])
        self.level = self.used[who]
        self.used[who] += estimate                         # charged now, or every free worker would pick the same one
        return who, self.lines[who].popleft()

    def settle(self, who, difference):
        """The job took this much more, or less, than the estimate."""
        self.used[who] += difference


def finish_times(requests, queue, workers=20, estimate=2.0):
    """When each customer's last job was finished. requests: (time, customer, number of jobs, seconds each)."""
    free = [(0.0, n) for n in range(workers)]              # (when this worker is free, its number)
    coming = deque(sorted(requests))
    last = {}
    while True:
        now, worker = heapq.heappop(free)
        while coming and coming[0][0] <= now:
            _, who, jobs, seconds = coming.popleft()
            for _ in range(jobs):
                queue.put(who, seconds)
        taken = queue.take(estimate)
        if taken:
            who, seconds = taken
            queue.settle(who, seconds - estimate)          # known at once here; in life, when the job ends
            last[who] = max(last.get(who, 0.0), now + seconds)
            heapq.heappush(free, (now + seconds, worker))
        elif coming:
            heapq.heappush(free, (max(now, coming[0][0]), worker))
        else:
            return last
```

Replaying the Tuesday gives, from the press of the button to the last report:

| School | Reports | One line | Lines that take turns |
| --- | --- | --- | --- |
| The trust | 22,000 | 36 min 40 s | 37 min 26 s |
| The village | 60 | 35 min 46 s | 12 s |
| The town | 400 | 32 min 26 s | 1 min 20 s |

![Bars for the trust, the village and the town under two rules. With one line all three wait over half an hour. With lines that take turns the trust waits 46 seconds longer while the village and town bars shrink to 12 and 80 seconds](05-fair-lines.svg)
<p align="center">Figure 15: Time from the button to the last report. Being fair to 460 small reports costs the owner of 22,000 less than a minute</p>

This is the picture to remember. Fairness sounds like a compromise in which everybody gives something up. Here the trust loses 46 seconds out of 37 minutes, because everybody else's work together is small. The same total is done in the same time, and only the order has changed.

Two lines of the code carry the subtle parts. A school that has been quiet all term must not arrive with a term's worth of unused turns and lock out the rest, so `put` starts it level with whoever was served last. And turns are counted in *seconds of work*, not in jobs. The firm found out why when a school of art asked for 300 reports with photographs, 40 seconds each. Counted in jobs, it got every second turn, and a turn of 40 seconds outweighs one of 2: a village school asking a minute later waited nearly two minutes for its 60 reports. Counted in seconds it waited 28.

Two questions were left for people to answer. *Who is a customer?* If each of the trust's schools has a line, the trust gets a dozen turns to the village's one. The firm decided that whoever pays the bill is one customer. And *what is urgent within a line?* Each school may now move a class to the front of its own line, which harms nobody else, and that turned out to be what teachers had wanted all along.

What changes at another size? Managed services have begun to do this for you. SQS lets the sender mark each message with a customer and, when one of them has far more messages in progress than the rest, serves the others first. The firm would switch when its queue leaves the database, and would keep its own rule about photographs in mind: check whether the service counts messages or time.

## Case study: reminders for a vet's

A group of 40 animal clinics looks after 310,000 pets. Each is due a vaccination once a year, and the owner should get a text message three weeks before and another three days before, unless a visit is already booked. No texts before nine or after eight in the evening.

The first design wrote itself. When a pet is vaccinated, add two jobs with a delay, one of 49 weeks and one of nearly 52. The queue will wake up on the right day. It passed its tests in an afternoon, and it went wrong in four ways over the following year.

A dog died in March. The text in October said, "Biscuit is due for a check-up!" The handler was changed to look up the pet first, which is the rule from "Keeping things in order", and that cured this one.

In May the clinics decided that four weeks was better than three. By then 280,000 jobs were lying in the table with a date worked out under the old rule. Someone wrote a script to find and move them, and had to make it understand jobs created by three earlier releases.

In August a clinic asked, "How many texts will go out next Tuesday? We want to put on an extra nurse." Nobody could say without opening payloads one by one.

And in September the group looked at moving the queue to a managed service, and learned that no message there lives longer than two weeks.

All four have one cause. *A job is a decision taken early.* The job "text this owner on 3 October" was decided last year, from last year's facts and last year's rule. Meanwhile the table of pets knows, every day, exactly what is true. So do not store the decision. Store the facts, and decide in the morning.

```python
PETS = """
create table if not exists pets (id integer primary key, phone text not null,
                                 next_due text not null, alive integer not null default 1);
create table if not exists bookings (pet integer not null, day text not null);
create table if not exists reminders (pet integer, kind text, due text, primary key (pet, kind, due));
"""


def reminders_due(db, today):
    """(pet, kind, due) for every reminder that should have gone by today and is still worth sending."""
    return db.execute(
        """select p.id, k.kind, p.next_due
           from pets p join (select 'three weeks' as kind, '-21 days' as opens, '-4 days' as closes
                             union all select 'three days', '-3 days', '+0 days') k
           where p.alive and :today between date(p.next_due, k.opens) and date(p.next_due, k.closes)
             and not exists (select 1 from bookings b where b.pet = p.id and b.day >= date(p.next_due, '-30 days'))
             and not exists (select 1 from reminders r where (r.pet, r.kind, r.due) = (p.id, k.kind, p.next_due))
           order by p.next_due, p.id""", {"today": today}).fetchall()


def plan_reminders(db, today, now):
    """The morning run: one job for each reminder due. Running it twice, or a day late, does no harm."""
    due = reminders_due(db, today)
    with write_transaction(db):
        for pet, kind, day in due:
            if db.execute("insert into reminders values (?, ?, ?) on conflict do nothing", (pet, kind, day)).rowcount:
                enqueue(db, "text_owner", {"pet": pet, "kind": kind, "due": day}, now)
    return len(due)
```

At nine each morning `plan_reminders` finds the day's reminders and hands them to a small queue, which sends them with retries and a limit on speed. 310,000 pets with two reminders a year each make about 1,700 texts on an average day, one every four seconds if spread over two hours, and fewer when visits are booked. The four troubles are gone. A dead pet is not selected. Four weeks is a change to one line, in force tomorrow. Next Tuesday's number is the same query with another date. And no job is older than a morning.

The windows deserve a look. The query does not ask "is it exactly 21 days before?" but "are we between 21 and 4 days before, and has it not been sent?". So if the morning run fails on Monday, Tuesday's run sends Monday's reminders too, with nobody having to remember. A query that asks for *equality* with today's date has no memory of the days it missed.

One detail nearly escaped them. The first draft had no `reminders` table and relied on the job's `unique_key` to prevent doubles. But finished jobs are tidied away after seven days, and the window stays open for 18 mornings, so an owner would have had the same text again in the second week, and once more in the third. *That a job ran* belongs to the queue and may be forgotten. *That an owner was told* is a fact about the business and needs a table of its own.

So when is a delayed job right? When the delay is short compared with how often the facts and the rules change, which means minutes and hours: a retry, a basket left full, a call back after lunch. When it is long, keep a date in your data and let something look at it regularly. If the message had to go at an exact minute, such as "your parking ends in ten minutes", the same query could run every minute with an index on the date.

## Case study: a fare rule and nine days of taps

A city's trams have card readers at 120 stops. Passengers tap when they get on and again when they get off, 520,000 taps a day. Four systems want them: the fare engine, a live display of crowding, a check for stolen cards, and the planners, who read everything once a month.

Four consumers of the same facts call for a log, and the interesting choice is the key. The team's first thought was the *stop*, since readers are installed at stops and each could write to "its" partition. But a journey is a tap in at one stop and a tap out at another. In different partitions the two are read by different readers in no fixed order. The fare engine cares about order within one card, so the key is the card number. The crowding display cares about stops, and does not care about order at all, because it only adds and subtracts. When consumers disagree about the key, the one that needs order decides.

They chose 12 partitions. At the busiest time 40 taps a second arrive, which one reader could manage. The twelve are for catching up.

On Tuesday 3 March a release changed the fare table, and with it, by mistake, every journey between zones 1 and 2 became 60 pence dearer. A passenger who keeps receipts noticed. The complaint reached the team on Thursday the 12th.

With a job queue, the story would now turn sad. Those messages were done and deleted, and someone would have to work backwards from bank entries. The log still had every tap. The fare engine could simply read them again.

```python
def journeys(taps):
    """Pair one card's taps, in order, into journeys: (time in, stop in, stop out or None if it never tapped out).
    A tap out with no tap in before it is ignored."""
    found, open_tap = [], None
    for when, stop, way in taps:
        if way == "in":
            if open_tap:
                found.append((*open_tap, None))
            open_tap = (when, stop)
        elif open_tap:
            found.append((*open_tap, stop))
            open_tap = None
    return found + ([(*open_tap, None)] if open_tap else [])


def fares_by_card(log, group, fare, since):
    """Read the log from the time `since`, as `group`, and total the fares of each card.
    FellBehind if the log may no longer reach back that far."""
    cards = {}
    for p, records in enumerate(log.records):
        earlier = sum(when < since for when, _, _ in records)
        if log.first[p] > 0 and earlier == 0:
            raise FellBehind(f"partition {p} no longer goes back to {since}")
        log.commit(group, p, log.first[p] + earlier)       # rewind to there
        while batch := log.read(group, p):
            for number, _, card, tap in batch:
                cards.setdefault(card, []).append(tap)
            log.commit(group, p, number + 1)
    return {card: sum(fare(*journey) for journey in journeys(taps)) for card, taps in cards.items()}


def corrections(log, wrong, right, since):
    """{card: pence to give back}, found by reading the same taps under both rules. Below zero: undercharged."""
    old, new = fares_by_card(log, "as charged", wrong, since), fares_by_card(log, "corrected", right, since)
    return {card: old[card] - new[card] for card in old if old[card] != new[card]}
```

The starting time matters. The log also holds five days from before the release, which were charged correctly, and reading those under the wrong rule would "refund" money that nobody had overpaid. And a replay that begins after the taps it needs have been thrown away would give an answer that looks complete, so `fares_by_card` refuses. (Start at an hour when no trams run, or a journey may be cut in two.)

Three decisions made the replay safe, and each has a tempting alternative.

*It ran as a new group,* with positions of its own and its results in a new table. Rewinding the real fare engine would have been one command. But for the length of the replay the live system would have been living in last week, and nobody's fare today would have been worked out until it caught up.

*It computed and did not act.* The fare engine also sends "£2.80 for your journey" to passengers' phones. Nine days of taps would have meant some two million messages about last week. Every reader that has effects in the world needs a way to run without them, and it has to be built before the day it is needed.

*It compared, then corrected.* The result was a list of differences by card. Refunds were ordinary new jobs, one per card, with the key `fare-fix-march:` and the card's number. The old wrong charges were not altered, because a correction is a new fact.

![Two partitions of a log drawn as long rows of cells from 26 February to 12 March. The live fare engine's marker is at the right end. A second marker, the replay group, starts at 3 March and moves right, writing to a separate table that is compared with the live one](05-log-replay.svg)
<p align="center">Figure 16: The replay reads the same taps as a separate group, while the live reader stays where it is</p>

The speed was a matter of partitions. Nine days are 4.7 million taps. One reader manages 2,000 a second, so twelve need a little over three minutes for each rule, and the comparison was ready before the meeting about it.

The retention was a matter of luck. The log had been set up with a week, the usual default, and somebody had doubled it the year before because the planners complained. The mistake was found after nine days. The team now keeps 14 days in the log and copies everything older to cheap file storage, from which it can be read back into a fresh log. Ask how long mistakes live before somebody notices, and keep the log for longer than that.

A log is no cure for a careless release, of course. What it gives is the chance to change your mind about what the facts meant. If the four consumers had needed only tasks, "charge this card", four job queues would have been simpler to run, and there would have been nothing to replay.

## Case study: subtitles on borrowed machines

A company makes subtitles for film festivals. A 90-minute film needs three hours on a machine with a graphics card: recognise the speech, line it up with the picture, suggest a translation for a person to correct. Before the largest festival 220 films arrive within ten days.

Such a machine costs £2.40 an hour, or £0.80 if it is *borrowed*: spare capacity that the hosting company may take back whenever it likes. These prices are illustrative, but the arrangement is common. Amazon gives two minutes' warning, on a best-effort basis; Google lets you choose two minutes' notice or none. Here, a borrowed machine is taken away every two hours on average, and a new one needs 90 seconds to load the speech model.

At a third of the price the choice looks obvious. `expected_time(10800, 10800, 90, 7200, 180)` says otherwise. A three-hour job on a machine that lasts two hours needs 7.25 hours on average, and one film in a hundred takes more than a day. The bill would be £5.80 a film, against £7.26 on machines of their own. Twenty per cent off, for films that arrive when they please.

"How often to save" has the first remedy: write down progress every nine minutes. It would work, and it means changing the speech program, which belongs to somebody else.

They cut the *film* instead. A film is not one piece of work. Ten minutes of it need 20 minutes of machine time, and nine such pieces can be done anywhere, in any order. Each pays the 90 seconds of loading, so there is again a cost per piece to weigh against the work lost with a machine, and it is the same sum as for saving: $\sqrt{2 \times 90 \times 7200}$ is 1,138 seconds, 19 minutes.

| Machine time per piece | Pieces | Machine-hours per film, on average | Cost per film | Ready after, if enough machines are free |
| --- | --- | --- | --- | --- |
| 2 min | 90 | 5.46 | £4.37 | 4 min |
| 20 min | 9 | 3.62 | £2.90 | 24 min |
| 1 hour | 3 | 4.12 | £3.29 | 82 min |
| 3 hours | 1 | 7.25 | £5.80 | over 7 hours |

(The last column is the average for one piece. A film is finished with its slowest piece, so expect somewhat longer.)

Nine pieces cost half as much as one, need no change to the speech program, and turn a film round in half an hour. The season's bill comes to about £640 instead of £1,600.

The cuts needed care. A cut in the middle of a sentence spoils two lines, so each piece begins 15 seconds early and ends 15 seconds late, and a last job, added by `part_done` when the ninth piece is in, joins them at the quietest moment in the overlap. (That adds about 5% to the work, which is not in the table.) Each piece writes its result under a name made from film and piece number, so a piece done twice overwrites itself with the same words.

Two settings of the queue follow. The lease is 60 seconds with a heartbeat, since a machine that vanishes sends no message. And when the two-minute warning does arrive, the worker calls `postpone` on its piece and stops. The attempt does not count, because being evicted says nothing about the film. In the first version it did count, and five evictions in one busy night sent two perfectly good films to the holding area.

There is a ceiling to what borrowing can do. In the last two days before the festival a film cannot wait for spare capacity to appear, so films are taken in order of deadline, and anything due within 12 hours goes to machines of the company's own. Cheap capacity is for work that can wait. That is the title of this chapter, with a price attached.

## Five handlers under review

Five pieces of code from five pull requests, each with a cheerful description and a green test. Decide what you would write in the margin before you read on. The code is shortened, and the first line gives the author's words.

**"Points and the record are in one transaction."**

```text
db = sqlite3.connect("shop.db", isolation_level=None)
...
with db:
    added = db.execute("insert or ignore into finished_jobs ...").rowcount
    if added:
        db.execute("update members set points = points + ? ...")
```

They are not. With `isolation_level=None`, Python's `sqlite3` module never opens a transaction by itself, so each statement commits as it runs, and `with db:` finds nothing to commit or roll back. A crash between the statements records the job and loses the points. Most database libraries have such a mode under some name, and code that is correct in one mode is copied into a program that uses the other. Kill it at each step in a test and it shows at once. The repair is an explicit `begin`, as in `write_transaction`, which works in both modes. (Python 3.12 added a third, `autocommit=False`, in which a transaction is always open. There `begin` is refused with an error, which is at least loud.)

**"Never crashes the worker."**

```text
def make_care_card(job_id, payload):
    try:
        draw(payload["order"])
    except Exception as error:
        log.error("card failed: %s", error)
```

The handler returns normally whatever happens, so `work_once` marks the job done. Every failure is swallowed, no retry is made, the holding area stays empty, and the dashboard is a picture of health. Let errors leave the handler. The worker's loop already catches them, and it is the only place that knows what to do.

**"One reminder per customer, never two."**

```text
enqueue(db, "stock_reminder", {"customer": c}, now, unique_key=f"reminder:{c}")
```

It works for each customer's first reminder. The second, in the autumn, is silently refused, because the key says "one per customer, ever". A key must name the occasion: customer, plant and season. `enqueue` returns `None` for a refused job, and the caller threw that away. If refusals are expected, count them. If they are not, log them.

**"Send and mark in one go, so we can't lose one."**

```text
with write_transaction(db):
    if not already_sent(db, order):
        email.send(order)                     # about 0.3 s
        mark_sent(db, order)
```

Two things are wrong, one of them invisible in a test. The email cannot be part of a transaction, so this is "send, then record" from the crash grid, no better than before. And the write lock, of which SQLite has only one, is held while a server on another continent makes up its mind. Eight workers now take turns, one email every 0.3 seconds, 200 a minute for the whole fleet instead of 1,600, and every order placed by a customer waits in the same line. A database that locks single rows suffers less, and still has a connection and a row tied up for each email. *Never hold a lock across a network call.* Do the slow part outside, and use a transaction only to write down what happened.

**"Workers on two machines now."**

```text
job = claim(db, name, now=time.time())
```

That line is this chapter's own, and it is fine until the second machine. A lease set by one worker's clock is judged by another's. If the second machine runs 40 seconds fast, every 30-second lease looks expired the moment it is made, and that machine steals work from everybody else. The fencing token keeps the results right while half the work is done twice. Use one clock for all: the database's own. In PostgreSQL that is `now()`, and in SQLite, `unixepoch('subsec')`. The parameter stays useful for tests, and production code should fill it from the database.

What the five share is the green test. Each was tested once, with one worker, and nothing going wrong. Three cheap habits would have caught three of them: run every handler twice in the test, kill it at every step, and make its dependency fail and look at the state of the job afterwards. The other two need a second occasion and a second machine.

## Four incidents

They are invented, and put together from ordinary causes. In each, watch for the moment when somebody looked at a true number and drew the wrong conclusion.

### Five copies of a closing notice

A town's open-air pool has 5,200 members. On a cold Friday the boiler fails, and a volunteer writes to everybody: "The pool is closed this weekend."

| Time | Event |
| --- | --- |
| 17:02 | "Send to all members" is pressed. One job is added |
| 17:13 | The first member replies to say that the email came twice |
| 17:21 | A third copy is going out. The office phone starts to ring |
| 17:30 | A volunteer looks for a way to stop it. The page has none |
| 17:38 | In the middle of the fourth copy, the email provider suspends the pool's account because of spam complaints |
| 18:30 | People stand outside the gate with towels. They received nothing at all |

*Believed:* somebody had pressed the button several times. *True:* it was pressed once. The job looped over the members, and the 4,100th had an address with a space in it. After seven minutes of sending, the provider refused that one, the handler raised an error, and the queue did as it had been told: it waited 30 seconds and ran the job again *from the beginning*, then again after two minutes, then after eight. Some 4,100 people were in line for five copies each. The 1,100 after the bad address would have had none, however often it ran.

Nothing was wrong with the retries, nor with the handler's one test, which had three members in it. The mistake was the size of the job. A retry repeats a whole job, so whatever a job contains must be safe to repeat *as a whole*.

*Fix, that evening:* a printed notice on the gate, and a text to the members from the 4,101st on. *Changed afterwards:* one job splits the list into pages, each page is recorded half by half as in "One job that becomes eighty thousand", and a malformed address is buried alone. A batch can be stopped: each page looks at a `stopped` mark before it sends. And the button now shows a count, "5,200 people will receive this", and waits for a second press.

### The queue that was perfectly healthy

An ice rink sells season passes that renew by themselves. Each night a scheduler adds one job for each pass that ends the following day, a worker charges the card, and the member skates on.

On 2 October the scheduler's machine was replaced. On the 25th a hockey coach told the front desk that his whole team had been refused at the barrier.

The people on call opened the dashboard. Oldest wait: zero. Dead jobs: zero. Failure rate: zero. Leases lost: zero. All four had been green for 23 days. They looked for the fault in the barriers.

![Two charts over October. Above, the queue's oldest wait and dead count, both flat at zero all month. Below, passes renewed each night, about 28 until the 2nd and none afterwards](05-silence.svg)
<p align="center">Figure 17: Both charts are true. The upper one is what was watched, the lower one what should have been</p>

*Believed:* a queue with no waiting and no failures is healthy. *True:* it had nothing to do. The new machine had been set up without the scheduled task, so no job had been added since the 2nd, and a queue cannot complain about work it was never given. By the 25th, 640 passes had lapsed.

Every alarm they had was about jobs that exist. The fault was in jobs that did not.

*Fix:* run the scheduler for each of the 23 missed nights. It could, because its jobs carried the pass and the date as their key, and passes already renewed at the desk were skipped. *Changed afterwards:* the last step of each night's run records that it finished, and an alarm rings when the newest such record is more than a day and a half old. The dashboard's top line is now "passes renewed last night, and on the same night last year". And the run writes its record even when it finds nothing to do, for otherwise a quiet night and a broken one look the same.

### Twelve thousand tables

A booking service for 60 restaurants texts guests when their table is free. On 3 February the text provider had a bad evening, and 12,400 jobs ended in the holding area. Everybody was busy apologising, and nobody emptied it.

On the 24th a new colleague was asked to deal with "that red number on the dashboard". She read a few errors: all timeouts, a fault long since repaired. She did what the documentation said to do after fixing the cause, and pressed "replay all" at 11:20 in the morning.

Over the next 20 minutes, 12,400 people learned that their table was ready and would be held for ten minutes. Several hundred rang the restaurants. A dozen came.

*Believed:* the cause is fixed, so the jobs can run. *True:* the cause was fixed and the *moment* had passed. Each job was correct and three weeks too late. The rule she followed was written for invoices.

*Changed afterwards:* every kind of job states how long it is worth doing, and handlers check it first, so a late "table ready" becomes a line in a log. Replaying shows a summary before anything runs, by kind and by age, with three examples of the text that would be sent. It starts with ten jobs and waits. It also runs at a limited speed, because twelve thousand jobs released at once are a rush like any other. The holding area's alarm goes to a named person on the day, since after three weeks there was no good answer left: replaying everything was wrong, and so was deleting everything, because beside the texts lay 31 refunds.

### One parcel in nine

A wine club ships cases abroad, and each parcel needs a customs form. At the end of March the carrier complains that some parcels arrive without one. The team counts: 11% of the last fortnight's.

The forms are made by nine workers. For two days people studied the parcels without forms. Were they heavy? Bound for one country? Ordered late at night? No pattern held. The jobs themselves were all marked `done`. The next suspect was the printer in the warehouse, which was old and disliked by everybody.

Then someone sorted the failures by a column nobody had thought about, `worker`. All of them were `w7`.

*Believed:* something about these parcels is different. *True:* nothing was. Two weeks earlier one machine had been restored from an old disk image, with code from January. That version did not know the kind of job called `customs_form`. Its loop had ended with `else: log("skipping unknown kind")`, and then it marked the job as done. It was one of nine and took a ninth of the work, chosen by nothing but chance.

An eleven per cent failure that depends on nothing in the data is a sign that points at the machinery: one of nine workers, one of twelve partitions, one of three network paths. Turn the percentage into a fraction and ask what you have that many of.

*Fix:* stop the machine, find the 212 parcels by comparing dispatches with forms, and send the forms on. *Changed afterwards:* unknown kinds are buried and not skipped, as in `work_once`. Every worker writes the version of its code beside its name when it claims a job, and refuses to start if the database says that a newer version is required. And the comparison they had made by hand, dispatches against forms, now runs every night.

### Four true dashboards

The pool's one job was running, the rink's queue was empty, the restaurants' error was fixed and the wine club's jobs were done. All of it was true, and it was all said about *jobs*. The harm was in members, passes, guests and parcels. A queue can tell you how its jobs are doing. Whether the work was done is a question for the business's own tables, and you have to go and ask it there.

## Running a queue

### Promises first, then alarms

An alarm set at "10,000 jobs waiting" is a guess about what matters. Start from what each kind of job promises, and derive the rest. The nursery's sheet has one line for each kind.

| Kind | Finished within | Message to the team | Wake somebody | Worth doing for | If one is lost |
| --- | --- | --- | --- | --- | --- |
| Sign-in code | 20 s | Oldest wait over 30 s | Over 60 s for 3 minutes | 10 minutes | Customer presses again |
| Confirmation | 2 min | Over 2 min | Over 10 min | 1 day | Customer orders twice or rings |
| Picking list | 5 min | Over 5 min | Over 20 min, in working hours | Always | Parcel is late |
| Care card | 1 hour | Over 1 hour | Never | 30 days | Customer asks |
| Loyalty points | 1 day | Over 1 day | Never | Always | Found by the nightly check |

The two thresholds answer different questions. The message says "the promise is being broken, look when you can". The waking threshold is set where a person can still prevent real harm by getting up. The "3 minutes" is there because an oldest wait that touches 60 seconds and falls back was a burst, which is what a queue is for. Two of the five kinds never wake anybody, and filling in that column took the longest discussion.

Beside the oldest wait, show one number derived from three others:

```python
def minutes_to_clear(waiting, finishing, arriving):
    """How long the backlog lasts at the present rates per minute. None means that it is not shrinking."""
    if waiting == 0:
        return 0.0
    return waiting / (finishing - arriving) if finishing > arriving else None
```

At 09:20 on the Saturday of the rush, with 13,000 waiting, 1,600 finishing and 600 arriving, it says 13 minutes, and the person on call can put the kettle on. `None` means that waiting will not help. That is the distinction to make first in any queue incident, and the length alone cannot make it.

### Listening for silence

The ice rink's alarms could only hear noise. Two more kinds are needed. The first watches for things that *should* have happened:

```python
def gone_quiet(last_seen, expected_every, now, patience=1.5):
    """Things that should have happened by now and have not: [(name, seconds since the last time, or None if never)]."""
    late = []
    for name, every in expected_every.items():
        seen = last_seen.get(name)
        if seen is None or now - seen > every * patience:
            late.append((name, None if seen is None else now - seen))
    return late
```

Every scheduled run, relay and worker reports in when it finishes something, and `gone_quiet` compares the last report with the timetable. It must run somewhere else than the things it watches, since a machine that is switched off cannot report its own silence. A cheap relative of this is the *canary*: once a minute, add a job that does nothing except note the time. If the newest note is three minutes old, the whole path is broken somewhere between the front door and the last step, whatever the other graphs may say.

The second kind compares the business's own tables with the work that should have followed:

```python
def missing_work(db, kinds, since, until):
    """[(order, kind)] for orders placed in this period with no finished job of a kind they should have had."""
    if not kinds:
        return []
    marks = ", ".join("(?)" for _ in kinds)
    return db.execute(
        f"""with wanted(kind) as (values {marks})
            select o.id, w.kind from orders o cross join wanted w
            where o.placed_at >= ? and o.placed_at < ?
              and not exists (select 1 from jobs j where j.kind = w.kind and j.state = 'done'
                              and json_extract(j.payload, '$.order') = o.id)
            order by o.id, w.kind""", (*kinds, since, until)).fetchall()
```

Run it once a night over the day before, while the finished jobs are still there. The expected answer is an empty list. For anything that matters, compare with the *effect* and not the job: points added, forms produced, emails accepted by the provider. The wine club's 212 jobs were all "done".

### "Where is my email?"

Alarms speak about thousands of jobs. Support staff ask about one. A row in `jobs` shows only the latest state, so keep a second table with a line for every claim and its outcome, and let staff look it up by order number.

```text
order 81207   send_confirmation   job 40915

09:06:12  added        with the order
09:14:40  claimed      w3, release 212, token 1
09:14:50  failed       time limit after 10 s; next try 09:15:20
09:15:21  claimed      w6, release 212, token 2
09:15:22  sent         accepted by the provider as 7c1e...
09:15:22  done
```

Six lines answer nearly every question a customer can ask. The email was sent at 09:15, here is the provider's number for it, look in the spam folder. They answer some of the engineer's questions too. Eight minutes passed between the first line and the second, so it was the queue that was slow and not the provider. The release number stands beside each worker's name, and "One parcel in nine" would have been over within the hour if it had always been there.

Write the order's number, and not only the job's, into every log line of the handler. The job number means something to the queue. Everybody else, including the provider and the customer, thinks in orders.

### What to do at three in the morning

The person who is woken did not write the handlers. Give them questions in the order that narrows things fastest.

1. **Is anything finishing?** If not, look at the workers: are they running, are they all inside one handler, did a release go out? Restarting them is safe, because every job is under a lease.
2. **Is it one kind of job, or all?** One kind points at its dependency. Read three recent values of `last_error`.
3. **If a dependency is down,** stop the workers for that kind and let its jobs wait. Do not add workers and do not delete anything. Waiting is what a queue is for.
4. **If everything works and arrivals have grown,** ask `minutes_to_clear`. If it is a number you can live with, write it in the team's channel and go back to bed. If it is `None`, add workers up to the ceiling the dependencies allow.
5. **If it is still `None` at the ceiling,** turn work away: newsletters first, then reports, then care cards. The order is written on the sheet, so that nobody has to make it up at night.
6. **If one job is killing workers,** its number is in the log of each crash. Mark it dead by hand and leave it for the morning.

Two things never help and are always tempting. Emptying the queue destroys work that nobody has yet counted. And replaying the holding area during an incident adds a second rush to the first.

## Releasing while jobs wait

Web code meets data written a moment ago. A worker meets payloads written by last week's release, and with rolling releases, by next week's too: for ten minutes old and new workers claim from the same table. Three rules keep that harmless.

**Give payloads a version, and bring old ones up to date on the way in.** Then handlers know only the newest shape.

```python
def add_language(payload):                     # version 1 knew only English
    return {**payload, "language": "en"}


def split_name(payload):                       # version 2 kept a name in one field
    first, _, last = payload.pop("name").partition(" ")
    return {**payload, "first": first, "last": last}


UPGRADES = {"send_confirmation": [add_language, split_name]}      # from 1 to 2, from 2 to 3


def current_payload(kind, payload):
    """Bring an old payload up to date, one version at a time. A payload without a version is version 1."""
    payload = dict(payload)
    version = payload.pop("v", 1)
    steps = UPGRADES.get(kind, [])
    if version > len(steps) + 1:
        raise NotNow(300)                      # written by newer code than this: leave it for a newer worker
    for step in steps[max(version, 1) - 1:]:
        payload = step(payload)
    return payload
```

A version 1 payload `{"order": 812, "name": "Ada Field"}` arrives in the handler with a language and two name fields. The steps are small, are tested once each, and can be deleted when no job that old is left, which a query on the table can tell you. The unusual line is the `NotNow`. An old worker that meets a payload from the future should put it back for somebody who understands it, since failing it would use up its attempts. A new *kind* of job gets no such grace, because `work_once` buries what it does not know, so the next rule matters most there.

**Workers first, then producers.** Release the code that can *read* the new kind or shape everywhere, wait until the last old worker has gone, and only then let anything *write* it. When something is removed, go the other way: stop writing it, wait until the last such job is finished, and then delete the handler. "Wait" is the step that gets skipped. The reason to write the rule down is that both orders work perfectly on a developer's machine.

**Let workers leave politely.** A release stops the old processes. One that is killed in the middle of a job leaves it hidden until the lease runs out, which costs the job a delay and one of its attempts. Kubernetes, for example, sends a termination signal, waits 30 seconds by default and then kills. So the worker should stop *claiming* at the signal, and finish what it holds.

```python
def work_until(stopping, db, worker, handlers, clock=time.time, sleep=time.sleep, idle=1.0):
    """A worker's main loop. Between jobs it asks stopping() whether to leave. Returns how many jobs it handled."""
    handled = 0
    while not stopping():
        if work_once(db, worker, handlers, clock) is None:
            sleep(idle)
        else:
            handled += 1
    return handled
```

`stopping` can be the `is_set` method of a `threading.Event` that a signal handler sets. Jobs that may run longer than the grace period have to look at it too, between batches, save their checkpoint and be postponed. A release that waits for an hour-long report will not be made on Friday afternoons or on any other day, and work that cannot be interrupted quietly begins to decide when you may ship.

## Breaking it on purpose

A load test for a queue differs from one for a web page, because speed is only half the question. The other half is whether it recovers, and with everything intact. Prepare a copy of the system with 20,000 invented orders, write down what you expect, and then do the following.

*Stop all workers for ten minutes at the normal rate, then start them.* 6,000 jobs should be waiting, and with eight workers they should be gone $6{,}000/(1{,}600 - 600) = 6$ minutes later. If it takes much longer, a claim or a handler gets slower as the backlog grows. This is the test that finds the `or` query.

*Kill a worker in mid-job, without a signal.* Its job should start again within the lease, once, and finish on its second attempt. Repeat with the kill at random moments a hundred times, then run `missing_work` and count the points of every customer. Both must be exact.

*Deliver everything twice.* For one hour, let the test's `claim` hand out each job a second time after it was finished. Totals must not move. This is the kindest test of all, because duplicates in real life come one at a time, months apart, and look like a customer's mistake.

*Make the email provider refuse everything for an hour.* No confirmation should be buried, other kinds should not slow down, and after the hour the backlog should drain no faster than the provider allows.

*Slip in a job that crashes the process.* Five workers die, one after another, and then the job is dead and an alarm rings. If the alarm does not ring, that was the point of the test.

The numbers that come out are less interesting than the differences from what you wrote down beforehand.

### From the table to a queue service

The garden-centre chain bought the nursery, and orders are about to grow thirtyfold. The table has served for four years, but a spring rush would now mean 1,400 jobs a second, each with three writes, in the database that customers are ordering from. Here is the move, kind by kind, with the way back at each point.

The first step changes nothing that anybody can see. Every handler is checked for safe repetition, using the double-delivery test above, because for some weeks a job may arrive by two roads. This took longer than all the rest.

Then the *relay* goes in. Jobs are still written to the table in the order's transaction. For kinds that are marked as moved, a small process copies due jobs to the service, using the table's job number as their identity, and marks them `done` in the table once the service has accepted them. (For these kinds `done` now means "handed over", so the nightly check has to look at the effects.) The first kind to move is care cards, the one that nobody waits for. Its new workers read from the service. To go back, unmark the kind, and new jobs stay in the table. The ones already in the service drain there.

During the third week both dashboards stood side by side, and a surprise turned up. The service had a time limit of 30 seconds on each message, and planting plans had none of the heartbeats that the table's workers sent. They ran twice for a morning, harmlessly, because the first step had been done first.

Points and confirmations followed, a week apart. The picking list stayed in the table. Even at thirty times today's orders it makes 75 jobs a second, the greenhouse staff look at it with SQL, and nobody could name a benefit.

After two months the table holds jobs for a few seconds on their way to the service, and it has turned into the outbox of Chapter 3. That is the end of the move, and the table never goes away: it is the only thing that can be written in the same transaction as the order.

## What it costs

The prices here are illustrative. Put in your own, and notice which line is the largest.

```python
def queue_bill(jobs, workers, calls_per_job=3, polls_per_second=0.0, per_million=0.35, per_worker=15.0):
    """(calls to a queue service, workers) in pounds a month. Each worker that finds nothing asks polls_per_second times."""
    calls = jobs * calls_per_job + workers * polls_per_second * 30 * 86_400
    return calls / 1e6 * per_million, workers * per_worker
```

The nursery's 400,000 orders a month make 1.6 million jobs, and with sign-in codes, newsletters and reports it comes to about 2 million. In a queue service each job is at least three calls, to send, receive and delete it, so 6 million calls, at £0.35 a million: £2.10. Eight workers at £15 are £120.

Now let the eight workers ask ten times a second when they find nothing. That is 207 million calls a month, and £73, thirty-five times what the actual work costs. With long polling, one question every 20 seconds, it is 36p. Every call counts on such a bill, including those that come back empty, and more than one team has paid mostly for asking "anything yet?". Batching helps as well: sending, receiving and deleting ten messages in a call divides the £2.10 by ten.

These sums are small, and that is the finding. The queue is almost free. The bill consists of the workers, and beyond them, the people.

| Arrangement | Service or servers | Workers | Attention | Pounds a month |
| --- | --- | --- | --- | --- |
| Table in the shop's database, 8 workers | 0 | £120 | Half a day | 320 |
| The same, workers following the queue, 4 on average | 0 | £60 | A day, for the first year | 460 |
| Queue service with outbox and relay, 8 workers | £2 | £120 | A day | 522 |
| Log on three small servers, 8 workers | £270 | £120 | Three days | 1,590 |

With a day of an engineer's time at £400, attention is the largest entry in every row. Four workers saved are worth £60, and the rule that saves them costs more than that to look after, so the nursery leaves eight running day and night. At 200 workers the same rule would save £1,500 a month and be worth every hour. Do this sum before copying the architecture of a company a hundred times your size.

The cost that no invoice shows is on the other side: work that was lost, doubled or late. The ice rink's 640 lapsed passes, at £60 each, were £38,400 not collected, which is ten years of the first row in that table. When you argue for the nightly comparison or the double-delivery test, compare it with that.

### How the design grows

| Stage | Numbers | Design |
| --- | --- | --- |
| One nursery, one server | 600 jobs a minute at most | A jobs table in the main database; two or three worker processes; alarms on oldest wait and dead jobs |
| Busy seasons, several web servers | Bursts of 3,000 jobs a minute | Separate queues for urgent and bulk work; workers scaled on queue age; rate limits on calls to providers |
| A garden-centre chain with many systems | Tens of thousands of jobs a second | A queue service fed by a relay from the outbox; a log of order events that warehouse, analytics and email each read; a nightly check that every order has its jobs done |

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| Queue grows without end | Oldest wait climbing for hours | Find the bottleneck: workers, database or provider; shed or batch work |
| A poison job kills workers | The same job id in crash after crash | Count attempts at claim; bury after the limit |
| Effects happen twice | Double points; customers with two emails | Record job ids with the effect; idempotency keys at providers |
| Jobs lost | Orders with no confirmation | Add jobs in the order's transaction; a nightly check of orders against finished jobs |
| Lease shorter than the job | Jobs run twice at once; many refused finishes | Lease above the slowest run; heartbeats |
| Dead jobs ignored | Customers complain weeks later | Alarm on dead count above zero; replay after fixing |
| Retry storm when a provider recovers | A spike that knocks it over again | Growing delays with randomness; a rate limit on workers |
| Nothing is added at all | Every graph is flat and green | Alarm on silence; compare today's count with last week's |
| One customer fills the queue | Complaints from everybody else | A line for each customer; take turns by working time |
| A slow reader falls off the end of a log | A lag that suddenly drops to zero | Alarm on lag in hours; fail instead of skipping ahead |

## A mock interview: school places at nine o'clock

Forty-five minutes, shortened. The indented comments say what the interviewer is weighing.

**Interviewer:** Once a year a county tells families which secondary school their child has been offered. About 92,000 children. The emails must go out at nine in the morning on a fixed day in March. Design it.

**Candidate:** Is it that they must go out *at* nine, or that they must not go out *before* nine?

**Interviewer:** Interesting. Before nine is a scandal. After nine is an annoyance.

**Candidate:** And how long an annoyance is acceptable? If the last family hears at half past ten?

**Interviewer:** Parents compare. The ones who haven't heard ring the schools. Let's say everybody within the hour.

> Two questions, and the vague "at nine" has become a hard limit on one side and a soft one on the other. The whole design will hang on that difference.

**Candidate:** What does the email provider accept?

**Interviewer:** A hundred a second is what the contract says.

**Candidate:** Then 92,000 take a little over fifteen minutes. So we aren't short of time and I don't need anything clever for speed. What I'd worry about is sending something wrong, because an offer to the wrong family can't be taken back. When are the offers decided?

**Interviewer:** The matching finishes about a week earlier. Then people check it.

**Candidate:** Good, then there's a week in which everything can be prepared except the sending. I'd do it in four stages: freeze, build, approve, release. Freezing copies the offers into a table that nothing else writes to. Building makes one row for each message, finished: address, text, everything. Then people look at the rows. At nine, the release only sends rows that already exist.

**Interviewer:** Why build the text in advance? You could render it as you send. It's quick.

**Candidate:** Speed isn't the reason. If I render at nine, the first person to see message number 40,000 is the parent. If I render on Monday, I can check all 92,000 with a program: every child has exactly one message, no name field is empty, every school in the text is the school in the offer. And a person can read two hundred of them.

> The strongest answer so far. The usual advice in this chapter is to put an identifier in the job and read the facts late. Here the facts must *not* change after approval, and the candidate has seen that the rule turns round.

**Interviewer:** So on the day you have 92,000 jobs in a queue with a start time of nine?

**Candidate:** I'd rather not. If they're in the queue with a delay, then a wrong clock on one worker sends them early, and that's the scandal. I'd have the jobs table empty until nine. At nine a release step adds the pages, say 920 jobs of a hundred, and that step checks two things: the time, from the database's clock, and an approval that two people have given. And each worker checks the same release mark before it sends a page.

**Interviewer:** Belt and braces.

**Candidate:** For a thing that happens once a year I'd like both. The code path runs once, with no chance to learn from yesterday.

**Interviewer:** All right. It's 09:04 and one of your workers crashes.

**Candidate:** Its page is under a lease, a minute or so with a heartbeat. After that another worker takes the page. Some of its hundred may have been sent. Each message has a number, and I pass that number to the provider as the idempotency key, if they support one.

**Interviewer:** They don't.

**Candidate:** Then I can't have both. I record each message as sent straight after sending it, and in the crash there's a gap of one message per worker. That family gets the same email twice. Here twice is a small harm, a bit alarming but both say the same thing, and never is a large one. So send first, then record.

> Named the trade, picked a side and gave the reason in terms of the family. A candidate who promises "exactly once" at this point loses more than the question.

**Interviewer:** Two children, one parent, one email address.

**Candidate:** Twins, yes. So the key has to be the child and not the address, and there have to be two messages, or one that names both. And I must not "clean up" duplicates by address. In the check beforehand I'd list addresses that appear more than, let me say, four times, because that's probably a data entry mistake such as a school typing its own address.

**Interviewer:** Now something nastier. At 09:07 a head teacher rings. One school's offers are wrong. A column was shifted when that school's list was imported. About forty thousand emails are out.

**Candidate:** First, stop. Every worker looks at the release mark before each page, so clearing it stops everything within a few seconds, at most a page per worker. That's why the pages are only a hundred.

**Interviewer:** Stop everything, or that school?

**Candidate:** Everything, for the first minutes. I don't know yet that it's only one school. Then find out. The frozen table knows which rows came from that import. If it's 210 children, I hold those 210 and release the others again. They're not affected, and every minute of silence makes more phone calls.

**Interviewer:** And those of the 210 who already have the wrong email?

**Candidate:** I can't unsend. The rows say exactly who has had one: perhaps ninety. I'd give that list to people, and they should telephone, because this isn't a job for a second automatic email in the first five minutes. When there is a correction, it's a new message with its own approval, and it says plainly that it replaces the one from this morning. For the hundred and twenty who had nothing, I'd correct the rows and send them as normal.

> The interviewer was testing whether the queue had taken over the candidate's judgement. "I'd give that list to people" is right. The design's job is to be able to say exactly who, within a minute.

**Interviewer:** Would your checks have caught it beforehand?

**Candidate:** The ones I listed, no. Every child had one message and it matched the offer, and the offer was wrong. I'd add one more: compare the number of offers for each school with its number of places. A shifted column would probably have given some school more children than it has chairs. And I'd send each school its own list the day before and ask them to confirm. The head teacher found it in seven minutes. She'd have found it on Monday.

**Interviewer:** Good. What about the website? The email says "sign in to see your offer".

**Candidate:** Does it? I assumed the school's name was in the email.

**Interviewer:** Discuss.

**Candidate:** If the email contains the offer, nobody needs the website and there's no rush. But a mistyped address tells a stranger where a child goes to school. If the email only says "your offer is ready", nothing leaks, and then 92,000 people sign in between nine and ten, most of them in the first minutes, because they know the date and won't wait for the email. That's a crowd at a door. The page itself is easy, one prepared row per child. Signing in is the hard part, especially if we email people a code.

**Interviewer:** Why especially?

**Candidate:** The codes would go through the same provider, behind the offers. A hundred a second, shared. Someone asks for a code at 09:02 and gets it at 09:15, when it's no longer valid. I'd hold back part of the rate for codes, say thirty a second, and the offers then take 22 minutes instead of 15. Or better, ask people to sign in the week before and stay signed in.

> The candidate connected two flows that the question had kept apart, and found the shared resource. The arithmetic, 92,000 at seventy a second, was done without being asked.

**Interviewer:** Last one. It's ten o'clock. How do you know that it worked?

**Candidate:** Not from the queue being empty. I'd count from the children: 92,000 frozen offers, how many have a message marked as accepted by the provider, how many bounced, how many are held. The four numbers must add up, and "none of these" must be zero. Bounces go to a list, and those families are rung or get a letter that was printed on Monday. And I'd have a few test children with addresses of our own at the start, in the middle and at the end, so I can see when mail really arrives.

**Interviewer:** And if I told you it has to work for ten times as many?

**Candidate:** Then the provider is the limit: 920,000 at a hundred a second is two and a half hours. I'd negotiate a higher rate for one morning, or use two providers and split by child. The rest is the same. I wouldn't change the design for the size. I'd spend the effort on the checks.

The candidate made one slip, assuming what the email contained until asked. What stood out was the order of worries: first wrong, then early, then lost, then late, and speed at the very end. Reciting "a queue, workers, retries, a dead-letter queue" would have covered neither of the first two.

### What to say in an interview

Say what must happen before the reply and what can wait, and why. Put the waiting work in a queue, and add jobs in the same transaction as the data that causes them. Say the queue delivers at least once, so handlers must be idempotent, and say how: a record of the job id in the same transaction as the effect. Name the lease, the retry delays, the attempt limit and the dead-letter queue. Size the workers with Little's law, check the slowest dependency's limit, and separate urgent from bulk work. Finally, name the alarm: the age of the oldest job.

## Questions an interviewer may ask you

**Can you guarantee exactly once?**
Not from the queue alone, because doing the work and acknowledging it are two events that a crash can separate. I can make the effect happen once: deliver at least once, and have the handler record the job's id in the same transaction as its effect, so a repeat changes nothing. For effects outside my database, I pass the job id as an idempotency key to the provider if it supports one, and otherwise accept a rare duplicate where that is harmless.

**But this product's documentation says "exactly-once processing".**
Read what the sentence covers. SQS's FIFO queues, for instance, recognise a message that is *sent* twice within five minutes and keep one copy. That closes the gap on the way in for five minutes. A worker that does its work and dies before deleting the message will still see it again. The promise is about the queue's own contents, and the effect in the world remains my business.

**Why count attempts when a job is claimed rather than when it fails?**
Because some failures kill the worker before it can report them. If attempts were counted in the failure handler, a job that crashes its worker would never be counted and would crash workers for ever.

**A database table or a queue service?**
A table while the volume allows it, roughly up to a few thousand jobs a second: jobs are added in the same transaction as the data, and SQL shows me everything. A queue service when the polling load or the volume outgrows the database, or when several teams need it. I keep the outbox either way, so moving between them does not open the dual-write gap.

**How do you know no job was ever lost?**
Enqueueing in the same transaction makes loss unlikely, and I check anyway: a nightly job compares orders from the day before with finished jobs and lists any order missing its confirmation or points. Zero is the expected answer, and a non-zero answer is a bug report.

**How would you scale the workers?**
On the age of the oldest job rather than CPU, since a worker waiting on an email provider uses little CPU while the queue grows. With a ceiling set by the slowest dependency, because beyond its rate limit more workers only add failed calls.

**Why not one queue with priorities?**
Because a strict priority starves whatever is below it: while urgent work keeps coming, the rest never runs. Separate queues, each with some workers of its own, guarantee everyone a share. If I must have one queue, I let priority rise with age, so that a care card which has waited an hour outranks a fresh confirmation. I also ask who sets the priority. When every team may choose, within a year everything is "high".

**How do you cancel a job?**
If it is still waiting, delete its row in one statement that insists on the state `ready`. If it is running, I can only ask: set a mark that the handler looks at between steps. If it is done, I need a new job that undoes the effect. The usual surprise is a race between the first two, so the cancelling code must look at whether its delete changed a row, and tell the user which of the three happened.

**How large may a payload be?**
Small, for a practical reason: every claim and every copy carries it. SQS stops at 1 MiB, and I would stop far earlier. A large input, such as a photograph, goes to object storage, and the job holds its address. Then the file must outlive the job, including the time it may spend in the holding area, so its deletion is a job of its own, much later.

**The queue service is down. What happens to orders?**
With an outbox, nothing that a customer sees. The order and its jobs are saved in the database, the relay fails and tries again, and the work is late. Without one I have a poor choice between refusing orders and losing jobs. This is the best argument for the outbox, better than the rare crash between two writes.

**The queue is empty and customers complain. Where do you look?**
At the way in. Was the job ever added? Is the relay running? Did the unique key refuse it? Then at `done`: did the handler swallow an error? Then at the effect, by following one complaint from the customer's order to the provider's record. An empty queue only proves that nothing is waiting.

**Jobs for one customer must run in order, and one is stuck. What now?**
Decide with the owner of the data whether later steps make sense without the failed one. If they do, bury it and go on. If they do not, stop that customer's lane and raise an alarm for a person, while all other lanes continue. What I avoid is a design in which one customer's bad message stops a partition full of strangers.

**How do you test a handler?**
Run it twice and compare. Kill it at each step and run it again. Give it a payload from the oldest release that may still have jobs waiting. Make its dependency time out and check that the job is retried, and refuse and check that it is buried. Then run several in parallel on a real database, since an in-memory stand-in has no locks to wait for.

**How would you process ten million rows once, for a migration?**
As pages of jobs with a checkpoint, never as one loop. Each page handles ids from one number to the next, writes its results so that a repeat overwrites them, and runs at low priority with a limit on speed that I can change while it runs. I try a thousand rows first and multiply the time. And I keep the old values until somebody has compared a sample.

**Can a queue make a system less reliable?**
Easily. It turns an error the user would have seen into one that nobody sees. It adds a component that can stop. And it separates cause from effect by minutes or days, which makes faults harder to follow. So I put an identifier of the original request into every job and every log line, and for work that is quick and decides the answer I do without the queue.

**Where should retries live, in the handler or in the queue?**
In one of them. Three quick tries in the handler and five in the queue are fifteen calls. I allow the handler one immediate second try for a dropped connection and leave everything longer to the queue, because a worker that sleeps for a minute between tries is a worker that does nothing else for that minute.

**What do you do about time zones in scheduled work?**
Store the rule, "18:00 in Lisbon", and not a moment, and work out the next moment from it each time. A stored moment is wrong as soon as the clocks change, or a government changes its mind about when they do. The key of each run is the local date.

## Exercises

1. Which of these can wait: charging a card, resizing a photo, checking that a username is free?
2. A job sends an email and then records that it was sent. What happens if it crashes in between, and how much does that matter?
3. Jobs arrive at 900 a minute for 20 minutes, then at 300 a minute. Workers finish 600 a minute. What is the largest backlog, when is it clear, and what is the longest wait?
4. A job that draws a garden's watering map usually takes 10 seconds, but 45 seconds on a bad day, and the lease is 30 seconds. What happens on a bad day, and what would you change?
5. With `first_delay=10` and `max_attempts=4`, a job fails every time. List the delays and say when it is buried.
6. The nursery sends its newsletter to 80,000 subscribers through the same queue as password-reset emails, with an email provider that accepts 10 messages a second. What goes wrong?
7. A handler pays out a refund through a bank that accepts no key, and then records it. Someone proposes recording "about to pay" first, and "paid" afterwards. List what the record can say after a crash, and what a retry should do in each case.
8. A backlog of 90,000 jobs has built up. Jobs arrive at 600 a minute and one worker does 200 a minute. How many workers clear it within two hours? The jobs call a service that allows 1,200 calls a minute in all. What now?
9. An archive scans old maps. One map takes 5 hours, saving progress takes 15 seconds, and the scanning computer crashes about once in 3 days. How often should it save? Roughly what share of the time do saves and lost work cost at that interval, and what if it saves every 5 minutes?
10. Claiming one job at a time costs a transaction for each. Write `claim_many`, which takes up to `most` ready jobs at once. What must you now watch about the lease?
11. While a customer edits an order, every change asks for a new "order updated" email. Write a function that sends one email after the changes have stopped for two minutes, but never later than ten minutes after the first.
12. A log has 12 partitions, and a reader handles 50 messages a second. Messages arrive at 300 a second, and one customer, whose number is the key, sends 40% of them. What happens? Give two remedies.
13. In `part_done`, a colleague moves the counting out of the transaction: insert and commit, then count, and add the closing job if the count is complete. Can the closing job be missed? Can it be added twice?
14. A clinic's scheduler runs `select ... where date(next_due, '-21 days') = date('now')` each morning. Name two days on which this goes wrong, and repair it.

### Answers

**1.** Charging the card cannot wait: the order is only accepted if the payment succeeds, though capturing the money can be deferred after an authorisation. Resizing a photo can wait: show the original or a placeholder for a few seconds. Checking a username cannot wait: the person is choosing a name now and needs the answer before carrying on.

**2.** The job is retried and the email is sent a second time. For a confirmation that is a mild annoyance, and better than the opposite order, where a crash means no email at all. If the provider accepts an idempotency key, pass the job id and the repeat is dropped. For a message where duplicates do harm, such as "your payment failed", the provider's key is essential.

**3.** The backlog grows by 300 a minute to 6,000 after 20 minutes, then shrinks by 300 a minute and is clear 20 minutes later, at minute 40. The longest wait is for a job arriving at minute 20: $6{,}000 / 600 = 10$ minutes.

**4.** After 30 seconds the lease runs out and another worker claims the job while the first is still running. Both draw the map; the first worker's `finish` is refused. If the job takes 45 seconds *every* time, the second worker is overtaken in the same way, and so are the third, fourth and fifth, and the job is buried although nothing was wrong with it. Either raise the lease above the slowest run, say to 90 seconds, or have the handler call `extend` every 10 seconds while it works.

**5.** Attempt 1 fails, wait 10 s; attempt 2 fails, wait 40 s; attempt 3 fails, wait 160 s; attempt 4 fails and the job is dead. Three waits, 210 seconds in all.

**6.** 80,000 emails at 10 a second take about 2.2 hours. A password reset queued behind them waits that long, and the customer gives up. Give urgent emails their own queue and workers, and share the provider's rate between the two, so the newsletter can never use all of it.

**7.** Three things. *Nothing*: the crash came before the first record, no money has moved, and a retry may pay. *"Paid"*: finished, and a retry does nothing. *"About to pay"*: the crash came just before or just after the payment, and the record cannot say which. A retry must not guess. It has to ask the bank, for example by looking in the account's list of payments for the refund's number in the reference line, and if there is no way of asking, a person must decide. The extra record does not close the gap. What it does is worth having: it turns an unknown into a *known* unknown, and an invisible double payment into a short list for somebody to go through.

**8.** The backlog must shrink by $90{,}000/120 = 750$ a minute on top of the 600 arriving, so 1,350 a minute, which is 6.75 workers: seven. The service allows only 1,200 calls, so six workers are the most that help. They clear $1{,}200 - 600 = 600$ a minute, and the backlog takes 150 minutes. To do it in two hours, ask for a higher limit, combine several jobs in a call, or drop jobs that have lost their value.

**9.** $c = 15$ s and $M = 259{,}200$ s, so $T = \sqrt{2 \times 15 \times 259{,}200} \approx 2{,}789$ s, about 46 minutes. The cost is $c/T + T/2M \approx 0.54\% + 0.54\%$, about 1.1%. At 5 minutes it is $15/300 + 300/518{,}400 \approx 5.1\%$. That sounds careful and costs a quarter of an hour for every map. An hour between saves would cost 1.1% as well, because the bottom of the curve is flat, and is easier to remember.

**10.** The change is `in` instead of `=`, and a limit.

```python
def claim_many(db, worker, now, most, lease=30):
    """Up to `most` ready jobs in one transaction, oldest first. Jobs with expired leases are left to `claim`."""
    with write_transaction(db):
        rows = db.execute(
            """update jobs set state = 'running', attempts = attempts + 1, token = token + 1, worker = :worker, lease_until = :until
               where id in (select id from jobs where state = 'ready' and run_after <= :now order by run_after, id limit :most)
               returning id, kind, payload, attempts, token, run_after""",
            {"worker": worker, "until": now + lease, "now": now, "most": most}).fetchall()
    rows.sort(key=lambda row: (row[5], row[0]))            # `returning` promises no order
    return [{"id": i, "kind": kind, "payload": json.loads(payload), "attempt": attempt, "token": token}
            for i, kind, payload, attempt, token, _ in rows]
```

All leases start together, but the jobs run one after another, so the lease must cover the *whole* batch, or each job must be extended when its turn comes. A crash now returns up to `most` jobs at once, each with an attempt used, including those that had not begun. And one slow job at the front delays the rest although other workers are idle. Take batches of short, equal jobs only.

**11.** Keep one waiting job for each order, and push it back at every change.

```python
def enqueue_when_quiet(db, kind, payload, now, key, quiet=120, at_most=600):
    """Run once things have been quiet for `quiet` seconds, but no later than `at_most` after the first request.
    Call it inside a transaction. `key` says which requests belong together."""
    waiting = db.execute("select id, payload from jobs where unique_key = ? and state = 'ready'", (key,)).fetchone()
    if waiting:
        job_id, first = waiting[0], json.loads(waiting[1])["first_asked"]
        db.execute("update jobs set payload = ?, run_after = ? where id = ?",
                   (json.dumps({**payload, "first_asked": first}), min(now + quiet, first + at_most), job_id))
        return job_id
    db.execute("update jobs set unique_key = null where unique_key = ?", (key,))      # an earlier one has run
    return enqueue(db, kind, {**payload, "first_asked": now}, now, delay=quiet, unique_key=key)
```

Changes at 0, 60 and 170 seconds give one email at 290. A customer who changes something every minute for half an hour gets the first one at 600 seconds. If the job is already *running* when the next change comes, a new job is added, which is right: the running one may have read the order before the change.

**12.** One partition receives 120 messages a second from that customer, plus its share of the rest, about 15. Its reader does 50. That partition falls behind by 85 a second for ever, and so does every other customer whose number lands there, while the other eleven readers are a third busy. More partitions do not help, since one key stays in one partition. Either use a finer key, such as the order number, if order between orders does not matter; or give the big customer a topic and readers of its own, and within it, split by order.

**13.** It cannot be missed. Each part commits before it counts, so whichever of the last two commits second must see both. It can be reached twice: both commit, then both count and find the total complete. Here the unique key `:close` refuses the second job, so the colleague's version happens to work. It works because of the key, and nothing in the code says so. If the closing step were a direct call instead of a keyed job, it would run twice.

**14.** The day after a morning on which the scheduler did not run: that day's reminders are never sent, because tomorrow's query looks at tomorrow only. And any day on which a due date is entered or corrected late: a pet registered with 15 days to go never had a day on which the equality held. Ask for a *range* and for "not yet recorded as sent", as `reminders_due` does. (`date('now')` is also the date in UTC, so a run just after midnight in summer in London would use yesterday's date.)

## Summary

A queue lets you reply when the essential work is done and finish the rest shortly after, absorb bursts, and keep going when a dependency is down. Decide what can wait by asking whether the person needs the result now, whether it decides the answer, and whether a later failure has a remedy. A quick write that decides something stays in the request.

Add jobs in the same transaction as the data that causes them. Claim them under a lease, count attempts at claim time, and fence every update with a token that never repeats. Renew short leases with a heartbeat, because a job longer than its lease never finishes. Expect every job twice, let the effect and the memory of it be one act, and prove it by killing the handler at every step.

Retry transient failures with growing delays, bury permanent ones, and postpone without counting when the fault lies elsewhere. Keep order with one lane per key, and only where skipping a step does harm. When there is too much work, refuse early what will be useless late. When customers share a queue, let them take turns by working time.

Store facts and dates, not decisions taken months ahead. Use a log when many systems read the same facts or when you may need to read them again, and keep it for longer than your mistakes stay hidden. Cut long work into pieces, or save it, at about $\sqrt{2cM}$ seconds.

Size workers with Little's law, respect the slowest dependency's limit, and tell scaling rules how many are already on their way. Alarm on the age of the oldest job against a promise, on dead jobs, and on silence. Once a night, compare the business's own tables with the work that should have been done. A queue only knows about the jobs it was given.
