# 02. Rough Numbers

An estimate does not have to be right. It has to be right enough to tell you whether you need one machine, ten or ten thousand.

Most design decisions have thresholds: the data fits in one machine's memory or it does not; one database can take the writes or it cannot. An estimate within a factor of two or three of the truth nearly always lands on the right side of those thresholds. This chapter gives you the arithmetic, the reference numbers and the habits to make such estimates quickly, plus three results about queues that explain why busy systems slow down and why the slow end matters more than the average.

## What an estimate decides

Before computing anything, know which decision the number feeds. Here are the common ones, with rough thresholds for one modern machine. They are planning values, not promises; measure your own hardware before you rely on them.

| Question | Number to estimate | Rough threshold |
| --- | --- | --- |
| Does the working data fit in memory? | Bytes of data read often | A few hundred GB per machine |
| Can one database take the writes? | Writes per second at peak | A few thousand small writes a second |
| Can one database answer the reads? | Reads per second at peak | Tens of thousands of simple indexed reads a second |
| Does it fit on one machine's disks? | Bytes stored, after copies and growth | Tens of TB |
| Do we need a delivery network? | Bytes sent per second at peak | A few Gbit/s, or users far away |
| How many web servers? | Peak requests per second ÷ what one handles | Plus spares for failures |

If a number lands far from every threshold, stop. "We need about 30 writes a second" settles the question; there is no point refining it to 27.

Keep one or two significant figures. If you multiply four numbers and each could be off by a factor of two, the product could in principle be off by sixteen. In practice the errors partly cancel and you rarely land more than a factor of three away, which is close enough to choose an architecture. Precision beyond that is theatre: "231.48 requests per second" claims a confidence nobody has.

## Arithmetic you can do in your head

### Powers of ten

Write every number as a small number times a power of ten, multiply the small numbers, and add the powers. Three million users, each doing 25 actions of 2 KB:

$$3 \times 10^6 \times 2.5 \times 10^1 \times 2 \times 10^3 = 15 \times 10^{10} = 1.5 \times 10^{11} \text{ bytes} = 150 \text{ GB a day}$$

Name the units as you go. The prefixes go up in steps of a thousand:

| Prefix | Power | Something that size |
| --- | --- | --- |
| kilo (k) | $10^3$ | A short email: a few KB |
| mega (M) | $10^6$ | A phone photo: a few MB |
| giga (G) | $10^9$ | A film: a few GB |
| tera (T) | $10^{12}$ | A large disk: a few TB |
| peta (P) | $10^{15}$ | A big company's archive: a few PB |

Computers sometimes count in powers of two instead: a kibibyte (KiB) is 1,024 bytes and a gibibyte (GiB) is about 1.074 billion. The difference is 2.4% at kilo and about 10% at tera. For estimates, ignore it.

### Time

| Period | Seconds | Handy form |
| --- | --- | --- |
| Hour | 3,600 | |
| Day | 86,400 | about $10^5$ |
| Month (30 days) | 2.6 million | about $2.5 \times 10^6$ |
| Year | 31.5 million | about $3 \times 10^7$ |

Dividing by $10^5$ instead of 86,400 makes per-second figures about 14% too low. That is fine for deciding between one database and ten, but know which way the error goes, and redo the sum properly when a number sits near a threshold. From these come conversions worth memorising: 1 million a day is about 12 a second, 10 million about 120, 100 million about 1,200, and a billion about 12,000.

### Bits and bytes

Storage is measured in bytes; network links in bits per second. One byte is eight bits. A 1 Gbit/s link moves at most 125 MB a second; a 10 Gbit/s link about 1.25 GB a second, or about 100 TB a day if it ran flat out. Mixing the two is the commonest error in estimates, and it is always a factor of eight.

## Numbers worth carrying around

| Quantity | Handy value |
| --- | --- |
| Seconds in a day | About 86,400, so call it 100,000 |
| One million requests a day | About 12 per second |
| Busy hour compared with the average | Often 2 to 5 times higher |
| Reading from memory | Around 100 nanoseconds |
| Reading from a solid state drive | Around 100 microseconds |
| A round trip between continents | Around 100 to 200 milliseconds |

The last three rows are about a thousand times apart. That gap explains most of what people do with caches and regions.

### The latency ladder

A fuller ladder is worth knowing in outline. The values are rounded orders of magnitude; real hardware varies by a factor of two either way.

