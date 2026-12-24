# 04. From Baseline to Model

It is tempting to start with the largest model you have heard of. Start with the smallest thing that works. It tells you how hard the problem is, and gives everything that follows a number to beat.

This chapter climbs from a constant to boosted trees on one problem, with every number produced by code you can run, and shows how to tell learning from memorising, choose a loss, tune settings honestly and decide when to stop.

## A running example

A bus company runs six routes through a market town. Most trips use single-deckers that carry 70 people. The depot has a few double-deckers, which cost more to run, and wants to send them where they are needed. The framing, in the form from Chapter 1:

> At 18:00 each evening, we predict the peak load of each of tomorrow's trips, the most people on board at once, so that the depot can send a double-decker where a single-decker would leave people at the stop.

The label is the peak load counted by the door sensors. So that every number can be checked, the data is made up by the listing below. It has six routes of different sizes, a morning and an evening rush on weekdays, a flatter day at weekends, a crowd of pupils on three routes at 08:00 and 15:00 in term time, two weeks of school holiday, and rain, with a chance of 3 in 10 each day, which adds 15% to every trip. Each load is its trip's average plus noise, larger on busier trips. The figures are illustrative; the shape of the results is what carries over.

### Python
```python
import random

WEEKDAY_SHAPE = [0.7, 1.6, 1.9, 1.2, 1.0, 1.0, 1.0, 1.0, 1.0, 1.2, 1.5, 1.8, 1.3, 0.8, 0.6, 0.5]
WEEKEND_SHAPE = [0.3, 0.4, 0.5, 0.7, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.9, 0.7, 0.6, 0.5, 0.4]
ROUTE_SIZE = [14, 20, 26, 32, 40, 50]
SCHOOL_ROUTES = {1, 3, 4}


def expected_load(route, weekday, hour, school, rain):
    """The average peak load of one trip in the made-up world. Hours run from 6 to 21."""
    if weekday < 5:
        shape = WEEKDAY_SHAPE[hour - 6]
    else:
        shape = WEEKEND_SHAPE[hour - 6] * (0.8 if weekday == 6 else 1.0)
    mean = ROUTE_SIZE[route] * shape * (1.15 if rain else 1.0)
    if school and route in SCHOOL_ROUTES and hour in (8, 15):
        mean += 18
    return mean


def make_trips(weeks=12, seed=4):
    """Made-up trips: one row per route, day and hour. Day 0 is a Monday."""
    rng = random.Random(seed)
    holidays = set(range(35, 42)) | set(range(70, 77))
    rows = []
    for day in range(7 * weeks):
        weekday = day % 7
        rain = rng.random() < 0.3
        school = weekday < 5 and day not in holidays
        for route in range(len(ROUTE_SIZE)):
            for hour in range(6, 22):
                mean = expected_load(route, weekday, hour, school, rain)
                load = max(0, round(rng.gauss(mean, 3 + 0.08 * mean)))
                rows.append({"day": day, "weekday": weekday, "hour": hour, "route": route,
                             "school": school, "rain": rain, "load": load})
    return rows
```

`expected_load` is the hidden truth, which nobody knows in real life; here it lets us measure how close a model gets to perfect. `make_trips` produces 12 weeks of 6 routes with one trip an hour from 06:00 to 21:00, 8,064 rows.

The split follows Chapter 2, by time. Weeks 1 to 8 (days 0 to 55, 5,376 rows) are for training, weeks 9 and 10 (1,344 rows) for validation, to compare models and choose settings, and weeks 11 and 12 (1,344 rows) are the test, opened once at the end. The second school holiday falls in week 11, inside the test. Errors are reported as the *mean absolute error* (MAE), the average size of a miss in passengers.

## Why start small

A *baseline* is the simplest reasonable prediction you can make. It measures how hard the problem is: if "the same as last week" is within two passengers, a model has little room to help. It gives every later step a number to beat. It exercises the whole pipeline while the moving parts are few, so bugs such as a time zone shifted by an hour show up as a baseline that is mysteriously bad or suspiciously good. And it becomes the fallback when the model is down, which Chapter 6, Serving Predictions, relies on.

A second number is worth having: the *noise floor*, the error a perfect model would still make, because the outcome contains chance that no feature can foresee. In real life you can only estimate it, for example by comparing pairs of trips that share every known feature. Here it is known: predicting with `expected_load` itself gives an MAE of 4.46 on the validation weeks. Every model lands between the baseline and that floor, and the useful question is how much of the gap it closes.

## A ladder

1. **A constant.** Always predict the average, or the most common answer.
2. **A rule.** Predict that this week will be like the same week last year.
3. **A simple model.** Linear or logistic regression on a few features.
4. **Boosted trees.** Hard to beat on tables of mixed facts.
5. **A neural network.** For images, sound, language and very large data.

