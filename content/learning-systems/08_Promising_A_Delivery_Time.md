# 08. Promising a Delivery Time

A bakery app tells customers when their order will arrive. If the guess is too early, people stand at the window. If it is too late, they order elsewhere. This is a small problem with a lot of machine learning in it.

This chapter designs the whole system: the question, the numbers, the data, a ladder of models, the promise that customers see, serving, measuring, and what happens when customers act on what they are told. The business is invented and its size is illustrative. The results in the tables were computed, most of them by the code printed here, on a made-up part of town in which the true answer is always known.

## How to read this chapter

Chapters 1 to 6 explain the tools: framing, labels, features, models, measures and serving. This is the first of three chapters that use all of them on one system, and it names the earlier chapter instead of explaining a tool again.

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| The question | Agree on what to promise, up to Rough numbers | Turn "how long will it take?" into something you can build and judge |
| The data | One zone, made up, up to Facts worth having | Get honest labels from hurried people, and learn from orders that never finished |
| The prediction | Judge it on what people feel, up to Keeping the promise honest | Predict a whole range of times, and correct it where it falls short |
| The promise | What a promise is worth, up to The shortest promise in the list | Choose how sure to be, price a minute, and draw the window |
| The running system | Serving, up to Watching it run | Update a promise without jumping about, and test a change that affects everybody |
| Using it | Three cases, four incidents, people, the card and the interviews | Recognise the problem in a laboratory, a boatyard or a carer's round |

For a first reading, take the first three groups in order, but skim the code in *Trees that remember their orders*. That is about 45 minutes. On a second reading add *The shortest promise in the list*, *What the promise changes* and the cases, with an editor open: the listings run in order as one program and need only the standard library. The night before an interview, read *Agree on what to promise*, *Rough numbers*, the mock interview, the questions after it and the summary.

Four ideas are special to this problem, and everything else hangs on them. The answer is a range and not a number. Its two mistakes, too short and too long, cost different amounts. The slowest orders are often missing from the data. And the promise changes how long things take.

## Agree on what to promise

**Interviewer:** Predict how long a delivery will take.

**Candidate:** What do we show: one time, or a window?

**Interviewer:** A window, such as 12:30 to 12:45.

**Candidate:** Is it worse to be early or late?

**Interviewer:** Late is worse. People complain when the window is missed.

**Candidate:** When is it shown: before the order, or after?

**Interviewer:** Both, and it can be updated on the way.

**Candidate:** Who delivers: our own couriers, or the shops?

**Interviewer:** Our own, on bikes and scooters, about 500 of them.

**Candidate:** How large is it?

**Interviewer:** 120 bakeries in three cities, about 18,000 orders a day, with a sharp peak at lunch.

**Candidate:** What happens when an order is late?

**Interviewer:** The customer gets a credit of £3, and some of them write to support.

**Candidate:** And when a customer gives up and cancels, is that in the data?

**Interviewer:** It's in the orders table, with a time. The delivery reports leave those rows out.

**Candidate:** I'd like to come back to that. Does anything else use the estimate, such as the system that assigns couriers?

**Interviewer:** Not yet. Dispatch is a separate system you can read from.

**Candidate:** Are orders scheduled for later in scope?

**Interviewer:** No, only orders for now.

So the target is not an average. We want a time that most deliveries beat. A promise of the average would be broken about half the time, and lateness is the expensive mistake.

Two answers in that conversation deserve a second look. "The delivery reports leave those rows out" sounds like housekeeping, and it hides the slowest orders of the day. "About 500 of them" will turn out not to fit the other numbers. A design interview is full of facts said in passing, and so is a real project. Write each one down with the thing it would break if it were wrong.

It also helps to say what a promise *is*, because the word covers three things that a team will otherwise mix up.

| | What it says | Who judges it, and how |
| --- | --- | --- |
| The forecast | How likely each arrival time is | The team, over thousands of orders |
| The promise | "Between 12:30 and 12:45" | The customer, with one order and a clock |
| The target | How often the promise should be kept | The business, with prices |

The forecast is a matter of fact and can be right or wrong. The target is a decision and can only be wise or foolish. The promise is what you get when you apply one to the other. When somebody says "the model is too pessimistic", ask which of the three they mean. A forecast that is wrong needs a data scientist, and a target that is too cautious needs a meeting.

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

The framing, in one sentence: *when a customer views a shop or checks out, predict how likely each number of minutes from order to handover is, so that the app can show a window whose end 90% of orders meet.*

Offline, the measures are the share of orders on time, meaning delivered by the end of the window, which should be at least 90% overall and at least 85% in every slice that matters; the average end and width of the window; and the quantile loss of Chapter 4. Online, they are late credits and complaints per 1,000 orders, the share of shop views that become orders, cancellations after ordering, and reorders within a month. The online measures include one that pulls the other way on purpose: a wider window is easier to keep and loses orders.

The requirement that causes the most argument later is the plain word *consistency*. The list, the checkout and the confirmation are three requests over two minutes, and in that time a courier may be taken. If the list said 35 and the checkout says 45, the customer feels tricked, although both were honest when they were made. The rule adopted here: the checkout may differ from the list, and shows the change in words when it does; from the moment the order is placed, the promise on the record never changes, whatever happens to the window on the screen. The order is judged against that record. Without this rule the app could always be on time by moving the window.

## Rough numbers

| Load | Working | Result |
| --- | --- | --- |
| List requests | 160,000 sessions a day × 2 views; 14% in the lunch hour; × 2 for bursts | About 25 a second |
| Shop estimates | 25 requests a second × 15 shops | About 400 a second |
| Live updates | 2,520 lunch-hour orders × 35 minutes in flight ÷ 60 = 1,470 open orders, every 30 s | About 50 a second |
| Courier positions | 1,400 couriers, one every 5 seconds | 280 a second |
| Training rows | 18,000 a day × 365 | 6.6 million a year, about 6.6 GB at 1 KB each |

The fourth row says 1,400 couriers, and the interviewer said 500. Here is the check that found it. One order occupies a courier for the ride to the shop, any wait there, the ride to the customer and the handover: in this chapter's made-up zone $7.5 + 7.2 + 12.6 + 3.8$ minutes, plus one to get going again, or about 32. In the lunch hour, 2,520 orders arrive. So the number of couriers busy at any moment is

$$2{,}520 \times 32 / 60 \approx 1{,}344.$$

This is *Little's law*: things in a system equal the rate at which they arrive times how long each one stays. Five hundred couriers could carry about 940 orders in that hour, and the rest would pile up in the shops. When the candidate said so, the interviewer looked again. Five hundred was the number on a Tuesday morning; at lunch there are about 1,400.

Two minutes of arithmetic did three jobs there. It corrected a fact. It showed that couriers are nearly all busy at lunch, so their number will matter more to the promise than any refinement of the model. And it found seven minutes in every trip in which a courier stands in a shop waiting for bread, which is worth remembering for the day when dispatch wants to use the estimate.

None of the computing is large. A year of training data fits on one machine, and a tree model scores a row in microseconds. The cost is in the features: 15 shops on one screen means 15 sets of live kitchen and courier state and 15 travel times, all within 40 ms. That shapes the serving design.

## One zone, made up

A dispatcher divides the three cities into 24 zones, eight to a city. One zone has five bakeries, about 750 orders a day and, at lunch, 58 couriers. The rest of the chapter runs its experiments on one such zone, made up by the listing below, because a real log can never tell you what you most want to know: how long the cancelled orders would have taken, and what would have happened yesterday under a different promise.

### Python
```python
from math import ceil
import random


def quantile_of(values, q):
    """The smallest value with at least a share q of the values at or below it."""
    ordered = sorted(values)
    return ordered[max(0, ceil(q * len(ordered)) - 1)]
```

### Python
```python
from heapq import heappop, heappush

LOOKS = [3, 5, 7, 11, 14, 12, 8, 7, 9, 11, 8, 5]            # % of a day's looks in each hour from 8:00
STAFF = [20, 26, 36, 50, 58, 55, 42, 36, 46, 50, 41, 30]    # couriers on shift in each of those hours
SHOPS = [(6, 1.0), (7, 1.1), (4, 0.85), (8, 1.25), (5, 0.95)]    # ovens, pace of the work


def make_weather(rng):
    """Rain or not for each of the twelve hours; a spell tends to last."""
    rain, hours = rng.random() < 0.3, []
    for _ in LOOKS:
        if rng.random() < 0.2:
            rain = rng.random() < 0.3
        hours.append(rain)
    return hours


def run_zone(days, rule, seed=0, looks=1220):
    """A made-up zone, one row for each look at a checkout. rule(facts) gives the window shown.

    minutes is None for an order that was cancelled; quit is then the minute it happened.
    truth, which no real log would hold, is how long the order would have taken.
    """
    town = random.Random(3)
    doors = [town.uniform(1.5, 3) if town.random() < 0.7 else town.uniform(4, 8) for _ in range(60)]
    rows = []
    for day in range(days):
        rng = random.Random(f"{seed}/{day}")                  # the same weather for every rule
        weather, couriers, shift = make_weather(rng), [], 0
        ovens = [[0.0] * (n - (rng.random() < 0.1)) for n, _ in SHOPS]    # some days one is broken
        baking = [[] for _ in SHOPS]
        for now in sorted(60 * (8 + rng.choices(range(12), LOOKS)[0] + rng.random())
                          for _ in range(looks)):
            hour, shop = int(now // 60), rng.choices(range(5), [5, 6, 4, 6, 4])[0]
            for _ in range(STAFF[hour - 8] - shift):
                heappush(couriers, now)
            for _ in range(shift - STAFF[hour - 8]):
                heappop(couriers)                             # the next one free goes home
            shift, rain = STAFF[hour - 8], weather[hour - 8]
            baking[shop] = [t for t in baking[shop] if t > now]
            row = {"zone": seed, "day": day, "now": now, "hour": hour, "shop": shop, "rain": rain,
                   "items": 1 + min(7, int(rng.expovariate(0.5))), "fresh": rng.random() < 0.15,
                   "queue": len(baking[shop]), "free": sum(t <= now for t in couriers),
                   "km": rng.uniform(0.4, 4), "building": rng.randrange(60)}
            row["window"] = rule(row)
            hungry = 0.55 + 0.1 * (hour in (12, 13)) + 0.1 * rain
            row["ordered"] = rng.random() < hungry - 0.008 * (row["window"][1] - 45)
            rows.append(row)
            if not row["ordered"]:
                continue
            work = (8 + 1.4 * row["items"] + 9 * row["fresh"]) * SHOPS[shop][1]
            ready = max(now + 1, heappop(ovens[shop])) + work * rng.lognormvariate(0, 0.25)
            heappush(ovens[shop], ready)
            baking[shop].append(ready)
            slow = 1.25 if rain else 1.0
            approach = (3 + 20 / (3 + row["free"])) * slow * rng.lognormvariate(0, 0.3)
            at_shop = max(now + 1, heappop(couriers)) + approach
            ride = (2.5 + 4 * row["km"]) * slow * rng.lognormvariate(0, 0.18)
            door = doors[row["building"]] * rng.lognormvariate(0, 0.35)
            done = max(ready, at_shop) + ride + door
            heappush(couriers, done + 1)
            total, quit = done - now, None
            if rng.random() < 0.01:
                quit = rng.uniform(1, 8)                      # changed their mind
            for minute in range(30, int(total)):              # or tired of waiting
                if quit is None and rng.random() < (0.04 if minute > row["window"][1] else 0.004):
                    quit = minute + rng.random()
            row.update(ready=ready - now, at_shop=at_shop - now, ride=ride, door=door,
                       truth=total, quit=quit, minutes=total if quit is None else None)
    return rows


def fixed_window(facts):
    return 30, 45


def orders_of(rows):
    return [row for row in rows if row["ordered"]]
```

Follow one customer through it. She looks at a checkout at some minute of the day. `rule` is handed what the service could know at that moment: the shop, the basket, whether anything has to be baked fresh, how many orders are waiting in that kitchen, how many couriers are free, the rain, the distance and the building. It returns a window. She orders or she does not, and the later the window ends, the less likely she is to order: each minute costs 0.8 points of probability. She is more willing at lunch and in the rain, when nobody wants to go out.

If she orders, two things start at once. The food takes the next free oven, so it may wait. A courier is asked for a minute later, and if none is free the order waits for the first who will be. The pickup is the later of the two. Rain slows the riding by a quarter. A few buildings have slow lifts, which the row names only as a number. The finished trip then keeps an oven and a courier busy, so *this* order delays the next one. Nothing in the listing says "lunch is slow". Lunch is slow because people order.

The history that the team inherits was made under the old promise, a fixed 30 to 45 minutes for everyone.

| 28 days under the fixed window | Orders | Half arrive within | Nine in ten arrive within | Later than 45 minutes |
| --- | --- | --- | --- | --- |
| All | 20,800 | 33 min | 50 min | 17% |
| Dry, not lunch (12:00 to 14:00) | 9,329 | 30 min | 42 min | 6% |
| Dry lunch | 4,066 | 34 min | 48 min | 14% |
| Wet lunch | 1,972 | 47 min | 64 min | 58% |

That is 743 orders a day. The same promise is generous on a dry afternoon and broken more often than kept at a wet lunch.

## What people tap, and when

Every order leaves a trail of events: placed, accepted by the shop, ready, courier assigned, courier at the shop, picked up, courier near the door, delivered. The label is *delivered minus placed*, in minutes. Each event also gives a stage time, which is useful for diagnosis and for updates later.

The events are recorded by people tapping buttons while busy, so the label is noisier than it looks.

| Problem | Example | Treatment |
| --- | --- | --- |
| Taps at the wrong moment | A courier taps "delivered" in the lift, or after riding off | Use the time the courier's position left the 50 m around the address; compare with the tap |
| Missing taps | A shop forgets to tap "ready" | Keep the order for the total; mark the stage time as missing, not zero |
| Cancelled orders | A customer gives up after 55 minutes | Do not drop it: it was at least 55 minutes, and certainly late |
| Shared trips | One courier carries two orders | Keep one label per order; add "orders on this trip" as a feature |
| Outliers | A wrong address takes three hours | Leave out of training, keep in on-time measures |

Random mistakes in taps blur the label and do little else. The dangerous ones are not random. Couriers can see the promised end on their screens, and nobody wants a late mark for the sake of two minutes on the stairs. The next listing makes up taps for finished orders, with that temptation built in, and next to each tap it puts the minutes in which the courier's position was within 50 metres of the address.

### Python
```python
def make_taps(orders, seed=0):
    """Made-up 'delivered' taps for finished orders, as (tap or None, near from, near until).

    The last two are the minutes at which the courier came within 50 m of the address and left."""
    rng, rows = random.Random(seed), []
    for order in orders:
        real, end, luck = order["minutes"], order["window"][1], rng.random()
        if end < real <= end + 4 and rng.random() < 0.6:
            tap = end - rng.random()                          # just in time, on paper
        elif luck < 0.04:
            tap = None
        elif luck < 0.24:
            tap = real - rng.uniform(1, 4)                    # in the lift, or at the last bend
        elif luck < 0.34:
            tap = real + rng.uniform(1, 6)                    # after riding off
        else:
            tap = real + rng.uniform(-0.5, 0.5)
        rows.append((tap, real - order["door"], real + rng.uniform(0.1, 0.6)))
    return rows


def handover_minute(tap, near_from, near_until, longest=15):
    """The label: when the courier left the address. A very long stay is ambiguous, so then the
    tap decides if it fell inside the stay; otherwise the label is missing."""
    if near_until - near_from <= longest:
        return near_until
    return tap if tap is not None and near_from <= tap <= near_until else None
```

Give it the 20,616 finished orders of a month and put the taps in bins of one minute, counted from the promised end.

![A histogram of the minute at which delivered was tapped, relative to the promised end. The bars fall steadily from 1,200 at twelve minutes before the end to about 520 at two minutes before, jump to 1,110 in the last minute before the end, and drop to 237 in the minute after it. A line for the minute at which the courier left falls smoothly through the same place without a jump.](08-taps.svg)
<p align="center">Figure 1: Taps and positions for the same orders. Nothing about bread explains a spike in the last minute before the promise runs out.</p>

The courier's departures fall smoothly through the promised end: 514 in the minute before it and 439 in the minute after. The taps jump to 1,110 and then drop to 237. No single tap proves anything, but the shape does. By the taps, 93.8% of these orders were on time. In truth it was 91.4%.

`handover_minute` therefore takes the moment the courier left and ignores the tap, except where the stay was so long that leaving means nothing, as when a courier eats lunch on the doorstep. By that label 90.7% were on time. It errs by half a minute in the honest direction, since leaving comes just after handing over, and a constant half minute is a small and known error.

Two further decisions belong here. Do not use the spike to hunt for people. Somebody will propose a list of the couriers with the most taps in the last minute. The likeliest reading of such a list is that those couriers were given the promises that were hardest to keep, and a list teaches everyone to tap at a random minute instead, after which the chart looks healthy and the data is worse. The repair is to stop judging anyone by the tap. The second decision is to keep plotting the chart every month for each city, because a new spike tells you that somebody has started to pay, praise or punish by the promise.