| Operation | Roughly |
| --- | --- |
| Read from the processor's own cache | 1 ns |
| Read from main memory | 100 ns |
| Read 1 MB in sequence from memory | 50 µs |
| Random read from a solid state drive (SSD) | 100 µs |
| Round trip between two machines in one data centre | 500 µs |
| Read 1 MB in sequence from an SSD | 1 ms |
| Seek on a spinning disk | 10 ms |
| Round trip within one continent | 30 ms |
| Round trip between continents | 150 ms |

Figure 1 draws the ladder on a logarithmic scale, where equal distances mean equal multiples. On an ordinary scale the memory read would be invisible next to the ocean crossing.

![Bars on a logarithmic scale from one nanosecond to one second, for memory, SSD, network and disk operations](02-latency-ladder.svg)
<p align="center">Figure 1: The latency ladder; each dashed line is a thousand times the one before</p>

Three lessons fall out. A request that reads memory a thousand times is still a hundred times faster than one disk seek. One ocean crossing costs more than hundreds of trips within a data centre, which is why services keep copies of data near their users. And a page that makes ten calls one after another, even within one building, pays 5 ms in round trips before any work is done.

### Capacity of one machine

Rough planning values for one modern server. They vary widely with the work done per request, so replace them with measurements as soon as you can.

| Resource | Planning value |
| --- | --- |
| Simple web requests, no heavy computation | 1,000 to 5,000 a second |
| Relational database: small indexed reads served from memory | 10,000 to 50,000 a second |
| Relational database: small durable writes | 1,000 to 10,000 a second |
| In-memory key-value store | 100,000 or more operations a second |
| Memory | 64 to 512 GB |
| SSD storage | A few TB to tens of TB |
| Network card | 10 to 25 Gbit/s |

### Sizes of things

| Thing | Typical size |
| --- | --- |
| A database row with a few short fields | 100 to 500 bytes |
| A short text message with its details | About 1 KB |
| The HTML and data of a web page, without images | 50 to 100 KB |
| A thumbnail image | 20 to 50 KB |
| A photo from a phone | 2 to 5 MB |
| A minute of compressed speech | About 1 MB |
| A minute of high-definition video | 20 to 40 MB |

## From people to load

Work in four small steps: people, actions, bytes, machines. Take a recipe site with 2 million daily visitors who each open 10 pages and save 1 recipe.

- **Reads:** 20 million pages a day is about 230 per second. At a busy time, allow for 1,000.
- **Writes:** 2 million saves a day is about 23 per second, or 100 at a busy time.
- **Storage:** 2 million saves of 200 bytes is 400 MB a day, or about 150 GB a year.

This tells you a lot. Reads outnumber writes by ten to one, the data fits on one machine for years, and the peak is within reach of a single well-kept database with a cache in front of it.

### Python
```python
def load_estimate(daily_users, actions_each, bytes_each, peak_factor=4):
    per_day = daily_users * actions_each
    return {
        "average_per_second": per_day / 86_400,
        "peak_per_second": per_day / 86_400 * peak_factor,
        "gigabytes_per_year": per_day * bytes_each * 365 / 1e9,
    }
```

### TypeScript
```typescript
function loadEstimate(dailyUsers: number, actionsEach: number, bytesEach: number, peakFactor = 4) {
  const perDay = dailyUsers * actionsEach;
  return {
    averagePerSecond: perDay / 86_400,
    peakPerSecond: (perDay / 86_400) * peakFactor,
    gigabytesPerYear: (perDay * bytesEach * 365) / 1e9,
  };
}
```

The function follows the four steps. `per_day` is people times actions. Dividing by 86,400 gives the average rate, and multiplying by `peak_factor` gives the rate to design for. The default of 4 sits in the usual range of 2 to 5; a later section shows how to choose it properly. The last line multiplies by bytes and by 365 days, and divides by $10^9$ to get gigabytes. Called with `(2_000_000, 1, 200)` for the saves, it gives 23 a second on average, 93 at peak and 146 GB a year.

### Finishing the recipe estimate

Three more numbers complete the picture.

**Bandwidth.** Suppose each page sends 80 KB of HTML and data, plus 1.5 MB of photos. The pages come to $2 \times 10^7 \times 8 \times 10^4 = 1.6$ TB a day: about 150 Mbit/s on average and 600 Mbit/s at peak, easy for a few servers. The photos come to 30 TB a day, nearly 3 Gbit/s on average and 11 Gbit/s at peak. They belong on a *content delivery network*, a set of caches near the users that serve files on your behalf, not on your own web servers.

