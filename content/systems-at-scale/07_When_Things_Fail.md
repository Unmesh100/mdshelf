# 07. When Things Fail

With enough machines, something is always broken. A good design does not prevent every failure. It decides in advance what each one will look like to the user.

This chapter follows a regional bus company's app. Its journey page shows a route's timetable, where the buses are now, the fares, and offers from cafés near the stops. Its ticket page sells day tickets by card. Behind them sit a timetable service, a live-positions service, a fares service, a partner's offers service and an outside card-payment provider, and each will fail at some point. The numbers for the bus company are illustrative, chosen to be realistic rather than measured.

## What failure looks like

Failures come in several shapes, and each calls for a different defence.

| Kind | What the caller sees | First defence |
| --- | --- | --- |
| A process or machine stops | Refused connections, quickly | Several copies; retry on another |
| A dependency becomes slow | Nothing, for a long time | A time limit on every call |
| A service is overloaded | Slow answers, then errors | Backing off; shedding load (Chapter 8, Fair Use Limits) |
| One machine of many is ill | A small share of calls fail or crawl | Health checks; retries that go elsewhere |
| A bad release or configuration | Errors from a known minute | Release to a small share first; fast rollback |
| The network splits | Some machines cannot reach others | Time limits; copies on both sides (Chapter 6, Splitting and Copying) |

Two lessons hide in this table. Slowness is the hardest case: a crashed process announces itself in milliseconds, while a slow one holds your threads and connections as you wait. And from the caller's side, most failures look like either an error or silence. Silence is ambiguous. When a payment call times out, the caller cannot tell whether the card was charged and the answer lost, or the request never arrived.

Experience across the industry adds a third lesson: most serious outages start with a change someone made, such as a release, a configuration push or an expired certificate, not with failed hardware. The end of the chapter deals with that.

## Always set a time limit

A call without a time limit can wait forever, and while it waits it holds a connection. When a dependency becomes slow, those held connections pile up until the healthy parts of your service cannot work either. Slow is often worse than down.

Chapter 2, Rough Numbers, traced this with Little's law: requests in progress equal the arrival rate times the time each takes. If the journey service handles 300 requests a second and a 50 ms call starts taking 5 seconds, the requests waiting on it rise from 15 to 1,500. No pool is that large, so new requests queue and fail, including ones that never needed the slow dependency.

A time limit should be a little longer than the dependency takes when healthy, so it fires only when something is wrong, and shorter than the caller can afford to wait. A good starting point is the healthy 99.9th percentile plus a margin:

| Dependency | p99 | p99.9 | Time limit |
| --- | --- | --- | --- |
| Timetable (essential) | 90 ms | 200 ms | 300 ms |
| Live positions (optional) | 250 ms | 600 ms | 400 ms |
| Fares | 60 ms | 150 ms | 250 ms |
| Café offers (optional, slow) | 900 ms | 3 s | 300 ms |
| Card payment (the rider waits) | 3 s | 8 s | 10 s |

The optional rows show that a limit is a product decision too. Live positions at 400 ms abandon about 0.3% of healthy calls, and offers at 300 ms abandon a few per cent; in both cases the page shows something else, and a café discount never slows down a timetable. Limits that are too short cause their own failures: a call cut off just before it would have finished wastes the work, and a retry does it twice.

Most clients have two limits: a *connect* limit for setting up the connection, which can be short, perhaps 100 ms inside one data centre, and a *response* limit for the answer. Set both; a library's default is often "forever" for one of them.

### Deadlines, not just time limits

If the rider's app gives up after 2 seconds, there is no point in starting a 300 ms timetable call after 1.9 seconds have gone. A *deadline* is one moment by which the whole request must be finished, set where the request enters and shared by every call it makes. Each call gets the smaller of its own limit and what is left.

```python
import time


class Deadline:
    """The moment by which a whole request must be finished, shared by every call it makes."""

    def __init__(self, seconds, clock=time.monotonic):
        self.clock = clock
        self.expires_at = clock() + seconds

    def remaining(self):
        return max(0.0, self.expires_at - self.clock())

    def expired(self):
        return self.remaining() == 0.0

    def budget(self, call_limit, keep=0.0):
        """Time to allow one call: its own limit, or what is left after keeping some back, if less."""
        return max(0.0, min(call_limit, self.remaining() - keep))
```

