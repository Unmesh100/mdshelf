# 08. Promising a Delivery Time

A bakery app tells customers when their order will arrive. If the guess is too early, people stand at the window. If it is too late, they order elsewhere. This is a small problem with a lot of machine learning in it.

This chapter designs the whole system as you would in an interview: questions, requirements, rough numbers, data, a ladder of models, evaluation and serving, then five deep dives into the hard parts. All numbers are illustrative.

## Agree on what to promise

**Interviewer:** Predict how long a delivery will take.
**Candidate:** What do we show: one time, or a window?
**Interviewer:** A window, such as 12:30 to 12:45.
**Candidate:** Is it worse to be early or late?
**Interviewer:** Late is worse. People complain when the window is missed.
**Candidate:** When is it shown: before the order, or after?
**Interviewer:** Both, and it can be updated on the way.
**Candidate:** Who delivers: our own couriers, or the shops?
**Interviewer:** Our own, on bikes and scooters, about 500 at the lunch peak.
**Candidate:** How large is it?
**Interviewer:** 120 bakeries in three cities, about 18,000 orders a day, with a sharp peak at lunch.
**Candidate:** What happens when an order is late?
**Interviewer:** The customer gets a credit of 3, and some of them write to support.
**Candidate:** Does anything else use the estimate, such as the system that assigns couriers?
**Interviewer:** Not yet. Dispatch is a separate system you can read from.
**Candidate:** Are orders scheduled for later in scope?
**Interviewer:** No, only orders for now.

So the target is not an average. We want a time that most deliveries beat. A promise of the average would be broken half the time, and lateness is the expensive mistake.

## Requirements

| Functional | Detail |
| --- | --- |
| Estimate on the shop list | A window for each nearby open shop, such as "25–35 min" |
| Promise at checkout | A firm window, recorded as the promise the order is judged against |
| Updates on the way | A fresh window every 30 seconds after ordering, moving only when the news is worth telling |
| Late warning | A message if the window moves later by more than 10 minutes |

| Non-functional | Target |
| --- | --- |
| Latency | Under 40 ms at the 99th percentile for a list of 15 shops |
| Availability | Always show something; fall back to simpler estimates rather than none |
| Freshness | Kitchen queues and courier counts no more than 60 seconds old |
| Consistency | The same address, shop and moment get the same promise, whoever asks |
| Audit | Every promise logged with its inputs and model version |

The framing, in one sentence: *when a customer views a shop or checks out, predict the 50th and 90th percentiles of the minutes from order to handover, so that the app can show a window that 90% of orders meet.*

Offline, the measures are the share of orders on time, meaning delivered by the end of the window, which should be at least 90% overall and at least 85% in every slice that matters; the average width of the window; and the quantile loss of each prediction. Online, they are late credits and complaints per 1,000 orders, the share of shop views that become orders, cancellations after ordering, and reorders within a month. The online measures include one that pulls the other way on purpose: a wider window is easier to keep and loses orders.

## Rough numbers

| Load | Working | Result |
| --- | --- | --- |
| List requests | 160,000 sessions a day × 2 views; 14% in the lunch hour; × 2 for bursts | About 25 a second |
| Shop estimates | 25 requests a second × 15 shops | About 400 a second |
| Live updates | 2,520 lunch-hour orders × 35 minutes in flight ÷ 60 = 1,470 open orders, every 30 s | About 50 a second |
| Courier positions | 500 couriers, one every 5 seconds | 100 a second |
| Training rows | 18,000 a day × 365 | 6.6 million a year, about 6.6 GB at 1 KB each |

None of this is large. A year of training data fits on one machine, and a boosted tree model scores a row in microseconds. The cost is in the features: 15 shops on one screen means 15 sets of live kitchen and courier state and 15 travel times, all within 40 ms. That shapes the serving design.

## Data and labels

Every order leaves a trail of events: placed, accepted by the shop, ready, courier assigned, courier at the shop, picked up, courier near the door, delivered. The label is *delivered minus placed*, in minutes. Each event also gives a stage time, which is useful for diagnosis and for stage models later.

The events are recorded by people tapping buttons while busy, so the label is noisier than it looks.

