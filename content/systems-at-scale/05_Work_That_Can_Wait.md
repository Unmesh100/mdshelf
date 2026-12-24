# 05. Work That Can Wait

When someone places an order, they need to know that it was accepted. They do not need to wait while a receipt is drawn, an email is sent and a report is updated. A queue lets you say "accepted" now and do the rest shortly after.

![A web server adds jobs to a queue, workers take them, and failures go to a holding area](queue-flow.svg)
<p align="center">Figure 1: The web server's job ends when the work is safely in the queue</p>

The running example is an online plant nursery. When an order is placed, four things follow: a confirmation email, a printable care card for the plants, loyalty points for the customer, and a line on the greenhouse staff's picking list. With illustrative timings, the card payment takes 0.6 s, the email 0.3 s, the care card 0.8 s, the points 0.02 s and the picking list 0.08 s.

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
    state        text    not null default 'ready'
                 check (state in ('ready', 'running', 'done', 'dead')),
    run_after    real    not null,                  -- not before this time, in seconds
    attempts     integer not null default 0,
    max_attempts integer not null default 5,
    worker       text,
    lease_until  real,
    last_error   text
);
create index if not exists jobs_due on jobs (state, run_after);
"""


@contextmanager
def write_transaction(db):
    """A transaction that takes the write lock at once, so workers queue for it instead of colliding."""
    db.execute("begin immediate")
    try:
        yield db
    except BaseException:
        db.rollback()
        raise
    else:
        db.commit()


def enqueue(db, kind, payload, now, delay=0, unique_key=None, max_attempts=5):
    """Add a job. Call it inside the transaction that makes the change the job is about.
    Returns the new job's id, or None if a job with this unique_key already exists."""
    cursor = db.execute(
        """insert into jobs (kind, payload, unique_key, run_after, max_attempts)
           values (?, ?, ?, ?, ?) on conflict (unique_key) do nothing""",
        (kind, json.dumps(payload), unique_key, now + delay, max_attempts))
    return cursor.lastrowid if cursor.rowcount else None


def claim(db, worker, now, lease=30):
    """Take the next due job, or one whose last worker's lease ran out. None if there is nothing to do."""
    with write_transaction(db):
        db.execute(
            """update jobs set state = 'dead', last_error = 'lease ran out on the last attempt'
               where state = 'running' and lease_until <= ? and attempts >= max_attempts""", (now,))
        row = db.execute(
            """update jobs set state = 'running', attempts = attempts + 1, worker = ?, lease_until = ?
               where id = (select id from jobs
                           where (state = 'ready' and run_after <= ?)
                              or (state = 'running' and lease_until <= ?)
                           order by run_after, id limit 1)
               returning id, kind, payload, attempts""",
            (worker, now + lease, now, now)).fetchone()
    if row is None:
        return None
    job_id, kind, payload, attempt = row
    return {"id": job_id, "kind": kind, "payload": json.loads(payload), "attempt": attempt}


def finish(db, job):
    """Mark a claimed job done. False if its lease ran out and another worker has claimed it since."""
    with write_transaction(db):
        return db.execute(
            """update jobs set state = 'done', lease_until = null
               where id = ? and state = 'running' and attempts = ?""",
            (job["id"], job["attempt"])).rowcount == 1


def extend(db, job, now, lease=30):
    """A heartbeat from a long job: push its lease forward. False if the lease has already been lost."""
    with write_transaction(db):
        return db.execute(
            "update jobs set lease_until = ? where id = ? and state = 'running' and attempts = ?",
            (now + lease, job["id"], job["attempt"])).rowcount == 1
