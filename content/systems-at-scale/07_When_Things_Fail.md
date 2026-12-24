# 07. When Things Fail

With enough machines, something is always broken. A good design does not prevent every failure. It decides in advance what each one will look like to the user.

This chapter follows a regional bus company's app. Its journey page shows a route's timetable, where the buses are now, the fares, and offers from cafés near the stops. Its ticket page sells day tickets by card. Behind them sit a timetable service, a live-positions service, a fares service, a partner's offers service and an outside card-payment provider, and each will fail at some point. The numbers for the bus company are illustrative, chosen to be realistic rather than measured, and the same is true of every other organisation, price and incident here. Output shown from code is real: it comes from running the listings printed in the chapter, with small test programs around them.

| Part of the bus company's system | Size |
| --- | --- |
| Journey service, which builds both pages | 3 copies; 300 requests a second at peak, so 100 each; 200 threads in each copy |
| Timetable service | 10 copies; 1,000 calls a second at most; 800 at peak, of which 300 come from the journey service, 350 from the website and 150 from stop displays and partners |
| Tickets | 200,000 a day at £6.50, up to 15 a second |
| Stop displays | 500, each a small computer on a pole |
| The rider's patience | The app gives up on a page after 2 seconds |

## How to read this chapter

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| Seeing it | "What failure looks like", "Who goes down with whom" | Find the parts that can stop everything, including the ones missing from the drawing |
| Calling others | From "Always set a time limit" to "Stop calling for a while" | Choose limits, retries and breakers with numbers, and stop them from doing harm |
| Being called | From "Do less instead of nothing" to "The failures you bring yourself" | Keep serving something useful, contain a fault, and release without breaking things |
| Judgement | Five case studies, six broken loops, four incidents | Choose differently for different organisations |
| Practice | Reviewing, measuring, the first ten minutes, drills, costs, interview, exercises | Run such a system and explain it |

On a first reading, take the time limits, "Retry politely", "Only repeat what is safe to repeat", "Do less instead of nothing" and one case study. The simulations and the operating sections reward a second reading, when you have a system of your own in mind. The night before an interview, read "Failure modes", the mock interview and the questions, and do exercises 2, 4, 7 and 10 on paper.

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
| A wrong answer, delivered promptly | Success | Checks on the content; counting what the business cares about |

Two lessons hide in this table. Slowness is the hardest case: a crashed process announces itself in milliseconds, while a slow one holds your threads and connections as you wait. And from the caller's side, most failures look like either an error or silence. Silence is ambiguous. When a payment call times out, the caller cannot tell whether the card was charged and the answer lost, or the request never arrived.

No amount of waiting settles that question. A machine that has crashed, a machine that is merely slow and a cable that has been cut all send the same thing, which is nothing. A time limit is therefore a guess, dressed as a number: "I have decided to behave as if you are dead." Everything built on time limits has to be safe when the guess is wrong, because the other side may still be alive and about to finish the work. That single fact is behind the request keys, the late answers ignored by a breaker, and the refusal to switch payment providers after a silence, all later in this chapter.

The last row of the table is the one that slips past every defence based on errors. One of the incidents below is about a release that answered every search correctly formed, faster than before, and wrong.

Experience across the industry adds a third lesson: most serious outages start with a change someone made, such as a release or a configuration push, and not with failed hardware. Google's book on site reliability puts the share of its own outages due to changes at roughly 70%. "The failures you bring yourself" deals with that.

## Who goes down with whom

Ask a team what its journey page depends on and it will draw the picture on the wall: gateways, three copies of the service, a timetable service, a cache. Everything on the drawing has a spare. The outage then comes from something nobody drew.

So write the dependencies down as data and let a program look. Each part has a list of groups, and it needs at least one working member of *each* group. Two gateways in one group means either will do. A name lookup in a group by itself means there is no alternative.

```python
from itertools import combinations


def all_parts(needs):
    return set(needs) | {part for groups in needs.values() for group in groups for part in group}


def still_running(needs, broken=()):
    """Everything that keeps working when the `broken` parts stop, in a system that was running before."""
    up = all_parts(needs) - set(broken)
    while True:
        lost = {part for part in up if not all(up & set(group) for group in needs.get(part, ()))}
        if not lost:
            return up
        up -= lost


def fatal_sets(needs, goal, most=2):
    """The smallest sets of up to `most` parts whose loss stops `goal`."""
    parts, found = sorted(all_parts(needs) - {goal}), []
    for size in range(1, most + 1):
        for broken in combinations(parts, size):
            if any(set(smaller) <= set(broken) for smaller in found):
                continue                                    # contains a set that is already fatal
            if goal not in still_running(needs, broken):
                found.append(broken)
    return found


GATEWAYS, JOURNEYS = ["gateway 1", "gateway 2"], ["journey 1", "journey 2", "journey 3"]
BUS_NEEDS = {
    "journey page": [GATEWAYS, JOURNEYS, ["timetable service", "saved timetable"]],
    "ticket page": [GATEWAYS, JOURNEYS, ["ticket service"], ["card provider"]],
    "timetable service": [["timetable database", "timetable standby"], ["name lookup"]],
    "saved timetable": [["cache server"]],
    "ticket service": [["ticket database", "ticket standby"], ["name lookup"], ["settings store"]],
    "settings store": [["staff sign-in"]],
    "staff sign-in": [["settings store"]],
} | {gateway: [["certificate"], ["name lookup"]] for gateway in GATEWAYS} \
  | {journey: [["settings store"], ["name lookup"]] for journey in JOURNEYS}
```

`still_running` starts with everything up, removes the broken parts, then removes whatever has lost a whole group, and repeats until nothing more falls. `fatal_sets` tries every single part, then every pair. For the journey page it prints:

```text
('certificate',)
('name lookup',)
('settings store',)
('staff sign-in',)
('cache server', 'timetable service')
('gateway 1', 'gateway 2')
('saved timetable', 'timetable service')
```

