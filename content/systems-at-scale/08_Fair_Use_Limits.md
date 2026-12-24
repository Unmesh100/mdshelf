# 08. Fair Use Limits

One customer writes a loop with a bug in it and sends your service ten thousand requests a second. Everyone else gets slower. A limit protects the many from the few, and sometimes a customer from their own mistake.

This chapter follows a catalogue service run by a group of 120 public libraries. About 3,000 apps use its API: reading trackers, school library systems, bookshop sites. Of these, 2,800 are on a free plan and 200 pay. The libraries' own branch desks use it too, to check books out to people waiting at the counter. On an ordinary weekday the busiest moments bring about 2,400 requests a second. The numbers are illustrative, chosen to be realistic rather than measured, and the other organisations and their troubles are invented as well. What the code prints is not: every result quoted from a simulation came from running the listings beside it.

## How to read this chapter

The mechanism of a limiter fits on a page. Most of the chapter is about the decisions around it: whom to count, what to charge, which numbers to choose, what to do when everyone is within their limit and the service is full all the same.

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| Choosing | From "What a limit is for" to "Promising more than you have" | Decide who is counted, in what unit, and how generous to be |
| Counting | From "Four ways to count" to "If the limiter itself breaks" | Build a limiter, say precisely what it promises, and run it on many servers |
| Sharing | "Dividing what there is" and "When everyone is too many" | Share a shortage fairly, and refuse the right work first |
| Living with it | From "Several limits, one request" to "Limits against abuse" | Refuse people usefully, bill them correctly, and slow down an attacker |
| Judgement | Four case studies, six small limiters, four incidents | See when a limit is the wrong tool |
| Practice | Running, costs, a mock interview, questions, exercises | Introduce limits to a live service, and explain one in forty-five minutes |

For a first reading take "What a limit is for", "Decide what is being shared", "Four ways to count", "Tell people" and one case study. Return for the simulations when you have to choose numbers of your own. If the interview is tomorrow, go to "Failure modes", then the mock interview, then the questions, and do exercises 1, 3, 6 and 8 with a pen.

## What a limit is for

"Rate limiting" covers four different tools, and a real service usually needs more than one.

| Tool | What it counts | Library example |
| --- | --- | --- |
| Rate limit | Requests, or their cost, per second, with some burst allowed | 10 units a second, bursts of 200 |
| Quota | Use over a day or a month | 50,000 units a day on the free plan |
| Concurrency limit | Requests in progress at once | 20 searches running at a time per app |
| Load shedding | Everyone, by importance, when the whole service is full | Free apps refused first |

A rate limit protects the service from one customer's spikes. A quota is about cost and fairness over time, and is usually tied to a price plan. A concurrency limit protects against slow, expensive work, where a modest rate can still tie up many workers. Load shedding protects the service when all customers together are too many, which no per-customer limit can do.

### What one loop does to everybody

How bad is the loop, exactly? The catalogue's database has 32 processor cores. The unit of work in this chapter is 2 ms of one core, about the cost of looking up one book, so flat out the database does $32 / 0.002 = 16{,}000$ units a second. The ordinary peak needs 7,200 of them, which is 45%.

Now the loop starts, with 10,000 lookups a second at one unit each. The total is 17,200, only 7.5% more than the database can do. That sounds like a service running slightly slow. It is not. The work that does not fit waits, and every second another 1,200 units join the line:

| After | Units waiting | Everybody's wait |
| --- | --- | --- |
| 10 seconds | 12,000 | 0.75 s |
| 1 minute | 72,000 | 4.5 s |
| 5 minutes | 360,000 | 22.5 s |

The librarian at the counter waits 22 seconds to check out one book, because one stranger forgot to move a line of code out of a loop. If the loop sends searches instead, which cost 20 units each, it asks for 200,000 units a second, and after ten seconds everybody waits two minutes. The database is working perfectly the whole time. It has no idea that some of the line is nonsense.

Two things follow. A limit does not need to be precise to be useful: holding this app to 10 units a second or to 300 makes no difference to anyone else. And it must act within seconds. An alarm that wakes a person who finds the culprit and blocks the key takes a quarter of an hour on a good night. By then the wait is over a minute in the first case and about three hours in the second.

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

The catalogue's two plans, which the rest of the chapter uses:

| Plan | Steady rate | Largest burst | Longer limit |
| --- | --- | --- | --- |
| Free | 10 units a second | 200 units | 50,000 units a day |
| Paid, £40 a month | 200 units a second | 2,000 units | 5 million units a month included; £0.10 per thousand beyond |

Look at the free plan's daily quota beside its rate. At 10 units a second the quota lasts 5,000 seconds, about 83 minutes. So the rate says how fast an app may run, and the quota says that it may not run all day. Neither could do the other's work. A single number of 0.58 units a second, which is 50,000 a day, would make every page of search results crawl.

### More than one "who"

A key is a good answer until somebody shares it. A company that builds library websites uses one paid key for the 45 small towns that are its customers. One town's site is crawled by a badly behaved robot, and the other 44 stop working. Each of them rings its own librarian, who sees nothing wrong.

The cure is a smaller limit inside the larger one. Ask the company to send an identifier for each site, any opaque text it likes, and give each site at most a quarter of the key's rate. The company keeps one bill. A town in trouble hurts only itself. Notice that the inner identifier is a claim made by the customer about itself, so it may only ever make a limit *tighter*. If sending a new identifier produced a fresh allowance, every loop with a random number in it would have no limit at all.

There can also be more than one thing being shared. The catalogue's cover images come from a separate service with its own capacity, so image requests have their own jar. An app that has used up its searches can still show covers. Give each scarce resource its own count, and do not invent a combined currency for things that run out separately.

## Promising more than you have

Add up the plans. The 2,800 free apps may use 10 units a second each, which is 28,000. The 200 paying apps may use 200 each, which is 40,000. Together the libraries have promised 68,000 units a second, and their database can do 16,000 on its best day. For everyday planning they use 70% of that, 11,200, because response times climb steeply above it, as Chapter 2, Rough Numbers, shows. They have sold what they own six times over.

This is normal. Telephone exchanges, water mains and gym memberships all work this way, because customers do not all turn up together. The useful question is how unlikely "together" is. Suppose the logs show that at a busy moment a free app has a 3% chance of running at its full rate, a paid app has a 15% chance, and the branch desks always need 360 units a second. Then the expected demand is

$$2{,}800 \times 0.03 \times 10 + 200 \times 0.15 \times 200 + 360 = 840 + 6{,}000 + 360 = 7{,}200$$

which is the ordinary peak. The average is safe. What about the unlucky moments? If customers are independent, the number of busy ones follows the binomial distribution, and adding two groups together means combining every possible count of the first with every possible count of the second.

```python
import math


def busy_counts(count, chance):
    """{k: probability that exactly k of `count` independent customers are busy}, leaving out the practically impossible."""
    if chance in (0, 1):
        return {count * chance: 1.0}
    found = {}
    for k in range(count + 1):
        log_ways = math.lgamma(count + 1) - math.lgamma(k + 1) - math.lgamma(count - k + 1)
        p = math.exp(log_ways + k * math.log(chance) + (count - k) * math.log(1 - chance))
        if p > 1e-12:
            found[k] = p
    return found


def overflow_chance(capacity, groups):
    """The chance that all customers together want more than `capacity` units a second.
    groups: (how many, chance that one is busy, whole units a second when busy)."""
    total = {0: 1.0}                                       # units wanted -> probability
    for count, chance, units in groups:
        spread = {}
        for k, p in busy_counts(count, chance).items():
            for wanted, q in total.items():
                spread[wanted + k * units] = spread.get(wanted + k * units, 0.0) + p * q
        total = spread
    return sum(p for wanted, p in total.items() if wanted > capacity)
```

The logarithms are there because "2,800 choose 1,400" has over 800 digits, too many for a floating-point number, while its logarithm is an ordinary one. `overflow_chance(11200, [(2800, 0.03, 10), (200, 0.15, 200), (1, 1, 360)])` answers 0.00011. At a busy moment, one time in 9,000, demand passes the safe level. Nobody would notice.

Now the sales team reports that the paid plan is popular. How many more can be sold on the same machine?

| Paying apps | Expected demand | Above 11,200 | Above 16,000 |
| --- | --- | --- | --- |
| 200 | 7,200 | 0.011% of busy moments | never in practice |
| 240 | 8,400 | 0.76% | never in practice |
| 280 | 9,600 | 9.3% | under 0.001% |
| 320 | 10,800 | 37% | 0.006% |
| 360 | 12,000 | 72% | 0.23% |
| 400 | 13,200 | 92% | 2.8% |

Forty more customers are harmless, and eighty more push demand above the safe level a tenth of the time, while the *average* still looks comfortable at 60% of what the machine can do. Plan with the tail and not with the mean.

The size of each customer matters as much as the number. Suppose marketing would rather raise the paid rate from 200 to 500 units a second, and customers go on using the same amount in total, in shorter and harder bursts: a 6% chance of being busy instead of 15%. The expected demand has not moved at all. The chance of passing 11,200 rises from 0.011% to 1.3%, over a hundred times as much. A few large customers are harder to insure than many small ones, for the same reason that a small village has more variable weather damage than a county.

### The assumption that fails at nine o'clock

All of this rests on one word: independent. On the first morning of the school term it is false. Every school's system refreshes its reading lists at 09:00, so a paid app has a 45% chance of being busy and a free one 10%. Expected demand is 21,160 units a second, and the chance of passing even the full 16,000 is 99.99%.

![Three humps of probability on one axis of units a second. The ordinary peak lies around 7,200, well left of the 11,200 mark; with 280 paying apps it lies around 9,600 and its right side crosses the mark; the first morning of term lies around 21,000, wholly to the right of the 16,000 the database can do](08-oversell.svg)
<p align="center">Figure 1: Demand at a busy moment. More customers move the hump a little; a shared reason to be busy moves it past everything</p>

Look at Figure 1 and notice what kind of answer each hump needs. Between the first two, choose numbers: how many customers, what rate, how much hardware. For the third no choice of per-customer numbers works, because nobody is exceeding theirs. Lowering every limit until 68,000 becomes 16,000 would leave a paid app 47 units a second for the whole year, to survive one morning. That morning needs a different tool, which is the subject of "When everyone is too many".

So write down three numbers and review them every quarter: the sum of all promises, the expected demand at the peak, and the chance of passing the safe level. And ask what your customers have in common. The start of term, a rule that says "run at midnight", a popular library whose default is to refresh every hour on the hour: each is a string that ties hundreds of independent customers together.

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

Its weakness sits at the edges. With a limit of 100 a minute, a client can send 100 requests at 12:00:59 and another 100 at 12:01:00. Both windows are within their limit, yet the service took 200 requests in two seconds, twice the intended rate over any minute containing both. Figure 2 shows it. On an hour of random traffic arriving at three times the limit, the busiest 60-second stretch held 134 allowed requests.

![Two one-minute windows; 100 requests just before the boundary and 100 just after it are all allowed, making 200 within two seconds](08-window-edge.svg)
<p align="center">Figure 2: Each window is within its limit, but the two seconds around the edge carry twice the intended rate</p>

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

Figure 3 works one example. The limit is 100 a minute. The previous minute allowed 84 requests, this minute has allowed 36 so far, and it is 15 seconds in, a quarter of the way. The sliding minute covers the last three quarters of the previous one, so the estimate is $84 \times 0.75 + 36 = 99$. One more request fits, making 100; the one after is refused.

![A sliding one-minute window covering the last three quarters of the previous window and the first quarter of the current one; 84 times 0.75 plus 36 makes 99](08-sliding-estimate.svg)
<p align="center">Figure 3: The sliding counter counts three quarters of last minute's 84 and all of this minute's 36</p>

The assumption of even spreading is where it can go wrong. If the previous minute's requests all arrived in its last second, the estimate undercounts them, and in the worst case nearly twice the limit can pass in some 60-second stretch. On realistic traffic it is close: on the same random traffic that let the fixed window reach 134, the busiest stretch under the sliding counter held 103. It needs two counters per customer, which makes it a common default for per-minute limits.

### A jar of tokens

Give each customer a jar that holds a fixed number of tokens and refills at a steady rate. Each request takes one out. If the jar is empty, the request is refused. Most books and gateways call this a *token bucket*.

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

Trace an app on the free plan: a jar of 200 units that refills at 10 a second. At 09:00:00 a teacher opens a reading-list page that makes 5 searches and 50 lookups at once: $5 \times 20 + 50 = 150$ units, all allowed, leaving 50. Two seconds later, 20 more units have grown back, so the jar holds 70: three more searches fit, leaving 10, and a fourth is told to wait 1 second. After 19 quiet seconds the jar is full again. The app has a generous burst for real pages and a firm long-run average of 10 units a second, the two numbers the earlier section asked for.

### A leaky bucket

A close relative of the jar is the *leaky bucket*: requests join a queue of fixed size and leave it at a constant rate, like water dripping from a hole. A burst is not refused but delayed, up to the queue's size, and only requests that find the queue full are refused. What comes out is perfectly even.

That suits the other direction of traffic. The libraries send inter-library loan requests to a courier company whose API accepts 5 a second and no bursts at all; a leaky bucket in front of it turns a morning rush of 300 requests into a steady minute of calls instead of 295 errors. "Under somebody else's limit" builds one. For a public API, delaying requests is usually worse than refusing them, because the client's connection is held while it waits. Used as a meter rather than a queue, a leaky bucket gives the same decisions as a token jar.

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

This is a well-known algorithm, first used in telecommunications networks, called GCRA, the *generic cell rate algorithm*. In tests over thousands of random request sequences it makes the same decisions as `TokenJar`, with the same waits. The subtraction is written as `missing - (size - cost) * step` on purpose: an earlier draft computed `max(full_at, now) + cost * step - now - size * step`, which left rounding crumbs such as $3 \times 10^{-16}$ that refused requests a full jar should have allowed. The one-number form matters when jars are shared between servers, because a single number can be checked and changed by one atomic statement.

### The same traffic through each of them

Descriptions of these methods tend to say "roughly" a good deal. A few lines of code replace the word with numbers.

```python
import random


class JarGate:
    """Lets a jar be asked the same question as the counters: may this request go ahead?"""

    def __init__(self, jar):
        self.jar = jar

    def allow(self, now):
        return self.jar.take(now) == 0


def random_times(per_second, seconds, seed=1):
    """Moments of requests that arrive independently, `per_second` on average."""
    rng, now, times = random.Random(seed), 0.0, []
    while (now := now + rng.expovariate(per_second)) < seconds:
        times.append(now)
    return times


def passed(limiter, times):
    """The requests that this limiter allows, out of requests at these moments."""
    return [moment for moment in times if limiter.allow(moment)]


def most_in_any(times, seconds):
    """The largest number of these moments, given in order, that fall within any stretch of this length."""
    worst, start = 0, 0
    for end, moment in enumerate(times):
        while times[start] <= moment - seconds:
            start += 1
        worst = max(worst, end - start + 1)
    return worst
```

Each limiter below is meant to say "100 a minute". It meets three kinds of traffic: an hour of random requests at three times the limit; a sly client that sends 300 requests just before the minute turns and then fifty a second; and an honest, uneven client that averages 72 a minute and never sends more than 96 in any one.

