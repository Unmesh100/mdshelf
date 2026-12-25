# 07. Watching for Drift

Ordinary software keeps working until somebody changes it. A model gets worse while nobody touches it, because the world it learned from moves on. It also fails quietly, with an answer that looks like any other.

This chapter is about noticing: which changes hurt, how to watch a live model in layers that warn at different speeds, how to tell whether a difference between two sets of data is real and whether it matters, how to read results before the labels are final, and what to do when an alarm goes off. It ends with retraining, and with the loops that form when a model's decisions shape its next training data.

## How to read this chapter

| Part | Sections | Question it answers |
| --- | --- | --- |
| Seeing | A running example, up to The same index, twice | Has something moved, and is it something the model knows? |
| Judging | Watching predictions, up to Eight changes, four watchers | Is the model still right, and how soon can I tell? |
| Acting | An alarm needs an owner and a plan, up to Loops | What do I do about it, and when do I retrain? |
| Elsewhere | Three cases and four incidents | What changes when labels are quick, when a machine is in the loop, or when somebody is trying to fool you? |
| Using it | The people, the card, the interviews and the exercises | How do I set this up with a team, and talk about it? |

For a first reading, take *What can move*, *Watch in layers*, *Compare two pictures*, *Watching results before they are final*, *An alarm needs an owner and a plan* and *Training again*. That is about half an hour, and it gives you a working monitor. On a second reading, go through the rest in order with an editor open. All the listings join into one program that needs only Python's standard library. The night before an interview, read *Eight changes, four watchers*, the mock interview, the questions after it and the summary.

Three things are used here without being explained again: labels that arrive late (Chapter 2), calibration and intervals (Chapter 5), and shadow running, canaries and the prediction log (Chapter 6).

## A running example

A van-hire firm has 1,200 vans at 40 depots and takes about 900 bookings a day. Some rentals end in a damage claim: a dented door, a roof scraped on a low bridge, a third party's car. Claims average £600 in repair costs, and about 4% of bookings produce one. The firm and all its numbers are invented.

A model scores each booking at the moment it is made, from 25 facts such as the driver's age, years since they passed their driving test, the van's size, the length of the rental, the depot and the booking channel. Its output is the chance of a claim. The 10% of bookings with the highest scores are asked for a deposit of £400 instead of £150. The model was trained on one full calendar year and has been live since the first of March.

The label arrives slowly. Damage found at the return inspection is recorded the same day, but hidden damage, disputes and third-party claims trickle in for weeks. A claim is final six weeks after the van comes back. That delay shapes everything in this chapter, because the one thing you most want to know, whether the model is still right, is the one thing you learn last.

### A miniature of the firm

Drift is hard to study on real data, since nobody can tell you what really changed. So the chapter builds a small version of the firm in which we decide what changes, and then watches it as the firm would have to, from outside. Each booking has five facts, and the claims follow a rule that only we can see. Every change is played by itself, starting from last year's mix and last year's rate of claims, unless the text says that two are combined. That way the effect of one is never hidden inside another, as it would be at a real firm.

### Python
```python
import math
import random
from collections import Counter
from itertools import product

FACTS = {
    "age": ("under 25", "25 to 29", "30 to 39", "40 to 54", "55 and over"),
    "van": ("small", "medium", "large"),
    "nights": ("none", "one or two", "three or more"),
    "history": ("regular", "new", "claimed before"),
    "licence": ("over three months", "under three months"),
}
LAST_YEAR = {"age": (0.06, 0.14, 0.32, 0.33, 0.15), "van": (0.40, 0.40, 0.20),
             "nights": (0.45, 0.35, 0.20), "history": (0.52, 0.40, 0.08),
             "licence": (0.99, 0.01)}
RISK = {"age": (0.8, 0.25, 0.0, -0.1, 0.0), "van": (-0.6, 0.0, 0.75),
        "nights": (-0.4, 0.0, 0.5), "history": (-0.7, 0.2, 1.0), "licence": (0.0, 0.9)}


def sigmoid(x):
    return 1 / (1 + math.exp(-x))


def true_chance(facts, level=0.0):
    """The real chance of a claim, which nobody at the firm can see. `level` moves the
    log-odds: one number for every booking, or a function of the facts."""
    odds = -3.23 + (level(facts) if callable(level) else level) + sum(
        RISK[name][value] for name, value in zip(FACTS, facts))
    if facts[0] == 0 and facts[1] == 2:
        odds += 0.5                                  # a young driver in the largest van
    return sigmoid(odds)


def mix(**changes):
    """{facts: share of bookings}, from last year's shares with some of them replaced."""
    shares = {**LAST_YEAR, **changes}
    return {facts: math.prod(shares[name][value] for name, value in zip(FACTS, facts))
            for facts in product(*(range(len(names)) for names in FACTS.values()))}


def blend(most, some, share):
    """A mix in which the given share of bookings comes from `some`."""
    return {facts: (1 - share) * most[facts] + share * some[facts] for facts in most}


def make_bookings(world, days, level=0.0, per_day=900, seed=1):
    """Made-up bookings as (day, facts, claimed)."""
    rng = random.Random(seed)
    cells, shares = list(world), list(world.values())
    chance = {facts: true_chance(facts, level) for facts in cells}
    return [(day, facts, rng.random() < chance[facts])
            for day in range(days) for facts in rng.choices(cells, shares, k=per_day)]
```

`mix` lists every combination of the facts with its share of the bookings, and `blend` adds a second kind of customer to the first. Two details matter later. Young drivers in the largest vans are riskier than either fact alone suggests. And a licence less than three months old is a strong sign of trouble, but it is rare, one booking in a hundred, and the model is not told about it: it receives only whole years since the test.

The model is a logistic one, a sum of one weight for each fact, fitted by Newton's method on bookings grouped by their facts.

### Python
```python
SEEN = 4                                             # the model is not given the licence date


def columns(facts):
    """Positions of the weights that apply to a booking; position 0 applies to all."""
    found, start = [0], 1
    for name, value in zip(FACTS, facts[:SEEN]):
        found.append(start + value)
        start += len(FACTS[name])
    return found


def solve(matrix, target):
    """Solve a small system of linear equations by elimination."""
    rows = [[*row, t] for row, t in zip(matrix, target)]
    n = len(rows)
    for i in range(n):
        best = max(range(i, n), key=lambda r: abs(rows[r][i]))
        rows[i], rows[best] = rows[best], rows[i]
        for r in range(i + 1, n):
            factor = rows[r][i] / rows[i][i]
            for c in range(i, n + 1):
                rows[r][c] -= factor * rows[i][c]
    answer = [0.0] * n
    for i in reversed(range(n)):
        rest = sum(rows[i][c] * answer[c] for c in range(i + 1, n))
        answer[i] = (rows[i][n] - rest) / rows[i][i]
    return answer


def fit_weights(examples, columns=columns, pull=1.0, steps=12):
    """A logistic model from (facts, how many, how many claimed), by Newton's method.

    `pull` draws every weight except the first gently towards zero."""
    placed = [(columns(facts), n, hits) for facts, n, hits in examples if n]
    width = 1 + max(max(where) for where, _, _ in placed)
    total, claims = sum(n for _, n, _ in placed), sum(hits for _, _, hits in placed)
    weights = [math.log((claims + 0.5) / (total - claims + 0.5))] + [0.0] * (width - 1)
    for _ in range(steps):
        slope = [0.0] + [pull * w for w in weights[1:]]
        bend = [[0.0] * width for _ in range(width)]
        for i in range(width):
            bend[i][i] = pull if i else 1e-9
        for where, n, hits in placed:
            p = sigmoid(sum(weights[i] for i in where))
            for i in where:
                slope[i] += n * p - hits
                for j in where:
                    bend[i][j] += n * p * (1 - p)
        step = solve(bend, slope)
        weights = [w - s for w, s in zip(weights, step)]
        if max(map(abs, step)) < 1e-9:
            break
    return weights


def tally(bookings):
    """Bookings grouped by their facts, as (facts, how many, how many claimed)."""
    many, hits = Counter(), Counter()
    for _, facts, claimed in bookings:
        many[facts] += 1
        hits[facts] += claimed
    return [(facts, many[facts], hits[facts]) for facts in sorted(many)]


def score(weights, facts):
    """The model's chance of a claim."""
    return sigmoid(sum(weights[i] for i in columns(facts)))
```

`fit_weights` needs at least one booking, and `pull` keeps it calm when a group has no claims at all. Trained on `make_bookings(mix(), 365, seed=7)`, a year of 328,500 bookings, it ranks a booking that will lead to a claim above one that will not 74 times in 100. In the riskiest tenth, 13.5 bookings in 100 lead to a claim, and the score that divides that tenth from the rest is 8.5%. For now the miniature leaves out what the deposit itself does to people. That comes back in *Loops*, where it causes trouble.

Unless the text says otherwise, the results in tables and charts were computed with the listings printed here. Four facts are fewer than 25, so read the sizes as a demonstration and the *order* of the results as the lesson.

## What can move

Three things can change under a model.

- **The inputs.** A new phone takes brighter photos. A marketing campaign brings in younger customers.
- **The meaning.** The same behaviour now leads to a different result. After a price rise, regular visits no longer mean loyalty.
- **The plumbing.** Someone changes a field from metres to feet. This is often the first thing to go wrong, and the easiest to fix.

Each kind shows up in a different place and needs a different response, so it helps to be more precise. Write $x$ for the inputs and $y$ for the outcome. A model learns the chance of $y$ given $x$. The world can change the mix of $x$, the overall rate of $y$, or the link between them.

| Kind | What changes | Van-hire example | Visible in the inputs? | Does accuracy fall? |
| --- | --- | --- | --- | --- |
| Input drift | The mix of inputs | A partnership with a university brings in many more drivers under 25 | Yes | Only where the model knows little |
| Rate drift | How common the outcome is, overall | An icy January raises claims for every kind of driver | Sometimes, through season features | Its chances are too low, but its ranking often holds |
| Concept drift | The link between inputs and outcome | The firm raises the excess, the amount a driver pays towards damage, from £250 to £1,000, and people drive more carefully | No | Yes |
| Label change | How the outcome is recorded | A new inspection contractor records scratches the old one ignored | No | It looks like concept drift |
| Pipeline break | What a field means or how it is sent | An app release sends years since the test in months | Yes, sharply | Badly, at once |

*Input drift* is also called covariate shift, and *rate drift* prior shift. The column that matters most is "Visible in the inputs?": concept drift and label changes leave the inputs untouched, so no amount of watching features will find them. Only outcomes, or something close to them, can.

Changes also differ in their shape over time, and the shape decides which detector catches them. A pipeline break is sudden. Input drift from a campaign is often gradual, as word spreads. Seasons recur, and a model trained on one summer has never seen ice. Some changes are blips, such as a festival weekend, and should not trigger retraining, because the world will be back to normal before the new model is.

![Four small charts of a measure over time. Sudden: a flat line that steps up and stays up. Gradual: a flat line that slopes slowly upwards. Recurring: a wave that rises and falls each year. Blip: a flat line with one short spike.](07-drift-shapes.svg)
<p align="center">Figure 1: Four shapes of change. A threshold catches the step, a running sum catches the slope, a same-time-last-year comparison handles the wave, and a rule that needs the change to persist ignores the blip.</p>

### Does drift always hurt?

No. Input drift only hurts where the model's knowledge is thin or wrong, and this is worth understanding before building any alarm.