Move up only when the step below has clearly run out. Each step costs more to run, explain and repair.

## Climbing the ladder on the buses

### The first rungs

### Python
```python
def mae(actual, predicted):
    """Mean absolute error: the average size of a miss, in passengers."""
    return sum(abs(a - p) for a, p in zip(actual, predicted)) / len(actual)


def days(rows, first, last):
    """Rows from day `first` to day `last`, both included."""
    return [row for row in rows if first <= row["day"] <= last]


def score(rule, rows):
    """MAE of a rule, which is any function from a row to a prediction."""
    return mae([row["load"] for row in rows], [rule(row) for row in rows])


def constant_rule(train):
    average = sum(row["load"] for row in train) / len(train)
    return lambda row: average


def last_week_rule(rows):
    """Predict the load of the same route and hour seven days earlier."""
    seen = {(r["route"], r["day"], r["hour"]): r["load"] for r in rows}
    return lambda row: seen[(row["route"], row["day"] - 7, row["hour"])]


def day_type(weekday):
    return "weekday" if weekday < 5 else "saturday" if weekday == 5 else "sunday"


def group_mean_rule(train, key):
    """Predict the average load of training rows with the same key(row).

    A key never seen in training falls back to the overall average.
    """
    totals = {}
    for row in train:
        total, count = totals.get(key(row), (0, 0))
        totals[key(row)] = (total + row["load"], count + 1)
    overall = sum(row["load"] for row in train) / len(train)

    def rule(row):
        total, count = totals.get(key(row), (overall, 1))
        return total / count
    return rule
```

Every rule is a function from a row to a prediction, so `score` can judge any of them. `group_mean_rule` averages the training rows that share a key, and falls back to the overall average for a key it has never seen, which will matter later.

| Rule | Validation MAE |
| --- | --- |
| Always 32.7, the training average | 16.45 |
| The same trip last week | 6.88 |
| The average for this route, hour and day type | 4.93 |
| Noise floor | 4.46 |

A constant misses by 16 passengers, so the problem is not trivial. The average for the route, the hour and the type of day (weekday, Saturday or Sunday) is within half a passenger of perfect. That is common: on many tables, a well-chosen group average is the hardest baseline to beat.

"The same trip last week" sounds smarter, since it uses the latest evidence. It loses because of noise. Last week's load is the true average plus last week's luck, and it is compared with this week's load, which has its own. The miss contains both, and the spread of the difference of two independent noises is $\sqrt{2}$ times the spread of one: about $1.41 \times 4.46 \approx 6.3$ before rain on one day but not the other adds the rest. The group average is built from 8 to 40 past trips, so its luck almost cancels. A rule built on one past observation carries all of that observation's luck.

### A linear model

A linear model predicts a weighted sum of the features, $\hat{y} = w_0 + w_1 x_1 + \dots + w_k x_k$, with the weights that make the squared errors on the training rows smallest. Those weights solve one equation per weight.

### Python
```python
def solve(a, b):
    """Solve the square system a x = b by Gaussian elimination."""
    n = len(b)
    m = [list(row) + [b[i]] for i, row in enumerate(a)]
    for col in range(n):
        pivot = max(range(col, n), key=lambda r: abs(m[r][col]))
        m[col], m[pivot] = m[pivot], m[col]
        for r in range(n):
            if r != col and m[r][col]:
                factor = m[r][col] / m[col][col]
                m[r] = [x - factor * y for x, y in zip(m[r], m[col])]
    return [m[i][n] / m[i][i] for i in range(n)]


def fit_linear(xs, ys, penalty=1.0):
    """Least-squares weights, with a penalty on every weight but the first.

    Each x is a list of numbers whose first entry is 1, for the intercept.
    """
    k = len(xs[0])
    a = [[0.0] * k for _ in range(k)]
    b = [0.0] * k
    for x, y in zip(xs, ys):
        nonzero = [i for i, v in enumerate(x) if v]
        for i in nonzero:
            b[i] += x[i] * y
            for j in nonzero:
                a[i][j] += x[i] * x[j]
    for i in range(1, k):
        a[i][i] += penalty
    return solve(a, b)


def linear_value(weights, x):
    return sum(w * v for w, v in zip(weights, x))


def raw_columns(row):
    return [1, row["route"], row["hour"], row["weekday"], row["school"], row["rain"]]


def one_hot_columns(row):
    x = [1]
    x += [row["route"] == r for r in range(6)]
    x += [row["hour"] == h for h in range(6, 22)]
    x += [row["weekday"] == d for d in range(7)]
    x += [row["school"], row["rain"]]
    return [float(v) for v in x]


def linear_rule(train, columns, penalty=1.0):
    weights = fit_linear([columns(r) for r in train], [r["load"] for r in train], penalty)
    return lambda row: linear_value(weights, columns(row))
```