Courier positions are personal data. Keep raw traces for 30 days, long enough to fix labels and stage times, then keep only the derived times. Handover times are kept per building, and only for buildings with at least 20 deliveries, so that no single customer's habits are stored as a feature. And the promise uses no facts about the customer as a person: two neighbours ordering the same thing at the same moment get the same window.

## Orders that never finished

Of the 20,800 orders, 1,440 were cancelled. They are not a random 7%. In the first ten minutes 197 people changed their minds, which says nothing about speed. The others gave up while waiting, 807 of them after the promised end had passed. At a wet lunch, 22% of the orders ended that way.

Three things can be done with a cancelled order, and the first two are what most pipelines do without anyone having chosen it.

- **Drop it.** The delivery has no time, so the row falls out of the join. The slowest orders leave the data.
- **Treat the cancellation as an arrival.** An order given up at minute 55 is recorded as taking 55 minutes. It would have taken longer.
- **Record what is known:** at least 55 minutes.

The third kind of fact is called *censored*: the clock was stopped before the event. Statisticians met it long before anybody delivered bread, in medical studies that ended while some patients were still alive. The standard answer was published by Edward Kaplan and Paul Meier in 1958, and it takes a dozen lines.

### Python
```python
def as_seen(order):
    """(minutes, finished): what the log knows about an order. False means 'at least this long'."""
    return (order["quit"], False) if order["minutes"] is None else (order["minutes"], True)


def finish_curve(seen):
    """[(minute, share still waiting just after it)], from pairs (minutes, finished)."""
    seen, waiting, curve, i = sorted(seen), 1.0, [], 0
    while i < len(seen):
        minute, at_risk, arrived = seen[i][0], len(seen) - i, 0
        while i < len(seen) and seen[i][0] == minute:
            arrived += seen[i][1]
            i += 1
        if arrived:
            waiting *= 1 - arrived / at_risk
            curve.append((minute, waiting))
    return curve


def curve_quantile(curve, q):
    """The first minute by which a share q has arrived, or None if the curve stops short."""
    return next((minute for minute, waiting in curve if waiting <= 1 - q + 1e-12), None)
```

The idea is to go through time asking, at each arrival: of the orders *still being watched* just before this minute, what share arrived now? A cancelled order counts among the watched until the minute it was cancelled, and after that it neither helps nor hurts. Multiplying the shares that did not arrive gives the share still waiting.

Work it through for ten orders: arrivals at minutes 18, 22, 24, 29, 31, 36, 41 and 48, and cancellations at 26 and 34.

| Minute | Watched just before | Arrived | Share that did not | Still waiting |
| --- | --- | --- | --- | --- |
| 18 | 10 | 1 | 9/10 | 0.90 |
| 22 | 9 | 1 | 8/9 | 0.80 |
| 24 | 8 | 1 | 7/8 | 0.70 |
| 29 | 6 | 1 | 5/6 | 0.58 |
| 31 | 5 | 1 | 4/5 | 0.47 |
| 36 | 3 | 1 | 2/3 | 0.31 |
| 41 | 2 | 1 | 1/2 | 0.16 |
| 48 | 1 | 1 | 0/1 | 0 |

At minute 29 only six orders are being watched and not seven, because one was cancelled at 26. The step is therefore a sixth of what remains, a little larger than the tenth that each order started with. That is where the cancelled order went: its tenth was shared out among the orders that lasted longer than it did. Bradley Efron pointed out this second reading in 1967, and it is the easiest way to explain the method to a colleague. *We do not know when this order would have arrived, only that it would have been later than 26, so we spread it over the orders that were.*

![Ten horizontal bars for ten orders, ending between minute 18 and minute 48. Two bars are hollow and labelled cancelled, at least this long. Below them a staircase falls from 1 to 0 as orders arrive, and a dashed staircase, computed without the two cancelled orders, falls faster.](08-finish-steps.svg)
<p align="center">Figure 2: The ten orders and their curve. Leaving out the two hollow bars makes the staircase fall too early.</p>

`curve_quantile` reads a promise off the curve: the first minute by which a share $q$ has arrived. Half have arrived by minute 31, where the curve first reaches 0.5 or less. Dropping the two cancelled orders gives 29. If the last orders watched were all cancelled, the curve never reaches zero, and the function returns `None` for a high enough $q$. That is the honest answer. Nobody knows when the last of them would have arrived.

Now the same on the zone, where the truth is known.

| 90% of orders arrive within | Cancelled dropped | Cancelled as if finished | The curve | Truth |
| --- | --- | --- | --- | --- |
| Dry, not lunch | 41.4 | 41.7 | 42.1 | 42.1 |
| Dry lunch | 45.8 | 47.1 | 47.8 | 47.7 |
| Wet lunch | 57.5 | 58.1 | 64.2 | 64.3 |

![The share of wet-lunch orders still waiting, against minutes. A thick line for the truth and a thin one for the curve computed from the log lie on top of each other and cross 10 per cent at 64.2 minutes. A dashed line for the data with cancelled orders dropped falls faster and crosses 10 per cent at 57.5.](08-unfinished-curve.svg)
<p align="center">Figure 3: Wet lunches. The log contains enough to recover the truth, provided the cancelled orders are kept.</p>

The mistake is largest exactly where a promise is hardest. A team that drops cancelled orders would promise 57.5 minutes at a wet lunch, believing that one order in ten will be late. One in five would be.

### What the curve assumes

There is one condition: at any minute, the orders that are cancelled must have the same prospects as the ones that are not. In the made-up zone it holds, because customers there know nothing but the clock. Give them a map with a moving dot, and it fails. People who can see that the courier is still at the shop cancel; people who can see him in their street wait.

### Python
```python
def quit_again(orders, watching, seed=0):
    """The same orders with new cancellations, as pairs for finish_curve. From minute 30 on, some
    customers give up. If they are watching a map, those with a long way to go give up more."""
    rng, seen = random.Random(seed), []
    for order in orders:
        end, finished = order["truth"], True
        for minute in range(30, int(order["truth"])):
            far = order["truth"] - minute > 8
            if rng.random() < ((0.04 if far else 0.005) if watching else 0.02):
                end, finished = minute + rng.random(), False
                break
        seen.append((end, finished))
    return seen
```

| All lunches, 90% of orders arrive within | Cancelled dropped | The curve | Truth |
| --- | --- | --- | --- |
| Customers know only the clock | 52.2 | 55.8 | 55.9 |
| Customers watch a map | 49.6 | 53.2 | 55.9 |

With the map, the orders that disappear are the ones with the furthest to go, and spreading them over the others is too kind. The curve is still much better than dropping them, and it is now 2.7 minutes short. No formula repairs this from the log alone, but the cause suggests the cure: compute the curve separately for groups that looked alike to the customer at that minute, for example "not yet picked up" and "picked up". Within each group the condition is nearly true again.

There is also an ordinary check. Take the finished orders that were still open at minute 45 and see how far along they were. If cancelled orders at the same minute were much further behind, customers know more than the clock.

Not every cancellation is one of these. A shop that rejects an order at minute 3 because the flour has run out has not started a delivery that could have finished. Those rows leave the data for good, and they get a report of their own. The question to ask of each reason code is: *would this order have arrived if everyone had waited?* If yes, it is censored. If no, it was a different kind of event.

### A finish time for every order

The curve gives quantiles. Many other tools, such as an average loss or a list of misses, want one number for each order. So give each cancelled order a *stand-in*: a finish time drawn at random from the curve of similar orders, among those that lasted longer than it did.

### Python
```python
def still_waiting(curve, minute):
    """Share of orders that take longer than this."""
    return next((waiting for m, waiting in reversed(curve) if m <= minute), 1.0)


def stand_in(curve, after, rng):
    """A finish time drawn from the curve, given that the order lasted longer than `after`."""
    level = rng.random() * still_waiting(curve, after)
    return next((minute for minute, waiting in curve if waiting <= level), max(after, curve[-1][0]))
```

An order cancelled at minute 50 gets a minute from the part of the curve beyond 50. A single stand-in is a guess, and a thousand of them have the right distribution. Two rules go with them. Draw them once and store them with a flag, so that yesterday's report does not change today. And never show one to anybody as what happened to an order; it is a device for getting averages right.

## Break it into parts

The total is made of stages with different causes:

$$\text{total} = \text{baking} + \text{waiting for a courier} + \text{riding} + \text{finding the door}$$

Predicting the total directly is simpler and is a good first model. Separate models are easier to investigate and to update when one stage ends. A practical route is to begin with the total and split it later.

The stages are not simply laid end to end, though. The courier rides to the shop while the food is being baked, so "waiting for a courier" is only the time between the food being ready and the courier arriving, if the courier is later. Baking plus waiting is the later of the two:

$$\text{total} = \max(\text{food ready},\ \text{courier at shop}) + \text{ride} + \text{handover}$$

![Two lanes for one order. In the kitchen lane, the order is accepted, then baked and packed, and is ready at minute 13. In the courier lane, a courier is assigned at minute 3, rides to the shop and arrives at minute 11, then waits. The lanes join at pickup, the later of the two, followed by the ride to the customer and the handover at the door.](08-order-stages.svg)
<p align="center">Figure 4: One order's stages. The kitchen and the courier work at the same time, so the pickup is the later of two times, not their sum.</p>

The max makes combining stage predictions harder than it looks. Suppose each stage has its own history, and you want the 50th and 90th percentiles of the total.

### Python
```python
def total_quantiles(prep, to_shop, ride, door, qs=(0.5, 0.9), draws=20000, seed=1):
    """Quantiles of max(prep, to_shop) + ride + door, drawing each stage independently
    from its own list of past minutes."""
    rng = random.Random(seed)
    totals = [max(rng.choice(prep), rng.choice(to_shop)) + rng.choice(ride) + rng.choice(door)
              for _ in range(draws)]
    return [quantile_of(totals, q) for q in qs]
```

The function builds 20,000 imaginary orders by drawing one past value for each stage, and reads the quantiles off the results. For the 6,038 lunch orders of the zone, in minutes:

| Stage | 50th percentile | 90th percentile |
| --- | --- | --- |
| Food ready | 17.3 | 32.3 |
| Courier at the shop | 14.7 | 32.5 |
| Ride | 11.9 | 19.7 |
| Handover | 2.8 | 7.6 |
| **Total, from `total_quantiles`** | **38.6** | **55.8** |
| **Total, as it really was** | **37.5** | **55.9** |

Three tempting shortcuts are all wrong. Adding the four medians, ignoring the overlap, gives 46.8, nine minutes too slow. Taking the max of the first two medians and adding the rest gives 32.0, too fast, because the later of two uncertain times is usually later than either median. Adding the 90th percentiles, with the max, gives 59.9, four minutes too cautious, because all four stages are rarely slow on the same order. Quantiles do not add.

The simulation comes out remarkably close, and it would be easy to stop there. But it draws the stages independently, and they are not: in the rain the courier is slow to the shop *and* slow to the customer. Split the lunches by weather and the total stops looking so good.

| Lunches | Simulated 90% | True 90% |
| --- | --- | --- |
| All, stages drawn from all of them | 55.8 | 55.9 |
| Dry, stages drawn from dry lunches | 48.0 | 47.7 |
| Wet, stages drawn from wet lunches | 64.5 | 64.3 |

The first row was right about a day that does not exist, one third wet and two thirds dry. Promise 55.8 on a real wet lunch and you are eight minutes short. Once the weather is fixed, drawing the stages independently does almost no harm. The rule is worth more than the numbers: *condition on what the stages share, and then you may treat them as separate.* What they share is what your features should contain. When you cannot name it, predict the total.

So the design predicts the total directly with a model that sees the rain, the queue and the couriers, and keeps the stages for two uses. One is diagnosis. When deliveries slow down, the stage times say whether to telephone a baker or a dispatcher. The other is updating a promise on the way, when some stages are already over.

## Facts worth having

| Group | Examples | How fresh | Where it comes from |
| --- | --- | --- | --- |
| Order | Number of items, anything baked to order | At the request | The basket |
| Shop | Orders waiting now, usual speed at this hour | Seconds | The stream of order events |
| Couriers | How many are free nearby, open orders per free courier in the zone | Seconds | Courier positions and dispatch |
| Trip | Route distance, not a straight line, and the rider's kind of vehicle | 15 minutes | Travel-time grid, courier records |
| Moment | Hour, weekday, rain now and in the next hour | Minutes | Clock and weather feed |
| Address | Past time from arriving to handing over, steadied for places with few deliveries | Daily | Nightly batch |

"Orders waiting now" has to be stored as it was *at that moment*. Rebuilt afterwards, the queue includes orders placed seconds earlier that reached the shop's tablet later, and misses orders cancelled since. The live service never saw those numbers. Chapter 3, Features Without Leaks, explains the general rule; here the practical answer is to log every feature with the promise and train on the log. The address feature is a steadied average of the same kind as Chapter 3's shop return rates: a block of flats with a slow lift earns its extra minutes, and a house with two deliveries is pulled towards the average.

Two candidates look useful and must stay out. The promise that was shown is in every log row, and a model given it learns to repeat the old system's opinion. And the courier who was assigned is unknown at the moment of asking, so any feature about that person is a leak.

### What a fact is worth, in minutes

A feature list is usually defended with an importance score that nobody outside the team can read. Here there is a better unit. Leave a fact out, train again, correct the margin so that 90% of orders are still on time, and see how much later the promise has to end. The answer is in minutes, and *What a promise is worth* will turn minutes into money.

