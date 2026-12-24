# 08. Fair Use Limits

One customer writes a loop with a bug in it and sends your service ten thousand requests a second. Everyone else gets slower. A limit protects the many from the few, and sometimes a customer from their own mistake.

This chapter follows a catalogue service run by a group of 120 public libraries. About 3,000 apps use its API: reading trackers, school library systems, bookshop sites. The libraries' own branch desks use it too, to check books out to people waiting at the counter. The numbers below are illustrative, chosen to be realistic rather than measured.

## What a limit is for

"Rate limiting" covers four different tools, and a real service usually needs more than one.

| Tool | What it counts | Library example |
| --- | --- | --- |
| Rate limit | Requests, or their cost, per second, with some burst allowed | 10 units a second, bursts of 200 |
| Quota | Use over a day or a month | 50,000 units a day on the free plan |
| Concurrency limit | Requests in progress at once | 20 searches running at a time per app |
| Load shedding | Everyone, by importance, when the whole service is full | Free apps refused first |

A rate limit protects the service from one customer's spikes. A quota is about cost and fairness over time, and is usually tied to a price plan. A concurrency limit protects against slow, expensive work, where a modest rate can still tie up many workers. Load shedding protects the service when all customers together are too many, which no per-customer limit can do.

## Decide what is being shared

Limits are only fair if they count the right thing.

- **Who?** An account is usually better than a network address, because a whole office can share one address.
- **What?** A search might cost fifty times more than a profile lookup. Give each action a price and limit the total spent.
- **How much, and over how long?** "Ten a second" and "600 a minute" allow the same total but very different bursts.

For the catalogue, "who" is the app's API key. A school district with 400 pupils' tablets behind one network address is one customer with one key, not 400 suspects. Network addresses are still useful for traffic without a key, such as sign-up and login pages, but with generous limits.

"What" comes from measuring. The scarce resource is database time, so each action's price is roughly its cost in milliseconds:

| Action | Database time | Price |
| --- | --- | --- |
| Look up a book by ISBN | 2 ms | 1 unit |
| Availability across all 120 branches | 10 ms | 5 units |
| Full-text search | 40 ms | 20 units |

Counting requests instead of units would let an app run twenty times more database work than its neighbour for the same allowance, simply by searching instead of looking up.

"How much, and over how long" hides a choice about bursts. A limit of 600 a minute allows all 600 in the first second, sixty times the steady rate of 10 a second. Most services want two numbers: a long-run rate, and a burst size that allows normal bunching, such as an app loading a page with a dozen covers, without allowing a flood.

## Four ways to count

The methods below differ in memory, in accuracy, and in how they treat bursts. Each answers one question: may this request go ahead now?

### Fixed windows

The simplest counter divides time into windows, say each minute on the clock, and counts requests in the current one.

```python
class FixedWindow:
    """At most `limit` requests in each window of `seconds`, counted from the clock's zero."""

    def __init__(self, limit, seconds):
        self.limit, self.seconds = limit, seconds
        self.window, self.count = None, 0

    def allow(self, now):
        window = int(now // self.seconds)
        if window != self.window:
            self.window, self.count = window, 0      # a new window starts empty
        if self.count < self.limit:
            self.count += 1
            return True
        return False
```

`now // self.seconds` numbers the window that `now` falls in, so with 60-second windows, times from 120 to 179.99 are all window 2. When a request arrives in a new window, the count starts again from zero. It needs one counter per customer, and in a shared store the whole thing is one atomic "add one" on a key that expires with the window.

Its weakness sits at the edges. With a limit of 100 a minute, a client can send 100 requests at 12:00:59 and another 100 at 12:01:00. Both windows are within their limit, yet the service took 200 requests in two seconds, twice the intended rate over any minute containing both. Figure 1 shows it. On random traffic arriving at three times the limit, the busiest 60-second stretch held 142 allowed requests.

![Two one-minute windows; 100 requests just before the boundary and 100 just after it are all allowed, making 200 within two seconds](08-window-edge.svg)
<p align="center">Figure 1: Each window is within its limit, but the two seconds around the edge carry twice the intended rate</p>

Fixed windows are fine where edges do not matter, such as a daily quota that resets at midnight.

### A sliding log

The exact answer keeps the time of every allowed request and counts those in the last `seconds`.