| Method | Memory per customer | Busiest minute, random | Busiest minute, sly | Of the honest client's requests |
| --- | --- | --- | --- | --- |
| Fixed window | One counter | 134 | 200 | all allowed |
| Sliding log | One time per allowed request | 100 | 100 | all allowed |
| Sliding counter | Two counters | 103 | 199 | all allowed |
| Jar of 100, refilling 100 a minute | One or two numbers | 199 | 199 | all allowed |
| Jar of 40, refilling 60 a minute | One or two numbers | 99 | 99 | 16% refused |

The fourth row surprises people. A jar of 100 that refills at 100 a minute sounds like "100 a minute" and allows almost twice that, because a full jar can be emptied and then spent again as it refills. It is no better than the fixed window it was meant to improve on. If you must be able to say "never more than 100 in any minute", the jar and a minute's refill *together* must come to 100, as in the last row, and then the honest client suffers: its small bursts no longer fit. Only the log satisfies both, and it is the one that costs memory.

So there is no best method, only a choice of promise. If the contract with your customers says "at most N in any period", keep a log for small N, or use the sliding counter and accept that a determined client can cheat it. If you are free to write the contract, sell a rate and a burst, which is what a jar does honestly.

## What a jar promises

A customer's lawyer, or a capacity planner, wants one sentence. Here it is: **in any stretch of $t$ seconds, a jar of size $S$ refilling at $r$ a second lets through at most $S + rt$ units.** Nothing about windows, nothing about edges, and it holds for every stretch wherever it begins.

The proof takes three lines. At the start of the stretch the jar holds at most $S$. During it, at most $rt$ grow back. Every unit let through is taken out of the jar, which never goes below zero, so no more can leave than were there or grew.

It is also the best possible bound: a customer who finds the jar full and always asks for one more gets $S$ at once and $r$ a second afterwards. Figure 4 draws the line and a morning of the free-plan app beneath it.

![A staircase of units used by one app over 60 seconds, starting with a jump to 150, staying below a straight line that starts at 200 and climbs by 10 units a second to 800](08-jar-envelope.svg)
<p align="center">Figure 4: The promise is a straight line, 200 + 10t. The app's use, measured from any moment, stays under it</p>

Translate your numbers into the customer's words with the same formula. "10 units a second with bursts of 200" allows $200 + 10 \times 60 = 800$ units in the best minute, not 600, and $200 + 36{,}000$ in an hour. Say 800 on the page of limits, or a careful customer will measure it and conclude that your limiter is broken in their favour, and will build on that.

Going the other way, the formula sizes a jar. How big must it be so that a well-behaved app never notices? An app that opens a page of 150 units every 20 seconds uses 7.5 a second on average, comfortably under 10. Between two pages 200 grow back, so any jar of 150 or more serves it for ever. With two browser tabs opened together the burst is 300, and a jar of 200 refuses the last third. The rate must cover the average and the jar must cover the largest honest burst. The two are chosen from different columns of the log, as "Turning limits on" does with real code.

### Odd inputs

A limiter meets every input there is, so decide about the strange ones in advance.

*A price larger than the jar.* `TokenJar(200, 10).take(0, cost=300)` says "wait 10 seconds", and will say so for ever, because the jar never holds 300. The same goes for `FullAt`. A client that obeys will wait until somebody notices. Check prices against jar sizes when the configuration is loaded, and answer such a request with a different error, 400 or 413, that says it can never succeed as it is.

*A price of zero.* It always passes. That may be right for a health check, and it is an invitation if the price is computed from something the client sends, such as a page size. Set a least price above zero, and refuse a negative one: `cost=-50` would *fill* the jar.

*A clock that goes backwards.* Machines correct their clocks. If `now` is 3 seconds earlier than the last call, `TokenJar` works out a negative amount earned and takes 30 tokens away, then earns them back as the clock catches up. `FullAt` finds the jar 3 seconds emptier than it is, with the same effect. Neither breaks. A version that stores *whole windows*, though, may see window 11 after window 12 and start a fresh count twice.

*A refill rate of zero.* It divides by zero. "This customer may do nothing" should be a separate flag and not a rate.

*The first request ever.* A new customer starts with a full jar, which is kind, and which makes creating a new customer worth 200 units. If keys are free and instant, a script can live on fresh jars. Start new keys with a small jar, or make keys slow to get.

## When the price is known only afterwards

The table of prices is an average. A search for "tides" takes 40 ms. A search for `*a*`, which matches nearly every title, takes 2 seconds: 1,000 units of real work for a price of 20. Nobody can tell from outside which is which. Sooner or later somebody's app sends only the second kind, usually innocently, with a search box that looks things up on every keystroke.

Hotels have solved this. They take a deposit when you arrive and settle the bill when they know what you had.

```python
class SettledJar(FullAt):
    """For work whose price is known only afterwards: charge a deposit first, settle when the bill is known."""

    def settle(self, now, deposit, actual):
        """Take the rest, or give back what was too much. The jar may go into debt; it never holds more than `size`."""
        self.full_at = max(max(self.full_at, now) + (actual - deposit) * self.step, now)
```

In `FullAt` a debt needs no special case. An empty jar of 2,000 units refilling at 200 a second is full 10 seconds from now. Charge it another 980 units and it is full 14.9 seconds from now, which is the same as holding minus 980. The next request waits until the debt is paid and its own deposit has grown.

How much difference does it make? Take a paying app that always wants one more search, for a minute, with a jar of 2,000 and 200 units a second.

```python
import heapq


def one_minute_of(actual, settled, places=None, deposit=20, seconds=60):
    """An app that always wants one more search. Returns (searches started, units of database time they cost).
    A search costing `actual` units runs for 2 ms a unit; `places` limits how many run at once."""
    jar, running, now, started = SettledJar(2000, 200), [], 0.0, 0
    while now < seconds:
        while running and running[0] <= now:
            heapq.heappop(running)
            if settled:
                jar.settle(now, deposit, actual)
        wait = jar.take(now, deposit) if places is None or len(running) < places else math.inf
        if wait == 0:
            started += 1
            heapq.heappush(running, now + actual * 0.002)
        else:
            later = now + max(wait, 1e-6)                  # at least a microsecond, or rounding could stop the clock
            now = min(later, running[0]) if running else later
    return started, started * actual
```

| The app sends | Rule | Searches in the minute | Share of the database it used |
| --- | --- | --- | --- |
| Ordinary searches, 20 units | Any of the three | 699 | 1.5% |
| Searches costing 1,000 units | Flat price of 20 | 699 | 73% |
| The same | Deposit of 20, then settle | 120 | 12.5% |
| The same | Settle, and at most 20 at once | 20 | 2.1% |

With a flat price, one customer inside its limit takes nearly three quarters of the machine. Settling helps a great deal, and the third row shows why it is not enough. The jar holds 2,000 units and each search leaves a deposit of 20, so 100 searches can start in the first instant, before a single bill has come back. **A deposit says what you expect to pay. Until the bill arrives, only a limit on requests in progress protects you.** With at most 20 at once, the damage is bounded by 20 bills, and Figure 5 shows the app then working off its debt.

![The level of one jar over 150 seconds. It starts at 2,000, loses 400 in deposits at once, falls to minus 17,600 when twenty bills of 1,000 arrive two seconds later, and climbs by 200 a second, passing zero after about 90 seconds](08-settle.svg)
<p align="center">Figure 5: Twenty expensive searches, twenty deposits, then twenty bills. The jar owes 17,600 units and refuses everything until it is above zero again</p>

Is a debt of a minute and a half fair? The app has had forty seconds of a processor core, where it thought it was asking for less than one, so in units, yes. In kindness, no: its developer sees refusals with no explanation. Tell them at the time. Return the real price of each request in the response, and the first expensive search says "this cost 1,000 units", long before the debt matters. Many a developer has fixed a query because its price was printed next to it.

You may prefer to forgive part of the debt, say everything beyond two jarfuls. That gives customers a worst case they can live with, about 20 seconds here, and it also gives a determined customer free work, so combine it with a hard limit on how long one search may run. The better your estimate, the less any of this matters. A search that begins with `*` can be charged 200 as a deposit simply because it begins with `*`.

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

How often does the careless version, which reads in the server and then writes, go wrong? Two servers with two steps each can take their turns in six orders. In four of them both have read before either writes, so both see the last token and both spend it. The order in which the servers politely take turns is the exception, and a busy key makes the bad orders likelier still.

The cost of doing it properly is a round trip to the store on every request, perhaps half a millisecond, and a store that every request depends on. At the catalogue's 2,400 requests a second, or at ten times that, the number of small operations is well within one in-memory store's reach, but it adds latency and a new way to fail.

### The same thing in one round trip to Redis

Redis runs a script from beginning to end without letting any other command in between, and gives the script access to its own clock. That is all this algorithm needs. The listing is a sketch in the store's language, Lua; unlike the rest of the chapter's code it was not run for this book, so test it before you trust it. (Reading the clock and then writing in one script needs Redis 5 or later.)

```text
-- KEYS[1]: the customer   ARGV: size of the jar, tokens a second, cost
local size, rate, cost = tonumber(ARGV[1]), tonumber(ARGV[2]), tonumber(ARGV[3])
local t = redis.call('TIME')                          -- seconds, and millionths of a second
local now = tonumber(t[1]) + tonumber(t[2]) / 1000000
local full_at = tonumber(redis.call('GET', KEYS[1]) or now)
local wait = math.max(full_at - now, 0) - (size - cost) / rate
if wait > 0 then
  return tostring(wait)                               -- a number would lose its decimals on the way back
end
full_at = math.max(full_at, now) + cost / rate
redis.call('SET', KEYS[1], string.format('%.6f', full_at), 'PX', math.ceil((full_at - now) * 1000) + 1000)
return '0'
```

Three lines in it are there because of accidents. The key expires a second after the jar would be full, since a full jar and no jar mean the same thing; without that, every key ever seen stays in memory for ever. The wait is returned as text, because Redis turns a Lua number into an integer on its way out. And the stored time is written with six decimals on purpose, so that nothing depends on how a number happens to be turned into text: Lua's own `tostring` keeps 14 significant digits, which for a present-day time in seconds leaves only four after the point.

If you want no more than a fixed window, recent versions make even that script unnecessary. Redis 8.8, released in May 2026, added `INCREX`, which adds to a counter, refuses to pass an upper bound and sets the expiry only if there is none, in one command.

### Whose clock?

`now` is an argument in every listing of this chapter, which keeps them testable and leaves a question open. If each of ten servers passes its own time, their clocks become part of the limit. Suppose one server runs 5 seconds fast. A customer empties a shared jar of 200 through the other nine. To the fast server the jar looks 5 seconds fuller than it is, so it lets another 50 units through. And that pushes the stored moment 25 seconds ahead of everybody else's clock, so the honest servers refuse the customer for five seconds longer than they should. One bad clock makes the limiter too loose and too strict at the same time.

Use the store's clock, as the script does, and there is only one. Where that is impossible, keep the servers' clocks synchronised and remember the size of the error: a clock wrong by $e$ seconds is worth $e \times r$ tokens.

### Batches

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

Each server keeps a small local stock per customer. When it runs out, it takes `batch` tokens from the shared jar at once, or a single token if fewer than a batch remain, so the last few are not stranded. With a batch of 10, the store sees one call per ten requests. The looseness is bounded: tokens leave the shared jar only within its limit, so the only extra is what servers hold unspent at the start of a stretch, at most `servers × (batch - 1)`. With 10 servers and batches of 10, a customer whose jar holds 200 might get 290 through in a burst. Figure 6 compares the two arrangements.

![Left: three servers each call a shared store on every request. Right: three servers each hold a small batch of tokens and call the store only when it runs out](08-shared-limits.svg)
<p align="center">Figure 6: Exact limits with a call per request, or slightly loose limits with a call per batch</p>

How large should a batch be? The bound invites you to think that a bigger batch means fewer calls and a looser limit, and that you pay for one with the other. Measure it before you believe it.

```python
class CountedStore:
    """Passes statements on to the shared table and counts how often a take was tried."""

    def __init__(self, db):
        self.db, self.updates = db, 0

    def execute(self, sql, values=()):
        self.updates += sql.startswith("update")
        return self.db.execute(sql, values)


def batch_trial(batch, servers=10, size=200, per_second=10, quiet=60, burst=1000, seed=1):
    """A customer sends half its rate for `quiet` seconds, then `burst` requests at once, spread over the servers at
    random. Returns (requests of the burst that got through, calls to the store per request before the burst)."""
    store, rng = CountedStore(open_limits(":memory:")), random.Random(seed)
    stocks = [LocalBatch(store, "app", size, per_second, batch) for _ in range(servers)]
    calm = random_times(per_second / 2, quiet, seed)
    for now in calm:
        rng.choice(stocks).take(now)
    calls = store.updates / len(calm)
    return sum(rng.choice(stocks).take(quiet) for _ in range(burst)), calls
```

Averages over 20 runs, for ten servers and a jar of 200:

| Batch | Calls to the store per request | Let through in a burst of 1,000 |
| --- | --- | --- |
| 1 | 1.00 | 199 |
| 5 | 0.21 | 217 |
| 10 | 0.12 | 238 |
| 20 | 0.07 | 296 |
| 50 | 0.45 | 465 |
| 100 | 1.29 | 496 |

Up to a batch of 20 the bargain is as expected. Beyond it both columns get worse. Ten servers that each want 100 tokens want 1,000 from a jar of 200. Two of them get a batch. The rest ask for 100, are told no, ask for 1, and have to come back for every single request: two calls each time. So the batch has a natural ceiling, the jar divided by the servers, here $200 / 10 = 20$, and half of that is a comfortable choice.

It also means that batches suit large customers and not small ones. A free app that sends one request an hour through ten servers would leave nine tokens lying unused on each server it touches. Give the servers' stocks a short life, a few seconds, or use a batch in proportion to each customer's recent traffic, with 1 for everybody quiet.

A third option avoids sharing altogether: send each customer's requests to the same server, by hashing the API key as Chapter 6, Splitting and Copying, describes, and keep exact jars in that server's memory. It is cheap and exact until servers are added or removed, when customers move and their jars start full again, and until one huge customer needs more than one server.

### Two buildings, one allowance

Suppose the libraries add a second data centre, 20 ms away. Asking one store about every request would add 20 ms to half of them, to protect a number that did not need to be exact. Give each building its own store and a share of every customer's rate.

How large a share? An even split fails at once, because most customers live in one place: an app whose servers are all in the north gets half of what it paid for, while the other half waits in the south for nobody. So let the shares follow the use. Every few seconds the two stores tell each other how much each customer asked for, and divide the customer's 200 units a second in proportion, keeping a small share, say a tenth, for the quieter side so that it never starts from nothing. An app that suddenly moves from north to south has 20 units there for the first few seconds and 180 after the next exchange.

What if the buildings lose sight of each other? Each goes on with the shares it had. The total stays right, and it is only the division that grows old. That is the reason to exchange *shares* and not running totals. Two stores that each think "the other has probably used little" would both be generous at the same moment.

Quotas for a day or a month need less care. Each building counts for itself, the counts are added up every minute, and a customer can pass the line by a minute's use at most.

## If the limiter itself breaks

Suppose the shared store is down. You can let everything through, which risks overload, or refuse everything, which turns a small failure into a complete one. For most products, let requests through and fall back to a rough limit on each server. For something like login attempts, be stricter.

