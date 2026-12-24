# 07. Watching for Drift

Ordinary software keeps working until somebody changes it. A model gets worse while nobody touches it, because the world it learned from moves on. It also fails quietly, with an answer that looks like any other.

This chapter is about noticing: which changes hurt, how to watch a live model in layers that warn at different speeds, how to tell whether a difference between two sets of data is real and whether it matters, how to read results before the labels are final, and what to do when an alarm goes off. It ends with retraining, and with the loops that form when a model's decisions shape its next training data.

## A running example

A van-hire firm has 1,200 vans at 40 depots and takes about 900 bookings a day. Some rentals end in a damage claim: a dented door, a roof scraped on a low bridge, a third party's car. Claims average 600 in repair costs, and about 4% of bookings produce one. All numbers in this example are illustrative.

A model scores each booking at the moment it is made, from facts such as the driver's age, years since they passed their driving test, the van's size, the length of the rental, the depot and the booking channel. Its output is the chance of a claim. The 10% of bookings with the highest scores are asked for a deposit of 400 instead of 150.

The label arrives slowly. Damage found at the return inspection is recorded the same day, but hidden damage, disputes and third-party claims trickle in for weeks. A claim is final six weeks after the van comes back. That delay shapes everything in this chapter, because the one thing you most want to know, whether the model is still right, is the one thing you learn last.

## What can move

Three things can change under a model.

- **The inputs.** A new phone takes brighter photos. A marketing campaign brings in younger customers.
- **The meaning.** The same behaviour now leads to a different result. After a price rise, regular visits no longer mean loyalty.
- **The plumbing.** Someone changes a field from metres to feet. This is the most common cause and the easiest to fix.

Each kind shows up in a different place and needs a different response, so it helps to be more precise. Write $x$ for the inputs and $y$ for the outcome. A model learns the chance of $y$ given $x$. The world can change the mix of $x$, the overall rate of $y$, or the link between them.

| Kind | What changes | Van-hire example | Visible in the inputs? | Does accuracy fall? |
| --- | --- | --- | --- | --- |
| Input drift | The mix of inputs | A partnership with a university brings in many more drivers under 25 | Yes | Only where the model knows little |
| Rate drift | How common the outcome is, overall | An icy January raises claims for every kind of driver | Sometimes, through season features | Its chances are too low, but its ranking often holds |
| Concept drift | The link between inputs and outcome | The firm raises the excess, the amount a driver pays towards damage, from 250 to 1,000, and people drive more carefully | No | Yes |
| Label change | How the outcome is recorded | A new inspection contractor records scratches the old one ignored | No | It looks like concept drift |
| Pipeline break | What a field means or how it is sent | An app release sends years since the test in months | Yes, sharply | Badly, at once |

*Input drift* is also called covariate shift, and *rate drift* prior shift. The column that matters most is "Visible in the inputs?": concept drift and label changes leave the inputs untouched, so no amount of watching features will find them. Only outcomes, or something close to them, can.

Changes also differ in their shape over time, and the shape decides which detector catches them. A pipeline break is sudden. Input drift from a campaign is often gradual, as word spreads. Seasons recur, and a model trained on one summer has never seen ice. Some changes are blips, such as a festival weekend, and should not trigger retraining, because the world will be back to normal before the new model is.

![Four small charts of a measure over time. Sudden: a flat line that steps up and stays up. Gradual: a flat line that slopes slowly upwards. Recurring: a wave that rises and falls each year. Blip: a flat line with one short spike.](07-drift-shapes.svg)
<p align="center">Figure 1: Four shapes of change. A threshold catches the step, a running sum catches the slope, a same-time-last-year comparison handles the wave, and a rule that needs the change to persist ignores the blip.</p>

### Does drift always hurt?

No. Input drift only hurts where the model's knowledge is thin or wrong, and this is worth understanding before building any alarm.

When the university partnership started, drivers under 25 rose from 6% of bookings to 18%. The model had trained on nearly 20,000 bookings from young drivers and had learned that their claim rate was about 9%, against 4% overall. It gave the newcomers higher scores, as it should. The average predicted chance of a claim rose from 4.0% to about 4.6%, and six weeks later the claims came in at about that rate. The inputs had drifted a lot, and nothing was wrong.