**Memory.** If the site has 50,000 recipes at about 20 KB each, the whole catalogue is 1 GB. It fits in the memory of every web server. Many products are like this: the data people read is far smaller than it first appears.

**Machines.** If one web server handles 400 pages a second, how many do you need for 926 a second at peak? Not three. A server that is fully busy builds long queues, as a later section shows, and a server can fail at the worst moment. Plan to run at about 60% of capacity at peak, and add a spare.

### Python
```python
import math


def servers_needed(peak_per_second, per_server, busy_target=0.6, spares=1):
    """Machines to carry the peak without running hot, plus spares for failures."""
    if peak_per_second < 0 or per_server <= 0 or not 0 < busy_target <= 1:
        raise ValueError("rates must be positive and the target a fraction")
    machines = peak_per_second / (per_server * busy_target)
    return math.ceil(round(machines, 9)) + spares
```

### TypeScript
```typescript
/** Machines to carry the peak without running hot, plus spares for failures. */
function serversNeeded(peakPerSecond: number, perServer: number, busyTarget = 0.6, spares = 1): number {
  if (peakPerSecond < 0 || perServer <= 0 || !(busyTarget > 0 && busyTarget <= 1)) {
    throw new RangeError("rates must be positive and the target a fraction");
  }
  const machines = peakPerSecond / (perServer * busyTarget);
  return Math.ceil(Number(machines.toFixed(9))) + spares;
}
```

`servers_needed(926, 400)` is 5: four to carry the peak at 58% busy, and one spare. The rounding before the ceiling matters more than it looks. In floating point, $228 \times 0.6$ is a hair below 136.8, so 7,524 requests a second at 228 per server comes out as 55.00000000000001 machines rather than exactly 55, and a plain ceiling would order one machine too many. Rounding to nine decimal places wipes out that dust without hiding any real fraction.

## Three more worked estimates

Different products are heavy in different ways. Each of these is dominated by a different number.

### Bike-share positions: heavy on writes

A city has 8,000 hire bikes, each reporting its position every 10 seconds, day and night, so the operator can find them and spot theft.

| Step | Working | Result |
| --- | --- | --- |
| Writes | 8,000 ÷ 10 s | 800 a second, all day |
| Peak factor | Bikes report whether or not anyone rides them | About 1 |
| One record | Bike, time, position, battery, plus storage overhead | About 100 bytes |
| Per day | 800 × 86,400 × 100 bytes | 6.9 GB |
| Per year | × 365 | 2.5 TB |

Reads are few: the operator's map and the app showing nearby bikes, perhaps 50 a second at the busiest. So this system is heavy on writes, which is unusual for a consumer product. 800 small writes a second fits one relational database if they are written in batches, but it leaves little room for the fleet to grow tenfold. Most rows are never read after a day, so they suit a store built for append-only, time-stamped data, or a plan to keep raw positions for 30 days and only one per bike per minute after that. Chapter 3, Choosing Where Data Lives, looks at such stores.

### Homework at midnight: heavy on peaks

Chapter 1 met a school portal where 40,000 students hand in two pieces of work a week, mostly due on Sunday at 23:59.

| Step | Working | Result |
| --- | --- | --- |
| Submissions a week | 40,000 × 2 | 80,000 |
| Average rate | 80,000 ÷ 604,800 s | 0.13 a second |
| Last hour, half of them | 40,000 ÷ 3,600 s | 11 a second |
| Last five minutes, a fifth | 16,000 ÷ 300 s | 53 a second |
| Upload traffic then | 53 × 2 MB | 107 MB/s, about 850 Mbit/s |
| Storage | 80,000 × 2 MB × 52 | 8.3 TB a year |

The average says one small server. The last five minutes say a peak four hundred times the weekly average, and sizing for the average guarantees failure at the only moment anyone cares about. The numbers also point to the remedy. Storage is modest, so the cost of the spike lies in accepting uploads. Sending files straight to object storage and recording a receipt time, as Chapter 1 proposed, moves the heavy part away from the portal's own servers.

### A podcast host: heavy on bandwidth

A service hosts 5,000 shows, each publishing two 50 MB episodes a week, and serves 3 million downloads a day.

| Step | Working | Result |
| --- | --- | --- |
| New audio a year | 5,000 × 2 × 52 × 50 MB | 26 TB |
| Downloads a day | 3 million × 50 MB | 150 TB |
| Average outbound traffic | 150 TB ÷ 86,400 s × 8 | about 14 Gbit/s |
| Peak, morning commute, factor 3 | × 3 | about 42 Gbit/s |