`fit_linear` builds the equations $(X^\top X + \lambda I)\,w = X^\top y$ one row at a time, touching only non-zero entries. `solve` is elimination as taught at school, taking the largest entry in each column as the pivot so that it never divides by a tiny number. The `penalty` $\lambda$ charges every weight except the intercept a cost proportional to its square, which is called *ridge regression*.

Trace it on $(1, 3)$, $(2, 5)$ and $(3, 7)$, which lie on $y = 1 + 2x$. With no penalty, `fit_linear([[1, 1], [1, 2], [1, 3]], [3, 5, 7], 0.0)` returns an intercept of 1 and a slope of 2. With a penalty of 1, the equations become

$$\begin{pmatrix} 3 & 6 \\ 6 & 15 \end{pmatrix} w = \begin{pmatrix} 15 \\ 34 \end{pmatrix}$$

with an intercept of $21/9 \approx 2.33$ and a slope of $12/9 \approx 1.33$. The penalty pulled the slope towards zero. On three rows it is enormous; on 5,376 it is a whisper that steadies weights the data barely supports.

`raw_columns` passes route, hour and weekday as plain numbers. `one_hot_columns` gives each route, hour and weekday its own column, holding 1 when the row has that value: *one-hot* encoding. The raw version scores 11.16 and the one-hot version 7.87, both far behind the group average's 4.93.

The raw version's weight for the hour is −0.66: each hour of the day lowers the load by two thirds of a passenger, because one straight line cannot rise for the morning rush, fall at midday and rise again. Route 4 is not "twice route 2" of anything either. Numbers that are really labels must be one-hot encoded.

The one-hot version fails for a subtler reason. Here are four predictions for a dry Monday in term:

| Trip | Truth | Linear, one-hot | Average |
| --- | --- | --- | --- |
| Route 0 at 08:00 | 26.6 | 38.5 | 28.7 |
| Route 5 at 08:00 | 95.0 | 76.6 | 100.2 |
| Route 0 at 12:00 | 14.0 | 15.8 | 14.8 |
| Route 5 at 12:00 | 50.0 | 53.8 | 51.5 |

The rush hour *multiplies* the load: a quiet route gets a little busier and a busy route a lot busier. A linear model can only *add*. It learns one weight for 08:00, about 23 passengers, adds it to every route, and overshoots the quiet route by 12 while undershooting the busy one by 18. The group average keeps a number for every route and hour, so it has no such limit. Effects that interact are the commonest reason a linear model loses on a real table. You can add the interactions as columns yourself, model the logarithm of the load so that multiplying becomes adding, or move up a rung.

The one-hot columns hide one more lesson. The six route columns always add up to the intercept column, and so do the hours and weekdays, so the equations have endless solutions: add 10 to the intercept, take 10 from every route weight, and nothing changes. With a penalty of 0, the solver divides by numbers that are zero up to rounding and returns weights around $10^{17}$. Any positive penalty picks the solution with the smallest weights. Penalties from 0.01 to 10 all give 7.87 or 7.88; 100 gives 8.08 and 1,000 gives 11.32, squashing real effects towards zero.

### Boosted trees

A *regression tree* asks a short series of yes-or-no questions, such as "is the hour at most 8?", and predicts the average of the training rows that gave the same answers. Because the questions below can differ on each side, it finds interactions without help. *Boosting* adds up many small trees, each trained to fix what the trees before it still get wrong.