Had the partnership been with a driving school instead, bringing drivers who passed their test last month, the model would have had only a few hundred such bookings to learn from. Its estimates for them would be guesses stretched from nearby cases. The same size of drift, in a region the model barely knows, is worth an alarm. So an input alarm is a question, not a verdict: the world the model sees has changed, and whether that matters depends on how well the model knows the new world and on what the outcomes later say.

## Watch in layers

The true answers may take weeks to arrive, so do not rely on them alone.

| Layer | How fast it warns you | Example |
| --- | --- | --- |
| Service | Seconds | Errors, slow replies |
| Data | Minutes | Share of blanks, values out of range |
| Predictions | Hours | Average score, share flagged |
| Results | Days or weeks | Accuracy on fresh labels |

The *service* layer is ordinary operations: errors, response times and the number of requests. Volume is underrated: if the booking website stops calling the model and quietly uses its fallback, errors stay at zero and only a drop in requests shows it. The *data* layer checks each input for blanks, impossible values, unseen categories and staleness, and catches pipeline breaks within minutes. The *predictions* layer watches the scores and the share above the deposit line, and catches anything that moves them, whatever the cause.

The *results* layer compares predictions with outcomes. It is the only layer that can see concept drift, and the slowest. For the van-hire model, final results lag by six weeks, and even then a few days of bookings are not enough to see a modest change. A claim rate of 4% measured on $n$ bookings has a standard error of $\sqrt{0.04 \times 0.96 / n}$. To tell 4.0% from 3.0% with a margin of three standard errors, you need $\sqrt{0.0384/n} \le 0.0033$, so $n \ge 3{,}500$: four days of bookings, which become final six weeks later. The firm would learn of a change in the claim rate about seven weeks after it happened.

![A timeline starting at the moment of a change. Four rows, one per layer. Service warns within seconds, data within minutes, predictions within hours. Results show a first partial reading after one day, from return inspections, and the final reading after six weeks.](07-warning-times.svg)
<p align="center">Figure 2: When each layer can first warn, after a change on day 0. The results row has an early, partial reading long before the final one.</p>

A fifth layer sits on top, the business: claim costs, cancellations at the deposit step, complaints. It is slow and noisy, but it says whether the model's job is still being done.

## Checking the data

Most alarms in a model's first year are plumbing, so the data layer pays for itself first. Its checks are plain: the share of a field that is blank, impossible, or never seen in training.

### Python
```python
def field_problems(values, max_blank=0.05, low=None, high=None, known=None, max_odd=0.01):
    """Plain checks on one field of a batch. Blank values are None.

    Returns a list of messages; an empty list means nothing looked wrong.
    """
    if not values:
        return ["no rows"]
    present = [v for v in values if v is not None]
    problems = []
    blank = 1 - len(present) / len(values)
    if blank > max_blank:
        problems.append(f"blank {blank:.1%}")
    if present and (low is not None or high is not None):
        outside = sum(1 for v in present
                      if (low is not None and v < low) or (high is not None and v > high))
        if outside / len(present) > max_odd:
            problems.append(f"out of range {outside / len(present):.1%}")
    if present and known is not None:
        unseen = sum(1 for v in present if v not in known)
        if unseen / len(present) > max_odd:
            problems.append(f"unseen values {unseen / len(present):.1%}")
    return problems
```

The range and category checks look only at the values that are present, so a field that is half blank is reported once, as blank, rather than three times. The limits come from training: `max_blank` a little above the blank share the model was trained with, `low` and `high` from what is physically possible rather than from what was observed, and `known` from the training vocabulary.

Here is how the van-hire firm met its first incident. A new release of the phone app began sending `years_since_test` in months. About 30% of bookings come through the app, so 30% of the morning's values were twelve times too large. With `low=0` and `high=70`, `field_problems` reported `out of range 24.3%` on the first hourly batch. The figure was below 30% because app drivers who had passed their test less than six years earlier still produced month counts under 70, which looked possible. Nothing else in the system complained. The model read a driver with 3 years' experience as one with 36, gave a low score, and skipped the deposit.