Storage grows by an ordinary 26 TB a year, yet every day the service sends out nearly six times that. The design question is not how to store audio but how to deliver it, and outbound traffic will dominate the bill. A delivery network is not optional.

## Peaks: the number that sizes the system

Traffic is never flat. People sleep, commute, eat and watch television at roughly the same times. Figure 2 shows a day on the recipe site, one bar per hour.

![Twenty-four hourly bars, low overnight and highest at 18:00, with the daily average drawn as a dashed line](02-daily-curve.svg)
<p align="center">Figure 2: A day of traffic on the recipe site; the busiest hour carries 10% of the day</p>

The busiest hour, from six to seven in the evening when people decide what to cook, carries 10% of the day's pages. If traffic were flat, each hour would carry $1/24$, about 4.2%. So the peak runs at $0.10 \times 24 = 2.4$ times the average. In general, if a share $s$ of a day's traffic arrives in a window of $w$ seconds, that window runs at $s \times 86{,}400 / w$ times the daily average.

### Python
```python
def peak_ratio(share_in_window, window_seconds):
    """How many times the day's average rate the busiest window runs at."""
    if not 0 < share_in_window <= 1:
        raise ValueError("share must be above 0 and at most 1")
    if not 0 < window_seconds <= 86_400:
        raise ValueError("the window must fit inside one day")
    return share_in_window * 86_400 / window_seconds
```

### TypeScript
```typescript
/** How many times the day's average rate the busiest window runs at. */
function peakRatio(shareInWindow: number, windowSeconds: number): number {
  if (!(shareInWindow > 0 && shareInWindow <= 1)) throw new RangeError("share must be above 0 and at most 1");
  if (!(windowSeconds > 0 && windowSeconds <= 86_400)) throw new RangeError("the window must fit inside one day");
  return (shareInWindow * 86_400) / windowSeconds;
}
```

`peak_ratio(0.10, 3600)` is 2.4. Narrow the window and the ratio climbs: if 2% of the day arrives in the busiest minute, that minute runs at $0.02 \times 1{,}440 = 28.8$ times the average. Which window matters depends on what you are sizing. Machines that take minutes to add care about the busiest few minutes; a queue that absorbs bursts cares about the busiest hour.

The daily curve is only one source of peaks, and often not the biggest:

| Source | Example | Typical size |
| --- | --- | --- |
| Time of day | Evening meal planning | 2 to 3 times the daily average |
| Deadlines | Sunday homework | Hundreds of times the weekly average |
| Season | A shop's last week before a holiday | 3 to 10 times a normal week |
| Something everyone sees at once | A television mention | 10 to 100 times, within a minute or two |
| Your own messages | A notification sent to every user at once | See below |
| Retries | Clients retrying after an outage | Can double or triple the load when you can least afford it |

The notification case is self-inflicted and easy to miss. An app with 2 million users who open it five times a day averages about 116 opens a second. Send all 2 million a notification at 18:00, and if 5% tap it within a minute, that is 100,000 opens in 60 seconds: about 1,700 a second, more than fourteen times the average, caused by your own button. Sending in batches over twenty minutes flattens it.

## Little's law

To work out how many requests are in progress at once, multiply how many arrive each second by how long each one takes:

$$L = \lambda \cdot W$$

At 1,000 requests per second and 50 milliseconds each, 50 are in progress at any moment. If a slow dependency stretches that to 2 seconds, the figure becomes 2,000. This is how a small delay in one place exhausts connections in another.

Here $\lambda$ (lambda) is the arrival rate, $W$ the average time each item spends inside, and $L$ the average number inside. The law holds for any stable system, whatever the pattern of arrivals, which is what makes it so useful. A bakery that gets two customers a minute, each spending six minutes inside, has on average twelve people in the shop. You need to know nothing else about the bakery.

### Python
```python
def in_flight(arrivals_per_second, seconds_each):
    """Little's law: the average number of requests in progress at once."""
    return arrivals_per_second * seconds_each
```

### TypeScript
```typescript
/** Little's law: the average number of requests in progress at once. */
function inFlight(arrivalsPerSecond: number, secondsEach: number): number {
  return arrivalsPerSecond * secondsEach;
}
```

The function is one line; its value lies in where you apply it. Every resource a request holds for its whole life, such as a thread, a database connection, a place in a queue or memory for an open upload, must be provided $L$ times over.

### A slow dependency, traced

An order service takes 1,000 requests a second. Its own work takes 30 ms, but each request holds a database connection while it also calls a stock service, and the pool has 200 connections. Follow what happens as the stock service slows:

| Stock service takes | Time per request | Connections in use, $1{,}000 \times W$ | What happens |
| --- | --- | --- | --- |
| 20 ms | 50 ms | 50 | Comfortable: a quarter of the pool |
| 100 ms | 130 ms | 130 | Fine, but the margin has gone |
| 170 ms | 200 ms | 200 | Pool exhausted; new requests start to wait |
| 1,970 ms | 2,000 ms | 2,000 needed | Ten times the pool; nearly every request times out |

Nothing about the order service changed. A slowdown in a service it calls has used up a resource it owns, and now it fails too, even for requests that never needed the stock service. Two fixes follow directly from the law: do not hold a scarce resource while waiting on something else, and put a time limit on every call so that $W$ cannot grow without bound. Chapter 7, When Things Fail, builds on both.

Little's law also sizes the homework portal. If each of the 53 uploads a second takes 5 seconds on a typical home connection, 265 are in progress at once. On congested phone connections each might take 30 seconds, and then about 1,600 are in progress. That is another reason to let students upload straight to object storage, which is built to hold thousands of slow connections open.

## Why busy systems slow down

A server that can do 100 requests a second sounds as if it should cope with 95. In practice, at 95 it is miserable. Requests do not arrive evenly; they bunch up, and while one bunch is being served the next is queueing. The busier the server, the less spare time it has to clear each bunch before the next one arrives.

The simplest model of this, one server with random arrivals and random amounts of work, is called M/M/1. If each request needs $S$ seconds of work and the server is busy a fraction $\rho$ (rho) of the time, the average time a request spends waiting and being served is:

$$W = \frac{S}{1 - \rho}$$

### Python
```python
def response_time(service_seconds, utilisation):
    """Average time spent in a single-server queue with random arrivals (the M/M/1 model)."""
    if not 0 <= utilisation < 1:
        raise ValueError("utilisation must be at least 0 and below 1")
    return service_seconds / (1 - utilisation)
```

### TypeScript
```typescript
/** Average time spent in a single-server queue with random arrivals (the M/M/1 model). */
function responseTime(serviceSeconds: number, utilisation: number): number {
  if (!(utilisation >= 0 && utilisation < 1)) throw new RangeError("utilisation must be at least 0 and below 1");
  return serviceSeconds / (1 - utilisation);
}
```

With 50 ms of work per request:

| Server busy | Average time | Times the bare work |
| --- | --- | --- |
| 50% | 100 ms | 2 |
| 70% | 167 ms | 3.3 |
| 80% | 250 ms | 5 |
| 90% | 500 ms | 10 |
| 95% | 1,000 ms | 20 |
| 99% | 5,000 ms | 100 |

Figure 3 draws the same numbers. The curve is gentle up to about 70% and then turns sharply upward. Going from 90% to 95% busy, about 5% more traffic, doubles the response time.

![Response time as a multiple of the work, rising slowly until about 70% busy and then very steeply, with simulated points on the curve](02-busy-curve.svg)
<p align="center">Figure 3: Response time against how busy the server is; the line is the formula, the dots a simulation</p>

Real servers are not exactly M/M/1. Several worker threads soften the curve, and very even work flattens it. But the shape, gentle and then a wall, appears everywhere from databases to motorway traffic. That is why `servers_needed` aims for 60% busy at peak.

You need not take the formula on trust. A short simulation draws random gaps between arrivals and random amounts of work, runs a first-come, first-served queue and measures what happens.

```python
import random
from collections import deque


def simulate_queue(arrival_rate, mean_service, customers=200_000, seed=1):
    """One server, first come first served, random arrivals and service times.

    Returns (average number in the system as seen by arrivals, average time in the system).
    """
    rng = random.Random(seed)
    now = 0.0
    server_free_at = 0.0
    leaving = deque()          # departure times of requests still in the system
    seen_total = 0
    time_total = 0.0
    for _ in range(customers):
        now += rng.expovariate(arrival_rate)
        while leaving and leaving[0] <= now:
            leaving.popleft()
        seen_total += len(leaving)
        start = max(now, server_free_at)
        server_free_at = start + rng.expovariate(1 / mean_service)
        leaving.append(server_free_at)
        time_total += server_free_at - now
    return seen_total / customers, time_total / customers
```

Each pass of the loop is one request. `now` moves forward by a random gap; `expovariate` draws gaps of the kind you get when many independent people act at random. Before the new request joins, every request whose departure time has passed is removed from `leaving`, and the number still there is what this arrival finds ahead of it. The request starts when it arrives or when the server is free, whichever is later, and leaves after a random amount of work. Because service is first come, first served, departures happen in order, so a double-ended queue holds them.