![A drawing of the journey page's dependencies. The parts with spares, gateways, journey copies, timetable sources, stand in a row. Below them four single boxes, certificate, name lookup, settings store and staff sign-in, each connect to nearly everything above](07-map.svg)
<p align="center">Figure 1: Above the line, what the team drew. Below it, what the program found: four parts with no spare</p>

Three copies of the journey service do not appear, since losing them all takes three failures. The four single parts at the top are the interesting ones, and none was on the wall. The certificate is one file used by both gateways. Name lookup is the service that turns "timetable" into an address. The settings store holds feature switches, and each copy of the journey service reads it when starting and every minute after, and refuses to serve without it. The last is absurd: riders cannot see a timetable because *staff* cannot sign in. The settings store asks the sign-in service who is allowed to read, so everything that needs a setting needs sign-in too.

Making the map takes an afternoon, and the useful moments are the arguments: "do we really need that to answer a request, or only to start?" Most teams find that some lines can be deleted. The journey service can keep its last settings in a file on its own disk. With "settings on disk" added as an alternative, both the store and the sign-in service leave the list of single parts, and fatal combinations now need the file gone as well.

### Starting from dark

A second question is asked much less often. Suppose everything stops at once, after a loss of power, and has to start again. Which parts can start first?

```python
def start_order(needs):
    """(waves of parts that can start one after another from nothing, parts that never can)"""
    waves, up = [], set()
    while True:
        wave = {part for part in all_parts(needs) - up if all(up & set(group) for group in needs.get(part, ()))}
        if not wave:
            return waves, sorted(all_parts(needs) - up)
        waves.append(sorted(wave))
        up |= wave
```

It is the same rule run the other way: begin with nothing, and add whatever has all it needs. For the bus company it finds two waves. The databases, cache, certificate and name lookup come up first, then the gateways and the timetable service. Then it stops, with eight parts left over that can *never* start: the settings store, staff sign-in, the three journey copies, the ticket service and both pages.

The settings store waits for sign-in. Sign-in reads its own settings from the settings store. While both are running, each is happy, and `still_running` sees nothing wrong. The circle only bites on the day both are down together, which may be years after somebody drew it, and on that day no amount of restarting helps. The way out is a part that can start with less: the settings file on disk, again, or a sign-in service with its few settings built in. After the change `start_order` gets both pages up in the third wave, though the settings store and sign-in still wait for each other, so that loop needs its own repair.

Run the second function on your own map even if you skip the first. Circles through sign-in, configuration, name lookup and the tool that deploys everything are common, because each of those is convenient for all the others.

### Copies that are not independent

Chapter 1, Asking Better Questions, multiplies the chances of independent failures: two copies that are each down 1% of the time are both down 0.01% of the time. The map shows why real pairs do worse. Two copies share a release, a certificate, a rack, a set of settings and an operator.

A rough correction is to suppose that some fraction of failures, say a tenth, come from a shared cause and take both copies. Then both are down for $0.1 \times 1\% = 0.1\%$ of the time from shared causes alone, ten times more than the 0.01% from bad luck. The promised 99.99% becomes 99.9%. A third copy would improve the bad-luck part a hundredfold and leave the total where it was.

So once you have two copies, the next hour is better spent on what they share than on a third. Release to one before the other. Let their certificates expire on different days. Keep them on different power. And when somebody says "both would have to fail", ask what would make them.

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

### The limits you never chose

If you set no limit, somebody else has chosen for you, and the choice is usually "forever". These defaults were read from the official documentation in December 2026. Look up your own, since they change.

| What you use | Connecting | Waiting for the answer |
| --- | --- | --- |
| Python's `socket` module | No limit | No limit |
| Python's `requests` library | No limit | No limit |
| Go's `http.Client` with `Timeout` left at zero | No limit on the whole request | The same |
| Java's `HttpClient`, no timeout on the request | "Block forever", in the words of its documentation | The same |
| `undici`, the client behind Node's `fetch` | 10 seconds | 300 seconds for the headers, 300 more between pieces of the body |
| gRPC | No deadline unless you set one | The same |
| PostgreSQL, client side and server side | `connect_timeout`: wait indefinitely | `statement_timeout`: off |

Below the library stands the operating system, with patience of its own. By its documentation, Linux gives up an unanswered attempt to connect after about 131 seconds, and data that nobody acknowledges on an open connection after 15 minutes or more. If you have already sent your question and are only listening, there is nothing unacknowledged. A machine that vanishes at that moment can leave you listening for good, unless something checks on the connection now and then.

Even a limit you did set may not mean what you think. The `timeout` of `requests` is, its documentation says, not a limit on the whole download: it fires when *no bytes arrive* for that long. A server in trouble that sends one byte every tenth of a second never trips a quarter-second limit. In a small test with this chapter's code, a plain socket with a limit of 0.25 seconds listened to such a server for the whole two seconds that it had something to say.

The repair is to measure every wait against one moment.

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


def read_all(connection, deadline):
    """Everything the other side sends before closing, or TimeoutError when the whole read is late."""
    pieces = []
    while True:
        left = deadline.remaining()
        if left == 0.0:                         # settimeout(0) would mean "do not wait at all"
            raise TimeoutError("the answer did not finish in time")
        connection.settimeout(left)
        piece = connection.recv(4096)
        if not piece:
            return b"".join(pieces)
        pieces.append(piece)
```

`read_all` lets each `recv` wait for only what remains. Against the dripping server it gives up after 0.25 seconds, as intended. The deadline stores an absolute moment, so every part of the request measures against the same point. It reads `time.monotonic`, a clock that only moves forward, rather than the wall clock, which jumps when the machine corrects its time; the clock is a parameter so tests can move time by hand. `budget` returns the smaller of a call's own limit and the time left after keeping some back for the caller's remaining work, such as rendering, and never less than zero.

### Deadlines, not just time limits

If the rider's app gives up after 2 seconds, there is no point in starting a 300 ms timetable call after 1.9 seconds have gone. So the same `Deadline` serves a whole request: one moment by which everything must be finished, set where the request enters and shared by every call it makes. Each call gets the smaller of its own limit and what is left.

A deadline must cross the network too. The journey service sends the time left, in a header such as `x-time-left-ms: 280`, and the timetable service starts its own `Deadline(0.28)`. It sends the remaining time, not the absolute moment, because two machines' clocks can disagree by more than the whole budget. A service that receives a request with no time left should not start it: its caller has gone. That rule matters a great deal later in this chapter.

Here is one request through the journey service. It spent 1.6 of its 2 seconds queued at a busy gateway, so it arrives with 400 ms left; 100 ms is kept for rendering. The calls run one after another to keep the trace simple.

| Step | Clock | Left | Budget | Outcome |
| --- | --- | --- | --- | --- |
| Timetable | 0 ms | 400 ms | min(300, 300) = 300 ms | Answers at 80 ms |
| Live positions | 80 ms | 320 ms | min(400, 220) = 220 ms | Gives up at 300 ms |
| Fares | 300 ms | 100 ms | min(250, 0) = 0 ms | Skipped; cached fare table used |
| Render | 300 ms | 100 ms | | Page sent at 340 ms |

![A request arrives with 400 ms left; the timetable call answers, the live-positions call is cut short by the deadline, and the fares call is skipped so the page leaves in time](07-deadline.svg)
<p align="center">Figure 2: Every call fits inside one deadline; the last call is skipped rather than started too late</p>

Without the deadline, the live-positions call would have had its full 400 ms, and even with a quick fare lookup the page would have left at about 535 ms, after the app had stopped listening.

### Work that outlives its caller

Giving up is one-sided. When the journey service stops waiting, the live-positions service does not notice, and neither does the database query behind it. The caller has saved itself and nobody else.

PostgreSQL is a good example, because its rule is written down. By default a server running a query looks at its client only when it next has something to send or receive. If the client goes away in the middle of a 40-second report, the report runs to its end, and then finds nobody there. Setting `client_connection_check_interval` makes it look during the query as well, on the systems that support it. The surer method is to hand the limit down: set `statement_timeout` for each request to the time its deadline has left, so the database stops on its own when the caller would have.

The same reasoning applies at every layer. Pass the time left. Check it before each expensive step and not only on arrival. Where your language can cancel work in progress, connect the cancellation to the deadline. gRPC does part of this for you, since it passes deadlines on in some languages and cancels the call on the server, but its guide adds that stopping whatever the handler has started is the application's job. A useful question to ask of any service is: if every caller hung up now, how long would you stay busy?

## Hedging slow reads

A related trick deals with calls that are only occasionally slow. Chapter 2 showed that a page making many calls waits for the slowest. If a read is safe to repeat, the caller can wait until the dependency's 95th-percentile time has passed and then send a second copy to another machine, taking whichever answer comes first. This is a *hedged request*.

To see what it buys, here are simulated reads: usually near 20 ms, and one in fifty stuck behind something slow, for 300 ms on average.

```python
import math
import random


def read_times(count, seed=1):
    """Milliseconds for each of `count` reads: about 20, and one in fifty held up behind something slow."""
    rng = random.Random(seed)
    return [rng.lognormvariate(3.0, 0.3) + (rng.expovariate(1 / 300) if rng.random() < 0.02 else 0.0)
            for _ in range(count)]


def hedged(first, second, after):
    """(times the caller sees, share of reads sent twice) if a second copy leaves `after` ms after the first."""
    seen = [a if a <= after else min(a, after + b) for a, b in zip(first, second)]
    return seen, sum(a > after for a in first) / len(first)


def at_share(values, share):
    """The value that `share` of the others do not exceed: 0.99 gives the 99th percentile."""
    ordered = sorted(values)
    return ordered[max(0, math.ceil(share * len(ordered)) - 1)]
```

`read_times(200_000, 1)` gives the first copies and `read_times(200_000, 2)` the second ones, as from another machine. The last two columns are for a page that makes 20 of these reads at once and waits for all of them.

| Second copy sent after | Extra calls | One read: p99 | p99.9 | Page of 20: median | p99 |
| --- | --- | --- | --- | --- | --- |
| Never | none | 245 ms | 926 ms | 39 ms | 1,118 ms |
| 245 ms, the p99 | 1% | 245 ms | 275 ms | 39 ms | 279 ms |
| 35 ms, the p95 | 5% | 55 ms | 69 ms | 39 ms | 75 ms |
| 30 ms, the p90 | 10% | 50 ms | 65 ms | 39 ms | 71 ms |
| 20 ms, the median | 50% | 42 ms | 55 ms | 36 ms | 61 ms |
| At once, always two | 100% | 31 ms | 39 ms | 27 ms | 44 ms |

![Response time on a logarithmic axis against percentile. Without hedging the curve bends sharply upwards after the 98th percentile to nearly a second; with a second copy at 35 ms it stays below 70 ms as far as the 99.9th](07-hedge.svg)
<p align="center">Figure 3: The same reads with and without a second copy sent after 35 ms. Only the slow end moves</p>

Five per cent more calls cut the page's 99th percentile from over a second to 75 ms, and doubling the effort again buys very little, which is why the 95th percentile is the usual place to start. Jeffrey Dean and Luiz André Barroso described the technique in "The Tail at Scale" in 2013, with a similar saving measured on one of Google's own storage systems.

The table assumes that the second copy has a fresh chance. If the read is slow because of *what is asked for*, a huge route or a cold part of the disk, the copy will be as slow as the original. Suppose that is true for half of the slow reads. The 99.9th percentile then falls only from 926 ms to about 700, for the same extra calls. Before building this, find out why the slow ones are slow: send a sample of them again and see how many come back quickly.

Two rules keep hedging from doing harm. Never hedge a request that changes something, unless it carries a request key, described below. And stop when the dependency as a whole slows down. If its median rises above the fixed 35 ms, more than half of all reads are "slow", the caller sends them twice, and everything gets slower still. A hedge is a retry that did not wait for a failure, so it should draw on the same budget as the retries in the next section, and fall silent when that is spent.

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

The longest wait is the sum of the limits: for five retries, $0.1 + 0.2 + 0.4 + 0.8 + 1.6 = 3.1$ seconds, and half that on average. A retry loop should also check the deadline before each wait, and give up at once if the wait would use up the time left.

### How wide should the crowd be spread?

The randomness matters most for a crowd. Suppose the timetable service stops for an instant and 1,000 callers fail together. Without jitter they all come back in the same millisecond, 100 ms later. With full jitter and a base of 0.1 seconds, they come back spread over 100 ms. Is that enough? It sounds much gentler, and it is a common setting. Let us try it, with a service that answers 1,000 calls a second and callers that wait 300 ms for an answer.

```python
import heapq


def crowd(window, callers=1000, per_second=1000, limit=0.3, attempts=4, drop_expired=False, seed=1):
    """All callers fail at time 0 and retry, the first time within `window` seconds, then within twice that...
    Returns (calls made, callers who never got an answer, seconds until the last answer)."""
    rng = random.Random(seed)
    arrivals = [(rng.random() * window, caller, 1) for caller in range(callers)]
    heapq.heapify(arrivals)
    free_at = last = 0.0
    calls = served = 0
    while arrivals:
        now, caller, attempt = heapq.heappop(arrivals)
        calls += 1
        done = max(free_at, now) + 1 / per_second
        in_time = done <= now + limit
        if in_time or not drop_expired:
            free_at = done                      # an ordinary server does the work whether or not anyone waits
        if in_time:
            served, last = served + 1, done
        elif attempt < attempts:
            again = now + limit + rng.random() * window * 2 ** attempt
            heapq.heappush(arrivals, (again, caller, attempt + 1))
    return calls, callers - served, last
```

| First retry within | Calls made | Callers who never got an answer | Last answer after |
| --- | --- | --- | --- |
| 0 s, all together | 3,103 | 701 | 0.3 s |
| 0.1 s | 2,995 | 665 | 0.3 s |
| 0.2 s | 2,863 | 214 | 3.8 s |
| 0.5 s | 1,395 | none | 2.6 s |
| 1 s | 1,000 | none | 1.0 s |
| 2 s | 1,000 | none | 2.0 s |

A tenth of a second of jitter helps almost nobody. It turns a spike of 1,000 into a rate of 10,000 a second for a moment, against a service that can do 1,000, so the first 300 or so are answered and everyone behind them runs out of patience in the queue. Then they return, while the server is still working through calls nobody is waiting for.

![Calls arriving per 50 ms after a shared failure, for first retries within 0.1 and within 1 second, against a line for what the service can do. The narrow window towers over the line, then returns twice; the wide one stays close to the line and ends after a second](07-crowd.svg)
<p align="center">Figure 4: The same 1,000 callers. The dashed line is what the service can answer in each 50 ms</p>

The rule follows from the picture: **the first window should be at least as wide as the time the service needs for the whole crowd.** A thousand callers at 1,000 a second need a second. Five thousand need five, and with a window of one second 4,629 of them never got an answer. The base of 0.1 is fine for a lone client with a brief hiccup and hopeless for a crowd, so think about which you have. If you run the service, do not leave the choice to the callers: a busy service knows its queue, and can send a `Retry-After` with a random value in the right range.

The function's last parameter shows the other half of the cure. Run the first row with `drop_expired=True`, a server that skips calls whose callers have already gone, and all 1,000 are served in one second, even though they arrive in step. The width of the crowd mattered so much because of the wasted work. We will meet this again shortly.

### Retry in one layer only

If three layers each make three attempts, one click can turn into 27 calls at the bottom. In general $L$ layers of $A$ attempts make $A^L$; four layers of three make 81, all arriving while the bottom layer is failing. Retry in the layer nearest the failure that knows whether the request is safe to repeat, and let every other layer pass the failure up.

The hidden layers are the ones to look for. The client library may retry by itself. So may a proxy beside your service, the gateway in front of it, and the rider, who is a retry loop with a thumb. Count real attempts: put an attempt number in a header, log it at the bottom, and see what arrives on a bad day.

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

### Turning away your own calls

The budget limits second attempts. If a dependency can take only 200 calls a second and 1,000 *first* attempts arrive, it still spends its strength refusing 800 of them, and a refusal costs something too. Google's reliability book describes a neat remedy that needs no message from the dependency at all: each client compares what it asked with what was accepted, and starts refusing its own calls when the two drift apart.

```python
class Throttle:
    """Turns calls away on the caller's side, more often the fewer of them are being accepted."""

    def __init__(self, generosity=2.0, rng=random.random):
        self.generosity, self.rng = generosity, rng
        self.asked = self.accepted = 0.0

    def chance_refused(self):
        return max(0.0, (self.asked - self.generosity * self.accepted) / (self.asked + 1))

    def allow(self):
        refused = self.rng() < self.chance_refused()
        self.asked += 1                         # calls refused here count as asked
        return not refused

    def was_accepted(self):
        self.accepted += 1

    def fade(self, keep=0.5):
        """Call every ten seconds or so, so that old history loses its weight."""
        self.asked *= keep
        self.accepted *= keep
```

While everything is accepted, `asked` is below twice `accepted` and the chance is zero. With 1,000 calls a second wanted, a simulation of two minutes settles here:

| The dependency accepts at most | Calls sent to it | Answered |
| --- | --- | --- |
| 1,000 a second | 1,000 a second | 1,000 |
| 500 | 1,000 | 500 |
| 200 | about 405 | 200 |
| 50 | about 102 | 50 |
| 0 | 3 or 4 a minute | 0 |

It sends about twice what is accepted, whatever that is, and nobody had to configure the capacity. Note the last row: with nothing accepted the calls fall to a trickle, but the trickle never stops, so recovery is noticed by itself. A circuit breaker, below, does the same job with an on-off switch. The throttle suits a dependency that is overloaded, where half an answer is better than none; the breaker suits one that is broken.

## How retries keep a service down

Retries can do worse than add load: they can keep a service down after whatever broke it has been fixed. This is a *metastable failure*, one that sustains itself after its trigger has gone. Bronson and colleagues gave the pattern its name in 2021, and a study of 22 public incidents by Huang and others the next year found retries keeping more than half of them going.

The model below shows the mechanism with deliberately simple rules. A request must be answered within the second it was sent, or its client gives up and, with retries left, sends it again the next second. The server works through its queue oldest first, stops completely for a few seconds, then comes back at full capacity.

```python
from collections import deque


def storm(seconds=60, new=800.0, capacity=1000.0, outage=(5, 10), retries=3,
          drop_expired=False, retry_share=None, admit=lambda now: 1.0):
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
        queue.append([now, total * admit(now)])     # a gate at the door may refuse a share, at no cost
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

Each second, clients send the new requests plus last second's failures that have attempts left; failures on the last attempt drop off the end of `sending`. `retry_share` caps retries at a share of new requests, as a budget would. The server spends its capacity from the front of the queue. Work on a batch from an earlier second is wasted, because those clients have gone; with `drop_expired`, the server skips such batches for free, as a server that checks deadlines can. Only this second's batch counts as answered. The last parameter, `admit`, is used further on.

Take the timetable service at its peak, 800 new requests a second against a capacity of 1,000, and stop it from second 5 to second 10:

| Clients retry | Server | Back to normal |
| --- | --- | --- |
| Never | Oldest first | Second 29, after 16 seconds with no answers |
| Up to 3 times | Oldest first | Never |
| Up to 3 times, budget of 10% | Oldest first | Second 46 |
| Up to 3 times | Drops expired work | Second 17, at full capacity from second 10 |
| Up to 3 times, budget of 10% | Drops expired work | Second 11 |

Even with no retries, the five-second stop leaves 4,000 requests queued. The queue shrinks by only 200 a second, the gap between capacity and arrivals, so the server spends 16 seconds answering clients who have gone. With retries, every request fails and is sent four times: 3,200 a second against a capacity of 1,000. The queue grows forever, and the service never recovers, though nothing is wrong with it any more.

The rule is short. Once everything fails, the load is $\text{new} \times (1 + \text{retries})$; if that reaches the capacity, the failure feeds itself. At 80% busy, one retry is enough. Running the model over a grid of loads and retry counts matches the rule exactly. The budget alone helps less than you might hope, because it does nothing about the stale queue. The real fix is dropping work whose caller has gone, which passing deadlines makes possible; with a budget too, recovery is immediate. Real systems are messier, since clients have different limits and people give up, but outages that "only ended when we blocked all traffic for a minute" are usually this.

### Getting out of one

Now you are on call, the second row of the table is happening, and it has been going on for half a minute. The server is healthy, flat out, and useless, with 55,200 stale requests in its queue. What do you do?

Blocking all traffic at the front door is the right instinct. The questions are for how long, and how to open again. The `admit` parameter is that door: it gives the share of calls let through at each second, and refused callers still come back and try again. Closing it at second 30:

| What the operators do | What happens |
| --- | --- |
| Close for 30 s, then open | 25,200 old requests are still queued; the storm carries on |
| Close for 60 s, until the queue is empty, then open | 3,200 arrive in the first second. The storm starts again |
| Close for 60 s, open to a half, and to the whole after 10 s | 1,600 arrive against 1,000. It starts again |
| Close for 60 s, then add a quarter every 10 s | Back to normal at second 122 |

![Answers per second over 150 seconds. All three lines drop to zero at second 5. The one with no action stays at zero. The one that closes the door for a minute and opens it fully jumps to 1,000 for a single second and falls back to zero. The one that opens a quarter at a time climbs in steps to 800](07-storm.svg)
<p align="center">Figure 5: Emptying the queue is not enough. The door must open more slowly than the crowd outside pushes</p>

The second row is the one that breaks hearts. The queue is empty, the server is idle, and one second after the door opens the outage is back, because every client outside is still on its fourth attempt. Only a share of calls can be let in at first, and the arithmetic says how large: 3,200 are knocking and 1,000 can be served, so anything above $1{,}000 / 3{,}200 \approx 31\%$ fails. A quarter is safe. As callers are answered they stop retrying, the crowd shrinks, and ten seconds later the door can open further.

Restarting the servers throws the queue away and saves the best part of a minute, which is why "turning it off and on again" has such a good name. It does nothing about the crowd, so the door is needed all the same. Build it before you need it: a setting at the gateway that admits a percentage of traffic, chosen by a hash of the user so that the same people stay in. Write beside it the number to open with, capacity divided by the load when everyone is retrying. Chapter 8 covers choosing *whom* to refuse, and refusing cheaply.

## Only repeat what is safe to repeat

Reading twice is harmless. Paying twice is not. When a payment call times out, you do not know whether it worked. An operation that has the same effect however many times it is applied is *idempotent*.

| Operation | Safe to repeat? | Made safe by |
| --- | --- | --- |
| Read a timetable; set home stop to "Mill Lane" | Yes | |
| Delete saved journey 51 | Yes, if "already gone" counts as done | |
| Add a saved journey | No: makes two | An id chosen by the app |
| Add 50 loyalty points | No: adds 100 | Recording the job's id with the change (Chapter 5, Work That Can Wait) |
| Charge £6.50 for a day ticket | No: charges twice | A request key, passed on to the provider |

HTTP has the same idea built in. GET, PUT and DELETE are defined as idempotent, so proxies and libraries feel free to repeat them, and POST is not. A GET that changes something, such as a "confirm" link in an email, will sooner or later be repeated by software that was told it could.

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

**Claim the key.** The first transaction takes the write lock at the start, so two copies of a request arriving together cannot both claim it. A new key is recorded as `started`. A known key with a different fingerprint means the client reused a key for another purchase, a bug, and `KeyReused` says so; an API would answer 422. The fingerprint hashes the request with its fields sorted, so field order does not matter. A `done` key returns its stored answer, and nothing else happens. A recent `started` key means the first request is still running, so `StillRunning` asks the client to try again shortly, a 409. Both codes are the ones suggested by the draft standard for an `Idempotency-Key` header that the IETF was still working on at the end of 2026. A `started` key quiet for longer than the lease probably belongs to a process that crashed, so this request takes over.

**Charge the card**, with the same key. If the call fails without a definite answer, the claim is deleted so the client's retry can start at once. That is safe only because the provider deduplicates: if the first charge went through, the retry gets the same payment id rather than a second charge.

**Record the result.** The ticket and the key's answer are written in one transaction, so neither can exist without the other. The `unique` constraint on `payment` adds a second guard: one payment never makes two tickets.

Figure 6 follows the case that motivated all this: the provider charges the card, but its answer is lost, and the retry with the same key gets a ticket without a second charge.

![The app sends a purchase with key K; the provider charges but the answer is lost; the ticket service returns an error; the app retries with K; the provider returns the same payment and the ticket is recorded](07-request-key.svg)
<p align="center">Figure 6: A lost answer, a retry with the same key, and exactly one charge</p>

The app must make the key when the rider decides to buy; a key made inside the retry loop protects nothing. Keys need to live only as long as a retry is plausible, a day to a week: at 200,000 tickets a day and 1 KB a key, a week is 1.4 GB.

### Twenty thousand purchases on a bad network

How much does all this matter? Put a bad network between the desk and the provider and count.

```python
class Faulty:
    """Stands in front of a real call and spoils it as told: slow, failing, or losing its answers."""

    def __init__(self, call, failing=0.0, losing=0.0, delay=0.0, rng=random.random, pause=time.sleep):
        self.call, self.failing, self.losing, self.delay = call, failing, losing, delay
        self.rng, self.pause = rng, pause

    def __call__(self, *given):
        if self.delay:
            self.pause(self.delay)
        if self.rng() < self.failing:
            raise ConnectionError("the call never arrived")
        answer = self.call(*given)
        if self.rng() < self.losing:
            raise TimeoutError("the work was done, and the answer was lost")
        return answer


class CardProvider:
    """A stand-in for the outside provider. A repeated key gets the first payment again."""

    def __init__(self):
        self.payments = {}                      # key -> (payment id, pence)

    def take(self, key, pence):
        if key not in self.payments:
            self.payments[key] = (f"pay_{len(self.payments) + 1}", pence)
        return self.payments[key][0]


def unmatched(db, provider):
    """Keys the provider charged for which no ticket exists: reconciliation finds these every night."""
    ticketed = {payment for payment, in db.execute("select payment from tickets")}
    return [key for key, (payment, _) in provider.payments.items() if payment not in ticketed]
```

`Faulty` can lose a call before the work or lose the answer after it. The caller sees an error in both cases and cannot tell which it was. In the test, 3% of calls never arrive and 2% of answers are lost. Twenty thousand riders each buy one ticket. After an error, one rider in five gives up, and the others try again, up to four times in all.

| Client's habit | Tickets sold | Riders charged twice | Charged, with no ticket | Riders who end with an error |
| --- | --- | --- | --- | --- |
| Never retries | 18,927 | 0 | 422 | 1,073 |
| Retries, with a new key each time | 19,775 | 352 | 86 | 225 |
| Retries, with the same key | 19,775 | 0 | 86 | 225 |

Not retrying looks like the careful choice, and it is the worst for the rider who has paid and holds nothing: 422 people. Retrying with a fresh key sells more tickets and charges 352 people twice. The same key gives the sales without the double charges.

The 86 in the last row are the gap that no key can close. The provider charged, the answer was lost, and the rider gave up. Nothing in the ticket service knows about it, because the claim was deleted along with the failed attempt. Only the provider knows, so only a comparison with the provider can find it. That is `unmatched`, a *reconciliation*: list the provider's charges, which carry the keys, look for the tickets, and issue or refund the difference. A real one runs every night, and leaves the last hour alone, since a purchase that is still in progress also looks like a charge without a ticket. Anything that moves money needs one, however good its keys are.

### What to tell the rider meanwhile

Between "it worked" and "it failed" there is a third state, and most apps have no screen for it. If a silence is shown as "Payment failed", the rider does the reasonable thing and buys another ticket, with a new key, and no cleverness on the server can tell that from two people travelling together.

So the app has a screen that says what is true: "We have not heard from your bank yet. You have not lost your place. Do not pay again: we will tell you within a minute." Behind it the app repeats the same request with the same key. If a minute passes, the ticket service settles the matter itself. It asks the provider about that key, and either issues the ticket or marks the key as cancelled, so that a charge arriving late is refunded without anybody asking. Meanwhile the rider needs to get on a bus, and the driver accepts the waiting screen. The company loses a few fares that way. It costs less than the queue at the door, and less than one furious letter to the newspaper.

The general rule is to give uncertainty a name in your data as well as on the screen. A payment is `started`, `paid`, `refused` or `unknown`, and `unknown` has an owner, a time limit, and a job that empties it.

## Stop calling for a while

If a dependency has failed for the last twenty calls, the next one will probably fail too. A circuit breaker notices this and fails immediately for a short period, then lets one trial call through. Users get a quick answer, and the dependency gets time to recover. The pattern was made popular by Michael Nygard's book *Release It!* in 2007.

Figure 7 shows its three states. *Closed* is normal: calls go through and failures are counted. *Open*: calls fail at once, without touching the dependency. After a cooling-off period it becomes *half-open* and lets one trial call through; success closes it, failure reopens it.

![Three states: closed passes calls and counts failures; after five failures in a row it opens and fails fast; after the cool-off it lets one trial through; a good trial closes it, a failed one reopens it](07-breaker.svg)
<p align="center">Figure 7: The circuit breaker's three states</p>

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

The caller asks `allow(now)` before each call and reports with `record(ok, now)`. When not closed, a call is allowed only once `cool_off` has passed since `since`; that call is the trial, and `since` resets, so a trial whose caller never reports back is followed by another after a further cool-off rather than never. A success closes the breaker. A failed trial, or the failure that brings the count to `failures_to_open`, opens it. Answers arriving while open belong to calls made earlier and are ignored, so late failures cannot keep extending the cool-off. Time is passed in, which keeps the class easy to test. In a server with threads, put a lock around each method.

At noon the fares service stops answering. One journey-service copy makes 50 fare calls a second, each with a 250 ms limit, through a breaker with five failures to open and a 30-second cool-off:

| Time | What happens | State |
| --- | --- | --- |
| 12:00:00.330 | The fifth call in a row times out | Open |
| 12:00:00.330 to 12:00:30.330 | About 1,500 calls fail in microseconds; pages use cached fares | Open |
| 12:00:30.340 | The first call after the cool-off is the trial; it times out | Half-open, then open |
| 12:00:50 | The fares service is fixed | Open |
| 12:01:00.600 | The next trial succeeds | Closed |

Each of those 1,500 calls would have held a connection for 250 ms; by Little's law, the breaker freed 12.5 connections on this copy for the whole outage. The recovering fares service got one call each half-minute from it instead of 50 a second. The cost shows too: the service was healthy from 12:00:50, but the breaker noticed only at 12:01:00.6. A shorter cool-off notices sooner and probes more often.

| Trigger | Opens when | Watch for |
| --- | --- | --- |
| Failures in a row | 5 consecutive failures | A rare success hides a 90% failure rate |
| Failure rate | Half of the last 10 s of calls failed, with at least 20 calls | Without the minimum, one failed call of one opens it |
| Slow-call rate | Half of the last 10 s of calls were slower than a threshold | The threshold must follow normal latency |

Count time-outs, refused connections and 5xx answers as failures, but not 404s, which say the request was wrong. If a dependency is split into shards and one shard fails, use a breaker per shard, or the healthy shards are cut off too. And check the breaker before each retry, so an open breaker stops the retry loop as well.

### Opening by accident

Five failures in a row sounds like strong evidence. Is it? If each call fails independently with probability $p$, the average number of calls until the first run of $n$ failures is

$$\frac{1 - p^n}{p^n (1 - p)}$$

At 1% failures and $n = 5$ that is ten thousand million calls, so it never happens by chance. At 10%, a level where nine calls in ten still work and cutting everyone off would be a disaster, it is 111,110 calls. That sounds large, and at 50 calls a second it is 37 minutes. A breaker of this kind on a dependency that is a little unwell will open for 30 seconds, every 37 minutes or so, for no reason. With several copies making calls, somebody's breaker is open more often still.

A rule based on the *share* of recent failures does not have this fault. It reuses the states and changes only the evidence.

```python
class RateBreaker(CircuitBreaker):
    """Opens when too large a share of recent calls failed, once there are enough of them to judge."""

    def __init__(self, share=0.5, least_calls=20, window=10.0, cool_off=30.0):
        super().__init__(cool_off=cool_off)
        self.share, self.least_calls, self.window = share, least_calls, window
        self.recent = deque()                       # (when, did it work?) for each call in the window

    def record(self, ok, now):
        if self.state != "closed":
            return super().record(ok, now)          # trials and late answers, exactly as before
        self.recent.append((now, ok))
        while self.recent[0][0] <= now - self.window:
            self.recent.popleft()
        failed = sum(not worked for _, worked in self.recent)
        if len(self.recent) >= self.least_calls and failed >= self.share * len(self.recent):
            self.state, self.since = "open", now
            self.recent.clear()
```

Here is each breaker at 50 calls a second, when the failure rate jumps from 0.2% to a new level. The first column is the average from the formula. The second is the median of 21 simulated runs.

| Failure rate jumps to | Five in a row opens after | Half of the last 10 s opens after |
| --- | --- | --- |
| 10% | 37 minutes, by accident | Never |
| 20% | 78 s, by accident | Never |
| 50% | 1.2 s | 9.9 s |
| 80% | 0.2 s | 6.2 s |
| 100% | 0.1 s | 5.0 s |

![Time to open against failure rate, on a logarithmic time axis. The five-in-a-row breaker falls steadily from over half an hour at 10 percent to a tenth of a second at 100. The rate breaker does not open below 50 percent, then opens within 5 to 10 seconds](07-trip-times.svg)
<p align="center">Figure 8: One breaker is quick and jumpy, the other steady and slow. In the shaded part, most calls still work</p>

Neither column is right in itself. The steady breaker takes five seconds to notice a total failure, because ten seconds of healthy calls are still in its memory. During those five seconds the time limits and the pools of the later sections have to hold, and they do. The jumpy one is quicker, and the price is an outage you made yourself. For busy callers prefer the rate, with a window of a few seconds. For a caller that makes one call a minute, five in a row is the only rule that can ever fire.

Libraries differ widely in what they ship. In December 2026 the documented defaults of Resilience4j, a common Java library, were a 50% failure rate over the last 100 calls, no judgement at all before 100 calls, and 60 seconds open. At a caller making two calls a minute that breaker needs 50 minutes to form an opinion. Work out how long yours takes at your own traffic before trusting it.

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
<p align="center">Figure 9: The journey page on a bad day: the essential part intact, the rest marked or missing</p>

### Answers with a piece missing

Some answers are assembled from many machines. The app's place search, "stops near Mill Lane", asks 20 pieces of an index, each on a machine of its own. Suppose each piece answers in time 99.9% of the time. If the search insists on all 20, it succeeds $0.999^{20} = 98.0\%$ of the time, so one search in fifty fails although every machine is well above average for a machine. If it is content with 19, it succeeds 99.98% of the time.

That is a hundredfold improvement for one sentence on the screen, "Some places may be missing", and it is tempting to use it everywhere. Ask first what an *absence* means to the reader. A stop missing from a list of twelve is a nuisance. A piece missing from a sum is a wrong number with nothing to show for it, and "no results" from nineteen pieces out of twenty is a claim nobody has checked. So lists may be partial, totals may not, and an empty partial list should say "we could not look everywhere" instead of "nothing found".

Let the answer carry its own state, such as `"pieces": 19, "of": 20`, through every layer to the screen. Otherwise some layer in the middle will store the partial answer in a cache, and serve it as whole for the next hour.

### Failing open and failing closed

Sometimes doing less means taking a risk. If the fraud check on payments is down, failing *closed*, refusing purchases, stops all sales; failing *open*, allowing them, accepts some fraud. The bus company might allow day tickets up to £10 unchecked for an hour, a loss the finance team has agreed to in advance. The wrong answer is the one somebody makes up at three in the morning.

Ask what each mistake costs and who bears it. A door to a chemical store fails closed. A fire exit fails open. The interesting cases have a third answer between the two: open up to a sum of money, open for people already known, open with a second person's signature. Two of this chapter's case studies turn on finding that third answer.

### A switch for every optional part

Give the people on call a way to turn an optional part off by hand, because sometimes the part is harmful without having failed: offers that load slowly, a badge that costs the database more than the rest of the page. Each switch needs a name that says what the rider will see, an owner, and a default for when the switch itself cannot be read. Use them now and then on an ordinary day. An incident below tells of a team whose switch was in perfect order behind a door they could not open.

## Working without the centre

The bus company has 500 displays on poles. Each asks the centre for news every 20 seconds over a mobile connection. When the centre is down, or the connection is, what should a display do?

The poor design asks for each screenful and shows an error when there is no answer. Five hundred poles then tell the town about the company's bad day. The good one gives each display what it needs to carry on alone. Every night it fetches the timetable for the next 14 days. Live times are laid over that when they are fresh. What it shows depends only on the age of what it already holds.

```python
DAY = 86_400


def display_mode(now, live_at, timetable_until, clock_checked_at):
    """What a stop's display should show, from the ages of what it holds. All times in seconds."""
    if now >= timetable_until or now - clock_checked_at > 30 * DAY:
        return "see the printed timetable"          # it no longer knows the times, or the time
    if live_at is not None and now - live_at <= 60:
        return "live times"
    if live_at is not None and now - live_at <= 600:
        return "live times, marked with their age"
    return "scheduled times"
```

![A timeline of what one stop display shows after losing its connection: live times for a minute, live times marked with their age until ten minutes, scheduled times until the stored timetable ends after up to fourteen days, then a request to read the printed timetable](07-stop-display.svg)
<p align="center">Figure 10: A display that has lost the centre. Each step claims a little less, and none needs an answer from anybody</p>

The last branch covers two different forms of ignorance. The timetable may have run out. Or the clock may be wrong: a small computer whose clock drifts by two seconds a day and has not been corrected for a month is a minute out, and a display that is confidently wrong about *now* is worse than a blank one.

This property has a name, *static stability*: when something it depends on goes away, a system carries on with what it has and needs no reaction to do so. Amazon's engineers use the term for their own services, together with a useful division. One part of a system *changes* things: it publishes timetables, starts servers, edits settings. Another part *does* the daily work with whatever was last set. The changing part is complicated and breaks more often. Arrange matters so that the working part needs only its last result, and the complicated half can be down for a day with nobody outside noticing.

Look for places where your system violates this. A service that reads its settings on each request has tied its daily work to the settings store. So has one that only reads them at start, on the day that all copies restart. Keep the last good answer on disk, use it when the source is silent, and raise an alarm about its age.

### Spare capacity you do not have to ask for

The same idea applies to machines. Suppose the timetable service runs in two halls, and one loses power. There are two plans. Either the other hall already has enough copies running, or it will start more when needed. The second plan is cheaper, and it relies on the scheduler, the image store, the settings store and the name lookup all working, quickly, in the minutes after half the company has gone dark, while everybody else who had the same plan asks for machines too.

Having enough already costs this much: with $n$ sites and the loss of one to be survived, each site must hold $1/(n-1)$ of the load, so the total is $n/(n-1)$ times what is needed.

| Sites | Copies for 800 calls a second at 100 each | Bought, compared with the need |
| --- | --- | --- |
| 1, with no spare site | 8 | 100% |
| 2 | 16, 8 in each | 200% |
| 3 | 12, 4 in each | 150% |
| 4 | 12, 3 in each | 150%, after rounding up |
| 5 | 10, 2 in each | 125% |

Three smaller sites cost less than two large ones for the same promise, which is why three is such a common number. Rounding matters when copies are few: four sites are no better than three here. The bus company runs its ten copies in two halls, five in each. It survives losing any two copies, and it does not survive losing a hall at peak: five copies answer 500 calls a second, and 800 arrive. That is a decision too, provided somebody has written it down, together with which 300 calls a second would be refused. The website's could be served from a saved copy.

## Contain the damage

The next group of tools keeps one failure from spreading.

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

Size each bulkhead with Little's law: calls a second times the time limit is how many could wait at once if the dependency used its whole limit every time. For one copy of the journey service at peak:

| Dependency | Calls a second × limit | Places |
| --- | --- | --- |
| Timetable | 100 × 0.3 s = 30 | 30 |
| Live positions | 100 × 0.4 s = 40 | 40 |
| Fares | 50 × 0.25 s = 12.5 | 15 |
| Café offers | 100 × 0.3 s = 30 | 10, on purpose |
| Card payment | 5 × 10 s = 50 | 50 |

When offers are slow, most offer calls are refused at once, which is fine for an optional part. The total, 145, fits in a pool of 200 threads with room for the service's own work. Without bulkheads, a slow payment provider could take all 200 and stop timetables being shown.

### A hand of cards for each customer

Pools protect one dependency from another. What protects one *customer* from another? Sixty partner apps use the bus company's live-positions API, which runs on 12 workers. One partner sends a query with a corner case in it, and the worker that receives it crashes. The partner's client retries, politely, on another worker. Within a minute all 12 have fallen, and 60 partners are down because of one.

Divide the workers into four groups of three and give each partner a group. Now the bad query kills one group, and 15 partners go down with it. Better, and there is a cheaper improvement: deal each partner its own *hand* of three workers out of the 12, like cards. Two partners may share a card or two, but rarely the whole hand.

```python
def shared_cards(workers, hand):
    """For two customers dealt `hand` workers each: the chance that they share 0, 1, 2... of them."""
    return [math.comb(hand, both) * math.comb(workers - hand, hand - both) / math.comb(workers, hand)
            for both in range(hand + 1)]
```

`shared_cards(12, 3)` gives 38% with nothing in common, 49% sharing one worker, 12% sharing two, and 0.45%, one chance in 220, sharing all three. Of the 59 other partners, on average a quarter of one goes down with the bad one. Some 29 lose one worker of three and notice nothing, provided their client tries another worker after a failure.

![Twelve workers in a row and four partners, each dealt three of them. The bad partner's three workers are crossed out. One partner shares none of them, one shares one, one shares two and still has a worker left](07-hands.svg)
<p align="center">Figure 11: The bad partner takes down its own hand. Everyone else shown still holds a working card</p>

| Arrangement of 12 workers | Partners who lose everything when one goes bad |
| --- | --- |
| All shared | 60 of 60 |
| Four fixed groups of three | 15 |
| A hand of three each | The bad one, and once in four times one more |

Amazon's engineers call this *shuffle sharding* and describe using it for their name service, where each domain gets four of 2,048 virtual servers. It costs no extra machines. It needs three things: work that can run on any of several workers, a client or router that knows the hand, and a fault that travels with a customer. Against a bad release, which reaches every worker, it does nothing.

## Health checks that tell the truth

A load balancer asks each copy whether it is healthy. *Liveness* asks whether the process can work at all; if not, restart it. *Readiness* asks whether it should get traffic now. If readiness depends on a shared database, one database hiccup makes every copy unready at once, and a partial failure becomes total; a liveness check that does the same restarts them all together. Health checks should report the copy's own state; time limits, breakers and fallbacks handle dependencies.

Checks have a second weakness, which is that they ask a different question from the one your users ask. A check calls `/health` and gets a cheerful answer, while every real request on that machine fails because its disk is full or its credentials have expired. Such a machine does more damage than its share. Watch what the load balancer does with it.

### The broken machine that gets all the work

A common rule sends each request to the server with the fewest requests in progress. It is a good rule for servers of different speeds. Now let one of the ten copies of the timetable service fail every call after a single millisecond, while the others take about 20.

```python
def in_turn(n, servers, busy, rng):
    return servers[n % len(servers)]


def fewest_open(n, servers, busy, rng):
    least = min(busy[s] for s in servers)
    return rng.choice([s for s in servers if busy[s] == least])


def better_of_two(n, servers, busy, rng):
    one, other = rng.sample(servers, 2)
    return one if busy[one] <= busy[other] else other


def share_failed(choose, per_second, servers=10, normal=0.020, broken=0.001, calls=60_000,
                 eject_after=None, rest=30.0, seed=1):
    """Share of calls that land on server 0, which fails each one after `broken` seconds."""
    rng = random.Random(seed)
    busy, finishing = [0] * servers, []             # calls in progress; (when, server) for each of them
    now = back_at = 0.0
    hits = in_a_row = 0
    for n in range(calls):
        now += rng.expovariate(per_second)
        while finishing and finishing[0][0] <= now:
            busy[heapq.heappop(finishing)[1]] -= 1
        server = choose(n, [s for s in range(servers) if s > 0 or now >= back_at], busy, rng)
        busy[server] += 1
        if server == 0:
            hits, in_a_row = hits + 1, in_a_row + 1
            if in_a_row == eject_after:
                in_a_row, back_at = 0, now + rest   # out of the rotation for a while
        takes = broken if server == 0 else rng.expovariate(1 / normal)
        heapq.heappush(finishing, (now + takes, server))
    return hits / calls
```

| Rule | 100 calls a second | 800 calls a second | 800, with the sick server set aside after 5 failures |
| --- | --- | --- | --- |
| Each in turn | 10% fail | 10% | 0.03% |
| Better of two picked at random | 12% | 18% | 0.03% |
| Fewest in progress | 12% | 42% | 0.03% |

![Share of calls received by each of ten servers under two rules at 800 calls a second. In turn, every server gets a tenth. With fewest in progress, the broken server gets 42 percent of all calls and the healthy nine share the rest](07-magnet.svg)
<p align="center">Figure 12: Failing quickly looks, to this rule, like being free. Server 0 is the broken one</p>

One machine in ten is broken and four calls in ten fail. The rule reads "few in progress" as "has time", and a machine that fails in a millisecond always has time. The busier the healthy nine are, the stronger the pull. Teams meet this as a mystery: nine servers with falling load, a tenth whose processor is idle, and errors everywhere.

Three defences work together. Let the balancer judge machines by the *real* calls and set one aside after a few failures in a row, which is the last column: about a dozen failed calls a minute instead of 20,000. Make a machine that knows it is ill answer slowly, or stop answering, instead of failing at once. And retry a failed read on a *different* machine. Setting aside needs a limit of its own, though. If a shared database fails, every copy fails five calls in a row, and a balancer that sets them all aside has turned errors into silence. Envoy, a widely used proxy, sets aside at most 10% of a group by default. Separately, when fewer than half of a group count as healthy, it stops believing the health checks and sends to all of them. The reasoning behind that second rule is worth stealing: when nearly everything looks ill, suspect the thermometer.

### Coming back gently

A copy that has recovered is not yet the copy it was. Its cache is empty, its connections are not open, and in many languages its code has not been compiled to its fastest form. Say that a fresh copy of the timetable service manages 30 calls a second in its first minute, where a warm one manages 100. The balancer sees one more healthy machine and sends it a full tenth, 80 a second. After a minute 3,000 calls are waiting in its queue, all of them too late, and it fails its health check and is restarted, cold again. From outside this looks like a machine that cannot be repaired.

There are two cures, and they go well together. The copy can warm itself before it reports ready, by asking itself for the hundred busiest routes. And the balancer can let its share grow over a minute or two instead of handing over a tenth at once, a setting often called *slow start*. The other nine carry the difference in the meantime, at 89 calls a second each. That leaves them little to spare, which is one more reason to bring copies back one at a time.

## The whole call, in one place

Every part now exists: deadline, limit, breaker, bulkhead, retry, budget, fallback. In which order do they go around a call? The order matters, and it is easy to get wrong.

```python
class BreakerOpen(Exception):
    """Not sent: this dependency has been failing."""


def guarded(call, fallback, deadline, limit, breaker, places, retries, keep=0.0,
            pause=time.sleep, rng=random.random):
    """(answer, "live"), or (fallback(), why). For reads only: it may send the call twice."""

    def attempt():
        allowed = deadline.budget(limit, keep)
        if allowed == 0.0:
            raise TimeoutError("no time left to start")         # not the dependency's fault: not recorded
        if not breaker.allow(deadline.clock()):
            raise BreakerOpen()
        try:
            answer = call(allowed)
        except (TimeoutError, ConnectionError):
            breaker.record(False, deadline.clock())
            raise
        breaker.record(True, deadline.clock())
        retries.succeeded()
        return answer

    try:
        try:
            return places.run(attempt), "live"
        except (TimeoutError, ConnectionError):
            wait = wait_times(1, rng=rng)[0]
            if deadline.budget(limit, keep) <= wait or not retries.may_retry():
                raise
        pause(wait)                                             # the place was given back before waiting
        return places.run(attempt), "live"
    except (TimeoutError, ConnectionError, BreakerOpen, BulkheadFull) as reason:
        return fallback(), type(reason).__name__
```

![The guarded call drawn as nested boxes, from the outside in: fallback, retry with its budget and wait, bulkhead, time left, breaker, and the call itself in the centre. Arrows show which refusals leave from which box](07-guarded-call.svg)
<p align="center">Figure 13: From the outside in. Whatever goes wrong inside, the outermost box has an answer</p>

Read it from the outside. The fallback is outermost, so it covers every reason for having no answer, including the ones where nothing was sent. The retry is outside the bulkhead, so a call that is waiting to try again does not sit in a place while it waits. The time left is worked out inside, at the last moment, because the first attempt has used some of it. The breaker is asked for *each* attempt, innermost but one, so that a breaker opened by the first attempt stops the second.

Two smaller choices prevent long evenings. A refusal by the bulkhead, or a request that arrived with no time left, is not reported to the breaker: neither says anything about the dependency, and counting them would open the breaker on a healthy service because your own was busy. And only two kinds of error are caught. A `KeyError` from a bug in `call` goes straight up to the logs, because a fallback that hides your own mistakes will hide them for months.

The second value returned is the reason. Count it by name. "Fallback: 312 a minute, `BreakerOpen`" is the sentence you want on a screen at noon, and it is the difference between a system that degrades and one that quietly rots.

## The failures you bring yourself

Many outages come from a change, so the way you make changes is a defence like any other.

### Release to a few first

Send new versions to a small share of traffic first, a *canary* release. If the journey service takes 300 requests a second and the canary gets 2%, it sees 7,200 requests in 20 minutes. At a normal error rate of 0.2%, about 14 errors are expected. A broken release failing 2% of requests produces about 144, which is unmistakable. A subtle one at 0.4% produces about 29. Is that enough to be sure?

Errors that arrive independently follow the Poisson distribution, so we can work it out. Choose the alarm level first: the smallest count that a *good* release would reach less than once in a hundred times. Then ask how long the canary must run before a *bad* one reaches it 95 times in a hundred.

```python
def poisson(count, mean):
    """Chance of exactly `count` events when `mean` are expected."""
    if mean == 0:
        return 1.0 if count == 0 else 0.0
    return math.exp(count * math.log(mean) - mean - math.lgamma(count + 1))


def alarm_level(mean, false_alarm=0.01):
    """The smallest count that is reached with at most this probability when `mean` events are normal."""
    count, below = 0, 0.0
    while 1 - below > false_alarm:
        below += poisson(count, mean)
        count += 1
    return count


def minutes_to_notice(per_minute, normal, broken, false_alarm=0.01, miss=0.05, most=2000):
    """Minutes of canary traffic until a release failing `broken` of its calls is caught, or None."""
    for minutes in range(1, most + 1):
        level = alarm_level(per_minute * normal * minutes, false_alarm)
        caught = 1 - sum(poisson(count, per_minute * broken * minutes) for count in range(level))
        if caught >= 1 - miss:
            return minutes
    return None
```

For 20 minutes at 2% the level is 25 errors. A release at 0.4% reaches 25 only 79 times in a hundred. So the answer to the question above is "nearly", and the table shows what "sure" costs, at a normal rate of 0.2%:

| New release fails | Canary 2% (6 a second) | Canary 10% (30 a second) |
| --- | --- | --- |
| 5% | 1 minute | 1 minute |
| 2% | 2 minutes | 1 minute |
| 1% | 4 minutes | 1 minute |
| 0.4% | 34 minutes | 7 minutes |
| 0.3% | 111 minutes | 23 minutes |
| 0.25% | 6.6 hours | 79 minutes |

![Minutes needed against the new release's error rate, on two logarithmic axes, for canaries of 2 and 10 percent. Both curves rise steeply as the rate approaches the normal 0.2 percent](07-canary.svg)
<p align="center">Figure 14: Big faults show in minutes. A fault only a little worse than normal hides for hours</p>

At a 2% canary, a rise to 0.4% takes 17 times as long to see as a rise to 2%, and a rise to 0.25% takes 200 times as long. Somewhere on that curve you stop. Five minutes at 2% catches every disaster. Then 10% for half an hour, then everyone. Smaller faults will be found in full service, so spend the effort on making the way back quick.

Three warnings about the method. Compare the canary with an equal group of old copies at the *same* time and not with last week, or a storm on Tuesday will fail your release. Decide the length before you start: a team that looks every minute and stops at the first bad moment has given itself a hundred chances of a false alarm. And count what matters. Errors are easy to count, and one of the incidents below had none.

Make the comparison and the rollback automatic. Keep data changes compatible with both versions, adding a column in one release and relying on it in the next, so a rollback never needs a restore. Treat configuration pushes the same way: a setting that reaches all copies in one second has skipped every protection in this section.

### Things that fail on a known date

Some failures are in the diary, if only somebody kept one. Certificates expire. So do domain names, access keys, licences, card details on supplier accounts, and tables with a day's partition for each day somebody remembered to create.

Certificates deserve a system of their own. The body that sets the rules for public web certificates has voted to shorten them step by step: at most 200 days for those issued since 15 March 2026, 100 days from March 2027 and 47 from March 2029. Renewing by hand twice a year is a nuisance. Renewing by hand every six weeks is an outage waiting for a holiday.

Automatic renewal fails too, and silently, so the alarm should test the result and not the process. From outside, connect as a customer would, read the expiry date of the certificate actually served, and complain when less than a third of its life remains. Checking the file on disk is not the same. A renewed certificate that no server has loaded is one of the most ordinary outages there is.

### Stopping without dropping anybody

Your own deployment stops every copy of every service, perhaps several times a day. It is by far the most frequent "failure" your callers see. Done carelessly it costs a little each time: if a copy exits at once and the load balancer needs 2 seconds to notice, 100 requests a second are refused for 2 seconds, and across three copies that is 600 failed requests per release.

![Two timelines of a copy being replaced. In the careless one the process exits when told, and calls fail until the balancer notices two seconds later. In the careful one it first reports not ready, keeps serving for five seconds, stops accepting, finishes the work in progress, and then exits](07-shutdown.svg)
<p align="center">Figure 15: The careful copy says goodbye first and leaves afterwards</p>

The order that loses nobody is: report "not ready" while still serving; wait longer than the balancer takes to notice; stop accepting new connections; finish what is in progress, up to a limit; exit. People often skip the wait, because it looks like doing nothing. In Kubernetes, for example, the documentation says that the removal of a stopping copy from the list of targets happens *at the same time* as the shutdown begins, so there is no guarantee that callers have heard before the process stops. A pause of a few seconds before stopping closes the gap. The whole sequence must fit in the grace period, 30 seconds by default, after which the process is killed whatever it is doing. A journey page needs 2 seconds. A card payment may need 10. That fits. A report that takes a minute does not, and belongs in a queue (Chapter 5).

On the caller's side, connections kept open for reuse can be closed by the server just as a request is written to them. That error means that the request was probably not processed, and for a read the retry should be immediate and free.

## Case study: a night of giving

A hospice charity runs a television appeal once a year, live, from 19:00 to 22:00. About 240,000 people give, £18 on average. That is 22 gifts a second over the three hours, which nobody would worry about. But giving does not come evenly. After each short film the presenter asks, and for two minutes 300 people a second press "Give". The card provider's contract allows 120 payments a second, and last year the page showed errors after every film.

The director's requirement is unusual: "If somebody wanted to give and we lost them, we will never know who they were." In the bus company a failed payment has a way round it, since the driver takes cash. Here the moment is all there is.

Start with what a film costs as things stand. Two minutes at 300 a second bring 36,000 givers. The provider takes 14,400 of them. The other 21,600 see an error, and from last year's figures the charity believes that 35% of those come back later. So 14,040 gifts are lost, £253,000 a film.

**First idea: a second provider.** Another company offers 80 payments a second. Send a payment there when the first one fails. The engineer who drew this box also drew the arrow that would have made the newspapers. The arrow says "on error or time-out, try the other provider". A request key protects against charging twice *within* one provider. The second provider has never heard of the first one's keys. If the first charged the card and its answer was lost, the giver pays twice, and a charity that takes people's money twice on live television has a worse evening than one with an error page.

So the rule for switching has to be stricter than the rule for retrying:

| What came back from the first provider | Same provider again, same key | The other provider |
| --- | --- | --- |
| Connection refused, nothing sent | Yes | Yes |
| "Too busy", a definite refusal | Yes, after a wait | Yes |
| "Card declined" | No | No |
| Silence, or an error after sending | Yes | Never, for this gift |

Silence ties a gift to its provider until reconciliation has spoken. Better still is to decide *before* sending: share out new gifts between the two in proportion to what they accept, and move the split by hand or by a throttle when one weakens. Then the dangerous arrow is hardly ever needed.

**Second idea: ask for less at the peak.** The two providers together take 200 a second. A hundred are still turned away. Could they wait? A queue filled at 100 a second for two minutes holds 12,000, and 178 a second drain it when the rush is over, so the last in line waits a little over a minute at the card page. Some will. With one provider it is worse: 21,600 waiting, 98 a second to drain, almost four minutes.

What is the least the charity must get from a person before the feeling passes? Not the card number. A mobile number, an amount and a "yes". That is a promise, and storing one takes a single small write in the charity's own database, at a rate that no provider has to agree to. A text message follows within minutes, with a link to pay. In a trial, the charity found that 62% of such promises are kept.

| Design | Paid at once, per film | Of the rest, how many still give | Lost per film |
| --- | --- | --- | --- |
| One provider, errors | 14,400 | 35% of 21,600 come back | £253,000 |
| Two providers, errors | 24,000 | 35% of 12,000 | £140,000 |
| One provider, promises | 14,400 | 62% of 21,600 | £148,000 |
| Two providers, promises | 24,000 | 62% of 12,000 | £82,000 |

The surprise is the third row. Asking for a promise costs a form, a table and a text message, and it is worth almost as much as a second payment company with its contract, its integration and its separate reconciliation. The charity did promises in the first year, because they could be finished and rehearsed before the broadcast, and the second provider a year later.

**Third: what if the charity's own system fails?** The give page itself is a plain file at the edge that works without the charity's servers. Its script tries the giving service, waits three seconds, and then shows a telephone number and the bank details, both of which are part of the file. The presenter has the same number on a card in her pocket. It sounds quaint. It is a fallback with no dependencies in common with what it replaces, and nothing else in the plan can say that.

One idea was turned down at once: keep the card details and charge them when the provider has time. The card industry's rules forbid keeping the security code once a payment has been authorised, even encrypted, and demand strict protection for all of it before that. A charity with three engineers does not want card numbers in its database during the one evening when everybody is watching.

*How it is judged.* On the night, one screen shows four numbers a minute: gifts paid, promises taken, promises kept, and people who reached neither. The last one is the director's requirement, turned into a count.

## Case study: twenty-two thousand people and a gate

A football ground holds 22,000. Four stands have nine turnstiles each, 36 in all. A ticket is a code on a telephone, and each turnstile sends it to the ticket office's server, which answers in 60 ms. On the day of a cup match the mobile network around the ground is overwhelmed, the turnstiles share it, and some answers take seconds.

Payments taught us to fail closed when unsure. Work out what that means here. The guide used for safety at sports grounds in Britain takes 660 people an hour as the most that should be counted on through one entry point, which is one person every 5.5 seconds. At that rate 36 turnstiles let in 23,760 an hour, and the ground fills in 56 minutes.

| The check takes | People per turnstile per hour | Time to fill the ground |
| --- | --- | --- |
| Almost nothing | 660 | 56 minutes |
| 3 seconds more | 426 | 1 hour 26 minutes |
| 10 seconds, then "try again" | 233 or fewer | 2 hours 37 minutes at best |

Most people arrive in the last hour. If the gates run at two thirds of their speed, some 6,700 are still outside at kick-off, pressing towards the doors when they hear the first cheer. The cost of refusing a good ticket is no longer a cross customer. It is a crowd that is getting denser.

So the gate must fail open. But a gate that fails open to anybody with a telephone teaches 22,000 people a trick for the next match. Neither answer will do, and the way forward is to ask what the question to the server really was. It turns out to be three questions.

*Is this a real ticket?* That needs no server. When the ticket is sold, the office signs its contents, the match, the stand, the seat and a number, with a private key, and puts the signature in the code. Each turnstile holds the matching public key and checks the signature itself in about a millisecond. With a common scheme such as Ed25519 the signature is 64 bytes, small enough for a square code on a screen.

*Has it been cancelled or resold?* That needs a list, and the list can be fetched in the morning and refreshed when there is a connection. A ticket resold since the last refresh is a small, rare problem with a steward's name on it.

*Has it been used already?* This is the one that seems to need a central memory, since two copies of one screen could be shown at two gates. Here the ticket itself helps. It names a stand, and a turnstile accepts only tickets for its own stand. Both copies must therefore come to the same nine turnstiles, and these are joined by a cable to one small computer in the stand. The memory that is needed is local, because the tickets were divided so that duplicates always meet.

![Four stands, each with nine turnstiles wired to a small computer of its own. A copied ticket for the North stand is accepted once and refused the second time inside the North stand, with the line to the ticket office cut](07-turnstiles.svg)
<p align="center">Figure 16: With tickets tied to a stand, a duplicate must show up where the first copy was remembered</p>

With that, the ticket office can vanish for the afternoon and nothing changes at the gate. The next failure is the stand's own computer. Then each turnstile remembers only what it has seen, and a copied ticket can get in nine times if nine friends spread out. For one stand on one afternoon the club accepts that, and a steward is told to watch.

One number is treated in the opposite way. For safety the ground must know how many people are inside each stand. If that count is lost, admitting more on trust would be reckless, so the turnstile's own mechanical counter keeps counting whatever the software does, and a person reads the nine counters every ten minutes and adds them up. The ticket check fails open, and the headcount fails to a human being with a pencil. Two parts of one gate, two answers, because the two mistakes hurt different people.

## Case study: the exam that starts at nine

A professional body sets an exam for 60,000 candidates. All of them start at 09:00 exactly and write for two hours at their own computers, watched by an invigilator over a camera link that another company provides. Last year the site failed at 08:58. The exam was held again six weeks later, at a cost nobody likes to repeat. The brief for this year reads "make it scale".

The first design does that. A paper with its diagrams is 4 MB, so at nine o'clock 60,000 people fetch 240 GB. To serve that in a minute needs 32 Gbit/s, which can be rented. Answers are saved as they are typed. The team plans load tests, spare servers, a second site, and a rota of people for the morning.

Then somebody asks which *instant* matters, and what must work at that instant. At present everything must: the site, sign-in, the network, the delivery of 240 GB, for every candidate at once. A system that has to be perfect at 09:00 on one day of the year will be tried for the first time on that day. Rather than making that minute stronger, the team set about making it smaller.

**The paper goes out the day before, locked.** It is encrypted, and candidates download it at any time during the previous day. The rush of 240 GB becomes 2.8 MB a second. Whoever has trouble has a day to ring somebody. At 09:00 all that is missing is the key: 32 bytes.

**Thirty-two bytes can travel by any road.** The key is published on the exam site, on a second host with a different company, by text message, and, as 24 short words, read aloud by the invigilators. Four ways with nothing in common. If three of them fail the exam starts on time.

**Answers live with the candidate first.** Every change is saved on the candidate's own disk at once, and sent to the centre every 30 seconds, at a random point in the half minute. A full set of answers is about 40 KB, so 60,000 candidates make 2,000 calls and 80 MB a second. When the centre does not answer, nothing on the screen changes except a small line: "Saved on this computer. Last sent at 09:42."

What happens after the centre has been down for 20 minutes? In a naive design each computer has 40 unsent messages, and 2.4 million arrive at once. Here a candidate sends only the *latest* state, which contains everything before it, and does so within a random minute. That is 1,000 calls a second on top of the usual 2,000, and the last of them arrives a minute after the centre came back. Sending the state, and not the history, turns a long outage into the same work as a short one.

**The end is a moment too.** At 11:00 every answer must be in, and a slow line must not cost anybody marks. So hand-in is split like the start. At 11:00 the computer seals the answers and sends only a fingerprint of the sealed file, 32 bytes. The file itself may arrive during the next day. If its fingerprint matches, it is what the candidate had at eleven o'clock, however late it comes.

![The morning of the exam as two lanes. In the first design the paper, sign-in and answers all need the centre at nine and at eleven. In the second, the paper is sent the day before, only a 32-byte key is needed at nine, answers are kept locally and only a 32-byte fingerprint is needed at eleven](07-exam.svg)
<p align="center">Figure 17: What must work at nine and at eleven, in the first design and the last</p>

Two weak points remain, and the team wrote them down instead of designing around them. A candidate's computer can die, and then up to 30 seconds of writing are lost if the network was up, and everything since the last sending if it was not. Two breakdowns at once are left to the examiners and a special sitting. And the computer's clock may be wrong or may have been altered, so the length of the exam is measured by a clock that only moves forward, from the moment the key was entered, and the centre notes when it first heard from each candidate.

No load test was bought. The servers for 2,000 small writes a second are ordinary ones, and if they fail at 09:01 the candidates will not notice. Compare the appeal, where the peak was made bearable by asking for less. Here almost everything was moved to another day. Both teams began with "make it scale" and ended by changing what had to happen at once.

## Case study: fourteen glasshouses and one telephone line

A grower has 14 glasshouses of tomatoes. In each, motors open the vents in the roof and valves run hot water through pipes. A program at a hosting company 300 km away decides when, and it does so well: it knows the weather forecast and the price of gas. It reaches the farm over one line along a country road, which fails about six times a year, once for nine hours.

What does a failure mean here? On a January night at six below zero, a glasshouse with its heating off falls from 18 °C to a damaging 8 °C in about 40 minutes. On a July noon with its vents shut, it passes 45 °C in 20. The software can be down for a day at no cost, and wrong for half an hour at the price of a crop.

The first version sent commands: "house 3, vents to 40%". While the line was down the commands waited in a queue, because somebody had learned that messages must never be lost. One morning in February the line came back at 06:00 and delivered 212 of them, a whole night of decisions, in order, as fast as the motors would turn. The vents of all 14 houses opened for a warm spell that had ended at three.

A command is a thing of the moment. It says what to *do*, and is only right at the time it was made for. Two repairs are possible. Each command can carry an expiry, two minutes for a vent, after which it is thrown away. Or the centre can stop sending commands and send what should be *true*:

```text
{"house": 3, "plan": 5120, "valid_until": "2026-02-11T06:00Z",
 "keep_between": [17, 19], "vents_at_most": 20, "if_wind_above": {"metres_per_second": 14, "vents_at_most": 5}}
```

A controller in the house, a computer the size of a paperback, reads its own thermometer and follows the plan. Plans are numbered, only the newest counts, and missing some of them does no harm: the 212 become one. Each plan reaches 24 hours ahead and a new one arrives every 5 minutes, so a nine-hour cut changes nothing except that the forecast grows old. After 24 hours without news the controller falls back on two temperatures printed on its lid.

![Two versions after a night without a line. In the first, 212 queued commands arrive at once at 06:00 and the vents open into the frost. In the second, one plan of 24 hours carries the house through the night and the newest plan replaces it at 06:00](07-glasshouse.svg)
<p align="center">Figure 18: Commands pile up while the line is down. Plans replace one another</p>

Now the controller itself can fail. A program that has hung does not know that it has hung, so something simpler has to notice. The controller sends a small pulse to a relay every 2 seconds. When the pulse has been missing for 10, the relay lets go, and a pair of old mechanical thermostats take over: one starts the heating below 10 °C and the other opens the vents above 35. This is a *dead man's switch*, and its beauty is in what silence means. Every other part of the system has to say that something is wrong. This one has to keep saying that all is well.

It also settles which state is the safe one. "Fail with the vents open" would be wrong in January and "closed" would be wrong in July. No fixed answer is safe here, so the last line of defence has to be able to measure one thing, and a strip of bent metal can.

Who tells the grower? Not the house, whose line is down. The centre expects to hear from each house every 5 minutes, and after 10 minutes of silence it is the *centre* that rings her telephone. Report the absence of a message from the side that is still able to speak.

Set beside the bus company's displays, the plan is the same idea with one thing added. A display that has lost touch may show less. A glasshouse has to go on acting, so its instructions come with an end date, and under them lies something that needs no instructions.

## Case study: a seed shop's twenty hours

A shop for garden seeds sells £1.9 million a year online, £217 an hour on average, and nine times that on a spring Sunday. After a bad outage the owner asks a consultant for "something that can't go down". The proposal is a copy of everything in a second region, with automatic switching: £2,100 a month, and about 30 days of work.

Before signing, the shop's one engineer lists the outages of the past two years.

| Outage | Hours | Would a second region have helped? |
| --- | --- | --- |
| Release with a broken checkout | 3 | No: it would have been released to both |
| Release that filled the logs | 2 | No |
| Certificate expired | 5 | No: the same certificate on both |
| Disk full of old pictures | 4 | No: the copy fills at the same rate |
| The hosting company's own failure | 6 | Yes |

Twenty hours in two years, ten a year. What does an hour cost? Watching the orders after each outage, the engineer finds that about 60% of the missing ones arrive later in the day, so an hour costs about 40% of £217, call it £87. That makes £870 a year, or perhaps £3,000 if three of the ten hours fall on a spring Sunday. The second region costs £25,200 a year before any work, and removes three of the ten hours. It might even add some, because automatic switching is a machine that can go wrong by itself, and here nobody would be awake who understood it.

What the shop did took six days. A release can be undone with one command, tested each time. An alarm rings when the certificate served to the public has 20 days left, and another when a disk will be full within a week. The nightly backup is restored to a spare machine on the first Monday of each month, by a script that also counts the orders, so that if the hosting company fails for good, the shop can be running elsewhere in half a day. And the page shown during an outage has the telephone number on it, since gardeners turned out to be people who ring.

Judged by the list, those six days would have removed about 13 of the 20 hours. The six hours of the hosting company's failure remain, accepted, in writing, with a sum of money beside them. When the shop sells ten times as much the sum will be different, and the paper says so.

## Six loops to mend

Each of these was written by somebody careful, in order to make a system more reliable. Cover the text below each one and find what it does on a bad day.

**One.** The key protects against double charges.

```text
for wait in [0] + wait_times(3):
    sleep(wait)
    key = new_random_key()
    try:
        return provider.charge(key, pence)
    except TimeoutError:
        continue
```

Every attempt carries a new key, so every attempt is a new payment. It passes review because the word "key" is in the right place, and it passes tests because the test provider never loses an answer. The key belongs to the decision to buy, not to the attempt: make it before the loop. In the experiment above this slip charged 352 riders in 20,000 twice.

**Two.** Nothing gets past this one.

```text
while True:
    try:
        return fetch(url)
    except Exception:
        sleep(1)
```

It retries a 404 for ever. It retries a misspelt variable in `fetch`. When the process is told to stop, it goes on trying until it is killed. And it says nothing to anybody. Name the errors that are worth another try, limit the attempts, and let everything else out.

**Three.** The limits were chosen with care, one at a time.

```text
rider's app        gives up after 2 s
journey service    3 attempts, 1 s each, waits up to 0.1 and 0.2 s
timetable service  database limit 5 s
```

Taken together they make no sense. The journey service may still be on its third attempt at 3.3 seconds, more than a second after the rider has gone. The database may work for 5 seconds on a question that nobody has been waiting for since the first. Limits must shrink on the way in: the database less than one attempt, all the attempts together less than the rider's patience. A passed deadline gives this for nothing. With hand-set limits, write them in one table and add up the worst case.

**Four.** Each request gets a fresh breaker, so that requests cannot disturb one another.

```text
def handle(request):
    breaker = CircuitBreaker()
    if breaker.allow(now()):
        ...
```

A breaker is a memory, and this one is born and forgotten with each request. It can never reach five. The opposite mistake is one breaker for everything: a failing café partner then stops payments. One per dependency, kept for the life of the process, is the rule, and one per shard where a dependency has shards.

**Five.** The loop is polite. It waits between attempts.

```text
with database.transaction():
    order = lock_order(order_id)
    for wait in wait_times(5):
        if courier.book(order):
            break
        sleep(wait)
    order.mark_booked()
```

While it waits, politely, it holds a lock on the order and a database connection. When the courier's service has a bad minute, every connection in the pool belongs to somebody sleeping in this loop, and the whole shop stops. Never wait, and never call another company, while holding something that others need. Here there is a second fault for good measure: after five failures the loop ends normally and the order is marked as booked.

**Six.** Dead connections are removed by a health check that runs before each use.

```text
def get_connection():
    connection = pool.take()
    if not connection.ping():
        return get_connection()
    return connection
```

When the database restarts, all 50 pooled connections are dead at once, and each `ping` waits for its own time limit before failing. With a limit of 2 seconds a request can spend 100 seconds looking for a live one, and dead connections are never given back or closed, so the pool slowly empties. When one pooled connection turns out to be dead, throw away all that were opened before that moment, and open a new one.

## Four incidents

These are invented, and put together from ordinary parts. In each, compare what the people in the room believed with what was so.

### Thirty thousand meters say good evening

A district heating company reads 30,000 heat meters in flats across a town. At 18:04 on a January evening a substation fails, and half an hour later the power comes back.

| Time | Event |
| --- | --- |
| 18:34 | Power returns. All meters start and connect to the server |
| 18:35 | The server's processor is at 100%. 3,000 meters are connected |
| 18:50 | Still 3,000. The server is restarted. 3,000 connect within seconds, then no more |
| 19:20 | A machine eight times as large is ordered from the hosting company |
| 20:05 | It takes over. All meters connect within 7 seconds |
| 20:40 | Somebody asks why it needed eight times the power to do what it did yesterday |

*Believed:* the server had been damaged by the power cut, or was too small. *True:* it was large enough for any day on which meters connect one by one, and could complete 600 sign-ins a second. A meter waited 5 seconds for an answer and then tried again at once. All of them had started in the same second. In the first 5 seconds the server answered 3,000. The other 27,000 gave up together and asked again together, and behind them in the queue lay their own abandoned requests, 45 seconds of work. Every 5 seconds 27,000 more were added and 3,000 finished, all for meters that had stopped listening. It was the storm of this chapter with the simplest possible crowd.

![Meters connected over time. After the restart the line reaches 3,000 within five seconds and stays flat for as long as the crowd returns in step. With the crowd let in by the last two digits of the serial number it climbs steadily to 30,000 in under four minutes](07-meters.svg)
<p align="center">Figure 19: The same server and the same meters, let in all at once and in twenty groups</p>

The larger machine worked by brute force. At 4,800 a second it answered 24,000 in the first 5 seconds, and had cleared the abandoned requests before the rest ran out of patience again. In a simulation, a machine four times as large, at 2,400 a second, stops at 13,000 meters and stays there. The evening could have ended at 18:40 with the machine they had. If the server had refused, at the first byte, all meters except those whose serial numbers end in 00 to 04, and then opened to the next five endings every 10 seconds, each group of 1,500 would have been through in 2.5 seconds and all of them in a little over three minutes.

*Changed afterwards:* new firmware picks a random moment in the first 10 minutes after starting, and doubles its waits. Since firmware takes a year to reach 30,000 cellars, the server got the door first: a setting that admits meters by the last digits of their number, tested each quarter by disconnecting everybody at two in the morning.

### Nine days of last week's fares

On 28 March an access token expired. The bus company's journey service had used it to fetch fares. From that minute each call was refused with a 401, the breaker opened, and the page showed the cached fare table, as designed. Nobody noticed, since the table was right.

On 1 April fares went up. The page went on saying £6.50 for a day ticket. The ticket service, which does not trust pages, charged the new price, £6.90. Complaints began the same day, and the support team answered them one by one with a paragraph about the annual review. On 6 April a passenger sent two screenshots taken a minute apart, and somebody finally looked.

*Believed:* passengers had not read the announcement. *True:* the page had been wrong for all of them for six days, and running on its spare tyre for nine. The log contained the truth tens of millions of times, at the level "info": "fares unavailable, using cached table".

Three good defences had worked together to hide a fault: a breaker that made it quiet, a fallback that made it invisible, and a log that made it boring. A 401, moreover, is not a sign that a service is ill. It will never heal by waiting, so a breaker is the wrong tool for it.

*Changed afterwards:* fallbacks served are counted by reason, and more than 1% for an hour sends a message to the team in working hours. The cached table carries the date until which it is valid, and beyond it the page says "please ask the driver" rather than guessing. A 401 or 403 from a dependency raises an alarm at once. And the token went into the same diary as the certificates.

### The switch in the locked room

A radio station runs a quiz during its breakfast show. Listeners answer on the website. One Friday the prize is a car, and 90,000 people sign in within a few minutes. Sign-in was built for a tenth of that. The whole site slows to a crawl, including the live stream, because every page asks the sign-in service who the visitor is.

The team is ready for this. There is a switch called `quiz_enabled`. Turning it off removes the quiz, and with it the crowd. At 08:12 the producer agrees.

The switch is on the staff page. The staff page asks people to sign in.

*08:12* Three people try to sign in. None succeeds. *08:19* Somebody remembers that settings can be changed directly in the database, and that the password is in the team's vault. The vault uses the same sign-in. *08:31* A developer who had a session open since the previous day is found, on a train. She turns the switch off from her telephone. *08:33* The site recovers.

*Believed:* we have a switch. *True:* they had a switch that worked at all times except when it was needed. The map in "Who goes down with whom" would have shown it, if anybody had drawn the staff tools on it. It is usual to leave them out, because "they are only for us".

*Changed afterwards:* the emergency switches are also read from one small file that a person on call can replace with a single command from a laptop, using a key that depends on nothing else. The page listing the switches exists on paper. Every month the person on duty uses that route to turn off the weather box, and turns it on again. The site also stopped asking who the visitor is on pages that do not need to know.

### The release that was better in every way

A chain of 140 hotels releases a new search. The canary gets 5% of visitors. After an hour the automatic comparison says: no errors, against 0.3% for the old version. Median time 90 ms, against 210. It promotes the release to everybody at 14:00.

At 16:30 a manager in the largest hotel rings to ask whether the website is broken, because no booking has come in since lunch.

*Believed:* the new search is faster and more reliable. *True:* it was wrong. A mix-up between dates in two time zones made it look for rooms on nights that had passed, and there are none of those. "No rooms available" is a correct page. It is produced quickly, because there is nothing to fetch, and it never fails, because hardly anything happens. Each of the two graphs that had convinced the machine was a symptom.

About one search in 50 led to a booking under the old version. The canary had 5% of 60 searches a minute, 3 a minute, so in its hour 180 searches should have led to between 3 and 4 bookings. It had none. Would that have been noticed, if anybody had looked? A quiet hour with no bookings at that rate has a chance of $e^{-3.6} \approx 3\%$, so it was a hint and not a proof. The missing errors proved even less. At 0.3%, the old version would have got through 180 searches without one more than half the time. The hour was too short for everything except the median, and the median was the one number that a wrong answer improves.

*Changed afterwards:* the comparison includes a number that a guest would recognise, the share of searches that show at least one room. That was 91% under the old version, so on the canary's 180 searches it would have fallen from about 164 to none, visible within a couple of minutes. It is rarely necessary to wait for the money itself. Look for the earliest step on the way to it that would have changed.

## Walk through it before it happens

The cheapest outage is one held in a meeting room. Take one page, list every arrow leaving it, and ask the same six questions of each. For the ticket page this took the bus company two hours.

| Question | Card provider | Settings store | Ticket database |
| --- | --- | --- | --- |
| What if it says no at once? | "You can pay the driver" | Settings file on disk | Page fails |
| What if it says nothing? | 10 s limit, then "we are checking your payment" | 200 ms limit, then the file | 2 s limit on each statement |
| May we ask twice? | Yes, with the same key | Yes | The purchase, yes, by its key |
| Who else suffers while we wait? | Nobody: 50 places of its own | Every request, until reading moved to the background | Everything that uses this database |
| How do we know, and how soon? | Share of payments failing, in a minute | Age of the settings, in 10 minutes | Statements over 1 s, in a minute |
| What do we do about the leftovers? | Nightly comparison with the provider | Nothing | Compare the last ten minutes with the standby |

The value lies in the cells that nobody can fill. In the bus company's meeting the second question found that the rider's app showed the same "payment failed" for a refusal and for a silence, and riders who read "failed" bought again, with a new key. The last question found that no one had ever looked at the provider's list of charges.

Rank what you find by two things only: how many riders would notice, and how long until you would. Those that many would notice and you would not are the first to repair. Put the rest in a list with dates, and hold the meeting again when an arrow is added.

## Knowing before the riders do

Chapter 1 shows how to build alarms from a promise and its error budget. Those tell you *that* riders are suffering. The measures here tell you where, and some of them speak up before anybody suffers.

| Measure | Why | Look for (invented normal values) |
| --- | --- | --- |
| Calls to a dependency, divided by requests from users | Retries and loops multiply it | Normally 1.02. Above 1.2 for 5 minutes, somebody is retrying in the wrong layer |
| Fallbacks served, by reason | Hidden outages | Normally under 0.1% |
| Places in use in each pool, at the worst moment of each minute | It fills before anything fails | 80% |
| Requests that arrive with no time left | Work for people who have gone | Anything above 0.5% |
| Time each breaker has spent open, per day | Flapping, and quiet failures | More than ten minutes |
| Age of the oldest saved copy: settings, fares, timetable on each display | Static stability runs out one day | A third of the time it may last |
| Calls per copy, and errors per copy | A sick copy hides in the total | One copy at twice the average |
| Days left on certificates and tokens, as served | They fail on a date | A third of their life |

The first deserves a line at the top of the screen. It is a ratio, so it does not move with the time of day, and it rises within seconds of any storm.

Notice what is absent: processor load, memory, the number of machines running. They are useful for explaining and bad for waking people, since each may be extraordinary while riders are content, and ordinary while they are not.

One more thing must watch from outside. A small program with another company's hosting asks for the journey page every minute, and once an hour buys a ticket on a test card. It is the only measure that sees the certificate, the name lookup and the gateway the way riders do. It is also the only one that still works when your monitoring shares the hall that lost its power. Its alarm must travel by a road of its own too.

## When it is happening

An alarm rings at 08:20. The person who answers has one task that comes before understanding: make it stop hurting. The cause can wait until riders are being served. Many outages are long because five clever people spent the first hour on an interesting question.

![A decision tree for the first ten minutes: did anything change in the last hour, then undo it; is one copy, customer or region responsible, then set it aside; is one dependency failing, then switch its part off; are there far more calls than users, then close the door to a quarter; otherwise call the second person](07-first-minutes.svg)
<p align="center">Figure 20: Four questions, in order of how often they help and how safe the answer is</p>

Undoing the last change comes first even when it "cannot possibly be related". It takes a few minutes, it is safe if it has been practised, and changes are the most common cause. Look at every kind of change: releases, settings, a certificate, a new partner, a job somebody started by hand.

If more than one person comes, give out roles aloud. One *leads*: decides, and touches nothing. One or two *work*, and say what they are about to do before they do it. One *writes* down times and actions, and tells everybody outside what is known, every 20 minutes, even if it is "no change". In a team of two the leader also writes. The leader's most useful sentences are "what would we see if that were true?" and "undo it".

Some things feel like help and make matters worse. The bus company keeps them on a card:

| Tempting | Why not |
| --- | --- |
| Raise the time limits, since calls are timing out | Each stuck call now holds its place longer, and the pools fill sooner |
| Raise the number of connections to the database | More work at once on something that already has too much |
| Restart everything | All caches empty together, and everybody reconnects in the same second |
| Try three things at once | Nobody will know which helped, or which hurt |
| Turn off the limits, "just for now" | They are what is keeping part of the page alive |

Tell the public early and plainly: what does not work, what to do instead, when you will write again. "Card payments are down since 08:15. You can pay the driver in cash. Next update at 09:00." The page that says so must be hosted by somebody else, for a reason one would hope is obvious by now.

### Afterwards

Within a few days, while people remember, write down what happened, with times. The aim is to learn how a reasonable person came to do what they did. "She closed the wrong valve" ends the inquiry. "Two valves had the same label" starts one. Punish somebody for an honest account and it will be the last one you get.

Here is the core of the bus company's account of one invented morning:

```text
08:04  New settings sent to all copies at once: fares limit 250 ms -> 25 ms (a missing zero)
08:04  Fares calls time out; breakers open; pages use saved fares. No alarm: fallbacks not yet counted
08:20  Alarm: ticket sales down 60%. The ticket page turns out to need live fares: an arrow missing from the map
08:23  Leader asks what changed. Three people say "nothing". Settings are not thought of as a change
08:41  Settings history opened. Undone at 08:42. Sales normal at 08:43
Lasted 39 minutes: 16 to notice, 21 to find, 2 to repair
```

The last line is the one to plan from. The repair took two minutes, so making repairs quicker would gain nothing. Twenty-one minutes went on finding, so the first action is to put settings into the same list of changes as releases, on the same screen. Sixteen went on noticing, which counting fallbacks would have cut to about one. The third action is to send settings to one copy first. Each action has a name and a date beside it, and each can be tested: change a setting on a quiet morning and see whether it shows on the list. "Be more careful with zeros" was suggested and not written down.

## Breaking it on purpose

A backup that has never been restored is only a hope, and the same goes for every fallback, breaker and switch in this chapter. On a *game day* the team breaks things on purpose. Begin in a test system with `Faulty` around the calls. Move to production when the surprises stop, on a Tuesday afternoon, with one copy or a small share of users.

Write the prediction down first. Without it you will see something and call it expected.

| What is broken | Expected, from this chapter's numbers | What a surprise would mean |
| --- | --- | --- |
| Fares stop answering, for 5 minutes | Steady breakers open within about 5 s; until then those pages are 250 ms slower. Fallback count 150 a second | Another caller of fares has no breaker |
| Offers take 3 seconds | 10 places in use in each copy; 33 calls a second get a place, the other 67 are refused at once. The page is never more than 300 ms slower | The pool is shared after all |
| Two of the ten timetable copies are stopped | Eight copies can answer 800 a second: just enough, and slow at the peak | The balancer took more than a few seconds |
| Card provider loses 2% of its answers | No double charges. `unmatched` finds each abandoned one by morning | The key is made in the wrong place |
| The settings store and sign-in stop, and one copy is restarted | The copy starts, from its file | The file is missing on new machines |
| Certificate with 10 days left on the test address | An alarm the same day | The alarm watches the file and not the address |

Agree before starting who may stop the exercise and at what number: "if ticket sales fall by 5%, everything goes back". Tell the support team. Then do one at a time.

### Stop it for three seconds

One test finds the storms before they find you, and hardly anybody runs it. Load the system to an ordinary level with clients that retry as the real ones do. Stop one dependency completely for a few seconds, start it again, and watch whether the system comes back *by itself*. Repeat with a longer stop, and at a higher load.

The `storm` model shows what to expect. This is the shortest stop, in whole seconds, from which a service with a capacity of 1,000 a second never recovers:

| New requests a second | Clients retry once | Clients retry three times |
| --- | --- | --- |
| 200 | Always recovers | Always recovers |
| 300 | Always recovers | 3 s |
| 400 | Always recovers | 2 s |
| 600 | 1 s | 1 s |
| 800 | 1 s | 1 s |

There is hardly any middle. Below the line a service shakes off a stop of two minutes. Above it, a pause as short as a restart is enough, on a system that has run at 40% of its capacity for a year without a complaint. Load tests that climb steadily to the maximum and stop there never see this. They ask how much the system can carry, and the question here is whether it can get up again.

### Restore something

Take last night's backup, restore it on an empty machine, start the service against it and time the whole thing. The time is what matters, since a promise to be back in two hours means little if copying the data alone takes five.

After a year of this the bus company had found, among other things, an alarm that had been sent to a person who had left, a runbook that named a server retired in the spring, and a breaker whose fallback raised an error of its own. None of these can be found by reading.

## Adding the defences one at a time

A service that has grown without any of this should not get all of it in one release. Protections change behaviour, and each can cause the outage it was meant to prevent. The bus company took three months.

| Step | What happens | Move on when | Way back |
| --- | --- | --- | --- |
| 1. Measure | Time every call; log its slowest 0.1%; count attempts at the bottom | Two weeks of numbers, with a storm or a school holiday in them | Nothing to undo |
| 2. Generous limits | Limits of ten times the p99.9 on every call | None has fired in a normal week | A setting per dependency |
| 3. Limits in earnest | Tightened to the table, one dependency a week | Abandoned calls match the prediction, such as 0.3% for live positions | The old value |
| 4. Pools and breakers, watching only | They decide, write down what they would have refused, and let everything through | Every "would have refused" has an explanation | Switch off |
| 5. The same, in force | Optional parts first: offers, then live positions, fares, timetable, cards last | A game day for each | Back to watching |
| 6. Retries reduced | Removed from all layers but one; budget added; expired work dropped | Calls per request settle near 1.02 | A setting |

Step 4 is where the time is saved. A breaker that only watches costs nothing, and it told the bus company that its first settings would have opened on the fares service each night at 02:00, during a backup, when two of the four calls made in ten seconds would fail. That is why `least_calls` exists.

Limits come before breakers, because without a limit a breaker never hears about the slow calls. Retries are cut last, since they may be hiding faults that the earlier steps bring into the open.

## What it costs

Each defence costs days of work, a little speed, and something more to understand at three in the morning. Which should come first? List last year's outages with their lengths, and estimate for each defence how long each outage would have lasted with it. The bus company's list, invented like the rest, comes to 705 minutes.

```python
OUTAGES = {"ticket release": 95, "slow card provider": 70, "retry storm": 140, "certificate": 55,
           "wrong settings": 40, "one bad copy": 60, "hall without power": 210, "fares down": 35}
DEFENCES = {        # name: (days of work, {outage: minutes it would have lasted})
    "time limits and pools": (6, {"slow card provider": 5, "retry storm": 60, "fares down": 10}),
    "fallbacks": (8, {"fares down": 0, "slow card provider": 40, "retry storm": 90}),
    "one-command rollback": (5, {"ticket release": 12, "wrong settings": 8}),
    "canary releases": (10, {"ticket release": 5, "wrong settings": 5}),
    "dropping expired work": (7, {"retry storm": 5}),
    "expiry alarms": (1, {"certificate": 0}),
    "setting sick copies aside": (3, {"one bad copy": 2}),
    "enough copies in each hall": (60, {"hall without power": 5}),
}


def best_order(outages, defences):
    """[(defence, days, minutes it still saves)], each time taking the one that saves most per day of work."""
    left, waiting, order = dict(outages), dict(defences), []

    def saves(name):
        return sum(max(0, left[outage] - minutes) for outage, minutes in waiting[name][1].items())

    while waiting:
        name = max(waiting, key=lambda each: saves(each) / waiting[each][0])
        order.append((name, waiting[name][0], saves(name)))
        for outage, minutes in waiting.pop(name)[1].items():
            left[outage] = min(left[outage], minutes)
    return order
```

| Order | Defence | Days | Minutes saved, alone | Minutes saved, in this order | Minutes left |
| --- | --- | --- | --- | --- | --- |
| 1 | Expiry alarms | 1 | 55 | 55 | 650 |
| 2 | Time limits and pools | 6 | 170 | 170 | 480 |
| 3 | One-command rollback | 5 | 115 | 115 | 365 |
| 4 | Setting sick copies aside | 3 | 58 | 58 | 307 |
| 5 | Dropping expired work | 7 | 135 | 55 | 252 |
| 6 | Enough copies in each hall | 60 | 205 | 205 | 47 |
| 7 | Fallbacks | 8 | 115 | 10 | 37 |
| 8 | Canary releases | 10 | 125 | 10 | 27 |

The two middle columns tell the story. Canary releases would have saved 125 minutes by themselves, and once a rollback takes one command they save 10. Defences overlap, so the benefit of the next one depends on what you already have, and a list of "best practices" with a number beside each is misleading. The estimates are rough, last year is not next year, and a year with no bad release would have said nothing about rollbacks at all. Use the method for the order, and look twice at anything it ranks last.

Is it worth it in money? On average 139 tickets are sold a minute, £903. Nine riders in ten pay the driver instead when the page is down, so a minute really loses about £90. The first five defences take 22 days, £8,800 at £400 a day, and save 453 minutes, some £40,800 a year. Enough copies in each hall take 60 days and an invented £4,000 a month: £72,000 in the first year, to save £18,500 of tickets. On tickets alone the answer is no. If the timetable is also what people use to get home on the night of a storm, that is a different argument, and it should be made in those words and not smuggled into the table.

The other cost is people. Somebody must answer at night. With fewer than about six on the rota each person is on call more than one week in six, and tired people cause outages. If you cannot staff that, say so, and design for a system that may stay broken until morning: more static stability, fewer promises.

## How it changes as you grow

| Stage | What to add |
| --- | --- |
| One server and one database | Time limits on every call; restores that have been tested; a quick rollback; alarms on expiry dates |
| A handful of services | Deadlines passed along; retries in one layer with jitter; bulkheads; written fallbacks; request keys and reconciliation |
| Hundreds of services, several sites | Breakers per dependency and shard; retry budgets; dropping expired work; automatic canaries; a door that admits a share; game days; plans for losing a site (Chapter 6) |

## Failure modes

| Failure | How you notice | What to do |
| --- | --- | --- |
| A call with no time limit | Connections in use climb while traffic is flat | Limits everywhere; alert at 80% of a pool |
| Retry storm | Calls to a dependency far exceed user requests | One layer, jitter, a budget |
| Work for callers who have gone | Busy servers, almost no successes | Pass deadlines; drop expired requests |
| Duplicate side effects | Two charges for one ticket | Request keys; nightly reconciliation |
| A breaker that flaps | Its state changes every few seconds | Minimum volume; failure definition; cool-off |
| Health checks spread a failure | All instances unhealthy at once | Check the instance's own state only |
| One copy fails fast and attracts traffic | Errors rise while most copies grow idle | Set copies aside by the results of real calls |
| A fallback that has rotted | It errors the first time it is needed | Exercise fallbacks on a schedule |
| A fallback nobody notices | Complaints about old data | Count fallbacks by reason; date the saved copy |
| Parts that need each other to start | Nothing, until everything is off at once | Run `start_order` on the map; settings on disk |

## A mock interview: is it safe to hand over?

Forty-five minutes, shortened. The notes between the lines say what the interviewer is weighing.

**Interviewer:** We run 300 pharmacies. Before a medicine is handed over, our software asks an outside service whether it clashes with anything else the patient takes. When that service has a bad day, so do we. Make it survive.

**Candidate:** May I start with what happens today when the service doesn't answer?

**Interviewer:** The screen shows a spinner. After a minute the pharmacist gives up, telephones a colleague, or uses the book on the shelf.

**Candidate:** So a person can do the check without us, only slowly. How many checks are there, and how good is the service?

**Interviewer:** Each pharmacy fills about 60 prescriptions an hour. Answers take 150 milliseconds as a rule, the 99th percentile is 800, and they promise 99.5% availability.

**Candidate:** 300 times 60 is 18,000 an hour, five a second, and perhaps fifteen at the busiest. That's tiny, so capacity isn't the problem. 99.5% allows about three and a half hours a month. At five a second that's 65,000 checks a month without an answer, if it all falls in opening hours. So this isn't a rare case. It's a normal part of the product.

> A good opening. The candidate asked what people do now, and turned a percentage into a number of patients. "A normal part of the product" is the right frame.

**Candidate:** I'd put a time limit on the call, say one second, since that's a bit above the p99. It only reads, so it's safe to repeat: one retry with jitter. A breaker, so that we stop asking when it's down. And if there's no answer, we fall back to...

**Interviewer:** Yes?

**Candidate:** I was going to say "skip the check and let them continue". That's wrong. It would look exactly like "checked, and fine". If I fail open silently, somebody gets two medicines that shouldn't go together, and the pharmacist believes we looked. Let me take that back. The screen needs three states: checked and clear, checked and there's a clash, and *not checked*. In the third, the pharmacist has to do something deliberate, such as confirm that they used the book, and we store their name and the time.

> Caught in mid-sentence. The interviewer had said one word. Failing open and failing closed were both wrong, and the candidate found the third answer, with a person in it.

**Interviewer:** Pharmacists will click anything after the fortieth time.

**Candidate:** They will. So I want that state to be rare, and I can think of two ways. When does the check happen?

**Interviewer:** When they scan the box, just before handing it over.

**Candidate:** And when does the prescription arrive?

**Interviewer:** Usually electronically, an hour or more before the patient does.

**Candidate:** Then we're asking at the worst moment. If we ask when the prescription *arrives*, we have an hour and not a second. An outage of ten minutes disappears altogether: a background job keeps trying, with growing waits, and the answer is there when the patient walks in. We ask again at the counter only if something has changed since.

> This is the insight of the interview, and it came from asking about the timeline and not about technology. Most of the outage has been designed away before any pattern is applied.

**Interviewer:** I like that. And the walk-in patients?

**Candidate:** Those still need an answer in a second or two. How big is the data behind the service? If it's a table of pairs, could we have a copy?

**Interviewer:** They sell one. A couple of hundred megabytes, new every week.

**Candidate:** Then I'd keep a copy in each pharmacy, on the shop's own computer. When the service doesn't answer in a second, we look there. The screen says "Checked against Monday's list". That's a weaker statement than a live check, and a much stronger one than "not checked". It also covers the shop's own line being down, which I hadn't mentioned.

**Interviewer:** Why not always use the local copy, and forget the service?

**Candidate:** Hmm. You could. What does the service know that the table doesn't?

**Interviewer:** Doses. And corrections, within hours.

**Candidate:** Then I'd keep both. But it's a real option, and I'd want to ask how often a correction has mattered. If the answer is once a year, I'd fetch the table daily, drop the live call, and delete half of this design.

> Taking the simplification seriously is worth more than defending the drawing.

**Interviewer:** Let's say the service was down for 40 minutes at lunch, and some patients left with "Monday's list". What now?

**Candidate:** At ten a second that's 24,000 checks. When it's back we run them again, in the background. We must not push them all in at once, on a service that has just got up. If they allow us 25 a second and we need 10 for current work, that leaves 15, so 24,000 take a bit under half an hour. If one comes back with a clash, a person rings the patient. I'd show the pharmacist that list, with the most dangerous first.

**Interviewer:** Suppose the service answers quickly, with status 200, and an empty list of clashes. For everyone.

**Candidate:** Then every defence I've drawn is blind. The breaker sees successes. I'd ask it a question to which I know the answer: every minute, a pair that certainly clashes. If that comes back empty, treat the service as down. I'd also watch the share of checks that find something. If it's normally 4% and it goes to zero for five minutes, at five a second, that's 1,500 checks with none where I'd expect 60. That can't be chance.

> Asked cold, many candidates have no answer here. A known question with a known answer is the cheapest test of correctness there is.

**Interviewer:** What would make you turn all of this off?

**Candidate:** The local table being wrong. If a bad weekly file goes out, 300 shops have it. So I'd send it to five shops first and compare its answers with the live service for a day, and keep last week's file beside it, so that going back is a switch and not a download.

**Interviewer:** Last question. Which one thing would you build first?

**Candidate:** The third state on the screen. It's a week of work, it needs nothing from anybody, and it's the only part where today someone might be told something false. Then moving the check to when the prescription arrives.

What carried it was honesty about states: not checked, checked against an old list, checked now. The patterns, time limit, breaker, retry, took one sentence, and nobody asked for more.

### The same question, going wrong

Another candidate begins to draw at once. "I'd put a circuit breaker here, with exponential backoff, and a queue, and I'd deploy it in two regions with a service mesh."

**Interviewer:** What does the pharmacist see when the breaker is open?

**Candidate:** An error. Well, a friendly one. "Please try again later."

**Interviewer:** There's a patient at the counter.

**Candidate:** We could cache the results.

**Interviewer:** Of what?

The pieces are all real, and none has been tied to a person or a number. The way back from here is to stop, and say so: "I've been listing tools. Let me start from the counter. Someone is waiting, and we have no answer. What are the choices?" Interviewers do not hold the first five minutes against a candidate who does that. They do hold the next forty against one who doesn't.

### What to say in an interview

For every arrow you draw, say what happens when the call fails: the time limit, whether it is retried, what the user sees, and how you would notice. For example: "The journey service gives the timetable call 300 ms of the request's deadline, retries once with jitter because the read is safe to repeat, falls back to a cached timetable, and counts fallbacks on a dashboard." For anything that changes state, mention idempotency before you are asked. For outside providers, mention a breaker and a fallback.

## Questions an interviewer may ask you

**How do you choose a time limit?**
From the dependency's healthy latency: a little above its p99.9, so it fires only when something is wrong. Then cap it by the request's deadline, and lower it for optional calls where giving up is cheap. Make limits nest: a caller's limit must exceed those of the calls it makes, or it gives up while they are still running.

**Doubling already spreads retries out. Why add randomness?**
Doubling spreads one client's retries over time, but a crowd that failed together still retries together, at 100, 300 and 700 ms, and each wave can knock the recovering service over again. Jitter breaks the lockstep. It only helps if the window is wide enough, though: 1,000 callers need at least a second in front of a service that answers 1,000 a second.

**A payment request timed out. What happens?**
The system does not know whether the charge happened, so it never simply charges again. The client retries with the same key; the service returns the stored answer if it finished, says "still running" if in progress, and otherwise charges with the same key, which the provider deduplicates. Nightly reconciliation catches charges whose client never retried.

**When can a circuit breaker make things worse?**
When it opens for the wrong reasons: counting 404s as failures, opening on one failed call of one at night, or covering a sharded dependency when one shard is ill. When its cool-off keeps users on a fallback long after the dependency has recovered. And when the fallback behind it is worse than an error, such as stale prices at checkout. Use minimum volumes, a careful definition of failure, and a metric on its state.

**A dependency is slow rather than down. What happens?**
Without protection, requests pile up waiting; by Little's law the number in progress grows with the delay until the caller's pools run out and it fails for everyone. With protection, the time limit caps each wait, the bulkhead caps how many wait at once, the breaker stops calling, and the page falls back to cached data. The user gets a slightly worse page instead of an error.

**You have a time limit, a bulkhead and a breaker. Isn't one enough?**
Each covers a gap in the others. The limit bounds how long one call hurts and says nothing about how many hurt at once. The bulkhead bounds how many, but its places still fill with calls that will fail. The breaker empties them, after a delay in which the other two must hold. If you may have only one, take the limit, because without it the other two never learn that anything is wrong.

**Should copies share the state of their breakers?**
Usually not. Sharing needs a store that can fail in its turn, and it lets one copy with a broken cable cut the dependency off for all. Separate breakers each spend a handful of calls to reach the same conclusion. If there are hundreds of copies and each trial call is expensive, let the trials be rare and random instead.

**Should a service refuse to start when a dependency is down?**
Only if it could do nothing useful without it, and even then it is better to start, report "not ready", and keep trying. A service that exits because the settings store is away gets restarted, exits again, and turns a small outage into a loop. It also makes a cold start impossible if two services insist on each other. Check settings strictly at start, since a wrong value is your own mistake, and treat neighbours leniently.

**The platform restarts crashed containers. Why do we need anything else?**
Because crashing is the easy case. A restart cures a process that has lost its way. It does nothing for a slow database, a wrong answer, an expired certificate or a crowd at the door, and for the last it does harm: a restarted copy comes back empty and cold, with everybody waiting. Keep restarts for faults inside the process, and make the platform wait longer after each one.

**You have a standby site. How do you know it works?**
You run on it. Switch over on a planned morning every month or two, stay for a day, and switch back. A site that only receives data proves that data arrives. It does not show that the certificates, permissions, capacity, telephone numbers and dashboards are right. If nobody dares to do it on a quiet Tuesday, you have an expensive copy and no standby. Better still, use both sites every day, each with room for the other's load.

**How do you protect yourself from a dependency that returns wrong answers?**
Check what can be checked cheaply: a price above zero, a list that is not empty when it never has been, a date in this decade. Ask a question with a known answer every minute. Watch the mix of answers and not only their status. And keep the last good value, so that "this looks impossible" has somewhere to go. You cannot catch everything, so decide which decisions are too important to rest on one source.

**An outage ended by itself. Do you investigate?**
Yes, and soon, before the evidence is deleted. A fault that goes away by itself will come back by itself, probably at a busier hour. Often it was a metastable state that a drop in traffic happened to end, and then the time of day is all that saved you. Write down what you know, add the measurement you wished you had, and set it to alarm.

**How would you stop a reconnecting crowd from taking you down again?**
Before the day: clients that wait a random time, over a window at least as wide as the number of clients divided by the connections you can accept a second. On the day: a door that admits a share, chosen by a hash of the client's identity so that whoever is in stays in, and which opens in steps. Refuse at the first possible byte, because a refusal after a full encrypted handshake has already cost most of the work.

**Is it ever right to have no fallback?**
Often. A fallback is code that runs rarely, under the worst conditions, and it can be wrong. For a payment, a dose or a door lock, "we cannot do this now, here is what you can do" is honest and testable. Prefer making the main path simpler. If a fallback is really as good as the original, ask why it is not the original.

**How do you decide what to protect first?**
By what users would notice and you would not. Take last year's outages, estimate how long each would have lasted with each defence, and pick the one that saves most per day of work, then work out the rest again, because defences overlap. The usual result is dull: dates in a diary, time limits, and a way to undo a release within minutes, long before a second region.

**Do background jobs need deadlines too?**
They need two. One is how long a single attempt may run before it is presumed dead, which Chapter 5 treats as the lease. The other is how long the job is worth doing at all. "Your bus is delayed" is useless after an hour, and sending it anyway costs trust. Without the second, an outage of the text-message provider is followed by a morning of messages about yesterday.

## Exercises

1. The journey page calls four services: timetable, live positions, fares and café offers. Decide for each whether the page can do without it, and what it shows instead.
2. A client retries 5 times with waits of up to 0.1, 0.2, 0.4, 0.8 and 1.6 seconds. What is the longest it can wait in total? With full jitter, what is the average?
3. A gateway, the journey service and the timetable service each make up to 4 attempts. In the worst case, how many calls reach the timetable database for one click?
4. In the `storm` model, a service with a capacity of 1,000 a second gets 300 new requests a second. After a short outage, does it recover if clients retry twice? Three times?
5. A breaker has `failures_to_open=3` and `cool_off=10`. Calls fail at seconds 0, 1 and 2; calls are then attempted at 5, 12, 13 and 25. The call at 12 fails and the one at 25 succeeds. Which are allowed, and what is the final state?
6. A sign-in service handles 400 a second. After a restart, 500 displays and 2,500 open apps reconnect. How wide should their first window be? What can the service do if the apps cannot be changed?
7. A service can answer 2,000 a second. It normally gets 1,500, from clients that retry twice. After a pause it is stuck, with 36,000 requests in its queue. You have a door that admits a share. What do you do, with numbers?
8. A breaker opens after three failures in a row. The dependency fails 5% of calls at random, and you make 100 calls a second. How often does the breaker open by accident? What does requiring five do?
9. A clinic's booking page needs a booking service and sign-in. The booking service needs its database and the settings store. Sign-in needs the settings store and the name lookup. The settings store needs the database. The database needs the name lookup, and the name lookup reads its list of names from the settings store. Which single parts stop the page? Does everything start again after a power cut?
10. For each, say what repeating does and how you would make it safe: (a) "turn the heating up by one degree"; (b) send a welcome email; (c) upload a photo; (d) add a guest to a list, by name; (e) advance a queue at a counter to the next number.
11. Write `retry_reads`, which calls a function until it succeeds, respects a `Retry-After` given by the server, and never begins a wait that would pass the deadline.
12. Write a class that reads settings from a central store, keeps the last good copy on disk, and can say how old the settings in use are. It must be able to start with the store down.
13. Fail open, fail closed, or something between? (a) The lift's maintenance system cannot reach its server. (b) A car park cannot check whether a ticket was paid. (c) A blood bank's label printer cannot check a label against the database. (d) A school's web filter loses its list of blocked sites.
14. A canary gets 5% of 1,200 requests a minute. The normal error rate is 1%. Use `minutes_to_notice` to find how long it needs to catch a release that fails 5%, and one that fails 2%. What would you do about the second?

### Answers

**1.** The timetable is essential, but it changes weekly, so a cached copy serves; the page fails only if the cache is empty too. Live positions are optional: show scheduled times with a notice. Fares can come from a cached table for display, never for charging. Offers are simply left out.

**2.** $0.1 + 0.2 + 0.4 + 0.8 + 1.6 = 3.1$ seconds. Each jittered wait averages half its limit, so the average total is 1.55 seconds.

**3.** $4^3 = 64$, arriving while the database is failing. Let only the timetable service retry, since it is nearest to the failure and knows that a read is safe to repeat, perhaps twice and with a budget. The other layers pass failures up.

**4.** With two retries the load when everything fails is $300 \times 3 = 900$, below capacity, so the queue drains and it recovers. With three it is $1{,}200$, above capacity, so in the model it never does, unless the server drops expired work.

**5.** The failures at 0, 1 and 2 open it, with `since` at 2. At 5, only 3 seconds have passed: refused. At 12: allowed as the trial; it fails and the breaker reopens with `since` at 12. At 13: refused. At 25: allowed as the trial; it succeeds, and the breaker ends closed.

**6.** Three thousand sign-ins at 400 a second need 7.5 seconds, so at least that; choose 15 to leave room for normal traffic and for people who arrive in the meantime. If the apps cannot be changed, answer the excess early with a 503 and a `Retry-After` chosen at random between 1 and 15 seconds, if they respect it. If they do not, admit by a hash of the device's number, a third at a time.

**7.** With everybody retrying, $1{,}500 \times 3 = 4{,}500$ a second knock. The queue takes $36{,}000 / 2{,}000 = 18$ seconds to clear with the door shut. Then admit less than $2{,}000 / 4{,}500 = 44\%$: open to 40%, wait until failures stop and the calls outside fall to about 1,500, then go to 70% and 100%. Restarting the servers would save the 18 seconds, if they start faster than that. Afterwards, add a budget and drop expired work.

**8.** $(1 - 0.05^3) / (0.05^3 \times 0.95) \approx 8{,}420$ calls, so every 84 seconds. Five in a row gives $3.4$ million calls, about 9 hours. Better, but still a needless cut every night, so for a dependency with a steady background of failures use a rate.

**9.** Written as data:

```python
CLINIC_NEEDS = {
    "page": [["booking service"], ["sign-in"]],
    "booking service": [["database"], ["settings store"]],
    "sign-in": [["settings store"], ["name lookup"]],
    "settings store": [["database"]],
    "database": [["name lookup"]],
    "name lookup": [["settings store"]],
}
```

`fatal_sets(CLINIC_NEEDS, "page", 1)` lists all five other parts: there is no spare anywhere. `start_order(CLINIC_NEEDS)` returns no wave at all. The settings store waits for the database, which waits for the name lookup, which waits for the settings store. The clinic has worked for years and will not survive a power cut. Give the name lookup its list as a file, which adds an alternative and breaks the circle; then the name lookup, database, settings store, both services and the page come up in that order.

**10.** (a) Each repeat adds a degree: send the target, "20 °C". (b) A second email: record that it was sent under a key for this person and this occasion, and pass the key to the email provider. (c) A second copy: name the photo by a fingerprint of its contents, so that the same photo lands in the same place. (d) Two guests with one name, or one guest entered twice, and nobody can tell which: give the guest an id when the form is opened. (e) The queue skips a person: send "advance from 41 to 42", which does nothing if the counter is not at 41.

**11.** The server's wish is a minimum, and jitter is added on top so that a crowd told "2 seconds" does not return in step.

```python
class Busy(Exception):
    """The server refused for now; it may say how long to stay away."""

    def __init__(self, retry_after=0.0):
        super().__init__(f"busy, retry after {retry_after} s")
        self.retry_after = retry_after


def retry_reads(call, deadline, limit, attempts=3, pause=time.sleep, rng=random.random):
    """The first good answer of up to `attempts` calls. Raises the last error when out of tries or of time."""
    for wait in wait_times(attempts - 1, rng=rng) + [None]:
        try:
            left = deadline.budget(limit)
            if left == 0.0:
                raise TimeoutError("no time left to start")
            return call(left)
        except (Busy, TimeoutError, ConnectionError) as error:
            if wait is None:
                raise
            wait += getattr(error, "retry_after", 0.0)
            if wait >= deadline.remaining():
                raise                               # the wait would outlast whoever is asking
        pause(wait)
```

`attempts=1` means one call and no retry. Sleeping happens outside the `except` block, so an error raised while waiting is not confused with the one being handled.

**12.** The order of writing matters: write a new file and rename it over the old one, so that a crash in the middle leaves the previous copy whole.

```python
import os


class Settings:
    """Settings from a central store, with the last good copy kept on disk for the days when it is away."""

    def __init__(self, fetch, path, clock=time.time):
        self.fetch, self.path, self.clock = fetch, path, clock
        self.values, self.fetched_at = None, None
        if not self.refresh():
            with open(path, encoding="utf-8") as file:      # no store and no file: fail loudly, there is nothing to run on
                self.fetched_at, self.values = json.load(file)

    def refresh(self):
        """Call every minute, away from any request. False if the store could not be read."""
        try:
            values = self.fetch()
        except (TimeoutError, ConnectionError):
            return False
        self.values, self.fetched_at = values, self.clock()
        with open(self.path + ".new", "w", encoding="utf-8") as file:
            json.dump([self.fetched_at, values], file)
        os.replace(self.path + ".new", self.path)
        return True

    def age(self):
        return self.clock() - self.fetched_at
```

It uses the wall clock and not the monotonic one, because the time has to mean something to the next process. Raise an alarm on `age()`. A stricter version checks new values before accepting them, since a bad setting that arrives perfectly is the likelier disaster.

**13.** (a) Carry on: the lift's own safety devices do not depend on the server, and stopping would trap people. Report the silence. (b) Open. A driver who cannot leave blocks everybody behind, and a photograph of the number plate settles most unpaid tickets later. (c) Closed, with a way through: a wrong label can kill, so two people compare it by hand and both sign. (d) Neither extreme: keep using yesterday's list from disk, which is static stability, and if there is none allow only a short list of known sites.

**14.** The canary sees 60 requests a minute. `minutes_to_notice(60, 0.01, 0.05)` is 5 minutes and `minutes_to_notice(60, 0.01, 0.02)` is 39. Waiting that long for each release would stop you releasing. Either raise the canary's share to 25% after the first few minutes, which cuts it to about 8 minutes, or accept that a doubling of errors will be seen by everybody for a while, and make the rollback fast.

## Summary

At scale, failure is normal, and most of it looks like errors or silence. Silence never says which of the two sides has stopped, so everything built on a time limit must be safe when the guess is wrong.

Draw what depends on what, including sign-in, settings, names and certificates, and look for single parts and for circles that cannot start from dark. Put a limit on every call, since the defaults are often "forever", and pass a deadline along so that no service works for a caller who has gone. Retry only what is worth retrying, in one layer, with a window as wide as the crowd needs, and within a budget. Otherwise retries can keep a recovered service down, and the way out is a door that opens in steps.

Make operations that change things safe to repeat with request keys, and reconcile with outside providers, because no key closes the last gap. Never move an uncertain payment to a second provider. Breakers fail fast and give dependencies room. Judge by the share of failures when traffic is steady.

Agree in advance what each page shows when a part is missing, say it plainly, and count it. Better still, arrange that the daily work needs only the last thing the centre sent. Keep failures contained with separate pools, a hand of workers for each customer, and balancers that judge by real calls. Release to a few first, know how small a fault that will show, keep a diary of dates, and stop copies politely.

The right answer differs. A charity takes promises, a gate fails open, an exam moves the work to the day before, a glasshouse gets a plan with an end date, and a seed shop needs a rollback and not a second region. Decide by who is hurt by each mistake.

When it happens, undo the last change before asking why. Afterwards, write down how long it took to notice, to find and to repair, and work on the longest. Then break something on purpose, on a quiet afternoon, and see whether you were right.