The fix was in the pipeline, not the model: convert at the edge, replay the morning's bookings, and add a test to the app's release checks. Retraining on that week's data would have been the worst response, teaching the model that drivers in their twenties often have 36 years of experience.

Two more checks belong in this layer: *volume*, the rows in each batch against the same hour last week, and *freshness*, the age of the newest value in each feature table. A feature that stopped updating at 02:00 keeps serving plausible, stale values that no range check will notice.

## Compare two pictures

To see whether a feature has moved, sort its values into bands and compare each band's share then and now. A common summary is the population stability index. With $a$ for the old share and $b$ for the new one:

$$PSI = \sum (b - a) \cdot \ln\frac{b}{a}$$

### Python
```python
from bisect import bisect_right
from math import log

def shares(values, edges):
    counts = [0] * (len(edges) + 1)
    for value in values:
        counts[bisect_right(edges, value)] += 1
    # A small amount in every band avoids dividing by zero.
    return [(count + 0.5) / (len(values) + 0.5 * len(counts)) for count in counts]

def stability_index(before, after, edges):
    pairs = zip(shares(before, edges), shares(after, edges))
    return sum((new - old) * log(new / old) for old, new in pairs)
```

People often treat values under 0.1 as steady and over 0.25 as worth investigating. These are habits, not laws. With a lot of data, tiny changes that do not matter will show up, so set the alarm by looking at your own history.

Each term of the sum is never negative: when $b > a$ both factors are positive, and when $b < a$ both are negative. So every band that moved adds to the total, and a band that doubled counts the same whether it went from 1% to 2% or from 2% to 1%. `bisect_right` puts a value equal to an edge in the band above it, so with edges `[25, 30]` a 25-year-old falls in the 25 to 29 band. The extra half count in every band keeps the logarithm finite when a band is empty on one side.

Here is the university partnership in numbers, with driver age in five bands.

| Age | Last year | September | $b - a$ | $\ln(b/a)$ | Term |
| --- | --- | --- | --- | --- | --- |
| Under 25 | 6% | 18% | 0.12 | 1.099 | 0.132 |
| 25 to 29 | 14% | 20% | 0.06 | 0.357 | 0.021 |
| 30 to 39 | 32% | 28% | −0.04 | −0.134 | 0.005 |
| 40 to 54 | 33% | 24% | −0.09 | −0.318 | 0.029 |
| 55 and over | 15% | 10% | −0.05 | −0.405 | 0.020 |
| Total | | | | | 0.208 |

An index of 0.21 sits between the two habitual lines: a real move, worth a look. The terms also say where to look. The under-25 band contributes 0.132 of the 0.208, almost two thirds. Reporting the terms, not just the total, turns "age has drifted" into "young drivers have tripled".

### Python
```python
def band_terms(before, after, edges):
    """Each band's contribution to the stability index, in band order."""
    pairs = zip(shares(before, edges), shares(after, edges))
    return [(new - old) * log(new / old) for old, new in pairs]


def quantile_edges(reference, bands=10):
    """Band edges that split the reference values into roughly equal shares.

    Repeated values can merge bands, so fewer edges may come back.
    """
    ordered = sorted(reference)
    edges = []
    for k in range(1, bands):
        edge = ordered[k * len(ordered) // bands]
        if not edges or edge > edges[-1]:
            edges.append(edge)
    return edges
```

Bands of equal width leave some bands almost empty, and empty bands make the index jumpy. `quantile_edges` takes edges from the reference data so that each band starts with about the same share, and the edges then stay fixed, because the new data is being measured against the old picture. A value that repeats a lot, such as a rental of exactly one day, makes edges coincide; they are merged and the feature gets fewer bands. For a category such as the depot, each value is its own band, plus one for "anything else", where new depots will show up.

### How big is big?

Two samples from exactly the same population never have exactly the same shares, so the index is never zero. How large it is by chance alone depends on the number of bands $k$ and the two sample sizes $n$ and $m$. For bands that are not tiny, the chance value is close to

$$PSI_{\text{chance}} \approx (k - 1)\left(\frac{1}{n} + \frac{1}{m}\right)$$