Run it with 50 ms of work per request at several arrival rates, 200,000 requests each:

| Busy | Formula | Simulated time | Number found inside | $\lambda \times W$ |
| --- | --- | --- | --- | --- |
| 50% | 100 ms | 100 ms | 1.00 | 1.00 |
| 70% | 167 ms | 166 ms | 2.32 | 2.32 |
| 80% | 250 ms | 249 ms | 3.98 | 3.98 |
| 90% | 500 ms | 493 ms | 8.86 | 8.88 |
| 95% | 1,000 ms | 1,102 ms | 20.99 | 20.93 |

Two things are confirmed at once. The times follow $S / (1 - \rho)$. And the number inside, counted directly by each arrival, matches $\lambda \times W$: Little's law, checked from another direction. The 95% row is furthest off because near the wall one long burst can sway the average. The busier a system, the longer you must watch it before its average settles, and that is true of real systems too.

## Averages mislead

If one page makes 100 calls, and each has a 1 in 100 chance of being slow, the chance that the page avoids every slow call is $0.99^{100}$, or about 37%. Most page loads hit at least one. The more parts a request touches, the more the slow end matters.

### Python
```python
def chance_of_slow(p_slow, calls):
    """Chance that a request making several independent calls meets at least one slow one."""
    return 1 - (1 - p_slow) ** calls


def needed_per_call(page_target, calls):
    """How rarely each call may be slow so the whole request is slow at most page_target of the time."""
    return 1 - (1 - page_target) ** (1 / calls)
```

### TypeScript
```typescript
/** Chance that a request making several independent calls meets at least one slow one. */
function chanceOfSlow(pSlow: number, calls: number): number {
  return 1 - (1 - pSlow) ** calls;
}

/** How rarely each call may be slow so the whole request is slow at most pageTarget of the time. */
function neededPerCall(pageTarget: number, calls: number): number {
  return 1 - (1 - pageTarget) ** (1 / calls);
}
```

| Calls per page | Chance the page meets a slow call, each 1% |
| --- | --- |
| 1 | 1% |
| 10 | 9.6% |
| 100 | 63% |
| 1,000 | 99.996% |

Figure 4 shows why: the page waits for its slowest call.

![A page fans out to many calls; one of them is slow, so the whole page is slow](02-fan-out.svg)
<p align="center">Figure 4: A page that waits for all its calls is as slow as the slowest one</p>

The second function runs the sum backwards. If the page should be slow only 1% of the time and it makes 100 calls, `needed_per_call(0.01, 100)` is about 0.0001: each call may be slow only once in 10,000. For the page's p99 to be good, every service behind it needs a good p99.99. That is why large systems watch the far end of the latency distribution so closely, and why the latency target in Chapter 1 named a percentile rather than an average.

Two practical points follow. First, the fewer calls a request makes, the less it suffers; a page that makes 100 calls can often be restructured to make 10. Second, never average percentiles. If one server's p95 is 100 ms and another's is 900 ms, the p95 of both together is not 500 ms; it depends on how many requests each served and on the whole shape of each distribution. Combine the raw measurements, or histograms of them, and compute the percentile from those.

## Storage, honestly counted

The raw bytes are only the start. Real storage carries several multipliers:

| Factor | Why | Typical effect |
| --- | --- | --- |
| Copies | Surviving the loss of a machine or a site | × 3 |
| Indexes and metadata | Second sorted copies of some columns; overhead in each row | × 1.2 to 2 |
| Growth | More users each year | Compounding, often 20% to 100% a year |
| Retention | How long you keep it | × years kept, less if old data is thinned out |
| Backups | Separate from live copies, kept for weeks | × 1 to 2 more |
| Compression | Text and logs shrink well; photos and video do not | ÷ 2 to 10 for text, about 1 for media |

### Python
```python
def storage_after(years, bytes_per_day, copies=3, overhead=0.3, yearly_growth=0.0):
    """Bytes on disk after some years, counting copies, indexes and growth in daily volume."""
    total, daily = 0.0, bytes_per_day
    for _ in range(years):
        total += daily * 365
        daily *= 1 + yearly_growth
    return total * copies * (1 + overhead)
```