### Python
```python
def fit_tree(xs, targets, depth, min_leaf=20):
    """A regression tree, as ("leaf", value) or ("split", feature, cut, left, right).

    Rows with x[feature] <= cut go left. Each split is the one that most reduces
    the squared error, keeping at least min_leaf rows on each side.
    """
    n, total = len(targets), sum(targets)
    if depth == 0 or n < 2 * min_leaf:
        return ("leaf", total / n)
    best = None
    for f in range(len(xs[0])):
        sums = {}
        for x, t in zip(xs, targets):
            s, c = sums.get(x[f], (0.0, 0))
            sums[x[f]] = (s + t, c + 1)
        left_sum, left_n = 0.0, 0
        for cut in sorted(sums)[:-1]:
            s, c = sums[cut]
            left_sum, left_n = left_sum + s, left_n + c
            right_n = n - left_n
            if left_n >= min_leaf and right_n >= min_leaf:
                gain = left_sum ** 2 / left_n + (total - left_sum) ** 2 / right_n
                if best is None or gain > best[0]:
                    best = (gain, f, cut)
    if best is None:
        return ("leaf", total / n)
    _, f, cut = best
    left = [i for i, x in enumerate(xs) if x[f] <= cut]
    right = [i for i, x in enumerate(xs) if x[f] > cut]
    return ("split", f, cut,
            fit_tree([xs[i] for i in left], [targets[i] for i in left], depth - 1, min_leaf),
            fit_tree([xs[i] for i in right], [targets[i] for i in right], depth - 1, min_leaf))


def tree_value(tree, x):
    while tree[0] == "split":
        _, f, cut, left, right = tree
        tree = left if x[f] <= cut else right
    return tree[1]


def fit_boosted(xs, ys, rounds=100, rate=0.1, depth=3, min_leaf=20):
    """Gradient boosting for squared error: each tree fits what is still unexplained."""
    start = sum(ys) / len(ys)
    current = [start] * len(ys)
    trees = []
    for _ in range(rounds):
        residuals = [y - c for y, c in zip(ys, current)]
        tree = fit_tree(xs, residuals, depth, min_leaf)
        trees.append(tree)
        current = [c + rate * tree_value(tree, x) for c, x in zip(current, xs)]
    return start, rate, trees


def boosted_value(model, x, rounds=None):
    start, rate, trees = model
    return start + rate * sum(tree_value(t, x) for t in trees[:rounds])


def tree_columns(row):
    return [row["route"], row["hour"], row["weekday"], row["school"], row["rain"]]


def boosted_rule(train, **settings):
    model = fit_boosted([tree_columns(r) for r in train], [r["load"] for r in train], **settings)
    return lambda row: boosted_value(model, tree_columns(row))
```

For a group of $n$ rows with total $s$, the squared error is the sum of squares minus $s^2/n$, and the sum of squares is the same for every split, so `fit_tree` keeps the split with the largest $s_L^2/n_L + s_R^2/n_R$, its `gain`. It sums the targets for each value of a feature once, then walks through the values in order with a running total for the left side. `min_leaf` refuses splits that leave fewer than 20 rows on a side, so a tree cannot chase single trips.

Trace one split. Six trips carried 60 and 64 passengers at 08:00, 30 and 34 at 12:00, and 14 and 18 at 20:00; in each pair the first was dry and the second wet. Without a split, every prediction is 36.67 and the squared error is 2,205.3.

| Candidate split | Left side | Right side | Squared error |
| --- | --- | --- | --- |
| Hour at most 8 | 60, 64 (mean 62) | 30, 34, 14, 18 (mean 24) | 8 + 272 = 280 |
| Hour at most 12 | 60, 64, 30, 34 (mean 47) | 14, 18 (mean 16) | 916 + 8 = 924 |
| Dry or wet | 60, 30, 14 | 64, 34, 18 | 2,181.3 |

The rush-hour split wins, and rain barely helps, because its 4 passengers are small next to the hour's effect. At depth 2 the tree splits the 08:00 side on rain, into 60 and 64, and the other side on the hour, into 32 and 16: a different second question on each side.

`fit_boosted` starts every prediction at the average, then fits each round's tree to the *residuals*, the part of each load not yet explained, and adds a tenth of its answer. On the six trips, a stump (a tree of depth 1) finds the 08:00 split with residuals of $62 - 36.67 = 25.33$ and $24 - 36.67 = -12.67$, and adding a tenth moves the 08:00 trips to 39.2 and the others to 35.4. If the same tree were fitted twenty times, $0.9^{20} \approx 0.12$ of the gap would remain, so the model closes in gradually and each round can correct the last. 
On the buses, trees of depth 4, with 300 rounds at a rate of 0.1, reach a validation MAE of 4.62, the first model to beat the group average. The tuning section shows how those settings were chosen.

![Horizontal bars of validation error for six models: constant 16.45, same trip last week 6.88, average by route, hour and day type 4.93, linear with raw numbers 11.16, linear with one-hot columns 7.87, boosted trees 4.62. A dashed line marks the noise floor at 4.46.](04-ladder.svg)
<p align="center">Figure 1: The ladder on the bus data. The best rule beats both linear models; boosted trees close two thirds of the remaining gap to the noise floor.</p>

The rungs are not in order of error: a well-chosen rule beat two linear models because it encoded the right interaction. Boosting closed two thirds of the gap between the best rule and the floor. Nothing beat the floor; a score below it would mean a leak of the kind Chapter 3 hunts.

## Match the model to the data

| Data | A sensible first choice |
| --- | --- |
| Rows of numbers and categories | Boosted trees |
| A few hundred rows | A linear model |
| Images or sound | A network that someone else has trained, adapted to your task |
| Text | A pretrained language model, or its embeddings plus a simple model |
| Users and items | Embeddings for both, compared with a dot product |