```python
from collections import deque


class SlidingLog:
    """Exact: at most `limit` allowed requests in any `seconds`-long stretch ending now."""

    def __init__(self, limit, seconds):
        self.limit, self.seconds = limit, seconds
        self.times = deque()                           # when each allowed request arrived

    def allow(self, now):
        while self.times and self.times[0] <= now - self.seconds:
            self.times.popleft()                       # too old to count
        if len(self.times) < self.limit:
            self.times.append(now)
            return True
        return False
```

The deque holds allowed requests in arrival order, so the oldest are at the front, and trimming stops at the first time still inside the window. Only allowed requests are recorded; a refused one must not use up allowance. With a limit of 3 per 10 seconds, requests at 0, 1 and 2 are allowed, one at 9.9 is refused, and one at 10 is allowed because the request at 0 has just left the window.

It is exact, but it stores one time per allowed request. A daily quota of 50,000 means up to 50,000 stored times for each app, and trimming them costs work on every call. It suits small limits over short windows.

### A sliding counter

A good compromise keeps two counts: the current fixed window's and the previous one's. It assumes the previous window's requests were spread evenly, and counts the share of them that still falls inside a sliding window ending now.

```python
class SlidingCounter:
    """Close to a sliding window, from two counts: this window's and the one before."""

    def __init__(self, limit, seconds):
        self.limit, self.seconds = limit, seconds
        self.window, self.current, self.previous = None, 0, 0

    def allow(self, now):
        window = int(now // self.seconds)
        if window != self.window:
            follows = self.window is not None and window == self.window + 1
            self.previous = self.current if follows else 0
            self.window, self.current = window, 0
        into = now / self.seconds - window             # how far through this window, 0 to 1
        estimate = self.previous * (1 - into) + self.current
        if estimate + 1 <= self.limit:
            self.current += 1
            return True
        return False
```

When a new window begins, the current count becomes the previous one, unless a whole window or more passed with no requests, in which case the past is forgotten. `into` is how far through the current window `now` is. A sliding window ending now covers `1 - into` of the previous window, so the estimate takes that share of the previous count and adds the current count. The request is allowed if counting it keeps the estimate within the limit.

Figure 2 works one example. The limit is 100 a minute. The previous minute allowed 84 requests, this minute has allowed 36 so far, and it is 15 seconds in, a quarter of the way. The sliding minute covers the last three quarters of the previous one, so the estimate is $84 \times 0.75 + 36 = 99$. One more request fits, making 100; the one after is refused.

![A sliding one-minute window covering the last three quarters of the previous window and the first quarter of the current one; 84 times 0.75 plus 36 makes 99](08-sliding-estimate.svg)
<p align="center">Figure 2: The sliding counter counts three quarters of last minute's 84 and all of this minute's 36</p>

The assumption of even spreading is where it can go wrong. If the previous minute's requests all arrived in its last second, the estimate undercounts them, and in the worst case nearly twice the limit can pass in some 60-second stretch. On realistic traffic it is close: on the same random traffic that let the fixed window reach 142, the busiest stretch under the sliding counter held 103. It needs two counters per customer, which makes it a common default for per-minute limits.

### A jar of tokens

Give each customer a jar that holds a fixed number of tokens and refills at a steady rate. Each request takes one out. If the jar is empty, the request is refused.

The size of the jar sets the largest burst, and the refill rate sets the long-term average. There is no need for a timer that tops up millions of jars. Work out the refill when the next request arrives.

### Python
```python
class TokenJar:
    def __init__(self, size, per_second, now=0.0):
        self.size = size
        self.per_second = per_second
        self.tokens = size
        self.updated = now

    def take(self, now, cost=1):
        """Return 0 if allowed, or how many seconds to wait."""
        earned = (now - self.updated) * self.per_second
        self.tokens = min(self.size, self.tokens + earned)
        self.updated = now
        if self.tokens >= cost:
            self.tokens -= cost
            return 0
        return (cost - self.tokens) / self.per_second
```

### TypeScript
```typescript
class TokenJar {
  private tokens: number;
  private updated: number;
  private size: number;
  private perSecond: number;

  constructor(size: number, perSecond: number, now = 0) {
    this.size = size;
    this.perSecond = perSecond;
    this.tokens = size;
    this.updated = now;
  }

  /** Return 0 if allowed, or how many seconds to wait. */
  take(now: number, cost = 1): number {
    const earned = (now - this.updated) * this.perSecond;
    this.tokens = Math.min(this.size, this.tokens + earned);
    this.updated = now;
    if (this.tokens >= cost) {
      this.tokens -= cost;
      return 0;
    }
    return (cost - this.tokens) / this.perSecond;
  }
}
```