The rough limit is the customer's limit divided by the number of servers, with some slack because load balancers never split traffic perfectly. With 10 servers and a limit of 100 a second, a local limit of 20 a second on each lets a customer reach at most 200, twice the limit but nowhere near the ten thousand of a runaway loop. The local jars need no network and are simply `FullAt` objects in a dictionary, so build them first and keep them switched on, with the shared store as a refinement on top. Give the call to the store a short time limit, a few milliseconds, and a circuit breaker, as Chapter 7, When Things Fail, describes, so a slow store does not slow every request.

| Action | If the limiter is down | Why |
| --- | --- | --- |
| Catalogue lookups and searches | Allow, with local limits | A short period of loose limits costs little |
| Login attempts | Strict local limits; refuse beyond them | Loose limits invite password guessing |
| Bulk exports on the paid plan | Refuse with 503 and `Retry-After` | Expensive and easily postponed |

How long may the limiter itself take? Suppose the store does not refuse connections but hangs, and the client library waits its default two seconds. By Little's law, from Chapter 2, 2,400 requests a second times 2 seconds is 4,800 requests held in the servers, which together have 200 places. The whole service stops within a tenth of a second, and every graph of the database looks wonderful. With a time limit of 5 milliseconds the same fault holds 12 requests. A part whose only job is to say yes or no must never be able to say nothing.

Failing open has a quieter danger. If the limiter's errors are swallowed, everything goes on working, and nobody finds out that there have been no limits since March. Count the requests that were let through *because the limiter could not answer*, show the number beside the number of refusals, and raise an alarm when it is above zero for ten minutes. One of the incidents below begins with that number missing.

## Dividing what there is

Limits per customer are decided in advance. Sometimes the question arrives at a bad moment instead: there are 6,000 units a second to give out, since half the machine is away being repaired, and customers want 11,160. Who gets what?

Cutting everybody by the same percentage is the first idea, and it is unfair in a way that is easy to miss. The desks want 360 units, the free apps 1,800 together, the paid apps 9,000. A cut of 46% leaves the desks 194 units, so counters stop working in order to give a little more to the customers who asked for most. Under a percentage cut it also pays to exaggerate. Whoever asks for twice as much gets twice as much.

*Max-min fairness* turns the rule round. Start with equal shares. Whoever needs less than a share gets all they need, and what they leave is divided equally among the rest, and so on, until the remaining customers all want more than what is left for each. Figure 7 shows it as water poured into tanks of different heights.

![Four tanks in a row wanting 10, 30, 50 and 90 units, with 100 to divide. The water level settles at 30: the first two tanks are full, the other two hold 30 each](08-fair-shares.svg)
<p align="center">Figure 7: Dividing 100 units among wants of 10, 30, 50 and 90. Small wants are met; the two large ones get the same</p>

```python
def fair_shares(capacity, wants, weights=None):
    """Max-min fair division. Nobody gets more than they want, and what small customers leave is shared by the rest.
    wants: {name: units}; weights: {name: how many ordinary shares it is entitled to}, 1 for anybody not listed."""
    weights = weights or {}
    share = lambda name: weights.get(name, 1)
    given, left, waiting = {}, capacity, sorted(wants, key=lambda name: wants[name] / share(name))
    entitled = sum(share(name) for name in waiting)
    for name in waiting:                                   # the most easily satisfied first
        given[name] = min(wants[name], left * share(name) / entitled)
        left -= given[name]
        entitled -= share(name)
    return given
```

Going through the wants from the smallest means that one pass is enough: when it is a customer's turn, everybody after it wants at least as much, so an equal share of what is left is the least that any of them will get.

The result has two properties worth asking of any rule. You cannot gain by asking for more than you need: if you were satisfied you still are, and if you were not, your share did not depend on what you asked. And you cannot give anybody more without taking from somebody who has the same or less. That second sentence is the definition of max-min fairness, and it picks out exactly one division.

For the libraries, `fair_shares(6000, {"desks": 360, "free": 1800, "paid": 9000})` gives the desks 360, the free apps 1,800 and the paid apps 3,840. The desks are whole, which is right. But the free apps are untouched while paying customers lose more than half, which nobody intended. Weights express the intention. With a weight of 3 for the paid group and 1 for the free one, and 10 for the desks to be safe, the answer is 360, 1,410 and 4,230.

Is it the groups that should be weighed, or the customers inside them? Both, in turn. Divide first between the groups, then divide each group's amount among its members with the same function. That keeps the 2,800 free apps from outvoting the 200 paying ones by being numerous.

### Taking turns

`fair_shares` divides a rate. It needs to know what everybody wants, and wants change every second. The same fairness can be had without knowing anything, by changing *whom the server serves next*.

The usual line is first come, first served. It feels fair and gives control of the service to whoever sends most, because the one who fills the line owns it. Instead give each customer a line of its own, and let the lines take turns.

If every turn served one *request*, an app sending searches would get twenty times the database time of an app sending lookups. So a turn should be worth an amount of work. A job that is too big for this turn's amount waits, and what was not spent is kept for the next turn. The method is called *deficit round robin*. Shreedhar and Varghese published it in 1995 for network routers, whose packets have the same trouble of being different sizes.

```python
from collections import OrderedDict


class FairQueue:
    """One line per customer, served in turn. In each turn a customer may spend `quantum` units (times its weight),
    plus whatever it could not spend in its last turn because its next job was too big."""

    def __init__(self, quantum, room=5000, weights=None):
        if quantum <= 0 or room < 1:
            raise ValueError("the quantum and the room must be positive")
        self.quantum, self.room, self.weights = quantum, room, weights or {}
        self.lines, self.unspent, self.turn = OrderedDict(), {}, None       # the first line is the next to be served

    def add(self, customer, cost, job):
        """False if this customer's own line is full. Nobody else's is affected."""
        line = self.lines.setdefault(customer, deque())
        if len(line) >= self.room:
            return False
        line.append((cost, job))
        return True

    def next(self):
        """The (customer, job) to serve now, or None if nobody is waiting."""
        while self.lines:
            customer, line = next(iter(self.lines.items()))
            if self.turn != customer:                      # a new turn begins
                self.turn = customer
                self.unspent[customer] = self.unspent.get(customer, 0) + self.quantum * self.weights.get(customer, 1)
            cost, job = line[0]
            if cost <= self.unspent[customer]:
                line.popleft()
                self.unspent[customer] -= cost
                if not line:                               # whoever leaves the line cannot save up for later
                    del self.lines[customer], self.unspent[customer]
                    self.turn = None
                return customer, job
            self.lines.move_to_end(customer)
            self.turn = None
        return None


def waits_by_customer(arrivals, per_second, queue, line_of=lambda customer: customer):
    """{customer: how long each of its jobs waited}. arrivals: (moment, customer, cost) in order of time.
    One machine does `per_second` units a second; `line_of` says in which line a customer stands."""
    waits, now, i = {}, 0.0, 0
    while i < len(arrivals) or queue.lines:
        if not queue.lines:
            now = max(now, arrivals[i][0])
        while i < len(arrivals) and arrivals[i][0] <= now:
            moment, customer, cost = arrivals[i]
            if not queue.add(line_of(customer), cost, arrivals[i]):
                waits.setdefault(customer, []).append(None)                 # refused: its line is full
            i += 1
        _, (moment, customer, cost) = queue.next()
        waits.setdefault(customer, []).append(now - moment)
        now += cost / per_second
    return waits
```

Trace it with a quantum of 20. App A has three searches of 20 units waiting, B has a job of 50, and C has two lookups of 1 unit. A's turn: 20 units, one search. B's turn: 20 units, not enough for 50, so it keeps them and goes to the back. C's turn: both lookups, 2 units; its line is empty, so its other 18 are forfeited. A again: one search. B has 40 now, still not enough. A: its last search. B: 60, so its job runs, and it leaves. Figure 8 shows the same jobs in both kinds of line.

![Two strips of blocks. In arrival order: A's three searches, B's large job, then C's two small lookups at the very end. In turns: one search of A, both lookups of C, A's other two searches, then B](08-fair-queue.svg)
<p align="center">Figure 8: The same six jobs in one line and in turns. C asked for almost nothing and no longer waits for everybody else</p>

Now at full size. The database works through 16,000 units a second. Sixty small apps together send 600 lookups a second. Half a second in, one harvester drops 2,000 searches at once, 40,000 units, which is two and a half seconds of work.

| | Small apps wait, on average | Worst | The harvester's last search starts after |
| --- | --- | --- | --- |
| One line | 650 ms | 2,499 ms | 2.50 s |
| In turns, 20 units each | 0.35 ms | 1.5 ms | 2.60 s |

The sixty apps no longer notice the harvester, and the harvester finishes a tenth of a second later than before. It has not been refused, slowed or punished. Most of what people hope to get from a rate limit is in this table, and no limit was involved. Nor did anybody have to choose a number.

Two cautions. A fair line does not create capacity: if everybody together sends more than the server can do, every line grows, and you are back to refusing. That is what `room` is for, and it refuses the owner of the longest line first. And everything turns on the word *customer*. Split one customer into fifty names and it gets fifty turns.

When there are too many customers for a line each, a fixed set of lines will do. Hash every customer onto a few of them, a small hand such as 4 out of 64, and add each request to the shortest line in its hand. A flood fills the 4 lines of its own hand. The chance that another customer has exactly the same hand is one in 635,376, so nearly everybody has at least one line free of it. This is *shuffle sharding*, and the Kubernetes API server uses it in just this way to keep one noisy client from starving the others.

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

Each request calls `admit` with its class before doing any work and `done` when it finishes. Each of the ten API servers has 20 places. Free apps are admitted only while fewer than 14 are busy, paid apps up to 18, and branch desks up to 20. When the server fills, free apps are turned away first, and the last places are always kept for the counter, as Figure 9 shows. The lock keeps the check and the increment together across threads.

![A bar of 20 places: free apps admitted up to 14, paid apps up to 18, branch desks up to 20](08-shedding.svg)
<p align="center">Figure 9: As the server fills, each class meets its own ceiling; the last places are kept for the most important work</p>

Counting requests in progress, rather than requests per second, adapts by itself. By Little's law, from Chapter 2, Rough Numbers, the number in progress is the arrival rate times the time each takes. If the database slows from 20 ms to 60 ms per request, the same arrivals fill three times as many places, and shedding starts on its own, at exactly the moment the service is struggling.

### Where the number 20 comes from

A place is worth what the machine behind it can do. The database has 32 cores and an average request needs 3 units, 6 ms of one core. If $n$ requests are in progress on $C$ cores and share them equally, each takes

$$\text{time} = W \times \max\left(1, \frac{n}{C}\right)$$

With 200 in progress, ten servers times 20, that is $6 \times 200 / 32 = 37.5$ ms. With 2,000 it would be 375 ms, and the database would not answer one more request a second: 32 cores give out 32,000 ms of work a second, however many are waiting for a slice of it. In practice it would answer fewer, since every extra query brings memory, locks and switching with it. So the number of places does not decide how much work gets done, as long as it is above 32. It decides how long each piece takes. The libraries want an answer from the database within 50 ms, which allows up to $50 \times 32 / 6 \approx 266$ in progress, and 200 leaves some room.

### Letting the server find its own number

The sum has two inputs, 32 cores and 6 ms, and both change. A backup starts, a query plan goes wrong, half of the cores go to somebody else's machine. Then 20 is the wrong number, at the worst time. A server can look for the right one by trial: while answers come quickly, allow one place more; when they come slowly, take away a fifth.

```python
class FixedPlaces:
    def __init__(self, places):
        self.places = places

    def seen(self, ms, busy):
        pass


class AdaptivePlaces:
    """Finds the number of places by trying: one more after a batch of good answers, a fifth fewer after a slow batch."""

    def __init__(self, target_ms, start=20, least=2, most=200, batch=50):
        self.target_ms, self.least, self.most, self.batch = target_ms, least, most, batch
        self.places, self.total_ms, self.count, self.fullest = start, 0.0, 0, 0

    def seen(self, ms, busy):
        """Called when a request ends: how long it took, and how many were in progress just before."""
        self.total_ms, self.count, self.fullest = self.total_ms + ms, self.count + 1, max(self.fullest, busy)
        if self.count < self.batch:
            return
        if self.total_ms / self.count > self.target_ms:
            self.places = max(self.least, int(self.places * 0.8))
        elif self.fullest >= self.places:                  # only if the present limit was really reached
            self.places = min(self.most, self.places + 1)
        self.total_ms, self.count, self.fullest = 0.0, 0, 0


def run_server(limit, cores_at, per_second, seconds, work_ms=6, seed=1):
    """A server that divides its cores equally between the requests in progress.
    Returns, for each second, (answered, refused, mean ms, places at the end of the second)."""
    rng, now, done, finishing = random.Random(seed), 0.0, 0.0, []       # `done`: ms of work each request has had so far
    arrival, history = rng.expovariate(per_second), []
    for second in range(seconds):
        times, refused, cores = [], 0, cores_at(second)
        while True:
            pace = min(1.0, cores / max(1, len(finishing))) * 1000      # ms of work a second, for each
            end = now + (finishing[0][0] - done) / pace if finishing else math.inf
            if min(arrival, end) >= second + 1:
                done += (second + 1 - now) * pace
                now = second + 1
                break
            if end <= arrival:
                done, now = finishing[0][0], end
                began = heapq.heappop(finishing)[1]
                times.append((now - began) * 1000)
                limit.seen(times[-1], len(finishing) + 1)
            else:
                done, now = done + (arrival - now) * pace, arrival
                if len(finishing) < limit.places:
                    heapq.heappush(finishing, (done + rng.expovariate(1 / work_ms), now))
                else:
                    refused += 1
                arrival = now + rng.expovariate(per_second)
        history.append((len(times), refused, sum(times) / max(1, len(times)), limit.places))
    return history
```

The simulation uses a trick to stay short. All requests in progress advance at the same pace, so it keeps one clock of work done, and a request that needs 6 ms finishes when that clock has moved on by 6. One API server's share of the database is 3.2 cores and 240 requests a second at the ordinary peak. After a minute, two thirds of the cores vanish for a minute.

| From the fifth second without the cores | Answered a second | Refused a second | Time per answer |
| --- | --- | --- | --- |
| 200 places | 165 | 73 | 1,192 ms |
| 20 places | 165 | 74 | 107 ms |
| Adaptive, aiming for 40 ms | 161 | 78 | 36 ms |

![Two lines over 180 seconds. The adaptive number of places falls from 20 to between 4 and 12 at second 60 and rises a little when the cores return at second 120. The response time with 20 fixed places rises to over 100 ms in the middle minute; with adaptive places it spikes once and settles near 40 ms](08-adaptive.svg)
<p align="center">Figure 10: A server that loses two thirds of its cores for a minute. The adaptive limit notices within a second or so and hands out fewer places</p>

All three answer almost the same number of requests. A bigger limit bought nothing whatever except waiting. The adaptive server also needed no one to know that a backup was running.

Adding steadily and cutting by a proportion is an old pairing. Chiu and Jain showed in 1989 that when several parties adjust to a shared resource in this way, they drift towards equal shares, which the other combinations of adding and multiplying do not guarantee. Here the parties are ten servers in front of one database, none of which can see the others.