The deadline stores an absolute moment, so every part of the request measures against the same point. It reads `time.monotonic`, a clock that only moves forward, rather than the wall clock, which jumps when the machine corrects its time; the clock is a parameter so tests can move time by hand. `budget` returns the smaller of a call's own limit and the time left after keeping some back for the caller's remaining work, such as rendering, and never less than zero.

A deadline must cross the network too. The journey service sends the time left, in a header such as `x-time-left-ms: 280`, and the timetable service starts its own `Deadline(0.28)`. It sends the remaining time, not the absolute moment, because two machines' clocks can disagree by more than the whole budget. A service that receives a request with no time left should not start it: its caller has gone. That rule matters a great deal later in this chapter.

Here is one request through the journey service. It spent 1.6 of its 2 seconds queued at a busy gateway, so it arrives with 400 ms left; 100 ms is kept for rendering. The calls run one after another to keep the trace simple.

| Step | Clock | Left | Budget | Outcome |
| --- | --- | --- | --- | --- |
| Timetable | 0 ms | 400 ms | min(300, 300) = 300 ms | Answers at 80 ms |
| Live positions | 80 ms | 320 ms | min(400, 220) = 220 ms | Gives up at 300 ms |
| Fares | 300 ms | 100 ms | min(250, 0) = 0 ms | Skipped; cached fare table used |
| Render | 300 ms | 100 ms | | Page sent at 340 ms |

![A request arrives with 400 ms left; the timetable call answers, the live-positions call is cut short by the deadline, and the fares call is skipped so the page leaves in time](07-deadline.svg)
<p align="center">Figure 1: Every call fits inside one deadline; the last call is skipped rather than started too late</p>

Without the deadline, the live-positions call would have had its full 400 ms, and even with a quick fare lookup the page would have left at about 535 ms, after the app had stopped listening.

### Hedging slow reads

A related trick deals with calls that are only occasionally slow. Chapter 2 showed that a page making many calls waits for the slowest. If a read is safe to repeat, the caller can wait until the dependency's p95 time has passed and then send a second copy to another machine, taking whichever answer comes first. This *hedged request* cuts the slow end sharply for about 5% more calls, since only one call in twenty is still running at the p95. Never hedge a request that changes something, and stop hedging when the dependency is overloaded.

## Retry politely

Many failures last a moment, so trying again makes sense. But if every client retries at once, they can keep a struggling service on its knees. Three habits prevent that:

1. Wait longer after each failure.
2. Add randomness, so clients do not return in step.
3. Stop after a few attempts.

First, decide whether a failure is worth retrying at all:

| What happened | Retry? |
| --- | --- |
| Connection refused before anything was sent | Yes: the request never arrived |
| No answer within the time limit | Only if the request is safe to repeat |
| 503 Unavailable, or 429 Too Many Requests | Yes, after a wait, never before any `Retry-After` it gives |
| 500 Internal Server Error | At most once, if safe: often a bug that fails again |
| 400, 401, 403, 404, 409 | No: the request is wrong, unauthorised or out of date |

### Python
```python
import random

def wait_times(attempts, base=0.1, cap=5.0, rng=random.random):
    """Seconds to wait before each retry: a random part of a doubling limit."""
    return [rng() * min(cap, base * 2 ** n) for n in range(attempts)]
```

### TypeScript
```typescript
/** Seconds to wait before each retry: a random part of a doubling limit. */
function waitTimes(attempts: number, base = 0.1, cap = 5, rng: () => number = Math.random): number[] {
  return Array.from({ length: attempts }, (_, n) => rng() * Math.min(cap, base * 2 ** n));
}
```

The limit for retry `n` is `base * 2 ** n`, never more than `cap`: 0.1, 0.2, 0.4, 0.8 seconds and so on. The actual wait is a random fraction of that limit. This is *exponential backoff with full jitter*. With `rng=lambda: 1` you see the limits themselves: eight retries give 0.1, 0.2, 0.4, 0.8, 1.6, 3.2, 5 and 5 seconds.

The randomness matters most for a crowd. Suppose the timetable service restarts and 1,000 callers fail at the same instant:

| Strategy | Waits before retries 1 to 4 | What 1,000 callers do |
| --- | --- | --- |
| Fixed | 100 ms each | A wave of 1,000 every 100 ms |
| Doubling | 100, 200, 400, 800 ms | Waves of 1,000, further apart |
| Doubling, full jitter | Random up to 100, 200, 400, 800 ms | First retries spread over 100 ms: about 10 a millisecond |

A service that takes 2,000 requests a second copes easily with 10 a millisecond. It may fall over again under 1,000 in one millisecond, and then everyone fails together again. Jitter breaks the lockstep.

The longest wait is the sum of the limits: for five retries, $0.1 + 0.2 + 0.4 + 0.8 + 1.6 = 3.1$ seconds, and half that on average. A retry loop should also check the deadline before each wait, and give up at once if the wait would use up the time left.

### Retry in one layer only

Retry in one layer only. If three layers each make three attempts, one click can turn into 27 calls at the bottom. In general $L$ layers of $A$ attempts make $A^L$; four layers of three make 81, all arriving while the bottom layer is failing. Retry in the layer nearest the failure that knows whether the request is safe to repeat, and let every other layer pass the failure up.

### A budget for retries

Backoff spaces retries out, but in a long outage it does not reduce how many there are: with three retries, 1,000 requests a second become 4,000 calls a second to a dependency that is already down. A *retry budget* caps retries as a share of the calls that succeed.

```python
class RetryBudget:
    """One retry is allowed for every `earn_every` calls that succeed, with a few saved up."""

    def __init__(self, earn_every=10, most=10):
        self.earn_every = earn_every        # successes that pay for one retry
        self.most = most                    # retries that may be saved up; at least 1
        self.credit = most * earn_every     # counted in successes, so the sums stay exact

    def succeeded(self):
        self.credit = min(self.most * self.earn_every, self.credit + 1)

    def may_retry(self):
        if self.credit >= self.earn_every:
            self.credit -= self.earn_every
            return True
        return False
```

Each success adds one to `credit` and each retry costs `earn_every`, so retries never exceed a tenth of successes plus the few saved up. Counting whole successes, rather than adding 0.1 each time, avoids a trap: ten additions of 0.1 make 0.9999999999999999, which is less than one. In normal times, with 1% of calls failing, the budget is never reached. In a total outage nothing succeeds, so nothing is earned: the saved retries are spent, and then each request makes one call. The dependency sees 1,000 calls a second, not 4,000. A budget is a small token jar, the structure Chapter 8 builds on.

### How retries keep a service down

Retries can do worse than add load: they can keep a service down after whatever broke it has been fixed. This is a *metastable failure*, one that sustains itself after its trigger has gone.

The model below shows the mechanism with deliberately simple rules. A request must be answered within the second it was sent, or its client gives up and, with retries left, sends it again the next second. The server works through its queue oldest first, stops completely for a few seconds, then comes back at full capacity.

```python
from collections import deque


def storm(seconds=60, new=800.0, capacity=1000.0, outage=(5, 10), retries=3,
          drop_expired=False, retry_share=None):
    """Answers per second from a service that stops during `outage`, then restarts."""
    queue = deque()                     # [second sent, requests] waiting at the server
    failed = [0.0] * (retries + 1)      # failed[k]: last second's failures on attempt k + 1
    answered_per_second = []
    for now in range(seconds):
        sending = [new] + failed[:retries]          # sending[k] is attempt k + 1
        again = sum(sending[1:])
        if retry_share is not None and again > retry_share * new:
            scale = retry_share * new / again       # a retry budget
            sending = [sending[0]] + [n * scale for n in sending[1:]]
        total = sum(sending)
        queue.append([now, total])
        free = capacity if not outage[0] <= now < outage[1] else 0.0
        answered = 0.0
        while queue and free > 0:
            sent, waiting = queue[0]
            if sent < now and drop_expired:         # its client has gone: skip it, at no cost
                queue.popleft()
                continue
            done = min(waiting, free)
            free -= done
            if sent == now:
                answered += done                    # answered in time
            if done == waiting:
                queue.popleft()
            else:
                queue[0][1] = waiting - done
        share_failed = 1 - answered / total
        failed = [n * share_failed for n in sending]
        answered_per_second.append(answered)
    return answered_per_second
```