Returning the waiting time lets you tell the client when to come back, which is far kinder than a bare refusal.

`take` first adds the tokens earned since the last call, capped at the jar's size, so a quiet customer cannot bank more than one jarful. The `cost` parameter is where prices come in: a search takes 20 tokens, a lookup 1. If the jar lacks enough tokens, nothing is taken, and the answer is how long the missing tokens will take to grow.

Trace a free-plan app whose jar holds 200 units and refills at 10 a second. At 09:00:00 a teacher opens a reading-list page that makes 5 searches and 50 lookups at once: $5 \times 20 + 50 = 150$ units, all allowed, leaving 50. Two seconds later, 20 more units have grown back, so the jar holds 70: three more searches fit, leaving 10, and a fourth is told to wait 1 second. After 19 quiet seconds the jar is full again. The app has a generous burst for real pages and a firm long-run average of 10 units a second, the two numbers the earlier section asked for.

### A leaky bucket

A close relative of the jar is the *leaky bucket*: requests join a queue of fixed size and leave it at a constant rate, like water dripping from a hole. A burst is not refused but delayed, up to the queue's size, and only requests that find the queue full are refused. What comes out is perfectly even.

That suits the other direction of traffic. The libraries send inter-library loan requests to a courier company whose API accepts 5 a second and no bursts at all; a leaky bucket in front of it turns a morning rush of 300 requests into a steady minute of calls instead of 295 errors. For a public API, delaying requests is usually worse than refusing them, because the client's connection is held while it waits. Used as a meter rather than a queue, a leaky bucket gives the same decisions as a token jar.

### The jar as one number

A token jar stores two numbers, the tokens and the time they were counted. It can be stored as one: the moment at which the jar would be full again if nothing more were taken. An empty jar of size 200 refilling at 10 a second is full 20 seconds from now; each token taken pushes that moment 0.1 seconds later. A request is allowed if, after taking its tokens, the moment is no further ahead than a full jar's worth of refill time.

### Python
```python
class FullAt:
    """The token jar kept as one number: the moment it would be full again."""

    def __init__(self, size, per_second, now=0.0):
        self.size = size
        self.step = 1 / per_second                     # seconds for one token to grow back
        self.full_at = now                             # starts full

    def take(self, now, cost=1):
        """Return 0 if allowed, or how many seconds to wait."""
        missing = max(self.full_at - now, 0.0)         # refill still owed, in seconds
        wait = missing - (self.size - cost) * self.step
        if wait > 0:
            return wait
        self.full_at = max(self.full_at, now) + cost * self.step
        return 0
```

### TypeScript
```typescript
/** The token jar kept as one number: the moment it would be full again. */
class FullAt {
  private fullAt: number;
  private readonly size: number;
  private readonly step: number;

  constructor(size: number, perSecond: number, now = 0) {
    this.size = size;
    this.step = 1 / perSecond; // seconds for one token to grow back
    this.fullAt = now; // starts full
  }

  /** Return 0 if allowed, or how many seconds to wait. */
  take(now: number, cost = 1): number {
    const missing = Math.max(this.fullAt - now, 0); // refill still owed, in seconds
    const wait = missing - (this.size - cost) * this.step;
    if (wait > 0) return wait;
    this.fullAt = Math.max(this.fullAt, now) + cost * this.step;
    return 0;
  }
}
```

`missing` is how many seconds of refill the jar still needs, zero if it is already full. The jar then holds `size - missing / step` tokens, so the request fits if `missing` is at most `(size - cost) * step`; the difference is exactly how long to wait. Taking tokens pushes `full_at` later by `cost * step`, starting from now if the jar was full. With `FullAt(3, 1)`, three requests at time 0 are allowed and push `full_at` to 3; a fourth is told to wait 1 second, and at 0.5 the wait is 0.5.