| Problem | Example | Treatment |
| --- | --- | --- |
| Taps at the wrong moment | A courier taps "delivered" in the lift, or after riding off | Use the time the courier's position stopped within 50 m of the address; compare with the tap |
| Missing taps | A shop forgets to tap "ready" | Keep the order for the total; mark the stage time as missing, not zero |
| Cancelled orders | A customer gives up after 55 minutes | Do not drop it: it was at least 55 minutes, and certainly late |
| Shared trips | One courier carries two orders | Keep one label per order; add "orders on this trip" as a feature |
| Outliers | A wrong address takes three hours | Leave out of training, keep in on-time measures |

The cancelled orders matter more than their number suggests. They are cancelled because they were slow, so dropping them removes the worst deliveries from the data, and the model learns that the world is faster than it is. Counting each one as late in evaluation, and as "at least this long" in training, keeps the record honest.

Courier positions are personal data. Keep raw traces for 30 days, long enough to fix labels and stage times, then keep only the derived times. Handover times are kept per building, and only for buildings with at least 20 deliveries, so that no single customer's habits are stored as a feature. And the promise uses no facts about the customer as a person: two neighbours ordering the same thing at the same moment get the same window.

## Break it into parts

The total is made of stages with different causes:

$$\text{total} = \text{baking} + \text{waiting for a courier} + \text{riding} + \text{finding the door}$$

Predicting the total directly is simpler and is a good first model. Separate models are easier to investigate and to update when one stage ends. A practical route is to begin with the total and split it later.

The stages are not simply laid end to end, though. The courier rides to the shop while the food is being baked, so "waiting for a courier" is only the time between the food being ready and the courier arriving, if the courier is later. Baking plus waiting is the later of the two:

$$\text{total} = \max(\text{food ready},\ \text{courier at shop}) + \text{ride} + \text{handover}$$

![Two lanes for one order. In the kitchen lane, the order is accepted, then baked and packed, and is ready at minute 13. In the courier lane, a courier is assigned at minute 3, rides to the shop and arrives at minute 11, then waits. The lanes join at pickup, the later of the two, followed by the ride to the customer and the handover at the door.](08-order-stages.svg)
<p align="center">Figure 1: One order's stages. The kitchen and the courier work at the same time, so the pickup is the later of two times, not their sum.</p>

The max makes combining stage predictions harder than it looks. Suppose each stage has its own history, and you want the 50th and 90th percentiles of the total.

### Python
```python
from math import ceil
import random


def quantile_of(values, q):
    """The smallest value with at least a share q of the values at or below it."""
    ordered = sorted(values)
    return ordered[max(0, ceil(q * len(ordered)) - 1)]


def total_quantiles(prep, to_shop, ride, door, qs=(0.5, 0.9), draws=20000, seed=1):
    """Quantiles of max(prep, to_shop) + ride + door, drawing each stage independently
    from its own list of past minutes."""
    rng = random.Random(seed)
    totals = [max(rng.choice(prep), rng.choice(to_shop)) + rng.choice(ride) + rng.choice(door)
              for _ in range(draws)]
    return [quantile_of(totals, q) for q in qs]
```

The function builds 20,000 imaginary orders by drawing one past value for each stage, and reads the quantiles off the results. For one shop at lunch, 20 past values per stage gave these numbers, in minutes.

| Stage | 50th percentile | 90th percentile |
| --- | --- | --- |
| Baking and packing | 13 | 20 |
| Courier reaching the shop | 8 | 15 |
| Ride | 13 | 20 |
| Handover | 3 | 7 |
| **Total, from `total_quantiles`** | **32** | **42** |

Three tempting shortcuts are all wrong. Adding the four medians, ignoring the overlap, gives 37, five minutes too slow. Taking the max of the first two medians and adding the rest gives 29, too fast, because the later of two uncertain times is usually later than either median. Adding the 90th percentiles, with the max, gives 47, five minutes too cautious, because all four stages are rarely slow on the same order. Quantiles do not add.

The simulation has its own flaw: it draws the stages independently. In heavy rain, the courier is slow to the shop *and* slow to the customer, so bad stages come together and the real 90th percentile is higher than the simulation says. That is the strongest argument for predicting the total directly with a model that sees the rain, and using stages for diagnosis and for updates during the trip, when some stages are already over.

## Facts worth having