### TypeScript
```typescript
/** Bytes on disk after some years, counting copies, indexes and growth in daily volume. */
function storageAfter(years: number, bytesPerDay: number, copies = 3, overhead = 0.3, yearlyGrowth = 0): number {
  let total = 0;
  let daily = bytesPerDay;
  for (let year = 0; year < years; year++) {
    total += daily * 365;
    daily *= 1 + yearlyGrowth;
  }
  return total * copies * (1 + overhead);
}
```

The loop adds a year of data at a time and then grows the daily volume, so year two is bigger than year one. Copies and overhead multiply the total at the end.

For the bike-share positions at 6.9 GB a day, with three copies, 30% overhead and a fleet growing 40% a year, `storage_after(3, 6.9e9, 3, 0.3, 0.4)` is about 43 TB after three years. The raw first year was only 2.5 TB. The multipliers turned a size that fits on one disk into one that needs a plan. Keeping raw positions for 30 days and one a minute after that cuts the long-term part by a factor of six, which is usually a better answer than buying disks.

Two helpers make results easier to read. The first prints numbers with sensible prefixes; the second gathers the recipe estimate into a short report.

```python
def readable(n, unit="B"):
    """Format with decimal prefixes and three significant figures: 1.46e11 -> '146 GB'."""
    for prefix in ("", "k", "M", "G", "T", "P"):
        text = f"{n:.3g}"
        if abs(float(text)) < 1000:
            return f"{text} {prefix}{unit}"
        n /= 1000
    return f"{n:.3g} E{unit}"


def recipe_site_report():
    """The recipe-site estimate from this chapter, as printed lines."""
    pages = load_estimate(2_000_000, 10, 80_000)
    saves = load_estimate(2_000_000, 1, 200)
    page_bytes_per_second = pages["peak_per_second"] * 80_000
    return [
        f"pages  {pages['average_per_second']:.0f}/s average, {pages['peak_per_second']:.0f}/s peak",
        f"saves  {saves['average_per_second']:.0f}/s average, {saves['peak_per_second']:.0f}/s peak",
        f"saved recipes grow by {readable(saves['gigabytes_per_year'] * 1e9)} a year",
        f"page traffic at peak {readable(page_bytes_per_second * 8, 'bit/s')}",
        f"web servers {servers_needed(pages['peak_per_second'], 400)}",
    ]


if __name__ == "__main__":
    print("\n".join(recipe_site_report()))
```

`readable` checks the rounded text, not the raw number, before settling on a prefix. Otherwise 999.9 bytes would print as "1e+03 B" instead of "1 kB". Running the file prints:

```text
pages  231/s average, 926/s peak
saves  23/s average, 93/s peak
saved recipes grow by 146 GB a year
page traffic at peak 593 Mbit/s
web servers 5
```

Each line is tied to a decision: the database load, the storage plan, the network, the number of machines.

## Checking your answer

An estimate built from several steps can go wrong at any of them. A few checks catch most mistakes.

**Units.** Write units next to every number and cancel them as you go: users × actions per user × bytes per action = bytes. If you end with "bytes per user-second", something is off.

**Per day against per second.** A factor of 86,400 is easy to drop. A social app with 10 million users and 300,000 writes a second is wrong somewhere: that would be 2,600 writes per user per day.

**Work backwards.** From your answer, compute something you can judge. 2.5 TB a year of bike positions is about 80 KB a second. Do 8,000 bikes sending 100 bytes every 10 seconds produce that? Exactly that, so the sum holds.

## Presenting numbers in an interview

Spend about five minutes on estimates, and only on those that change a decision. Say each assumption aloud, round hard, and write the results in a small table where both of you can see them. Then say what each number means. "800 writes a second is fine for one database today, but not after tenfold growth, so I'll plan to split by bike" is worth far more than the number alone.

A good estimate sounds like this: "Two million visitors a day, ten pages each, is twenty million pages, about 230 a second. The evening peak might be 2.5 times that; I'll plan for 1,000 to be safe. Saves are a tenth of that, and storage is tiny, 150 GB a year. So this is a read-heavy system that fits one database, and the interesting part will be caching, not storage."

If the interviewer offers a number that contradicts yours, use theirs and move on. The point was never the number. It was showing that you can find the decision the number drives.

## Common mistakes

**Designing for the average.** The average rate sizes nothing. Machines, pools and queues must cope with the peak, and the peak depends on the window: hour, minute or second.

**Running machines hot.** Planning for 100% of capacity ignores the queueing curve. At 90% busy, response time is already ten times the bare work.

**Forgetting copies and overhead.** Three copies and index overhead turn 1 TB of data into 4 TB of disk.