This is a well-known algorithm, first used in telecommunications networks, called GCRA, the *generic cell rate algorithm*. In tests over thousands of random request sequences it makes the same decisions as `TokenJar`, with the same waits. The subtraction is written as `missing - (size - cost) * step` on purpose: an earlier draft computed `max(full_at, now) + cost * step - now - size * step`, which left rounding crumbs such as $3 \times 10^{-16}$ that refused requests a full jar should have allowed. The one-number form matters in the next section, because a single number can be checked and changed by one atomic statement.

### Comparing the methods

| Method | Memory per customer | Accuracy | Notes |
| --- | --- | --- | --- |
| Fixed window | One counter | Up to twice the limit around an edge | Fine for daily quotas |
| Sliding log | One time per allowed request | Exact | Memory grows with the limit |
| Sliding counter | Two counters | Within a few per cent on real traffic | Good default for per-minute limits |
| Token jar | Two numbers | Exact for its rule | Burst and rate set separately |
| Leaky bucket as a queue | A queue | Exact, even output | Delays bursts instead of refusing them |
| Jar as one number | One number | Same as the jar | Best for a shared store |

## Many servers, one jar

If ten servers each keep their own jar, a customer can spend ten times the limit. There are two common answers:

| Approach | Accuracy | Cost |
| --- | --- | --- |
| One shared store holds the jars | Exact | A network call for every request |
| Each server takes a batch of tokens at a time | Slightly loose | A call every so often |

With a shared store, reading the jar and writing it back must be a single step. Otherwise two servers can both see the last token and both spend it. This is the lost update from Chapter 3, Choosing Where Data Lives, and the cure is the same: a conditional update that checks and changes in one statement. SQLite stands in for the shared store here so the code runs anywhere; a production service would use an in-memory key-value store and a script that it runs atomically, but the logic is the same.

```python
import sqlite3


def open_limits(path):
    db = sqlite3.connect(path, isolation_level=None, timeout=10)
    db.execute("create table if not exists full_at (key text primary key, at real not null)")
    return db


def take_shared(db, key, now, size, per_second, cost=1):
    """FullAt in one statement, so servers sharing the table can never both spend the last token."""
    step = 1 / per_second
    db.execute("insert or ignore into full_at (key, at) values (?, ?)", (key, now))
    changed = db.execute(
        "update full_at set at = max(at, :now) + :need "
        "where key = :key and max(at - :now, 0) <= :slack",
        {"key": key, "now": now, "need": cost * step, "slack": (size - cost) * step}).rowcount
    return changed == 1
```

The first statement creates a full jar for a customer seen for the first time; `insert or ignore` does nothing if the row exists. The second is `FullAt.take` as one `update`: its `where` clause is the test "does it fit?", and its `set` clause is the change. If the jar lacks room, no row matches, `rowcount` is 0, and the answer is no. The database applies each update to a row one at a time, so when eight servers race for a jar of 25 tokens, making 320 attempts between them, exactly 25 succeed. Read-then-write code in the servers would let some extras through whenever two of them read the same value.

The cost is a round trip to the store on every request, perhaps half a millisecond, and a store that every request depends on. At 20,000 requests a second that is 20,000 small operations a second, well within one in-memory store's reach, but it adds latency and a new way to fail.

Batches trade a little accuracy for far fewer round trips:

```python
class LocalBatch:
    """One server's small stock of a customer's tokens, taken from the shared table in batches."""

    def __init__(self, db, key, size, per_second, batch=10):
        self.db, self.key = db, key
        self.size, self.per_second, self.batch = size, per_second, batch
        self.left = 0

    def take(self, now):
        if self.left == 0:
            if take_shared(self.db, self.key, now, self.size, self.per_second, self.batch):
                self.left = self.batch
            elif take_shared(self.db, self.key, now, self.size, self.per_second):
                self.left = 1                          # too few for a batch: take one
            else:
                return False
        self.left -= 1
        return True
```

Each server keeps a small local stock per customer. When it runs out, it takes `batch` tokens from the shared jar at once, or a single token if fewer than a batch remain, so the last few are not stranded. With a batch of 10, the store sees one call per ten requests. The looseness is bounded: tokens leave the shared jar only within its limit, so the only extra is what servers hold unspent at the start of a stretch, at most `servers × (batch - 1)`. With 10 servers and batches of 10, a customer whose jar holds 200 might get 290 through in a burst. Figure 3 compares the two arrangements.

![Left: three servers each call a shared store on every request. Right: three servers each hold a small batch of tokens and call the store only when it runs out](08-shared-limits.svg)
<p align="center">Figure 3: Exact limits with a call per request, or slightly loose limits with a call per batch</p>