| Group | Examples | How fresh | Where it comes from |
| --- | --- | --- | --- |
| Order | Number of items, anything baked to order | At the request | The basket |
| Shop | Orders waiting now, usual speed at this hour | Seconds | The stream of order events |
| Couriers | How many are free nearby, open orders per free courier in the zone | Seconds | Courier positions and dispatch |
| Trip | Route distance, not a straight line, and the rider's kind of vehicle | 15 minutes | Travel-time grid, courier records |
| Moment | Hour, weekday, rain now and in the next hour | Minutes | Clock and weather feed |
| Address | Past time from arriving to handing over, steadied for places with few deliveries | Daily | Nightly batch |

"Orders waiting now" has to be stored as it was *at that moment*. Working it out later from the final data gives a slightly different number, and that is a leak.

Rebuilt afterwards, the queue includes orders placed seconds earlier that reached the shop's tablet later, and misses orders cancelled since. The live service never saw those numbers. Chapter 3, Features Without Leaks, explains the general rule; here the practical answer is to log every feature with the promise and train on the log. The address feature is a steadied average of the same kind as Chapter 3's shop return rates: a block of flats with a slow lift earns its extra minutes, and a house with two deliveries is pulled towards the street's average.

The two most predictive features are usually the ones that change fastest: the kitchen queue and the ratio of open orders to free couriers. A model without them can learn that lunchtime is slow; only a model with them can tell this lunchtime from last Tuesday's.

## The model

Baseline: the median time for this shop at this hour. Then boosted trees with a quantile loss, trained twice. One gives the middle estimate and one gives a time that 90% of deliveries beat. The window is built from the two.

| Rung | Window | Strength | Weakness |
| --- | --- | --- | --- |
| Fixed | 30–45 minutes for everyone | Needs nothing | Wrong for far addresses and busy kitchens |
| Shop and hour | Median for this shop at this hour, plus 10 | Easy to explain | Blind to today's queue and rain |
| Group quantiles | 50th and 90th percentiles for the shop and hour, falling back to wider groups | Honest about spread; handles new shops | Still blind to today |
| Quantile trees | Two models on all the features above | Uses the live state; narrow when it can be | Needs the feature pipeline |
| Trees and margins | The same, with a per-segment correction | Keeps the promise in every slice | One more table to maintain |

The quantile loss is the one from Chapter 4, From Baseline to Model: with $q = 0.9$, a prediction that is too low costs nine times as much per minute as one that is too high, so the best prediction is the time 90% of deliveries beat. Two separate models can occasionally cross, with the 90% time below the middle; if that happens, sort the pair before use.

After a model has been trained, check its promise on recent orders and correct it if needed.

### Python
```python
from math import ceil

def safety_margin(actual, promised, target=0.9):
    """Minutes to add so that the target share of recent orders would have been on time."""
    misses = sorted(a - p for a, p in zip(actual, promised))
    index = min(len(misses), ceil(target * (len(misses) + 1))) - 1
    return misses[index]
```

If the answer is negative, the promises have been too cautious and can be tightened.

The `+ 1` is deliberate. For 10 recent orders whose misses, actual minus promised, were −6, −4, −3, −1, 0, 2, 3, 5, 7 and 9, the index is $\lceil 0.9 \times 11 \rceil - 1 = 9$, the largest miss, so the margin is 9 minutes. With only ten orders, the only way to be confident of 90% on the *next* order is to cover the worst of them. With 100 orders, the margin is the 91st smallest miss; with 1,000, the 901st. This is a known recipe, *split conformal* calibration: if future orders are like recent ones, adding the margin makes the chance of the next order being on time at least the target, whatever the model got wrong. With fewer than nine orders even the largest miss cannot promise 90%, and the function returns it anyway, one reason small segments borrow a wider group's margin. And the guarantee is only as good as "like recent ones", which is why the margin is recomputed often, per segment.

## Judge it on what people feel

- Share of orders that arrive by the end of the window. This is the main one.
- Width of the window. Anyone can be right with a window of three hours.
- Both of these for each shop, hour and type of weather.

Two more are worth tracking: how late the late orders were, because 2 minutes and 20 minutes are different failures, and how many arrived well before the start, because a customer who is not yet home is a failure of a different kind.