on average, with a long tail above that. A simulation with 10 equal bands and two samples of the same size, drawn from one unchanging population 300 times, gives these values.

| Each sample | Formula | Average by chance | 1 time in 100 above |
| --- | --- | --- | --- |
| 100 | 0.180 | 0.181 | 0.44 |
| 500 | 0.036 | 0.035 | 0.082 |
| 1,000 | 0.018 | 0.018 | 0.046 |
| 10,000 | 0.0018 | 0.0018 | 0.0042 |

A depot with 100 bookings a week, compared with a reference of 100, crosses the "investigate" line of 0.25 by pure chance about one week in seven, and the "steady" line of 0.1 four weeks in five. With 10,000 bookings a side, a harmless change of 0.01 is more than twice the 1-in-100 value, so it is certainly real. Neither fixed line suits both.

Two questions hide in one number. *Is the change real?* depends on sample size, and the formula answers it. *Does it matter?* only your own history and results can answer. So alarm only when today's value is above a floor you consider material and far above what this feature usually does.

### Python
```python
from statistics import median


def unusual(today, history, floor=0.05, spread=4.0):
    """True if today's value is above the floor and far above its own history.

    history holds the same measure on earlier days, compared with the same reference.
    """
    centre = median(history)
    typical_gap = median(abs(value - centre) for value in history)
    return today > max(floor, centre + spread * 1.4826 * typical_gap)
```

The median and the median gap are used instead of the mean and standard deviation because the history contains the very spikes you are trying to judge, and the median barely notices a few of them. Multiplying the median gap by 1.4826 puts it on the same scale as a standard deviation for normally distributed data, so `spread=4.0` means roughly "four standard deviations above usual".

For driver age over the 30 days before September, the daily index against last year had a median of 0.011 and a median gap of 0.003. The line is $\max(0.05,\; 0.011 + 4 \times 1.4826 \times 0.003) = \max(0.05, 0.029) = 0.05$, and 0.208 is far above it. For rental length, which swings every bank holiday, the median was 0.04 and the median gap 0.02, so the line is $0.04 + 0.119 = 0.159$, and a reading of 0.12 is an ordinary week.

### Other ways to compare

The stability index is popular, not unique. Each measure has a blind spot.

| Measure | How it works | Good at | Weak at |
| --- | --- | --- | --- |
| Stability index | Compare band shares, as above | One number for any feature, banded once | Depends on the bands; noisy on small samples |
| Largest gap in cumulative shares (Kolmogorov–Smirnov) | The furthest apart the two running shares ever get | Numbers, with no bands to choose | Sees a shift in the middle more than one in the tails |
| Shift in mean or median | The simplest summary | Easy to explain | Misses a change in spread or shape |
| Share of unseen values | Values not in the training vocabulary | New depots, new app versions | Only categories |
| A model that tells the two apart | Train a classifier to say "old or new" from all features at once | Changes in combinations of features | Heavier to run; needs explaining |

The Kolmogorov–Smirnov distance is worth having for numeric features, because it needs no bands.

### Python
```python
def ks_distance(before, after):
    """Largest gap between the two samples' cumulative shares, from 0 to 1."""
    a, b = sorted(before), sorted(after)
    i = j = 0
    gap = 0.0
    while i < len(a) and j < len(b):
        point = min(a[i], b[j])
        while i < len(a) and a[i] == point:
            i += 1
        while j < len(b) and b[j] == point:
            j += 1
        gap = max(gap, abs(i / len(a) - j / len(b)))
    return gap
```

The sorted lists are walked together like a merge. At each distinct value both pointers step past every copy of it, so `i / len(a)` is the old sample's share at or below that value, ties included. Once either list runs out its share is 1 and the gap can only shrink, so the loop stops. For rentals of `[1, 2, 2, 3]` days last month and `[2, 3, 3, 4]` this month, the shares at or below 2 are 0.75 and 0.25, the widest gap, so the distance is 0.5.

The last row of the table catches what single features miss. A classifier trained to tell last month's bookings from this month's does no better than a coin if nothing has moved; if it does better, its strongest features say what moved, even a combination such as young drivers suddenly hiring the largest vans.

### Compared with what?

The choice of reference decides what an alarm means.