There are three ways to get it wrong, and each is visible as a line of the code. If the limit rises even when it is not being reached, a quiet night lifts it to 200 and the morning rush finds no limit at all; that is what `fullest` prevents. If there is no `least`, one long stall can bring the limit to zero, where no answers arrive to raise it again. And if the target is set below what a healthy server needs, the limit sinks for ever. Measure the healthy time first: 40 ms here is a little above the 37.5 ms that a full healthy server takes.

### Refuse whole people

Suppose a page of the libraries' own website makes six requests, and the service must turn away a fifth of its load. If each request is refused independently with probability one fifth, then a page arrives complete with probability

$$0.8^6 \approx 0.26$$

Three pages in four are broken, in order to shed one fifth of the work. Everyone presses reload, which adds more. It would be better to disappoint one person in five completely and serve the other four properly. That needs no memory, only a decision that comes out the same way for all of a visitor's requests.

```python
import hashlib


def keeps(visitor, share, period):
    """Is this visitor among the `share` served in this period? All of one visitor's requests get the same answer."""
    digest = hashlib.sha256(f"{period}:{visitor}".encode()).digest()
    return int.from_bytes(digest[:8]) < share * 2 ** 64
```

The hash scatters visitors evenly between 0 and $2^{64}$, and those below the line are served. Lowering the share moves the line, so a visitor served at 70% is also served at 80%: nobody is thrown out while the situation improves. The period, say the number of the current five minutes, changes the draw, so that the same people are not unlucky all morning. Every server computes the same answer without asking any other.

![Two curves of complete pages against the share of load refused. Refusing single requests falls steeply: 26 percent complete at 20 percent refused, 1.6 percent at half. Refusing whole visitors is a straight line from 100 to 0](08-whole-pages.svg)
<p align="center">Figure 11: Pages of six requests that arrive complete. Refusing requests at random wastes most of the work that is still done</p>

The gap between the curves in Figure 11 is work done for nobody. The rule applies wherever one act takes several requests: all the calls that make up one checkout, one import, one sync. Decide at the first one and stick to it.

### Limits on the work in progress, per customer

The same counting works per customer, as a *concurrency limit*. A paid app may send 10 searches a second, which is all of its 200 units. At 40 ms each it has less than one in progress on average. Then somebody finds a search that takes 12 seconds. By Little's law the same 10 a second hold 120 connections at once, more than half of everything the database has to offer, from an app within its rate. A limit of 20 searches in progress per API key caps that, however slow the searches become. It is the bulkhead from Chapter 7, When Things Fail, kept per customer.

A concurrency limit has one trap that rates do not. What was taken must be given back, on every path: success, error, a client that hung up, a server that was killed. In one process a `finally` does it. In a shared store, a plain counter that a dead server never lowered blocks a customer for ever. So write down who holds each place and when it lapses, and count only those that have not.

```python
class Places:
    """At most `most` pieces of work at once per customer. A place whose holder died comes back after `longest` seconds."""

    def __init__(self, most, longest):
        self.most, self.longest = most, longest
        self.held = {}                                     # customer -> {ticket: when it lapses}

    def enter(self, customer, ticket, now):
        """True if there is a free place. Entering twice with the same ticket takes one place."""
        held = self.held[customer] = {t: end for t, end in self.held.get(customer, {}).items() if end > now}
        if ticket not in held and len(held) >= self.most:
            return False
        held[ticket] = now + self.longest
        return True

    def leave(self, customer, ticket):
        self.held.get(customer, {}).pop(ticket, None)      # leaving twice does no harm
```

The ticket is any identifier of the request. It makes both calls safe to repeat, which a counter is not: a `leave` that is sent twice because the first answer was lost would lower a counter twice, and hand out a place that does not exist. Choose `longest` above the time limit of the work itself. If the work can outlive its place, you are back to more in progress than you think.

### Cheap refusals

A refusal must be cheap, or shedding does not help: decide from the API key and the class before parsing the request body or touching the database, and answer 503 with a `Retry-After`. Suppose a refusal costs the gateway 0.1 ms of processor time. Then the loop from the start of the chapter, 10,000 requests a second, keeps one core busy with saying no, where serving it would take 20 cores of the database. That is a good trade and not a free one. At a hundred thousand a second even politeness becomes the load, and the standard that defines the 429 status says as much: a server under attack may simply drop connections.

This is also the answer to giving paying customers priority. Their limits are larger, and under overload they are shed later, but they are still shed before the work that keeps the libraries' counters running.

## Several limits, one request

A request to the catalogue must pass its app's rate, its daily quota, its number of searches in progress and the server's own places. The natural code asks them one after another and stops at the first refusal, and it has a hole that few tests find.

Suppose the rate jar is asked first and says yes, taking 20 units. Then the daily quota says no. The search never runs, but its 20 units are gone from the jar. An app that has used up its day and keeps trying empties its jar as well, and when midnight comes and its quota returns, it is still refused, now for a different reason. The support team looks at the quota, sees 50,000 units free, and cannot explain it.

Ask everybody first and take only when all agree.

```python
class DailyQuota:
    """At most `allowance` units in each day. `offset` moves the moment at which the day begins, in seconds."""

    def __init__(self, allowance, offset=0, day=86_400):
        self.allowance, self.offset, self.day = allowance, offset, day
        self.today, self.used = None, 0

    def wait(self, now, cost):
        """0 if `cost` still fits today, otherwise the seconds until the next day begins. Changes nothing."""
        today = (now - self.offset) // self.day
        used = self.used if today == self.today else 0
        return 0 if used + cost <= self.allowance else (today + 1) * self.day + self.offset - now

    def spend(self, now, cost):
        today = (now - self.offset) // self.day
        if today != self.today:
            self.today, self.used = today, 0
        self.used += cost


class RateLimit(FullAt):
    """A jar with the same two steps, so that it can be asked before anything is taken."""

    def wait(self, now, cost):
        return max(0, max(self.full_at - now, 0.0) - (self.size - cost) * self.step)

    def spend(self, now, cost):
        self.take(now, cost)


def charge(limits, now, cost):
    """Spend from every limit or from none. Returns (0, None), or (seconds to wait, name of the limit that decides).
    limits: {name: something with wait(now, cost) and spend(now, cost)}"""
    waits = {name: limit.wait(now, cost) for name, limit in limits.items()}
    longest = max(waits, key=waits.get, default=None)
    if longest is not None and waits[longest] > 0:
        return waits[longest], longest
    for limit in limits.values():
        limit.spend(now, cost)
    return 0, None
```

`charge` returns the *longest* wait and the name of the limit behind it. An app told "wait 1.8 seconds" by its jar, when its quota has run out until midnight, will come back every 1.8 seconds for the rest of the day. With several servers, the asking and the taking must be one atomic step in the shared store, which in Redis means one script given all the keys.

The order still matters for cost. Put the checks that need no network first: is the key known, is the price larger than the jar, is this server full? Only then go to the store.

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

429 Too Many Requests means "you are over your limit"; 503 Service Unavailable means "we are overloaded", which is what shedding should send. The difference tells the reader whose problem it is. Check what your gateway sends by default: nginx answers 503 to requests over its rate limit unless you set `limit_req_status`, and customers then report an outage where there is a limit.

`Retry-After` is in whole seconds, or a date, so round the jar's wait up: 1.8 seconds becomes 2. The `X-RateLimit-` headers are a widely copied convention rather than a standard, and services differ on what they mean. A working group of the IETF is drafting a proper one. In its twelfth draft, of November 2026, the server describes its rules in one field and the present state in another:

```text
RateLimit-Policy: "burst";q=200;w=20, "daily";q=50000;w=86400
RateLimit: "burst";a=2;w=20;c=20
```

Here `q` is the quota of a policy and `w` its window in seconds, `a` is what is available now, and `c` is what this request cost. Earlier drafts used other letters, and the names may change again before it is finished, so read the current text before you build on it. Whichever form you choose, send it on every response, not only refusals, so that well-behaved clients can slow down before they hit the wall.

Good clients wait as told, with the jittered backoff from Chapter 7, and spread their own work. Some will not, so a client that keeps hammering after a 429 can be given a growing penalty, or be briefly refused before the jar is even checked. For quotas, warn by email at 80% of the day's or month's allowance, and show a graph of use by day in the account page; most "your service is broken" emails about limits are really "I did not know about the limit".

### Everybody told the same second

There is a mistake in the advice so far, and it is in the number the jar returns. A school system starts 500 workers at once on one key. The jar holds 200, so 300 workers are refused, and each is told, truthfully, that one token will grow back in 0.1 seconds. All 300 return in 0.1 seconds. One succeeds, and 299 are told 0.1 seconds.

```python
class TicketJar(FullAt):
    """A jar that tells each refused request a different time, as if they stood in a line. Nothing is reserved."""

    def __init__(self, size, per_second, now=0.0, farthest=60):
        super().__init__(size, per_second, now)
        self.quoted, self.farthest = now, farthest         # the last moment promised; never send anybody further off

    def take(self, now, cost=1):
        wait = super().take(now, cost)
        if wait == 0:
            return 0
        moment = now + wait
        if self.quoted > now:                              # others have been told to come back: go behind them
            moment = max(moment, self.quoted + cost * self.step)
        self.quoted = min(moment, now + max(wait, self.farthest))
        return self.quoted - now


def come_back(jar, callers, pause=lambda wait: wait):
    """All callers ask at once; each refused one comes back after pause(what it was told). Returns every moment of asking."""
    line, asked = [(0.0, i) for i in range(callers)], []
    heapq.heapify(line)
    while line:
        now, i = heapq.heappop(line)
        asked.append(now)
        wait = jar.take(now)
        if wait > 0:
            heapq.heappush(line, (now + max(pause(wait), 1e-6), i))
    return asked
```

| What the 300 refused workers do | Requests in all, for 500 jobs | Last job served after |
| --- | --- | --- |
| Return exactly when told | 45,951 | 30 s |
| Return when told, in whole seconds | 5,181 | 31 s |
| Return when told, plus a random 0 to 5 s | 2,270 | 31 s |
| Return when told, plus a random 0 to 30 s | 815 | 57 s |
| Are each told a different time | 802 | 30 s |

![Requests in each second after the start, on a logarithmic axis. Exact returns start near 3,000 a second and fall slowly to zero at 30 seconds; whole seconds start at 300 and fall in the same way; tickets stay at 10 a second throughout](08-retry-herd.svg)
<p align="center">Figure 12: The same 300 refused workers, all obedient. The herd is made by the answer they were given</p>

The workers did nothing wrong in any row. In the first, obeying the limiter produced 46,000 requests for 500 jobs, ninety for each. The growth is quadratic: $n$ refused callers cost about $n^2/2$ further requests. Rounding to whole seconds helps by accident, because ten succeed at each return. Random delay on the client's side trades requests against time, and the right amount depends on how many others are waiting, which no client can know.

The jar knows. `TicketJar` remembers the last time it named and gives the next caller a later one. Nothing is reserved: a worker who comes early may be lucky, and one who never comes back harms nobody, since admission still depends only on the tokens in the jar. The `farthest` limit keeps a runaway loop, which never waits, from pushing everybody's times into next week.

## Under somebody else's limit

The libraries are customers too. The courier who carries inter-library loans accepts 5 requests a second and no bursts. The map on each branch's page comes from a supplier with a monthly allowance. What does a good customer do?

First, do not find the limit by hitting it. Every refused call costs a round trip, delays your work and may count against you. If you know the rate, spread your calls out so that they never meet the wall.

```python
class Pacer:
    """Spreads calls evenly: each caller is given its own moment to start. Safe to share between threads."""

    def __init__(self, per_second, now=0.0):
        self.gap, self.free, self.lock = 1 / per_second, now, threading.Lock()

    def slot(self, now):
        """The moment at which this call may start; sleep until then."""
        with self.lock:
            start = max(now, self.free)
            self.free = start + self.gap
            return start
```

This is the leaky bucket used as a queue. Three hundred loans arriving at nine o'clock get slots 0.2 seconds apart, and the last leaves 59.8 seconds later. The lock is held only while the slot is worked out, and each thread sleeps outside it.

The wall belongs to the *account*, though, and not to your process. When four processes each run a pacer at 5 a second, the courier sees 20. Either give each a quarter, which wastes the share of any that is idle, or put the pacer's one number in the shared store and hand out slots from there, exactly as `take_shared` hands out tokens.

Second, decide who goes first inside your own allowance. A nightly job that re-checks 40,000 old loans takes 8,000 seconds at 5 a second, over two hours. If it is late one day and starts at 08:00, a librarian booking a van at 09:00 waits behind 22,000 calls. Give the people waiting a line of their own that is always served first, and let the job have the gaps. A `FairQueue` with a large weight for the desk does it, with the pacer deciding *when* the next call leaves and the queue deciding *which*.

Third, believe the headers. If the answer says that 50 units are available for the next 30 seconds, one lookup every 0.6 seconds uses them up exactly and never meets a refusal. If it says 429 with `Retry-After: 20`, then *every* worker that shares the key must stop for 20 seconds, and not merely the one that happened to receive the message. Put the "not before" time where they all look.

And fourth, ask. Limits are often a first guess made by somebody who has never met you. A polite message with a graph of your use and the reason for it gets a limit raised more often than people expect.

## Where the checks stand

A request passes several places that could refuse it, and each knows something that the others do not.

![Four boxes in a row: network edge, gateway, service, database. Under each, what it knows and what it can limit: addresses and sheer volume; the key, its rate and quota; the user, the real cost and searches in progress; only connections](08-checkpoints.svg)
<p align="center">Figure 13: The further in, the more is known about a request, and the more it has already cost</p>

| Place | Can refuse by | Cost of refusing here |
| --- | --- | --- |
| Edge or content delivery network | Address, country, sheer volume, addresses that do not exist | Nothing reaches you |
| Gateway | Key, plan, price of the action, quota | A lookup in the store |
| Service | Signed-in user, the thing being acted on, work in progress | Parsing, authentication |
| Database | Number of connections; how long a query may run | Everything before it |

Two rules sort most limits into place. Refuse as far out as the needed knowledge allows. And keep a last limit at the innermost resource, because every limit further out can be passed by. A nightly report written by your own colleague does not come through the gateway at all. It connects straight to the database, and only the database can tell it no.

That suggests a question for any list of limits: which traffic never meets them? Internal jobs, the old version of the API kept alive for one customer, the endpoint that receives other companies' webhooks, the health check that someone made clever. A loop with a bug is as likely to be yours as a customer's.

### One search, all the way in

Put the pieces together and follow one request. On a Tuesday at 16:05 a free reading tracker searches for "tides".

At the edge its address has sent four requests this minute, and nobody minds. The gateway looks the key up in its own memory: known, free plan, not blocked. The router says that this address means *search*, which costs 20 units, and 20 is less than the jar's 200, so the request can succeed in principle. Nothing has left the machine yet.

Now one script runs in the shared store, with three keys: the jar, today's quota and the searches in progress. All three have room, so all three are charged. That takes half a millisecond. Had the store been silent for five, the server's own small jar would have decided, and the count of unanswered questions would have gone up by one.

The request travels on with its class and its price attached. The API server has 11 of its 20 places taken, fewer than the 14 at which free apps stop, and admits it. The database works on the search for 62 ms and not 40, because "tides" is a common word in children's books. The service settles: 31 units, 11 more than the deposit. It gives back both places, its own and the customer's, in a `finally`. It writes a usage record of 31 units to the queue for the invoice.