### Python
```python
def promise_report(actual, starts, ends, early_slack=5):
    """How a set of windows did. All values are minutes after ordering."""
    n = len(actual)
    late = [a - e for a, e in zip(actual, ends) if a > e]
    return {
        "on_time": 1 - len(late) / n,
        "late_by": sum(late) / len(late) if late else 0.0,
        "early": sum(a < s - early_slack for a, s in zip(actual, starts)) / n,
        "width": sum(e - s for s, e in zip(starts, ends)) / n,
    }


def pinball(actual, predicted, q):
    """Average quantile loss of predictions for quantile q; lower is better."""
    return sum(max(q * (a - p), (q - 1) * (a - p)) for a, p in zip(actual, predicted)) / len(actual)
```

Here are eight orders, worked by hand.

| Order | Window | Arrived | Outcome |
| --- | --- | --- | --- |
| 1 | 25–35 | 31 | On time |
| 2 | 25–35 | 37 | 2 minutes late |
| 3 | 30–40 | 33 | On time |
| 4 | 30–40 | 22 | On time, but 8 minutes before the start |
| 5 | 20–30 | 28 | On time |
| 6 | 35–50 | 44 | On time |
| 7 | 35–50 | 56 | 6 minutes late |
| 8 | 25–40 | 27 | On time |

Six of eight were on time, 75%. The two late ones were late by 4 minutes on average. One in eight, 12.5%, came more than 5 minutes early. The average width is $(5 \times 10 + 3 \times 15) / 8 = 11.875$ minutes. Treating each window's end as a 90% prediction, the quantile loss is 1.525: most of it from order 7, where 6 minutes late costs $0.9 \times 6 = 5.4$, while order 4, 18 minutes early against its end, costs only $0.1 \times 18 = 1.8$.

On a held-out month, the rungs of the ladder compared like this, with the worst slice being lunchtime in the rain.

| Model | On time | Average width | Late by | On time, rainy lunch |
| --- | --- | --- | --- | --- |
| Fixed 30–45 | 79% | 15.0 | 11.2 | 48% |
| Shop and hour, + 10 | 85% | 10.0 | 7.9 | 61% |
| Group quantiles | 89% | 13.5 | 6.8 | 70% |
| Quantile trees | 90% | 11.8 | 5.6 | 78% |
| Trees and margins | 91% | 12.4 | 5.1 | 87% |

Read across the rows. Group quantiles reach nearly 90% by widening the window. The trees match that with narrower windows, because the queue and courier features let them be confident when the shop is quiet and cautious when it is busy. Only the margins fix the rainy lunch, for 0.6 minutes of extra width. Test as in Chapter 2, Data and Labels: train on earlier months, test on later ones, and check that the ranking holds in several test months.

## Serving

![The app sends requests to a promise service. The service reads live shop and courier state, which an event stream keeps up to date from order events and courier positions, and travel times from a grid refreshed every 15 minutes by a routing engine. It runs two quantile models, applies a table of margins and window rules, and returns a window. Every promise goes to a log, which feeds nightly training; trained models and margins go back to the service. A fallback table of group quantiles sits beside the models.](08-serving.svg)
<p align="center">Figure 2: The promise service. Live state and travel times are kept ready in memory, so a request only reads, scores and logs.</p>

The design follows from the rough numbers: everything a request needs is prepared before it arrives. An event stream updates each shop's queue and each zone's courier counts as orders and positions come in. Route times from each shop to every grid cell of about 300 m within 5 km, about 900 cells per shop and 108,000 pairs in all, are refreshed every 15 minutes, which is about 120 routing calls a second in the background instead of 15 in the path of every request. Checkout, which happens once per order, can afford one exact route call to the real address. The bill is small: the models and live state for three cities fit in the memory of two or three modest machines, and the largest cost is the routing engine, which is why its calls are made in the background.

| Step for one list of 15 shops | Typical | Limit |
| --- | --- | --- |
| Read live state for 15 shops and the zone | 2 ms | 10 ms |
| Read 15 travel times from the grid | 1 ms | 5 ms |
| Build rows and score both models | 2 ms | 6 ms |
| Margins, rounding, window rules | under 1 ms | 1 ms |
| Network and encoding | 5 ms | 15 ms |
| Total | about 10 ms | under 40 ms |