**False precision.** "115.74 requests a second" is the same decision as "about 100". Round early, and keep the arithmetic simple enough to check aloud.

**Ignoring amplification.** One page view may cause 30 database queries, 5 cache lookups and 2 log writes. Count load where it lands, not where it starts.

## Questions an interviewer may ask you

**Where did your peak factor come from?**
From the shape of the day. For a consumer product the busiest hour usually carries 8% to 12% of daily traffic, which is 2 to 3 times the average. I used 4 to leave room for a busy day in a busy week. If the product has deadlines or broadcasts, I'd ask about them, because they can reach a hundred times the average.

**How do you know one server handles 400 requests a second?**
I don't until I measure it. I'd start from a planning value, then load-test one server with realistic requests and find where the p95 latency starts to climb. That point, not the point where it falls over, is its capacity.

**Why not run servers at 90%? It's cheaper.**
Because the queueing curve turns steeply upward past about 70%. At 90% busy the average response time is ten times the bare work, and 5% more traffic then doubles it. Running at 60% also leaves room for one machine to fail without overloading the rest.

**Traffic doubles next year. What breaks first?**
Whatever number is closest to its threshold. For the bike-share it is writes: 1,600 a second is near the limit of one database writing rows one at a time. For the podcast host it is outbound traffic, which the delivery network absorbs. For the recipe site nothing breaks; add two web servers.

**How would you estimate the cost?**
Take the three big quantities, machines, storage and outbound traffic, and multiply by the provider's current prices. For most read-heavy products, machines dominate; for media products, traffic does. I'd say which one dominates rather than give a figure to the pound, since prices change.

## Exercises

1. Estimate the storage for a doorbell camera that keeps 30 days of video, if it records 2 hours a day at 1 megabit per second.
2. A service handles 400 requests per second and each takes 250 milliseconds. How many are in progress?
3. A chat app has 5 million daily users who each send 40 messages of 300 bytes. How many messages a second, on average and at a peak of 3 times? How much storage after 5 years, with 3 copies, 30% overhead and no growth?
4. A server is 70% busy and its average response time is 40 ms. Using the M/M/1 model, what will it be at 90% busy?
5. A page calls 30 services in parallel and waits for all of them. Each answers within 200 ms 99% of the time. How often does the page wait longer than 200 ms?
6. A ticket site expects 20% of a day's 600,000 visits in the first 10 minutes after a sale opens. What is the peak rate, and what peak ratio is that?

### Answers

**1.** Two hours is 7,200 seconds. At 1 megabit a second that is 7,200 megabits, or 900 MB a day. Thirty days is 27 GB per camera, and 100,000 cameras need 2.7 PB before any copies. The design will want cheap storage and a strict 30-day deletion.

**2.** By Little's law, $400 \times 0.25 = 100$ in progress. Any resource held for the whole request, such as a connection or a thread, needs at least 100, and more for bursts.

**3.** 200 million messages a day: about 2,300 a second on average and 6,900 at peak. Storage is $2 \times 10^8 \times 300$ bytes = 60 GB a day, 21.9 TB a year and about 110 TB over 5 years. With copies and overhead, `storage_after(5, 60e9)` gives about 427 TB. The write rate is beyond one database writing rows one at a time, so messages will need to be split across machines, probably by conversation.

**4.** From $W = S / (1 - \rho)$, the bare work is $S = 40 \times 0.3 = 12$ ms. At 90%, $W = 12 / 0.1 = 120$ ms: three times worse for 29% more traffic.

**5.** `chance_of_slow(0.01, 30)` is about 26%. Roughly one page in four waits past 200 ms, although each service is fast 99% of the time.

**6.** 120,000 visits in 600 seconds is 200 a second. The daily average is about 6.9 a second, so `peak_ratio(0.2, 600)` is 28.8. A system sized at four times the average would be overwhelmed seven times over.

## Summary

Estimates exist to make decisions, so start from the decision and stop once the number is clearly on one side of its threshold. Work in steps: people, actions, bytes, machines. Write numbers as powers of ten, carry units, and watch for the factor of eight between bits and bytes. Know the latency ladder in outline: memory, SSD and an ocean crossing are each about a thousand times apart. Size for the peak, and find the peak from the share of traffic in the busiest window. Use Little's law to count what is in progress, and remember that every resource held for a whole request must be provided that many times. Keep machines well short of full, because response time climbs steeply past about 70% busy. Watch the slow end, because a request that touches many parts meets the slow end of each. And count storage honestly, with copies, overhead and growth.