A third option avoids sharing altogether: send each customer's requests to the same server, by hashing the API key as Chapter 6, Splitting and Copying, describes, and keep exact jars in that server's memory. It is cheap and exact until servers are added or removed, when customers move and their jars start full again, and until one huge customer needs more than one server.

## If the limiter itself breaks

Suppose the shared store is down. You can let everything through, which risks overload, or refuse everything, which turns a small failure into a complete one. For most products, let requests through and fall back to a rough limit on each server. For something like login attempts, be stricter.

The rough limit is the customer's limit divided by the number of servers, with some slack because load balancers never split traffic perfectly. With 10 servers and a limit of 100 a second, a local limit of 20 a second on each lets a customer reach at most 200, twice the limit but nowhere near the ten thousand of a runaway loop. Give the call to the store a short time limit, a few milliseconds, and a circuit breaker, as Chapter 7, When Things Fail, describes, so a slow store does not slow every request.

| Action | If the limiter is down | Why |
| --- | --- | --- |
| Catalogue lookups and searches | Allow, with local limits | A short period of loose limits costs little |
| Login attempts | Strict local limits; refuse beyond them | Loose limits invite password guessing |
| Bulk exports on the paid plan | Refuse with 503 and `Retry-After` | Expensive and easily postponed |

## When everyone is too many

Per-customer limits protect against one customer. They do nothing when all customers together exceed what the service can do, as on the first day of a school term, when every school's system refreshes its reading lists at 09:00. Then the service must choose what to drop, and it should drop the least important work first, cheaply, before doing any of it.

The libraries rank their traffic in three classes: branch desks checking books out to someone at the counter come first, paid apps second, free apps third. The shedder counts requests in progress and admits each class only up to its own share of capacity:

```python
import threading


class Shedder:
    """Admits work by priority as the server fills: the least important is turned away first."""

    def __init__(self, capacity, shares=(1.0, 0.9, 0.7)):
        self.capacity = capacity
        self.shares = shares        # priority 0 may fill the server; 1 up to 90%; 2 up to 70%
        self.busy = 0
        self.lock = threading.Lock()

    def admit(self, priority):
        with self.lock:
            if self.busy < self.capacity * self.shares[priority]:
                self.busy += 1
                return True
            return False

    def done(self):
        with self.lock:
            self.busy -= 1
```

Each request calls `admit` with its class before doing any work and `done` when it finishes. Free apps are admitted only while fewer than 70% of places are busy, paid apps up to 90%, and branch desks up to 100%. When the server fills, free apps are turned away first, and the last 10% is always kept for the counter, as Figure 4 shows. The lock keeps the check and the increment together across threads.

![A bar of 100 places: free apps admitted up to 70, paid apps up to 90, branch desks up to 100](08-shedding.svg)
<p align="center">Figure 4: As the server fills, each class meets its own ceiling; the last places are kept for the most important work</p>

Counting requests in progress, rather than requests per second, adapts by itself. By Little's law, from Chapter 2, Rough Numbers, the number in progress is the arrival rate times the time each takes. If the database slows from 20 ms to 60 ms per request, the same arrivals fill three times as many places, and shedding starts on its own, at exactly the moment the service is struggling. Capacity is set from measurement: if one server serves best with about 200 requests in progress, that is its capacity. Some services adjust it continually, raising it slowly while response times stay low and cutting it sharply when they rise.

The same counting works per customer, as a *concurrency limit*. Searches average 40 ms, but some take 2 seconds. An app sending 50 searches a second that each take 2 seconds holds 100 database connections at once, by Little's law, while staying within a rate limit of 50 a second. A limit of 20 searches in progress per API key caps that, however slow the searches become. It is the bulkhead from Chapter 7, kept per customer.

A refusal must be cheap, or shedding does not help: decide from the API key and the class before parsing the request body or touching the database, and answer 503 with a `Retry-After`. This is also the answer to giving paying customers priority. Their limits are larger, and under overload they are shed later, but they are still shed before the work that keeps the libraries' counters running.

## Tell people

Publish the limits, include the remaining allowance in each response, and show usage in the account page. A limit that nobody knows about looks like an outage.

A refusal should say who is over, by how much, and when to come back:

```text
HTTP/1.1 429 Too Many Requests
Retry-After: 2
X-RateLimit-Limit: 200
X-RateLimit-Remaining: 2

{"error": "rate_limited",
 "detail": "A search costs 20 units and 2 are left; 18 more grow back in 1.8 seconds.",
 "retry_after_seconds": 2}
```

429 Too Many Requests means "you are over your limit"; 503 Service Unavailable means "we are overloaded", which is what shedding should send. `Retry-After` is in whole seconds, so round the jar's wait up: 1.8 seconds becomes 2. The `X-RateLimit-` headers are a widely copied convention rather than a standard, and a newer draft standard defines similar `RateLimit` fields; whichever you choose, send them on every response, not only refusals, so well-behaved clients can slow down before they hit the wall.

Good clients wait as told, with the jittered backoff from Chapter 7, and spread their own work. Some will not, so a client that keeps hammering after a 429 can be given a growing penalty, or be briefly refused before the jar is even checked. For quotas, warn by email at 80% of the month's allowance, and show a graph of use by day in the account page; most "your service is broken" emails about limits are really "I did not know about the limit".

## Quotas, plans and bills

Rate limits protect the service second by second; quotas shape use over a month, and they are where limits meet money. The free plan's 50,000 units a day is a fixed-window counter per key per day, and here the window edge does no harm. Say when the day ends, such as midnight UTC, because customers in other time zones will otherwise guess.

Paid plans raise the question of what happens at 100%. Some customers want a hard stop; others want to keep going and pay for the extra. Let them choose, and protect them from their own mistakes either way. A loop with a bug that sends 10,000 requests a second for a weekend makes about 1.7 billion requests. At an illustrative £0.10 per thousand, that is a bill of about £170,000 that nobody intended. A monthly spending cap, set by the customer, with emails at 50%, 80% and 100%, turns that weekend into a short outage for one app and an awkward Monday, rather than a dispute.

## Limits against abuse

Some limits defend against people, not mistakes. Login is the clearest case. Limit failed attempts per account, so one password cannot be guessed at speed, and per network address, so one machine cannot try many accounts. Avoid hard lockouts after a few failures: they let an attacker lock any member out of their account at will. Growing delays work better, such as one second after the fifth failure, doubling each time, together with a challenge such as a code sent by email.

Attackers who try leaked passwords from other sites spread their attempts thinly, across thousands of accounts and addresses, so no single limit is reached. The defence is a limit on the whole system's rate of failed logins: if failures jump from 50 a minute to 5,000, demand a challenge from everyone for a while. Scrapers that create many free keys meet a limit on sign-ups per address per day, and higher plans that require a verified payment method.

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| A whole school is blocked by a network-address limit | Many keys behind one address all refused | Limit by API key; keep address limits generous |
| A race lets extra requests through | Allowed counts above the limit in logs | Check and change in one atomic step |
| The limiter's store is down and everything is refused | Errors from the limiter; total refusals | Fail open with local limits; time limit and breaker |
| Clients retry at once after a 429 | Refusals climb, from the same keys | `Retry-After`; documented backoff; growing penalties |
| Expensive actions counted as cheap | Database busy, request counts normal | Price actions by cost |
| Load spikes at the top of each minute | A sawtooth in request rates | Sliding counter or jar instead of fixed windows |

## How it changes as you grow

| Stage | How limits work |
| --- | --- |
| One server | A jar per key in memory; 429 with `Retry-After` |
| A few servers | Jars in a shared store with atomic updates, or batches; local limits if the store fails |
| Many servers in several regions | Batches per region, quotas reconciled in the background, shedding by priority, capacity adjusted from response times |

## What to say in an interview

Name what is limited and why: "per API key, priced by database cost, with a jar of 200 units refilling at 10 a second for the free plan". Say where the check happens: at the edge, before any expensive work. Say how servers share state and what happens when the store fails: an atomic update in a shared store, local limits if it is down. Then separate per-customer limits from protecting the whole service: shedding by priority for when everyone together is too many. Finish with what the client sees: 429 with `Retry-After`, and remaining allowance on every response.

## Questions an interviewer may ask you

**Token jar or sliding window?**
A jar separates burst size from long-run rate, which matches how real clients behave, and it stores one or two numbers per customer. A sliding counter is the natural fit when the limit is stated as "N per minute" and customers expect exactly that. A fixed window is fine for daily quotas. The sliding log is exact but its memory grows with the limit.