Each second, clients send the new requests plus last second's failures that have attempts left; failures on the last attempt drop off the end of `sending`. `retry_share` caps retries at a share of new requests, as a budget would. The server spends its capacity from the front of the queue. Work on a batch from an earlier second is wasted, because those clients have gone; with `drop_expired`, the server skips such batches for free, as a server that checks deadlines can. Only this second's batch counts as answered.

With 800 new requests a second, a capacity of 1,000, and a stop from second 5 to second 10:

| Clients retry | Server | Back to normal |
| --- | --- | --- |
| Never | Oldest first | Second 29, after 16 seconds with no answers |
| Up to 3 times | Oldest first | Never |
| Up to 3 times, budget of 10% | Oldest first | Second 46 |
| Up to 3 times | Drops expired work | Second 17, at full capacity from second 10 |
| Up to 3 times, budget of 10% | Drops expired work | Second 11 |

Even with no retries, the five-second stop leaves 4,000 requests queued. The queue shrinks by only 200 a second, the gap between capacity and arrivals, so the server spends 16 seconds answering clients who have gone. With retries, every request fails and is sent four times: 3,200 a second against a capacity of 1,000. The queue grows forever, and the service never recovers, though nothing is wrong with it any more.

The rule is short. Once everything fails, the load is $\text{new} \times (1 + \text{retries})$; if that reaches the capacity, the failure feeds itself. At 80% busy, one retry is enough. Running the model over a grid of loads and retry counts matches the rule exactly. The budget alone helps less than you might hope, because it does nothing about the stale queue. The real fix is dropping work whose caller has gone, which passing deadlines makes possible; with a budget too, recovery is immediate. Real systems are messier, since clients have different limits and people give up, but outages that "only ended when we blocked all traffic for a minute" are usually this. Refusing excess work cheaply at the door also helps; Chapter 8 covers that.

## Only repeat what is safe to repeat

Reading twice is harmless. Paying twice is not. When a payment call times out, you do not know whether it worked. An operation that has the same effect however many times it is applied is *idempotent*.

| Operation | Safe to repeat? | Made safe by |
| --- | --- | --- |
| Read a timetable; set home stop to "Mill Lane" | Yes | |
| Delete saved journey 51 | Yes, if "already gone" counts as done | |
| Add a saved journey | No: makes two | An id chosen by the app |
| Add 50 loyalty points | No: adds 100 | Recording the job's id with the change (Chapter 5, Work That Can Wait) |
| Charge £6.50 for a day ticket | No: charges twice | A request key, passed on to the provider |

Let the client attach a unique key to each intended payment, and have the server return the first result for any repeat of that key. This *idempotency key*, called a request key below, is made at random by the app when the rider taps "Buy", and sent with every retry. The ticket service stores each key with a fingerprint of the request, its state and, once finished, its answer. It passes the same key to the card provider, which also deduplicates by key.

```python
import hashlib
import json


class KeyReused(Exception):
    """The same request key arrived with a different request."""


class StillRunning(Exception):
    """The first request with this key has not finished; ask again shortly."""


SCHEMA = """
create table if not exists request_keys (
    key text primary key, fingerprint text not null, started_at real not null,
    state text not null check (state in ('started', 'done')), response text);
create table if not exists tickets (
    id integer primary key, rider text not null, price integer not null,
    payment text not null unique);
"""


class TicketDesk:
    """Sells bus tickets. Any repeat of a request key gets the first request's answer."""

    def __init__(self, db, provider, lease=30.0):
        self.db = db                    # sqlite3, opened with isolation_level=None
        self.provider = provider        # provider.charge(key, pence) -> payment id; repeats are safe
        self.lease = lease              # how long a started request may go quiet before a takeover
        db.executescript(SCHEMA)

    def buy(self, key, body, now):
        print_ = hashlib.sha256(json.dumps(body, sort_keys=True).encode()).hexdigest()
        with self._transaction():
            row = self.db.execute("select fingerprint, state, started_at, response "
                                  "from request_keys where key = ?", (key,)).fetchone()
            if row is None:
                self.db.execute("insert into request_keys values (?, ?, ?, 'started', null)",
                                (key, print_, now))
            elif row[0] != print_:
                raise KeyReused(key)
            elif row[1] == "done":
                return json.loads(row[3])
            elif now - row[2] < self.lease:
                raise StillRunning(key)
            else:                       # the first attempt went quiet, perhaps it crashed
                self.db.execute("update request_keys set started_at = ? where key = ?", (now, key))
        try:
            payment = self.provider.charge(key, body["price"])
        except Exception:
            self.db.execute("delete from request_keys where key = ? and state = 'started'", (key,))
            raise                       # outcome unknown: the client retries with the same key
        with self._transaction():
            ticket = self.db.execute("insert into tickets (rider, price, payment) values (?, ?, ?)",
                                     (body["rider"], body["price"], payment)).lastrowid
            answer = {"ticket": ticket, "payment": payment}
            self.db.execute("update request_keys set state = 'done', response = ? where key = ?",
                            (json.dumps(answer), key))
        return answer

    def _transaction(self):
        db = self.db

        class Transaction:
            def __enter__(self):
                db.execute("begin immediate")       # take the write lock now

            def __exit__(self, kind, error, trace):
                db.execute("rollback" if kind else "commit")

        return Transaction()
```