The university partnership ran in September and October, while students were moving in. A third of the bookings came through it, and drivers under 25 rose from 6% of bookings to 18%. The model had trained on nearly 20,000 bookings from young drivers and had learned that their claim rate was about 9%, against 4% overall. It gave the newcomers higher scores, as it should. The average predicted chance of a claim rose from 4.0% to about 4.7%, and six weeks later the claims came in at about that rate. The inputs had drifted a lot, and nothing was wrong with the model. (By November the students had moved in, and the mix was last year's again.)

Had the partnership been with a driving school instead, bringing people who passed their test last month, the model would have had only a few hundred such bookings to learn from. Its estimates for them would be guesses stretched from nearby cases. The same size of drift, in a region the model barely knows, is worth an alarm. So an input alarm is a question and never a verdict: the world the model sees has changed, and whether that matters depends on how well the model knows the new world and on what the outcomes later say. *The same index, twice* turns that into a calculation.

Even harmless drift can change what a *rule* means. The firm asks the top tenth for the larger deposit. While the students were there, the tenth filled up with them, and the score needed to reach it climbed from 8.5% to 9.8%. Of the customers aged 25 or over, 8.5% had been asked before, and only 5.1% were asked now, though nobody's driving had changed. A top tenth is a contest, and its result depends on who else enters. If the deposit is meant to answer a risk, the firm wants a fixed score, and then 13.2% of bookings are asked. If it is meant to protect a limited number of awkward conversations at the desk, it wants the tenth. Nobody had needed to choose until the crowd changed.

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

Before you build any of this, write down how late each layer may be. A warning is only useful if it arrives before the last moment at which somebody could still act on it. The van-hire firm can live with a week of poor deposits, so a daily job is enough for everything above the data layer. A model that releases payments cannot, and needs its predictions layer by the minute.

## Checking the data

Most alarms in a model's first year at this firm were plumbing, so the data layer paid for itself first. Its checks are plain: the share of a field that is blank, impossible, or never seen in training.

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

Here is how the firm met its first incident, in April. A new release of the phone app began sending `years_since_test` in months. About 30% of bookings come through the app, so 30% of the morning's values were twelve times too large. With `low=0` and `high=70`, `field_problems` reported `out of range 24.3%` on the first 300 bookings of the morning. The figure was below 30% because app drivers who had passed their test less than six years earlier still produced month counts under 70, which looked possible. Nothing else in the system complained. The model read a driver with 3 years' experience as one with 36, gave a low score, and skipped the deposit.

The fix was in the pipeline, not the model: convert at the edge, replay the morning's bookings, and add a test to the app's release checks. Retraining on that week's data would have been the worst response, teaching the model that drivers in their twenties often have 36 years of experience.

### Rules that tie two fields together

Those 24.3% are the easy part of the incident, since they announce themselves. The rows that slipped *under* the range check are the ones that did damage, because they belong to the youngest and least experienced drivers, whose month counts are small. No limit on one field can catch them: 48 is a perfectly good number of years for somebody, but not for a driver of 29. The information is in the pair.

### Python
```python
def rule_broken(rows, rule, max_odd=0.01):
    """Check one rule that links several fields of the same row. Rows with a blank in
    them are left to the blank check. Returns a list of messages, as above."""
    whole = [row for row in rows if None not in row]
    broken = sum(1 for row in whole if not rule(*row))
    if whole and broken / len(whole) > max_odd:
        return [f"rule broken {broken / len(whole):.1%}"]
    return []


def make_licences(n, months_share=0.0, seed=3):
    """Made-up (age, years since the driving test). A share of rows is sent in months."""
    rng = random.Random(seed)
    lows, highs = (18, 25, 30, 40, 55), (25, 30, 40, 55, 80)
    rows = []
    for _ in range(n):
        band = rng.choices(range(5), LAST_YEAR["age"])[0]
        age = rng.randrange(lows[band], highs[band])
        years = max(0, age - 17 - int(rng.expovariate(1 / 4)))
        rows.append((age, years * 12 if rng.random() < months_share else years))
    return rows
```

Nobody passes a driving test before 17 in this firm's country, so years since the test can never exceed age minus 17. On the same 300 bookings, `rule_broken(rows, lambda age, years: years <= age - 17)` reports 26.0%, which includes every row that the range check found and five more.

![A scatter of age against years since the test for 300 bookings. Correct rows lie under a sloping line, age minus 17. Rows sent in months form a steep cloud above it, most of them over a flat dashed line at 70. Five filled dots lie between the two lines: young drivers with values such as 36 or 48.](07-rule-line.svg)
<p align="center">Figure 3: Three hundred bookings on the morning of the release. The flat limit misses the five filled dots, and those are the drivers for whom the mistake costs most.</p>

Rules like this one are cheap to collect. Sit for half an hour with somebody at a depot and ask what would make them say "that can't be right". The firm's list has eleven: a rental does not end before it starts, a van is not in two depots, a returning customer has an earlier booking, the days on the invoice match the dates. A rule that ties fields together keeps its meaning when the business changes, which cannot be said of a limit learned from last year.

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

An index of 0.21 sits between the two habitual lines: a real move, worth a look. The terms also say where to look. The under-25 band contributes 0.132 of the 0.208, almost two thirds. Reporting the terms along with the total turns "age has drifted" into "young drivers have tripled".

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

on average, with a long tail above that. The tail follows a known curve, the chi-squared distribution with $k - 1$ degrees of freedom, scaled by the same bracket. The next function turns that into a limit, using a classic approximation to the curve by Wilson and Hilferty, so that it needs no tables.

### Python
```python
from statistics import NormalDist


def chance_limit(bands, n, m, one_in=100):
    """The stability index that two samples of the same population pass only one time in
    `one_in`. An approximation, for bands that each hold at least a few rows."""
    k = bands - 1
    z = NormalDist().inv_cdf(1 - 1 / one_in)
    spread = 2 / (9 * k)
    return k * (1 - spread + z * math.sqrt(spread)) ** 3 * (1 / n + 1 / m)
```

To check both formulas, draw two samples of the same size from one unchanging population with 10 equal bands, take the index, and repeat 1,000 times (500 times for the larger samples).

| Each sample | Formula for the average | Average drawn | `chance_limit`, 1 in 100 | 1 in 100 drawn |
| --- | --- | --- | --- | --- |
| 50 | 0.36 | 0.34 | 0.87 | 0.85 |
| 100 | 0.18 | 0.17 | 0.43 | 0.40 |
| 500 | 0.036 | 0.036 | 0.087 | 0.081 |
| 1,000 | 0.018 | 0.019 | 0.043 | 0.043 |

![The stability index expected by chance against the size of the samples, both on logarithmic scales. Two parallel lines fall from left to right, the average and the value passed one time in 100. A flat line at 0.25 is above both only from about 175 bookings on, and a flat line at 0.1 only from about 435.](07-chance-index.svg)
<p align="center">Figure 4: What nothing looks like. With small samples, chance alone crosses the habitual lines; with large ones, even an index of 0.01 cannot be chance.</p>

A depot with 100 bookings a week, compared with a reference of 100, crosses the "investigate" line of 0.25 by pure chance about one week in six, and the "steady" line of 0.1 four weeks in five. With 10,000 bookings a side, a harmless change of 0.01 is more than twice the 1-in-100 value of 0.0043, so it is certainly real. Neither fixed line suits both. (`chance_limit` needs at least two bands and some rows on each side. With fewer than about five rows expected in a band, it is only a rough guide.)

Two questions hide in one number. *Is the change real?* depends on sample size, and `chance_limit` answers it. *Does it matter?* only your own history and results can answer. So alarm only when today's value is above a floor you consider material and far above what this feature usually does.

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

`unusual` and `quantile_edges` raise an error on an empty history or reference, which is what you want: a check that has nothing to compare with should say so. The median and the median gap are used instead of the mean and standard deviation because the history contains the very spikes you are trying to judge, and the median barely notices a few of them. Multiplying the median gap by 1.4826 puts it on the same scale as a standard deviation for normally distributed data, so `spread=4.0` means roughly "four standard deviations above usual".

For driver age over the 30 days before September, suppose the daily index against last year had a median of 0.011 and a median gap of 0.003. The line is $\max(0.05,\; 0.011 + 4 \times 1.4826 \times 0.003) = \max(0.05, 0.029) = 0.05$, and 0.208 is far above it. Rental length swings every bank holiday. If its median were 0.04 and its median gap 0.02, the line would be $0.04 + 0.119 = 0.159$, and a reading of 0.12 is an ordinary week.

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

The sorted lists are walked together like a merge. At each distinct value both pointers step past every copy of it, so `i / len(a)` is the old sample's share at or below that value, ties included. Once either list runs out its share is 1 and the gap can only shrink, so the loop stops. For rentals of `[1, 2, 2, 3]` days last month and `[2, 3, 3, 4]` this month, the shares at or below 2 are 0.75 and 0.25, the widest gap, so the distance is 0.5. If either list is empty the function returns 0, one more reason to count the rows first.

This measure has a chance limit too. For values with few ties, two samples of sizes $n$ and $m$ from one population pass $1.36\sqrt{(n + m)/(nm)}$ about one time in 20: 0.19 for a hundred on each side, 0.019 for ten thousand.

### Compared with what?

The choice of reference decides what an alarm means.

| Reference | Catches | Misleads when |
| --- | --- | --- |
| The training data | Everything the model has not seen | Seasons: every winter looks like drift from a summer training set |
| The week after launch | Change since the model went live | The launch week was unusual |
| A trailing window, such as the last four weeks | Sudden changes | Gradual drift, which moves the reference along with it |
| The same period last year | Changes beyond the usual season | The business has grown or changed a lot since |

A sensible set is two references per feature: the training data, which answers "is the model on familiar ground?", and the same weekday a week earlier, which answers "did something just break?". Neither is quick to see a slow slope, which is the job of a detector further on. One of the incidents near the end shows how completely a trailing window can miss one.

## Nothing moved, except together

In October the firm let its student customers book the largest vans for moving weekends. The monitors compared October with September, one fact at a time.

| Fact | Index, October against September | Passed by chance 1 time in 100 |
| --- | --- | --- |
| Age | 0.00009 | 0.00099 |
| Van | 0.00007 | 0.00068 |
| Nights | 0.00028 | 0.00068 |
| History | 0.00002 | 0.00068 |

As quiet as a month can be. As many young drivers as before, as many large vans as before. Yet one booking in 12 was now a young driver in a large van, where it had been one in 28.

![Two grids of bookings by age and van size, September and October. The totals of every row and column are identical. In the first row, under 25, small vans fall from 7.2 to 2.2 per cent of bookings and large vans rise from 3.6 to 8.6.](07-pairs.svg)
<p align="center">Figure 5: Every margin is the same and the inside is not. A monitor that looks at one fact at a time sees only the margins.</p>

With 25 facts there are 300 pairs and 2,300 triples, so checking every table like Figure 5 is hopeless. The last row of the comparison table does it with one question: *can a model tell the two months apart?* Label the old bookings 0 and the new ones 1, train on half, and test on the other half. If nothing has moved, no model can do better than a coin.

### Python
```python
def rematch(world, extra=0.6):
    """The same share of young drivers and of large vans, but now they go together: a
    share `extra` of the young drivers in small vans swap with others in large ones."""
    changed = dict(world)
    small = sum(s for f, s in world.items() if f[0] == 0 and f[1] == 0)
    large = sum(s for f, s in world.items() if f[0] != 0 and f[1] == 2)
    for facts, share in world.items():
        age, van, *rest = facts
        if age == 0 and van == 0:
            moved = extra * share
            changed[facts] -= moved
            changed[(0, 2, *rest)] += moved
        elif age != 0 and van == 2:
            moved = extra * small * share / large
            changed[facts] -= moved
            changed[(age, 0, *rest)] += moved
    return changed


def auc(scores):
    """From (score, positives, negatives) groups: the chance that a random positive has
    a higher score than a random negative, with ties counted as half."""
    totals = Counter(), Counter()
    for s, positives, negatives in scores:
        totals[0][s] += positives
        totals[1][s] += negatives
    below = won = 0.0
    for s in sorted(totals[0]):
        won += totals[0][s] * (below + totals[1][s] / 2)
        below += totals[1][s]
    return won / (sum(totals[0].values()) * below)


def with_pairs(facts):
    """Weights for each fact and also for each pair of facts."""
    found = columns(facts)
    start = 1 + sum(len(names) for names in list(FACTS.values())[:SEEN])
    sizes = [len(names) for names in list(FACTS.values())[:SEEN]]
    for i in range(SEEN):
        for j in range(i + 1, SEEN):
            found.append(start + facts[i] * sizes[j] + facts[j])
            start += sizes[i] * sizes[j]
    return found


def tell_apart(old, new, columns=with_pairs):
    """Learn to tell old bookings from new ones on half of each, and score the other
    half. Returns (AUC, weights); an AUC of 0.5 means that they cannot be told apart."""
    counts = [Counter(facts for _, facts, _ in rows[half::2]) for half in (0, 1)
              for rows in (old, new)]
    def paired(a, b):
        return [(facts, a[facts] + b[facts], b[facts]) for facts in sorted(a | b)]
    weights = fit_weights(paired(counts[0], counts[1]), columns, pull=5.0)
    unseen = [(sum(weights[i] for i in columns(facts)), hits, n - hits)
              for facts, n, hits in paired(counts[2], counts[3])]
    return auc(unseen), weights
```

`rematch` is the change itself, made without touching any single total. `tell_apart` reuses `fit_weights` with one extra weight for every pair of facts. Here is what it returns for a month of 27,000 bookings on each side.

| Compared | AUC on the unseen half |
| --- | --- |
| September with another month just like it, 12 times | 0.492 to 0.501 |
| September with October, single facts only | 0.497 |
| September with October, facts and pairs | 0.574 |

The first row is the yardstick, and you should always build it: the same test on two months in which you believe nothing happened. A half sample leaves an error of about 0.004 on the AUC, so 0.574 is far outside anything luck produces. (An AUC slightly *under* a half is common here. A classifier that has learned noise is a little worse than a coin on new rows.) Then ask the classifier what gave the month away. Its two largest weights are *under 25 and large*, +1.09, and *under 25 and small*, −1.07. That is a sentence somebody at the firm can recognise.

Two warnings about this method. It finds *everything*, so take out the fields that must differ, such as the date, a booking number that counts upwards, or the app's version; otherwise it will reach 1.0 on the first try and teach you nothing. And it measures how different two periods are, which is not how much the difference hurts. Here it did hurt, a little. Claims in October ran at 1.05 times the model's expectation, because the miniature's model adds up single facts and has never understood young drivers in large vans. In that cell alone the ratio was 1.27.

And there is the uncomfortable part. Go back to the training year and look at the same cell: 3,864 bookings, 632 claims expected, 814 seen, a ratio of 1.29. The weakness was there on the first day. It cost little while the cell held one booking in 85, and nobody had looked. Drift often sends no new kind of trouble. It moves the traffic to where the old trouble was.

## The same index, twice

That last observation can be put to work *before* any new outcome arrives. If the old data already shows where the model is weak, then the old data, weighted to look like the new month, can say how the model is likely to do there.

Take the two partnerships from *Does drift always hurt?*, the real one with the university and the imagined one with a driving school. They bring the same ages, so the age index is 0.21 in both cases. The difference is the licence. For the driving school's customers it is under three months old, a fact the firm holds and the model does not.

The recipe is short. Put bookings into groups. For each group, divide its share this month by its share last year, and give every *old* booking that weight. Then add up the old claims and the old predictions with the weights on. If the ratio of claims to predictions stays near 1, last year's evidence says the model can cope with the new mix.

### Python
```python
def ratio_range(observed, expected):
    """Roughly the middle 95% for observed over expected, when the events are independent."""
    root = math.sqrt(observed)
    return max(0.0, root - 1) ** 2 / expected, (root + 1) ** 2 / expected


def old_evidence(old, new, predict, group):
    """What finished bookings say about a new mix, before the new outcomes are known.

    Each old booking is weighted by how much commoner its group is now. Returns the
    ratio of claims to predictions to expect, the number of claims it effectively rests
    on, and the share of new bookings whose group was never seen before."""
    was, now = Counter(), Counter(group(facts) for _, facts, _ in new)
    predicted, claims = Counter(), Counter()
    for _, facts, claimed in old:
        cell = group(facts)
        was[cell] += 1
        predicted[cell] += predict(facts)
        claims[cell] += claimed
    unseen = sum(n for cell, n in now.items() if cell not in was) / len(new)
    weight = {cell: now[cell] / was[cell] for cell in was}
    observed = sum(weight[cell] * claims[cell] for cell in was)
    expected = sum(weight[cell] * predicted[cell] for cell in was)
    spread = sum(weight[cell] ** 2 * claims[cell] for cell in was)
    if not spread:
        return None, 0.0, unseen
    return observed / expected, observed ** 2 / spread, unseen
```

`old_evidence` returns two warnings along with its estimate. The third value is the share of new bookings whose group never appeared before; for them the old data is silent, and no weighting will make it speak. The second value is the number of claims that the estimate effectively rests on. A few heavily weighted claims carry an estimate the way three voters carry an election. The formula $(\sum w)^2 / \sum w^2$ over the claims gives their equivalent in equal votes; statisticians call it the *effective sample size* and usually credit it to Leslie Kish. `ratio_range` then puts a rough range on the ratio by a neat trick: the square root of a count wobbles by about a half whatever its size, so stepping one unit either way on that scale covers about 95%.

By hand, on numbers small enough to follow: last year 900 bookings in group A had 36 claims where 36 were expected, and 100 bookings in group B had 9 where 4.5 were expected. This month half of the bookings are in B. The weights are $0.5/0.9 = 0.556$ and $0.5/0.1 = 5$. Weighted claims are $20 + 45 = 65$, weighted expectations $20 + 22.5 = 42.5$, and the ratio is 1.53. The effective number of claims is $65^2 / (36 \times 0.556^2 + 9 \times 25) = 4{,}225 / 236 = 18$. A worrying ratio, resting on very little.

Now the firm's two arrivals, with groups made of age band and licence. The prediction from old claims was made on the last day of September. The last column came in six weeks later.

| | Age index | Ratio expected from last year's claims | Rests on | Ratio that came in |
| --- | --- | --- | --- | --- |
| University | 0.21 | 1.00 (0.98 to 1.02) | 9,209 claims | 1.02 (0.96 to 1.07) |
| Driving school | 0.21 | 1.42 (1.23 to 1.61) | 219 claims | 1.44 (1.37 to 1.50) |

![Two pairs of horizontal bars on a scale of claims for each claim expected. For the university, last year's reweighted claims and the later result both sit at 1.0. For the driving school, the reweighted estimate runs from 1.23 to 1.61 and the later result from 1.37 to 1.50.](07-two-arrivals.svg)
<p align="center">Figure 6: The same age index, two forecasts of harm, and what happened. The upper bar of each pair was available on the first day.</p>

The index could not separate the two, and last year's outcomes could, without waiting for a single new claim. Among 328,500 bookings there were 194 by young drivers with a new licence, and they had 33 claims where the model expected 18. That was sitting in the training data the whole time. Nobody saw it, because 15 claims too many in a year do not show in any average.

Three limits to this method. It can only weigh groups that you thought of, and here it needed somebody to include the licence date. When you have no idea, group by what `tell_apart` finds. It assumes that people in a group behave as they did last year, so it can clear a model of *input* drift and says nothing about concept drift. And the old predictions should come from bookings the model was not trained on, unless it is as simple as this one. A flexible model looks perfect on its own training rows, in every group.

### The model's own word for it

There is a shorter way to estimate quality without labels, and several monitoring tools offer it. A calibrated score *is* a claim about the future. If the bookings in the top tenth have an average score of 16.3%, then 16.3 of every 100 should have a claim, so report that as this month's result.

For the university month this shortcut says 16.3 and the truth, which only the miniature can tell us, is 17.1. For the driving school it says 16.3 as well, and the truth is 26.0. The method asks the model how well it is doing, and a model that has never heard of new licences answers with a clear conscience. It is useful for one thing, telling how much a *known* change of mix should move your numbers when the model is right. As an alarm it cannot work, because it contains no outcome, old or new. If a dashboard shows an "estimated accuracy" for a month whose labels have not arrived, ask which of the two it is: last year's outcomes with new weights, or the model's word.

## Watching predictions

The predictions layer is the cheapest summary of everything. If anything that matters has changed, the scores usually move. Watch the average score, a few of its quantiles, and either the share of bookings above a fixed line or the score at which the top tenth begins, each day and for each large slice: channel, depot group, van size.

A sudden step is easy to see. A slow slope is not, because no single day is far from normal. Say the average predicted chance of a claim usually sits at 4.0%, moving by about 0.15 points from day to day. A slope of 0.03 points a day needs 15 days to raise it to 4.45%, three standard deviations up. A *cumulative sum*, or CUSUM, published by E. S. Page in 1954 for inspecting factory output, gathers evidence faster by adding up small excesses until they become convincing.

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

The sum passes 0.5 on day 7, and the function returns `(6, "up")`, counting from zero. A fixed line at 4.45% would not have fired at all over these days. Days 1 to 3 show the slack at work: small wobbles on either side of 4.0 leave the sum at zero.

### What a running sum costs

The trace is convincing because it was chosen to be. A fair comparison asks how often each detector cries wolf, and only then how fast it is. Both can be measured by running them on thousands of made-up days.

### Python
```python
def days_until(watch, change, runs=400, longest=2000, seed=4, target=4.0, wobble=0.15):
    """Average number of days until `watch` first fires on made-up daily averages.

    change(day) is added to the target; watch(values) returns a position or None."""
    rng = random.Random(seed)
    total = 0
    for _ in range(runs):
        values = [target + change(day) + rng.gauss(0, wobble) for day in range(longest)]
        fired = watch(values)
        total += longest if fired is None else fired + 1
    return total / runs


def fixed_line(values, target=4.0, distance=0.45):
    """Position of the first value at least `distance` from the target."""
    return next((i for i, v in enumerate(values) if abs(v - target) >= distance), None)


def running_sum(values, slack=0.1, limit=0.5, target=4.0):
    found = cusum(values, target, slack, limit)
    return found[0] if found else None
```

| Watch | Days between false alarms | Lasting step of 0.15 | Step of 0.3 | Step of 0.6 | Slope of 0.03 a day |
| --- | --- | --- | --- | --- | --- |
| A line 0.45 from the target | 391 | 45 | 6.8 | 1.2 | 11 |
| Running sum, limit 0.5 | 237 | 9.4 | 3.2 | 1.5 | 8.2 |
| Running sum, limit 0.6 | 497 | 11 | 3.7 | 1.8 | 8.9 |

Compare the first row with the last, since those two cry wolf about equally rarely, once a year or less. For a small step that stays, the running sum needs 11 days and the line 45. For a large step the line is slightly quicker. For a slope the difference is only two days: the line does better than the arithmetic promised, because it does not wait for the level to reach 4.45%, only for one unlucky day to be pushed over it.

![Days until the alarm against the size of a lasting step, from 0.1 to 0.6 points, on a logarithmic scale. The curve for a fixed line starts at 100 days and falls steeply; the curve for a running sum starts at 26 and falls gently. They cross near 0.4 points.](07-running-sum.svg)
<p align="center">Figure 7: Two watches with about the same number of false alarms. Below a step of about 0.4 points the running sum is quicker, and it is far quicker for the small ones.</p>

So keep both. The line catches the broken pipeline this morning, and the sum catches the shift that no morning would show. The table also explains the middle row. Lowering the limit from 0.6 to 0.5 buys less than two days on any change, and doubles the false alarms. With one measure that is a fair trade. With forty of them, it is one more pointless investigation every eleven days.

### Days are not alike

The simulation assumed that days differ only by luck. Real days have habits. At the van-hire firm, weekend customers are more often new and hire larger vans, so Saturday's average score is higher than Tuesday's every week. Give the made-up days such a pattern, 0.1 points under the target from Monday to Wednesday and 0.15 over it at the weekend, and leave everything else healthy. The running sum with limit 0.6 now raises a false alarm every 110 days instead of every 497, because Friday, Saturday and Sunday arrive in a row and lean the same way.

The remedy is to remove the habit before adding up. Compare each day with the usual value *for that weekday*, or run the sum on whole weeks. Bank holidays, paydays and school terms need the same care, and a short list of dates that everybody can edit does more here than a clever method. The general rule: a detector that adds things up believes that each day is fresh evidence, so give it numbers in which one day tells you nothing about the next.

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

On the first of November the excess rose from £250 to £1,000. Two weeks later the firm ran this on every booking returned in the last six weeks, grouped by how long ago. The counts are invented; the last column applies `ratio_range` to them.

| Returned | Bookings | Average predicted | Reported share | Expected so far | Claims so far | Ratio | Rough 95% range |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 to 6 days ago | 5,400 | 4.0% | 55% | 118.8 | 83 | 0.70 | 0.55 to 0.86 |
| 7 to 13 days ago | 6,300 | 4.0% | 75% | 189.0 | 134 | 0.71 | 0.59 to 0.84 |
| 14 to 27 days ago | 12,600 | 4.7% | 85% | 503.4 | 518 | 1.03 | 0.94 to 1.12 |
| 28 to 41 days ago | 12,600 | 4.7% | 95% | 562.6 | 585 | 1.04 | 0.96 to 1.13 |

The two older groups, all from before the change, are close to 1. The two groups since the change are at 0.7, with ranges that stay well below 1: claims are arriving at 70% of the pace the model expects. The inputs moved in the same week, but only back to the mix of last year, as the students left, and nothing in them pointed at fewer claims. Without this table, the firm would have found out about four weeks later.

One property of this ratio is easy to miss and worth a great deal. It is already corrected for the mix of customers. While the students were booking, the expected claims rose with them, to 4.7%, and the ratio stayed near 1. A chart of the plain claim rate would have dropped on the first of November for two reasons at once, fewer students and a higher excess, and nobody could have said how much of the drop belonged to which.

### A running sum for claims

The table was made because somebody thought of making it, two weeks after a change that everybody knew about. The next change may come without an announcement. So run the comparison every day, on the claims found at the return desk, and add up the evidence.

### Python
```python
def claims_sum(days, ratio, limit=5.0):
    """First position at which claims running at `ratio` times the expected pace are
    confirmed. days holds (claims, expected claims) for each day, oldest first."""
    evidence = 0.0
    for i, (claims, expected) in enumerate(days):
        evidence = max(0.0, evidence + claims * math.log(ratio) - expected * (ratio - 1))
        if evidence > limit:
            return i
    return None
```

Each day contributes the logarithm of how much better "claims run at `ratio` times the expected pace" explains the count than "claims run as expected" does. A day with few claims speaks for a ratio of 0.7 and raises the sum; an ordinary day lowers it. Nothing below zero is remembered, exactly as in `cusum`.

About 20 claims a day are found at the desk. At a limit of 5, the watch for 0.7 fires falsely about once in two years, and when the pace really falls to 0.7 it fires after 5 days on average. The twin watch for claims at 1.4 times the pace needs about 5 days too. The final labels would have said the same thing after six weeks and four days. Run the two watches side by side, one for each direction, and choose their ratios from the business: 0.7 and 1.4 are the changes at which this firm would alter the deposit.

### The total can be right and the model wrong

Suppose the nightly job that joins customers to their history slips by one row. Every booking now carries somebody else's history. No value is blank, none is impossible, and the share of regular customers is exactly what it was, so the index for that fact is zero. The average score hardly moves. And the ratio of claims to expected claims, the best instrument so far, says 0.99.

### Python
```python
def ratio_by_score(bookings, predict, edges):
    """Claims over expected claims for each band of the score, lowest band first, as
    (bookings, expected, claims, ratio)."""
    totals = [[0, 0.0, 0] for _ in range(len(edges) + 1)]
    for _, facts, claimed in bookings:
        p = predict(facts)
        band = totals[bisect_right(edges, p)]
        band[0] += 1
        band[1] += p
        band[2] += claimed
    return [(n, due, claims, claims / due if due else None) for n, due, claims in totals]


def mix_up(bookings, position, rng):
    """The fault of a join that is out of step: one fact lands on the wrong bookings."""
    column = [facts[position] for _, facts, _ in bookings]
    rng.shuffle(column)
    return [(day, (*facts[:position], value, *facts[position + 1:]), claimed)
            for (day, facts, claimed), value in zip(bookings, column)]
```

`mix_up` makes that fault on purpose, and `ratio_by_score` splits the ratio by the score that the model gave. Here is one month of 27,000 bookings, healthy and then broken.

![Pairs of bars showing claims over expected claims by score band. Healthy: 0.98, 1.07, 0.98 and 0.97. With history mixed up: 1.62 for scores under 2 per cent, 1.28, 0.97, and 0.61 for scores over 8.5 per cent. For all bookings together both are 0.99.](07-score-bands.svg)
<p align="center">Figure 8: The same month before and after the join slipped. The total cannot tell them apart.</p>

The total is right because mixing up the histories moves risk between bookings and creates none. Those wrongly scored high and those wrongly scored low cancel. Split by score and the fault is plain. Bookings scored under 2% have 1.62 times the claims expected, and the ones over 8.5%, the ones that pay the deposit, only 0.61 times. The model has become timid without knowing it: its AUC has fallen from 0.74 to 0.65, and it still speaks with its old confidence.

This tilt, too many claims at the bottom and too few at the top, is the signature of facts that have stopped telling bookings apart, whatever the cause. A stale feature does it slowly, and a broken join does it overnight. Watch four numbers where you had one: the ratio in each band of the score. It needs no new data.

### How small may a group be?

Once the ratio works for the firm, everybody wants it for their own depot. Here is what one month can say, if the true ratio is 1 and if it is 1.4.

| Group | Claims expected in a month | Healthy group: ratio usually between | Group at 1.4: usually between |
| --- | --- | --- | --- |
| One depot | 27 | 0.65 and 1.42 | 0.98 and 1.89 |
| Five depots | 135 | 0.84 and 1.18 | 1.20 and 1.61 |
| The whole firm | 1,080 | 0.94 and 1.06 | 1.33 and 1.47 |

In a single month, a depot with 40% too many claims may look like a healthy one, and with forty depots about two healthy ones will fall outside their range every month. A league table of depots by ratio is therefore mostly a table of luck, with the smallest depots at both ends. Three things help. Take two months instead of one, after which the range at 1.4 no longer reaches 1. Watch groups of depots that share something, such as a garage or a manager. And before ranking anything, pull each ratio towards 1 by adding the same number to both counts.

With 50 as that number, a depot with 12 claims against 6 expected goes from a ratio of 2.0 to $62/56 = 1.11$. One with 151 against 108 goes from 1.40 to $201/158 = 1.27$ and is now ahead, as it should be, since its excess is the one that luck does not explain. How much to add depends on how much depots really differ. If last year's pulled ratios predict this year's better with 50 than with 20 or 200, then 50 is right.

## Fewer, or later?

There is a catch in every ratio based on partial labels. It cannot tell *fewer claims* from *claims reported more slowly*. A higher excess might make drivers careful, or make them dispute damage for longer, which delays claims without preventing them. In the first case the model now overstates risk. In the second only the reporting curve has changed, and correcting the model would be a mistake that takes two months to show.

One way out is to look at claims whose timing the driver cannot influence. Damage found at the return inspection does not depend on anybody reporting it, so run the same table on those claims alone, against their own curve. If they have fallen too, the drop is real.

The other way works even without such a group. It is borrowed from insurers, who have lived with late claims for much longer than anyone has had models, and who call it the *chain ladder*. Put the claims in a triangle, one row for each week of return, and count what was known at the end of that week, one week later, two weeks later, and so on. Then study how rows *grow*.

### Python
```python
REPORTED = [(0, 0.55), (7, 0.75), (14, 0.85), (28, 0.95), (42, 1.0)]


def report_delay(rng, curve=REPORTED):
    """Days from the return to the report, for one claim."""
    u = rng.random()
    if u <= curve[0][1]:
        return 0
    for (start, low), (end, high) in zip(curve, curve[1:]):
        if u <= high:
            return math.ceil(start + (u - low) / (high - low) * (end - start))
    return curve[-1][0]


def make_triangle(weeks, change, fewer=1.0, later=0, per_week=252, seed=6):
    """Made-up claims by week of return. Row w holds the number known at the end of week
    w, of week w + 1, and so on up to the last week. From week `change` on, claims happen
    `fewer` times as often, and any not found at the return desk arrive `later` days later."""
    rng = random.Random(seed)
    rows = []
    for week in range(weeks):
        after = week >= change
        known = [0] * (weeks - week)
        for _ in range(rng.binomialvariate(6300, per_week / 6300 * (fewer if after else 1))):
            delay = report_delay(rng)
            if after and delay:
                delay += later
            first = (rng.randrange(7) + delay) // 7         # weeks until somebody knows
            for i in range(first, len(known)):
                known[i] += 1
        rows.append(known)
    return rows


def growth(rows, age, weeks):
    """Claims known `age + 1` weeks after the week of return, over those known at `age`,
    for the given weeks of return. None if no week is old enough."""
    pairs = [(rows[w][age], rows[w][age + 1]) for w in weeks if len(rows[w]) > age + 1]
    before = sum(a for a, _ in pairs)
    return sum(b for _, b in pairs) / before if before else None


def ladder(rows, weeks, last=6):
    """What each week's claims will add up to if they grow as those of `weeks` did."""
    totals = []
    for known in rows:
        total = known[-1]
        for age in range(len(known) - 1, last):
            total *= growth(rows, age, weeks) or 1.0
        totals.append(total)
    return totals
```

`make_triangle(16, 12)` gives sixteen weeks of returns in a quiet world; the change arrives in week 12. Look at the last four rows in two different worlds. In the first, claims happen 0.7 times as often. In the second they happen as often as ever, and any that is not found at the desk is reported three weeks later than it used to be.

| Week of return | Fewer: known at the end of the week, then one, two and three weeks later | Later: the same |
| --- | --- | --- |
| 12 | 103, 136, 148, 158 | 126, 126, 126, 154 |
| 13 | 115, 143, 152 | 112, 112, 112 |
| 14 | 107, 138 | 159, 159 |
| 15 | 116 | 115 |

If each row is carried forward with the growth of the twelve quiet weeks, which is what `ladder` does, the first world projects 170, 173, 172 and 184 claims, and the second 166, 127, 198 and 183. The usual number is about 252. Both look like a fall of a third, and only the first one is.

Now compare the growth itself. In quiet weeks, the claims known one week later are 1.27 times those known at the end of the week of return.

| Growth of the rows since the change | First week | Second week |
| --- | --- | --- |
| Quiet weeks, for comparison | 1.27 | 1.10 |
| Fewer claims | 1.28 | 1.08 |
| Later reports | 1.00 | 1.00 |

![Two charts of claims known so far, as a multiple of those known at the end of the week of return. In both, a dashed curve for the quiet weeks climbs to about 1.5. On the left, the line since the change follows it. On the right, the line since the change stays flat at 1.0.](07-triangle.svg)
<p align="center">Figure 9: Fewer claims grow as claims always did. Late claims do not grow at all, until they arrive.</p>

A fall in the *number* leaves the growth alone, and a change in *speed* shows in the growth and nowhere else. The answer is there after one extra week. So put two lines on the dashboard: the ratio of claims to expected, and the growth of the newest complete week. When the first moves and the second does not, believe the first.

Chapter 2 warned against measuring a reporting curve from recent rows, because only their quick claims have arrived. The triangle keeps to that rule. Each growth factor compares the *same* weeks at two ages and leaves out any week too young to have reached the second.

## The world, or the record?

In the second winter the depots changed to a new inspection firm, in three waves because the training took time. In the weeks after the first wave, the ratio of claims to expected claims at those depots rose from 0.97 to 1.47. It was also the coldest spell of the year.

Two people at the firm had an explanation. The operations manager said ice. The claims manager said the new inspectors photograph every scratch. If it is ice, claims will fall again by themselves and the model needs nothing. If it is the inspectors, the meaning of the word "claim" has changed, for good.

Chapter 2 settles such questions by having one batch judged under both rules. It is the best method, and it needs the vans, which had gone. What the firm did have was the staircase: the depots changed at *different times*. Cold does not care which depot has a new contract, and the contract does not care about the date.

### Python
```python
def make_waves(starts=(8, 14, 19), weeks=26, step=1.2, seed=19):
    """Made-up weekly claims as (week, wave, claims, expected). The depots change to a
    new inspection firm in waves, which record `step` times as many claims. In weeks 8
    to 13 a cold spell raises claims by a quarter at every depot."""
    rng = random.Random(seed)
    rows = []
    for week in range(weeks):
        for wave, start in enumerate(starts):
            pace = (step if week >= start else 1.0) * (1.25 if 8 <= week <= 13 else 1.0)
            rows.append((week, wave, rng.binomialvariate(2100, 0.04 * pace), 84.0))
    return rows


def ratio_by(rows, clock):
    """Claims over expected, added up over the rows that share a value of clock(week, wave)."""
    seen, due = Counter(), Counter()
    for week, wave, claims, expected in rows:
        seen[clock(week, wave)] += claims
        due[clock(week, wave)] += expected
    return {tick: seen[tick] / due[tick] for tick in sorted(due)}


def switched_against_rest(rows, starts):
    """How much higher the ratio is at depots that have switched than at depots that have
    not, comparing them only within the same week."""
    claims = due = 0.0
    for week in sorted({row[0] for row in rows}):
        now = [row for row in rows if row[0] == week]
        rest = [row for row in now if week < starts[row[1]]]
        moved = [row for row in now if week >= starts[row[1]]]
        if rest and moved:
            pace = sum(row[2] for row in rest) / sum(row[3] for row in rest)
            claims += sum(row[2] for row in moved)
            due += pace * sum(row[3] for row in moved)
    return claims / due if due else None
```

The listing contains both causes, so that we can see whether the method finds them. The cold adds a quarter everywhere in weeks 8 to 13. The new inspectors record 1.2 times as many claims from the week they start, which is week 8, 14 or 19 depending on the wave.

![Two charts of claims over expected claims. By the calendar, the line rises from about 1 to between 1.2 and 1.4 in the shaded cold weeks and settles near 1.15 afterwards. By weeks since each depot switched, the line lies near 1.07 before zero and near 1.23 after it.](07-waves.svg)
<p align="center">Figure 10: One set of claims on two clocks. A change in the weather lines up on the calendar; a change in the record lines up on the day of the switch.</p>

Redrawing the chart on the second clock already helps. A number is better, and `switched_against_rest` gives one: *within each week*, how do the depots that have switched compare with those that have not? In the cold weeks the depots still waiting for the new inspectors ran at 1.22. That is the ice, on its own. The first wave ran at 1.47 in the same weeks, and 1.47 over 1.22 is 1.2. Over all weeks in which such a comparison is possible, the switched depots recorded 1.19 times as many claims as the others. On 100 other invented winters with the same causes, the answer lay between 1.11 and 1.32, around the true 1.2.

So both managers were right, and their shares could be told apart: ice, about a quarter, melting; inspectors, about a fifth, permanent. The model was left alone for the ice. For the inspectors, the firm split the label in two, *damage to repair* and *mark recorded*, because the deposit exists to cover repairs, and a photographed scratch costs nothing.

The lesson for next time is to *ask* for the staircase. Whenever something that feeds your labels must change, a form, a supplier, a rule, a sensor, have it change at some places before others, and choose the order at random if you can. It costs the project a few weeks and makes its effect measurable for ever. A change that happens everywhere on one Monday can never be told apart from everything else that happened that week.

## Eight changes, four watchers

Which watcher sees which change, and how fast? Most teams answer from memory of their last incident. In the miniature it can be measured. The next listing makes one summary for each day of returned vans, and runs four watchers over sixty days of them: the number of requests, the index of each fact, the running sum of the average score, and the two running sums for claims at the return desk.

### Python
```python
def make_day_books(world, chance, predict, days, rng, asked=900, found=0.55, garble=None):
    """One summary for each day of returned vans: the number of requests, the count of
    each fact's values, the average score, and claims seen at the return desk with the
    number the model expects there. `garble` is what a broken pipeline does to the facts."""
    cells, shares = list(world), list(world.values())
    books = []
    for _ in range(days):
        n = rng.binomialvariate(2 * asked, 0.5)
        counts, total, claims = [Counter() for _ in FACTS], 0.0, 0
        for facts in rng.choices(cells, shares, k=n):
            claims += rng.random() < found * chance[facts]
            seen = garble(facts, rng) if garble else facts
            total += predict[seen]
            for counter, value in zip(counts, seen):
                counter[value] += 1
        books.append({"asked": n, "counts": counts, "score": 100 * total / n,
                      "claims": claims, "expected": 0.55 * total})
    return books


def first_warnings(books, usual, target, one_in=1000):
    """The first day (from 1) on which each of four watchers fires, or None."""
    def moved(book):
        n = book["asked"]
        for name, counter, shares_then in zip(FACTS, book["counts"], usual):
            terms = [((counter[v] + 0.5) / (n + 0.5 * len(shares_then)), s)
                     for v, s in enumerate(shares_then)]
            index = sum((new - s) * math.log(new / s) for new, s in terms)
            if index > chance_limit(len(shares_then), n, 10 ** 9, one_in):
                return True
        return False
    alarms = {
        "requests": next((i for i, b in enumerate(books) if abs(b["asked"] - 900) > 75), None),
        "facts": next((i for i, b in enumerate(books) if moved(b)), None),
        "scores": running_sum([b["score"] for b in books], limit=0.6, target=target),
    }
    pairs = [(b["claims"], b["expected"]) for b in books]
    tests = [claims_sum(pairs, ratio) for ratio in (0.7, 1.4)]
    alarms["claims"] = min((t for t in tests if t is not None), default=None)
    return {name: None if day is None else day + 1 for name, day in alarms.items()}
```

Each of eight changes was made on day 1 and run eleven times. They are of the sizes met in this chapter, with four additions: a fifth of the requests lost, inspectors who record about a third more claims at the desk, nights sent as "none" in 30% of bookings, and the driving school. All the watchers were set to stay quiet in a world where nothing changes, and there, in eleven runs of sixty days, none of them fired in more than four.

![A table of circles. Rows are eight changes, columns are requests, facts, scores and claims. Phone bookings lost: requests on day 1. App sends nights as none: facts day 1, scores day 3. University: facts day 1, scores day 2. Driving school: facts day 1, scores day 1, claims day 3. Young take large vans: scores day 36. Ice: claims day 3. Higher excess: claims day 5. Stricter inspectors: claims day 5.](07-who-notices.svg)
<p align="center">Figure 11: Who notices what, and on which day. Without the requests, the scores or the claims, some row would be empty. The facts add no row of their own, and they are the ones that name the field.</p>

Read the figure by columns first. The *facts* column is the quickest and the least informative: it fires on day 1 for a broken app, a harmless partnership and a harmful one, and cannot say which is which. The *claims* column is a few days slower and only speaks when something is wrong with the model's chances. The *requests* column catches a single row, one that all of the others miss, because the bookings that never arrive are missing from every average.

Then read it by rows. Ice, a higher excess and stricter inspectors light exactly the same circle. The monitors can tell you *that* the link between facts and claims has changed, and nothing in them says why. That takes the ideas of the last two sections, or a conversation with somebody who was there.

Two rows deserve a second look. The broken app, which sends "none" for the number of nights in 30% of bookings, does not raise the claims alarm within sixty days in most runs. The scores drop only a little, and the riskier long rentals hide among the short ones. It is a fault that a team watching only results would live with for months. And the young drivers in large vans, the change of October, are nearly invisible here because the miniature was run at last year's level of young drivers. A monitor set to a year when a group was small is blind to what that group does.

If you can afford only two of the four, take scores and claims: together they cover seven rows out of eight. Then add the count of requests, which is a single line of code. The facts come last in that order, because they find nothing that the others miss. What they add is an address. An alarm from the scores says that something is different, and the facts say that it is the number of nights.

## An alarm needs an owner and a plan

Write down what to do when it goes off: who looks, what they check first, and how to go back to the previous model. An alarm that fires every day will be ignored on the day it matters.

The arithmetic of false alarms is unforgiving. The van-hire model has 25 features. Check each against two references, for the whole firm and for 8 depot groups, once a day: $25 \times 2 \times 9 = 450$ checks a day. If each check is set so that it fires by chance only 1 time in 100, that is still 4.5 false alarms every day. Within a fortnight, nobody reads them.

Four habits keep the count down. Alarm on the summaries that matter most, the predictions and the results, and use feature checks to explain an alarm rather than raise one. Require persistence. Route alarms by tier. And review them monthly, raising the line on any that fired without a cause.

| Tier | Example | Who hears | How fast |
| --- | --- | --- | --- |
| Page | 30% of a field out of range; requests down by half | The person on call | Minutes |
| Ticket | Average score up for three days; claims ratio below 0.8 | The model's owner | Next working day |
| Dashboard | Driver age index at 0.12 | Anyone who looks | Weekly review |

### What persistence buys

Asking for two days out of three above the line sounds like a small change. For 450 checks that each fire by luck one day in a hundred, it takes the count from 4.4 false alarms a day to 0.08, one every thirteen days, provided that one day's luck says nothing about the next. It usually says something. A public holiday, a late file or a sale lasts for several days, and so does its effect on a check. When each day keeps half of yesterday's deviation, the same rule gives 0.67 a day, eight times as many. Persistence still helps a great deal, and it helps less than the simple sum promises.

The price is one day of delay. For a ticket that is cheap, and for the page tier it is not: a field that is 30% impossible should never wait for a second opinion.

### Set the lines by replaying last year

There is a better way to choose limits than arguing about them. Take the last twelve months of daily values, run the proposed alarms over them, and count. Every alarm that would have fired gets a label from the people who were there: *real and useful*, *real and harmless*, or *nothing*. Then move the lines until the firm can live with the number of the last two and has lost none of the first.

The van-hire firm did this with its first draft of 450 checks and found 1,600 alarms in a year, of which it could connect 23 to anything that anybody had done. The version it kept had 31 alarms in the replay. Two of the 23 real events were missed, both of them price changes at a single depot, and that was written down next to the lines so that nobody would later believe that those are covered.

### The first questions

When an alarm fires, the first question is always the same, because the answer decides everything after it: *did something upstream change?* Look at release notes for the apps and pipelines, schema changes, a new data source, a new depot. Figure 12 shows the steps that follow.

![A flow chart. An alarm leads to the question "did anything upstream change?". Yes leads to "fix the pipeline and replay". No leads to "is quality hurt?", checked with partial labels and slices. No leads to "note it and watch". Yes leads to "only the overall rate moved?". Yes leads to "recalibrate". No leads to "fall back if needed, then retrain".](07-alarm-steps.svg)
<p align="center">Figure 12: A runbook for a drift alarm. Rule out plumbing first, then ask whether quality is hurt before reaching for a new model.</p>

The firm's incidents take different paths through the figure. The months-for-years release was fixed and replayed. The university drivers were noted and watched. The icy January was recalibrated. The higher excess led to retraining. Two later sections take the last two in turn.

Whatever the path, keep a fallback ready: here the previous model and, behind it, a rule asking for deposits from drivers under 25 or less than two years past their test. Chapter 6 describes how to make the switch fast. Drift adds one question to it, which is whether the fallback is any better. The previous model was trained on an even older world. Against a broken pipeline it reads the same broken field. Going back helps when the *new model* is at fault, and seldom when the world is.

So write into the runbook which fallback answers which alarm. For a broken field it is the rule, with any part of it that reads the same field switched off. For a wrong level it is a shift, described below. For a model that has gone bad after its own release it is the previous one. A single button marked "roll back" invites the wrong answer in two cases out of three.

## Monitors that cannot fire

A monitor that has been green for a year has either watched a healthy system or has not been watching. From the outside the two look the same. Here are the ways in which a check can be silently unable to fire, all of them taken from ordinary, sensible-looking code.

**The picture is redrawn every day.** Bands are cut with `quantile_edges`, and somebody passes the *new* data to it, or lets a library choose new edges on each run. Tenths of today's data always hold a tenth of today's data each. For two samples whose index with fixed edges is 0.70, a drastic change, the version that cuts new edges on each side reports 0.0. It will report 0.0 for any change whatever.

**The evidence is dropped first.** The preparation step removes rows with blanks, and the monitor reads its output. The check for blanks is then always clean, because the blanks have been deleted. Watch the data where it *enters*, and count the rows that each step removes.

**The number is fixed by the rule.** Under a top-tenth rule the share of bookings asked for a deposit is 10% whatever happens to the scores, by construction. Watching it proves that the sorting works. The useful number is the other one, the score at which the tenth begins.

**Opposites cancel.** One depot group's average age rises by two years and another's falls by two. The firm's average does not move. Figure 8 showed the same thing with claims.

**The reference comes along.** A trailing window of four weeks moves with the drift. This one is common enough to have its own incident below.

**The job did not run.** A check that never ran raises no alarm, and on most dashboards its last green value stays on display. This is the easiest of the six to fix, and it needs a second, very small program.

### Python
```python
def overdue(last_seen, now):
    """Names of the jobs that have been silent too long. last_seen holds, for each job,
    (time of its last report, longest silence that is normal)."""
    return sorted(name for name, (seen, normal) in last_seen.items() if now - seen > normal)


def fire_drill(watches, batch, faults):
    """Break a healthy batch in known ways and see which watches notice.

    Each watch takes a batch and returns True if it would raise an alarm. Returns
    {fault: names of the watches that noticed}, and refuses a watch that already fires
    on the healthy batch."""
    jumpy = [name for name, watch in watches.items() if watch(batch)]
    if jumpy:
        raise ValueError(f"these fire when nothing is wrong: {jumpy}")
    return {fault: [name for name, watch in watches.items() if watch(spoil(batch))]
            for fault, spoil in faults.items()}
```

`overdue` is the monitor of the monitors. Each job writes the time at which it finished, and once an hour something that shares no machine or schedule with those jobs asks which names have been silent for too long. With `now` at 100 hours, a daily check last seen at 70 and allowed 26 hours is overdue, and an hourly one last seen at 99 is not. Give the list of names by hand, since a job that never started once cannot appear in a list made from the logs.

### Practise on purpose

The other function treats a monitor as what it is, a detector, and tests it with things it should detect. Take a healthy batch, break it in ways that you know, and look at who notices. Five watches were tried on a month of bookings, against five faults.

| Fault put into the copy | Rows | Facts | Average score | Claims in total | Claims by score |
| --- | --- | --- | --- | --- | --- |
| A third of the rows lost | fires | | | | |
| The app sends "none" for nights | | fires | fires | | |
| History lands on the wrong booking | | | | | fires |
| Claims by regular customers never recorded | | | | fires | fires |
| One claim in twenty never recorded | | | | | |

The last row is the reason to do it. One claim in twenty going missing, spread evenly, puts the ratio at about 0.94, and the firm had drawn its line at 0.90. Nothing fires. Is that acceptable? It costs a little: a level that is a twentieth too low after the next training. The point is that the firm now *knows* the size of what it cannot see. It decided that 0.90 was fine for a ticket and too lax for the gate that guards training data.

Run the drill once a quarter, on a copy, with the alarms going to the usual people under a clear heading that says it is a drill. It tests the code, the routing, and whether the person who receives the message knows what to do with it. The firm's first drill found two watches that worked perfectly and sent their messages to a colleague who had left in March.

`fire_drill` refuses to begin if a watch already fires on the healthy batch, because a watch that always fires passes every drill.

## When only the level has moved

January was icy for two weeks. In those 14 days the vans that came back had 717 claims, where the model expected 506. (As everywhere in the miniature, this is the ice alone, without the higher excess of November.) The ratio was well above 1 in *every* band of the score, from 1.8 at the bottom to 1.3 at the top. That is the signature of a level that has moved while the ranking holds, and it has the cheapest repair in this chapter. (Some lean of this kind is expected, since ice multiplies a small chance by more than a large one, as the numbers below show. The rest of it is luck: few claims fall in the lowest band.)

Chapter 5 explains recalibration with a fitted map. When there is little data and no sign of a tilt, one number is enough: add the same amount to every booking's log-odds, chosen so that the expected claims match the ones seen.

### Python
```python
def level_shift(chances, claims):
    """The number to add to every log-odds so that the chances add up to `claims`,
    which must lie strictly between 0 and the number of bookings."""
    odds = [math.log(p / (1 - p)) for p in chances]
    low, high = -20.0, 20.0
    while high - low > 1e-9:
        middle = (low + high) / 2
        if sum(sigmoid(o + middle) for o in odds) < claims:
            low = middle
        else:
            high = middle
    return (low + high) / 2
```

For the two icy weeks the answer is 0.385. In the miniature the ice had added 0.4, so the estimate from 12,600 bookings is close. A booking with a 4% chance becomes 5.8%, and one with 20% becomes 26.9%. On the log-odds scale both moved by the same amount. Multiplying every chance by 1.42 would also match the total, and it would push a 75% booking above 100%.

Three practical points. First, only the *chances* change. The order of the bookings is the same to the last one, so the top-tenth rule asks exactly the same people as before. A fixed line does not: at 8.5%, it now asks 20.4% of customers and not 9.6%. If the line came from money, a deposit worth asking for whenever a claim is likelier than 8.5%, then that is the right answer to a dangerous fortnight. It is also twice as many awkward talks at the desk, so tell the depots before you do it.

Second, claims seen in the last two weeks are not all of the claims there will be. Match the shift to the claims *expected so far*, with each booking's chance multiplied by the share that is usually reported at its age. Exercise 13 does this.

Third, give the shift an end. Ice melts, and a correction that nobody remembers becomes next spring's mystery, with a ratio of 0.7 and no cause in sight. The firm stores each shift with a reason, an owner and a date on which it switches itself off unless somebody renews it.

`level_shift` halves an interval until it is tiny, so it always stops, but it has no sensible answer when no booking had a claim or all of them did. Wait for more data in those cases.

### One ticket, from first line to last

The steps are easier to remember in the order in which somebody took them. This is the ticket for the ice, with times. The counts in the table are from the miniature, and the rest is told around them.

**Thursday, 07:10.** The running sum for claims at the desk, watching for 1.4 times the usual pace, has crossed its limit of 5. The message shows the three days behind it.

| Day | Expected at the desk | Found | Evidence so far |
| --- | --- | --- | --- |
| Monday | 19.4 | 32 | 3.0 |
| Tuesday | 19.5 | 28 | 4.6 |
| Wednesday | 20.3 | 32 | 7.3 |

**07:15, plumbing.** No release since Friday. Requests are normal for the week. No field is blank or out of range, and none has an index above its chance limit. The average score is 4.0%. So nothing has moved at the entrance, and the April kind of fault is ruled out in five minutes.

**07:30, is it real?** Three days hold 92 claims, against 59 expected. The rough range for the ratio is 1.25 to 1.89, which excludes 1. The claims come from 36 of the 40 depots, so it is no single depot with a new manager.

**07:45, world or record?** The form at the desk is unchanged and so are the inspectors. The owner rings two depots. Both say the same word.

**08:00, which kind?** All score bands are up, the lowest no less than the highest. So the level has moved, and the ranking is as good as before. This goes to "recalibrate" in Figure 12. There is nothing to retrain, because no model trained today would know about ice from three days of claims.

**08:30, does it change a decision?** The top-tenth rule asks the same people as yesterday. The firm also uses the average chance to set aside money for repairs, and that number is now too low, so a shift is worth making. Three days by themselves suggest 0.49. The owner enters 0.35, because the days that set off an alarm are nearly always more extreme than the ones that follow. The shift is labelled *ice*, carries the owner's name, and will end by itself in three weeks.

**Afterwards.** With the shift in the expectation, the running sum falls back and stays on duty. Eleven days later the shift is recomputed once, to 0.385, from all fourteen icy days. The week after that, the ratio *with* the shift is 0.72. The ice has gone. The shift is removed two days before its end, and the ticket is closed with one line: *weather warnings for the week ahead are free; add them to the Friday review.*

Nothing in this took more than an hour and a half, and no step needed a clever method. It went quickly because each question ruled out half of what was left.

## After a sudden change

The new excess of November was different. The ratio of claims to expected was 0.71 overall, 0.42 for drivers under 25 and 0.79 for those over 30. Young drivers had changed more than anybody, presumably because £1,000 is more money to them. One number cannot repair that, and a new model needs data from after the change, which arrives at the speed of a calendar.

There is a better option than discarding old data: make the cause a feature. The excess is known when the booking is made, so as an input it lets the model learn from the years of bookings at £250 and the few weeks at £1,000 together. Concept drift becomes input drift, which the model can handle. This works only when the cause is recorded at the moment of prediction.

Here are the four things the firm could do, as code.

### Python
```python
def new_excess(facts):
    """What the higher excess does to the log-odds: the young change most."""
    return (-1.0, -0.6, -0.25, -0.25, -0.25)[facts[0]]


def with_cause(facts):
    """Weights for the model's facts, plus one for each age under the new excess.
    `facts` here ends with 1 if the booking was made under the new excess, else 0."""
    width = 1 + sum(len(names) for names in list(FACTS.values())[:SEEN])
    return columns(facts) + ([width + facts[0]] if facts[-1] else [])


def four_answers(before, after):
    """Four ways to go on after a sudden change, from tallies of finished bookings before
    and since. Returns {name: function that gives the chance for some facts}."""
    old = fit_weights(before)
    chances = [score(old, facts) for facts, n, _ in after for _ in range(n)]
    shift = level_shift(chances, sum(hits for *_, hits in after))
    fresh = fit_weights(after)
    both = fit_weights([((*f, 0), n, hits) for f, n, hits in before]
                       + [((*f, 1), n, hits) for f, n, hits in after], with_cause, pull=2.0)
    return {
        "leave it": lambda f: score(old, f),
        "shift the level": lambda f: sigmoid(sum(old[i] for i in columns(f)) + shift),
        "only new data": lambda f: score(fresh, f),
        "cause as a fact": lambda f: sigmoid(sum(both[i] for i in with_cause((*f, 1)))),
    }
```

The last one keeps every weight that the old data taught it about vans, nights and history, and learns five new numbers, one for each age band under the new excess. The `pull` in `fit_weights` holds those five near zero until the data insists.

![Typical error of a chance in points against weeks of finished bookings since the change, from 1 to 16. Leaving the model alone stays at 2.1. Shifting the level stays near 1.0. Training on new data only falls from 0.90 to 0.58. Using the cause as a fact falls from 0.74 to 0.56 and is lowest throughout.](07-after-change.svg)
<p align="center">Figure 13: Four answers to a sudden change. The shift is most of the repair on the first day and never gets better; the cause as a fact is best at every point.</p>

The error here is the typical distance between the model's chance and the true one, in points, which only a made-up world can tell us. Leaving the model alone costs 2.1 points, on chances that now average 2.8%. The shift halves that from a single week of data, and more weeks do not improve it, because its error is one of *shape*. Training on new data alone starts at 0.90, and after sixteen weeks it is nearly as good as anything. The cause as a fact begins at 0.74 and is ahead all the way. Its lead is largest when it is needed, in the first month.

The error in the *ranking* is much smaller than the error in the chances. In the tenth with the highest scores, 9.2 bookings in 100 lead to a claim if the old model does the choosing, and 9.4 if the best of the four does. A firm that uses only the top tenth would hardly have noticed the change. A firm that uses a fixed line, or that multiplies the chance by £600 to price something, would have been badly wrong. Before you hurry, ask which of the two you are.

Put the answers on a calendar, because the weeks in the figure are weeks of *finished* bookings, and a booking takes six weeks to finish.

| Time since the change | What is known | What to do |
| --- | --- | --- |
| Day 0 | The change itself, if anybody told you | Mark the date; keep a daily count of claims at the desk |
| About a week | Claims at the desk run at 0.7 of the usual pace | Shift the level, using claims so far |
| Two to six weeks | The growth of the triangle is normal; young drivers have changed more | Shift each age band by itself, if the counts allow |
| Seven to ten weeks | One to four weeks of finished bookings | Retrain with the cause as a fact |
| Six months | Plenty | Train as usual, and keep the fact |

The first row carries the condition that matters. The pricing department had known the date of the new excess for three months. The model's owner heard of it from a graph. No detector is as fast as being told, and the cheapest improvement to this firm's monitoring was an invitation to the pricing meeting.

## Training again

You can retrain on a schedule or when quality drops. A schedule is simpler. Either way, treat the new model as a stranger: test it against the current one on the latest data and send it through the same careful launch.

| Approach | How it works | Strength | Weakness |
| --- | --- | --- | --- |
| On a schedule | Every month, on the latest matured data | Simple, predictable, well rehearsed | Slow to react; often retrains for nothing |
| On a trigger | When results or a drift alarm say so | Retrains when there is a reason | Only as good as the alarm, and results come late |
| Continuously | Every day, on whatever arrived | Always fresh | Learns bugs as fast as it learns the world; needs automatic gates |

Most teams should do the first, with the second as an exception. Between them lie two numbers that people tend to pick by feel, how often to retrain and how much history to use. Both can be measured.

### How fast does a model age?

Take models trained at several past dates and score them on the months that followed. In the miniature, let the world move slowly in the background. Reversing cameras reach the large vans, a few more each month, and long rentals get riskier.

### Python
```python
def passing(months, speed=1.0):
    """How the world has moved after some months: a function of the facts to add to the
    log-odds. Reversing cameras tame the large vans, and long rentals get riskier."""
    def moved(facts):
        change = {0: 0.01, 2: -0.05}.get(facts[1], 0.0)
        change += {0: -0.02, 2: 0.04}.get(facts[2], 0.0)
        change += {0: 0.02, 1: -0.03}.get(facts[3], 0.0)
        return speed * months * change
    return moved


def judge(predict, world, level=0.0, share=0.1):
    """Exact marks for a model on a world we made: (typical error of a chance, in
    points; claims per 100 bookings among the `share` with the highest scores)."""
    cells = [(predict(facts), true_chance(facts, level), s) for facts, s in world.items()]
    miss = math.sqrt(sum(s * (p - q) ** 2 for p, q, s in cells))
    left, caught = share, 0.0
    for p, q, s in sorted(cells, reverse=True):
        taken = min(left, s)
        caught += taken * q
        left -= taken
    return 100 * miss, 100 * caught / share


def sample_tally(world, level, n, rng):
    """n bookings, grouped by their facts: (facts, how many, how many claimed)."""
    many = Counter(rng.choices(list(world), list(world.values()), k=n))
    return [(facts, k, rng.binomialvariate(k, true_chance(facts, level)))
            for facts, k in sorted(many.items())]


def fading(months, half_life):
    """Tallies of past months, newest last, joined with weights that halve with age."""
    many, hits = Counter(), Counter()
    for age, month in enumerate(reversed(months)):
        weight = 0.5 ** (age / half_life)
        for facts, n, claimed in month:
            many[facts] += weight * n
            hits[facts] += weight * claimed
    return [(facts, many[facts], hits[facts]) for facts in sorted(many)]
```

`fading` builds the training set from past months, with weights that halve every `half_life` months, and `judge` marks a model against the truth. The table compares a model that was trained once and left alone with one that is retrained every month.

| Months since training | Left alone: AUC | Left alone: claims per 100 deposits | Retrained every month: claims per 100 deposits |
| --- | --- | --- | --- |
| 0 | 0.735 | 13.3 | 13.3 |
| 3 | 0.721 | 11.9 | 12.4 |
| 6 | 0.707 | 10.7 | 12.0 |
| 9 | 0.692 | 9.8 | 11.9 |
| 12 | 0.677 | 9.0 | 11.8 |

Look at the last column before the others. Even the fresh model does worse as the months go by, because this world is becoming harder to predict: the large vans used to be an easy sign and are not any more. If you compare a model's score today with its score at launch, you charge it for that too. Compare it with *a fresh model on the same month*. The gap between the two columns is what age costs, and it grows by about 0.23 claims per 100 deposits for each month.

### How often?

Turn the gap into money. The firm asks for about 2,700 of its larger deposits a month. Each month of age means $2{,}700 \times 0.23 / 100 = 6.2$ fewer risky bookings among them. The deposit prevents about three claims in ten, at £600 each, so the loss is about $6.2 \times 0.3 \times 600 \approx £1{,}120$ a month for every month of age.

Retraining costs something too: three or four days of somebody's time for the checks, the comparison and the launch, say £2,000. If a model is replaced every $T$ months, its average age is $T/2$, and the average cost a month is

$$\frac{K}{T} + \frac{c\,T}{2}, \qquad \text{smallest at } T = \sqrt{\frac{2K}{c}}$$

with $K$ the cost of retraining and $c$ the monthly cost of a month of age.

### Python
```python
def period_cost(months, retrain, worsening):
    """Average cost a month of retraining every `months` months: the retraining itself,
    and a model that costs `worsening` more a month for each month of its age."""
    return retrain / months + worsening * months / 2


def best_period(retrain, worsening):
    return math.sqrt(2 * retrain / worsening) if worsening > 0 else math.inf
```

| Retrain every | Cost a month |
| --- | --- |
| 1 month | £2,560 |
| 2 months | £2,120 |
| 3 months | £2,347 |
| 6 months | £3,693 |
| 12 months | £6,887 |

The best period is 1.9 months, so the firm retrains every second month. The formula matters less than its two consequences. The cost is flat near its lowest point: every month and every quarter are both within a quarter of the best, so do not spend a week arguing between them. And the period moves with a *square root*. If the world speeds up four times, retrain twice as often. If you automate the work and bring $K$ down from £2,000 to £500, the best period halves too, and every month gets cheaper. Automation pays twice.

Two warnings. The formula assumes steady ageing, and sudden changes need a trigger, not a faster clock. And no schedule can make a model younger than its labels. Claims take six weeks to finish, so a model trained this morning has learned from a world that is at least six weeks old. That costs about £1,550 a month in this example, whatever the period. To win it back you need earlier labels, such as the claims found at the desk, and more retraining will not do it.

### How much history?

More rows steady the estimates for rare cases, and recent rows describe the current world. A middle way keeps the history but weights each row by $0.5^{\text{age}/h}$ for a half-life $h$; with $h$ of six months, a row from a year ago counts a quarter as much as one from last week.

The right $h$ depends on how fast the world moves and on how much data a month brings. The next figure tries seven half-lives in a world that stands still, one that moves slowly and one that moves fast, for the whole firm and for one with an eighth of its bookings.

![Two charts of typical error against half-life, from half a month to 24 months. For the whole firm the best half-life is 24 months in a still world, 2 months in a slow one and half a month in a fast one. For the smaller firm the best are 12, 6 and 1 month. The curve for the fast world climbs steeply to the right.](07-history.svg)
<p align="center">Figure 14: How long a model should remember. A faster world asks for a shorter memory, and a smaller firm needs a longer one.</p>

In the slow world the whole firm does best with 2 months and the small firm with 6, and in the fast one with half a month and 1. The curves are also lopsided. When the world moves fast, remembering for too long is by far the worse mistake: for the whole firm, the error at 12 months is almost four times the best one. When it stands still, forgetting too soon costs the big firm almost nothing, and the small firm a doubling of its error.

You cannot see the speed of your own world, but you can let past data choose. Pretend that it is a year ago, train with each half-life on what was finished by then, score the following month, and step forward month by month. The half-life with the best record wins. Do not pick it on the same months that you use to decide whether to launch.

### The gates

Every retrained model passes through gates.

1. **The training data.** It passes the same checks as live traffic, so a broken week cannot become a lesson, and the claim rate is compared for each large group and each month. An incident below shows a model that would have failed only here.
2. **The comparison.** The new model must beat the current one on the latest matured month, overall and on the important slices, by more than chance. That month must be kept out of the new model's training.
3. **The launch.** It goes through the shadow and small-share steps of Chapter 6.

The second gate has an awkward consequence: the most recent month is the most valuable one to learn from, and it has been spent on the test. The usual answer is to do it twice. Train without the last month, compare, and if the *recipe* wins, train again by the same recipe with that month included. The model that goes live was then never tested on held-out data itself, which is one more reason for the shadow run.

If the new model does not win, keep the old one, and do not treat it as a failure. In a month when nothing has moved, the two are equal in all but noise.

### Equal models that disagree

Replacing one model by another that is equally good is not free. Train two models on two different months from an unchanging world. The tenth that they choose has 13.5 claims per 100 for the first and 13.6 for the second, so on any scoreboard they tie. And 9.5% of the deposits go to different people.

To a customer who books the same van for the same weekend every spring, that is a decision that changed for no reason. The desk staff have to explain it. Trained on a year each, two such models disagree about 1.9% of the deposits. So report *how many decisions change* next to the difference in quality, and ask for a real gain before you spend it. If the share is high and the gain is nothing, use more history, or average the new model's chances with those of the current one.

### What retraining does not mend

Retraining updates the numbers in a model and leaves its shape and inputs alone. Several problems in this chapter are out of its reach. Young drivers in large vans need a new fact or a weight for the pair. The driving school needs the licence date as an input. The stricter inspectors need a different label. If the second retraining in a row does not bring the ratio back to 1 in some group, stop retraining and look at what the model cannot see.

## Loops

A model that decides what people see also decides what it learns next. Items it never shows collect no clicks, so it never finds out they were good. Keep a small share of traffic for exploring, and mark that data, because it is the most honest you have.

The van-hire model does not choose what anyone sees, but it does choose who pays a £400 deposit, and that is enough to start a loop. Of the bookings asked for it, about 20% cancel. The drivers who pay it, knowing they have more to lose, have claims on about 9.5% of rentals. Similar bookings without the deposit claim on about 13.5%.

Now retrain. The training data shows high-scoring bookings claiming at 9.5%, because the ones who paid and stayed are the only ones with outcomes. The new model learns the effect of the previous one's decisions, and takes it for the risk of a booking. The next listing plays this out, month after month, in a world where nothing else changes.

### Python
```python
def riskiest(predict, world, share=0.1):
    """{facts: part of these bookings that falls in the `share` with the highest scores}."""
    left, parts = share, {}
    for _, facts in sorted(((predict(f), f) for f in world), reverse=True):
        taken = min(left, world[facts])
        parts[facts] = taken / world[facts] if world[facts] else 0.0
        left -= taken
    return parts


def with_action(facts):
    """Weights for the model's facts, plus one if the last entry says the firm acted."""
    width = 1 + sum(len(names) for names in list(FACTS.values())[:SEEN])
    return columns(facts) + ([width] if facts[-1] else [])


def run_loop(months, world, remains, keep_out=0.0, tell=False, n=27000, seed=5):
    """Retrain every month on last month's bookings, while acting on the riskiest tenth.
    Acting cuts a booking's chance of a claim to `remains` times what it was, and one
    customer in five then cancels, which leaves no outcome at all.

    keep_out: share of the riskiest tenth, chosen at random, that is left alone.
    tell: give the model the action as one more fact, and score as if nobody would act.
    Returns (real, claimed) for each month: claims per 100 that the chosen tenth would
    have if nobody acted, and what the model says that number is."""
    rng = random.Random(seed)
    weights = fit_weights(sample_tally(world, 0.0, n, rng))
    marks = []
    for _ in range(months):
        predict = {facts: score(weights, facts) for facts in world}.get
        chosen = riskiest(predict, world)
        marks.append(tuple(1000 * sum(world[f] * part * chance(f) for f, part in chosen.items())
                           for chance in (true_chance, predict)))
        examples = []
        for facts, k, _ in sample_tally(world, 0.0, n, rng):
            chance = true_chance(facts)
            picked = rng.binomialvariate(k, chosen[facts])
            spared = rng.binomialvariate(picked, keep_out)
            acted = rng.binomialvariate(picked - spared, 0.8)
            alone = k - picked + spared
            examples.append(((*facts, 0), alone, rng.binomialvariate(alone, chance)))
            examples.append(((*facts, int(tell)), acted, rng.binomialvariate(acted, remains * chance)))
        weights = fit_weights(examples, with_action)
    return marks
```

`remains` is how much of the risk is left after the action, 0.7 for the deposit. Two stronger actions are tried as well: 0.4, and 0.1, which might be a rule that only allows such a booking with a second, experienced driver.

![The real risk of the chosen tenth and the model's claim about it, over 12 months. With the deposit, the real risk stays at 13.5 per 100 while the model says about 10.8 from month 2. With a strong action the real risk falls to about 11 to 12 and the model says between 6 and 9.](07-loop.svg)
<p align="center">Figure 15: Retraining on outcomes that the model itself has changed. The dashed lines are what the model believes about the people it has chosen.</p>

| Risk left after acting | Real risk of the chosen tenth, months 2 to 12 | What the model says | With the two remedies below: real | The model says |
| --- | --- | --- | --- | --- |
| 0.7 (the deposit) | 13.4 to 13.6 | 10.5 to 11.3 | 13.4 to 13.6 | 11.9 to 14.0 |
| 0.4 | 12.9 to 13.5 | 8.1 to 8.8 | 13.5 to 13.6 | 12.3 to 14.1 |
| 0.1 (the second driver) | 10.7 to 12.5 | 6.0 to 9.3 | 13.4 to 13.6 | 12.0 to 14.3 |

With the deposit, the damage is to the *chances*. The model tells the firm that its riskiest customers are at about 11%, when they would be at 13.5% if left alone. The ranking survives, since 9.5% is still far above everybody else's rate. So the firm could live with this loop for years, as long as it never uses the number itself, for a price, a forecast or a fixed line. A fixed line at 8.5% would start to let risky customers slip under it.

With a strong action the ranking goes too. A group that hardly ever has claims *because* somebody drives with them looks safe, the model lets it go, and it takes bookings from the wrong groups instead. The real risk among the chosen falls from 13.5 to about 11. This is the uncomfortable rule of such loops: the better an action works, the faster it destroys the evidence that it was needed. Hospitals, maintenance teams and fraud departments, whose actions work well, meet it in its strongest form.

### Two remedies

The first is to *tell the model what was done*. Record for each booking whether the deposit was asked for, use that as an input in training, and score new bookings as if it had not been. The model can then separate what the customer brings from what the firm did. This is what `tell` does.

The second is a small random holdout. Choose 5% of the bookings above the line at random, do not ask them for the extra deposit, and record that they were chosen. Their outcomes show the risk without the action, and the gap between 13.5% and 9.5% measures the action itself. With 90 bookings a day above the line, that is about 4.5 held-out bookings, perhaps 0.18 extra claims, or about £110 a day in repairs. It is a price, and it buys the only measurement of whether the deposit works at all.

Use both. Without the holdout, every customer in the top tenth has been acted on, so nobody shows what they would have done otherwise, and the first remedy has to guess it from the shape of the model. In the miniature the guess happens to be good, because the miniature's world and its model have the same shape. Yours do not. Chapter 1, Is It a Learning Problem?, explains why learning the effect of an action needs this kind of random choice.

Where a holdout would put people in danger, do not run one there. The mock interview near the end comes to such a case.

### Loops through the label

There is a second kind, easier to miss. The return inspectors could see the score on their tablets. A van from a booking marked "high risk" was looked over for ten minutes, and the others for three. More minutes find more scratches, so high scores produced claims, and the next model was confident for a reason that had nothing to do with driving. Neither remedy above helps, because no customer was treated differently. The cure is to keep the prediction away from whoever makes the label. The firm took the score off the tablet.

## Text, pictures and models you rent

The firm's facts fit into bands. Many inputs do not. A photograph of a damaged door has no age and no van size, and a customer's message has no shares to compare. The layers stay the same, and three things have to be made first.

**Make facts out of the input.** For pictures: width, height, brightness, blur, file size, the kind of phone. For text: length, language, the share of words never seen in training, the hour, the page it was sent from. These are dull, and they catch the faults that are common: a new phone, a form that cuts messages at 200 characters, a customer base that has begun to write in Polish. Each of them goes through the same index with the same chance limit as a driver's age.

**Compare what the model makes of it.** The model turns each picture or message into a list of numbers before it answers. A small classifier that tries to tell this week's lists from last month's is `tell_apart` with other columns. What it finds is not readable, so let it show you: print the twenty items that it is most sure are new, and look at them.

**Look.** Take fifty items a week at random and have one person read them all. For text and pictures, no summary replaces this. Fifty is enough to notice anything that has come to affect 6% of the items, with a probability of 95%, since $1 - 0.94^{50} = 0.95$. It is far too few for something that affects one item in a thousand.

### When the model is not yours

If another company runs the model, one more thing can move: the model. A supplier improves it, and your instructions, limits and expectations were made for the old one. Your inputs are as before, and so is your code.

Build a fixed set of inputs for this, and send it every day. Their answers were judged once, by people. Since the inputs never change, a change in the answers can only come from the other side. How many do you need? If a share $q$ of all answers has changed, a set of $n$ shows at least one with probability $1 - (1 - q)^n$. To have a 95% chance of catching a change in 1% of the answers you need about 300. Models that answer a little differently each time need a baseline first: send the set twice on the same day and count the differences, and take that number as the zero.

Put into the set the cases that matter and not the average ones: the angry letter, the two damages in one photograph, the message with a joke in it. Keep the set out of anything that you publish or train on. And renew a tenth of it each quarter from real traffic while running old and new side by side for a while, because a set that is never renewed is one more reference that stands for a world long gone.

The firm rents such a model to sort photographs of damage into *repair*, *mark* and *unclear*. One Tuesday, 41 of its 300 fixed photographs changed their answer, against the 3 or 4 that change on a normal day, nearly all of them from *unclear* to *mark*. The supplier had made the model more decisive. For most of its customers that was an improvement. For this firm, *unclear* had been the pile that a person looks at.

## Case: lunch for sixty schools

A council's kitchens cook about 8,700 school lunches a day for sixty schools. (This firm of cooks, like the two cases after it, is invented, and so are its costs.) A model trained on last year forecasts how many each kitchen will need. A lunch too many costs £1.20 of food. A lunch too few costs £4, for an emergency sandwich, a second trip and a disappointed child. The kitchens cook 3% more than the forecast to be safe.

This is the van-hire problem turned upside down. There, the truth took six weeks. Here it arrives at two in the afternoon, sixty times a day. When labels are that quick, long detective work about what has drifted is the wrong tool. The system can simply *follow* its own errors.

### Python
```python
def make_lunches(days=190, kitchens=60, seed=14):
    """Made-up lunches as (day, kitchen, forecast, eaten). The forecast comes from a model
    of last year. From day 70 a council rule makes lunch free for the youngest pupils;
    days 41 and 42 are snow days; appetite sinks slowly from day 110 as it gets warmer."""
    rng = random.Random(seed)
    usual = [rng.uniform(80, 220) for _ in range(kitchens)]
    young = [rng.uniform(0.0, 0.3) for _ in range(kitchens)]
    rows = []
    for day in range(days):
        shared = rng.gauss(0, 0.02)
        for k in range(kitchens):
            weekday = (1.0, 1.04, 1.0, 1.03, 0.9)[day % 5]
            forecast = usual[k] * weekday
            pace = 1 + shared + rng.gauss(0, 0.05)
            pace += young[k] if day >= 70 else 0.0
            pace -= 0.0015 * max(0, day - 110)
            if day in (41, 42):
                pace *= 0.3
            rows.append((day, k, forecast, forecast * pace))
    return rows


def follow(rows, rate, widest=None):
    """Correct each forecast by a factor, one per kitchen, that follows its recent errors.

    After each day the factor moves `rate` of the way to that day's eaten / forecast.
    widest: ignore a day that is further than this from the factor. Returns rows of
    (day, kitchen, corrected forecast, eaten)."""
    factor, out = {}, []
    for day, k, forecast, eaten in rows:
        now = factor.get(k, 1.0)
        out.append((day, k, forecast * now, eaten))
        seen = eaten / forecast
        if widest is None or abs(seen - now) <= widest:
            factor[k] = now + rate * (seen - now)
    return out


def lunch_cost(rows, spare=1.03, waste=1.2, short=4.0):
    """Average cost per kitchen and day of cooking `spare` times the forecast: `waste` for
    each lunch thrown away, `short` for each child who gets a sandwich instead."""
    total = 0.0
    for _, _, forecast, eaten in rows:
        gap = spare * forecast - eaten
        total += waste * gap if gap > 0 else short * -gap
    return total / len(rows)
```

Each kitchen has a factor that starts at 1. After each day the factor moves some part of the way towards that day's eaten divided by forecast, and tomorrow's forecast is multiplied by it. `rate` is that part. At 0 nothing is ever corrected, and at 1 tomorrow copies today. (A kitchen with a forecast of zero, closed for building work, has to be left out, since nothing can be divided by it.)

The invented year has four things in it. Most days are ordinary. On days 41 and 42 it snows and hardly anybody comes. From day 70 a new council rule makes lunch free for the youngest pupils, and those schools need between nothing and 30% more. From day 110 the weather warms and appetites slowly shrink.

| Correction | Ordinary weeks | Three weeks after the snow | First two weeks of the rule | Next six weeks | Whole year |
| --- | --- | --- | --- | --- | --- |
| None | 12.5 | 13.2 | 73.1 | 71.7 | 41.8 |
| Rate 0.05 | 12.8 | 23.6 | 61.9 | 22.9 | 19.1 |
| Rate 0.2 | 13.6 | 38.1 | 31.1 | 13.2 | 17.3 |
| Rate 0.5 | 15.4 | 41.8 | 22.0 | 14.7 | 18.2 |
| Rate 1 | 19.9 | 41.7 | 23.9 | 18.4 | 21.2 |
| Rate 0.2, wary | 13.6 | 14.2 | 31.3 | 13.2 | 15.2 |

The entries are pounds per kitchen and day. Read down the second column to see what following costs when there is nothing to follow: a quick corrector chases every day's noise and pays £7 for it. Read down the fourth to see what it earns. Between the two lies a compromise around 0.2, and it is the same compromise as slack and limit, or half-life. Every method in this chapter that reacts has one dial of this kind, with noise at one end and lateness at the other.

The third column is the instructive one. The snow lasted two days, and the correctors paid for it for weeks. They had learned that 30% of the children come to lunch, and cooked for that on the first normal day.

![All kitchens' lunches as a multiple of the original forecast over 190 school days. The eaten line is level at 1.0, drops to 0.3 for two snow days, jumps to about 1.15 on day 70 and sinks slowly after day 110. A smooth line, the wary factor, ignores the snow and reaches the new level within about two weeks. A dashed line copies the snow a day late.](07-lunches.svg)
<p align="center">Figure 16: Following the errors. The wary factor refuses to learn from a day that is too strange to be a trend.</p>

The wary version ignores any day that lies more than 0.35 from the current factor. Look at what else that means. If a school merges with its neighbour and needs half as many lunches again, `follow` ignores the first day, and the second, and every day after that, for ever. A rule that throws away surprises needs a limit on how many in a row it may throw away. After three, the kitchen's manager gets a call.

### Three things the kitchens learned

**Ask before you detect.** Everybody at the council knew the date of the free lunches. Without being told, the best corrector needed about two weeks, and on the first day it was short by £76 a kitchen. Multiplying each forecast by 1.15 on that morning, the council's own guess of the average, cuts the cost of the first two weeks from £31.3 to £16.4, or about £9,000 over sixty kitchens. It takes one telephone call and one line in a calendar that both departments can edit.

**Short days lie.** On a day when the food ran out, the number of lunches eaten is the number cooked. It says nothing about how many children wanted one. A corrector that learns from it will believe that it was right and stay too low. So the kitchens record the sandwiches too, and demand is lunches plus sandwiches. (The simulation assumes that they do.) Any label that your own decision can cut off needs this care: sales on a day of empty shelves, calls on a day of engaged lines.

**The factor is the drift monitor.** By spring the forecasts were good, and nobody looked at the model behind them any more. Its factor stood at 1.14 on average and at 1.3 in some schools. The corrections had hidden how old it was. A corrector is a crutch, and the sensible thing to watch is how hard the patient leans on it. When the average factor has been beyond 5% from 1 for a month, the council retrains, with the free lunches as a fact, and all factors start again at 1.

## Case: fourteen swimming pools

A leisure company runs fourteen swimming pools. In each, a probe in the water measures the chlorine, and a controller learned from three years of records decides how much to add: so many grams for so many bathers, corrected by what the probe says. The target in this invented system is 1.5 milligrams a litre. Three times a day somebody takes a sample by hand and drops in a tablet that colours the water, and a small instrument reads the shade.

The company watched the probes. They were perfect. Pool 9 read 1.51 in the first two weeks and 1.49 two months later. During that time, the water in pool 9 went from 1.5 to almost 2.0, and the pool used over a quarter more chlorine than it needed.

What happened is simple once said. A film was growing on the probe, and it read a little too low. The controller did its duty and added chlorine until the probe said 1.5 again. The next day the film was thicker.

**A controlled number cannot show drift.** The controller's whole work is to keep that number still, and it succeeds, whether or not the number is true. The fault goes somewhere else: into the *effort*. The grams added per bather in pool 9 rose from 8.0 to 10.3. A running sum on that number alone fires on day 26 for pool 9 and never for the other thirteen, while the same detector on the probe is silent throughout.

This is not special to pools. If a system tunes its threshold every night so that 10% of cases are flagged, watch the threshold. If a corrector keeps a forecast honest, watch the correction. If staff quietly fix a tool's output, count the fixes. Wherever something is held steady, look for the hand that is holding it.

### Who checks the ruler?

The hand tests were the second instrument, and they were there all along, on paper. The company began to compare them with the probes each day. A growing gap would show a fouled probe.

On day 40 a new box of test tablets came into use at all pools. It was from a faulty batch and read a tenth too low. Within eleven days, thirteen healthy pools raised an alarm.

The way to read such a set of gaps is to split it in two: what all of the pools share on a day, and what each one has on top.

### Python
```python
def make_pools(days=60, pools=14, seed=17):
    """Made-up pool days as (day, pool, probe, by hand, dose needed, dose given).

    A controller doses each pool until its probe reads 1.5. Pool 9's probe slowly fouls
    from day 15 and reads too low. From day 40 a new box of test tablets, used at every
    pool, reads a tenth too low. Doses are in grams per bather."""
    rng = random.Random(seed)
    rows = []
    for day in range(days):
        for pool in range(1, pools + 1):
            fouled = 0.012 * max(0, day - 15) if pool == 9 else 0.0
            probe = rng.gauss(1.5, 0.03)
            real = probe + fouled                       # what is in the water
            hand = (0.9 if day >= 40 else 1.0) * real + rng.gauss(0, 0.07)
            needed = rng.gauss(8.0, 0.35)               # what the bathers of the day use up
            given = needed * real / 1.5
            rows.append((day, pool, probe, hand, needed, given))
    return rows


def common_and_own(gaps):
    """Split gaps[day][unit] into what all units share and what is left for each.

    The shared part is each day's median, so a few odd units cannot move it."""
    shared = {day: median(row.values()) for day, row in gaps.items()}
    own = {}
    for day, row in gaps.items():
        for unit, gap in row.items():
            own.setdefault(unit, []).append(gap - shared[day])
    return list(shared.values()), own
```

The shared part is the median of the fourteen gaps. A median, because one pool that is badly off should not be able to move it.

![Four charts over 60 days. Pool 9's probe stays at 1.5. The grams it is given per bather climb from 8 to over 10. The part of the gap between hand test and probe that all pools share is zero until day 40 and then steps down. Pool 9's own part climbs from day 15.](07-pools.svg)
<p align="center">Figure 17: The number under control shows nothing. The effort shows the fouled probe, and splitting the gap tells it apart from the bad tablets.</p>

| What is watched | Alarms |
| --- | --- |
| Each pool's gap by itself | All fourteen pools: pool 9 on day 25, the others on days 41 to 51 |
| The shared part of the gap | Once, on day 41 |
| Each pool's own part | Pool 9 on day 26, and no other |

Two alarms with two addresses. The shared one goes to whoever buys the supplies, since nothing at a single pool can move fourteen gaps on one morning. Pool 9's own goes to the person with the cleaning cloth.

The same split works for depots, shops, app versions and any other set of things that ought to behave alike. *One moves alone*: look for something local. *All move together*: look for what they share, which may be the world, and is very often your own ruler. It needs a fair number of units, and it fails if more than half of them have the same local trouble, because then the median has it as well.

Still, the split says only that probes and tablets have parted company. It does not say which of them is wrong. For that you need a third voice that depends on neither. The company bought sealed samples of known strength, and once a month both instruments are asked to read one. In a system with labels made by people, the same job is done by a fixed set of old cases with agreed answers, which every new inspector, every new version of the guide and every new labelling model has to grade. If its scores move, the ruler moved.

## Case: tickets for the light garden

A botanic garden opens for sixty nights in winter with lanterns in the trees. Its 40,000 tickets sell out in a day, and a good part of them turn up on other sites at three times the price. The garden trains a model to recognise the resellers' orders. It works very well in testing and catches most of them on the first weekend. Ten days later it catches almost none.

In the other cases the world moved for its own reasons. Here it moved *because of the model*. The orders that were refused taught the resellers which orders are refused. They changed what they could: new email addresses, one order from each telephone, different hours. Drift that is somebody's job does not look like drift from outside. The inputs moved a little, and the model's average score fell, which the garden took for success.

### Two clocks

Think of one group of resellers and one trick. The trick is new, and the model lets it through for as long as it takes to recognise it: the orders have to be found out, labelled and learned from. Call that time $B$. Then the model catches it, until the group understands that its orders are failing and finds another trick. Call that time $C$. Over a season, the share of their orders that is caught is about

$$\frac{C}{B + C}$$

Nothing in it says how good the model is at recognising a trick it knows. It could be perfect. The result is decided by two delays.

### Python
```python
def race(nights, learn, notice, groups=8, seed=19):
    """Share of resellers' orders caught on each night, when both sides keep adapting.

    A group uses one trick until it notices that its orders fail. The model recognises a
    trick `learn` nights after it first appears; the group notices about `notice` nights
    after that, and changes to a trick nobody has seen. `learn` must be at least 1."""
    rng = random.Random(seed)
    caught = [0] * nights
    for _ in range(groups):
        started = -rng.randrange(learn + notice)
        while started < nights:
            known = started + learn
            dropped = known + rng.randint(max(1, notice // 2), max(1, notice * 3 // 2))
            for night in range(max(0, known), min(nights, dropped)):
                caught[night] += 1
            started = dropped
    return [c / groups for c in caught]
```

The simulation follows eight groups, each on its own clock, and spreads the time they need to notice around its average. Over 60 nights and 60 repetitions it gives these shares of orders caught.

| Nights to learn a new trick | They notice after about 2 nights | After about 14 nights |
| --- | --- | --- |
| 14 | 0.12 | 0.50 |
| 7 | 0.22 | 0.67 |
| 2 | 0.50 | 0.88 |

![Two bars across 48 nights. Learning every two weeks and refusing at once: long stretches marked not recognised, with short filled pieces marked caught. Learning in two nights and cancelling later: short open stretches and long filled ones.](07-race.svg)
<p align="center">Figure 18: The same model on two pairs of clocks. In the upper bar one night in eight is a good one for the garden, in the lower bar seven in eight.</p>

The garden's first idea had been a better model. The table offers two other things to work on, and the second needs no model at all.

**Learn faster.** The garden's labels were slow, since an order was only proved bad when somebody met it on a resale site. So every evening a member of staff bought five tickets there and traced them back to their orders. Those five a day are worth more than their number suggests. They are found *outside the model*, so they include exactly the orders that it let through. A label that comes only from the orders a model has flagged can never tell you about a new trick. Training ran nightly, and the recipe from *How much history?* did the rest, with a half-life of days.

**Tell them later.** An order refused at the checkout is an answer, given for free, within a second. The garden began to accept suspicious orders and hold them. Every order may be checked, as the terms of sale say, and held orders are confirmed or cancelled and refunded in one batch, at a time that varies. The resellers now find out after two weeks, and cannot tell which of the four things they changed was the reason.

That has a price for honest people who are held by mistake, and it must be paid properly. A held order says that it is held. A person looks at each one before it is cancelled. A school that buys thirty tickets with one card gets a telephone number that is answered. The garden measured how many held orders turned out to be good, 1 in 9 in the first month, and treats that number as seriously as the share caught.

### What is costly to fake

The model's facts were not equal. For each one, ask what it costs the other side to change it.

| Fact about the order | What a reseller pays to change it |
| --- | --- |
| Email address, hour of the day, name | Nothing |
| Internet address, telephone type | A little, once |
| A payment card that has never been used here | Some, for each new card |
| Many orders that end up at one bank account or address | A great deal |
| A name that must match the person at the gate | The whole business |

The facts at the top gave the best scores in testing, on last week's orders, and were useless in a month. The facts at the bottom looked weaker and lasted. In a race, choose the inputs by how long they will stay true, and give the model fewer of the free ones even if the test score falls.

The last row was not a fact at all until the garden made it one. In the second winter tickets carried a name, could be given back to the garden for the full price until the day before, and the returned ones were sold again at the desk. The resellers mostly went elsewhere. The model still runs, with much less to do. If your model is in a race, check now and then whether a rule could end it.

Do not throw old tricks away, by the way. They cost nothing to try again. The garden keeps a file with twenty examples of each known trick, and every new model has to catch them all before it goes live, whatever its half-life has forgotten.

## Four incidents

These are the van-hire firm's own, invented like the firm, and written up in the form it uses: what was seen, what was believed, what it was, and what changed afterwards.

### The month with no claims

*Seen.* In its second year the firm retrained in the usual way. The new model passed every comparison and went live. Four weeks later a routine look at the ratios by group showed regular customers at 1.82 claims for each one expected. Everyone else was at 1.

*Believed.* That regular customers had changed. There was a new loyalty scheme, and an argument about it had already begun.

*What it was.* Regular customers' claims are handled in a separate office. For the last two months of the training data its nightly file had arrived with the right columns and the right number of rows, and with nine claims in ten missing, after a filter was added on a status that the office did not use. In those months the claim rate of regular customers was 0.2% instead of 2.2%. The training gave recent months the most weight, with a half-life of two months, and learned that regulars had become nearly perfect drivers. The average chance fell from 4.0% to 3.5%.

Why had the comparison not caught it? Regular customers have low scores anyway, so lowering them further hardly touches the ranking. The riskiest tenth had 13.7 claims per 100 under the healthy model and 13.5 under the broken one. The final month was part of the same broken file, so on the test data the new model's low chances looked *right*.

*Changed.* The first gate now compares the claim rate for each large group and month with the same month a year before, and it stops at a factor of two either way. A label is an input to training, and it gets the same checks as any other field: volume, blanks, range, freshness, share.

### Fixed twice

*Seen.* Eight days after the months-for-years incident was closed, the share of customers asked for a deposit through the app was half as high again as on the telephone.

*Believed.* That the app attracted riskier people. It was plausible, and it was in somebody's presentation.

*What it was.* The pipeline team had repaired the April fault by dividing the app's values by 12. The app team had repaired it as well, in their next release, by sending years. Now 30% of bookings had their years divided by 12. A driver with 24 years of experience became one with 2. Every value was between 0 and 70 and none broke the rule with age, so both checks added after the first incident were silent: they had been built to catch values that are too *large*. The index for the field was 0.46, against 0.0048 that chance would explain, and its zeros had gone from 4% to 11%. It had been on the weekly dashboard the whole time. No one had looked, because that incident was closed.

*Changed.* Three things. The field was renamed `licence_years`, and a second field, `licence_unit`, comes with it, so that the sender states what it sends. A repair is made in one place, by the team that owns the sender, and the temporary one carries the date of its removal. And an incident is not closed until its field has been compared with last year for two weeks *after* the final repair.

### The reference that moved along

*Seen.* In the autumn the finance department noticed that repairs per booking had been rising since spring.

*Believed.* That garages had become dearer.

*What it was.* Rentals had grown longer. A partner site had begun to offer weekly prices, and the share of rentals of three nights or more went from 20% to 32% over eight months. The model handled each long rental correctly. Nobody had noticed the change in the mix, although there was a check on exactly this field, with its line at 0.05, and it had been green for the whole period.

The check compared each week with the four weeks before. In four weeks the share moved by about one and a half points, which gives an index of around 0.001. In the firm's records the highest weekly value during those months was 0.0020, just past the 0.0018 that luck alone exceeds one week in a hundred. Measured against the first four weeks, the same data passes 0.02 on day 189 and 0.05 on day 259, and ends at 0.07.

*Changed.* Every check with a trailing window got a companion with a fixed one: the training data. And the firm looked for a cheaper safeguard against its own habit of comparing with yesterday. Once a quarter somebody prints this quarter's distributions next to those of *two years* ago and shows them to people from the depots. It takes an hour. Slow changes are easy to see from far enough away.

### The muted alarm

*Seen.* In June of the second year the firm found that claims had been running at 1.4 times the expected pace since the middle of April, everywhere.

*Believed.* At first, that the monitoring had failed.

*What it was.* The monitoring had worked in the second winter. During the long cold spell the running sum for claims fired every day, rightly. The person on call was new, had not read the ticket of the year before, and on the third day muted the alarm "until the thaw". The thaw came. The mute stayed. In April, to shorten the queues, the depots stopped the ten-minute walk around the van with each customer, at which they learned its height and where its mirrors end. That change needed about five days to show in claims at the desk, and it was found after seven weeks, by an accountant. At 14 extra claims a day and £600 a claim, the 44 days in between cost about £380,000.

*Changed.* A mute has an end, of seven days at most, a reason and a name, and the list of mutes is the first item of the weekly review. More important was the second change. The alarm in the cold was a true alarm with a *known* cause, and the right treatment of a known cause is to put it into the expectation. Had the level been shifted for the cold, as in the first winter, the running sum would have gone back to zero on its own and stayed on duty, comparing claims with what one should expect in icy weather.

The four have something in common, and it is not a missing detector. In each one, a number that would have told the story was already being computed.

## The people around the monitor

### The depots notice first

The staff at the desk see every van and every customer. In three of the firm's first six incidents, somebody at a depot had said "that's odd" before any alarm: about deposits asked of experienced drivers after the second repair, the scratches in the inspectors' photographs, the end of the walk around the van. None of these remarks reached anybody who could connect them with a model.

So give the remark an address. The desk screen now has a small link, *this looks wrong*, which stores the booking, the score and one line of text. It gets about twelve entries a week. Someone reads them every Friday together with thirty bookings picked at random, and answers the ones with a name. That last part keeps it alive, because people stop reporting to a place that never replies. Treat the weekly number of entries as one more daily series. It is the only one that watches for things nobody has thought of.

### Someone pays the deposit

An error of this model has a face: a person at a counter who is asked for £250 more than the person before them. When a broken field sent hundreds of them that demand, replaying the bookings corrected the database and not the afternoon. The runbook therefore has a line that many leave out: *who was affected, and what do we owe them?* After the field that was fixed twice, it was a list of bookings, an apology and the difference back on their cards within two days.

Watch the groups as well as the total. After the university partnership the share of young customers asked for the deposit barely changed, from 34% to 32%, while among everybody else it fell from 8.5% to 5.1%. The gap between the two had widened from a factor of 4 to one of more than 6, though no one had decided that it should. Drift can turn a rule that was looked at and accepted into one that would not have been. When the mix moves, repeat the comparison between groups that was made before the launch. And if one of the model's facts is a person's age, as it is here, whether and how it may be used is a question of law that differs between countries and trades. Have that answered, in writing, by somebody qualified, before you monitor anything.

### Who does what

| Task | Who | How often |
| --- | --- | --- |
| Answer pages, using the runbook | The team on call for the booking system | Always |
| Read the tickets, decide between watch, shift, retrain | The model's owner, by name | Next working day |
| Tell the model's owner about price, form and supplier changes | Pricing, app and purchasing teams | Before each change |
| Read the desk remarks and a random sample | The owner and one person from a depot, in turn | Fridays |
| Review alarms, mutes, shifts that are about to end | All of the above | Monthly |
| Run the fire drill, and the switch to the fallback | On call and owner | Quarterly |

Every line needs a deputy. At a small firm, one holiday is enough to leave an alarm unread.

### What you keep, and what the law asks

Monitoring wants to keep everything, and much of it is about people. The daily summaries, which are counts by band and by group, contain almost everything the checks in this chapter need, and as long as no group is tiny it is hard to find a person in them. Keep those for years, and the single bookings only for as long as a claim can take, plus the time to investigate it. Chapter 6 discusses the prediction log and its limits.

Some of this is becoming an obligation. In the European Union, Article 72 of the AI Act requires providers of *high-risk* systems to set up and document a system of post-market monitoring, in proportion to the risk, that collects and analyses data about how the system performs during its whole life, with a plan as part of the technical documentation. The Act lists what counts as high-risk, and the dates from which these duties apply have already been moved once, so look up the current text. Whether a deposit for a van falls under it is a question for a lawyer. The plan in the next section is a good start in either case.

## The card, the plan and the review

### One page for one model

If the monitoring of a model does not fit on a page, nobody knows it. This is the van-hire firm's.

```text
MODEL      claim chance at booking, v7        OWNER  Ines (deputy: Tom)
DECIDES    top tenth by score pays 400 pounds deposit instead of 150
TOO LATE   a week of wrong deposits is bearable; a month is not
LABEL      claim within 42 days; 55% known on the day of return

PAGE       requests under half of the same hour last week
           any field: over 5% blank, impossible or breaking a rule
           no batch for 2 hours
TICKET     claims at the desk, running sum for 0.7 and for 1.4 times, limit 5
           claims over expected by score band, monthly, outside 0.8 to 1.25
           average score by weekday, running sum, slack 0.1, limit 0.6
           growth of the newest full week of claims, outside 1.15 to 1.40
WEEKLY     index of each field against training data, with chance limit
           score at which the top tenth begins; share asked, by age band
           desk remarks; 30 random bookings

DOES NOT SEE   price changes at one depot; claims missing evenly, under 10%
FALLBACK   broken field: rule by age and licence   bad release: v6
           wrong level: shift, with an end date
RETRAIN    every 2 months, half-life 2 months; gates 1 to 3
HOLDOUT    5% of the top tenth, never asked for the larger deposit
LAST DRILL 14 May: all noticed except claims missing evenly
```

Two lines are unusual, and they are the ones to copy. *Too late* says how fast the rest must be. *Does not see* stops people from trusting the page for things it was never able to do.

### In what order to build it

If you have a live model and no monitoring, this order gives the most for each day of work.

| When | Build | It would have caught |
| --- | --- | --- |
| Day 1 | A log of every prediction with its inputs, the time and the model's version | Nothing yet; everything after needs it |
| Day 2 | Requests per hour against last week; `overdue` for the jobs | The bookings that never arrive |
| Week 1 | Blanks, ranges, unknown values; three rules between fields from a talk at a depot | The app's months |
| Week 2 | Claims over expected for bookings of the same age, by score band | The higher excess, the slipped join, the ice |
| Week 3 | The runbook, the fallback, the names; one drill | The alarm that nobody received |
| Month 2 | The index for each field; the two running sums; replay a year to set the lines | The slow changes |
| Month 3 | The holdout; the ageing curve; a retraining rhythm | The loop |
| Later | The classifier that tells two months apart; group comparisons | Changes in combinations |

Note where the index for each field stands. It is what most tools offer first, and on this list it waits for the second month, as an explanation for alarms that other numbers raise.

### Ten questions for a review

When a colleague shows you the monitoring for a new model, ask these.

1. What is the latest moment at which an alarm would still be useful?
2. Which kinds of change in the first table of this chapter would raise no alarm?
3. When did each check last fire, and was it right?
4. Where do the lines come from? How many alarms a month did last year's data give?
5. What is each check compared with, and can that reference move?
6. Does anything here watch the *labels* before they are used for training?
7. Which numbers are held still by our own rule or controller?
8. Which outcomes has the model itself changed, and who is left alone?
9. For each alarm, who is woken, and which fallback helps?
10. Who tells us about changes that people already know are coming?

A team that can answer the first, the third and the last is ahead of most.

## Common mistakes

**Fixed lines on every feature.** Hundreds of checks make several false alarms a day, and 0.1 and 0.25 mean different things at different sample sizes. Alarm on predictions and results, and set feature lines from each feature's history.

**Treating input drift as proof of harm.** Ask whether the new inputs are familiar territory and what the outcomes say. Last year's outcomes, weighted to the new mix, give a first answer on the same day.

**Expecting feature monitors to catch concept drift.** When the link between inputs and outcome changes, the inputs look exactly the same.

**Trusting one total.** Claims can match the prediction overall while every band of the score is wrong. Split the ratio by score.

**Retraining on broken data.** Fix and replay a pipeline break; never let the model learn it. This includes breaks in the labels.

**Retraining on outcomes the model shaped.** Without a random holdout, the model learns the effect of its own decisions.

**Muting an alarm whose cause is known.** Put the cause into the expectation, and the alarm can go on working.

## A mock interview

The question is a common type: a live model with a puzzling number. The firm and the figures are invented. Read each of the interviewer's lines, stop, and answer it yourself before you go on.

**Interviewer:** You join a company that maintains 8,000 lifts. A model predicts which lifts will break down in the next 30 days. Every Monday the 200 with the highest scores get a visit from an engineer. When it was launched, 31% of the lifts on the list broke down within the 30 days. Six months later it is 9%. The head of maintenance wants a new model. What do you do?

**Candidate:** Before touching the model I would like to know what the 31% was measured on. Did the engineers already visit the lifts on the list at that time?

**Interviewer:** No. For the first two months the list was only written down. The visits began in month three.

**Candidate:** Then the two numbers measure different things. In the first period nobody acted, so 31% is the risk of the lifts the model chose. Now an engineer goes to each of them and repairs what is worn. If the visits work, those lifts do not break down, and the model looks wrong *because* it was right. A fall from 31% to 9% might be the best news the company has had. Or the model has decayed and the visits do nothing. From this number alone I cannot tell.

**Interviewer:** How would you find out?

**Candidate:** I need lifts that the model chose and nobody visited. I would keep a random part of each list back, say 5%, ten lifts a week, treat them like all the others that are not on the list, and compare.

**Interviewer:** You would leave ten lifts to break down? With people in them?

**Candidate:** Not every kind of fault may be left. So I would split the predictions first. Anything that concerns safety, brakes or doors that close on people, is repaired at once and is never part of an experiment. Those lifts are taken out before the draw. What remains are faults in which the lift stops safely or stays out of use: a worn relay, a noisy bearing. For those, waiting is what happened to all lifts before the model came. I would also leave out hospitals and buildings with only one lift. And I would agree on all of this with the engineers and whoever is responsible for safety, not only with the data team.

**Interviewer:** Suppose they agree. After twelve weeks you have 120 lifts held back, and 36 of them broke down.

**Candidate:** That is 30%, close to the 31% at launch. The range on 36 events is wide: one step either way on the square root gives 25 to 49, so between 21% and 41%. But the visited lifts are at 9%, far below that. So the model still finds the right lifts, and a visit prevents about 21 breakdowns in 100. I would keep the model, and I would show the head of maintenance both numbers side by side from now on. The second one is the reason to go on paying for the visits.

**Interviewer:** She says that in that case we should retrain anyway, to be on the safe side. We have six months of fresh data.

**Candidate:** On that data as it is, I would refuse. In the fresh data, the lifts with the worst signs have few breakdowns, because they were visited. A model trained on it learns that worn relays are harmless. Then it drops them from the list, and they begin to break down again. To use the data I would do two things: give the model the visit as an input, and score each lift as if there were no visit; and make sure that the 120 held-back lifts are in it, since they are the only ones with bad signs and no visit.

**Interviewer:** Fine. New problem. In month eight, your monitor shows that the number of door movements per day has doubled at 1,900 of the 8,000 lifts. The scores there have gone up. What do you think?

**Candidate:** A clean doubling at a subset is almost never the world. What do the 1,900 have in common?

**Interviewer:** You tell me what you would look at.

**Candidate:** The make and the version of the controller, the region, the date on which it began. If it began on one night for one version, it is an update. My guess would be that the new version counts opening and closing separately. I can test it without asking anybody: a lift that makes 300 trips a day opens its doors about 300 times. If movements per trip went from about 1 to about 2 at those lifts, while the trips stayed the same, then the counting has changed and the doors have not.

**Interviewer:** It went from 1.1 to 2.2, and trips are unchanged. So, a data problem. The scores of the 1,900 are too high. Is anybody harmed? They get more visits, that is all.

**Candidate:** The list has a fixed length of 200. If the 1,900 take more places, others lose theirs. How many of the 200 come from the group now?

**Interviewer:** 130. It was 48 before.

**Candidate:** So about 80 lifts a week that would have been visited are not, and they are in the *other* group, where every value is correct. A monitor that looked only at the 1,900 would find some wasted trips and miss the real damage. I would convert the field at the entrance, score all lifts again today, and send engineers to those that dropped off the list in the meantime. After that I would add the rule: movements per trip between 0.8 and 1.5, checked for each controller version. And I would ask the manufacturer to tell us about updates in advance.

**Interviewer:** And if the manufacturer never tells you?

**Candidate:** Then the check by version catches it in a day, because one version moves and the others do not. If all versions moved together, I would suspect our own side.

**Interviewer:** Last one. You may put three numbers on the wall of the maintenance office. Which?

**Candidate:** The breakdowns for lifts on the list that were held back, over the number predicted for them: that says if the model is right. The breakdowns per 100 visited lifts next to it: that says if the work is worth doing. And the number of lifts that sent no data in the last 24 hours. A lift that sends nothing has no doors, no trips and a low score, and it may be the one that is standing still.

### What made this a good answer

The candidate asked how the first number was made before explaining the second, and that question solved the case. The holdout came with its limits, without having to be pushed off it by the interviewer. Every claim about a cause arrived with a cheap test. The candidate also looked for the harm in the place where the data was *correct*, which needs the thought that a list of fixed length is a contest.

What could be better? The range for 36 in 120 could have come with the question it answers, how many weeks would be needed to see a fall to 20%. And nobody asked what the engineers found on their visits. A list of repaired parts is an early label, available the same day, and a strong candidate would have wanted it.

## In an interview

Monitoring questions test whether you know that models fail silently, and whether you can tell plumbing from a changing world. Say early that you would watch in layers, from service to results, and that you would check for an upstream change before suspecting the model.

**"Your model's accuracy dropped five points last week. Walk me through it."** First, the measurement: are last week's labels complete, or is late arrival making accuracy look different? Then the plumbing: releases, schema changes, blank and range checks, volume per channel. Then the inputs: which features moved, and on which slices accuracy fell. Steady inputs with falling accuracy point to concept drift or a change in how labels are recorded. Only then choose between recalibrating, retraining and falling back.

**"Labels take six weeks. How do you know the model still works?"** Watch the inputs and predictions, which need no labels. Use the partial labels that arrive early, scaled by how much of the outcome has usually arrived by that age, and compare observed with expected. Check separately for a change in how fast outcomes are reported.

**"Should the model retrain itself every night?"** Only with automatic gates that are as strict as a human review: data checks on the training set, comparison with the current model on recent matured data and on slices, and a staged launch. Without them, nightly retraining learns every pipeline bug within a day.

**"What is the difference between input drift and concept drift, and how do you detect each?"** In input drift the mix of cases changes while each case behaves as before. You see it by comparing inputs, at once. In concept drift the same case now ends differently. The inputs cannot show it, so you need outcomes: final, partial, or a proxy that comes sooner.

**"The stability index of a feature is 0.3. Is that bad?"** I would ask three things. How large are the samples: with 50 rows and ten bands, luck gives about that. Which band moved? And does last year's data say that the model is weak there? A large index in familiar territory needs a note, and a small one in unknown territory may need a phone call.

**"No feature has moved, and performance is down."** Four candidates. A combination has moved, which a classifier between the two periods will show. A join has slipped, so each fact belongs to the wrong row and the ratio by score band tilts. The link has changed. Or the label is recorded differently.

**"Claims are 30% above prediction. World or label?"** Look for a place where only one of the two changed: some sites with the new form, a group whose outcome is measured by a machine, a sample judged twice. If the change arrived at different times in different places, line the outcomes up by the date of each switch.

**"How often would you retrain?"** I would measure how much a month of age costs against a fresh model, put a price on it, and compare that with the price of retraining. The best period grows with the square root of the ratio and is flat around its lowest point, so I would round to something the team can keep up.

**"All of the history, or only recent data?"** It depends on how fast the world moves and how many rows a month brings. I would let past months choose a half-life. After a sudden change with a known cause I would keep the history and add the cause as an input.

**"Observed over expected is exactly 1.0. Are you happy?"** In total, yes. Then I would split it by score and by the main groups, since errors can cancel, and check that the reporting speed has not changed.

**"An alarm goes off every Saturday."** Then it is comparing Saturdays with weekdays. Compare each day with its own weekday, or whole weeks. If I may not change it, I would delete it, because it is teaching people to ignore alarms.

**"We retrained and nothing got better."** Then the numbers in the model were not the problem. Either the data is broken, or the model lacks a fact, or the label has changed. I would look at the group with the worst ratio and ask what the model cannot see about it.

**"A fraud model was excellent for two weeks and then useless."** The other side has learned. I would measure how long we need to recognise a new pattern and how long they need to notice that they are caught, then shorten the first and lengthen the second. Labels must come from outside the model's own flags.

**"The inputs are photographs, or free text. What do you compare?"** Things you can measure about them: size, brightness, length, language, share of unknown words, the source. Then the model's outputs. Then a classifier on the model's internal representation, asked to tell this week from last month. And fifty examples a week, looked at by a person.

**"The model is run by another company, behind an API. How do you watch it?"** Keep a fixed set of a few hundred inputs with known good answers and send it every day. My inputs are the same, so any change in the answers is theirs. Record the version they report, log my own requests, and keep the last version pinned if the contract allows it.

## Try it

1. The share of blank ages jumps from 2% to 40% overnight. What do you check first?
2. Loan results take a year. What could you watch in the meantime?
3. A feature's shares in four bands move from 25%, 25%, 25%, 25% to 40%, 20%, 20%, 20%. Ignoring the half counts, what is the stability index, and which band contributes most?
4. You compare a depot's 50 bookings this week with its 50 last week, using 10 bands. Roughly what index would chance alone give, and what does that tell you?
5. Run `cusum` with target 10, slack 1 and limit 4 on the values 11, 12, 13, 12, 9, 13. When does it fire?
6. Bookings returned 7 to 13 days ago have 2,000 rows with an average predicted chance of 5%, and 60 claims so far. Using the reporting curve in this chapter, what is the ratio, and what could explain it?
7. A feature in five bands has an index of 0.02. Is the change real if each side has 600 rows? If each has 50,000? Does it matter?
8. Your monitoring runs 300 checks a day, each set to fire by luck once in 200 days. How many false alarms a week is that? Name two ways to bring it under one a week without making any single check less sensitive to a lasting change.
9. Last year group A had 800 bookings with 40 claims, where 40 were expected, and group B had 200 bookings with 16 claims, where 8 were expected. This month the groups are half and half. What ratio of claims to predictions should you expect, and on how many claims does the answer effectively rest?
10. Claims known at the end of the week of return and one week later were: 80 and 100; 90 and 115; 70 and 85. Since a new claims form came in, the numbers are 88 and 91. What is the growth before and since? What do you conclude?
11. A model needs 10 nights to learn a new trick, and the other side needs 5 to notice. What share is caught? Which is better, learning in 5 nights or making them need 10?
12. Retraining costs £900 and a month of age costs £200 a month. How often should you retrain, and what does the best rhythm cost? What would it cost to do it every month instead?
13. In code: it is the last day of a two-week icy spell, and most claims for the vans that came back during it have not been reported. Write a version of `level_shift` that uses these bookings.
14. A monitor of daily average scores raises an alarm on the first of almost every month and is quiet the rest of the time. Give three explanations that you can tell apart with one query each.

## Worked answers

**1.** Plumbing. A jump that large overnight is almost never the world. Split the blank share by channel, app version and depot: if one channel went from 2% to 100% blank, its integration broke, perhaps through a renamed field. Check that night's releases. Then check what the model did with the blanks: if training filled blank ages with the average, 40% of bookings have been scored as average-aged drivers, and some deposits were wrongly skipped.

**2.** Inputs and predictions, which need no outcomes: the mix of applicants, the average score, the share approved. Early outcomes that lead to the final one: missed first payments, late payments at three and six months. Compare each with what the model expected for loans of that age, as in the claims table, and keep a fixed reference, because a year is long enough for gradual drift to hide in a trailing window.

**3.** The first band: $(0.40 - 0.25) \times \ln(0.40/0.25) = 0.15 \times 0.470 = 0.0705$. Each other band: $(0.20 - 0.25) \times \ln(0.20/0.25) = -0.05 \times -0.223 = 0.0112$, three times, giving 0.0335. The total is about 0.104, and the first band contributes about two thirds of it.

**4.** The formula gives $(10 - 1) \times (1/50 + 1/50) = 0.36$ on average, the simulation with the half counts gave 0.34, and one week in a hundred passes 0.85. A single depot's week is far too small to judge with ten bands. Use fewer bands, compare a month with a month, or pool depots and look at single depots only when the pooled measure has moved.

**5.** Subtract target plus slack, 11, from each value: 0, 1, 2, 1, −2, 2. The upward sum is 0, 1, 3, 4, 2, 4. It never goes *above* 4, so the function returns `None`. The dip on the fifth day, at 9, pulled the sum down just before it would have crossed. With a limit of 3.5, it would fire on the fourth value, position 3.

**6.** The reported share for 7 to 13 days is 0.75, so the expected count is $2{,}000 \times 0.05 \times 0.75 = 75$, and the ratio is $60 / 75 = 0.8$, with a rough range from 0.61 to 1.02. Either claims really are 20% fewer than predicted for these bookings, or they are being reported more slowly than they used to be, or it is luck, which the range does not quite exclude. Check the claims that do not depend on reporting, those found at inspection, against their own curve.

**7.** `chance_limit(5, 600, 600)` is 0.044, so with 600 rows a side 0.02 is well within what luck does. With 50,000 the limit is 0.0005, and the change is certainly real. Whether it matters is a different question, and neither number answers it: look at which band moved and at how the model did there last year.

**8.** $300 / 200 = 1.5$ a day, or about ten a week. Ask for two days out of three, which costs a day of delay and none of the sensitivity to a change that lasts. Or test fewer things: raise alarms from the predictions and the claims, and open the 300 checks only when one of those has fired.

**9.** The weights are $0.5/0.8 = 0.625$ for A and $0.5/0.2 = 2.5$ for B. Weighted claims: $40 \times 0.625 + 16 \times 2.5 = 25 + 40 = 65$. Weighted predictions: $25 + 20 = 45$. The ratio is 1.44. It rests on $65^2 / (40 \times 0.625^2 + 16 \times 2.5^2) = 4{,}225 / 115.6 \approx 37$ claims, although 56 were counted. With 37 claims the rough range is about 1.0 to 2.0. That is a warning to act on, and it is no proof.

**10.** Before: $300 / 240 = 1.25$. Since: $91 / 88 = 1.03$. The number known at first is not low, so there is no sign of fewer claims, and the later ones have almost stopped arriving. The new form is delaying the reports, or losing them. Wait one more week if you can: late claims come in the end, and lost ones never do. In the meantime ring up a few customers whose claims you would have expected.

**11.** $5 / (10 + 5) = 0.33$. Learning in 5 nights gives $5/10 = 0.5$, and making them need 10 gives $10/20 = 0.5$ as well. Only the ratio of the two times counts, so take whichever is cheaper. Doing both gives $10/15 = 0.67$.

**12.** $\sqrt{2 \times 900 / 200} = 3$ months, at a cost of $900/3 + 200 \times 3/2 = £600$ a month. Every month costs $900 + 100 = £1{,}000$.

**13.** Each booking's chance has to be multiplied by the share of claims usually reported at its age, after the shift and not before it.

#### Python
```python
def shift_from_recent(recent, curve):
    """Like level_shift, for bookings that are not finished yet. `recent` holds
    (chance of a claim, days since the return, True if a claim has arrived so far)."""
    due = [(math.log(p / (1 - p)), arrived_share(age, curve)) for p, age, _ in recent]
    seen = sum(claimed for *_, claimed in recent)
    low, high = -20.0, 20.0
    while high - low > 1e-9:
        middle = (low + high) / 2
        if sum(sigmoid(odds + middle) * share for odds, share in due) < seen:
            low = middle
        else:
            high = middle
    return (low + high) / 2
```

The rows are the two weeks' bookings with `REPORTED` as the curve. In 40 repetitions of the icy fortnight, with 0.4 as the true shift, the answers average 0.40 and lie between 0.27 and 0.54. Plain `level_shift` on the same bookings averages −0.08. It would have told the firm that ice makes people drive more safely. As before, the result means nothing if no claim has arrived yet, and it assumes that ice does not change the *speed* of reporting.

**14.** People may book differently on the first: payday, or monthly contracts that begin. Compare the inputs of the firsts with those of other days, over a year. A monthly job may run that night, for example one that refreshes the customer history, so that the facts are fresh on the first and stale later. Look at how old the feature is, day by day. Or the monitor's own reference is rebuilt on the first of the month and for a day compares against an incomplete month. Run the monitor on the same day with the previous reference. In the second case the interesting days are the quiet ones, since the model works with old facts for most of the month.

## Summary

A model degrades silently, without anyone touching it. The inputs, the overall rate, the link between inputs and outcome, the recording of outcomes and the pipeline can all change, and only the first and last show in the inputs. So watch in layers: the service in seconds, the data in minutes, the predictions in hours, and the results as early as partial labels allow, through a ratio of observed to expected.

Compare distributions on fixed bands, report which band moved, and know what chance alone would give for your sample size. A real change may still be harmless: last year's outcomes, weighted to the new mix, say whether the model knows the new ground. Look at combinations, because single facts can stand still while they move. Use a running sum for small changes that last, and set every line by replaying a year.

Split the ratio of claims to predictions by score, since a correct total can hide a broken model. Read the growth of recent weeks to tell fewer outcomes from later ones. To tell the world from the record, use places that changed at different times.

Give every alarm a tier, an owner and a runbook that rules out plumbing first. Test the monitors with faults that you make yourself, put an end date on every mute, and watch the effort wherever a number is held still.

Shift the level when only the level has moved. After a sudden change, make its cause an input. Retrain at a rhythm that you have worked out from what age costs, behind gates that check the labels too. When the model's decisions shape its data, keep a small random holdout, because it is the most honest data you have. And ask to be told: most of what surprised the firm in this chapter was already known to somebody in the building.