The answer goes out with the books, and with three numbers: this cost 31, you have 169 left, and the jar is full again in 3.1 seconds.

Seven questions were asked on the way in, and between them they took one trip over the network. The whole apparatus added less than a millisecond to a request of about 65. Had any of them said no, the tracker would have learned which one, and when to come back: 429 from the jar, the quota or the count of searches, 503 from the server without a place.

## Quotas, plans and bills

Rate limits protect the service second by second; quotas shape use over a month, and they are where limits meet money. The free plan's 50,000 units a day is a fixed-window counter per key per day, and here the window edge does no harm to the customer. Say when the day ends, such as midnight UTC, because customers in other time zones will otherwise guess.

Paid plans raise the question of what happens at 100%. Some customers want a hard stop; others want to keep going and pay for the extra. Let them choose, and protect them from their own mistakes either way. Without a rate limit, a loop that sends 10,000 lookups a second for a weekend makes about 1.7 billion of them. At £0.10 per thousand, that is a bill of about £170,000 that nobody intended. The paid plan's 200 units a second would already have cut it to 35 million units, which is about £3,000 beyond the allowance and still a dispute. A monthly spending cap, set by the customer, with emails at 50%, 80% and 100%, turns that weekend into a short outage for one app and an awkward Monday.

### The counter that limits and the counter that bills

It is tempting to print invoices from the limiter's numbers. They were built for something else. A limiter may be a little wrong as long as it is fast. It fails open, it hands out batches that are never used, and it forgets everything when its store restarts. An invoice must be right, explainable line by line, and the same tomorrow as today.

So keep two. The limiter decides in the moment. Separately, every served request writes a usage record with its own identifier: who, what, how many units, when. The records go through a queue, are counted once each however often they are delivered (Chapter 5, Work That Can Wait, shows how), and are added up into daily totals that a person can inspect. Compare the two once a day. They will differ by a fraction of a percent, and the day they differ by ten percent you have found a bug in one of them.

Decide what a unit of use *is* before the first invoice. Does a refused request count? It should not. A request that failed because of your own error? No. One that the customer cancelled halfway through a two-second search? The work was done, and customers will argue; charge what the settled jar charged, and say so on the pricing page.

### Prices are instructions

Customers read a price list more carefully than any page of advice, and act on it. The libraries saw this three times, in this invented account.

At first every request cost one unit. The reading trackers did what that rewarded. They stopped looking up 24 books with 24 requests and wrote one search with 24 alternatives in it, which cost the database ten times as much and the customer a twenty-fourth. Requests fell by half that month, and the database got busier.

Then prices followed cost, and a new call was added: availability for up to 50 books at once, for 15 units, against 5 for a single book. A bookshop page of 24 books fell from 120 units to 15. Within a month four fifths of availability requests used the new call. Nobody had been asked to change anything. The real cost had fallen too, because one query for 24 books touches the same index pages once.

The third time was a mistake. An answer of "not changed since you last asked" (a 304, from Chapter 4, Caching With Care) was charged like a full answer. So nobody bothered to ask in that form, and the libraries sent the same three kilobytes again and again. Priced at a tenth of a unit, it became the commonest answer within weeks.

So look at a price list and ask what the cheapest way of using the service would be for a customer who cares about nothing else. That is what you will get. If it is also the cheapest for you, the prices are right.

### Will the month be long enough?

An email at 80% is more useful if it says what happens next. Two customers have both used 4 million of their 5 million units. One is on the 26th of the month and will finish it comfortably at that pace. The other is on the 9th.

The simplest forecast is a straight line: 4 million in 9 days is 444,000 a day, so the allowance ends during the 12th day. For anything used by schools or offices the straight line misleads, because weekends are quiet, and a forecast made on a Friday evening is always gloomy. Compare instead with the same customer's last month: "by the 9th of last month you had used 31% of the month's total" turns 4 million into a forecast of 12.9 million. Send the message once, when the forecast first crosses the allowance, and offer the two things a customer can do about it: raise the cap, or see which action is using the units.

### Changing a limit

Limits are part of the contract, even when no contract mentions them. A customer has built a nightly job around 200 units a second, and lowering it to 150 breaks the job as surely as removing a field from a response. Treat a decrease as a breaking change: announce it, give people weeks, show each customer the days in the last quarter on which the new number would have refused them, and let those with a good reason keep the old one for a dated period.

Increases have a trap of their own. A customer calls before a big event and somebody raises their limit by hand to ten times the plan's. Nobody lowers it again. Two years later the table of exceptions has 140 rows, and the "sum of all promises" from earlier in the chapter is a work of fiction. Give every exception an end date, an owner and a reason, and let it lapse by itself.

## Limits against abuse

Some limits defend against people, not mistakes. Login is the clearest case. Limit failed attempts per account, so one password cannot be guessed at speed, and per network address, so one machine cannot try many accounts. Avoid hard lockouts after a few failures: they let an attacker lock any member out of their account at will. Growing delays work better, such as one second after the fifth failure, doubling each time, together with a challenge such as a code sent by email. The United Kingdom's National Cyber Security Centre gives the same advice for the same reason: it prefers throttling, a growing delay between attempts, to locking accounts.

```python
class LoginGuard:
    """After `free` failures in a row each further one doubles the wait for that account, up to `longest` seconds."""

    def __init__(self, free=5, longest=900):
        self.free, self.longest = free, longest
        self.failures, self.not_before = {}, {}

    def wait(self, account, now):
        return max(0, self.not_before.get(account, 0) - now)

    def failed(self, account, now):
        n = self.failures[account] = self.failures.get(account, 0) + 1
        if n >= self.free:
            self.not_before[account] = now + min(self.longest, 2 ** min(n - self.free, 30))

    def succeeded(self, account):
        self.failures.pop(account, None)
        self.not_before.pop(account, None)


def guesses_in(seconds, guard):
    """How many wrong passwords somebody can try against one account in this time, never pausing longer than needed."""
    now, tried = 0.0, 0
    while (now := now + guard.wait("victim", now)) < seconds:
        guard.failed("victim", now)
        tried += 1
    return tried
```

Work out what the rule allows before trusting it. With waits that stop growing at 15 minutes, a patient attacker gets 17 guesses in the first hour, 109 in the first day and 2,893 in a month. Against a random password that is nothing. Against a member whose password is among the three thousand most common ones, it is a month's wait. So the delay needs a second rule beneath it: after a certain number of failures in a row, stop accepting passwords for that account by any route except a reset. The American standard for digital identity, NIST SP 800-63B, puts that ceiling at 100 consecutive failures, which this guard would reach within the first day of an attack.

The delay can still be turned into a weapon, since anybody can keep your account at a 15-minute wait by failing on purpose. Give devices on which the owner has signed in before their own, separate counter. The stranger's failures then slow down strangers, and the owner's own laptop is not affected.

A detail about memory: the two dictionaries grow by an entry for every name that anybody tries, including names that do not exist. Give the entries an expiry of a day. And answer in the same way, and in the same time, for unknown names as for known ones, or the limiter becomes a way of finding out who has an account.

Attackers who try leaked passwords from other sites spread their attempts thinly, across thousands of accounts and addresses, so no single limit is reached. The defence is a limit on the whole system's rate of failed logins: if failures jump from 50 a minute to 5,000, demand a challenge from everyone for a while. Scrapers that create many free keys meet a limit on sign-ups per address per day, and higher plans that require a verified payment method.

### What an address is worth

Before anybody has signed in, the network address is all you have. It is a weak name in two opposite ways.

Many people can share one. A school, an office or a hospital usually shows a single address to the world, and mobile networks put large numbers of customers behind one. A limit of 60 requests a minute per address is one page each for a small office. So use addresses only where a person needs few requests, such as signing up, set the number for a building and not for a person, and when it is reached ask for a challenge before you refuse.

And one person can have many. The successor of the old address format, IPv6, is so roomy that the smallest ordinary network, a single household's wireless network, has $2^{64}$ addresses, and a machine may pick a new one for every request. A limit per IPv6 address is no limit. Count the network, which is the first 64 bits. The European address registry's guidance is that home customers be given 256 such networks, a /56, so a determined person still has some room; when one /64 is over its limit, look at the /56 around it too.

```python
import ipaddress


def address_key(address):
    """What to count for a visitor known only by a network address: the address itself, or the /64 network of an IPv6 one."""
    parsed = ipaddress.ip_address(address)
    if parsed.version == 6 and parsed.ipv4_mapped:
        parsed = parsed.ipv4_mapped                        # ::ffff:192.0.2.7 is 192.0.2.7 in other clothes
    if parsed.version == 4:
        return str(parsed)
    return str(ipaddress.ip_network((parsed, 64), strict=False))


def visitor_address(connected_from, forwarded_for, our_proxies):
    """The nearest address on the path that is not ours. Everything to the left of it could have been made up by the visitor."""
    ours = [ipaddress.ip_network(network) for network in our_proxies]
    path = [part.strip() for part in forwarded_for.split(",") if part.strip()] + [connected_from]
    nearest = connected_from
    for address in reversed(path):
        try:
            parsed = ipaddress.ip_address(address)
        except ValueError:
            return nearest                                 # rubbish written by a stranger: stop at the last good one
        nearest = address
        if not any(parsed in network for network in ours):
            return address
    return nearest
```

The second function answers a question that sounds trivial: which address is the visitor's? Behind a proxy, the connection comes from the proxy, and the visitor's address is passed along in a header, usually `X-Forwarded-For`, to which each proxy adds the address it was contacted from. But the visitor can send that header too, with anything in it. If you take the first address on the list, as many programs do, a script writes a random one into every request and never meets a limit. Only the entries added by your own machines can be believed, and those are at the *right* end. So walk from the right, skip your own proxies, and stop at the first stranger. One of the incidents below is about getting this wrong in the other direction.

Two courtesies to finish. Addresses count as personal data under British and European law in many circumstances, so keep them in the limiter for hours and not for years. And publish a contact address on the page that a blocked visitor sees. The people you block by mistake are the only ones who will tell you about it.

## Case study: a hospital's text messages

A hospital trust sends text messages to patients through a provider that accepts 40 a second. Twenty-one clinics use the service all day for messages such as "Dr Osei is running 20 minutes late, please come at 09:20 instead". Together they send about 4 a second. Now and then a department sends to a long list. On a Monday at 09:05 the screening office invites 60,000 people to book an appointment.

The messages go out in the order in which they were submitted. At 40 a second the invitations take 25 minutes, and everything submitted after them waits behind them. A patient is told at 09:31 to come at 09:20.

**First idea: a limit per department.** Dividing 40 a second among 22 senders gives each 1.8. The clinics never notice. The screening office's list takes over nine hours, most of which the provider's line stands empty, because a clinic that sends nothing leaves its share unused. A fixed share wastes whatever its owner does not need.

**Second idea: refuse big lists.** The office is told "at most 500 at a time". What would happen? Somebody in the office would split the list into 120 files and spend the day uploading them. A refusal makes sense when the work may never need doing, or when the customer has a machine that can wait. Here the work is legitimate, all of it must be done, and the "client" is a person with a spreadsheet. A limit would only move the queue from the server into the office.

**What they built.** Turns. `recall_morning` makes up a morning of this shape, and `waits_by_customer`, from "Taking turns", serves it in one line and in a line per sender.

```python
def recall_morning(recall=60_000, others_per_second=4, minutes=40, seed=1):
    """Text messages of a hospital trust: ordinary ones all morning, and one department's recall five minutes in."""
    rng = random.Random(seed)
    arrivals = [(t, f"clinic {rng.randrange(21)}", 1) for t in random_times(others_per_second, minutes * 60, seed)]
    return sorted(arrivals + [(300.0, "screening", 1)] * recall)
```

| | Clinics' messages wait, on average | Longest | Later than five minutes | The recall is finished after |
| --- | --- | --- | --- | --- |
| One line | 8 min 41 s | 25 min | 56% | 25.0 min |
| A turn each | 0.01 s | 0.1 s | none | 27.8 min |

![Waiting time of each clinic message over 40 minutes. In one line it jumps to 25 minutes when the recall arrives at minute 5 and falls in a straight slope to zero at minute 32; with a turn each it lies along the bottom axis throughout](08-hospital.svg)
<p align="center">Figure 14: One department's list and everybody else's messages. Taking turns removes the slope at a cost of three minutes to the list</p>

The recall loses less than three minutes, because it gets every slot the clinics leave free. Nobody at the hospital had to agree on a number, which mattered more than the technology: the meeting about fixed shares had already lasted two weeks.

**The limit they did need** came from a complaint. A fault in a booking screen sent one man the same reminder 140 times in a night. The service was never in danger. What was being used up was the patient's attention, and his trust in the next message. So there is one hard limit, counted per *recipient*: four messages a day to one telephone number from all departments together, with an exact log, since the numbers are small. The fifth is not dropped. It goes to a list that somebody reads, because it may be the one that says the operation is cancelled. Messages that a doctor marks as urgent pass, and are counted.

**What would change the design?** If two departments sent large lists at once, each would get half of the spare room, which is fair and may be wrong when one is a vaccine recall and the other a satisfaction survey. Then use the weights. But decide them by kind of message, with somebody medical in the room, and not by department, or every department will describe itself as urgent.

## Case study: running pupils' programs

A charity runs a website on which pupils learn to program. They type a few lines and press Run, and the program is executed in a sandbox on the charity's machines, which have 40 cores. There are 640 schools. Lessons begin on the hour, and in the first minute of a busy one 120 classes of 30 pupils each press Run: 3,600 programs, 60 a second.

A typical program needs 0.2 seconds of a core. But beginners write loops that never end, about 3 in every 100, and those run until the site's limit of 10 seconds stops them. The average cost is

$$0.97 \times 0.2 + 0.03 \times 10 = 0.494 \text{ s}$$

and 61% of all the computing goes on programs that will never finish. Sixty a second keep about 30 of the 40 cores busy.

**The limit they had** was the usual one, 60 runs a minute per network address. It had been copied from the login page. A class of 30 behind one school address pressed Run twice, and the third time the whole class was told "Too many requests, slow down". Teachers called it the wall. The logs showed that no single pupil had ever exceeded 11 runs a minute.

What is being shared here? Cores, for as long as a program runs. So count programs in progress and seconds used, and forget about requests.

*One program at a time per pupil.* When a pupil presses Run while an earlier program is still running, the earlier one is stopped and the new one starts. This is a concurrency limit of one that never produces an error message: the newest press is the only one the pupil still cares about. It also removes the pupils' own way of multiplying the damage, which was to press Run again whenever a program seemed stuck.

*Two seconds instead of ten.* The average falls to $0.97 \times 0.2 + 0.03 \times 2 = 0.254$ seconds, and the busiest minute needs 15 cores instead of 30. This one number did more than any limiter could. A pupil whose program honestly needs longer sees a button, "Give me 10 seconds", which three in a thousand press. Before you limit how often people may ask, look at what the most expensive answer costs, and ask who needs it.

*A turn per class, not per pupil or per school.* When the cores are all busy, waiting programs line up by class. On ten free cores the ordinary programs of a class of 30 are done in under a second. A school that runs an all-day coding fair takes its turns like everyone else.