A purchase has three steps, shaped around what can go wrong between them.

**Claim the key.** The first transaction takes the write lock at the start, so two copies of a request arriving together cannot both claim it. A new key is recorded as `started`. A known key with a different fingerprint means the client reused a key for another purchase, a bug, and `KeyReused` says so; an API would answer 422. The fingerprint hashes the request with its fields sorted, so field order does not matter. A `done` key returns its stored answer, and nothing else happens. A recent `started` key means the first request is still running, so `StillRunning` asks the client to try again shortly, a 409. A `started` key quiet for longer than the lease probably belongs to a process that crashed, so this request takes over.

**Charge the card**, with the same key. If the call fails without a definite answer, the claim is deleted so the client's retry can start at once. That is safe only because the provider deduplicates: if the first charge went through, the retry gets the same payment id rather than a second charge.

**Record the result.** The ticket and the key's answer are written in one transaction, so neither can exist without the other. The `unique` constraint on `payment` adds a second guard: one payment never makes two tickets.

Figure 2 follows the case that motivated all this: the provider charges the card, but its answer is lost, and the retry with the same key gets a ticket without a second charge.

![The app sends a purchase with key K; the provider charges but the answer is lost; the ticket service returns an error; the app retries with K; the provider returns the same payment and the ticket is recorded](07-request-key.svg)
<p align="center">Figure 2: A lost answer, a retry with the same key, and exactly one charge</p>

The app must make the key when the rider decides to buy; a key made inside the retry loop protects nothing. Keys need to live only as long as a retry is plausible, a day to a week: at an illustrative 200,000 tickets a day and 1 KB a key, a week is 1.4 GB. One gap remains. If the provider charges and the client never retries, the rider has paid with no ticket. A nightly *reconciliation* job compares the provider's charges, which carry the keys, with the tickets, and issues or refunds the difference. Anything that moves money needs one.

## Stop calling for a while

If a dependency has failed for the last twenty calls, the next one will probably fail too. A circuit breaker notices this and fails immediately for a short period, then lets one trial call through. Users get a quick answer, and the dependency gets time to recover.

Figure 3 shows its three states. *Closed* is normal: calls go through and failures are counted. *Open*: calls fail at once, without touching the dependency. After a cooling-off period it becomes *half-open* and lets one trial call through; success closes it, failure reopens it.

![Three states: closed passes calls and counts failures; after five failures in a row it opens and fails fast; after the cool-off it lets one trial through; a good trial closes it, a failed one reopens it](07-breaker.svg)
<p align="center">Figure 3: The circuit breaker's three states</p>

```python
class CircuitBreaker:
    """Fail fast after repeated failures; after a pause, let one trial call through."""

    def __init__(self, failures_to_open=5, cool_off=30.0):
        self.failures_to_open = failures_to_open
        self.cool_off = cool_off
        self.state = "closed"
        self.failures = 0               # failures in a row while closed
        self.since = 0.0                # when it opened, or when the trial call began

    def allow(self, now):
        if self.state == "closed":
            return True
        if now - self.since >= self.cool_off:       # open long enough, or a trial went unanswered
            self.state, self.since = "half-open", now
            return True
        return False

    def record(self, ok, now):
        if self.state == "open":
            return                                  # a late answer to a call made before it opened
        if ok:
            self.state, self.failures = "closed", 0
        elif self.state == "half-open" or self.failures + 1 >= self.failures_to_open:
            self.state, self.since, self.failures = "open", now, 0
        else:
            self.failures += 1
```