Each piece has a fallback, decided in advance. If a shop's tablet is offline and its queue is unknown, use its usual queue for the hour and add the margin for "queue unknown", measured from past outages. If the models fail, serve group quantiles from a table built last night. If everything fails, show a fixed window per city and hour. The promise log records which path produced each window, so the on-time rate of each fallback is known too.

## Deep dive: how sure should the promise be?

Two numbers become a window people trust in a few small steps.

### Python
```python
from math import floor


def to_window(middle, late, step=5, min_width=10):
    """Turn a middle estimate and a 90% time, in minutes, into a displayed window.

    The start is rounded down and the end up to the step; the start moves earlier
    if needed so that the window is at least min_width wide.
    """
    start = floor(middle / step) * step
    end = ceil(late / step) * step
    return max(0, min(start, end - min_width)), end
```

Estimates of 32 and 42 minutes become 30–45. Estimates of 31 and 33 become 30–35, then 25–35, because a five-minute window looks like a precise promise that the model cannot keep. Rounding the end up adds up to five minutes, so compute the margin against the end as displayed; if rounding already gives more than 90%, the margin comes out negative and pulls the raw end down first.

The window's start is the median, so about half of the orders arrive before it. For bread and pastries that is rarely a problem, and the `early` measure watches it. If early arrivals did cause trouble, say for a customer who is not home yet, the start would come from a lower quantile such as the 25th, at the cost of a wider window.

Why 90%? It is a business choice, and costs can make it. Suppose each late order costs 5, a credit of 3 plus about 2 of support time and goodwill, and each minute added to the promise costs 0.10 per order, from people who order elsewhere when the wait looks long.

### Python
```python
from bisect import bisect_right


def cheapest_end(samples, late_cost, minute_cost):
    """The promised end, among past delivery times, with the lowest expected cost per order."""
    ordered = sorted(samples)

    def cost(end):
        late_share = (len(ordered) - bisect_right(ordered, end)) / len(ordered)
        return late_cost * late_share + minute_cost * end

    return min(sorted(set(ordered)), key=cost)
```

For 20 past lunchtime orders at one shop, taking 24, 26, 27, 28, 29, 30, 30, 31, 32, 32, 33, 34, 35, 36, 37, 38, 40, 42, 45 and 51 minutes:

| Promised end | Share late | Late cost | Minute cost | Total per order |
| --- | --- | --- | --- | --- |
| 36 | 30% | 1.50 | 3.60 | 5.10 |
| 38 | 20% | 1.00 | 3.80 | 4.80 |
| 40 | 15% | 0.75 | 4.00 | 4.75 |
| 42 | 10% | 0.50 | 4.20 | 4.70 |
| 45 | 5% | 0.25 | 4.50 | 4.75 |

The cheapest end is 42 minutes, which 90% of these orders beat. If a competitor arrives and every minute on the promise costs 0.20, the cheapest end falls to 38, and the right target becomes 80%. If customers are loyal and a minute costs 0.05, it rises to 45, 95%. The model's job is to estimate the distribution well; the target quantile is a dial for the business, and it should be revisited when costs change.

## Deep dive: keeping the promise honest

A model can be right on average and wrong where it matters. In the comparison above, quantile trees were on time 90% overall but 78% at a rainy lunch. Trees learn rain from the data, but heavy rain is rare, and the 90% loss is fitted across all rows, so the rare slice gets too little attention.

The fix is a margin per segment, computed with `safety_margin` on each segment's recent orders, falling back to the overall margin where a segment is too small to trust.

### Python
```python
def segment_margins(rows, target=0.9, min_orders=200):
    """rows: (segment, actual, promised) for recent orders. Needs at least one row.

    Returns (overall margin, {segment: margin}); small segments use the overall margin.
    """
    overall = safety_margin([a for _, a, _ in rows], [p for _, _, p in rows], target)
    grouped = {}
    for segment, actual, promised in rows:
        pair = grouped.setdefault(segment, ([], []))
        pair[0].append(actual)
        pair[1].append(promised)
    return overall, {
        segment: safety_margin(actuals, promises, target) if len(actuals) >= min_orders else overall
        for segment, (actuals, promises) in grouped.items()
    }
```