On tables, trees need no scaling and find thresholds and interactions alone. With a few hundred rows, a flexible model has too little evidence for its many choices, while a penalised linear model has a handful of weights to estimate. For images and sound, a network trained on millions of examples has already learned the useful patterns, and adapting it, called *fine-tuning*, needs far less data. An *embedding* is a list of numbers that places similar things close together; scoring a user and an item by their *dot product* is fast enough to search millions of items, which Chapter 6 uses.

Trees have one weakness worth knowing. They predict averages of training rows, so they barely extrapolate: if a new estate makes one route twice as busy as any in the data, the trees will predict roughly the busiest loads they know. Add features, such as the population a route serves, that let the past cover the future, or use a model that extrapolates.

## Learning or memorising?

Compare the error on training data with the error on unseen data.

| Training error | Validation error | What it means | What to try |
| --- | --- | --- | --- |
| High | High, and close | Too simple, or the features lack the answer | A more flexible model; better features |
| Low | Much higher | Memorising | More data, fewer features, stronger limits, stop earlier |
| Low | Low, and close | Good | Now look for a leak |

The bus data adds a third clue: a training error *below* the noise floor proves memorising, because no honest pattern can predict the noise. Figure 2 shows trees of depth 8, allowed leaves of 3 rows. Their training error passes the floor of 4.58 on training rows at round 25 and reaches 3.66 by round 300. Validation error is lowest at round 41, at 4.69, then climbs to 4.98. Every round after 41 learns about the luck of particular trips rather than about buses.

![Two curves of error against rounds of boosting, from 0 to 300. The training curve falls steadily, crosses a dashed noise-floor line at 4.58 and ends at 3.66. The validation curve falls to a minimum of 4.69 at round 41, marked by a dotted line, then rises slowly to 4.98.](04-rounds.svg)
<p align="center">Figure 2: Deep trees memorise. Training error sinks below the noise floor while validation error turns upwards after round 41.</p>

One cure is *early stopping*: keep the model as it was at its best validation round. Limits work too. The depth-4 trees with leaves of 20, from the ladder, are still improving slowly at round 300 and end better than the deep trees ever were.

### A rule can memorise too

The group average becomes more detailed, and less reliable, as its key grows.

| Key for the average | Groups | Rows per group | Training | Validation | Test |
| --- | --- | --- | --- | --- | --- |
| Route, hour, day type | 288 | 18.7 | 4.90 | 4.93 | 4.93 |
| … and school day | 384 | 14.0 | 4.79 | 4.93 | 4.83 |
| … and school day and rain | 768 | 7.0 | 4.24 | 4.71 | 4.84 |
| Route, hour, weekday, school day, rain | 1,824 | 2.9 | 3.52 | 5.04 | 6.83 |

Each detail lowers the training error; validation first improves, then worsens as groups become too small to average away noise. In the last row, every trip on the dry holiday Tuesday and the wet holiday Wednesday of week 11, 192 trips, has a key never seen in training and falls back to 32.7, so the test error jumps to 6.83. Too little detail misses real effects, called *bias*; too much fits the noise of one sample, called *variance*.

### Would more data help?

Train on a quarter, a half and all of the data. If the error on unseen data is still falling at the end, more will probably help. If it has gone flat, look for better features. With time-ordered rows, take the *most recent* weeks each time, so the validation weeks stay the same distance ahead.

### Python
```python
def errors_by_round(model, rows):
    """MAE on rows after each round of a boosted model."""
    start, rate, trees = model
    xs = [tree_columns(r) for r in rows]
    actual = [r["load"] for r in rows]
    current = [start] * len(rows)
    errors = []
    for tree in trees:
        current = [c + rate * tree_value(tree, x) for c, x in zip(current, xs)]
        errors.append(mae(actual, current))
    return errors


def learning_curve(rows, valid, fit, sizes, last_day=55):
    """For each size in weeks, fit on that many of the most recent training weeks.

    Returns (weeks, training MAE, validation MAE) for each size.
    """
    result = []
    for weeks in sizes:
        recent = days(rows, last_day + 1 - 7 * weeks, last_day)
        rule = fit(recent)
        result.append((weeks, score(rule, recent), score(rule, valid)))
    return result
```

`errors_by_round` replays a boosted model tree by tree, which is how Figure 2 was drawn and how early stopping finds its round.

| Weeks of training | Average: training | Average: validation | Boosted: training | Boosted: validation |
| --- | --- | --- | --- | --- |
| 1 | 3.53 | 5.65 | 4.51 | 5.30 |
| 2 | 4.30 | 5.20 | 4.41 | 5.08 |
| 4 | 4.89 | 5.08 | 4.42 | 4.75 |
| 8 | 4.90 | 4.93 | 4.49 | 4.62 |