| Reference | Catches | Misleads when |
| --- | --- | --- |
| The training data | Everything the model has not seen | Seasons: every winter looks like drift from a summer training set |
| The week after launch | Change since the model went live | The launch week was unusual |
| A trailing window, such as the last four weeks | Sudden changes | Gradual drift, which moves the reference along with it |
| The same period last year | Changes beyond the usual season | The business has grown or changed a lot since |

A sensible set is two references per feature: the training data, which answers "is the model on familiar ground?", and the same weekday a week earlier, which answers "did something just break?". Neither is quick to see a slow slope, which is the job of the next detector.

## Watching predictions

The predictions layer is the cheapest summary of everything. If anything that matters has changed, the scores usually move. Watch the average score, a few of its quantiles, and the share of bookings above the deposit line, each day and for each large slice: channel, depot group, van size.

A sudden step is easy to see. A slow slope is not, because no single day is far from normal. Say the average predicted chance of a claim usually sits at 4.0%, moving by about 0.15 points from day to day. A slope of 0.03 points a day takes about 17 days to reach 4.5%, three standard deviations up, and by then more than two weeks of bookings have been scored by a model whose world has moved. A *cumulative sum*, or CUSUM, catches it earlier by adding up small excesses until they become convincing.

### Python
```python
def cusum(values, target, slack, limit):
    """First (position, direction) at which a steady drift from target is confirmed.

    Each value above target + slack adds to the upward sum, which never goes below 0;
    the downward sum works the same way. Returns None if neither passes the limit.
    """
    high = low = 0.0
    for i, value in enumerate(values):
        high = max(0.0, high + value - target - slack)
        low = max(0.0, low + target - value - slack)
        if high > limit:
            return i, "up"
        if low > limit:
            return i, "down"
    return None
```

The *slack* is the size of drift you can ignore, usually half the smallest shift you care about. Values within the slack of the target pull the sum back towards zero, so ordinary noise never builds up. The *limit* decides how much evidence is enough; a higher limit means fewer false alarms and later warnings. Here is a trace with target 4.0, slack 0.1 and limit 0.5.

| Day | Average score (%) | Value − 4.1 | Upward sum |
| --- | --- | --- | --- |
| 1 | 4.05 | −0.05 | 0 |
| 2 | 3.92 | −0.18 | 0 |
| 3 | 4.10 | 0.00 | 0 |
| 4 | 4.18 | 0.08 | 0.08 |
| 5 | 4.25 | 0.15 | 0.23 |
| 6 | 4.21 | 0.11 | 0.34 |
| 7 | 4.30 | 0.20 | 0.54 |

The sum passes 0.5 on day 7, and the function returns `(6, "up")`, counting from zero. A fixed line at 4.5% would not have fired at all over these days. Days 1 to 3 show the slack at work: small wobbles on either side of 4.0 leave the sum at zero.

A move in the scores does not say whether the model is right; in September they rose because young drivers arrived, and rightly. It is an early prompt to ask whether the outcomes have moved with them.

## Watching results before they are final

Waiting six weeks for final labels is not the only choice. Some claims are known on the day: those found at the return inspection. History says what share of the eventual claims has usually been reported by each age.

| Days since the return | Share of eventual claims reported |
| --- | --- |
| 0 | 55% |
| 7 | 75% |
| 14 | 85% |
| 28 | 95% |
| 42 | 100% |

If the model is right and the reporting pattern has not changed, a booking with a 4% chance of a claim, returned 3 days ago, should so far have produced $0.04 \times 0.55 = 0.022$ claims on average. Add that up over many bookings and compare with the claims that have actually arrived.

### Python
```python
def arrived_share(age, curve):
    """Share of eventual claims already reported `age` days after the return.

    curve is a list of (day, share) in day order, ending with a share of 1.0.
    """
    position = bisect_right(curve, age, key=lambda point: point[0])
    return curve[position - 1][1] if position else 0.0


def observed_over_expected(bookings, curve):
    """bookings: (predicted chance, age in days, claims so far) for each booking.

    About 1.0 means the outcomes are keeping pace with the predictions.
    """
    expected = sum(p * arrived_share(age, curve) for p, age, _ in bookings)
    observed = sum(claims for _, _, claims in bookings)
    return observed / expected if expected else None
```