Segments are combinations of city, hour band and weather: about 3 × 5 × 3 = 45 of them. Over the last four weeks of one city, the overall margin was 1 minute. Rainy lunch, with 600 orders, needed 6. Dry evenings, with 2,500, came out at −2, so their windows were tightened by two minutes. A new suburb with 80 orders used the overall 1 minute until it had 200.

The margins are recomputed every hour on a rolling four weeks, so they also absorb slow drift: if a new packing step adds two minutes everywhere, the margins grow by two minutes within days, long before the next retraining. That makes them a quiet safety net, and also a place where problems hide. Chart them. A margin that keeps growing is the model asking to be retrained, and Chapter 7, Watching for Drift, describes how to notice.

## Deep dive: updating the window on the way

After ordering, the app re-estimates every 30 seconds with what it now knows: whether the food is ready, where the courier is, how fast they are moving. The raw estimate wobbles. Showing every wobble makes the app look unsure, and showing none makes it dishonest.

Three rules make the window steady. Bad news is shown at once, as soon as the end moves 3 or more minutes later, because hiding it only makes it worse at the door. Good news waits: the end must be 5 or more minutes earlier on two updates in a row before the window moves, because an early estimate that snaps back costs trust. And the window never ends in the past: if the clock reaches the end, the window moves to the latest estimate whatever it says.

### Python
```python
class WindowUpdater:
    """Keeps the displayed window steady while the live estimate moves.

    Times are minutes after ordering. pad adds extra minutes whenever bad news is shown,
    so that one slip is not followed by another.
    """

    def __init__(self, start, end, later_after=3, earlier_after=5, confirm=2, pad=0):
        self.start, self.end = start, end
        self.later_after, self.earlier_after = later_after, earlier_after
        self.confirm, self.pad, self.good_news = confirm, pad, 0

    def update(self, now, start, end):
        """Take a fresh estimate and return the window to show."""
        if end >= self.end + self.later_after or now >= self.end:
            self.start, self.end, self.good_news = start + self.pad, end + self.pad, 0
        elif end <= self.end - self.earlier_after:
            self.good_news += 1
            if self.good_news >= self.confirm:
                self.start, self.end, self.good_news = start, end, 0
        else:
            self.good_news = 0
        return max(self.start, now), self.end
```

Any estimate between the two thresholds resets the count of good news, so "earlier, earlier" moves the window and "earlier, same, earlier" does not. The start shown is never before now, so a window of 30–40 at minute 33 reads "by 40".

Here is one order, promised 30–40. The food is ready early and the courier picks it up at minute 12. At minute 21 the courier is stopped by a closed road and does not move for ten minutes.

| Minute | Estimate | Shown | Shown with `pad=2` | Why |
| --- | --- | --- | --- | --- |
| 5 | 31–40 | 30–40 | 30–40 | No change |
| 10 | 29–36 | 30–40 | 30–40 | Only 4 earlier |
| 14 | 27–34 | 30–40 | 30–40 | 6 earlier, first time |
| 16 | 27–34 | 27–34 | 27–34 | 6 earlier, confirmed |
| 22 | 28–35 | 27–34 | 27–34 | 1 later |
| 24 | 30–37 | 30–37 | 32–39 | 3 later: tell at once |
| 26 | 32–39 | 30–37 | 32–39 | |
| 28 | 34–41 | 34–41 | 32–39 | 4 later; only 2 past the padded end |
| 30 | 36–43 | 34–41 | 38–45 | |
| 32 | 37–44 | 37–44 | 38–45 | Moving again |
| 40 | 38–42 | 40–44 | 40–45 | Start never before now |

Without padding, the customer hears about the delay three times, at minutes 24, 28 and 32. With two minutes of padding, twice. The order arrives at minute 41, inside both windows. The pad trades a slightly wider window for fewer slips; setting it from history, as the typical size of the next slip after a first one, is better than guessing.

![A chart of one order's trip over 42 minutes. Dots show the raw estimate of the window's end, wobbling down, then climbing while the courier is stopped between minutes 21 and 31, which is shaded. A stepped band shows the window displayed with a pad of 2, which drops once at minute 16 and rises in two steps. A mark at minute 41 shows the delivery, inside the band.](08-live-window.svg)
<p align="center">Figure 3: The displayed window moves in a few deliberate steps while the raw estimate wobbles. The shaded stretch is the ten-minute stop.</p>