![Horizontal bars. Without distance the promise must end 2.1 minutes later; without the basket 1.4; without rain 1.1; without the building's usual handover 0.8; without the kitchen queue 0.7; without the count of free couriers 0.3; without hour and shop 0.1 earlier. Below, without queue, couriers and rain together, 3.3 minutes later.](08-fact-worth.svg)
<p align="center">Figure 5: The price of not knowing. Each bar is one forest trained without that fact, at equal reliability, on the zone.</p>

The forest behind these numbers is built three sections from now. Three things in the picture are worth knowing before then. Distance is the most valuable fact, and it is also the dullest, so a poor distance (a straight line across a river, say) costs more than any clever feature earns.

The live facts look modest one at a time: 0.3 minutes for couriers, 0.7 for the queue, 1.1 for rain. Take all three away and the promise is 3.3 minutes longer, half as much again as their sum. Each one had been covering for the others, since a wet lunch shows in all of them. Whoever ranks features one at a time concludes that none of the three is needed.

And the hour and the shop are worth nothing here. That surprises people, because "lunch is slow at this shop" is the first thing anybody says about the problem. It is true, and the model no longer needs it once it can see the queue and the couriers, which are the reason that lunch is slow. The hour is what you use when you cannot see the kitchen. The same comparison also tells you what to pay for. At £0.10 a minute, the three live facts together are worth 33 pence on every order, or about £6,000 a day across 18,000 orders, which is the budget against which to judge the event stream that provides them.

## Judge it on what people feel

- Share of orders that arrive by the end of the window. This is the main one.
- Where the window ends, and how wide it is. Anyone can be right with a window of three hours.
- Both of these for each shop, hour, kind of basket and type of weather.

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

Six of eight were on time, 75%. The two late ones were late by 4 minutes on average. One in eight, 12.5%, came more than 5 minutes early. The average width is $(5 \times 10 + 3 \times 15) / 8 = 11.875$ minutes. Treating each window's end as a 90% prediction, the quantile loss is 1.525. The largest part comes from order 7, where 6 minutes late costs $0.9 \times 6 = 5.4$, while order 4, 18 minutes early against its end, costs only $0.1 \times 18 = 1.8$.

Why keep the quantile loss when the share on time is what people feel? Because the share can be fooled. Promise three hours to nine orders in ten and nothing at all to the tenth, chosen by a dice, and 90% are on time. Every window is useless and the headline is perfect. The loss notices, because it charges for the wasted minutes of the nine and the missed ones of the tenth. Use the loss to choose between models, and the share, the end and the slices to explain the choice.

Cancelled orders need a rule in all of this. In the tables below, each one has a stand-in time as described earlier. On a test month, the share on time computed this way differed from the truth by 0.1 points at most.

One more trap is particular to promises. The report above can be run on past orders for any rule you like, since every past order has a time and any rule gives it a window. That is a *replay*, and it assumes that the order would have taken just as long under the new promise. For a small change that is nearly so. For a large one it is false, and a later section measures how false.

## First honest answers

Before any model, climb the cheap rungs. Each needs only a table.

| Rung | Window | What it cannot see |
| --- | --- | --- |
| Fixed | 30–45 minutes for everyone | Everything |
| Shop and hour | Median for this shop at this hour, plus 10 | Today's queue, the rain, the distance |
| Shop and hour quantiles | 50th and 90th percentiles for the shop and hour, falling back to wider groups | The same, but honest about spread |
| Live-state quantiles | The same two percentiles, for orders placed in the same situation as this one | Anything not in the grouping |

The last two need one careful piece of code. A bakery that joined last week has 41 orders, and a percentile of a handful of orders means little. The estimate should come from the most specific group that has enough history.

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

The next listing turns a grouping into a rule that `run_zone` can use. The interesting part is `state_groups`. It describes the order by its situation and never mentions the shop or the clock.

### Python
```python
def shop_groups(row):
    return [("shop and hour", row["shop"], row["hour"]), ("shop", row["shop"]), "zone"]


def state_groups(row):
    """What is going on at this moment, from most to least specific."""
    couriers = 0 if row["free"] == 0 else 1 if row["free"] < 4 else 2
    key = (couriers, min(row["queue"] // 3, 2), int(row["km"]), row["fresh"])
    return [("state and rain", *key, row["rain"]), ("state", *key), ("couriers", couriers), "zone"]


def table_rule(orders, groups, extra=0, min_orders=60):
    """A rule for run_zone: the 50th and 90th percentiles of the most specific group.

    A cancelled order goes in with the minute at which it was cancelled."""
    table, answers = BackoffQuantiles(min_orders), {}
    for order in orders:
        table.add(groups(order), as_seen(order)[0])

    def rule(row):
        names = groups(row)
        if names[0] not in answers:
            answers[names[0]] = [table.estimate(names, q)[0] for q in (0.5, 0.9)]
        middle, late = answers[names[0]]
        return middle + extra, late + extra
    return rule
```

Three levels of free couriers, three of kitchen queue, four of distance, fresh baking or not, rain or not: 144 cells, of which 72 have at least 60 orders in the month, and those hold 90% of all orders. The rest fall back to coarser groups. Two of the cells, both for ordinary baskets going one to two kilometres:

| Situation | Half arrive within | Nine in ten arrive within |
| --- | --- | --- |
| Four or more couriers free, a short queue, dry | 24 min | 32 min |
| No courier free, six or more orders waiting, rain | 43 min | 56 min |

A table like this is a serious rival to any model. It can be printed, a dispatcher can point at a cell and say that it is wrong, and it answers in a microsecond.

### New shops and quiet streets

The city's history describes established shops, and new ones are often slower while their staff learn the routine. So a new shop is its own segment in the table of margins, and has its own line on the board, which keeps its first weeks from dragging down the city's on-time rate unseen. In the first month it is also the shop most likely to be flattered by an estimate built from others, a problem that returns in *The shortest promise in the list*.

A quiet street has the same difficulty at the other end of the trip. The time from arriving to handing over is learned for the building if it has had enough deliveries, then for the street, then for the neighbourhood. Do not stop at the first level that has *any* history. One delivery in which nobody answered the bell is a history of one, and it would add nine minutes to every later promise for that house.

Falling back has a cost that the code hides: the estimate jumps on the day when a group reaches 50 orders. If the shop's own percentile is 12 minutes above the city's, every regular customer sees the window leap between Tuesday and Wednesday. For the promise on the screen, mix the two instead, with a weight that grows with the shop's orders, in the way Chapter 3 steadied its averages. The hard switch is good enough for a fallback table that is rarely shown.

### How much history does a 90th percentile need?

Why 50 or 60 orders, and not 10? A median of 20 orders is already decent. A 90th percentile of 20 orders is their second or third largest, which is to say it hangs on two orders.

There is an exact answer, and it does not depend on what the delivery times look like. Take $n$ orders and promise the $k$-th smallest of their times. On average, the share of future orders that beat it is $k/(n+1)$. To see why, put the next order among the $n$ old ones. If it is like them, and no two times are equal, it is equally likely to take any of the $n+1$ places in the sorted line, and it beats the promise when it lands in one of the first $k$. For 20 orders and the 18th smallest, which is the plain 90th percentile, the average is $18/21 = 86\%$. A sample's own 90th percentile promises a little less than it says. The same small argument will shortly pay for a guarantee.

## Trees that remember their orders

The table has two weaknesses. Every new fact multiplies the number of cells, so it cannot use the basket size, the building and the exact distance as well. And its borders are somebody's guess: why is four free couriers a different world from three?

Trees choose the borders from the data, as Chapter 4, From Baseline to Model, explained. That chapter also built the usual tool for this job: boosted trees trained with the quantile loss, one model for the 50th percentile and one for the 90th. With the loss at $q = 0.9$, a prediction that is too low costs nine times as much per minute as one that is too high, so the best prediction is the time that 90% of deliveries beat. Two such models are a sound design. This section takes a different road, for three reasons that belong to promises.

The business will want to turn the dial. Two models give two percentiles, and moving the promise from 90% to 93% means training again. Two separate models can also cross, with the 90% time below the middle, which then has to be repaired by sorting the pair. And the quantile loss has no place for "at least 55 minutes".

The alternative is a tree whose leaves *keep their orders* instead of averaging them. A new order is dropped through the questions and lands among past orders that answered the same way. Ask a few dozen such trees, gather all the past orders found, and you have a crowd of similar cases, with times, some of them cancelled. `finish_curve` does the rest.

### Python
```python
def door_table(orders, steady=10):
    """Usual handover minutes for each building, pulled towards the average when orders are few."""
    seen = {}
    for order in orders:
        if order["minutes"] is not None:
            seen.setdefault(order["building"], []).append(order["door"])
    usual = sum(map(sum, seen.values())) / sum(map(len, seen.values()))
    table = {b: (sum(v) + steady * usual) / (len(v) + steady) for b, v in seen.items()}
    return lambda building: table.get(building, usual)


def columns(row, usual_door):
    return [row["hour"], row["shop"], row["items"], row["fresh"], row["queue"], row["free"],
            row["rain"], row["km"], usual_door(row["building"])]


def grow_tree(xs, seen, rng, depth=8, min_leaf=25, tries=10):
    """A tree of yes-or-no questions whose leaves keep the orders that reached them."""
    n, total, best = len(seen), sum(minutes for minutes, _ in seen), None
    if depth and n >= 2 * min_leaf:
        for _ in range(tries):
            f = rng.randrange(len(xs[0]))
            cut = (xs[rng.randrange(n)][f] + xs[rng.randrange(n)][f]) / 2
            low = [minutes for x, (minutes, _) in zip(xs, seen) if x[f] <= cut]
            if min_leaf <= len(low) <= n - min_leaf:
                gain = sum(low) ** 2 / len(low) + (total - sum(low)) ** 2 / (n - len(low))
                best = max(best or (gain, f, cut), (gain, f, cut))
    if best is None:
        return seen
    _, f, cut = best
    sides = [[(x, s) for x, s in zip(xs, seen) if (x[f] <= cut) == side] for side in (True, False)]
    return f, cut, *(grow_tree([x for x, _ in part], [s for _, s in part], rng, depth - 1, min_leaf, tries)
                     for part in sides)


def grow_forest(xs, seen, trees=20, seed=0):
    """Each tree sees a random half of the orders."""
    rng, forest = random.Random(seed), []
    for _ in range(trees):
        half = rng.sample(range(len(xs)), len(xs) // 2)
        forest.append(grow_tree([xs[i] for i in half], [seen[i] for i in half], rng))
    return forest


def similar_orders(forest, x):
    """Every past order that shares a leaf with x, once for each tree in which it does."""
    found = []
    for node in forest:
        while isinstance(node, tuple):
            f, cut, low, high = node
            node = low if x[f] <= cut else high
        found += node
    return found
```

The idea is a combination of published ones. Nicolai Meinshausen showed in 2006 that a forest whose leaves remember all their values estimates every quantile and not only the average. Ishwaran and colleagues built forests for censored data in 2008. Trying a few random borders at each node instead of searching for the best one is due to Geurts, Ernst and Wehenkel, also in 2006, and here it keeps the listing short and the training fast.

`grow_tree` tries ten questions at each node. Each compares a random column with a border half way between the values of two random orders, and the question that best separates slow orders from fast ones wins. It stops when a side would hold fewer than 25 orders. The cancelled ones go through the tree with the rest, placed by the time they were given up, which is good enough for choosing questions; in the leaves they count as censored. `door_table` is the steadied address feature.

One prediction then looks like this.

### Python
```python
def predict(forest, usual_door, row):
    """(50th percentile, 90th percentile, whole curve) for one order at the moment of asking."""
    curve = finish_curve(similar_orders(forest, columns(row, usual_door)))
    return curve_quantile(curve, 0.5), curve_quantile(curve, 0.9) or curve[-1][0], curve


def settled(order, curve, rng):
    """Minutes for any order: the real ones, or a stand-in for an order that was cancelled."""
    if order["minutes"] is not None:
        return order["minutes"]
    return stand_in(curve, order["quit"], rng)
```

Ask about a wet lunch with no courier free, eight orders in the kitchen, a basket of three, 2.6 km away. The twenty trees return 917 past orders, 537 of them different, since an order counts once for each tree that finds it similar. Their curve reaches one half at 48 minutes and nine tenths at 65. The same basket at nine on a quiet dry morning finds a different crowd, and gets 31 and 39.

### What it earned

The forest was trained on 8,000 orders from the first three weeks of the month under the fixed window. All rules were then replayed on 4,000 orders of the *next* month.

| Rule | On time | Average end | Average width | Late by | Quantile loss |
| --- | --- | --- | --- | --- | --- |
| Fixed 30–45 | 82.3% | 45.0 | 15.0 | 9.3 | 2.64 |
| Shop and hour, + 10 | 80.0% | 43.4 | 10.0 | 8.6 | 2.54 |
| Shop and hour quantiles | 87.5% | 47.7 | 14.3 | 7.6 | 2.21 |
| Live-state table | 87.6% | 43.5 | 10.0 | 5.7 | 1.55 |
| Forest | 92.5% | 44.6 | 10.6 | 5.0 | 1.33 |

Read the third and fourth rows together. They keep their promise equally often, and the table that looks at the kitchen does it with a window that ends four minutes sooner. That is the value of asking what is happening now instead of what usually happens at this hour. The forest then adds distance, basket and building at their full resolution.

Neither table reached 90%, although both were built from 90th percentiles. The reason is one line of `table_rule`: it stores a cancelled order with the minute at which it was cancelled, the second of the two wrong ways described earlier. Given the true times, the same tables reach 89.5% and 89.9%. That line is easy to write, and nothing in the output says that it is there.

The forest erred the other way, promising 90% and delivering 92.5%, because its crowds mix some harder orders into easier ones. An honest error in either direction needs correcting, and there is a cheap way to do it.

### Check the whole range

A rule with two percentiles can be checked at two places. A forest that keeps its orders can be asked for any percentile, so check several. Ask it for the time that 10% of orders will beat, and count how many did.

| The forest says | 10% | 25% | 50% | 75% | 90% | 95% |
| --- | --- | --- | --- | --- | --- | --- |
| All orders | 6% | 20% | 48% | 77% | 93% | 97% |
| Wet lunch | 4% | 16% | 47% | 76% | 92% | 96% |
| Five items or more | 2% | 8% | 33% | 69% | 88% | 94% |

This is Chapter 5's question, whether 70% means 70%, asked of a range of times. Read the first row from both ends. Too few orders beat the early marks and too many beat the late ones, so the forest's ranges are a little too *wide* on both sides. Its crowds mix orders that are not quite alike. That is a mild fault, and smaller leaves would shrink it.

The last row has a different shape. Large baskets are behind at every mark, and at the middle by 17 points. Their range is in the wrong place, about two minutes too early. At 90% the two faults nearly cancel, since a range that is too wide hides the fact that it is misplaced. Anyone who had looked only at the 90% mark would have seen 88% and moved on. The next section does something about it.

## Keeping the promise honest

After a model has been trained, check its promise on recent orders and correct it if needed. "Recent" means orders that the model has not been trained on; here, 3,000 from the last week of the month.

### Python
```python
def safety_margin(actual, promised, target=0.9):
    """Minutes to add so that the target share of recent orders would have been on time."""
    misses = sorted(a - p for a, p in zip(actual, promised))
    index = min(len(misses), ceil(target * (len(misses) + 1))) - 1
    return misses[index]
```

A *miss* is the actual time minus the promised one. Sort the misses, find the one below which 90% of them lie, and add it to every promise from now on. If the answer is negative, the promises have been too cautious and can be tightened.

For 10 recent orders whose misses were −6, −4, −3, −1, 0, 2, 3, 5, 7 and 9, the index is $\lceil 0.9 \times 11 \rceil - 1 = 9$, the largest miss, so the margin is 9 minutes. With only ten orders, the only way to be confident of 90% on the *next* order is to cover the worst of them. With 100 orders, the margin is the 91st smallest miss; with 1,000, the 901st.

The `+ 1` is the counting argument from two sections back. The next order's miss is equally likely to land in any of the $n + 1$ places among the old ones, so covering the $\lceil 0.9(n+1) \rceil$-th smallest covers it with a chance of at least 90%. This is known as *split conformal* prediction. Look at what the argument does not mention: whether the model is any good. A terrible model gets a large margin, and its promise is still kept nine times in ten. Even a model trained for the average can be given a margin, as Chapter 4 mentioned, but then a single number has to serve the quiet street and the wet lunch. The guarantee needs one thing, that the next order is drawn from the same kind of days as the recent ones, and the model's quality decides only how long the promise has to be.

### A guarantee on average, and a bad week

"At least 90%" is an average over many possible sets of recent orders. You have one set. If its misses happened to be small, the margin is too small, and stays too small until it is computed again.

### Python
```python
from math import comb


def chance_short(n, floor, target=0.9):
    """Chance that a margin learned from n orders keeps fewer than a share `floor` of the
    orders that follow, although it was built to keep the target share."""
    place = min(n, ceil(target * (n + 1)))
    return sum(comb(n, k) * floor ** k * (1 - floor) ** (n - k) for k in range(place, n + 1))
```

The sum counts the ways in which at least `place` of the $n$ recent orders could have fallen inside the easiest `floor` share of all orders, which is exactly the accident that makes the margin too small.

| Recent orders | Chance that fewer than 85% are really covered | Fewer than 88% |
| --- | --- | --- |
| 20 | 18% | 29% |
| 100 | 5.5% | 23% |
| 200 | 1.5% | 16% |
| 1,000 | under 0.1% | 2% |

![Three bell-like curves for the share of later orders that a margin really covers. Learned from 20 orders, the curve is broad and reaches from 75 to 100 per cent; from 200 orders it lies mostly between 86 and 94; from 1,000 it is a narrow peak at 90.](08-margin-luck.svg)
<p align="center">Figure 6: The same recipe with the same target, learned from different numbers of orders. All three average 90%. Only one of them can be relied on this week.</p>

With fewer than nine orders even the largest miss cannot promise 90%, and `safety_margin` returns it anyway. That is one reason why small segments should borrow a wider group's margin.

### Which slice is falling short?

A model can be right on average and wrong where it matters. On this team everybody knew where: rainy lunches. They looked, and the forest was on time for 91% of those. It could see the rain, the queue and the couriers, and it had coped.

The slices that fell short were about the basket. Of orders with five items or more, 89% were on time against 94% of small ones, and the same went for anything baked to order. After the one overall margin of −1.4 minutes, both of those slices stood at 86%. Large baskets are uncommon, 11% of orders, and most trees in the forest never happened to ask about them near the top. The rare slice gets too little attention, and it was not the slice that anyone had named.

The fix is a margin per segment, falling back to the overall margin where a segment is too small to trust.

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

| Rule | On time | Average end | Small baskets | Five items or more | Baked to order | Wet lunch |
| --- | --- | --- | --- | --- | --- | --- |
| Forest | 92.5% | 44.6 | 94% | 89% | 89% | 91% |
| One margin, −1.4 | 89.8% | 43.2 | 91% | 86% | 86% | 90% |
| Margins by kind: −1.9, +0.1 and −0.4 | 89.5% | 43.1 | 90% | 89% | 88% | 89% |

![Seven rows, one for each rule, with marks for the share on time of all orders, large baskets, fresh baking and wet lunches. For the fixed window the marks spread from 40 to 82 per cent. Going down the rows they move to the right and closer together, and for the forest with a margin for each kind all four lie between 88 and 90 per cent.](08-ladder.svg)
<p align="center">Figure 7: Climbing the ladder. The headline moves by seven points from top to bottom, and the worst slice by nearly fifty.</p>

The last row costs nothing in length. It takes half a minute from small baskets and gives a minute and a half to large ones. The overall share is a shade under 90% because the next month is not a copy of the last week, which is the condition from the counting argument, failing slightly.

How many segments? Every split makes the promise fairer and its margin shakier. The table above says that 200 orders keep the risk of a real shortfall under 85% at 1.5%, so that is the smallest segment allowed. For the whole business, segments are combinations of city, kind of basket, hour band and weather, about $3 \times 3 \times 5 \times 3 = 135$ of them. With 18,000 orders a day, all but the oddest combinations have 200 recent orders within a few days, though the wet ones may have to wait for rain.

The margins are recomputed every hour on a rolling four weeks, so they also absorb slow drift: if a new packing step adds two minutes everywhere, the margins grow towards two minutes as the new orders come to dominate the window, well before anybody has investigated. That makes them a quiet safety net, and also a place where problems hide. Chart them. A margin that keeps growing is the model asking to be retrained, and Chapter 7, Watching for Drift, describes how to notice.

A margin can fix how *often* the promise is kept. It cannot make the promise sharper. If two models both end up at 90% after their margins, the better one is the one whose windows end sooner, and that depends on its facts. So spend an afternoon on margins and the rest of the quarter on facts.

## What a promise is worth

Why 90%? It is a business choice, and costs can make it. Suppose each late order costs £5, a credit of £3 plus about £2 of support time and goodwill, and each minute added to the promise costs £0.10 per order, from people who order elsewhere when the wait looks long.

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

The cheapest end is 42 minutes, which 90% of these orders beat. If a competitor arrives and every minute on the promise costs £0.20, the cheapest end falls to 38, and the right target becomes 80%. If customers are loyal and a minute costs £0.05, it rises to 45, 95%. The model's job is to estimate the range of times well; the target is a dial for the business, and it should be revisited when costs change.

### Is a very late order worse than a late one?

That calculation charged £5 whether an order was one minute late or forty. The credit works like that. People's patience may not. The other simple assumption is a price per late minute, and the two lead to different *kinds* of promise.

Take the flat price first. Move the promised end one minute later. You pay £0.10 for the minute, and you save £5 on each order that would have arrived in that very minute. So keep going as long as more than 2% of orders arrive in the next minute, and stop when fewer do. What matters is how crowded the arrivals are around the end. Now take a price of £1 for every minute late. Moving the end later by a minute saves £1 on every order that is still not there. So keep going as long as more than $0.10/1 = 10\%$ of orders are late, and stop at 90%, for any order whatever. This is Chapter 4's rule, in which the quantile is the cost of being short divided by the sum of the two costs: a minute short costs £0.90 net, and a minute over £0.10.

### Python
```python
from statistics import NormalDist


def cheapest_share(spread, flat, per_minute, minute_cost):
    """Share of orders that should be on time, for bell-shaped delivery times with this spread:
    a late order costs `flat` plus `per_minute` for each minute, and every promised minute costs
    `minute_cost`. Only ends at or after the average time are considered."""
    bell = NormalDist()

    def cost(end):
        z = end / spread
        minutes_late = spread * (bell.pdf(z) - z * (1 - bell.cdf(z)))
        return flat * (1 - bell.cdf(z)) + per_minute * minutes_late + minute_cost * end
    return bell.cdf(min((e / 20 for e in range(1601)), key=cost) / spread)
```

| Typical spread of the time | £5 for a late order | £1 for a late minute | £5, and £0.32 a minute |
| --- | --- | --- | --- |
| 3 minutes | 97% | 90% | 98% |
| 6 minutes | 94% | 90% | 95% |
| 9 minutes | 90% | 90% | 93% |
| 12 minutes | 84% | 90% | 91% |
| 15 minutes | 77% | 90% | 89% |

![Two bell curves of delivery time. The narrow one, a quiet hour nearby, is centred on 26 minutes; with a price per late order its cheapest end is 32 minutes, kept by 97 per cent. The broad one, a wet lunch across town, is centred on 48; its cheapest end is 60 minutes, kept by 84 per cent. With a price per late minute both ends move to the 90 per cent point, 30 and 63 minutes.](08-cost-shapes.svg)
<p align="center">Figure 8: The same prices, two orders. A flat price makes a firm promise where that is cheap and a loose one where it is dear.</p>

With a flat price the best promise is firmer for the easy order and looser for the hard one. That is correct arithmetic, and it has an ugly consequence: the customers with the worst waits would also be the ones most often let down. It gets worse at the edge. A flat price of £5 equals 50 minutes at £0.10, so a promise 50 minutes shorter pays for being late *every time*. The cheapest promise of all would be "now", with a voucher. `cheapest_share` looks only at ends after the average time, because without that rule it finds this lie and recommends it.

So this team made two decisions that did not come out of a formula. The target is one number for everybody, 90%, because "nine times in ten" should mean the same on every street. And no slice may fall below 85%, however dear it is. The formula still earned its place, since it showed what those decisions cost and which way each pushes.

### Reading the price off the orders

Where does the £2 of support and goodwill come from? Compare people who are nearly identical except that one of them was let down. Orders that arrived a minute before the promised end and orders that arrived a minute after were the same sort of order; luck decided the side. Look at how many of those customers came back.

| Arrived, against the promised end | Ordered again within 30 days |
| --- | --- |
| 6 to 10 minutes before | 48% |
| 1 to 5 minutes before | 47% |
| 1 to 5 minutes after | 41% |
| 6 to 10 minutes after | 37% |
| 11 to 20 minutes after | 31% |

These figures are illustrative. Read them in two parts. There is a step at the line: extend the trend from both sides and about 3 points are lost by being late at all. Then there is a slope of about 0.8 points for each further minute. If a returning customer is worth £40 over the following year, the step is worth £1.20 and the slope £0.32 a minute. One late order in five leads to a message that costs £4 to answer, another £0.80. With the credit, the flat part is £3 + £0.80 + £1.20 = £5, and the slope is new. This comparison is called a *regression discontinuity*, and it only works if nobody can choose the side of the line. The section *What people tap, and when* showed couriers doing exactly that, so use the corrected times.

The last column of the table above uses both. Its targets run from 98% to 89% instead of from 97% to 77%, so a small slope is enough to bring the hard orders almost back into line. That is one more argument for a single number.

## The price of a minute

The other price is harder. How many orders does one more minute on the promise lose? The logs hold hundreds of thousands of windows and what people did next, so somebody will fit a line through them.

### Python
```python
from hashlib import sha256


def coin(*key):
    """0 or 1, always the same for the same key."""
    return sha256("/".join(map(str, key)).encode()).digest()[0] & 1


def nudged(rule, minutes=5):
    """The same rule, except that half of the looks, by a coin, see a window this much later."""
    def shown(row):
        extra = minutes * coin("nudge", row["zone"], row["day"], row["now"])
        start, end = rule(row)
        return start + extra, end + extra
    return shown


def slope(xs, ys):
    """How much y rises for one more unit of x, by least squares."""
    mean_x, mean_y = sum(xs) / len(xs), sum(ys) / len(ys)
    return (sum((x - mean_x) * (y - mean_y) for x, y in zip(xs, ys))
            / sum((x - mean_x) ** 2 for x in xs))
```

In the made-up zone the true answer is known: 0.8 points of probability for each minute. The line through 68,320 looks, under windows from the live-state table, says 0.50. It is not a matter of too little data. Long windows appear at wet lunches, and at wet lunches people are hungry and do not want to go out. They order in spite of the long window, and the line gives the window the credit.

![Share of looks that became orders against the end of the window. Four falling lines for four situations: dry hours, dry lunches, wet hours and wet lunches, the wet lunches lying highest and furthest to the right. A dashed line for all looks together falls much less steeply than any of the four.](08-nudge.svg)
<p align="center">Figure 9: Each situation falls steeply. Pooled together, they fall gently, because the hungriest customers see the longest windows.</p>

You could compare like with like, as Figure 9 does. Within each of the four situations the line falls at close to the true rate. But that needs you to know which situations matter, and tomorrow's reason will be a football match.

The reliable way is to move some windows for no reason at all. `nudged` adds five minutes to half of the looks, by a coin that knows nothing about hunger. Among otherwise equal looks, the nudged ones became orders less often by $5 \times 0.83$ points. The slope is 0.83 with a standard error of 0.07: the truth, within its noise.

Three details make this fit for a real app.

*Which way to nudge.* Later only. A window made five minutes shorter by a coin is a promise you expect to break, made for your own curiosity. A window five minutes longer is one you will keep more often, and the person who leaves because of it has lost a loaf, not an afternoon.

*How many.* The standard error of such a slope is $\sqrt{b(1-b)} / (s\sqrt{n})$, where $b$ is the share that buys, about 0.61, and $s$ is the spread of the nudge. For five minutes given to a share $p$ of looks, $s = 5\sqrt{p(1-p)}$. Nudging half the looks gives $s = 2.5$, and nudging a tenth gives 1.5. With 24 zones of 1,220 looks a day, one look in ten is enough for the same precision after about a week.

*How often.* Prices drift with competitors and seasons. A small steady nudge, one look in fifty, keeps the estimate alive all year.

Now the price. One minute loses 0.83 points out of 61, or 1.4% of orders. An order leaves £8 after ingredients and the courier, so a minute costs about £0.11 per order. The naive line would have said £0.07, and with that price the cheapest end for the 20 orders above moves from 42 to 45. Everybody's promise would grow by three minutes on the word of a line fitted to hungry people.

## The window on the screen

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

Estimates of 32 and 42 minutes become 30–45. Estimates of 31 and 33 become 30–35, then 25–35, because a five-minute window looks like a precise promise that the model cannot keep.

The end is always rounded up, never to the nearest five, since rounding down would break promises to save ink. Rounding up adds two and a half minutes on average, and that is margin that nobody asked for. In the zone, the forest's windows were on time 92.5% of the time before rounding and 95.2% after it. So compute the margin against the end *as displayed*. Doing that on the last week gives −3.5 minutes instead of −1.4. The raw end is pulled down before it is rounded up, and the shown promise is kept about 90% of the time on the next month, with an average end of 43.6.

The window's start is the median, so about half of the orders arrive before it. For bread and pastries that is rarely a problem, and the `early` measure watches it: 7% come more than five minutes before the start as displayed. If early arrivals did cause trouble, say for a customer who is not home yet, the start would come from a lower percentile such as the 25th, at the cost of a wider window.

Should it be a clock time or a duration? "By 12:45" stays true while the page sits open, and "in 35 minutes" becomes false after one. Use durations on the shop list, where people compare, and clock times from checkout on, where they plan. Convert in one place and store the clock time, so that a phone with a wrong clock can show the wrong time but cannot change the promise.

## The shortest promise in the list

The offline report said 90%. The first weeks live said 84%, on the same kind of orders, with the same model. Nothing was broken. The report had scored *every* shop, and customers do not order from every shop.

A list shows 15 shops, each with an estimate that is a little wrong. The customer is hungry and picks the one that promises to be quickest. Which one is that? Partly the shop that really is quick, and partly the shop whose estimate happens to be too short today. The customer's choice goes looking for your mistakes.

The made-up zone cannot show this, because its customers never compare shops. A smaller experiment can.

### Python
```python
def shortest_of(shops, error, orders=20000, seed=0):
    """On-time share when each shop's 90% time is estimated with an error of this size, and the
    customer orders from the shop with the earliest end: (a random shop, the chosen shop,
    minutes to add so that chosen shops keep 90%)."""
    rng, anyone, chosen = random.Random(seed), 0, []
    extra = 1.2816 * (5 ** 2 + error ** 2) ** 0.5                # makes a random shop keep 90%
    for _ in range(orders):
        usual = [rng.gauss(32, 5) for _ in range(shops)]         # honest median of each shop
        ends = [u + rng.gauss(0, error) + extra for u in usual]
        anyone += usual[0] + rng.gauss(0, 5) <= ends[0]
        pick = min(range(shops), key=lambda i: ends[i])
        chosen.append(usual[pick] + rng.gauss(0, 5) - ends[pick])
    return anyone / orders, sum(miss <= 0 for miss in chosen) / orders, quantile_of(chosen, 0.9)
```

Each shop here has an honest median around 32 minutes and an ordinary spread of 5. The estimate is off by a random error, 3 minutes in the main case, and the promise is set so that a shop picked at random is on time for 90% of orders.

![Three curves of the share on time at the chosen shop against the number of shops in the list, all starting at 90 per cent. With an error of 1 minute the curve stays near 89. With 3 minutes it falls to 80 at fifteen shops, and with 5 minutes to 68.](08-shortest.svg)
<p align="center">Figure 10: What choosing the earliest promise does. The model is equally good for every shop, and the shop that gets chosen is the one it flattered.</p>

With fifteen shops and an error of 3 minutes, the chosen shop is on time for 80% of orders. This is the *winner's curse*, familiar from auctions, where the highest bidder is often the one who overestimated the prize. Chapter 5 met it as experiments whose winners look bigger than they are.

There are three responses. The first is free: learn the margins from orders and never from views, since orders are the shops that were chosen. `safety_margin` on such rows adds about 2.5 minutes here and restores 90%, though every shop then looks slower than it is. The second is to make the errors smaller where they are largest. A new shop's estimate is the noisiest in the list, so without steadying it will be flattered most often, attract the most orders and disappoint most people. The third is to reduce the pull. Show "25–35" for two shops whose estimates differ by a minute, and the choice falls on the bread.

Test for it with one extra column in the monthly report, *place in the list*. If orders from the shop with the earliest window are kept less often than orders from the third or the fifth, the curse is at work.

## Serving

![The app sends requests to a promise service. The service reads live shop and courier state, which an event stream keeps up to date from order events and courier positions, and travel times from a grid refreshed every 15 minutes by a routing engine. It asks one forest for any quantile, applies a table of margins and window rules, and returns a window. Every promise goes to a log, which feeds nightly training; trained models and margins go back to the service. A fallback table of group quantiles sits beside the forest.](08-serving.svg)
<p align="center">Figure 11: The promise service. Live state and travel times are kept ready in memory, so a request only reads, scores and logs.</p>

The design follows from the rough numbers: everything a request needs is prepared before it arrives. An event stream updates each shop's queue and each zone's courier counts as orders and positions come in. Route times from each shop to every grid cell of about 300 m within 5 km, about 900 cells per shop and 108,000 pairs in all, are refreshed every 15 minutes, which is about 120 routing calls a second in the background instead of 15 in the path of every request. Checkout, which happens once per order, can afford one exact route call to the real address. The bill is small: the models and live state for three cities fit in the memory of two or three modest machines, and the largest cost is the routing engine, which is why its calls are made in the background.

| Step for one list of 15 shops | Typical | Limit |
| --- | --- | --- |
| Read live state for 15 shops and the zone | 2 ms | 10 ms |
| Read 15 travel times from the grid | 1 ms | 5 ms |
| Build rows and score them | 2 ms | 6 ms |
| Margins, rounding, window rules | under 1 ms | 1 ms |
| Network and encoding | 5 ms | 15 ms |
| Total | about 10 ms | under 40 ms |

The forest in this chapter is a teaching version. One of its predictions takes about a millisecond in Python on one laptop, and fifteen of them would be more than twice the limit of the third row. A production forest stores in each leaf the counts of arrivals and cancellations for each minute instead of a list of orders, so that combining twenty leaves means adding twenty short rows of numbers, in compiled code.

A request and its answer look like this:

```text
POST /promises
{"order_view": "v-81f3", "shop": 17, "basket": [{"item": "rye loaf", "count": 2}],
 "cell": "north-0412", "stage": "checkout"}

200 OK
{"promise": "p-c20a91", "start": "12:35", "end": "12:50", "valid_until": "12:14:30",
 "path": "forest-31/margins-0610-11h"}
```

Four fields carry decisions. `promise` identifies the row in the log, so that the checkout can place an order against *this* promise and nobody has to guess later which one the customer saw. `valid_until` is three minutes after it was made. An order placed after that gets a fresh promise first, since a window computed when the kitchen was empty must not be honoured an hour later. `path` says which model and which margins produced the answer. And `stage` separates the views from the orders, because the shortest promise in the list taught us not to learn margins from views.

Each piece has a fallback, decided in advance. If a shop's tablet is offline and its queue is unknown, use its usual queue for the hour and add the margin for "queue unknown", measured from past outages. If the forest fails, serve group quantiles from a table built last night. If everything fails, show a fixed window per city and hour. The log records which path produced each window, so the on-time rate of each fallback is known too, and so that nobody computes the forest's margin from the fallback's windows.

There is one failure that no fallback covers. When a promise is requested twice within seconds, by a list and then a checkout, and one courier leaves the pool in between, both answers are right and they differ. The service keeps the last promise for the same view, shop and basket until `valid_until`, and repeats it unless the new end is more than five minutes later. That small memory, a few megabytes, prevents most of the complaints that begin with "it said 35 a second ago".

## Updating the window on the way

After ordering, the app re-estimates every 30 seconds with what it now knows: whether the food is ready, where the courier is, how fast they are moving. That sounds like a countdown, and it is the opposite of one.

### The last six minutes

Take an order that has been out for 45 minutes, knowing nothing else. The curve can answer: among orders that lasted at least this long, when did they arrive?

### Python
```python
def still_to_go(curve, now, q):
    """Minutes from now until a share q of the orders still waiting have arrived, or None."""
    minute = curve_quantile(curve, 1 - (1 - q) * still_waiting(curve, now))
    return None if minute is None else max(0, minute - now)
```

![Two curves against minutes already waited, from 0 to 65. The minutes still to wait until half have arrived fall from 33 to about 9 at minute 30 and then stay level between 6 and 7. The minutes until nine in ten have arrived fall from 50 and level off near 20. A dashed line shows a simple countdown from the first estimate, which reaches zero at minute 33.](08-still-to-go.svg)
<p align="center">Figure 12: What is left to wait, for orders that are still open. After half an hour it hardly shrinks.</p>

At the start, half of all orders arrive within 33 minutes. Of those still open at minute 45, half arrive within another 6.6 minutes. Of those still open at 50, within another 6.2; at 55, another 6.2; at 60, 6.1. The customer who reads "about 6 minutes" four times in a quarter of an hour concludes that the app is lying, and each of the four was correct when it was said. An order that is still open at minute 60 is not an ordinary order that has used up its time. It is one of the 3% for which something went wrong.

Two lessons for the design. Never count down from the first estimate, since the time left depends on everything that has not happened yet. And say what you know in place of a number that will not move: "still being baked" or "your courier is held up" is true for all of those fifteen minutes.

This is where the stages pay off. The clock alone says little, but an event says a lot. Once the food is picked up, baking and courier arrival are facts, and only the ride and handover remain uncertain, so a model of the *remaining* minutes, fed with the courier's position and speed, beats re-running the order-time model.

### Three rules

The raw estimate wobbles. Showing every wobble makes the app look unsure, and showing none makes it dishonest. Three rules make the window steady. Bad news is shown at once, as soon as the end moves 3 or more minutes later, because hiding it only makes it worse at the door. Good news waits: the end must be 5 or more minutes earlier on two updates in a row before the window moves, because an early estimate that snaps back costs trust. And the window never ends in the past: if the clock reaches the end, the window moves to the latest estimate whatever it says.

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

Without padding, the customer hears about the delay three times, at minutes 24, 28 and 32. With two minutes of padding, twice. The order arrives at minute 41, inside both windows.

![A chart of one order's trip over 42 minutes. Dots show the raw estimate of the window's end, wobbling down, then climbing while the courier is stopped between minutes 21 and 31, which is shaded. A stepped band shows the window displayed with a pad of 2, which drops once at minute 16 and rises in two steps. A mark at minute 41 shows the delivery, inside the band.](08-live-window.svg)
<p align="center">Figure 13: The displayed window moves in a few deliberate steps while the raw estimate wobbles. The shaded stretch is the ten-minute stop.</p>

### Choosing the thresholds by replay

Three, five, two and two came from a conversation. They can be checked, because the log has every raw estimate and every arrival, so any other settings can be replayed. The next listing does it on made-up trips, one in five of which is stopped on the way.

### Python
```python
def make_trips(count, seed=0):
    """Made-up trips as (minute delivered, [(minute, estimated start, estimated end), ...]).

    An estimate every two minutes, wide at first and narrower as facts come in. One trip in
    five is stopped once for 4 to 14 minutes, which no estimate sees coming."""
    rng, trips = random.Random(seed), []
    for _ in range(count):
        arrival = rng.gauss(34, 5)
        stop = rng.uniform(8, 30) if rng.random() < 0.2 else None
        length = rng.uniform(4, 14)
        done = arrival + (length if stop is not None and stop < arrival else 0)
        guesses, lean, now = [], rng.gauss(0, 4), 0
        while now < done:
            left = max(1.0, arrival + (min(now - stop, length) if stop is not None and now > stop
                                       else 0) - now)
            spread = 1 + 0.1 * left                           # what is still unknown
            lean = 0.8 * lean + rng.gauss(0, 0.6 * spread)    # errors last from one to the next
            middle = max(now + 1, now + left + lean)
            guesses.append((now, middle, middle + 1.3 * spread + 1.3))
            now += 2
        trips.append((done, guesses))
    return trips


def replay_updates(trips, warned=8, **settings):
    """What customers would have seen: (moves later for each 100 orders, moves earlier, share of
    orders delivered after the end that was on the screen `warned` minutes before)."""
    later = earlier = surprised = 0
    for done, guesses in trips:
        _, start, end = guesses[0]
        shown = WindowUpdater(start, end, **settings)
        seen = [(0, end)]
        for now, start, end in guesses[1:]:
            _, new_end = shown.update(now, start, end)
            later += new_end > seen[-1][1]
            earlier += new_end < seen[-1][1]
            seen.append((now, new_end))
        surprised += done > [end for now, end in seen if now <= max(0, done - warned)][-1]
    n = len(trips) / 100
    return later / n, earlier / n, surprised / len(trips)
```

A customer is *surprised* when the order arrives after the end that was on the screen eight minutes before. That is about the moment when people put their shoes on.

| Rule, 3,000 trips | Moves later per order | Moves earlier per order | Surprised |
| --- | --- | --- | --- |
| Never move until the end has passed | 0.15 | 0 | 15.8% |
| Show every estimate | 8.3 | 9.1 | 7.1% |
| The three rules, no pad | 1.06 | 0.73 | 6.3% |
| The same, `pad=2` | 0.93 | 0.88 | 5.7% |
| Bad news from 5 minutes, no pad | 0.56 | 0.64 | 9.0% |

Showing everything moves the window seventeen times for each order and still surprises more people than the three rules do, because half of its moves take back the warning it gave a moment ago. The pad buys a little on both counts and costs two minutes of width. The last row is the real choice: half as many interruptions, and three more surprised customers in a hundred. That is a matter for the people who answer the messages. The replay's part is to turn an argument about taste into a line of a table.

One assumption is hidden in this replay, and it is safer here than it was for the promise at checkout. The arrival does not depend on what the screen says. If customers start telephoning couriers when the window slips, it will.

## What the promise changes

A shorter promise brings in more orders, which makes the kitchen busier, which makes deliveries slower. The prediction affects what it predicts. So far every rule has been judged by replaying it on orders that came in under the fixed window. The made-up zone can do what a log cannot, and run the same 56 days again under each rule, with the same weather and the same people looking.

| Rule, live for 56 days | Orders a day | On time | Average delivery | Wet-lunch orders | Wet lunch on time |
| --- | --- | --- | --- | --- | --- |
| Fixed 30–45 | 739 | 84% | 34.6 min | 3,884 | 50% |
| Live-state table | 763 | 90% | 32.9 min | 3,574 | 95% |
| The table, 3 minutes later | 739 | 94% | 32.5 min | 3,472 | 98% |
| The table, 5 minutes earlier | 797 | 75% | 33.7 min | 3,758 | 82% |

Look at the second row. The honest table took *more* orders than the fixed window and delivered them *faster*. It is the same table that a replay had put at 87.6%.

The explanation is in the wet lunches. The fixed window told everyone "45 minutes" while the kitchens were drowning, and people kept ordering. The table said 54 on average, and 8% fewer ordered. The queue stayed short, so the ones who did order got their food sooner, and the couriers were back in time for the next hour. On dry afternoons the table said less than 45, and won more orders than it had turned away.

![Average minutes to deliver by hour of the day. In wet hours under the fixed window the line climbs from 36 at eleven to 50 at one o'clock and 48 at two. Under the live table it climbs only to 42 and is back at 37 by two. Two dashed lines for dry hours lie almost on top of each other between 30 and 36.](08-valve.svg)
<p align="center">Figure 14: The same wet days under two promises. An honest window at noon makes one o'clock quicker.</p>

An honest promise works as a valve. It says "come back later" at the moment when each further order hurts all the others, and nobody had to design that. It is also the reason why the valve must not be set by whoever is frightened of losing the next sale.

### What each minute is really worth

Now the price list from *What a promise is worth* can be tested on a system that answers back.

### Python
```python
def day_takings(rows, order_worth=8.0, late_cost=5.0):
    """Pounds a day for one zone: what delivered orders leave, less what late ones cost."""
    orders = orders_of(rows)
    delivered = [o for o in orders if o["minutes"] is not None]
    late = sum(o["truth"] > o["window"][1] for o in orders)
    return (order_worth * len(delivered) - late_cost * late) / len({o["day"] for o in orders})
```

![Takings of one zone a day against minutes added to the promise. From £4,321 at eight minutes shorter, with 59 per cent on time, the line climbs steeply to £5,484 at zero with 90 per cent, reaches a broad top near £5,540 at two to four minutes longer with 94 to 96 per cent, and declines gently to £5,183 at twelve minutes longer. A dashed line marks £4,967 for the fixed window.](08-takings.svg)
<p align="center">Figure 15: The whole trade in one curve, with the share on time at each point. The top is broad, and a little to the right of where the static sum put it.</p>

Anywhere between the plain table and six minutes more, the takings stay within about 1% of the best, while the share on time runs from 90% to 97%. The static calculation charged £0.10 for every added minute. In a busy kitchen part of that money comes back, since the order that was lost would have slowed down the others. So the best target is higher than the price list said, near 94%. When a valley is this flat, take the end of it that is kinder to people. The team moved its target from 90% to 93% after seeing this chart, in the second quarter, and nobody at the depot asked them to move it back.

Going the other way is steep. Five minutes shorter wins 34 orders a day and loses £500.

### Testing a change that affects everybody

Marketing asks for exactly that: every window five minutes shorter. Suppose we test it properly, with half of the customers chosen at random. Those extra orders join the same kitchen queues and wait for the same couriers as everyone else, so deliveries slow down for *both* groups. The comparison between groups sees the extra orders and hides the slowdown, because the control group suffers it too. At full launch there is no control group to share it with.

The remedy is to split time instead of people. For each zone and each stretch of time, a hash of the zone, the time and a test name picks one version for everybody, in the same spirit as the rollout hash in Chapter 6. Chapter 5 built such a *switchback* for a ferry's loading ramp. The new question here is how long a stretch has to be.

### Python
```python
def mixed(old, new, side):
    """A rule that asks side(row) which of two rules a look belongs to."""
    return lambda row: (new if side(row) else old)(row)


def by_customer(row):
    return coin("customer", row["zone"], row["day"], row["now"])


def by_hour(row):
    return coin("hour", row["zone"], row["day"], row["hour"])


def by_shift(row):
    """Morning until 11:00, lunch until 15:00, and the rest of the day."""
    return coin("shift", row["zone"], row["day"], (row["hour"] >= 11) + (row["hour"] >= 15))


def by_day(row):
    return coin("day", row["zone"], row["day"])


def effect(rows, side, skip=0):
    """New minus old, leaving out the first `skip` minutes of each hour: (share of looks that
    become orders, mean minutes to deliver)."""
    sides = [[], []]
    for row in rows:
        if row["now"] % 60 >= skip:
            sides[side(row)].append(row)
    bought = [len(orders_of(part)) / len(part) for part in sides]
    minutes = [sum(o["truth"] for o in orders_of(part)) / len(orders_of(part)) for part in sides]
    return bought[1] - bought[0], minutes[1] - minutes[0]
```

Forty zones, two weeks each. Launched everywhere, the change makes deliveries 0.91 minutes slower on average. This is what the designs report.

| Design | Measured slowdown | Typical error of one zone's fortnight |
| --- | --- | --- |
| Half of the customers | 0.00 min | 0.2 min |
| Alternate hours | 0.63 min | 1.0 min |
| Hours, leaving out the first 20 minutes | 0.80 min | 1.1 min |
| Three shifts a day | 1.16 min | 1.5 min |
| Whole days | 0.98 min | 1.4 min |

![Five estimates of the change in delivery time with their ranges, against a band for the truth at 0.9 minutes. The customer split sits exactly at zero with a tiny range. Alternate hours sit at 0.6, hours without the first twenty minutes at 0.8, shifts at 1.2 and whole days at 1.0, each with a wide range.](08-designs.svg)
<p align="center">Figure 16: The most precise experiment is the wrong one. Its answer, no slowdown at all, comes with the narrowest range on the chart.</p>

The customer split is precise and useless. It would have reported a clean win: more orders, no slowdown. Hours see two thirds of the effect, because a kitchen that was flooded at 12:55 is still flooded at 13:10, whichever version is on. Cutting the first twenty minutes helps, and does not finish the job: a wet lunch takes longer than that to drain. Shifts and whole days have no visible bias left. They have seven times the noise of the customer split, and there is no way round that except more zones and more weeks.

So the plan is whole days, with zones in pairs so that each version gets the same mix of weekdays, for four weeks: 24 zones give 672 zone-days. It is slow. Before starting it, ask whether a replay already answers the question. If a shorter promise already does badly in a replay, which leaves out the crowding that it would cause, it will do worse still in the street.

### When dispatch starts to listen

The loop has a second turn if dispatch starts to use the estimate, for the seven minutes that couriers spend waiting in shops. Send each one a little later, aiming to arrive as the food comes out. That is a decision with its own two mistakes: too early wastes a courier's minutes, too late lets the bread go cold and the order run late. It needs a percentile of the *baking* time, with prices of its own, and a forest that keeps its orders can be asked for it.

But from that day the training data describes a world in which somebody acts on the forecast. An order with a gloomy forecast gets a courier early and arrives in good time, and the next model learns that its gloom was wrong. If that day comes, log which estimate dispatch used, and keep a small random share of orders dispatched without it, so that the next model can still learn how long deliveries take when nobody is acting on its forecast.

### Two orders on one bicycle

Dispatch has a wish of its own. If one courier takes two orders that go the same way, the zone needs fewer couriers. The trip is shared, and so is the uncertainty.

Say the food for the first is ready and the second needs six more minutes. The courier waits, and then drops the first after 9 minutes and the second after another 5. Alone, the first customer would have had bread 6 minutes sooner. The second is delivered 5 minutes after the first one's door. Whether that is acceptable depends on the *promises*, and on nothing else in the log. If the first has 12 minutes in hand before the end of its window, the shared trip costs nobody anything. If it has 4, it breaks a promise.

This is the second way in which the forecast becomes useful outside the app. For each open order, keep the *slack*: the promised end, minus the time by which nine in ten such orders would now arrive. Dispatch may use slack as it likes, and may never take an order below zero to save a trip. The rule needs no new model, because `still_to_go` with $q = 0.9$ is already the second half of the sum.

It has a price, and the loop collects it. When orders with much slack are used to fill trips, their arrivals creep towards the promised end. The early ones disappear, the lateness of the unlucky ones grows, and next month's 50th percentile is higher. The windows then start later, which is honest, and end later, which costs orders. So decide who owns the slack. Here, half of it belongs to dispatch and half stays with the customer, and "orders on this trip" is logged so that the model can tell a slow street from a shared bicycle.

## Watching it run

This model is luckier than most: its labels arrive within an hour. On-time rate per city and hour band can be measured almost live, so the main dashboard is outcomes, not proxies. The difficulty is smaller and easy to overlook. *Which* orders are in the rate that the screen shows at 12:40?

### Python
```python
def make_storm(seed=0):
    """Made-up orders of one city from 10:00 to 15:00, 20 a minute, as (placed, promised end,
    delivered), in minutes of the day. Around noon deliveries become 14 minutes slower."""
    rng, orders = random.Random(seed), []
    for minute in range(600, 900):
        for _ in range(20):
            placed = minute + rng.random()
            slow = 14 * min(1, max(0, (placed - 700) / 40))
            orders.append((placed, placed + 42, placed + max(12, rng.gauss(33 + slow, 7))))
    return orders


def board_at(orders, now, span=30, age=30):
    """What a screen can show at the minute `now`, from the last `span` minutes."""
    def share(yes, group):
        return sum(map(yes, group)) / len(group) if group else None

    def on_time(order):
        return order[2] <= order[1]
    recent = [o for o in orders if now - span < o[0] <= now]
    return {
        "ordered lately, finished": share(on_time, [o for o in recent if o[2] <= now]),
        "due lately": share(on_time, [o for o in orders if now - span < o[1] <= now]),
        "open at this age": share(lambda o: o[2] > o[0] + age,
                                  [o for o in orders if now - span < o[0] + age <= now]),
        "ordered lately, in the end": share(on_time, recent),      # nobody can know this yet
    }
```

A storm reaches one city around noon, and deliveries that took 33 minutes begin to take 47.

| At 12:40, over the last 30 minutes | Shown | What it says |
| --- | --- | --- |
| Orders placed lately that have been delivered: on time | 100% | All is well |
| Orders whose window ended lately: on time | 81% | Slightly poor |
| Orders placed 30 minutes ago: still open | 87%, usually 65% | Something is wrong |
| Orders placed lately: on time in the end | 27% | Nobody can know this yet |

![Four lines from 11:30 to 14:00. Recently placed and already finished orders are on time at 100 per cent until the line ends at 12:42. The share on time by due time stays near 90 per cent and falls between 12:30 and 13:20 to 23. The share still open at 30 minutes rises from about two thirds to nearly all between 12:15 and 13:00. A dashed line, the eventual fate of orders placed lately, falls between 12:00 and 12:40.](08-storm-board.svg)
<p align="center">Figure 17: One storm, four ways to look at it. The dashed line is what customers are living through.</p>

The first row is the natural query, "orders of the last half hour, delivered, share on time", and it is always 100%. An order placed in the last half hour and already delivered was a quick one. The slow ones are still on the road and are not in the sum.

The second row counts an order when its window *ends*. At that moment its verdict is known for certain, whether it has arrived or not, so nothing is missing and nothing has to wait. That is the right definition for the record. It is also 42 minutes old by nature: it shows how orders did that were promised before the storm.

The third row asks about speed instead of success. Every order can be asked at minute 30 whether it is still open, and on an ordinary day two thirds are. By 12:40 it has moved by 22 points and the second row by 9. With the limits in the next table it wakes somebody at 12:33, whereas the due-time rate, which has to stay low for two hours before anybody trusts it, would call at half past two. Earlier still are the stages, since a queue that doubles is visible at once. Use the due-time rate for the target and the reports, and the still-open rate for the alarm.

| Watch | Why | Alarm |
| --- | --- | --- |
| On time by due time, city and hour band | The promise itself | Below 85% for two hours running |
| Still open at 30 minutes, by zone | The earliest honest sign of trouble | 15 points above the usual for the hour |
| Margins per segment, both directions | The model drifting under the safety net | Any margin that moves by 3 minutes in a week |
| Cancellations per 100 orders | Orders that leave the other measures | A third above the usual |
| Freshness of queue and courier state | Stale live state looks plausible | Older than 2 minutes |

When on-time drops sharply, the cause is usually outside the model, and the table of failures is worth writing before launch.

| Failure | What happens | Response |
| --- | --- | --- |
| Shop tablet offline | Queue unknown, ready taps missing | Usual queue plus the measured margin; alert the shop |
| Courier positions delayed | Updates freeze, couriers look free | Fall back to time-based estimates; widen |
| Storm or a big match | Every stage slows at once | The live facts lengthen new promises within minutes; operations can pause orders in a zone |
| A new product baked to order | Long, unfamiliar preparation | Item-level preparation time as a feature; until learned, a manual extra |
| Travel-time grid not refreshed | Times from before a road closure | Check its age with every request; use the last good copy plus a margin |

## Tests that belong to a promise

Chapter 6 lists the tests that any prediction service needs. A promise adds some of its own, because there are things that must be true of *every* window, whatever the model thinks. They need no labels and no judgement, so they can run on each new model before it sees a customer, on a few thousand logged requests.

| Must always be true | What it catches |
| --- | --- |
| The 90% time is never before the 50% time | Two models that cross, a swapped pair of columns |
| One more order in the kitchen never makes the promise much shorter | A model that learned "long queue means popular, quick shop" |
| The same request two seconds later gets the same window | Hidden randomness, a clock used as a feature |
| The displayed end is never earlier than the corrected 90% time | Rounding in the wrong direction |
| Adding a cancelled order to the history never makes the finish curve faster | A join that treats a cancellation as an arrival |
| Replaying yesterday's logged features gives yesterday's windows | A feature computed differently in training |

The second line says "much" on purpose. Trees move in steps, and a forest can shorten a promise by half a minute when the queue goes from six to seven, for no reason that anyone can see. Decide on an allowance, such as one minute, and look at every case beyond it. Usually it is a corner with few past orders, and a table of such corners is a good list of what to collect next.

The fifth line is worth trying by hand. Take the ten orders from the finish-curve table and add an eleventh that was cancelled at minute 30. Everything after that minute must stay the same or rise, because one more order is known to have lasted that long. If your pipeline's curve falls instead, it has counted the cancellation as a delivery, and you have found the most expensive bug in this chapter with a single row.

Then there is one test that needs patience. Keep a *golden day*: all requests and events of one ordinary Tuesday and of one wet Friday, frozen. Each new version of the service replays both, and a person looks at the ten windows that changed the most. It takes ten minutes. In a project like this one, more mistakes are found by reading ten strange windows than by any average over a million.

## Case: blood samples in two runs a day

A laboratory tests blood for farm vets. Vans bring samples from eight in the morning until six in the evening. The lab's letter to its customers says "results usually within the day", and the vets telephone all afternoon to ask which day. The manager asks for a model that predicts the hours. The laboratory and its numbers are made up.

The team starts where this chapter did, with an honest log. Four thousand samples, 2% of which are spoiled in the machine and never give a result. Of the 3,924 that do, half are ready within 4.3 hours and nine in ten within 7.6. "Within eight hours, nine times in ten" is ready to print. Then somebody draws the histogram.

![A histogram of hours from arrival to result with two separate humps. The first runs from 2 to 9 hours. Nothing at all falls between 10 and 19 hours. A small second hump lies between 19 and 26 hours and is labelled the next day. A line marks 90 per cent within 7.6 hours, at the right-hand edge of the first hump.](08-two-humps.svg)
<p align="center">Figure 18: Results arrive today or tomorrow, and never in between. A percentile near the gap tells you little about either.</p>

There is a hole more than nine hours wide. Raise the target from 91% to 92%, and the promise jumps from eight and a half hours to over nineteen. A quantile is a sensible promise when times are spread around a middle. Here the interesting question is which hump a sample will be in.

The cause is not mysterious. The machine for this test starts twice a day, at 11:00 and at 16:00, and each run takes two hours. A sample that arrives at 10:50 waits ten minutes, and one that arrives at 11:05 waits almost five hours. About 6% of results are doubtful, and those samples go into the next run.

### Python
```python
def make_samples(count=4000, seed=0, runs=(660, 960)):
    """Made-up blood samples as (minute of arrival, hours until the result, or None if spoiled).

    The machine for this test starts at 11:00 and 16:00, and takes two hours."""
    rng, rows = random.Random(seed), []
    for _ in range(count):
        arrived = 60 * (rng.triangular(8, 18, 10))
        day, run, tries = 0, None, 1 + (rng.random() < 0.06)          # a doubtful result is run again
        for _ in range(tries):
            clock = arrived if run is None else run + 1
            run = next((r for r in runs if r >= clock), None)
            if run is None:
                day, run = day + 1, runs[0]
        spoiled = rng.random() < 0.02
        rows.append((arrived, None if spoiled else (day * 1440 + run + 120 - arrived) / 60))
    return rows


def ready_by_clock(samples, since, until):
    """For samples arriving from `since` up to `until`: {clock hour of the result: share}.

    Hour 37 is 13:00 on the next day; None means that no result ever came."""
    group = [(a, h) for a, h in samples if since <= a < until]
    shares = {}
    for arrived, hours in group:
        hour = None if hours is None else round(arrived / 60 + hours, 2)
        shares[hour] = shares.get(hour, 0) + 1 / len(group)
    return shares
```

Ask the log for the *clock time* of the result, and for each group of arrivals the smear collapses to two or three moments.

| Sample arrives | Result by | Share | Otherwise |
| --- | --- | --- | --- |
| Before 11:00 | 13:00 the same day | 92% | 18:00, after a second run, 7%; never 1.5% |
| 11:00 to 16:00 | 18:00 the same day | 92% | 13:00 the next day, 6%; never 2% |
| After 16:00 | 13:00 the next day | 91% | 18:00 the next day, 6%; never 3% |

The row for "after 16:00" is the reason why the one-line promise was a bad idea. There are only 179 such samples in 4,000. Under "within eight hours, nine times in ten" all 173 of those that gave a result came late. The average was fine, and the vets who send their samples by the last van learned that the letter never applied to them.

So the promise is about a run, and it needs no model: *13:00 today, and if your sample has to be repeated we will tell you at 13:00 and you will have the result by 18:00.* The second half matters as much as the first. At 13:00 the lab knows which samples failed. A customer who hears nothing at 13:00 cannot tell "repeated" from "forgotten", and the telephone rings.

The spoiled samples need care. They look like the cancelled orders of the bakery: a start, and no end. But a cancelled order would have arrived if everybody had waited, and a spoiled sample never will. Give the log to `finish_curve` with spoiled samples as "not finished after 48 hours", and the curve falls to 2% and stays there; ask for the 99th percentile and it answers `None`. That is right. No number of hours makes 99% true, and the honest promise for those 2% is a different sentence: "we need another sample".

Now the best part, which no model would have found. If the timetable makes the wait, move the timetable. The same samples can be sent through other start times:

| Machine starts at | Half ready within | Nine in ten within | Next day |
| --- | --- | --- | --- |
| 11:00 and 16:00 | 4.3 h | 7.6 h | 8.0% |
| 11:30 and 16:00 | 4.1 h | 7.1 h | 7.6% |
| 11:00 and 17:00 | 4.7 h | 7.8 h | 4.9% |
| 11:30 and 17:00 | 4.5 h | 7.4 h | 4.5% |

Starting half an hour later in the morning catches 322 samples that had just missed the run. Starting an hour later in the afternoon nearly halves the number of vets who wait overnight. The cost is one technician who goes home at 19:00 instead of 18:00. That is a decision for the lab, and a prediction would only have helped to describe the old timetable more precisely.

*What this case adds.* Draw the times before you choose a way of promising them. When a queue, a bus or a machine with a timetable is in the middle, promise the departure and not the duration. And ask whether the wait that you are about to predict could be made shorter.

## Case: when will my boat be ready?

A yard of four people repairs wooden boats. Owners want to know when they can sail. The craftsman looks at the boat, says "ten days", and is proud of being honest. The yard keeps a notebook, and the last twenty jobs are in it, invented here: the guess, the days so far, and whether the job is finished.

There is no hope of a forest. Twenty rows will not teach a computer anything about rot. But two things can be had from them. The guess itself is an excellent feature, since a job guessed at 25 days does take longer than one guessed at 5. And the *ratio* of the true time to the guess can be pooled over all jobs, large and small.

### Python
```python
JOBS = [(5, 7, True), (10, 16, True), (3, 3, True), (8, 9, True), (15, 34, True), (4, 6, True),
        (12, 15, True), (20, 31, True), (6, 14, True), (10, 11, True), (5, 5, True), (25, 52, True),
        (7, 10, True), (3, 8, True), (14, 19, True), (9, 12, True), (30, 41, True),
        (10, 19, False), (6, 8, False), (18, 22, False)]     # guess, days so far, finished?


def times_the_guess(jobs):
    """The curve of days divided by the craftsman's guess, counting unfinished jobs properly."""
    return finish_curve([(days / guess, finished) for guess, days, finished in jobs])
```

Three jobs are still in the shed. One was guessed at 10 days and has taken 19 already. Leave it out because it is not finished, and you have dropped one of the slowest boats of the year, for the reason that ran through the whole chapter.

| Ratio of days to guess | Half of the jobs | Eight in ten | Nine in ten |
| --- | --- | --- | --- |
| Finished jobs only | 1.40 | 2.08 | 2.33 |
| With the three open jobs | 1.43 | 2.27 | 2.33 |

Two of the seventeen finished jobs were done within the guess. The craftsman is not a liar. He names the time that the job takes if nothing is found under the paint, and usually something is. So "ten days" means about two weeks as a middle, and 23 days as a promise that nine owners in ten will find kept.

With twenty jobs, how far can that be trusted? Use the argument from *How much history does a 90th percentile need?* The 18th of 20 values covers $18/21 = 86\%$ of future jobs on average, and one unusual winter can move it a long way. The yard writes "about three weeks" and not "23 days", since the second figure looks like knowledge that nobody has.

### Two promises instead of one

An owner who hears "two to three weeks" plans for two. The large uncertainty has a single cause, what is under the paint, and it disappears on the second day of the job. The yard therefore stops giving one promise. It gives a date for the *inspection*, which it controls and always keeps, and on that day it gives the date for the boat. The first promise is short and certain, and the second is made when most of the ignorance is gone.

Many slow services could do the same. If you are asked for a promise before the main fact is known, promise the day on which you will know it.

And when a job is running, look at what remains and not at what was said. `still_to_go` works on ratios as well as on minutes. Take a job guessed at 10 days that has already taken 15. Among past jobs that got this far, half needed another 7.7 days or fewer, and nine in ten another 11.7. The owner who telephones on day 15 should hear "probably next week, and almost certainly by day 27". "It should be any day now" is what the yard used to say, for three weeks.

### Five boats in the shed

One worker has five jobs waiting, each guessed at 10 days. The last owner asks for a date. Five times the 90% ratio gives $5 \times 23.3 \approx 117$ days, and that is too gloomy. For all five to go badly would be bad luck of a kind that hardly happens. Draw five ratios at random from the twenty jobs, average them, and repeat: the middle is 1.57 and nine in ten are below 1.9. So the promise is 95 days.

Note two things about those figures. The relative spread shrinks as jobs are added, because good and bad luck partly cancel. And the middle rose, from about 1.4 for one job to 1.57 for five: a sum is governed by the *average* ratio, and the average is pulled up by the few jobs that go very badly. A queue of five is not five typical jobs. It is five jobs, one of which has rot. If the ratios had a common cause, such as a wet spring in which no varnish dries, the cancelling would stop and the long figure would be closer to the truth. That is the lesson of the stages again: ask what the parts share.

*What this case adds.* With little data, borrow the expert's guess and learn only its error. Count the jobs that are still open. And split a promise at the point where the big unknown is resolved.

## Case: nine visits on a carer's round

A home-care service sends carers to people who need help with washing, dressing, meals or medicine. A round has nine visits. Each lasts about 30 minutes with 9 minutes of travel between them, and the planner writes the times in a letter: 7:30, 8:09, 8:48. The later visits run late, families complain, and the service asks for a model that predicts how long a visit takes. The round is made up.

The model would help a little. The problem is in the letter. Nine visits in a row are one delivery with nine doors, and whatever goes wrong at the second door is still wrong at the ninth.

### Python
```python
def run_round(gaps, seed=0, days=2000, length=30, travel=9, early=10):
    """Minutes late at each visit of a carer's round, for many made-up days.

    gaps holds the spare minutes planned before each visit. Nobody goes in more than `early`
    minutes before the planned time."""
    rng, late = random.Random(seed), [[] for _ in gaps]
    for _ in range(days):
        planned = clock = 0.0
        for i, gap in enumerate(gaps):
            if i:
                planned += length + travel + gap
                clock += length * rng.lognormvariate(0, 0.25) + travel * rng.lognormvariate(0, 0.3)
                if rng.random() < 0.05:
                    clock += rng.uniform(15, 40)              # somebody is unwell
                clock = max(clock, planned - early)
            late[i].append(clock - planned)
    return late
```

Visits here are usually close to half an hour, sometimes longer, and one in twenty meets somebody unwell and takes another 15 to 40 minutes. A carer who is early may go in up to 10 minutes before the planned time, and otherwise waits. The planned times use the typical visit and the typical trip, with no spare minutes.

![Lateness that nine rounds in ten stay under, for each of nine visits. Without spare time it climbs to 62 minutes at the ninth visit. With 3 spare minutes before each visit it climbs to 40. With 24 minutes after the fourth visit it drops to 16 at the fifth and climbs again to 42. With 24 minutes at the end it follows the first line up to the eighth visit and falls to 38 at the ninth.](08-round.svg)
<p align="center">Figure 19: Where 24 spare minutes go. The line without them climbs all day.</p>

By the ninth visit, one round in ten is more than an hour late. Two effects are at work. Delays add up along the round, because a carer who is late cannot give the time back. And the plan is wrong even on average: it adds *typical* times, and the average visit with its journey takes 2.8 minutes more than the typical one, because the bad cases are all on one side. That is the boatyard's queue again, five jobs of which one has rot. Over eight visits it makes more than twenty minutes, on a day when nothing remarkable happened.

The service can afford 24 spare minutes a day. Where should they go?

| 24 spare minutes | Visits within 15 minutes of the letter, on average | The worst-served visit | Lateness that nine in ten stay under, visit 9 |
| --- | --- | --- | --- |
| None | 65% | 41% | 62 min |
| At the end, before the last visit | 69% | 44% | 38 min |
| In one block, after the fourth visit | 80% | 63% | 42 min |
| Three minutes before every visit | 81% | 68% | 40 min |

Spare time at the end comes too late for everybody but the last. Spread evenly, it is best for the worst-served person, but the minutes are swallowed one at a time and the carer never notices having had them. One block after the fourth visit does almost as well on average, and it is also a break in which someone can drink a cup of tea. The service chose the block. The table shows that it gives up 5 points at the worst door, and the carers' reason was worth more than that.

The two mistakes have different prices at different doors. For a chat and a sandwich, 40 minutes late is a nuisance. For insulin before breakfast it is a medical matter, and being early is no better, because the meal has to follow the injection. So the visits with a clock go first in the round, or straight after the block, where the figure is lowest. This costs nothing, and does more for those people than any prediction.

The letter changes too. The same width for every visit is a false kind of fairness. The first visit gets a time, and the later ones get a window that grows with the place in the round and shrinks again after the block: 15 minutes for the second, 32 for the fourth, 16 for the fifth. At each door the carer's phone sends a message to the next two, by the rules of the live window: bad news at once.

One warning came from the carers, and it is the loop of this chapter in another dress. When rounds began to finish on time, the planning software reported "unused capacity" of 24 minutes, and a tenth visit was proposed. The spare minutes were in use every day. They were what the promise was made of. The service wrote them into the plan under their own name, with an owner, so that removing them would be a decision and not an optimisation.

*What this case adds.* Along a chain, uncertainty grows, so promises should too. Add up averages, not typical values. And give the slack a name, or somebody will spend it.

## Four incidents

These are invented, and assembled from ordinary mistakes. Each began with a number that looked good.

### The best week since launch

On a Monday the dashboard showed 97% on time for the week, four points better than ever. The team wrote a cheerful message. On Wednesday support asked why complaints had doubled.

A shop's tablets had been updated, and the events of cancelled orders no longer reached the log as cancellations. They arrived as orders with no delivery. The report joined orders to deliveries, so they vanished from it, and with them the slowest orders of each day. The number of orders in the report had fallen by 4%, and the chart showed only the rate.

The nightly job for the margins read the same table. It saw misses that were smaller than before, tightened every margin by up to four minutes, and the promises really did become worse. A reporting error had turned into a product error overnight, with nobody touching the model.

*What changed.* Every rate on the board is printed with its count, and an order that has been open for three hours is late, whatever its events say. The margins job compares the number of orders it reads with the number of orders placed, and refuses to publish if more than 2% are unaccounted for. No margin may move by more than 2 minutes a day without a person agreeing.

### The refund button

In spring, cancellations rose from 4% to 6%, and the on-time rate rose with them. The first was put down to a competitor. The second was put down to the model.

A support agent finally explained. A late order that was *delivered* earned the customer £3 and a long conversation. A late order that was *cancelled* could be closed in one click with a full refund, and the customer was usually happy to keep the bread, which was at the door by then. So agents cancelled late orders. Nobody had told them to, and nobody had told the data team. In the log those orders were "given up at minute 58" though the bread was at the door at minute 60.

Two things had been hidden. The on-time rate improved because late orders left it. And the cancelled orders no longer satisfied the condition of `finish_curve`: they were cancelled *because* they were about to arrive late, by someone who could see the courier's position.

*What changed.* A cancellation carries a reason and a person: customer, shop, support. An order closed by support after the promised end counts as late, and its finish time is taken from the courier's position. A new agent now spends an afternoon with the data team, because the people who press the buttons know what the columns mean.

### A tablet eleven minutes slow

One shop's queue feature showed zero orders waiting, all day, through the busiest Saturday of the year. Its promises were excellent and hopeless: 25 minutes for bread that took 50.

The tablet's clock had drifted. It stamped "accepted" with its own time, and the stream dropped events older than ten minutes, a rule added months before to protect the service from replays. So no order was ever accepted, and the queue stayed empty. The value was fresh, since it was recomputed every few seconds, and the freshness alarm watched only its age.

*What changed.* Events are stamped on arrival by the server as well, and the difference between the two clocks is a chart. A queue of zero in a shop that has taken five orders in the last quarter of an hour is treated as *unknown*, which has its own margin. It is a general rule for live features: check that they agree with each other, because a wrong value can be perfectly fresh. In the same sweep the team found four shops with *negative* baking times, which had been averaged into the usual speed for a year.

### Twenty minutes or it is free

For a birthday week, marketing announced "20 minutes or it is free" in one city. The model was not asked. The window shown was fixed at 20, and so few orders can be delivered in 20 minutes that nearly everybody ate for nothing.

The interesting damage came afterwards. The margins looked at the misses of the week against the promise that was *shown*, found many that were half an hour too short, and added 15 minutes to every window in that city from the Monday after. A margin is learned from four weeks, so one absurd week in four was enough to move it. Orders fell by a fifth. The margin stayed for three weeks and came down in the fourth, as the birthday left the rolling window.

*What changed.* The log keeps three numbers for each promise: what the model said, what the margin added, and what the customer was shown, with the name of the rule that made the difference. Margins are learned against the first. And any campaign that sets a promise by hand must say so in the log, so that its week can be left out, just like the week of a flood.

The four have a shape in common. In each one, a number that the system used to correct itself had quietly changed its meaning. A model that learns from its own results needs that number watched more closely than the model.

## People on both sides of the promise

A promise to a customer is an instruction to somebody else. The window that a stranger reads on a sofa becomes a deadline for a baker and for a person on a bicycle in the rain. The model never meets either of them, so the design has to.

### Couriers

The worst thing a delivery system can do with a good forecast is to turn it into a stopwatch. If the customer's end is shown to the courier in red, and lateness counts against the courier, then the 10% of orders that the promise *expects* to be late land every day on people who did nothing wrong. Most lateness is decided before the ride: in this zone the ride and the handover together are under half of a lunchtime order. And we already saw what happens to the data, in the spike of taps before the line.

So the rules here are plain. The courier's app shows the route and the order's notes, and no countdown. On-time figures are kept for zones, hours and shops, never for a courier. When the window slips, the message to the customer comes from the system and says why, so that nobody has to apologise at a door for a queue in a kitchen. And the ride time in the model is learned from trips that kept to the speed limit; a forecast trained on people hurrying makes hurrying the standard for the next year.

That last rule matters more than it looks. The model learns the 50th percentile of what couriers *did*. If they rode faster because the promise was tight, the next promise will be tighter. No one decided on it, and it goes only one way. Keep one number for it on the board, the ordinary riding speed on dry afternoons, and treat a steady rise as an alarm and not as progress.

Part of this is law in some places. The European Union's directive on platform work, Directive (EU) 2024/2831, asks digital labour platforms to tell people about automated monitoring and decision systems and the main parameters behind them, to have human beings oversee their effects, and to leave decisions that restrict, suspend or end somebody's account to a human being. It also says that such systems must not be used in a way that puts undue pressure on platform workers or otherwise puts their safety and their health at risk. Member states had until 2 December 2026 to write it into national law, and how far each has gone differs, so ask a lawyer about the country you work in. Whether a promise engine counts as such a system depends on what it is used for. The moment its output decides who gets the next order, assume that the answer is yes.

### Kitchens

The baker sees a queue, and the promise decides how long that queue gets. Give shops two things. The first is a *pause* button, which sets the next promises 15 minutes later for half an hour, without a telephone call. The second is a view of what the service believes: "you have 6 orders waiting and we are quoting 45 minutes". A baker who can see it will tell you when it is wrong, and is a better detector than any alarm. A shop that uses the button every week is worth a visit, because the cause is usually something that a visit can mend.

### Customers who are not average

The target of 90% is an average, and averages hide neighbourhoods. A district with steep hills, or far from any bakery, or whose blocks have broken intercoms, may be let down twice as often without anyone noticing, because its orders are few. So the slices include the area, and the rule of 85% in every slice applies to it.

There is a subtler way to be unfair while every slice is at 90%. A place with poor data gets a wide, cautious window. The promise is kept, the window is ugly, people order less, and there is even less data. Look at the *average end* by area at equal distance. If one district is quoted six minutes more than another for the same trip, find the reason before it becomes the reason that nobody orders there.

And some people need the truth more than the average customer does. Somebody who takes time to reach the door, or who arranges for a neighbour to be there, needs the window more than the speed. One line in the settings, "tell me when it leaves the shop", helps them more than two minutes off the average. A promise that can be read aloud by a phone, in words and with a clock time, costs nothing.

### Say it plainly

"25–35 min" does not say that it is kept nine times in ten. Most people read a window as a guarantee, and are wrong once in ten orders. The app says it in the help page and in the message after a late order: *we aim for nine in ten, this was one of the others, and here is £3.* Teams worry that the sentence will encourage complaints. It is what makes a missed promise a known risk instead of a lie, and support can point to it.

### Explaining one window

Sooner or later somebody asks about *one* promise. A customer writes: "My neighbour was quoted 35 minutes and I was quoted 50, for the same loaf." The support agent needs an answer in a minute, and "the model decided" is not one.

A forest that keeps its orders has a pleasant property here. Its answer is a list of real past orders, so the explanation is the list. The service stores the identifiers of the crowd's largest groups with the promise, and the support screen turns them into a sentence:

```text
promise p-d4471e, made at 12:09: 12:40 to 13:00
based on 412 past orders most like this one
  no courier free nearby      in 9 of 10 of them
  6 or more orders waiting    in 7 of 10
  1.5 to 2.5 km               in 9 of 10
half had arrived after 34 minutes, nine in ten after 49
neighbour's promise p-c1f877, made 14 minutes earlier: 3 couriers were free
```

The figures in that screen are illustrative. The last line is the one that settles the letter. Between the two requests the couriers had gone, and nothing about the customer entered into it.

Two cautions. The list shows what similar orders had in common, and not what *caused* the time, so the sentence should say "orders like yours" and never "because". And the crowd consists of other people's orders. Show counts and shares, with nothing that identifies an address, and show nothing at all when the crowd holds fewer than 20 different buildings.

It is worth reading twenty such screens a week even if nobody complains. Pick ten orders that missed by the most, and ten that arrived long before their window. In both lists the crowd will sometimes be plainly wrong, a wedding cake among rye loaves, and that is how the next useful fact is found. The team found "baked to order" in this way. It had been a note in the item's description, and with the number of items it became the most useful thing to know after the distance.

## The card, the plan and the review

### One card for the promise

Everything that a new colleague has to know about the promise fits on one card. It is kept next to the code, and a change to any line needs the owner's agreement.

| | |
| --- | --- |
| Promise | The window at checkout, by clock time, recorded with an identifier |
| Kept means | Handed over by the end of the window, by position and not by tap; cancelled after the end counts as late |
| Target | 93% overall, never below 85% in a slice with 200 orders |
| Why this target | A late order costs about £5, a minute £0.11; takings are flat from 90% to 97% |
| Slices | City, kind of basket, hour band, weather, area, place in the shop list |
| Learned from | Orders, never views; cancelled ones as "at least this long"; not from campaign weeks |
| Margins | Hourly, rolling four weeks, against the end as displayed; at most 2 minutes of change a day |
| Fallbacks | Last night's group quantiles, then a fixed window for the city and hour |
| Not used | Who the customer is, who the courier is, the promise shown before |
| Looked at by | The delivery team each morning; the area and courier-speed charts monthly |
| Would make us stop | A slice under 80% for three days, or riding speed up by 5% in a quarter |

The last line is the least common on such cards and the most useful. A condition for stopping is easy to agree on when nothing is wrong.

### A plan in ten weeks

| Weeks | What is built | How we know it is done |
| --- | --- | --- |
| 1 | The log: every window shown, with its inputs, and an honest label for each order | 98% of orders have a handover time from positions, or a reason why not |
| 2 | The finish curve by zone, hour and weather; the report with slices | The first true on-time rate of the fixed window, with cancelled orders in it |
| 3 | Shop-and-hour quantiles live in one city | Beats the fixed window in a replay and in two weeks of whole days |
| 4–5 | Live queue and courier counts, stamped by the server | Replayed features equal the logged ones for 99.9% of requests |
| 6 | Live-state table live | The wet-lunch slice is above 85% |
| 7–8 | Forest and margins in shadow | Quantile loss at least 10% below the table's; margins within 2 minutes of zero |
| 9 | Forest live by zone and whole days | No slice worse, no fallback used for more than 1% of requests |
| 10 | Live updates by the three rules; the monthly nudge | Surprised customers under 7% |

The model arrives in week 7. That order is deliberate. After week 3 the business has a better promise than before, after week 6 it has most of the gain, and if the project is stopped in any of those weeks it leaves something that works. In the ladder table, the step from the fixed window to the live table cut the quantile loss by about 40% of its value, and the forest with its margins took off another 16% of what remained. When a deadline moves, it is weeks 7 to 9 that should move with it.

### Questions for a design review

A reviewer who has only half an hour can find most of the trouble with these.

1. Show me the row for an order that never arrived. What does it say in the training table, and what does it say in the report?
2. If every courier tapped five minutes early tomorrow, which chart would move?
3. The promise is on time for 93%. For whom is it on time for less than 85%?
4. What was the margin a month ago, and what is it today?
5. Two requests a minute apart gave different windows. Can you tell me why, from the log alone?
6. What would happen to the kitchens if the promise were five minutes shorter? How do you know, if not from a split of customers?
7. The queue feature says zero. How would you know that it is wrong?
8. Who can change the target, and who finds out when they do?

A team that answers the first and the fourth without opening a laptop is usually in good order.

## From one city to many

| Stage | Size | What changes |
| --- | --- | --- |
| Day one | 1 city, 10 shops, a few hundred orders a day | A fixed window per shop and hour, set by hand from a spreadsheet; log every event |
| Growing | 3 cities, 120 shops | Group quantiles, the live-state table, then the forest; margins per segment |
| Large | 20 cities, 2,000 shops | Stage models for live updates; margins and monitoring per city; the travel grid split by city across machines |

What does not change is the contract with the customer: a window, judged by whether the order arrived by its end. Keeping that stable lets every rule, from the spreadsheet to the trees, be compared on the same terms.

A shared model across cities usually beats one per city, because small cities borrow from large ones; the margins then settle each city's own habits. A new city starts with its nearest relative's margins and a pad, and earns its own as orders arrive, by the same backoff as a new shop.

Three things do *not* carry over by themselves. The price of a minute is local, since it depends on what else can be had for lunch, so the nudge has to run in each market. The bad weather is local: rain slows one city, heat or ice another, and a model that has never seen snow will treat its first day of it as a quiet one, because so few people order. Give each new city a list of "days unlike any in the training data", and widen on those days by hand until there are some. And the meaning of a tap is local, because it follows how people are paid. Draw the chart of taps around the promised end in the first month of every new city, before trusting a single label from it.

What stays the same is small, and it is the part worth putting in a shared library: how a cancelled order is stored, how "on time" is counted, how a margin is computed, and the three rules for moving a window.

## Common mistakes

- Promising the average, which is broken about half the time.
- Dropping the orders that never arrived, or recording them as arriving when they were given up.
- Adding the 90th percentiles of the stages, or drawing the stages independently across wet and dry days.
- Setting a target from a price per late order, without noticing that it recommends letting down the hardest streets.
- Reading the price of a minute off the log, where hungry people see long windows.
- Learning margins from every shop viewed instead of the ones chosen.
- Correcting the end of the window before rounding, and judging it after.
- Counting on time among orders "placed and delivered in the last half hour".
- Splitting customers to test a change that slows down everybody.
- Judging a courier by a promise that was made before the courier was chosen.

## A mock interview

A different promise, on another scale of time. The country and its figures are invented. Read the interviewer's lines and answer them yourself before going on.

**Interviewer:** You work for a passport office. People who apply for a renewal want to know how long it will take. Design something that tells them.

**Candidate:** Before the design, what does somebody do with the answer?

**Interviewer:** They decide whether they can book a holiday. Or whether to pay for the express service.

**Candidate:** Then the two mistakes are very different. If we say five weeks and it takes seven, a family loses its flights. If we say seven and it takes five, the passport lies in a drawer. I'd promise something that is kept more often than nine times in ten. Let me say 95% for now, and come back to it. What do people see today?

**Interviewer:** A web page that says "allow three weeks". It hasn't changed for four years.

**Candidate:** How many applications are there, and how many are open at the moment?

**Interviewer:** About 12,000 a week in winter. There are 60,000 open today.

**Candidate:** And the office finishes about as many as arrive?

**Interviewer:** In winter, yes, about 12,000 a week.

**Candidate:** Then I can check the page before building anything. In a steady system, the average time in it is the number open divided by the number finished in a week: $60{,}000 / 12{,}000 = 5$ weeks. The page can't be right about the average, let alone about 95% of people.

**Interviewer:** The manager says that the average for applications sent in last month was two and a half weeks.

**Candidate:** For those that have been *finished*, I expect. Applications from last month that are already done are the quick ones, and the slow ones are still on somebody's desk. I'd keep the open ones in the data as "at least this many days", and compute the share still waiting for each number of days. It's the same calculation that is used for patients in a medical study. For last month the curve would stop at about four weeks with many still open, and I'd say so instead of filling in the rest.

**Interviewer:** If the curve for recent applications stops at four weeks, how do you ever promise seven?

**Candidate:** Not from recent applications alone. There are two sources, and I'd combine them. Older applications tell me about the later weeks, but they ran under older conditions. The present queue tells me about the conditions now. Most of the time isn't work, it's waiting: somebody looks at an application for perhaps twenty minutes in five weeks. So the best single fact is how many applications are ahead of you, divided by how many are finished in a week.

**Interviewer:** So do you need machine learning at all?

**Candidate:** Not for the first version. I'd publish the queue divided by the speed, plus a margin that is learned from how wrong that sum has been. A table by type of application would come next. I expect the first renewal of a child's passport to be slower than an adult's, and anything that needs a letter to the applicant to be much slower.

**Interviewer:** Letters are interesting. When we write to someone for a missing photograph, the clock stops until they answer.

**Candidate:** In your log, or in the applicant's life?

**Interviewer:** Ha. In our log.

**Candidate:** Then the log measures the office and not the promise. The applicant counts from the day of posting to the day the passport arrives. I'd keep both: total time for the promise, and the time that is on our side, to manage the office. And I'd split the promise. We know within a few days whether the papers are complete. So say one thing on the first day, "most people have it within seven weeks if nothing is missing", and a firmer one after the check, when the main unknown is gone.

**Interviewer:** Some applications never finish. People withdraw, or they are refused, or they switch to express.

**Candidate:** Three different things. A refusal is an outcome, and it has its own time, so I'd give it its own curve and not mix it with passports. Someone who withdraws because they've changed their travel plans would have got a passport if they had waited, so that's a "lasted at least this long". Switching to express is the difficult one. Those people switch because they fear that they'll be late, and they may have been told something about their case. So their prospects are worse than those of the people who stay, and the curve will be a little too optimistic. I'd measure how many there are before worrying. If it is 2%, I'd note it. If it is 15%, I'd compute the curve for applications with and without a letter sent, because that is probably what they were reacting to.

**Interviewer:** Now it's March. Everybody applies for the summer. What happens to your promise?

**Candidate:** Let me put numbers on it. Say arrivals go to 18,000 a week for six weeks, and overtime brings the office to 13,000. The queue grows by 5,000 a week, so after six weeks there are 90,000 open, and 90,000 over 13,000 is almost seven weeks. A person who applies in the first week of March and a person who applies in mid-April face different queues. The history of last month doesn't contain that, so a model trained on recent months will be late all spring in the same direction. The queue sum sees it coming, because it looks at the applications that have already arrived.

**Interviewer:** Could you forecast the peak itself?

**Candidate:** Roughly, from earlier years and school holidays. I'd use it for staffing first, because that's where it does most good. For the promise it matters less: someone who applies today stands behind the people who are already in the queue, as long as the office works in order of arrival. Does it?

**Interviewer:** Mostly. Urgent cases jump ahead.

**Candidate:** Then every express application adds a little to everybody else's wait, and that should be in the sum. If 10% of the capacity goes to express, the ordinary queue moves at 11,700 a week and not 13,000, and seven weeks becomes nearly eight.

**Interviewer:** You publish "allow eight weeks". What do people do?

**Candidate:** The promise changes the thing it predicts, in two ways. Some people apply earlier, which moves the peak forward and flattens it, and that's welcome. Others are frightened, apply now for a trip in two years, or pay for express. That makes the queue longer, for a while. I'd watch the arrivals in the two weeks after each change of the page, and I'd change the page by whole weeks and not every day, so that people can plan and I can see an effect.

**Interviewer:** How would you test the new page? Half of the visitors?

**Candidate:** Half of the visitors would tell me whether they understand it, for instance whether fewer of them telephone. It can't tell me what the page does to the queue, because there is only one queue and both halves stand in it. For that I'd compare weeks before and after, or offices if they have separate queues, and I'd accept that the answer is rough.

**Interviewer:** How do you know that you are keeping the promise?

**Candidate:** By the week in which it falls due, and not by the week of application or of finishing. Of the applications whose eighth week ended last week, what share had a passport by then? Every one of them has a definite answer. The drawback is that it speaks about promises made eight weeks ago. So beside it I'd put an early measure, the share still open at two weeks and at four, and the queue sum every morning.

**Interviewer:** The minister likes "nine out of ten within three weeks" better.

**Candidate:** It can be made true, by staffing or by sending difficult cases to a separate track. It can't be made true by a web page. I'd show the minister what each target costs: the number of people a week who'd miss a trip at eight weeks, at six and at three. And I'd warn about one thing. If the office is judged by "within three weeks", people will learn that an application at day 22 is already lost, and will take up a fresh one first. The late ones would then become very late. So I'd report the 99th percentile next to the target.

**Interviewer:** Which facts about the applicant would you use?

**Candidate:** The type of application, whether it is complete, the office and the date. I'd leave out nationality at birth, and names. If applications from some group take longer, that is a finding for the office to explain and mend. It isn't something to build into a longer promise, where nobody would ever see it. I'd check for it in the slices every quarter.

**Interviewer:** Last question. What is the first thing you'd do on Monday?

**Candidate:** Draw one picture: the share still waiting against weeks since posting, with the open applications in it, for the ones sent in last autumn. I'd bring it to the manager with the page that says three weeks. I expect the conversation after that to be short.

### What the interviewer wrote down

*Good.* Asked what people do with the answer and priced the two mistakes before naming a method. Checked the published figure with one division. Saw at once that the average of finished applications is made of quick ones. Separated three reasons for not finishing, and knew which one spoils the curve. Counted by due date.

*Could be better.* Took 95% without going back to it. A sentence about the price of an extra week, in express fees and lost trips, would have closed that. Did not ask what happens when an application is lost, which the applicant would have mentioned first.

*Would like to have heard.* That the promise can also be written into the acknowledgement letter with a date, so that every applicant can see whether it was kept.

## Follow-up questions

**"Why not predict the average and add ten minutes?"** Because the spread is not the same everywhere. A quiet shop around the corner might need 4 extra minutes, and a busy one across town at rush hour 20. A fixed margin breaks the promise in exactly the places customers care about, and wastes width in the others. In this chapter's zone, median plus ten was on time for 80% of all orders and 48% at wet lunches.

**"How do you handle cancelled orders in training?"** As deliveries that took at least until the moment of cancellation. Dropping them removes the slowest orders, and the model learns that deliveries are faster than they are. A forest can keep them in its leaves and compute the finish curve there. For a boosted tree, use stand-in times drawn from similar orders that lasted longer.

**"What if the cancellations are not independent of the remaining time?"** Then the curve is biased, in a direction you can name: people who see that it will take long leave first, so it looks too fast. Compute it separately for groups that looked alike to the customer. Then ask how bad it could be: treat every cancelled order as if it had taken twice as long, and see whether the promise moves by one minute or by ten.

**"The 90% model is on target overall but late at rainy lunches. What do you do?"** First check that it is the slice and not an impression. Then look whether the features see what makes those orders slow: rain intensity, courier ratio, queue. Then add a margin per segment. Longer term, give the rare slice more weight in training.

**"Couriers tap 'delivered' early to look fast. How do you find out?"** Plot the taps by minute around the promised end, and the same for the moment when the courier's position left the address. A step in the first that is missing in the second is the evidence. Take the label from the position, and find out who has started to judge people by the tap.

**"Your on-time rate is 90%. Is that good?"** It depends on three numbers that are not in the question. How long are the windows? What is the worst slice? And what happened to the orders that never arrived? A rate of 90% with an end of 60 minutes, or with cancelled orders left out, may be worse than the fixed window that it replaced.

**"Why is your margin computed on orders and not on all estimates?"** Because people choose. The shop with the most flattering error is ordered from most, so the errors on orders are not the errors on estimates. With fifteen shops and an error of 3 minutes, the difference is ten points of on-time rate.

**"How many recent orders do you need for a margin?"** With 100, the chance that the true rate is below 85% is about 5%; with 200, it is 1.5%; with 1,000 it is negligible. Below nine there is no margin that guarantees 90%, and the segment should borrow from a wider one.

**"Does the conformal guarantee hold during a storm?"** No. It assumes that the next order is like the recent ones. The features carry most of a storm, because the queue and the couriers show it, and the margin only corrects what is left. If storms matter, keep a margin for them, learned from past storms, and switch by the weather and not by the errors, which arrive too late.

**"Should the margin be learned by the hour or by the month?"** The window for learning is a compromise between noise and age. Four weeks hold enough orders for small segments and forget a change within a month. Recomputing hourly is cheap and is not the same as learning from one hour.

**"What do you show when the estimate is '33 to 34 minutes'?"** A window at least ten minutes wide. The model may be that sure about the middle of the crowd, but the taps, the clock and the lift are not that exact, and people read a one-minute window as a boast.

**"The customer has waited 50 minutes and the promise was 45. What now?"** Do not show the old end, and do not count down. Give the new estimate from orders that had also lasted 50 minutes: half arrive within another 6, nine in ten within 20. Say what is known about the cause, offer the credit without being asked, and offer to cancel. The last one feels wrong commercially and saves the customer.

**"Marketing wants shorter windows. Convince them with one chart."** Takings against the minutes added to or taken from the promise. The curve is flat to the right of today's setting and falls off a cliff to the left. Five minutes shorter wins 34 orders a day in a zone and loses £500.

**"Why do more people order when the promise gets more honest?"** Because on most hours the honest promise is shorter than the fixed one was. At wet lunches it is longer and fewer order, which keeps the kitchens quick for everyone who does. Total orders rose by 3% and the average delivery fell by 1.7 minutes.

**"Why can't you use an ordinary A/B test?"** Both groups share the kitchens and the couriers. A version that brings in more orders slows down the control group as well, and the difference between the groups shows no harm. Change whole zones for whole days, and compare days.

**"Your switchback changes every hour. Is that short enough?"** It is too short. A queue built under one version is inherited by the next. In the made-up zone, alternating hours saw about two thirds of the true slowdown. Leaving out the first minutes after each change helps, and whole days remove the problem at the price of more noise.

**"Would you predict stages or the total?"** The total for the promise, because the model can see what the stages share and adding up percentiles is wrong. The stages for updates on the way, when some of them are finished, and for telling a slow kitchen from a slow courier.

**"How do you add scheduled orders?"** They turn the question round. The time is fixed, and the question is whether to accept it. For each slot, estimate how many orders the kitchen and couriers can finish by its end with 95% certainty, and close the slot when that number is reached. The same forecast of ready times then tells the kitchen when to start.

**"What if the forest is down?"** The service answers from last night's table of group quantiles, and the log says so. In the replay that costs little on ordinary orders and thirteen points on large baskets, which the table cannot see. If the live state is down as well, the service uses the shop and the hour. The last resort is a fixed window, chosen per city and hour so that it is kept nine times in ten, and therefore ugly.

**"How do you stop the promise from making couriers ride too fast?"** By not telling them. The courier sees a route and no countdown, no figure is kept per courier, and the riding speed on dry afternoons is a chart with an alarm on it. If speed rises while nothing else has changed, the promise is too tight, and it is the promise that gets corrected.

## Try it

1. A new shop has no history. What do you show?
2. The courier stops for ten minutes. How should the app update the window without jumping around?
3. Using the eight orders worked by hand earlier, what would the on-time rate be if every window's end were 3 minutes later?
4. A segment's last 20 misses include its two largest at 11 and 14 minutes. What margin does `safety_margin` give for a target of 0.9?
5. Six orders: arrivals at minutes 20, 25, 35 and 40, and cancellations at 22 and 30. Draw the finish curve by hand. When have half arrived? What does dropping the two cancelled orders say?
6. A city's busiest hour brings 900 orders, and each takes 28 minutes of a courier's time. How many couriers are busy? What happens with 300?
7. A late order costs £6 whatever the delay, and a promised minute costs £0.15. How crowded must the next minute be for it to be worth adding? For bell-shaped times around 40 minutes with a spread of 10, about where does the promise end?
8. Two shops both take 30 minutes. Each estimate is wrong by 4 minutes, too short or too long with equal chance, independently. A customer picks the shorter estimate, and picks at random when they are equal. By how much is the chosen estimate wrong on average?
9. You nudge 10% of looks by five minutes. A zone has 2,000 looks a day, and half become orders. What is the standard error of the slope after a week? How many days until it is 0.001?
10. At 12:40 a screen looks at the last 30 minutes. Four orders, each promised in 42 minutes: placed 11:50, delivered 12:28; placed 11:55, delivered 12:45; placed 12:15, delivered 12:38; placed 12:20, still open. Which of them count in "due lately" and in "placed lately and delivered", and what does each rate say?
11. A window of 20–30 is on the screen, with the default thresholds and `pad=1`. Estimates arrive: at minute 4, 22–31; at 6, 17–25; at 8, 16–24; at 10, 19–28. What is shown after each?
12. A telephone company sends engineers to homes and promises "between 8:00 and 18:00". It is kept 99% of the time. Criticise the promise and improve it without a better forecast.
13. In the made-up zone, change the hazard of cancelling after the promised end from 0.04 to 0.10 a minute. What do you expect to happen to the three ways of computing the 90% time?
14. A whole-day switchback has a typical error of 1.4 minutes for one zone's fortnight. With 24 zones and four weeks, how small a slowdown can you see?

## Worked answers

**1.** Use the backoff: the most specific group with enough orders, which for a new shop is the city at that hour, plus the new-shop margin. Show it like any other window. As orders arrive, the shop moves to its own history and, through its queue and speed features, the trees learn its pace. If the city has no history either, a new city on its first day, use a fixed window from the most similar city, widened, and measure it from the first order.

**2.** Re-estimate the remaining time from the courier's position and speed every 30 seconds, but show changes by rule: move the window later at once when the end slips by 3 minutes or more, adding a small pad so that the next slip does not need another message; move it earlier only when two updates in a row agree; never show an end in the past. For a stop as long as ten minutes, tell the customer why, "your courier is delayed", once, rather than letting the time creep.

**3.** Order 2, at 37 against a new end of 38, becomes on time. Order 7, at 56 against 53, is still late by 3. So seven of eight, 87.5%, and the average width grows to 14.875 minutes.

**4.** With 20 misses, the index is $\lceil 0.9 \times 21 \rceil - 1 = 19 - 1 = 18$, the 19th smallest, which is the second largest: 11 minutes. With 20 orders, the margin covers all but the single worst.

**5.** At minute 20 six are watched and one arrives: $5/6 = 0.83$. At 25 four are left, since one was cancelled at 22: $0.83 \times 3/4 = 0.63$. At 35 two are left: $0.31$. At 40 the last arrives: 0. The curve first falls to a half or less at minute 35. With the cancelled orders dropped, two of four have arrived by minute 25, so the pipeline that drops them is ten minutes too optimistic.

**6.** $900 \times 28 / 60 = 420$. Three hundred couriers can carry $300 \times 60 / 28 = 643$ orders in the hour. The other 257 wait, and since they are still there when the next hour begins, the delay outlasts the rush. The promise has to grow while the queue does, and an honest one will also send some of the 257 elsewhere.

**7.** The next minute is worth adding while more than $0.15/6 = 2.5\%$ of orders arrive in it. A bell curve with a spread of 10 has a height of about 4% a minute at its middle, and falls to 2.5% a little less than one spread above it, near minute 50. About 83% of orders beat that. `cheapest_share(10, 6, 0, 0.15)` gives the same.

**8.** The four combinations of errors are equally likely: both short, the first short, the second short, both long. In three of them the customer ends up with an estimate that is 4 minutes too short, and in one with 4 too long. The average is $(-4 \times 3 + 4)/4 = -2$ minutes. Each estimate alone was right on average.

**9.** The spread of the nudge is $5\sqrt{0.1 \times 0.9} = 1.5$ minutes. After a week $n = 14{,}000$, so the standard error is $0.5/(1.5\sqrt{14{,}000}) = 0.0028$. For 0.001, $n = (0.5/(1.5 \times 0.001))^2 \approx 111{,}000$ looks, or 56 days. Twenty-four zones together need under three.

**10.** The ends of the windows are 12:32, 12:37, 12:57 and 13:02. Due in the last half hour are the first two: one was on time and one was not, so 50%. Placed in the last half hour and already delivered is only the third, and it was on time: 100%. The fourth is in neither.

**11.** At minute 4 the end is 1 later, less than 3: still 20–30. At 6 it is 5 earlier for the first time: 20–30. At 8 it is 6 earlier, confirmed: 16–24. At 10 it is 4 later than what is now shown, so the window moves at once with the pad: 20–29.

**12.** It is kept because it says nothing. A person has to give up a whole day, and the company never learns that it was late, since no engineer arrives after 18:00. Without any better forecast the company could promise a half day, tell the customer the place in the queue in the morning, and send a message when the engineer leaves the previous house, which is the moment when most of the uncertainty disappears. Then count how often the *half day* is kept.

**13.** The truth stays nearly the same, though the orders in the queue change a little. Dropping cancelled orders becomes much worse, because more of the slow ones disappear. Recording them as finished becomes worse too, since they are recorded near the promised end. The curve should stay close to the truth, but with fewer slow orders seen to the end it becomes noisier in its last tenth.

**14.** Twenty-four zones for two fortnights give 48 such errors to average: $1.4/\sqrt{48} \approx 0.20$ minutes. A slowdown of about half a minute stands out clearly, and one of 0.2 minutes does not. If the answer has to be finer than that, more weeks are the only honest way.

## Summary

A delivery promise is a quantile, not an average, because being late costs more than being early. Agree on what is shown and what lateness costs, and check the business's own numbers with one multiplication. Take the label from positions, and keep every order that never arrived as "at least this long": the finish curve turns such records into honest percentiles, and dropping them hides the worst tenth.

The stages overlap, so the total is the later of food and courier plus the ride and handover, and stage quantiles do not add. Climb from a fixed window to group quantiles by live state, and then to trees that remember their orders. Judge each step on time, length and slices. A margin learned from recent orders settles how often the promise is kept, and only better facts make it shorter.

Set the target from prices, then look at whom it lets down. Learn the price of a minute by nudging, since the log cannot tell it. Compute the margin against the window as displayed and on the shops that customers chose. Serve from state prepared in advance, with a fallback for every piece. After ordering, bad news moves the window at once and good news when it is confirmed, and an order that is already late is not nearly finished.

A promise changes the demand it predicts. An honest one keeps the kitchens quick at the worst hour, so test changes by whole zones and whole days, count orders by the moment they fall due, and keep the slack under its own name. Nobody who carries the bread should be judged by a promise that was made before they were chosen.