The caller asks `allow(now)` before each call and reports with `record(ok, now)`. When not closed, a call is allowed only once `cool_off` has passed since `since`; that call is the trial, and `since` resets, so a trial whose caller never reports back is followed by another after a further cool-off rather than never. A success closes the breaker. A failed trial, or the failure that brings the count to `failures_to_open`, opens it. Answers arriving while open belong to calls made earlier and are ignored, so late failures cannot keep extending the cool-off. Time is passed in, which keeps the class easy to test.

At noon the fares service stops answering. One journey-service instance makes 50 fare calls a second, each with a 250 ms limit, through a breaker with five failures to open and a 30-second cool-off:

| Time | What happens | State |
| --- | --- | --- |
| 12:00:00.330 | The fifth call in a row times out | Open |
| 12:00:00.330 to 12:00:30.330 | About 1,500 calls fail in microseconds; pages use cached fares | Open |
| 12:00:30.340 | The first call after the cool-off is the trial; it times out | Half-open, then open |
| 12:00:50 | The fares service is fixed | Open |
| 12:01:00.600 | The next trial succeeds | Closed |

Each of those 1,500 calls would have held a connection for 250 ms; by Little's law, the breaker freed 12.5 connections on this instance for the whole outage. The recovering fares service got one call each half-minute from it instead of 50 a second. The cost shows too: the service was healthy from 12:00:50, but the instance noticed only at 12:01:00.6. A shorter cool-off notices sooner and probes more often.

| Trigger | Opens when | Watch for |
| --- | --- | --- |
| Failures in a row | 5 consecutive failures | A rare success hides a 90% failure rate |
| Failure rate | Half of the last 10 s of calls failed, with at least 20 calls | Without the minimum, one failed call of one opens it |
| Slow-call rate | Half of the last 10 s of calls were slower than a threshold | The threshold must follow normal latency |

Busy callers usually prefer a rate. Count time-outs, refused connections and 5xx answers as failures, but not 404s, which say the request was wrong. If a dependency is split into shards and one shard fails, use a breaker per shard, or the healthy shards are cut off too. And check the breaker before each retry, so an open breaker stops the retry loop as well.

## Do less instead of nothing

Decide which parts of a page are essential. If recommendations are unavailable, show the product without them. If the exact stock level is unknown, say "check availability". Write these choices down with the product team before the outage, not during it.

| Part | When it fails | What the rider sees |
| --- | --- | --- |
| Timetable (essential) | Last good copy from a cache; timetables change weekly | Times as normal |
| Live positions | Left out | "Live times unavailable, showing scheduled times" |
| Fares | Cached fare table, for display only | "Fares from £2.40" |
| Café offers | Left out | Nothing |
| Card payment | No fallback | "Card payments are down. You can pay the driver." |

Each row is a decision with a cost. Scheduled times may send someone to a stop for a bus that is twenty minutes late, so the page says so plainly. Cached fares might be last week's, so they are shown but never charged. Count every fallback served: one used quietly for weeks hides an outage nobody is fixing. Fallbacks also rot. One never used is never tested, and may turn out during an outage to read a cache switched off months ago, so some teams turn optional dependencies off for a small share of traffic each week. A fallback should be simpler than what it replaces; one that calls another service can fail at the same moment.

![The journey page with the timetable shown normally, a notice that live times are unavailable, fares marked as from the cache, and the offers panel missing](07-degraded-page.svg)
<p align="center">Figure 4: The journey page on a bad day: the essential part intact, the rest marked or missing</p>

Sometimes doing less means taking a risk. If the fraud check on payments is down, failing *closed*, refusing purchases, stops all sales; failing *open*, allowing them, accepts some fraud. The bus company might allow day tickets up to £10 unchecked for an hour, a loss the finance team has agreed to in advance. The wrong answer is the one somebody makes up at three in the morning.

## Contain the damage

The last group of tools keeps one failure from spreading.