Here the stage view pays off. Once the food is picked up, baking and courier arrival are facts, and only the ride and handover remain uncertain, so a model of the remaining minutes, fed with the courier's position and speed, beats re-running the order-time model.

## Deep dive: new shops and quiet streets

A bakery that joined last week has 41 orders. The quantile trees will still give it a prediction, built from features such as its queue and its distance, but anything learned about that shop in particular is thin. For a group-level fallback, and for the baseline, the estimate should come from the most specific group that has enough history.

### Python
```python
class BackoffQuantiles:
    """Delivery-time quantiles from the most specific group with enough history."""

    def __init__(self, min_orders=50):
        self.min_orders = min_orders
        self.minutes = {}

    def add(self, groups, minutes):
        """Record one finished delivery under each of its groups."""
        for group in groups:
            self.minutes.setdefault(group, []).append(minutes)

    def estimate(self, groups, q):
        """(quantile, group used) from the first group with enough orders, or (None, None).

        groups run from most to least specific.
        """
        for group in groups:
            history = self.minutes.get(group, [])
            if len(history) >= self.min_orders:
                return quantile_of(history, q), group
        return None, None
```

For the new shop at noon, the groups run from shop-and-hour, with 12 orders, to the shop, with 41, to the city at noon, with 3,150, to the whole city. The first with 50 orders is the city at noon, so the window comes from every shop in the city at lunchtime. Three weeks later the shop has 160 orders and uses its own history, across all hours, until noon alone reaches 50.

The city's history describes established shops, and new ones are often slower while their staff learn the routine. Give new shops their own segment in the margins table, and their own line on the monitoring board, so that the first weeks do not drag the city's on-time rate down unseen. The same backoff serves new addresses: the building's own handover history, then the street's, then the neighbourhood's.

## Deep dive: what the promise changes

A shorter promise brings in more orders, which makes the kitchen busier, which makes deliveries slower. The prediction affects what it predicts. Test new models by area or by time of day instead of by customer, because customers in one area share the same couriers.

Here is why a test that splits customers fails. A new model promises four minutes less on average, and its customers order 3% more. Those extra orders join the same kitchen queues and wait for the same couriers as everyone else, so deliveries slow down by a minute for *both* groups. The comparison between groups sees the extra orders but hides most of the slowdown, because the control group suffers it too. At full launch, there is no control group to share it with.

A *switchback* test assigns whole zones, one time slot at a time. For each zone and each hour, a hash of the zone, the hour and a test name picks one model, in the same spirit as the rollout hash in Chapter 6, Serving Predictions. Everyone in that zone in that hour gets the same model, and so do the couriers and kitchens that serve them. The units of the test are zone-hours: 3 cities with 8 zones each and 12 busy hours a day give 288 a day, about 4,000 in two weeks. Orders placed in the last minutes of one hour are delivered in the next, so leave the first 20 minutes of each slot out of the analysis, which keeps one model's orders from spilling into the other's measurements.

The loop has a second turn if dispatch starts to use the estimate. A dispatch system that sends the nearest courier to the order with the earliest promise makes promises self-fulfilling for some orders and self-defeating for others. If that day comes, log which estimate dispatch used, and keep a small random share of orders dispatched without it, so that the next model can still learn how long deliveries take when nobody is acting on its forecast.

## Watching it run

This model is luckier than most: its labels arrive within an hour. On-time rate per city and hour band can be measured almost live, so the main dashboard is outcomes, not proxies. Three things go on it.

| Watch | Why | Alarm |
| --- | --- | --- |
| On time by city and hour band | The promise itself | Below 85% for two hours running |
| Margins per segment | The model drifting under the safety net | Any margin up by 3 minutes in a week |
| Freshness of queue and courier state | Stale live state looks plausible | Older than 2 minutes |

When on-time drops sharply, the cause is usually outside the model, and the table of failures is worth writing before launch.