**Where should the limiter sit?**
As early as possible, so refused requests cost almost nothing: at the gateway, keyed by API key. Expensive actions may need a second, finer limit inside the service that knows their real cost, such as a concurrency limit on searches. Clients benefit from limiting themselves too, so they never meet the server's limit in normal use.

**How do you limit across several data centres?**
Exact global limits would need a cross-region round trip on every request, tens of milliseconds, which is rarely worth it. Give each region a share of each customer's allowance, take tokens locally in batches, and rebalance the shares every few seconds from recent use. The limit is slightly loose for a few seconds, and nobody notices. Monthly quotas can be added up in the background, since an hour's delay does not matter.

**A customer says they are being refused while under their limit. What do you check?**
That the count is per key, not per address shared with others. That their requests are priced as they think: twenty searches use 400 units, not 20. That their client's retries are not counting against them. That fixed windows or clock differences between servers are not making edges unfair. The response headers and a per-key usage graph answer most of these quickly.

**How would you test a rate limiter?**
With an injected clock, so tests set the time rather than sleep. Compare its decisions with a slow, obviously correct version, such as counting every allowed request in the window, over many random request sequences. Race many threads or processes against one shared jar and check that exactly the jar's size gets through. Turn the shared store off and check that local limits take over. And load-test the refusal path, to confirm that a refused request really costs almost nothing.

## Exercises

1. A jar holds 20 tokens and refills at 5 per second. A client sends 30 requests at once. How many succeed, and when could the 30th go through?
2. How would you give paying customers priority when the whole service is overloaded?
3. With a fixed window of 100 requests a minute, what is the most a client can send in any two seconds?
4. A sliding counter has a limit of 100 a minute. The previous minute allowed 90; this one has allowed 30, and it is 20 seconds in. How many more requests are allowed right now?
5. The shared store is down. A customer's limit is 100 a second and there are 10 servers. What local limit would you set on each server, and what is the most the customer can then get?
6. A bookshop site shows 24 books per page with each one's availability, and serves 3 pages a second. How many units a second does it need, and what could the libraries offer to make this cheaper for everyone?

### Answers

**1.** Twenty succeed at once and empty the jar. The 21st is told to wait 0.2 seconds, the time one token takes to grow. If every refused request comes back exactly when told, one more succeeds every 0.2 seconds, and the 30th goes through after $10 \times 0.2 = 2$ seconds.

**2.** Give each class its own ceiling on the requests in progress, as the shedder does: free plans admitted up to 70% of capacity, paid plans up to 90%, and the most important internal work up to 100%. Paying customers are then turned away later than free ones, and only after the free ones. Combine this with larger per-customer limits for paid plans.

**3.** 200: the full 100 in the last second of one window and another 100 in the first second of the next.

**4.** 20 seconds is a third of the way, so the sliding minute covers two thirds of the previous one: $90 \times \tfrac{2}{3} + 30 = 90$. Each request adds one, so 10 more fit right now, bringing the estimate to 100, and then requests are refused until the estimate falls.

**5.** About 20 a second on each server: the limit divided by the servers, doubled to allow for uneven balancing. The customer can then get at most 200 a second, twice the limit, which is loose but safe; the alternative, refusing everything, would turn a limiter failure into an outage.

**6.** $24 \times 5 \times 3 = 360$ units a second, far beyond the free plan's 10 and even the paid plan's 200. But one database query can check 24 books nearly as cheaply as one. Offer a batch availability call, priced by its real cost, perhaps 15 units for up to 50 books, and the same pages cost 45 units a second. Prices shape behaviour: price by real cost, and clients will find the cheap way to do what they need.

## Summary

Limits keep one customer's mistake from becoming everyone's problem. Decide who is counted, usually the API key; what is counted, priced by real cost; and over what time, with a burst size and a long-run rate. Fixed windows are simple but allow double bursts at their edges; sliding logs are exact but costly; sliding counters are a good approximation; token jars separate burst from rate, and fit in one number, which makes them easy to share. Across servers, check and change in one atomic step, or take tokens in batches, and fall back to local limits if the shared store fails. When all customers together are too many, shed the least important work first, cheaply. Finally, tell people: publish the limits, answer with 429 and `Retry-After`, and show the remaining allowance on every response.