### Separate the pools

Give each dependency its own limited set of connections, so one cannot use them all. This is a *bulkhead*, after the walls that divide a ship's hull so that one leak floods one compartment.

```python
import threading


class BulkheadFull(Exception):
    """Every place for this dependency is taken: refuse now rather than queue."""


class Bulkhead:
    """A fixed number of places for calls to one dependency."""

    def __init__(self, places):
        self.places = threading.BoundedSemaphore(places)

    def run(self, call):
        if not self.places.acquire(blocking=False):
            raise BulkheadFull()
        try:
            return call()
        finally:
            self.places.release()
```

A semaphore counts free places. `acquire(blocking=False)` takes one if it can and otherwise refuses at once, because queueing would only move the pile-up elsewhere. The `finally` returns the place however the call ends, so places cannot leak.

Size each bulkhead with Little's law: calls a second times the time limit is how many could wait at once if the dependency used its whole limit every time.

| Dependency | Calls a second × limit | Places |
| --- | --- | --- |
| Timetable | 100 × 0.3 s = 30 | 30 |
| Live positions | 100 × 0.4 s = 40 | 40 |
| Fares | 50 × 0.25 s = 12.5 | 15 |
| Café offers | 100 × 0.3 s = 30 | 10, on purpose |
| Card payment | 5 × 10 s = 50 | 50 |

When offers are slow, most offer calls are refused at once, which is fine for an optional part. The total, 145, fits in a pool of 200 threads with room for the service's own work. Without bulkheads, a slow payment provider could take all 200 and stop timetables being shown.

### Health checks that tell the truth

A load balancer asks each instance whether it is healthy. *Liveness* asks whether the process can work at all; if not, restart it. *Readiness* asks whether it should get traffic now. If readiness depends on a shared database, one database hiccup makes every instance unready at once, and a partial failure becomes total; a liveness check that does the same restarts them all together. Health checks should report the instance's own state; time limits, breakers and fallbacks handle dependencies.

### Roll out slowly

Many outages come from a change, so send new versions to a small share of traffic first, a *canary* release. If the journey service takes 300 requests a second and the canary gets 2%, it sees 7,200 requests in 20 minutes. At a normal error rate of 0.2%, about 14 errors are expected. A broken release failing 2% of requests produces about 144, which is unmistakable; a subtle one at 0.4% produces about 29, which needs more traffic or time to be sure. Make the comparison and the rollback automatic. Keep data changes compatible with both versions, adding a column in one release and relying on it in the next, so a rollback never needs a restore. Treat configuration pushes the same way.

### Practise

Turn something off on a quiet afternoon. A backup that has never been restored is only a hope. On a *game day* the team breaks things on purpose: stop live positions and check the journey page; slow fares to two seconds and watch the breaker open; restore last night's backup and time it. Each exercise usually finds something, such as an alert that never fired or a runbook naming a retired server, and a Tuesday afternoon is the cheapest time to find it.

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| A call with no time limit | Connections in use climb while traffic is flat | Limits everywhere; alert at 80% of a pool |
| Retry storm | Calls to a dependency far exceed user requests | One layer, jitter, a budget |
| Work for callers who have gone | Busy servers, almost no successes | Pass deadlines; drop expired requests |
| Duplicate side effects | Two charges for one ticket | Request keys; nightly reconciliation |
| A breaker that flaps | Its state changes every few seconds | Minimum volume; failure definition; cool-off |
| Health checks spread a failure | All instances unhealthy at once | Check the instance's own state only |
| A fallback that has rotted | It errors the first time it is needed | Exercise fallbacks on a schedule |

## How it changes as you grow

| Stage | What to add |
| --- | --- |
| One server and one database | Time limits on every call; restores that have been tested; a quick rollback |
| A handful of services | Deadlines passed along; retries in one layer with jitter; bulkheads; written fallbacks |
| Hundreds of services, several sites | Breakers per dependency and shard; retry budgets; dropping expired work; automatic canaries; game days; plans for losing a site (Chapter 6) |

## What to say in an interview

For every arrow you draw, say what happens when the call fails: the time limit, whether it is retried, what the user sees, and how you would notice. For example: "The journey service gives the timetable call 300 ms of the request's deadline, retries once with jitter because the read is safe to repeat, falls back to a cached timetable, and counts fallbacks on a dashboard." For anything that changes state, mention idempotency before you are asked. For outside providers, mention a breaker and a fallback.