| Failure | What happens | Response |
| --- | --- | --- |
| Shop tablet offline | Queue unknown, ready taps missing | Usual queue plus the measured margin; alert the shop |
| Courier positions delayed | Updates freeze, couriers look free | Fall back to time-based estimates; widen |
| Storm or a big match | Every stage slows at once | Margins react within the hour; operations can pause new orders in a zone |
| A new product baked to order | Long, unfamiliar preparation | Item-level preparation time as a feature; until learned, a manual extra |
| Travel-time grid not refreshed | Times from before a road closure | Check its age with every request; use the last good copy plus a margin |

## From one city to many

| Stage | Size | What changes |
| --- | --- | --- |
| Day one | 1 city, 10 shops, a few hundred orders a day | A fixed window per shop and hour, set by hand from a spreadsheet; log every event |
| Growing | 3 cities, 120 shops | Group quantiles, then quantile trees with live features; margins per segment |
| Large | 20 cities, 2,000 shops | Stage models for live updates; city-level margins and monitoring; the travel grid split by city across machines |

What does not change is the contract with the customer: a window, judged by whether the order arrived by its end. Keeping that stable lets every model, from the spreadsheet to the trees, be compared on the same terms.

## Follow-up questions

**"Why not predict the average and add ten minutes?"** Because the spread is not the same everywhere. A quiet shop around the corner might need 4 extra minutes, and a busy one across town at rush hour 20. A fixed margin breaks the promise in exactly the places customers care about, and wastes width in the others. Predicting the 90th percentile directly lets the margin follow the uncertainty.

**"How do you handle cancelled orders in training?"** As deliveries that took at least until the moment of cancellation. Dropping them removes the slowest orders, and the model learns that deliveries are faster than they are. For a tree model, a simple approach is to keep them with their cancellation time as a lower bound and count them as late in every evaluation.

**"The 90% model is on target overall but late at rainy lunches. What do you do?"** First check whether the features see what makes those orders slow: rain intensity, courier ratio, queue. Then add a per-segment margin, as above. Longer term, give the rare slice more weight in training.

**"Couriers tap 'delivered' early to look fast. How do you find out?"** Compare the tap with the moment the courier's position stopped near the address. A courier whose taps come consistently before arrival can be spotted by their average gap, and the label should come from position, not the tap.

## Try it

1. A new shop has no history. What do you show?
2. The courier stops for ten minutes. How should the app update the window without jumping around?
3. Using the eight orders above, what would the on-time rate be if every window's end were 3 minutes later?
4. A segment's last 20 misses include its two largest at 11 and 14 minutes. What margin does `safety_margin` give for a target of 0.9?

## Worked answers

**1.** Use the backoff: the most specific group with enough orders, which for a new shop is the city at that hour, plus the new-shop margin. Show it like any other window. As orders arrive, the shop moves to its own history and, through its queue and speed features, the trees learn its pace. If the city has no history either, a new city on its first day, use a fixed window from the most similar city, widened, and measure it from the first order.

**2.** Re-estimate the remaining time from the courier's position and speed every 30 seconds, but show changes by rule: move the window later at once when the end slips by 3 minutes or more, adding a small pad so that the next slip does not need another message; move it earlier only when two updates in a row agree; never show an end in the past. For a stop as long as ten minutes, tell the customer why, "your courier is delayed", once, rather than letting the time creep.

**3.** Order 2, at 37 against a new end of 38, becomes on time. Order 7, at 56 against 53, is still late by 3. So seven of eight, 87.5%, and the average width grows to 14.875 minutes.

**4.** With 20 misses, the index is $\lceil 0.9 \times 21 \rceil - 1 = 19 - 1 = 18$, the 19th smallest, which is the second largest: 11 minutes. With 20 orders, the margin covers all but the single worst.

## Summary

A delivery promise is a quantile, not an average, because being late costs more than being early. Agree on what is shown and what lateness costs, then predict the 50th and 90th percentiles of order-to-door time. Clean the labels, and keep cancelled orders as the slowest cases. The stages overlap, so the total is the later of food and courier plus the ride and handover, and stage quantiles do not add. Climb from a fixed window to group quantiles to quantile trees on live features logged with each promise, and judge each on time, width and slices. Serve from state prepared in advance, with a fallback for every piece. Choose the target from costs, correct each segment with a conformal margin, move the live window by rules that tell bad news at once and good news when it is sure, back off to wider groups for new shops, and test by zone and hour, because a promise changes the demand it predicts.