`arrived_share` uses the last point on the curve at or before the age, so a van returned 13 days ago is credited with 75%, not 85%; a curve with a point for every day removes that roughness. Vans not yet returned have a negative age and get a share of 0.

Two weeks after the excess rose from 250 to 1,000, the firm ran this on every booking returned in the last six weeks, grouped by how long ago.

| Returned | Bookings | Average predicted | Reported share | Expected so far | Claims so far | Ratio |
| --- | --- | --- | --- | --- | --- | --- |
| 0 to 6 days ago | 5,400 | 4.0% | 55% | 118.8 | 83 | 0.70 |
| 7 to 13 days ago | 6,300 | 4.0% | 75% | 189.0 | 134 | 0.71 |
| 14 to 27 days ago | 12,600 | 4.1% | 85% | 439.1 | 425 | 0.97 |
| 28 to 41 days ago | 12,600 | 4.1% | 95% | 490.8 | 482 | 0.98 |

The two older groups, all from before the change, are close to 1. The two groups since the change are at 0.7: claims are arriving at 70% of the pace the model expects. No input moved, so the input monitors were silent. Without this table, the firm would have found out about four weeks later.

There is a catch. The ratio cannot tell *fewer claims* from *claims reported more slowly*. A higher excess might make drivers careful, or make them dispute damage for longer, which delays claims without preventing them. In the first case the model now overstates risk; in the second only the curve has changed. Damage found at the return inspection does not depend on the driver reporting it, so run the same table on those claims alone, against their own curve. If they have fallen too, the drop is real.

## An alarm needs an owner and a plan

Write down what to do when it goes off: who looks, what they check first, and how to go back to the previous model. An alarm that fires every day will be ignored on the day it matters.

The arithmetic of false alarms is unforgiving. The van-hire model has 25 features. Check each against two references, for the whole firm and for 8 depot groups, once a day: $25 \times 2 \times 9 = 450$ checks a day. If each check is set so that it fires by chance only 1 time in 100, that is still 4.5 false alarms every day. Within a fortnight, nobody reads them.

Four habits keep the count down. Alarm on the summaries that matter most, the predictions and the results, and use feature checks to explain an alarm rather than raise one. Require persistence, such as two days out of three above the line, which cuts chance alarms and ignores blips. Route alarms by tier. And review them monthly, raising the line on any that fired without a cause.

| Tier | Example | Who hears | How fast |
| --- | --- | --- | --- |
| Page | 30% of a field out of range; requests down by half | The person on call | Minutes |
| Ticket | Average score up for three days; claims ratio below 0.8 | The model's owner | Next working day |
| Dashboard | Driver age index at 0.12 | Anyone who looks | Weekly review |

When an alarm fires, the first question is always the same, because the answer decides everything after it: *did something upstream change?* Look at release notes for the apps and pipelines, schema changes, a new data source, a new depot. Figure 3 shows the steps that follow.

![A flow chart. An alarm leads to the question "did anything upstream change?". Yes leads to "fix the pipeline and replay". No leads to "is quality hurt?", checked with partial labels and slices. No leads to "note it and watch". Yes leads to "only the overall rate moved?". Yes leads to "recalibrate". No leads to "fall back if needed, then retrain".](07-alarm-steps.svg)
<p align="center">Figure 3: A runbook for a drift alarm. Rule out plumbing first, then ask whether quality is hurt before reaching for a new model.</p>

The three van-hire incidents take three paths through the figure: the months-for-years release was fixed and replayed, the university drivers were noted and watched, and the higher excess led to retraining.

If only the overall rate has moved, as in an icy month, the ranking is still good and only the chances are off. *Recalibrating*, refitting the mapping from scores to chances on recent outcomes, fixes that without touching the model; Chapter 5, Measuring What Matters, explains calibration. Whatever the path, keep a fallback ready: here the previous model and, behind it, a rule asking for deposits from drivers under 25 or less than two years past their test. Try the switch every quarter, because a fallback never switched on is not a fallback.

## Training again