*An allowance for the day, in seconds of computing.* Each school may use two hours of core time a day, taken with a deposit and settled, as in `SettledJar`. A class uses about $30 \times 25 \times 0.254 \approx 190$ seconds in a lesson of 25 runs each, so an ordinary school with four such lessons uses a tenth of it. It exists for the day on which somebody finds that free computing can be turned into money, and it has caught two such people, neither of them a pupil.

Not one of the four is a number of requests per minute. And the message "Too many requests" has disappeared from the site, because at no point is there anything that a well-meaning child could be told to do differently.

## Case study: nine hundred front doors

A housing association manages 900 shared front doors, with 20 flats behind each. Residents open them with a fob, or by typing a four-digit code on a keypad. Each flat has its own code. The security adviser recommends the usual protection: after five wrong codes, lock the keypad for half an hour.

Two facts make this harder than a login page. It is January, and the resident who has forgotten her fob and mistypes her code is 84. Refusing her may be the most dangerous thing the system ever does. And no request says *whose* code is being tried. The keypad sees four digits. Failures cannot be counted per flat, only per door.

Work out the risk first. There are 10,000 possible codes and 20 of them open the door. A guess has a chance of 1 in 500.

```python
def chance_guessed(codes, live, tries):
    """The chance that `tries` different guesses include at least one of `live` valid codes, out of `codes` possible ones."""
    missed = 1.0
    for i in range(min(tries, codes)):
        missed *= max(0, codes - live - i) / (codes - i)
    return 1 - missed
```

A guess takes about five seconds to type. With no limit, an eight-hour night allows 5,760 of them, and one of the 20 codes is found almost certainly; half the time it takes under half an hour. With the adviser's rule the same night allows about 80 guesses, and the chance falls to 15%. But the price is that any passing teenager can close a door to 20 households by pressing five keys, and then do it again.

| Rule | Guesses in a night | Four digits, 20 live codes | Six digits, 20 live codes |
| --- | --- | --- | --- |
| No limit | 5,760 | over 99.9% | 11% |
| 30 seconds' pause after each wrong code from the fifth on | 960 | 87% | 1.9% |
| Half an hour's lock after five | 80 | 15% | 0.16% |

Read down the third column. No rule for the keypad that a resident could live with makes four digits safe. Read across, and two more digits do more than any rule. **A limit multiplies the cost of guessing by a constant. A longer secret multiplies it by a hundred.** The limit is there to make the arithmetic of the secret work, and it cannot stand in for it.

The association chose six digits with the short pause, and changed two more things. The code now begins with the flat's number, so that failures can be counted per flat. A stranger who works on flat 7 slows down flat 7's codes, and the lady in flat 12 types hers without waiting. That turned a problem without a "who" into one with it. And the fob reader ignores all counts: the pause applies to the keypad alone, so a resident with a fob is never kept out by somebody else's failures.

Some details could only have come from the door. The keypad works when the network does not, so the counters live in the keypad. They survive a power cut, because the first thing a patient burglar tries is to switch the power off and on, which on the old model reset the count to zero. The pause is spoken and shown, "please wait 30 seconds", since a silent one looks broken and makes people press harder. After 50 wrong codes in a night, the system alerts a person. And the door always opens from the inside, whatever the limiter thinks.

## Case study: the parish registers

A county archive has put 3.1 million photographed pages of parish registers online, free and without sign-up. Some 40,000 people a month use them to trace their families. The site has become slow, and the bill for sending images has risen to £3,500 a month. The log shows why: three visitors are each fetching everything, page after page, about once a week.

One page is 1.2 MB, so a full copy is 3.7 TB. Three copies a week make some 48 TB a month, which at an illustrative £0.07 a gigabyte is £3,400 of the £3,500. The 40,000 people, looking at about 30 pages each, account for the rest.

The first request to the developers was for a limit of 30 pages a minute per address. They tried it on paper, replaying a week of the log. It would have refused the reading room of the record office next door, where 25 family historians share one address on a Thursday. It would have refused two local-history societies. And it would have done nothing about the largest of the three harvesters, which used 4,000 different addresses and took one page every thirteen minutes from each. A limit by address, the only "who" they had, would stop the wrong people.

So somebody did something unusual and tried to find out who the three were. Two had put a contact address in the header that names the program. One was a university group building a search index of handwriting; one was a family-history company; the third, which had not left an address, was found through its network's owner and turned out to be another family-history company. All three wanted the same thing: every page, once, and afterwards whatever had changed. They came back every week and took everything *because the site had no way of telling them what was new*.

The archive now publishes the whole collection as 310 large files on storage where the person who downloads pays for the transfer, and a small list, updated every night, of pages added or replaced. About 20,000 pages a month change. For the three harvesters together that is $3 \times 20{,}000 \times 1.2\text{ MB} = 72$ GB a month, which costs the archive £5. They switched within a fortnight, since fetching eighteen thousand pages an hour, every hour, had been a nuisance for them as well.

There is still a limit. Visitors without an account share a class that is shed first when the image servers are busy, and an address that asks for more than 3,000 pages in ten minutes is shown a page that says where the large files are. Almost nobody meets it, and those who do are being told something useful.

Compare the four organisations. The hospital had work that all had to be done, and needed an order. The schools had honest users and expensive mistakes, and needed a cheaper worst case. The doors had a weak secret that no limit could rescue. The archive had visitors whose needs were not being served, and who made do in the most expensive way there was. In each, somebody had begun by asking for a number of requests per minute.

## Six small limiters

All six went live, and all six had tests. Read the code before the paragraph under it, and ask of each: who is refused who should not be, or let in who should not be?

**One.** A counter in a shared store.

```text
n = store.incr(key)
if n == 1:
    store.expire(key, 60)
return n <= limit
```

If the process stops between the two commands, the key has no expiry. It counts up for ever, and once it passes the limit that customer is refused until somebody deletes the key by hand. The chance is tiny per request, and with millions of keys a day it happens weekly. The customer's report will be baffling: "blocked since Tuesday, although we send nothing". Create the counter and its expiry in one step, with a script or a single command that does both.

**Two.** A jar kept in whole tokens, to save space.

```text
earned = int((now - updated) * per_second)
tokens = min(size, tokens + earned)
updated = now
```

At 10 tokens a second, a client that asks every 50 milliseconds earns half a token each time, which `int` turns into nothing, and `updated` moves on regardless. The jar never refills. The *busier* the client, the less it is allowed, down to zero, while a slow client gets its full rate. Move `updated` forward only by the time that the whole tokens took, or keep the fraction, as `TokenJar` does.

**Three.** The daily quota is checked, the work is done, and then the use is recorded.

```text
if used_today(key) + price <= quota:
    result = search(query)            # takes 40 ms, sometimes 12 s
    record_use(key, price)
    return result
```

Between the check and the record lie 40 milliseconds in which any number of other requests see the old total. A client that sends 500 searches at once with 20 units left gets all 500. Tests send one request at a time and pass. Take first and give back on failure, which is the deposit again.

**Four.** The gateway limits each customer's use of each address.

```text
key = customer + ":" + request.path       # "app77:/books/9780000000019"
allow = limiter.take(key, limit=10)
```

Each book has its own address, so a client that walks through a million books uses a million separate jars, each of them full. The limiter is running, its store is filling up, and nothing is ever refused. Count by the *pattern* of the address, `/books/{isbn}`, which the router knows, and be careful with unknown addresses: count all of them together as one.

**Five.** A penalty for those who keep trying.

```text
if limiter.take(key) > 0:
    penalty[key] = min(3600, penalty.get(key, 1) * 2)
    block(key, penalty[key])
```

The penalty doubles at every refusal and never comes down. A well-behaved app that touches its limit once a day for a fortnight is blocked for an hour on the twelfth day, for the same offence that cost it two seconds on the first. A growing penalty needs a way back: halve it for every hour without a refusal, or forget it after a day.

**Six.** The configuration of a new gateway.

```text
limit: 600
window: 60
```

The old gateway read the window in seconds and the new one reads it in milliseconds. Six hundred requests per 60 milliseconds is ten thousand a second: for practical purposes, no limit. Nothing failed, so nothing was noticed. Write units into names, `window_seconds: 60`, and after every change to a limiter send one test key over its limit on purpose and see it refused. A limiter that has refused nobody for a month is broken as often as it is generous.

## Four incidents

No real organisation had any of these. The parts they are made of are ordinary.

### No limits since March

A national park takes bookings for its 60 campsites. The limiter's jars live in a small shared store, and the code around it reads: on any error, allow.

| Time | Event |
| --- | --- |
| 3 March | The store's password is changed in the yearly rotation. The booking servers are not on the list of its users |
| 3 March to 11 April | Every call to the limiter fails at once and is allowed. Pages are slightly *faster* than before |
| 11 April, 07:00 | Bookings for August open. One visitor's browser extension checks all 60 sites for all 31 nights, over and over: 900 requests a second |
| 07:04 | Pages take 9 seconds. The team sees traffic at three times last year's and starts more servers |
| 07:20 | More servers, more connections, slower database. Pages take 20 seconds |
| 07:41 | Somebody asks why the limiter has not stopped "whoever that is". The graph of refusals shows zero. "So nobody is over the limit" |
| 07:55 | Somebody asks when it last showed anything else |

*Believed:* the opening day is simply bigger than last year. *True:* 70% of the traffic was one browser, and the limiter had been off for 39 days. The team had decided to fail open, which was right, and had not decided how they would find out, which was the mistake. A graph of refusals at zero has two meanings, and they had drawn only one.

*Fixed* by blocking one address at the edge at 07:58, and the password at 08:10. *Changed afterwards:* every "allowed because the limiter could not answer" is counted and raises an alarm. Local jars on each server take over when the store fails, so failing open no longer means no limit. And every minute a test key deliberately asks for more than its allowance. If it is *not* refused, somebody is called. That last one is cheap, and it covers the reasons nobody has thought of.

### Everybody lives at the same address

A company that books swimming lessons limits sign-in attempts to 20 a minute per address. On a Wednesday it moves its site behind a content delivery network, to make pictures faster. The change takes effect at 16:00, just as the autumn term's places are released.

By 16:06 half of the parents cannot sign in. "Too many attempts, please wait." They wait, and try again.

*Believed:* an attack. The graph supported it: sign-in attempts had gone from thousands of addresses to 38, and those 38 were being refused furiously. The team lowered the limit from 20 to 5.

*True:* the 38 addresses belonged to the delivery network. The application took the address from the connection, which had been right for six years. Now every connection came from one of the network's machines, and each of those carried hundreds of parents.

![Two bar charts of sign-in attempts per address. Before the change, many addresses with one or two attempts each, all under the line at 20. After it, 38 addresses with around 100 each, all far above the line](08-one-address.svg)
<p align="center">Figure 15: The same parents before and after the change. A limit per address measures whoever is on the other end of the wire</p>

What gave it away was that the first person from the company itself to be refused was sitting in the office, and had tried once.

*Fixed* at 16:40 by raising the limit out of the way. *Changed afterwards:* the application reads the forwarded address with a function like `visitor_address` and a list of the network's machines. That list belongs to somebody else and changes, so it is fetched daily from the provider's published ranges, and a day on which it cannot be fetched raises a warning. The team also asked what would have happened had they simply taken the *first* address in the header, as one quick fix proposed. The parents would have been able to sign in, and so would a password-guesser with a random number generator. And the dashboard gained a figure that would have named the fault at a glance: the number of distinct addresses seen per minute. An attack from many places sends it up. This had sent it down from 3,100 to 38.

### Midnight

A weather archive lets 900 research projects download old observations, 50,000 units a day each, resetting at midnight UTC. Nearly all of them run into the quota before the evening, because climate models are hungry. Their programs then do what the documentation says: they wait until the time given in `Retry-After`, and start again.

At midnight 900 full jars of 200 units are emptied at once, 180,000 units. The archive's database does 12,000 a second, so that is 15 seconds of work in the first instant. After it, 900 projects at 10 units a second need 9,000, for 83 minutes, until the day's quota is gone. For the other 22 hours and 37 minutes the machine is nearly idle.

*Believed,* for almost a year: the archive needs a bigger database, since it is overloaded every night at the same time and its backup, which also starts at midnight, keeps failing. The larger machine was on order.

*True:* the same work spread over the day would be $900 \times 50{,}000 / 86{,}400 \approx 520$ units a second, one twenty-third of what the machine can do. The archive had built a starting pistol and was firing it every night.

![Units a second over 24 hours. With one midnight for all, a block of 9,000 units a second for the first 83 minutes and nothing afterwards; with a midnight for each project, a level line at about 520](08-midnight.svg)
<p align="center">Figure 16: The same 900 quotas and the same work. Only the moment at which each day begins differs</p>

*Fixed* by one argument. `DailyQuota` takes an `offset`, and each project's day now begins at a moment worked out from a hash of its key, somewhere in the 24 hours. The first night after the change was the quietest on record. Two researchers wrote to ask why their quota reset at 14:12:07, and were satisfied by the answer. The order for the larger machine was cancelled.

A limit is a signal to thousands of programs, and programs obey exactly. Whenever a limiter gives many customers the same moment, whether in `Retry-After`, at the turn of a window or at the end of a quota, it has made an appointment on their behalf.

### The limit that nobody had ever met

A group of 70 small museums publishes its collections through one shared service. After a slow autumn the team writes a good limiter, tests it well, announces it on the developers' page and turns it on, on a Monday at 10:00. Each key may use 50 units a second, which is ten times the average.

Nothing happens. At 11:00 the team closes the task.

On Tuesday at 09:30 a museum in the north rings: its gallery screens have been blank since opening time. A second follows. At 10:15 a journalist asks why the national collections portal shows 40% fewer objects than last week.

*Believed:* the limiter had been live for a day without trouble, so this was something else. *True:* the trouble was at night. The museums' screens are filled at 02:00 by a job that reads the whole collection, at 400 units a second for twenty minutes, as it had for three years. At 50 a second it was refused, logged one line, and gave up. The portal's own nightly copy was treated in the same way. Neither had ever been told that the page of limits applied to it. The jobs were older than the page.

*Fixed* by switching the limiter to "count but do not refuse" at 10:40 and running the jobs again by hand. That switch had existed all along. *Changed afterwards:* the switch is now the first step of every new limit and stays on for a full month, so that weekly and monthly jobs are seen. The names on the list of those who *would* have been refused are written to, one by one, before anything is enforced. There were nine. Seven changed their program within a week, and two were given a higher limit with an end date. The next section describes that way of working.

The average had been the wrong thing to multiply by ten. The people who meet a limit are never average.

## Turning limits on

A service that has never had limits has customers who rely on that. The order below is the one the libraries used, and it takes about three months.

### Choose the numbers from the log

Do not begin with a round number. Begin with a day of requests, and ask of each candidate limit: whom would this have refused?

```python
import collections


def made_up_log(apps=600, seconds=1800, seed=1):
    """An invented half hour of free apps, in order: (moment, app, units). An app draws pages; a page is a burst of requests.
    One app in a hundred is a loop that never pauses."""
    rng, log = random.Random(seed), []
    for app in range(apps):
        if app % 100 == 0:
            log += [(i * 0.1, app, 5) for i in range(seconds * 10)]         # 50 units a second, without a break
            continue
        pages_per_second = rng.lognormvariate(-6, 0.8)
        page = [20] * rng.choice([0, 0, 1, 1, 2, 3, 5]) + [1] * rng.randrange(3, 51)
        for start in random_times(pages_per_second, seconds, seed * 100_000 + app):
            log += [(start + i * 0.02, app, units) for i, units in enumerate(page)]
    return sorted(log)


def dry_run(log, size, per_second):
    """What a jar per app would have done to this log. Returns (share of apps ever refused, share of requests refused)."""
    jars, asked, refused = {}, collections.Counter(), collections.Counter()
    for now, app, units in log:
        jar = jars.setdefault(app, FullAt(size, per_second, now))
        asked[app] += 1
        refused[app] += jar.take(now, units) > 0
    return sum(n > 0 for n in refused.values()) / max(1, len(asked)), refused.total() / max(1, asked.total())
```