```

Each job is a row. `state` moves through `ready`, `running`, `done` and `dead`; `run_after` is the earliest time it may run; `lease_until` is when a running job's worker is presumed dead. Time is passed in as `now`, in seconds, so tests can control it. The index on `(state, run_after)` lets `claim` find due jobs without reading the whole table.

`write_transaction` begins with `begin immediate`, which takes the database's write lock at the start. Eight workers claiming at once then take turns rather than reading the same row and colliding. `enqueue` inserts a row and deliberately does not commit: it runs inside the caller's transaction, a point the section on losing jobs returns to. A `unique_key` lets a caller say "at most one such job ever"; `on conflict ... do nothing` turns a second attempt into a no-op, and the function returns `None`.

`claim` does two updates in one transaction. The first buries any job whose lease has run out on its last allowed attempt. The second is the heart of the queue: in one statement it picks the oldest job that is due, or that is running with an expired lease, marks it running, adds one to `attempts`, records the worker and sets the lease, and returns the row. Because finding and taking happen in one statement under the write lock, two workers can never take the same job at the same moment. In PostgreSQL the same claim is usually written with `for update skip locked`, so that workers skip rows another worker holds instead of waiting for them.

The attempt number does a second job: it is a *fencing token*, a number that proves which claim a worker holds. Suppose worker A claims job 41 as attempt 1, then stalls for longer than its lease. Worker B claims job 41 as attempt 2 and finishes it. When A wakes and calls `finish`, the `attempts = ?` condition no longer matches, nothing changes, and `finish` returns `False`. Without the check, A could overwrite B's result or mark a job done that B later fails. `extend` is the heartbeat for long jobs: a worker that expects to take two minutes calls it every 20 seconds, and if it learns the lease is already lost, it should stop.

The worker's own loop, and what happens on failure, come later in the chapter. First, the problem every queue user meets.

## Expect every job twice

A worker finishes a job and crashes before saying so. The queue cannot tell that apart from a worker that never did the job, so it hands the job out again. Most queues promise *at least once*, and you should plan for twice.

| Promise | How it is achieved | What goes wrong | Use for |
| --- | --- | --- | --- |
| At most once | Acknowledge, then do the work | A crash in between loses the job | Samples for metrics; "someone is typing" |
| At least once | Do the work, then acknowledge | A crash in between repeats the job | Nearly everything |
| Effectively once | At least once, with a handler that ignores repeats | Effects outside your database can still repeat | Money, points, stock |

No queue can deliver *exactly once* on its own, because the acknowledgement and the work are two separate events and a crash can fall between them. What you can build is the third row: repeats that change nothing.

The answer is to make a repeat harmless. Give each job an identity and record it in the same transaction as the result.

### Python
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

`with db:` makes the block one transaction: it commits if the block finishes and rolls back if it raises. `INSERT OR IGNORE` adds the job's id to `finished_jobs`, whose primary key refuses duplicates; `rowcount` is 1 if the row was new and 0 if the id was already there. Only a new id adds points. The function returns whether this call changed anything.

If the record and the update were in separate transactions, a crash between them would lose the points or award them twice. Figure 3 walks through the places a worker can crash.

![A worker's steps for one job: claim, begin, record the job id, add the points, commit, mark done. A crash before the commit undoes everything and the retry adds the points once; a crash after the commit leaves the record, so the retry changes nothing](05-crash-points.svg)
<p align="center">Figure 3: Wherever the worker crashes, the points are added exactly once</p>

Crash at A, before the commit: the database throws away the half-finished transaction, the lease runs out, another worker runs the job, and the points are added once. Crash at B, after the commit but before `finish`: the job is handed out again, the insert finds the id, and nothing changes. The tests deliver randomly chosen jobs up to four times each, in shuffled order, and the total always equals one award per job.

Two details matter in practice. The record must live in the same database as the effect, or the transaction cannot cover both. And the records can be cleaned up, but only after the job can no longer be repeated: keep them for well over the longest time a job can wait, say seven days, and delete older ones nightly.

Some effects cannot join a database transaction. An email, once sent, is sent. If the job sends and then records, a crash between the two sends a second email; if it records and then sends, a crash loses the email. For a confirmation, a rare duplicate is better than none, so send first. Many email and payment providers accept an *idempotency key*, a unique value that makes them ignore a repeat; pass the job id as the key and the duplicate disappears at the provider. Chapter 7, When Things Fail, covers idempotency keys in more detail.

## Do not lose the job on the way in

There is a similar gap at the start. If you save an order and then add a job to the queue, a crash in between leaves an order with no receipt. Write the job into a table in the *same database transaction* as the order, and let a small process copy rows from that table to the queue. This is known as an outbox, and Chapter 3, Choosing Where Data Lives, shows its relay in full.

With the queue in the same database, the jobs table *is* the outbox, and no relay is needed:

```python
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
def fail(db, job, now, error, permanent=False, first_delay=30):
    """Record a failed attempt: try again later, waiting four times longer each time,
    or bury the job if the failure is permanent or no attempts are left."""
    delay = first_delay * 4 ** (job["attempt"] - 1)
    with write_transaction(db):
        return db.execute(
            """update jobs set
                   state = case when ? or attempts >= max_attempts then 'dead' else 'ready' end,
                   run_after = ?, lease_until = null, last_error = ?
               where id = ? and state = 'running' and attempts = ?""",
            (permanent, now + delay, str(error), job["id"], job["attempt"])).rowcount == 1