You can retrain on a schedule or when quality drops. A schedule is simpler. Either way, treat the new model as a stranger: test it against the current one on the latest data and send it through the same careful launch.

| Approach | How it works | Strength | Weakness |
| --- | --- | --- | --- |
| On a schedule | Every month, on the latest matured data | Simple, predictable, well rehearsed | Slow to react; often retrains for nothing |
| On a trigger | When results or a drift alarm say so | Retrains when there is a reason | Only as good as the alarm, and results come late |
| Continuously | Every day, on whatever arrived | Always fresh | Learns bugs as fast as it learns the world; needs automatic gates |

To choose a schedule, measure how fast the model ages: score models trained at several past dates on the months that followed. For the van-hire model, the illustrative pattern was an AUC of 0.74 a month after training, 0.71 after six and 0.68 after twelve, so a quarterly schedule is reasonable. A fraud model, facing people who adapt, might lose as much in a fortnight.

How much history to use is the other choice: more rows steady the estimates for rare cases, recent rows describe the current world. A middle way keeps the history but weights each row by $0.5^{\text{age}/h}$ for a half-life $h$; with $h$ of six months, a row from a year ago counts a quarter as much as one from last week.

After a known, sudden change such as the new excess, there is a better option than discarding old data: make the cause a feature. The excess is known when the booking is made, so as an input it lets the model learn from years of bookings at 250 and a few weeks at 1,000 together. Concept drift becomes input drift, which the model can handle. This works only when the cause is recorded at the moment of prediction.

Every retrained model passes through gates. Its training data passes the same checks as live traffic, so a broken week cannot become a lesson. It must beat the current model on the latest matured month, overall and on the important slices. Then it goes through the shadow and small-share steps of Chapter 6, Serving Predictions.

## Loops

A model that decides what people see also decides what it learns next. Items it never shows collect no clicks, so it never finds out they were good. Keep a small share of traffic for exploring, and mark that data, because it is the most honest you have.

The van-hire model does not choose what anyone sees, but it does choose who pays a 400 deposit, and that is enough to start a loop. Of the bookings above the line, about 20% cancel when asked for the deposit. The drivers who pay it, knowing they have more to lose, have claims on 9% of rentals. Similar bookings without the deposit, measured in a small trial, claim on about 13%.

Now retrain. The training data shows high-scoring bookings claiming at 9%, because the ones who paid and stayed are the only ones with outcomes. The new model lowers their scores, fewer pay the deposit, more claim at 13%, and the next model raises their scores again. Each model learns the effect of the previous one's decisions, not the risk of a booking.

The way out is a small random holdout. Choose 5% of the bookings above the line at random, do not ask them for the extra deposit, and record that they were chosen. Their outcomes show the risk without the action, and the gap between 13% and 9% measures the action itself. With 90 bookings a day above the line, that is about 4.5 held-out bookings, perhaps 0.18 extra claims, or about 110 a day in repairs at 600 a claim: a small price next to a model that swings back and forth every month. Chapter 1, Is It a Learning Problem?, explains why learning the effect of an action needs this kind of random choice.

## Common mistakes

**Fixed lines on every feature.** Hundreds of checks make several false alarms a day, and 0.1 and 0.25 mean different things at different sample sizes. Alarm on predictions and results, and set feature lines from each feature's history.

**Treating input drift as proof of harm.** Ask whether the new inputs are familiar territory and what the outcomes say.

**Expecting feature monitors to catch concept drift.** When the link between inputs and outcome changes, the inputs look exactly the same.

**Retraining on broken data.** Fix and replay a pipeline break; never let the model learn it.

**Retraining on outcomes the model shaped.** Without a random holdout, the model learns the effect of its own decisions.

## In an interview

Monitoring questions test whether you know that models fail silently, and whether you can tell plumbing from a changing world. Say early that you would watch in layers, from service to results, and that you would check for an upstream change before suspecting the model.

**"Your model's accuracy dropped five points last week. Walk me through it."** First, the measurement: are last week's labels complete, or is late arrival making accuracy look different? Then the plumbing: releases, schema changes, blank and range checks, volume per channel. Then the inputs: which features moved, and on which slices accuracy fell. Steady inputs with falling accuracy point to concept drift or a change in how labels are recorded. Only then choose between recalibrating, retraining and falling back.