With one week, each weekend group holds a single trip and the average memorises: 3.53 against 5.65. By 8 weeks its lines meet near 4.9; it has run out of things to learn, because its key cannot express rain. The boosted model's validation error is still falling between 4 and 8 weeks, and its gap to training has shrunk to 0.13. More weeks would help a little; a better feature, more.

## Choose the loss to match the cost

The loss is what the model tries to make small. Squared error makes one large miss worse than several small ones. Absolute error treats every passenger the same. If leaving people behind is worse than sending too big a bus, use a loss that says so. For a target quantile $q$:

$$L = \max\bigl(q\,(y - \hat{y}),\; (q - 1)(y - \hat{y})\bigr)$$

### Python
```python
def quantile_loss(actual, predicted, q):
    """With q = 0.9, guessing too low costs nine times as much as too high."""
    miss = actual - predicted
    return max(q * miss, (q - 1) * miss)

def best_constant(values, q):
    """The single prediction with the lowest total loss."""
    return min(sorted(values), key=lambda guess: sum(quantile_loss(v, guess, q) for v in values))
```

With $q = 0.9$ the best single guess is a value that nine out of ten cases stay under, which is exactly what you want for a promise such as "arrives by" or "room for everyone". If a trip carries 20 against a prediction of 15, the loss is $0.9 \times 5 = 4.5$; if it carries 10, the loss is $0.1 \times 5 = 0.5$. Figure 3 shows the shape, often called the *pinball loss*.

![Two V-shaped graphs of loss against the miss, from minus 10 to plus 10 passengers. For q = 0.5 both arms rise to 5. For q = 0.9 the arm for predictions that were too low rises to 9 and the arm for predictions that were too high rises only to 1.](04-pinball.svg)
<p align="center">Figure 3: The quantile loss for q = 0.5 and q = 0.9. Tilting the V moves the best prediction upwards.</p>

Each loss has its own best constant, which is what a model trained with it aims for. For five trips carrying 10, 12, 13, 15 and 40, the last on a match day, squared error is best at the mean, 18, dragged up by the outlier; absolute error at the median, 13; and the quantile loss with $q = 0.9$ at 40. To see why, raise the prediction by one passenger: each trip above it costs $q$ less and each below costs $1 - q$ more, so the best point is where a share $1 - q$ of trips lies above. For $q = 0.5$ that is the median, and absolute error is just the quantile loss for $q = 0.5$, doubled.

Chapter 1's bakery fits exactly. A loaf short lost 2.80 of profit and a loaf over lost 1.20, and $2.80 \times \text{short} + 1.20 \times \text{over}$ is 4 times the quantile loss with $q = 2.80 / 4.00 = 0.7$. So `best_constant([78, 71, 82, 74], 0.7)`, over the four Saturdays of history, returns 78, the amount Chapter 1 found by trying every number. In general, $q$ is the cost of being short divided by the sum of the two costs.

Suppose the depot judges a crowded trip nine times as bad as an unneeded double-decker. That is a judgement, to be written down, and it gives $q = 0.9$.

### Python
```python
def coverage(actual, predicted):
    """Share of cases where the actual value came in at or under the prediction."""
    return sum(a <= p for a, p in zip(actual, predicted)) / len(actual)
```

The boosted trees were trained with squared error, so they aim at the average: only 49.9% of validation trips came in at or under their prediction. A rule that predicts the 90th percentile of each route, hour and day type, with `best_constant(loads, 0.9)` on each group's training loads, covers 92.5% of validation trips and 94.3% of test trips, at the price of planning for 8.2 more passengers per trip. Most boosting libraries accept the quantile loss directly. Chapter 8, Promising a Delivery Time, shows another way: train for the average, then add a margin learned from validation errors.

For a yes-or-no answer, such as "will this trip carry more than 70?", the model outputs a probability $p$ and the usual loss is the *log loss*: $-\ln p$ if it happened, $-\ln(1 - p)$ if not. Saying 0.9 and being right costs 0.105; saying 0.9 and being wrong costs 2.303; saying 0.5 costs 0.693 either way. Confident mistakes are punished hard, which pushes the model towards honest probabilities. Chapter 5, Measuring What Matters, checks whether they are.

## Tuning settings without fooling yourself

The depth, the rounds, the rate, the smallest leaf and the penalty are *settings*, or hyperparameters: choices training does not make for you. Choose them on validation, never on the test. This grid chose the boosted model, with leaves of at least 20 and a rate of 0.1:

| Depth | 100 rounds | 200 rounds | 300 rounds |
| --- | --- | --- | --- |
| 1 | 8.91 | 8.21 | 8.00 |
| 2 | 6.74 | 6.23 | 6.04 |
| 3 | 5.41 | 5.07 | 4.96 |
| 4 | 4.78 | 4.66 | 4.62 |
| 6 | 4.62 | 4.63 | 4.67 |

A sum of stumps can only add one effect per feature, like the one-hot linear model, and it creeps towards that model's 7.87. Depth 2 lets a tree combine route and hour, and the error drops sharply. Depth 6 reaches 4.62 sooner, then starts to memorise.

Every look at validation leaks a little of it into your choices, and the validation MAE is itself noisy: its spread is about 0.15 here, counting whole days as the unit, since one rainy day moves many trips together. If you try 20 equally good settings, the best will look better by luck alone, by about 1.87 spreads on average, roughly 0.28 passengers. That is the size of the boosted model's lead. The lead turned out to be real, but validation alone could not show it.

So try few settings, chosen for a reason. Prefer settings that win across several periods, using walk-forward evaluation from Chapter 2. Record every try, failures included, so you know how many draws the winner was the best of. Then retrain on training and validation weeks together and score the test once.

## Look at the errors

A single MAE says how wrong the model is, not where. Break the errors down by groups someone could act on.

### Python
```python
def error_by_group(rows, rule, key):
    """For each group, (rows, MAE, total error), largest total error first."""
    groups = {}
    for row in rows:
        total, count = groups.get(key(row), (0.0, 0))
        groups[key(row)] = (total + abs(row["load"] - rule(row)), count + 1)
    report = {g: (count, total / count, total) for g, (total, count) in groups.items()}
    return dict(sorted(report.items(), key=lambda item: item[1][2], reverse=True))
```

Sorting by *total* error shows where the error mass is. Here are the test weeks, split by whether a trip is a school-time trip (routes 1, 3 and 4 at 08:00 and 15:00 on weekdays) and by the kind of day:

| Trips | Kind of day | Count | Average rule | Boosted trees |
| --- | --- | --- | --- | --- |
| School-time | Holiday | 30 | 16.78 | 7.09 |
| School-time | Term | 30 | 8.02 | 8.29 |
| Other | Holiday | 450 | 5.02 | 4.88 |
| Other | Term | 450 | 4.98 | 4.62 |
| Other | Weekend | 384 | 3.59 | 3.58 |

Thirty trips stand out. In the holiday, the rule still expects the pupils, because its weekday average includes 35 term days and 5 holiday days. The boosted trees know the `school` flag. Adding the school day to the rule's key brings those trips from 16.78 to 7.19 and the test MAE from 4.93 to 4.83. Other holiday trips got slightly worse, 5.02 to 5.34, because holiday groups now rest on only five training days: bias and variance again, in one row.

Rain is the other obvious split: 4.74 on dry days, 5.62 on wet ones. Then read the twenty worst trips. Errors that cluster on one day usually mean an unrecorded event, such as a match, and a feature for it is worth more than any setting.

## Is the gain worth it?

With the choices made, open the test weeks once: the average rule scores 4.93, the rule with the school day 4.83, the boosted trees 4.55, and the noise floor is 4.25. The model closes a little over half the gap to perfect. To judge that, turn errors into decisions. Suppose the depot sends a double-decker whenever the prediction is 65 or more. Over the two validation weeks, 82 trips carried more than 70.

| Model | Overfull single-deckers | Double-deckers not needed |
| --- | --- | --- |
| Average rule | 13 | 31 |
| Boosted trees | 7 | 26 |
| Perfect knowledge | 7 | 30 |

On six routes, the model saves 6 crowded trips and 5 wasted double-deckers a fortnight. Whether that pays for a pipeline, monitoring and upkeep is Chapter 1's question. A company with 60 routes would see about ten times the benefit for a similar cost; one with six might prefer the rule with the school day, a table anyone can read.

## Keep a record

For each run, save the data version, features, settings and results. Without that you will repeat experiments and be unable to rebuild last month's winner. A table in a shared file is enough to begin with.

### Python
```python
import hashlib
import json
import time


def data_fingerprint(rows):
    """A short code that changes if any row changes, whatever their order."""
    lines = sorted(json.dumps(row, sort_keys=True) for row in rows)
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()[:12]


def record_run(path, **fields):
    """Append one experiment to a file of JSON lines, with the time it ran."""
    entry = {"at": time.strftime("%Y-%m-%d %H:%M:%S"), **fields}
    with open(path, "a", encoding="utf-8") as log:
        log.write(json.dumps(entry, sort_keys=True) + "\n")
    return entry
```