The log here is made up, with 549 active apps of which six are loops. Your own log replaces it, and `dry_run` stays as it is.

| Rate | Jar | Apps refused at least once | Of those, loops |
| --- | --- | --- | --- |
| 10 a second | 50 | 302 | 6 |
| 10 a second | 100 | 117 | 6 |
| 10 a second | 150 | 28 | 6 |
| 10 a second | 200 | 12 | 6 |
| 10 a second | 300 | 6 | 6 |
| 2 a second | 200 | 43 | 6 |
| 20 a second | 200 | 10 | 6 |
| 50 a second | 200 | 0 | none is caught |

![Share of honest apps refused against the size of the jar, falling from 86 percent at 25 units to 20 at 100, 4 at 150, 1 at 200 and none at 300; the share of the loops' requests refused stays near 80 percent all the way](08-dry-run.svg)
<p align="center">Figure 17: Replaying the log at 10 units a second. The jar decides how many honest apps are bothered. It makes no difference to the loops</p>

Two things stand out. The honest apps care about the *jar* and hardly at all about the rate, because their average use is tiny: the median one uses 0.14 units a second. The loops care about the *rate* and not at all about the jar. So the two numbers can be chosen separately. Take the smallest jar at which the curve has flattened, 200 here, and any rate that is far above an honest average and far below what a loop would take. This is where the free plan's numbers came from.

And look at the six honest apps that a jar of 200 still refuses. They opened two heavy pages within a few seconds. For them, now and then, a page arrives with a few covers missing. That is a decision to make with your eyes open. The libraries kept 200, wrote to the six, and offered a batch call that fetches fifty books at once.

### Hold or refuse?

There is something between yes and no. A request that would fit in half a second could simply wait half a second inside the server and then run. The app notices nothing but a slightly slow answer. How far does that carry?

```python
def held_or_refused(log, size, per_second, patience):
    """Like dry_run, but a request that needs to wait no more than `patience` seconds is held and then served.
    Returns (apps ever refused, requests refused, requests held, seconds spent holding them)."""
    jars, refused, held, seconds = {}, collections.Counter(), 0, 0.0
    for now, app, units in log:
        jar = jars.setdefault(app, FullAt(size, per_second, now))
        wait = jar.take(now, units)
        if 0 < wait <= patience:
            jar.full_at = max(jar.full_at, now) + units * jar.step          # lend it the tokens that are still growing
            held, seconds = held + 1, seconds + wait
        elif wait > 0:
            refused[app] += 1
    return len(refused), refused.total(), held, seconds
```

Here are the 543 honest apps of the same log with a jar of only 100, and what each patience means for one of the loops:

| Longest wait | Honest apps refused | Their requests refused | Their requests held | A loop keeps this many waiting |
| --- | --- | --- | --- | --- |
| None | 111 | 11,610 | 0 | 0 |
| 1 second | 96 | 7,338 | 7,532 | 2 |
| 5 seconds | 22 | 785 | 14,269 | 10 |
| 10 seconds | 6 | 260 | 14,798 | 20 |

The last row refuses exactly as many as a jar of 200 without waiting, and that is no accident. Tokens lent for up to $p$ seconds are $p \times r$ further units, so patience of 10 seconds at 10 a second *is* another 100 units of jar. The difference is what happens to them. A bigger jar lets the burst through at once. Holding lets it through evenly, at 10 a second, which is the leaky bucket again.

Holding is paid for in places. By Little's law a loop that gets 2 requests a second through and is held for 10 seconds each time keeps 20 waiting all day, the whole of one server. So hold briefly, half a second or so, where the work behind is sensitive to bursts, and only while there are places to spare. For everything longer, an honest refusal with a time on it uses nothing of yours, and lets the client decide what else to do meanwhile.

### Count, tell, slow down, refuse

| Step | What happens | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Count | The limiter runs and always says yes. What it would have refused is recorded per key | A full month, so that monthly jobs have run | Nothing to undo |
| 2. Tell | Every response carries the headers. Those who would have been refused get a message with their own graph | Everyone on the list has answered, or been called | Stop sending |
| 3. Enforce for new keys | Keys created from today have the limits from their first request | Two weeks without a surprise | A switch per class of key |
| 4. Enforce in slices | The limit applies to 5% of old keys, chosen by hash, at five times its final value; then to more keys; then at lower values | Refusals match the count from step 1 | Turn the share to zero |
| 5. Finish | All keys, the final numbers, exceptions listed with end dates | Always watching | The switch from step 1, kept for ever |

Step 1 is the important one, and many limiters have it built in. In nginx it is a directive called `limit_req_dry_run`, which counts the excess and lets it through. Step 4 goes by key and not by request, so that one customer has one experience. And the switch back to "count only" must work without a release, in seconds, by anyone on call. The museums' incident lasted over an hour longer than it had to, because nobody on duty knew that it existed.

### Test the limiter as you would test a lock

A limiter has two duties, to refuse and to admit, and a test that covers only one of them passes for a limiter that is stuck.

Compare it with a slow and obviously correct version: keep every allowed request in a list, and before allowing another add up the list. Feed both the same few thousand random sequences, with a clock that the test controls. Race thirty threads for a jar of 25 and count exactly 25. Then break the limiter's surroundings: store down, store slow, store wiped in the middle, clock moved by an hour.

Finally run the load test that matters, at ten times your peak and mostly refusals. Send 2,400 honest requests a second mixed with 24,000 from three greedy keys. The honest ones should be as fast as on an empty system. If they are not, your refusals are too expensive, and the usual culprit is a log line written for each one.

## Running limits

### What to measure

| Measure | What it tells you |
| --- | --- |
| Refusals per limit, *and per customer* | The total says little. One loop with a million refusals looks like a disaster and is a success |
| Number of different customers refused in the last hour | The one that tells you whether people are being hurt |
| Allowed because the limiter could not answer | Whether you have limits at all |
| Time taken by the check, at the 99th percentile | Every request pays it |
| Demand against the safe level, and places in use against places available | How near you are to shedding |
| Work shed, by class | Whether the desks are still protected |
| The ten biggest customers by units, and their share | Who to talk to. Over half from one key is a business risk as well as a technical one |

The last row needs a count per customer, which is simple for 3,000 keys and heavy for a hundred million addresses. There is a pretty way to find the biggest few in a fixed amount of memory. Metwally, Agrawal and El Abbadi published it in 2005 under the name *Space-Saving*. Keep a fixed number of counters. A customer who has one gets it raised. A stranger takes over the *smallest* counter, name and count together, and carries on from there.

```python
class TopSpenders:
    """Finds the biggest customers of a stream with a fixed number of counters. A count is never too low,
    and too high by at most the total divided by the number of counters."""

    def __init__(self, counters):
        self.counters, self.spent, self.maybe = counters, {}, {}

    def add(self, customer, units=1):
        if customer not in self.spent and len(self.spent) >= self.counters:
            least = min(self.spent, key=self.spent.get)
            self.maybe[customer] = self.spent[customer] = self.spent.pop(least)     # inherits the count, as a possible error
            del self.maybe[least]
        self.spent[customer] = self.spent.get(customer, 0) + units
        self.maybe.setdefault(customer, 0)

    def top(self, n):
        """[(customer, at least, at most)], the largest first."""
        order = sorted(self.spent, key=self.spent.get, reverse=True)
        return [(c, self.spent[c] - self.maybe[c], self.spent[c]) for c in order[:n]]
```

Giving a stranger somebody else's count looks outrageous, and it is what makes the method safe. The counters always add up to everything that was ever spent, so with $m$ of them the smallest is at most a $1/m$ share of the total. Nobody can inherit more than that, which bounds the error. And a customer who really spent more than that share can never be missing, because to be thrown out it would have had to be the smallest. With 100 counters, everybody responsible for more than 1% of the load is on the list, guaranteed, whatever the other hundred million do. (Finding the smallest by searching, as here, is fine for 100 counters; larger tables keep them in order.)

### Alarms

Nobody should be woken because a customer was refused. That is the limiter doing its work. Wake somebody for these:

- *Requests allowed because the limiter could not answer*, above zero for ten minutes.
- *The test key was not refused*, twice in a row.
- *A branch desk was shed*, even once. The reserved places are supposed to make it impossible.
- *Many customers refused at once.* On an ordinary day about 12 different apps are refused in half an hour. At 60 it is no longer about them. Either a limit was changed, or prices were, or everybody's clock has the same appointment.

In working hours, send a message to the team when a single paying customer has been refused for an hour. The call that begins "we noticed that your nightly job is being slowed down" is the best one a support team ever makes.

### A runbook

![A decision tree. Customers complain of refusals. Is it 503? Then the service is full: look for who grew, protect the desks. If 429: one customer or many? One: read out their graph; loop, new job, or a wrong price. Many: did a limit, a price or the network path change today? If so undo it; if not, look for a shared moment such as midnight](08-runbook.svg)
<p align="center">Figure 18: The first two questions are answered by the status code and by the number of customers affected</p>

Beside the tree in Figure 18, the libraries' page lists the levers from mildest to strongest: raise one customer's limit for a day, with the end date filled in; switch one limit to "count only"; lower the free class's share of places from 70% to 40%; serve a share of free visitors with `keeps`; block one key; block one network at the edge. Each has the command written out, the name of the person to tell, and what customers will see. The last line says that restarting the limiter's store refills every jar at once, which gives each of 3,000 customers a fresh burst at the worst possible moment.

### Raising a limit for somebody who asks

A paying customer writes: "We are being refused. Please double our limit." Four answers are possible, and the graph of their use decides which is right.

If their use is flat, with short refusals at the top of each hour, the *burst* is the problem. A bigger jar costs you little. If it is a level line at exactly the limit, all day, they have a loop or a backlog, and doubling the limit doubles the line; ask what the job is for. If their units are far above their requests, they are using an expensive call, and one line of advice may save them more than a new plan. And if the use has grown steadily with their business, they need the larger plan, and you should be pleased.

Check the sum of promises before you say yes. Then set an end date anyway.

## What it costs

Limits are bought with money, with latency and with other people's patience. The prices below are illustrative. For the libraries, a month looks like this:

| Item | A month |
| --- | --- |
| Shared store for the jars, two small machines | £120 |
| Half a millisecond on every request | No money, and nobody has noticed |
| An engineer's day and a half, at £400 | £600 |
| Support: 30 questions about refusals, a quarter of an hour each at £30 an hour | £225 |
| Together | £945 |

What would no limits cost? A second database big enough to absorb a loop does not exist. A loop takes whatever there is. But suppose they simply bought room for the first morning of term, 21,160 units a second at 70% busy. That is nearly twice the present 32 cores: another machine at £620, a way to split the reads between the two, and somebody to look after it. The room would be used on perhaps ten mornings a year. Shedding the free apps and some of the paid ones' requests for twenty minutes on those mornings costs nothing but goodwill, and an email the week before ("please spread your start-of-term refresh over the night") recovers most of that.

The items people forget are on the customers' side. Three thousand developers each need an hour to understand a limit and handle a 429 properly. If your numbers are badly chosen or badly explained, that is where the largest cost of the whole undertaking falls, and it appears on nobody's budget. A clear page, a real example of a refusal and a test key that can be refused on purpose are cheap by comparison.

When is it right to have none? For a service used by one team, whose twelve users sit in the same corridor, a limit on running queries in the database and a cap on connections do everything that is needed. The catalogue began like that. Its first per-key limit was written in the week after its first loop.

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| A whole school is blocked by a network-address limit | Many keys behind one address all refused | Limit by API key; keep address limits generous |
| A race lets extra requests through | Allowed counts above the limit in logs | Check and change in one atomic step |
| The limiter's store is down and everything is refused | Errors from the limiter; total refusals | Fail open with local limits; time limit and breaker |
| The limiter has been failing open for weeks | Refusals at zero; a test key that is not refused | Count and alarm on "allowed because it could not answer" |
| Clients retry at once after a 429 | Refusals climb, from the same keys | `Retry-After`; documented backoff; growing penalties |
| Obedient clients all return in the same second | A comb of spikes, each exactly as told | A different time for each; an offset for each quota's day |
| Expensive actions counted as cheap | Database busy, request counts normal | Price actions by cost; settle afterwards |
| Load spikes at the top of each minute | A sawtooth in request rates | Sliding counter or jar instead of fixed windows |

## How it changes as you grow

| Stage | How limits work |
| --- | --- |
| One server | A jar per key in memory; 429 with `Retry-After` |
| A few servers | Jars in a shared store with atomic updates, or batches; local limits if the store fails |
| Many servers in several regions | Batches per region, quotas reconciled in the background, shedding by priority, capacity adjusted from response times |

## A mock interview: labels in twelve languages

This is forty-five minutes cut down to ten. The indented remarks are the interviewer's notes.

**Interviewer:** We run a service that translates exhibit labels for museums. There are 400 of them. We pass the text to a translation supplier and pay by the character. Last month one museum cost us more than all the others together. Design limits.

**Candidate:** Let me start with what we're protecting. Is the trouble the money, or also the supplier's capacity, or our own servers?

**Interviewer:** What would change?

**Candidate:** Almost everything. If it's money, I'd count characters over a month and I don't care about bursts. If it's the supplier's capacity, I'd count requests per second and not care about the month. Our own servers mostly wait, so I'd guess they're not the problem.

**Interviewer:** Money first. The supplier also allows us 50 requests a second. The budget is £6,000 a month and we pay £15 per million characters.

> A good opening. Two different limits have been separated before either has been designed, and the interviewer has been made to supply the numbers.

**Candidate:** So the budget buys 400 million characters. A million per museum on average. How long is a label, and how many languages?

**Interviewer:** About 600 characters. Up to twelve languages.

**Candidate:** Then a museum with 80,000 objects that turns on all twelve languages at once needs 80,000 times 600 times 12, which is 576 million characters. £8,640. That's last month's museum.

**Interviewer:** It is. What do you do?

**Candidate:** Each museum gets a rate limit. Say a token bucket per museum, 2 requests a second with a burst of 20, in Redis so all servers share it. Over the limit they get a 429 with Retry-After, and...

**Interviewer:** How many characters could one museum send in a month under that?

**Candidate:** Two a second is about 5 million requests a month. At 600 each that's 3 billion characters. £46,000. That doesn't protect anything.

> The candidate reached for the familiar tool and was asked for a sum. What matters is what happens next.

**Candidate:** I answered the wrong question. I said at the beginning that money needs a monthly count and then designed for bursts. Let me go back. The unit is characters sent to the supplier. The period is the month. Each museum gets an allowance, one million characters included, and the count has to be checked before we call the supplier, since afterwards the money is spent.

**Interviewer:** The big museum needs 576 million. Is the answer no?

**Candidate:** The answer is a quotation. When somebody turns on twelve languages for 80,000 objects, we know the size before we translate anything. So the screen says "this is 576 million characters, £8,640, about 27 hours", and somebody at the museum approves it or picks three languages. That's not really a rate limit, it's a purchase. A limit that surprises people at 100% is worse than a price they see at zero.

**Interviewer:** Twenty-seven hours?

**Candidate:** 80,000 times 12 is 960,000 calls. At 50 a second that's 19,200 seconds, a bit over five hours, if they have the supplier to themselves. I shouldn't give them all of it. If bulk work gets 10 a second, it's 96,000 seconds, about 27 hours.

> A strong recovery: the mistake was named, the design changed at the root, and the number that slipped out was explained when asked.

**Interviewer:** While that runs, a curator at another museum corrects a typing error in one label and wants to see the translations.

**Candidate:** She should wait a second, not a day. Two lines: people waiting at a screen first, bulk work in the gaps. Within the bulk line, museums take turns, so that two big imports share it equally and a third small one isn't stuck behind both. And I'd hold a few of the 50 a second back for the interactive line so it never has to wait for a bulk call to finish.

**Interviewer:** Two servers check the same museum's allowance at the same moment. 5,000 characters are left and each has a label of 4,000.

**Candidate:** Check and take in one step in the store. The first gets it, the second is refused. If the call to the supplier fails, we give the characters back.

**Interviewer:** What if the server dies between taking and giving back?

**Candidate:** Then the museum has lost 4,000 characters, six pence. I can live with that in the live counter, as long as the invoice comes from the record of calls that succeeded and not from that counter. Once a night I'd set the live counter from the records.

> The two counters have been separated without a hint. Many candidates try to make one number serve both, and end up with a distributed transaction.

**Interviewer:** The store that holds the allowances goes down. Open or closed?

**Candidate:** For most services I'd say open. Here every call spends money that we can't get back... How much could we lose? The supplier's own limit caps us at 50 a second, times 600 characters, is 30,000 characters a second. That's 45 pence a second, £1,620 an hour. So fully open is bad, but it isn't endless. I'd let the interactive line through with a small limit per server, because a curator fixing a label costs about a penny a language. Bulk work stops until the store is back. Nobody is waiting at a screen for it.

**Interviewer:** Good. Can you spend less without limiting anybody?

**Candidate:** Yes, and I should have asked earlier. Don't translate the same text twice. "Oil on canvas" must appear thousands of times. A table from the source text and language to the translation, kept for good, checked before the allowance is touched. And when a label changes by one word, only send the sentence that changed, if the quality holds up. I'd want to measure how often texts repeat before promising a number.

**Interviewer:** Last question. How do you roll this out to 400 museums who have never had a limit?

**Candidate:** Count for a month without refusing. Then I know who would have been stopped. The quotation screen can go live at once because it stops nobody, it only informs. After the month, I'd write to the museums that would have passed their million, with their own numbers. Probably five or ten of them. Then turn on refusals for new museums first.

> The interview ends on the part that decides whether such a project succeeds.

The candidate made the most common mistake in this kind of question, and lost perhaps four minutes to it. It cost little, because the first two minutes had already established what was being protected, so there was something to go back to.

### What to say in an interview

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

**Should a refused request count against the limit?**
Not against the jar. If it did, a client that keeps trying would never get in again, however slowly it asked, and the limit would turn into a ban. Count refusals separately. Ten thousand of them in a minute from one key are a good reason to refuse that key more cheaply, or for a while altogether.

**Is a rate limit a defence against a denial-of-service attack?**
Against a clumsy one from a few places, partly. Against a large one, no. By the time your limiter reads a request, it has already crossed your network connection, which may be what is full. Volume has to be stopped further out, by a provider with more capacity than the attacker. The limiter's job is what gets through, together with requests that are few and expensive, which no volume filter would notice.

**The same person has your app on a phone, a tablet and a laptop. One limit or three?**
One for the account, because the account is what you would talk to if something went wrong. Then a smaller one for each device inside it, so that a phone stuck in a loop does not lock its owner out of the laptop. And tell the app which of the two it has hit.

**When would you queue requests instead of refusing them?**
When all the work must be done and the sender cannot usefully do anything else in the meantime, as with the hospital's messages. If a person or a program is waiting at the other end of a connection, hold for a second at most and then refuse with a time. A long hidden wait looks like a fault, and the client will usually give up and ask again.

**How do you keep one customer from filling the store with keys?**
Every distinct name costs memory, so never build a key out of something that a stranger can invent freely. Use the pattern of an address instead of the address, the account instead of the claimed device, the /64 instead of the full IPv6 address. Give every key an expiry. For traffic without any trustworthy name, a fixed table of counters indexed by a hash is enough. Two visitors who share a counter are occasionally refused together, and the memory never grows.

**What is a good value for `Retry-After` when shedding load?**
You do not know when the overload will end, so do not pretend. A random number between, say, 10 and 60 seconds spreads the return, and it should grow while the overload lasts. The one bad answer is the same number for everybody.

**Two limits disagree: the gateway says yes and the service says no. Which status code?**
The one that tells the client whose problem it is. If this customer has used too much of something, it is a 429, wherever it was noticed. If the service has no room for anybody of this class, it is a 503. Put the name of the limit in the body in both cases, so that a support question can be answered without reading logs.

**Marketing wants "unlimited" on the price list. What do you say?**
That there is always a limit, and that the choice is between one we have published and one that customers discover. Offer words that are true: "no monthly quota", with the rate and the burst stated beside it. Then give the plan a rate so high that only a loop reaches it, and make sure that a person looks before anybody is stopped.

**Do limits belong in the database?**
Two of them do. A time limit on each query and a maximum number of connections per user are the last line, and they hold for colleagues, scripts and old programs that never pass the gateway. Rates and quotas do not, because by the time the database counts a request, most of its cost has been paid.

**How would you limit something that takes an hour, such as a full export?**
By the number running, not by a rate: one per customer and a few in total, with the rest in a visible queue (Chapter 5, Work That Can Wait). Then make it need to be run less often. An export that offers "everything changed since the last one" turns an hour into a minute.

**Is it fair to give a paying customer more than a free one during an overload?**
It is a decision, so make it openly. Most services do, and say so in the plan. What people resent is a hidden rule. Keep some room for the free class even at the worst moments, because a service that is dead every busy morning on the free plan will not find new customers there; and keep the work that somebody's safety or livelihood depends on above both.

## Exercises

1. A jar holds 20 tokens and refills at 5 per second. A client sends 30 requests at once. How many succeed, and when could the 30th go through?
2. How would you give paying customers priority when the whole service is overloaded?
3. With a fixed window of 100 requests a minute, what is the most a client can send in any two seconds?
4. A sliding counter has a limit of 100 a minute. The previous minute allowed 90; this one has allowed 30, and it is 20 seconds in. How many more requests are allowed right now?
5. The shared store is down. A customer's limit is 100 a second and there are 10 servers. What local limit would you set on each server, and what is the most the customer can then get?
6. A bookshop site shows 24 books per page with each one's availability, and serves 3 pages a second. How many units a second does it need, and what could the libraries offer to make this cheaper for everyone?
7. A plan allows 5 units a second with a jar of 60. What is the most an app can use in any one minute? You would rather promise "never more than 300 in any minute" and offer 4 units a second. How big may the jar be?
8. Divide 900 units among four customers who want 100, 250, 400 and 600. Then do it again with the last customer entitled to two shares.
9. A six-digit code sent by text message is valid for ten minutes. A person may try it 5 times, and may ask for 3 codes an hour. What is the chance that a stranger gets into one particular account within a day? What if the stranger tries this on a million accounts?
10. A server has 8 cores, and a request needs 25 ms of one core. Answers should take no more than 100 ms. How many places do you give it? What share is refused when 500 requests a second arrive?
11. Repair the growing penalty from "Six small limiters": it doubles at every refusal, and halves for every quiet hour.
12. Write a jar that stores only whole numbers and never loses a fraction of a token.
13. A service has 1,200 customers with a daily quota of 10,000 units each and a rate of 5 units a second. Most use their whole quota, and all quotas reset at midnight. What does the service see after midnight, and what would it see with a different reset time for each customer?
14. A page makes 4 requests to a service that must shed 30% of its load. What share of pages is complete if requests are refused at random? If whole visitors are refused?
15. A weather company allows your town-guide website 1,000 calls a day. You have pages for 40 towns and 50,000 visitors a day. Design the use of the allowance.

### Answers

**1.** Twenty succeed at once and empty the jar. The 21st is told to wait 0.2 seconds, the time one token takes to grow. If every refused request comes back exactly when told, one more succeeds every 0.2 seconds, and the 30th goes through after $10 \times 0.2 = 2$ seconds. On paper, `FullAt` hands out 45 further refusals on the way ($9 + 8 + \dots + 1$), and `TicketJar` none.

**2.** Give each class its own ceiling on the requests in progress, as the shedder does: free plans admitted up to 70% of capacity, paid plans up to 90%, and the most important internal work up to 100%. Paying customers are then turned away later than free ones, and only after the free ones. Combine this with larger per-customer limits for paid plans.

**3.** 200: the full 100 in the last second of one window and another 100 in the first second of the next.

**4.** 20 seconds is a third of the way, so the sliding minute covers two thirds of the previous one: $90 \times \tfrac{2}{3} + 30 = 90$. Each request adds one, so 10 more fit right now, bringing the estimate to 100, and then requests are refused until the estimate falls.

**5.** About 20 a second on each server: the limit divided by the servers, doubled to allow for uneven balancing. The customer can then get at most 200 a second, twice the limit, which is loose but safe; the alternative, refusing everything, would turn a limiter failure into an outage.

**6.** $24 \times 5 \times 3 = 360$ units a second, far beyond the free plan's 10 and even the paid plan's 200. But one database query can check 24 books nearly as cheaply as one. Offer a batch availability call, priced by its real cost, perhaps 15 units for up to 50 books, and the same pages cost 45 units a second.

**7.** $60 + 5 \times 60 = 360$ units. For the promise, the jar and a minute's refill must come to 300 together: $300 - 4 \times 60 = 60$. The same jar, with a fifth less rate, buys a sentence that everybody can check.

**8.** An equal share is 225. The first customer wants only 100 and gets it, which leaves 800 for three, 267 each. The second wants 250 and gets it, leaving 550 for two: 275 each. So 100, 250, 275, 275. With two shares for the last there are five shares, 180 each. The first is satisfied with 100, leaving 800 for four shares, 200 each. Now nobody else is satisfied by a share: 250 is more than 200, 400 is more than 200, and 600 is more than twice 200. The answer is 100, 200, 200, 400, and `fair_shares` agrees. Notice that the second customer lost 50 units, although its own weight did not change.

**9.** Fifteen tries an hour are 360 a day, each with a chance of one in a million: 0.036%. For one account that is acceptable. Across a million accounts it is 360 accounts a day. The limit per account protects each member and not the membership. So count failed codes for the whole system as well, expect a steady background, and react when it jumps. And each attempt makes you send a text message, so the attacker also spends 72 of your messages a day per account; limit those per network and per telephone prefix.

**10.** With $n$ requests on 8 cores each takes $25 \times n / 8$ ms, and 100 ms allows $n = 32$. The server can answer $8 / 0.025 = 320$ a second, whatever the number of places, so 180 of 500 are refused: 36%. More places would not lower that figure. They would only make the 320 wait longer.

**11.** Remember the level and the moment of the last refusal, and work out the halving when it is needed, as a jar works out its refill.

```python
class Penalty:
    """Seconds to block after each refusal: doubles every time, halves for every quiet hour, never above `longest`."""

    def __init__(self, first=2.0, longest=3600.0, quiet=3600.0):
        self.first, self.longest, self.quiet = first, longest, quiet
        self.level, self.last = 0.0, 0.0

    def refused(self, now):
        remaining = self.level * 0.5 ** ((now - self.last) / self.quiet)
        self.level = min(self.longest, max(self.first, remaining * 2))
        self.last = now
        return self.level
```

An app that trips once a day pays two seconds each time. One that trips every ten seconds reaches a quarter of an hour at the tenth refusal and the full hour at the twelfth.

**12.** Count in the smallest unit that the refill produces. With a rate of `per_second` tokens and a clock in whole milliseconds, one millisecond earns `per_second` thousandths of a token, so store thousandths.

```python
class WholeJar:
    """A token jar in whole numbers only: the clock in milliseconds, the contents in thousandths of a token."""

    def __init__(self, size, per_second, now_ms=0):
        self.size, self.per_second = size * 1000, per_second
        self.contents, self.updated = self.size, now_ms

    def take(self, now_ms, cost=1):
        """0 if allowed, otherwise the whole milliseconds to wait, rounded up."""
        self.contents = min(self.size, self.contents + (now_ms - self.updated) * self.per_second)
        self.updated = now_ms
        missing = cost * 1000 - self.contents
        if missing <= 0:
            self.contents -= cost * 1000
            return 0
        return -(-missing // self.per_second)
```

At 10 tokens a second a client that asks every 50 ms now earns 500 thousandths each time and gets every second request through, as it should. The double minus is Python's way of rounding a division up.

**13.** At midnight all jars are full too, so there is a burst first. Then 1,200 customers at 5 units a second make 6,000 a second, for about $10{,}000 / 5 = 2{,}000$ seconds, 33 minutes. Then nothing. Spread evenly, the same 12 million units are 139 a second. If each customer's day starts at its own moment, the load is about that, all day.

**14.** At random: $0.7^4 = 24\%$ of pages, though 70% of the work was done. By visitor: 70%.

**15.** Do not call the company when a visitor arrives. Call on a timetable, and show visitors what you stored. A thousand calls for 40 towns are 25 each a day, one every 58 minutes if spread evenly. Weather at three in the morning interests few people, so spend 20 of the 25 between 06:00 and 22:00, every 48 minutes, and 5 at night. That uses all 1,000 with nothing left for a failed call, so plan for 23 and keep 80 in hand. Print the time of the forecast on the page. And one allowance shared by a test system and the real one will be used up by the test system, so ask for two keys.

## Summary

Limits keep one customer's mistake from becoming everyone's problem. Decide who is counted, usually the API key; what is counted, priced by real cost and settled afterwards when the cost is not known in advance; and over what time, with a burst size and a long-run rate. A jar of size $S$ refilling at $r$ lets through at most $S + rt$ in any $t$ seconds. Choose the jar for honest bursts and the rate for loops, from a dry run over your own log.

Fixed windows are simple but allow double bursts at their edges; sliding logs are exact but costly; sliding counters are a good approximation; token jars separate burst from rate, and fit in one number, which makes them easy to share. Across servers, check and change in one atomic step, or take tokens in batches no larger than the jar divided by the servers. Fall back to local limits if the shared store fails, and count how often that happens.

You have promised more than you own. That is safe while customers are independent, and false on the first morning of term. Then divide the shortage on purpose: serve customers in turn, shed the least important work first and cheaply, let the number of places follow the response time, and refuse whole visitors rather than single requests.

A refusal is an instruction that thousands of programs will obey exactly. Answer 429 when the customer is over a limit and 503 when you are full, name the limit, and never give everybody the same moment to return.

And ask first whether a limit is the right tool. A cheaper worst case, a longer secret, an order of service or a file to download has often solved what a number of requests per minute could not.