import time


class Permanent(Exception):
    """A failure that trying again cannot fix, such as a malformed address."""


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

`fail` sets the job back to `ready` with a later `run_after`, or to `dead`, in one conditional update that also checks the fencing token. The delays are 30 seconds, 2 minutes, 8 minutes and 32 minutes, so five attempts span about 42 minutes. That number is a decision: it should cover a typical outage of the thing being called. If the email provider's bad days last an hour, allow more attempts. Real systems also add randomness to each delay, as Chapter 7 explains, so that a thousand jobs that failed together do not all retry in the same second.

`work_once` is one turn of a worker's loop. It claims a job, looks up the handler for its kind, and runs it with the job's id, which an idempotent handler like `add_points` uses as its record. A `Permanent` error buries the job; any other error schedules a retry; success marks it done. A job of an unknown kind is buried rather than retried, since retrying cannot teach the worker a new kind. A real worker calls `work_once` in a loop and sleeps briefly whenever it returns `None`.

Notice where attempts are counted: in `claim`, not in `fail`. Some jobs do not fail politely. A care card for an order of 3,000 seedlings might use so much memory that the worker process is killed, and then `fail` never runs. Because the attempt was counted when the job was taken, a job that kills its worker every time still reaches its limit and is buried by the next `claim`, instead of killing workers for ever. Such a job is called a *poison message*.

Figure 4 puts the states together.

![Job states: ready to running when claimed; running to done on success; running back to ready on a transient failure or when the lease runs out; running to dead when attempts run out or the failure is permanent; dead back to ready when a person replays it](05-job-states.svg)
<p align="center">Figure 4: The life of a job</p>

A dead job is not the end. Alert when the count of dead jobs rises above zero, read `last_error`, fix the cause, perhaps by correcting the address, and call `replay`, which gives the job a fresh set of attempts. A dead-letter queue nobody reads is a slow way of losing data.

## Keeping things in order

Most queues do not promise order across workers. Two jobs added a second apart can run in either order, or at the same time. That matters when jobs are about the same thing. A customer places an order and cancels it 20 seconds later, while the queue is busy. The cancellation email goes first; then the confirmation job runs and sends "Thank you for your order" about an order that no longer exists.

There are three common fixes. The simplest is to **check the current state when the job runs**: the confirmation handler reads the order and does nothing if it is cancelled. That is why payloads carry ids rather than copies. The second is to **send everything about one key through one ordered lane**: a log partitioned by order id gives each order's messages to one reader in order, at the cost that a stuck message holds up its whole partition; Chapter 6, Splitting and Copying, covers partitioning. The third is to **carry version numbers** and ignore anything older than what has been applied, as the search copy in Chapter 3 does.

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

Each minute adds the new arrivals and removes what the workers can finish, never going below zero. `backlog_by_minute([2800] * 15 + [600] * 30, 1600)` grows by 1,200 a minute to 18,000 at 09:15, then shrinks by 1,000 a minute and is empty at 09:33. A job that arrives at 09:15 has 18,000 jobs ahead of it, which take $18{,}000 / 1{,}600 = 11.25$ minutes. Figure 5 shows the shape.