**"Labels take six weeks. How do you know the model still works?"** Watch the inputs and predictions, which need no labels. Use the partial labels that arrive early, scaled by how much of the outcome has usually arrived by that age, and compare observed with expected. Check separately for a change in how fast outcomes are reported.

**"Should the model retrain itself every night?"** Only with automatic gates that are as strict as a human review: data checks on the training set, comparison with the current model on recent matured data and on slices, and a staged launch. Without them, nightly retraining learns every pipeline bug within a day.

## Try it

1. The share of blank ages jumps from 2% to 40% overnight. What do you check first?
2. Loan results take a year. What could you watch in the meantime?
3. A feature's shares in four bands move from 25%, 25%, 25%, 25% to 40%, 20%, 20%, 20%. Ignoring the half counts, what is the stability index, and which band contributes most?
4. You compare a depot's 50 bookings this week with its 50 last week, using 10 bands. Roughly what index would chance alone give, and what does that tell you?
5. Run `cusum` with target 10, slack 1 and limit 4 on the values 11, 12, 13, 12, 9, 13. When does it fire?
6. Bookings returned 7 to 13 days ago have 2,000 rows with an average predicted chance of 5%, and 60 claims so far. Using the reporting curve in this chapter, what is the ratio, and what are the two readings of it?

## Worked answers

**1.** Plumbing. A jump that large overnight is almost never the world. Split the blank share by channel, app version and depot: if one channel went from 2% to 100% blank, its integration broke, perhaps through a renamed field. Check that night's releases. Then check what the model did with the blanks: if training filled blank ages with the average, 40% of bookings have been scored as average-aged drivers, and some deposits were wrongly skipped.

**2.** Inputs and predictions, which need no outcomes: the mix of applicants, the average score, the share approved. Early outcomes that lead to the final one: missed first payments, late payments at three and six months. Compare each with what the model expected for loans of that age, as in the claims table, and keep a fixed reference, because a year is long enough for gradual drift to hide in a trailing window.

**3.** The first band: $(0.40 - 0.25) \times \ln(0.40/0.25) = 0.15 \times 0.470 = 0.0705$. Each other band: $(0.20 - 0.25) \times \ln(0.20/0.25) = -0.05 \times -0.223 = 0.0112$, three times, giving 0.0335. The total is about 0.104, and the first band contributes about two thirds of it.

**4.** The formula gives $(10 - 1) \times (1/50 + 1/50) = 0.36$ on average; a simulation with the half counts gives about 0.33, and much higher values are common. A single depot's week is far too small to judge with ten bands. Use fewer bands, compare a month with a month, or pool depots and look at single depots only when the pooled measure has moved.

**5.** Subtract target plus slack, 11, from each value: 0, 1, 2, 1, −2, 2. The upward sum is 0, 1, 3, 4, 2, 4. It never goes *above* 4, so the function returns `None`. The dip on the fifth day, at 9, pulled the sum down just before it would have crossed. With a limit of 3.5, it would fire on the fourth value, position 3.

**6.** The reported share for 7 to 13 days is 0.75, so the expected count is $2{,}000 \times 0.05 \times 0.75 = 75$, and the ratio is $60 / 75 = 0.8$. Either claims really are 20% fewer than predicted for these bookings, or they are being reported more slowly than they used to be. Check the claims that do not depend on reporting, those found at inspection, against their own curve.

## Summary

A model degrades silently, without anyone touching it. The inputs, the overall rate, the link between inputs and outcome, the recording of outcomes and the pipeline can all change, and only the first and last show in the inputs. So watch in layers: the service in seconds, the data in minutes, the predictions in hours, and the results as early as partial labels allow, through an observed-over-expected ratio. Compare distributions on fixed bands, report which band moved, and set alarm lines from each measure's own history, since small samples look drifted by chance and large ones find harmless changes. Use a cumulative sum for slow slopes. Give every alarm a tier, an owner and a runbook that rules out plumbing first. Retrain on a measured schedule, behind gates, turning known causes of change into features. And when the model's decisions shape its data, keep a small random holdout, because it is the most honest data you have.