## Questions an interviewer may ask you

**How do you choose a time limit?**
From the dependency's healthy latency: a little above its p99.9, so it fires only when something is wrong. Then cap it by the request's deadline, and lower it for optional calls where giving up is cheap. Make limits nest: a caller's limit must exceed those of the calls it makes, or it gives up while they are still running.

**Doubling already spreads retries out. Why add randomness?**
Doubling spreads one client's retries over time, but a crowd that failed together still retries together, at 100, 300 and 700 ms, and each wave can knock the recovering service over again. Full jitter spreads a thousand clients' first retries over the whole 100 ms window.

**A payment request timed out. What happens?**
The system does not know whether the charge happened, so it never simply charges again. The client retries with the same key; the service returns the stored answer if it finished, says "still running" if in progress, and otherwise charges with the same key, which the provider deduplicates. Nightly reconciliation catches charges whose client never retried.

**When can a circuit breaker make things worse?**
When it opens for the wrong reasons: counting 404s as failures, opening on one failed call of one at night, or covering a sharded dependency when one shard is ill. When its cool-off keeps users on a fallback long after the dependency has recovered. And when the fallback behind it is worse than an error, such as stale prices at checkout. Use minimum volumes, a careful definition of failure, and a metric on its state.

**A dependency is slow rather than down. What happens?**
Without protection, requests pile up waiting; by Little's law the number in progress grows with the delay until the caller's pools run out and it fails for everyone. With protection, the time limit caps each wait, the bulkhead caps how many wait at once, the breaker stops calling, and the page falls back to cached data. The user gets a slightly worse page instead of an error.

## Exercises

1. The journey page calls four services: timetable, live positions, fares and café offers. Decide for each whether the page can do without it, and what it shows instead.
2. A client retries 5 times with waits of up to 0.1, 0.2, 0.4, 0.8 and 1.6 seconds. What is the longest it can wait in total? With full jitter, what is the average?
3. A gateway, the journey service and the timetable service each make up to 4 attempts. In the worst case, how many calls reach the timetable service for one click?
4. In the `storm` model, a service with a capacity of 1,000 a second gets 300 new requests a second. After a short outage, does it recover if clients retry twice? Three times?
5. A breaker has `failures_to_open=3` and `cool_off=10`. Calls fail at seconds 0, 1 and 2; calls are then attempted at 5, 12, 13 and 25. The call at 12 fails and the one at 25 succeeds. Which are allowed, and what is the final state?

### Answers

**1.** The timetable is essential, but it changes weekly, so a cached copy serves; the page fails only if the cache is empty too. Live positions are optional: show scheduled times with a notice. Fares can come from a cached table for display, never for charging. Offers are simply left out.

**2.** $0.1 + 0.2 + 0.4 + 0.8 + 1.6 = 3.1$ seconds. Each jittered wait averages half its limit, so the average total is 1.55 seconds.

**3.** $4^3 = 64$, arriving while the timetable service is failing. Let only the journey service retry, perhaps twice, with a budget, and have the other layers pass failures up.

**4.** With two retries the load when everything fails is $300 \times 3 = 900$, below capacity, so the queue drains and it recovers. With three it is $1{,}200$, above capacity, so in the model it never does, unless the server drops expired work.

**5.** The failures at 0, 1 and 2 open it, with `since` at 2. At 5, only 3 seconds have passed: refused. At 12: allowed as the trial; it fails and the breaker reopens with `since` at 12. At 13: refused. At 25: allowed as the trial; it succeeds, and the breaker ends closed.

## Summary

At scale, failure is normal, and most of it looks like errors or silence. Put a time limit on every call, and pass a deadline along so no service works for a caller who has gone. Retry only what is worth retrying, in one layer, with exponential backoff, full jitter and a budget, or retries can keep a recovered service down. Make operations that change things safe to repeat with request keys stored beside their results, and reconcile with outside providers. Use circuit breakers to fail fast and give dependencies room. Agree in advance what each page shows when a part is missing. Keep failures contained with separate pools and honest health checks, roll changes out to a small share first, and practise failure on purpose.