![Backlog over time: rising in a straight line from 0 at 09:00 to 18,000 at 09:15, then falling to 0 at 09:33](05-backlog.svg)
<p align="center">Figure 5: The 09:00 rush with eight workers. The queue absorbs it, at the cost of an 11-minute delay</p>

Is an 11-minute delay acceptable? For care cards and points, yes. For confirmation emails, probably not: customers who hear nothing for 11 minutes place the order again. Give confirmation emails their own queue with four workers of their own. During the rush they need $700 \times 0.3 = 210$ worker-seconds a minute, about 3.5 busy workers, so every email goes within seconds, and the other jobs, still on the original eight workers, catch up by about 09:22. Separate queues for urgent and bulk work are one of the most useful habits in this chapter: a newsletter to 80,000 subscribers in the same queue as password resets means a password reset can wait two hours.

More workers help only if workers are the bottleneck. Had the email provider accepted only 10 messages a second, 600 a minute, the 700 confirmation emails a minute during the rush would build a backlog however many workers ran, and extra workers would only collect more "slow down" replies. The real capacity is the smallest of three things: the workers, the database the workers use, and the services they call.

To keep up with the rush itself, Little's law asks for $46.7 \times 0.3 = 14$ busy workers, or about 23 if each should run at 60% as Chapter 2 recommends. Workers that start in under a minute can follow the queue: add workers when the oldest job's wait passes a threshold, and remove them when the queue has been empty for a while.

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

`oldest_wait` measures from `run_after`, the moment the job became due, so a job deliberately delayed for a retry does not look late. Watch these together with the rate at which jobs finish and fail:

| Signal | Alarm when | Usually means |
| --- | --- | --- |
| Oldest wait | Above what users tolerate, such as 2 minutes for emails | Workers or a dependency cannot keep up |
| Jobs dead | Above zero | A bug, bad data or a long outage; someone must look |
| Failure rate | A sudden rise | A dependency is failing; retries will follow |
| Finished per minute | Falls while jobs are due | Workers are stuck or crashing |
| Leases lost | Above a handful | The lease is shorter than the slowest job |

When work arrives faster than it can be done, no queue is long enough. You need more workers, less work or a way to refuse some of it. Less work can mean batching, such as one email for all of a customer's plants, or dropping work whose value has expired, such as a "price changed" notice for a price that has since changed again. Refusing means *backpressure*: when the oldest wait passes a limit, producers are told to slow down, and optional requests, such as "email me my order history", are declined with "please try again later" rather than piling up.

## Work for later, and work that takes long

The `run_after` column already gives delayed jobs: "remind the customer to repot the tomatoes in six weeks" is a job with a six-week delay. Recurring work needs care. Suppose the van drivers' delivery list must be built at 18:00 every day, and you run the scheduler on two machines so it survives one failing. Both will add the job. Give it a unique key such as `van-list:2026-04-18`, and the second insert changes nothing.

Long jobs need two things. A heartbeat, `extend`, keeps the lease alive while the job is making progress. And a checkpoint lets a retried job continue rather than restart: a monthly report over 400,000 orders works in batches of 5,000, recording the last order id done after each batch, so a crash at batch 60 restarts at batch 61.

A chain of steps, such as pick, pack and dispatch, is a sequence of jobs where each handler records its result and adds the next job in the same transaction. If a later step fails permanently, earlier steps may need undoing by a compensating job, such as a refund. Chapter 9, Selling the Last Seat, has an example of a payment that arrives too late.

## How the design grows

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

## What to say in an interview

Say what must happen before the reply and what can wait, and why. Put the waiting work in a queue, and add jobs in the same transaction as the data that causes them. Say the queue delivers at least once, so handlers must be idempotent, and say how: a record of the job id in the same transaction as the effect. Name the lease, the retry delays, the attempt limit and the dead-letter queue. Size the workers with Little's law, check the slowest dependency's limit, and separate urgent from bulk work. Finally, name the alarm: the age of the oldest job.

## Questions an interviewer may ask you

**Can you guarantee exactly once?**
Not from the queue alone, because doing the work and acknowledging it are two events that a crash can separate. I can make the effect happen once: deliver at least once, and have the handler record the job's id in the same transaction as its effect, so a repeat changes nothing. For effects outside my database, I pass the job id as an idempotency key to the provider if it supports one, and otherwise accept a rare duplicate where that is harmless.