`data_fingerprint` gives the same code for the same rows in any order, and a different one if any value changes. A useful entry holds the fingerprint and split boundaries, the code version, the features, the settings, the random seeds, the results overall and per slice, and a note of why the run was made, which nobody remembers later. Record failed runs too: they save the next person from repeating them.

## Common mistakes

**Skipping the baseline, or choosing a weak one.** Beating a constant proves little. Beat the best rule a thoughtful person would write.

**Feeding labels to a linear model as numbers.** Route 4 is not twice route 2.

**Expecting a linear model to find interactions.** Give it the interactions, transform the target, or use trees.

**Training past the best round.** Watch validation error by round, or limit the trees.

**Tuning on the test set, or too often on validation.** The best of many tries looks better than it is.

**Optimising the wrong loss.** A model trained for the average promises nothing about nine trips in ten.

## In an interview

Name your baseline early and give the metric in the units of the decision. Then climb out loud: what the next rung can capture, and what it costs. Interviewers listen for the noise floor, a time-ordered validation set, and a loss chosen from the costs of mistakes.

**"Why not start with a deep network?"** On a table of a few thousand trips, boosted trees will match or beat it with far less effort, and a rule may come close to both. The rule comes first because it gives the number to beat, tests the pipeline and becomes the fallback.

**"Validation error is 4.6 for the model and 4.9 for the baseline. Is the model better?"** Probably. I would check that the gain holds across several periods, ask how many settings were tried before getting it, compare errors on the slices the decision depends on, and turn errors into decisions, such as crowded trips saved.

**"Validation error is below what you thought possible."** I would suspect a leak before celebrating: score each feature alone, check how each is known at the moment of prediction, and compare with features rebuilt as the live service sees them.

**"How do you choose the loss?"** From the costs of the two mistakes. If being short costs three times as much as being over, a quantile loss with $q = 3/4$; for probabilities, log loss. Then I report the metric the decision cares about, which may differ from the loss.

## Try it

1. What is a fair baseline for predicting tomorrow's temperature?
2. Training error is 2% and unseen error is 15%. Name two things to try, and one that would not help.
3. Six trips carried 3, 4, 4, 5, 9 and 25 passengers. What single prediction is best under squared error, absolute error, and the quantile loss with $q = 0.8$?
4. A colleague's model reaches a validation MAE of 4.30 on the bus data. What do you suspect?
5. What does the route, hour and day type average predict for route 3 at 08:00 on a dry holiday weekday, where the truth is 60.8? Why?
6. You tried 40 settings, and the best beats the baseline by 0.2 on validation, where a validation score's spread is about 0.15. Should you believe it?

## Worked answers

**1.** Two rules compete: tomorrow will be like today, and tomorrow will be like the average for this date in past years. A fair baseline is the better of the two on past data. A constant, such as the yearly average, would make any model look brilliant.

**2.** The model is memorising. Try more data, or stronger limits: shallower trees, larger leaves, a larger penalty, fewer features, or stopping earlier. A more flexible model, or more rounds, would widen the gap. Also check that validation resembles the training period, because a change in the world can look like memorising.

**3.** Squared error: the mean, $50/6 \approx 8.33$, pulled up by the 25. Absolute error: any value from 4 to 5, and `best_constant` returns 4, the first. Quantile with $q = 0.8$: 9. There, the trip above costs $0.8 \times 16 = 12.8$ and the four below cost $0.2 \times 20 = 4$, a total of 16.8, against 20 at 5 and 20 at 25.

**4.** A leak. The noise floor on validation is 4.46, so no honest model reaches 4.30. Look for a feature that contains the trip's own load, or something recorded after 18:00 the evening before.

**5.** About 80.5, nearly 20 too many. The rule averages the 40 training weekdays at 08:00 on route 3. Thirty-five were in term, when 18 pupils board, adding about $35/40 \times 18 \approx 15.75$. And 18 of the 40 were wet, adding 15% on those days, about 4 more on average. Adding the school day and rain to the key removes both, at the price of smaller groups.

**6.** Not yet. The best of 40 equally good settings looks better by about 2.16 spreads on average, roughly 0.32, so a lead of 0.2 is within what luck produces. Check it on other periods with walk-forward evaluation first.

## Summary

Start with a constant, then the best rule a thoughtful person would write: it measures the difficulty, sets a number to beat and becomes the fallback. Judge each model by how much of the gap to the noise floor it closes. Know what each rung can express: a linear model adds effects, so give it interactions or move to trees, which find them but barely extrapolate. A training error below the floor is memorising; stop early or limit the model, and use learning curves to choose between more data and better features. Choose the loss from the costs of mistakes, with $q$ as the cost of being short over the sum of both costs. Tune few settings, remember that the best of many tries flatters itself, and open the test once. Break errors down by slices someone can act on, turn them into decisions before judging a gain, and record every run.