**Why count attempts when a job is claimed rather than when it fails?**
Because some failures kill the worker before it can report them. If attempts were counted in the failure handler, a job that crashes its worker would never be counted and would crash workers for ever.

**A database table or a queue service?**
A table while the volume allows it, roughly up to a few thousand jobs a second: jobs are added in the same transaction as the data, and SQL shows me everything. A queue service when the polling load or the volume outgrows the database, or when several teams need it. I keep the outbox either way, so moving between them does not open the dual-write gap.

**How do you know no job was ever lost?**
Enqueueing in the same transaction makes loss unlikely, and I check anyway: a nightly job compares orders from the day before with finished jobs and lists any order missing its confirmation or points. Zero is the expected answer, and a non-zero answer is a bug report.

**How would you scale the workers?**
On the age of the oldest job rather than CPU, since a worker waiting on an email provider uses little CPU while the queue grows. With a ceiling set by the slowest dependency, because beyond its rate limit more workers only add failed calls.

## Exercises

1. Which of these can wait: charging a card, resizing a photo, checking that a username is free?
2. A job sends an email and then records that it was sent. What happens if it crashes in between, and how much does that matter?
3. Jobs arrive at 900 a minute for 20 minutes, then at 300 a minute. Workers finish 600 a minute. What is the largest backlog, when is it clear, and what is the longest wait?
4. A care-card job usually takes 10 seconds, but 45 seconds on a bad day, and the lease is 30 seconds. What happens on a bad day, and what would you change?
5. With `first_delay=10` and `max_attempts=4`, a job fails every time. List the delays and say when it is buried.
6. The nursery sends its newsletter to 80,000 subscribers through the same queue as password-reset emails, with an email provider that accepts 10 messages a second. What goes wrong?

### Answers

**1.** Charging the card cannot wait: the order is only accepted if the payment succeeds, though capturing the money can be deferred after an authorisation. Resizing a photo can wait: show the original or a placeholder for a few seconds. Checking a username cannot wait: the person is choosing a name now and needs the answer before carrying on.

**2.** The job is retried and the email is sent a second time. For a confirmation that is a mild annoyance, and better than the opposite order, where a crash means no email at all. If the provider accepts an idempotency key, pass the job id and the repeat is dropped. For a message where duplicates do harm, such as "your payment failed", the provider's key is essential.

**3.** The backlog grows by 300 a minute to 6,000 after 20 minutes, then shrinks by 300 a minute and is clear 20 minutes later, at minute 40. The longest wait is for a job arriving at minute 20: $6{,}000 / 600 = 10$ minutes.

**4.** After 30 seconds the lease runs out and another worker claims the job while the first is still running. Both make the card; the first worker's `finish` is refused. The work is wasted, and if the handler were not idempotent the customer might get two cards. Either raise the lease above the slowest run, say to 90 seconds, or have the handler call `extend` every 10 seconds while it works.

**5.** Attempt 1 fails, wait 10 s; attempt 2 fails, wait 40 s; attempt 3 fails, wait 160 s; attempt 4 fails and the job is dead. Three waits, 210 seconds in all.

**6.** 80,000 emails at 10 a second take about 2.2 hours. A password reset queued behind them waits that long, and the customer gives up. Give urgent emails their own queue and workers, and share the provider's rate between the two, so the newsletter can never use all of it.

## Summary

A queue lets you reply when the essential work is done and finish the rest shortly after, absorb bursts, and keep going when a dependency is down. Decide what can wait by asking whether the person needs the result now, whether it decides the answer, and whether a later failure has a remedy. Add jobs in the same transaction as the data that causes them. Claim jobs under a lease, count attempts at claim time, and fence every update with the attempt number. Expect every job twice and make handlers idempotent by recording the job id with the effect. Retry transient failures with growing delays, bury permanent ones, and make sure someone reads the dead jobs. Size workers with Little's law, respect the slowest dependency's limit, separate urgent from bulk work, and alarm on the age of the oldest job.
