# 04. From Baseline to Model

It is tempting to start with the largest model you have heard of. Start with the smallest thing that works. It tells you how hard the problem is, and gives everything that follows a number to beat.

This chapter climbs from a constant to boosted trees and a small neural network on one problem, with every number produced by code you can run. On the way it shows how to tell learning from memorising, how to choose a loss, how to tune settings honestly, how to find out what a model believes, and how to decide when to stop. Then it leaves the buses for three other organisations, where the right answer is different each time.

## How to read this chapter

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| Climbing | From *A running example* to *Match the model to the data* | Build six kinds of model from nothing, and say what each can and cannot express |
| Judging | From *Learning or memorising?* to *Seventeen bad readings* | Say why a model is wrong, and make it care about the right mistakes |
| Deciding | From *Tuning settings without fooling yourself* to *When training goes wrong* | Choose one model, defend the choice, and find the quiet faults |
| Worked cases | A cheese dairy, a food bank, a museum store, and four models that looked ready | Recognise the same questions with 90 rows, with growth, and with pictures |
| Using it | People, the card and the plan, the interviews and the exercises | Run the work with a team, and talk about it under pressure |

On a first reading, take *A running example* to *Climbing the ladder on the buses*, then *Learning or memorising?*, *Choose the loss to match the cost* and *Is the gain worth it?* That is about 40 minutes and it is the core. On a second reading, sit down with an editor. The listings run in order as one program, with nothing but the standard library, and the sections on descent, networks and boosting for other losses make most sense when you change a number and look again. The night before an interview, read the mock interview, the questions after it and the summary.

Building features is the business of Chapter 3, and measuring models that answer yes or no is the business of Chapter 5. Both are used here and not explained again.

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

`expected_load` is the hidden truth, which nobody knows in real life; here it lets us measure how close a model gets to perfect. `make_trips` produces 12 weeks of 6 routes with one trip an hour from 06:00 to 21:00, 8,064 rows. One simplification to keep in mind: the `rain` column holds the weather that really came, where a real system would have to use the evening forecast. Chapter 3 explains why that matters.

The split follows Chapter 2, by time. Weeks 1 to 8 (days 0 to 55, 5,376 rows) are for training, weeks 9 and 10 (1,344 rows) for validation, to compare models and choose settings, and weeks 11 and 12 (1,344 rows) are the test, opened once at the end. The second school holiday falls in week 11, inside the test. Errors are reported as the *mean absolute error* (MAE), the average size of a miss in passengers.

## Why start small

A *baseline* is the simplest reasonable prediction you can make. It measures how hard the problem is: if "the same as last week" is within two passengers, a model has little room to help. It gives every later step a number to beat. It exercises the whole pipeline while the moving parts are few, so bugs such as a time zone shifted by an hour show up as a baseline that is mysteriously bad or suspiciously good. And it becomes the fallback when the model is down, which Chapter 6, Serving Predictions, relies on.

A second number is worth having: the *noise floor*, the error a perfect model would still make, because the outcome contains chance that no feature can foresee. Here it is known: predicting with `expected_load` itself gives an MAE of 4.46 on the validation weeks. Every model lands between the baseline and that floor, and the useful question is how much of the gap it closes. In real life the floor can only be estimated, and a section below does so without looking at the hidden truth.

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

### A floor without an oracle

That factor of $\sqrt{2}$ can be turned round. Find pairs of trips that agree on every fact you know, and look at how far apart they are. Nothing in your table could have told the two trips apart, so the gap between them is luck, twice over. Divide the average gap by $\sqrt{2}$ and you have an estimate of the noise floor that never looked at the hidden truth.

### Python
```python
import math
from statistics import mean, stdev


def twin_floor(rows, key):
    """Noise floor guessed from pairs of rows with the same key(row): (pairs, MAE)."""
    groups = {}
    for row in rows:
        groups.setdefault(key(row), []).append(row["load"])
    gaps = [abs(a - b) for loads in groups.values() for a, b in zip(loads[::2], loads[1::2])]
    return len(gaps), mean(gaps) / math.sqrt(2)


def every_fact(row):
    return (row["route"], row["hour"], day_type(row["weekday"]), row["school"], row["rain"])
```

| Facts the pairs share | Pairs | Estimated floor |
| --- | --- | --- |
| Route, hour, day type | 2,688 | 4.82 |
| The same, and school day | 2,592 | 4.78 |
| The same, and rain | 2,400 | 4.57 |

The real floor on the training weeks is 4.58, so the last row is as good as could be hoped. The first two rows carry the more useful lesson. The floor is not a property of the buses. It belongs to *the facts you have*: without the weather, nobody could do better than about 4.8, however clever the model. So when a model sits on the floor and the result is still not good enough, the way down is a new fact, and no amount of tuning will find it.

The estimate has two weaknesses. It assumes that the luck of the two trips is independent, so pairs from the same day would make the floor look too low. And it needs pairs: with thirty columns no two rows agree on everything, and you have to settle for rows that nearly agree, which makes the floor look too high.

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

The one-hot version fails for a subtler reason, which Figure 1 shows for the quietest route and the busiest.

![Predicted and true load by hour on a dry Monday in term, for a quiet and a busy route. The true curves rise from about 7 to 27 passengers on the quiet route and from 25 to 95 on the busy one. The linear model draws two copies of one shape, 38 passengers apart: too tall for the quiet route at 08:00, by 12, and too short for the busy one, by 18.](04-two-routes.svg)
<p align="center">Figure 1: The linear model can shift its curve up and down between routes, but it cannot stretch it.</p>

The rush hour *multiplies* the load: a quiet route gets a little busier and a busy route a lot busier. A linear model can only *add*. It learns that 08:00 is about 23 passengers busier than midday and gives those 23 to every route, so it overshoots the quiet route by 12 and undershoots the busy one by 18. At 21:00 it sends the quiet route home empty, with seven people at the stop. The group average keeps a number for every route and hour, so it has no such limit. Effects that interact are the commonest reason a linear model loses on a real table. You can add the interactions as columns yourself, model the logarithm of the load so that multiplying becomes adding, or move up a rung.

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
<p align="center">Figure 2: The ladder on the bus data. The best rule beats both linear models; boosted trees close two thirds of the remaining gap to the noise floor.</p>

The rungs are not in order of error: a well-chosen rule beat two linear models because it encoded the right interaction. Boosting closed two thirds of the gap between the best rule and the floor. A score well below the floor would mean a leak of the kind Chapter 3 hunts.

## How the weights are found

`fit_linear` jumps straight to the best weights, because a squared error and a weighted sum happen to give equations that can be solved. Almost nothing else does. The general method is to start somewhere, find out which way is downhill, take a step, and repeat. It is called *gradient descent*, and it trains every network you have heard of. It is worth seeing it once on a problem whose answer you know.

### Python
```python
def descend(xs, ys, rate, steps):
    """Weights of a linear model after each step down the slope of its mean squared error."""
    weights = [0.0] * len(xs[0])
    path = [weights]
    for _ in range(steps):
        misses = [linear_value(weights, x) - y for x, y in zip(xs, ys)]
        slope = [sum(m * x[j] for m, x in zip(misses, xs)) / len(xs) for j in range(len(weights))]
        weights = [w - rate * s for w, s in zip(weights, slope)]
        path.append(weights)
    return path
```

The slope of the loss in the direction of one weight is the average of *miss times input*. That is all the calculus there is: if predictions are too high on rows where an input is large, turn that input's weight down.

On the three points from before, with a rate of 0.3, `descend([[1, 1], [1, 2], [1, 3]], [3, 5, 7], 0.3, 400)` takes 63 steps to come within 0.01 of the intercept 1 and the slope 2. With a rate of 0.1 it takes 191. So a larger rate is faster, until it is not: at 0.4 the first step lands on $(2.0, 4.5)$, the second on $(-0.4, -1.0)$, each one overshooting by more than the last, and after 400 steps the weights are around $10^{34}$.

Now subtract 2 from the inputs, so that they are −1, 0 and 1. The line is the same line, with an intercept of 5 where it crosses the middle. A rate of 1.2 arrives in 4 steps.

![Two contour maps of the loss with the path taken by gradient descent. On the left, with inputs 1, 2 and 3, the contours are long narrow ellipses and the path bounces from one side to the other 88 times. On the right, with inputs minus 1, 0 and 1, the contours are nearly round and the path arrives in four steps.](04-descent.svg)
<p align="center">Figure 3: The same three points, before and after centring the input. Each closed curve joins weights with equal loss.</p>

Figure 3 shows why. With inputs 1, 2 and 3, raising the slope and raising the intercept do nearly the same thing to the predictions, so the loss has a long narrow valley: it is 46 times steeper across than along. The rate has to be small enough for the steep direction, and the gentle direction then crawls. Centring makes the two weights independent, the valley becomes a bowl, and the ratio falls from 46 to 1.5.

The practical rules follow from that picture. Centre and scale every numeric input before descending, or one column measured in thousands will set the pace for all of them. If the loss grows or turns into "not a number", divide the rate by ten before you look for any other fault. If it falls steadily and very slowly, look at the scales of the inputs. Trees need none of this, because a split at "hour at most 8" does not care whether hours are counted in minutes, and that is a large part of why they are pleasant to use.

## Two numbers for each route

The linear model gave each route one number and added it. The rush hour multiplies. So give each route a number and each *slot*, a kind of day and an hour, a number, and multiply the two. A route with size 1.4 at a slot worth 40 carries 56. That is one number per route and one per slot, 70 in all, where the group average keeps 288.

A second pair of numbers can be added: $\text{load} \approx r_1 s_1 + r_2 s_2$. Two short lists, multiplied position by position and added up, are a *dot product*, and lists learned for this purpose are called *embeddings*. The same construction places members near books and cooks near recipes in later chapters. Six routes are a good place to see what it does, because you can look at every number.

Finding them is easy in one direction. If the slots' numbers were known, each route's numbers would be the weights of a tiny linear model, and `solve` could find them. If the routes' numbers were known, the same would hold for the slots. Neither is known, so start with random ones and take turns.

### Python
```python
def slot(row):
    return (day_type(row["weekday"]), row["school"], row["hour"])


def fit_numbers(cells, known, size, penalty, start=None):
    """The list of numbers for one name, given the lists of what it met.

    cells holds (other name, total, count); known maps each other name to its numbers.
    The penalty pulls the answer towards start, or towards zeros.
    """
    start = start or [0.0] * size
    a = [[penalty * (i == j) for j in range(size)] for i in range(size)]
    b = [penalty * s for s in start]
    for other, total, count in cells:
        v = known[other]
        for i in range(size):
            b[i] += v[i] * total
            for j in range(size):
                a[i][j] += count * v[i] * v[j]
    return solve(a, b)


def fit_factors(table, size, penalty=0.1, rounds=30, seed=0):
    """Two dicts of short lists whose dot products approximate the cell averages.

    table maps (left name, right name) to (total, count).
    """
    rng = random.Random(seed)
    by_left, by_right = {}, {}
    for (a, b), (total, count) in table.items():
        by_left.setdefault(a, []).append((b, total, count))
        by_right.setdefault(b, []).append((a, total, count))
    left = {a: [rng.random() for _ in range(size)] for a in sorted(by_left)}
    for _ in range(rounds):
        right = {b: fit_numbers(cells, left, size, penalty) for b, cells in by_right.items()}
        left = {a: fit_numbers(cells, right, size, penalty) for a, cells in by_left.items()}
    return left, right


def rain_factor(train):
    """How many times busier wet trips are than dry ones of the same route and slot."""
    groups = {}
    for row in train:
        loads = groups.setdefault((row["route"], slot(row)), ([], []))
        loads[row["rain"]].append(row["load"])
    pairs = [(mean(d), mean(w), min(len(d), len(w))) for d, w in groups.values() if d and w]
    dry = sum(d * n for d, _, n in pairs)
    return sum(w * n for _, w, n in pairs) / dry if dry else 1.0


def fit_route_model(train, size=2, penalty=0.1):
    """(numbers per route, numbers per slot, rain factor, fallback)."""
    wet = rain_factor(train)
    table = {}
    for row in train:
        total, count = table.get((row["route"], slot(row)), (0.0, 0))
        dry_load = row["load"] / (wet if row["rain"] else 1.0)
        table[(row["route"], slot(row))] = (total + dry_load, count + 1)
    routes, slots = fit_factors(table, size, penalty)
    return routes, slots, wet, sum(r["load"] for r in train) / len(train)


def factor_rule(train, size=2, penalty=0.1):
    routes, slots, wet, fallback = fit_route_model(train, size, penalty)

    def rule(row):
        if row["route"] not in routes or slot(row) not in slots:
            return fallback
        return linear_value(routes[row["route"]], slots[slot(row)]) * (wet if row["rain"] else 1.0)
    return rule
```

`fit_numbers` builds the same equations as `fit_linear`, for one route or one slot, and only the averages and counts of the cells are needed. `fit_factors` takes 30 turns, which on this data is far more than it needs and takes a fraction of a second. Rain multiplies every trip, so `rain_factor` estimates it once, 1.151 against a truth of 1.15, by comparing wet and dry trips of the same route and slot; the loads are divided by it before fitting and multiplied by it afterwards.

To see why taking turns works, do it on paper with one number each. Route A carried 10 at noon and 20 at five. Route B carried 20 and 40, and 60 at eight in the morning, a trip that route A has never run. Start with both routes at 1. The best number for a slot is then the average over the routes that ran it: 15, 30 and 60. Given those, the best numbers for the routes are 0.67 and 1.08. Go round again, and the prediction for route A at eight goes from 40 to 31.7 to 30.2, and by the fifth turn it is 30.0. Route B is always twice route A, so 30 is the answer anyone would give, and the method found it for a trip nobody had seen.

| Numbers per route and slot | Numbers in all | Training | Validation |
| --- | --- | --- | --- |
| One | 71 | 4.84 | 4.82 |
| Two | 141 | 4.52 | 4.50 |
| Three | 211 | 4.49 | 4.53 |
| Boosted trees, for comparison | 4,671 | 4.49 | 4.62 |

One number per route already beats the group average, 4.82 against 4.93. Two beat the boosted trees and nearly touch the floor of 4.46. A third number has nothing left to describe except luck: training improves and validation does not.

![Two grids of what is left over, with six routes down and sixteen hours across. In the upper grid, after one number per route, the 08:00 and 15:00 columns stand out: plus 10 and plus 12 on route 1, plus 8 and plus 9 on route 3, minus 11 on route 5. In the lower grid, after two numbers, no cell reaches 4.](04-leftovers.svg)
<p align="center">Figure 4: Average load minus prediction, in passengers, on weekdays in term. One number per route cannot say "and there is a school".</p>

Figure 4 shows what the second number is for. With one, every route must have the same shape, and the model is caught at 08:00 and 15:00, when three routes carry 18 pupils and three do not. It compromises: too low for routes 1, 3 and 4, too high for the others. The second number separates the routes that pass a school from those that do not, and nobody told it that schools exist.

Do not expect to read that from the numbers themselves. Route 1 came out as $(0.59, -0.02)$ and route 5 as $(1.07, 1.28)$, and neither is "size" or "school". Any mixture of the two columns gives the same predictions if the slots are mixed the opposite way, so only the products mean anything. Compare predictions, or distances, and never a single coordinate.

A caution before you replace your trees with this. I made up this world, and its hidden formula is a route's size times an hour's shape, plus pupils: exactly two numbers per route. The model wins because its shape is the world's shape. Real loads will not be so obliging. What carries over is the order of the lesson. A model with 141 numbers of the right kind beat one with thousands, and the way to the right kind was to look at Figure 1, see that curves were being stretched and not shifted, and choose a form that can stretch.

### A seventh route opens

In spring the company opens route 6, past a new school. How long until it can be planned?

### Python
```python
def make_seventh_route(rows, size=36, seed=0):
    """A made-up new route with a school on it, on the same days as the given rows."""
    rng = random.Random(seed)
    new = []
    for row in rows:
        if row["route"] == 5:       # a route without a school, so its shape can be scaled
            mean_load = size / 50 * expected_load(5, row["weekday"], row["hour"], False, row["rain"])
            mean_load += 18 if row["school"] and row["hour"] in (8, 15) else 0
            load = max(0, round(rng.gauss(mean_load, 3 + 0.08 * mean_load)))
            new.append({**row, "route": 6, "load": load, "truth": mean_load})
    return new


def new_route_rule(model, history, penalty=30):
    """Keep what the model learned about slots; learn only the new route's few numbers,
    starting from the typical route."""
    routes, slots, wet, _ = model
    typical = [mean(numbers) for numbers in zip(*routes.values())]
    cells = [(slot(r), r["load"] / (wet if r["rain"] else 1.0), 1) for r in history]
    mine = fit_numbers(cells, slots, len(typical), penalty, typical)
    return lambda row: linear_value(mine, slots[slot(row)]) * (wet if row["rain"] else 1.0)
```

`new_route_rule` keeps everything the old routes taught about slots and rain, and asks only for the new route's two numbers, starting from the typical route and moving as evidence arrives.

![Error on the new route against days of its history, from 1 to 28, both on logarithmic scales. Its own averages start at 20 and fall to 5.7 after 28 days. The two-number model starts at 5.9 after one day, reaches 5.2 after three and then runs just above the noise floor at 4.9. The average of the other routes stays at 7.6.](04-new-route.svg)
<p align="center">Figure 5: What the six old routes are worth to the seventh. Averages of 20 made-up new routes.</p>

After one day, 16 trips, the borrowed model misses by 5.9. The route's own averages miss by 20, because that one day was a Sunday and they know nothing about weekdays, and after four weeks they are still behind where the two numbers stood on day two. This is the idea behind every pretrained model, small enough to check by hand: *what is common to all cases is learned from all of them, and what is particular to the new case is kept small enough to learn from little.* A later case does the same with photographs.

## A small network

All the models so far had their form chosen by a person: add, multiply, split. A neural network is given a general form and finds the rest. Its first layer computes several weighted sums of the inputs, each with weights of its own. Each sum that comes out negative is replaced by 0, and the output is a weighted sum of what remains.

That replacement is called a *rectifier*, and it is the whole trick. Without it, a weighted sum of weighted sums is one weighted sum, and the network is the linear model again. With it, each *hidden unit* is silent for some rows and active for others, so different rows are handled by different combinations of units: one may wake only for busy routes in the morning. That is how a network comes to stretch curves without being told to.

### Python
```python
from operator import mul


def new_network(inputs, width, rng):
    """[weights of each hidden unit, weights of the output, shift], all small and random."""
    hidden = [[rng.gauss(0, 0.5) for _ in range(inputs)] for _ in range(width)]
    return [hidden, [rng.gauss(0, 0.5) for _ in range(width)], 0.0]


def hidden_values(net, x):
    return [max(0.0, sum(map(mul, w, x))) for w in net[0]]


def network_value(net, x):
    return net[2] + sum(map(mul, net[1], hidden_values(net, x)))


def network_step(net, x, y, rate):
    """Move every weight a little down the slope of (value - y)^2 / 2 for one example."""
    values = hidden_values(net, x)
    push = rate * (net[2] + sum(map(mul, net[1], values)) - y)
    net[2] -= push
    for u, h in enumerate(values):
        if h:
            blame = push * net[1][u]
            net[1][u] -= push * h
            net[0][u] = [w - blame * v for w, v in zip(net[0][u], x)]


def fit_network(xs, ys, width=16, epochs=30, rate=0.05, seed=0):
    """Train on one example at a time, in a new random order each epoch, slowing down."""
    rng = random.Random(seed)
    net = new_network(len(xs[0]), width, rng)
    order = list(range(len(xs)))
    for epoch in range(epochs):
        rng.shuffle(order)
        for i in order:
            network_step(net, xs[i], ys[i], rate * (1 - epoch / epochs))
    return net


def network_rule(train, **settings):
    centre, spread = mean(r["load"] for r in train), stdev(r["load"] for r in train)
    net = fit_network([one_hot_columns(r) for r in train],
                      [(r["load"] - centre) / spread for r in train], **settings)
    return lambda row: centre + spread * network_value(net, one_hot_columns(row))


def slope_gap(net, x, y, nudge=1e-6):
    """Largest difference between network_step's slopes and slopes measured by nudging."""
    def loss():
        return (network_value(net, x) - y) ** 2 / 2
    after = [[list(w) for w in net[0]], list(net[1]), net[2]]
    network_step(after, x, y, 1.0)
    worst = 0.0
    for new, now in [*zip(after[0], net[0]), (after[1], net[1])]:
        for i, old in enumerate(now):
            now[i] = old + nudge
            up = loss()
            now[i] = old - nudge
            measured = (up - loss()) / (2 * nudge)
            now[i] = old
            worst = max(worst, abs(measured - (old - new[i])))
    return worst
```

`network_step` is descent on one example. Work out the miss. The output's weights are corrected as in the linear model: miss times input, where the inputs are now the hidden values. Then each hidden unit gets its share of the *blame*: the miss, times how strongly the output listened to that unit. A unit that was silent gets none. Its own weights are corrected by blame times input. Passing the blame backwards layer by layer is called *backpropagation*, and there is no more to it in a network of any size.

Derivations like this are easy to get subtly wrong, and a network with a wrong slope often still learns, only worse. So test it. `slope_gap` moves each weight by a millionth in both directions, measures how the loss changes, and compares that with the slope the code used. On a random network and a real row the largest difference is below $10^{-8}$. Write this check before you write the training loop.

Trace one step on a network small enough for paper. The inputs are $(1, 2, 1)$, the first being the constant 1. Unit A has weights $(0, 1, 0.5)$, so its sum is 2.5. Unit B has weights $(0, -1, 1)$, so its sum is −1 and it is silent. The output listens to them with weights 2 and 1, and predicts $2 \times 2.5 = 5$. The target is 4, so the miss is 1. With a rate of 0.02:

| Weight | Its slope | Before | After |
| --- | --- | --- | --- |
| Shift of the output | miss = 1 | 0 | −0.02 |
| Output's weight on A | miss × value of A = 2.5 | 2 | 1.95 |
| Output's weight on B | 1 × 0 = 0 | 1 | 1 |
| A's three weights | blame 1 × 2, times the inputs = 2, 4, 2 | 0, 1, 0.5 | −0.04, 0.92, 0.46 |
| B's three weights | silent, so 0 | 0, −1, 1 | 0, −1, 1 |

The new prediction is 4.39. Five small changes, each in the right direction, moved it from 5 towards 4. With a rate of 0.1 the same step lands on 2.17, further from the target than before and on the other side, because the changes in the two layers multiply each other. That is why networks tolerate only small rates, and why the inputs and the target are scaled to sizes near 1 first.

Two more details carry weight. The rows are visited in a new random order in each *epoch*, one pass over the data. And the rate shrinks to zero over the training, so that the first epochs travel and the last ones settle.

With 16 hidden units, 529 weights in all, and 30 epochs, `network_rule(train)` reaches a validation MAE of 4.75. That takes between five and twenty seconds on my laptop, depending on what else it is doing, and the boosted trees take about as long.

![Validation error against epochs for three rates on a logarithmic scale. At 0.002 the error falls slowly and ends at 5.82. At 0.05 it drops to 5.6 in one epoch, jitters, and settles at 4.75. At 0.3 it never falls below 15.](04-rates.svg)
<p align="center">Figure 6: One network, three rates. The middle curve jitters while the rate is high and settles as it shrinks.</p>

Figure 6 shows the setting that matters most. At 0.002 the network is learning, and has not finished when the epochs run out. At 0.3 it is ruined early: huge steps push the hidden units so far that they are negative for every row, and a unit that is silent everywhere receives no blame, so it can never come back. In the end all sixteen were silent and the network predicted 33.9 for every trip. It did not crash. It returned an MAE of 16.7, which looks like a hard problem and is a wrong setting. The constant scores 16.45, which is how you can tell.

On this table the network landed near the trees, after more care. Its advantages lie elsewhere: it can take in pixels, words and sound, it can be cut in half and reused, as the museum case shows, and it can share one hidden layer among several outputs. If your data is a table and your question is a number, it is the last rung, not the first.

## Match the model to the data

| Data | A sensible first choice |
| --- | --- |
| Rows of numbers and categories | Boosted trees |
| A few hundred rows | A linear model |
| Images or sound | A network that someone else has trained, adapted to your task |
| Text | A pretrained language model, or its embeddings plus a simple model |
| Users and items | Embeddings for both, compared with a dot product |

On tables, trees need no scaling and find thresholds and interactions alone. With a few hundred rows, a flexible model has too little evidence for its many choices, while a penalised linear model has a handful of weights to estimate. For images and sound, a network trained on millions of examples has already learned the useful patterns, and adapting it, called *fine-tuning*, needs far less data. Scoring a user and an item by their dot product is fast enough to search millions of items, which Chapter 6 uses.

Trees have one weakness worth knowing. They predict averages of training rows, so they barely extrapolate: if a new estate makes one route twice as busy as any in the data, the trees will predict roughly the busiest loads they know. Add features, such as the population a route serves, that let the past cover the future, or predict something that does not grow, which is the turning point of the food bank case.

How much data you have changes the ranking as much as what kind it is. I drew random subsets of the training trips and fitted five models on each. (The boosted trees used 100 rounds at a rate of 0.2 here, with leaves of 5 on the smaller subsets.)

![Validation error against the number of training trips, from 50 to 5,376, both on logarithmic scales. One number a route leads from 100 to 500 trips. Two numbers a route starts worst, at 15, and leads from 1,000. Boosted trees run between them. The average starts at 14 and ends at 4.9. The linear model is close to the leaders at 50 trips and nearly flat from 500, at about 8.](04-rows.svg)
<p align="center">Figure 7: Five models and seven amounts of data. The order at the left edge says nothing about the order at the right.</p>

| Training trips | Linear | Average | Boosted trees | One number a route | Two numbers |
| --- | --- | --- | --- | --- | --- |
| 50 | 10.5 | 14.1 | 9.8 | 9.8 | 15.3 |
| 200 | 8.4 | 10.0 | 6.6 | 6.1 | 7.8 |
| 1,000 | 8.0 | 6.0 | 5.2 | 4.9 | 4.8 |
| 5,376 | 7.9 | 4.9 | 4.7 | 4.8 | 4.5 |

The group average, the hardest baseline to beat with eight weeks of data, is the second worst choice with 50 trips, because most of its 288 cells are empty. The two-number model, best at the end, is worst at the start: with 200 trips the second number is spent on noise. The linear model has learned nearly everything it can by 500 trips, and the next 5,000 improve it by 0.2. So "which model is best for this kind of problem?" has no answer until somebody says how many rows, and a comparison made on this year's data can be overturned by next year's. Rerun the whole ladder when the data has grown by a factor of four or five.

What do published comparisons say about tables? Grinsztajn, Oyallon and Varoquaux compared tuned trees and tuned networks on many data sets in 2022, and found trees still ahead at around 10,000 rows, even before counting their speed. The picture is moving at the small end. TabPFN, published in *Nature* in 2025 by Hollmann and colleagues, is a network trained beforehand on millions of artificial tables, and its authors report that it outperforms earlier methods on data sets of up to 10,000 rows. Try such a model on your own rows, as one more rung. The rule for judging it is the same as for the others.

## Learning or memorising?

Compare the error on training data with the error on unseen data.

| Training error | Validation error | What it means | What to try |
| --- | --- | --- | --- |
| High | High, and close | Too simple, or the features lack the answer | A more flexible model; better features |
| Low | Much higher | Memorising | More data, fewer features, stronger limits, stop earlier |
| Low | Low, and close | Good | Now look for a leak |

The bus data adds a third clue: a training error *below* the noise floor proves memorising, because no honest pattern can predict the noise. Figure 8 shows trees of depth 8, allowed leaves of 3 rows. Their training error passes the floor of 4.58 on training rows at round 25 and reaches 3.66 by round 300. Validation error is lowest at round 41, at 4.69, then climbs to 4.98. Every round after 41 learns about the luck of particular trips rather than about buses.

![Two curves of error against rounds of boosting, from 0 to 300. The training curve falls steadily, crosses a dashed noise-floor line at 4.58 and ends at 3.66. The validation curve falls to a minimum of 4.69 at round 41, marked by a dotted line, then rises slowly to 4.98.](04-rounds.svg)
<p align="center">Figure 8: Deep trees memorise. Training error sinks below the noise floor while validation error turns upwards after round 41.</p>

One cure is *early stopping*: keep the model as it was at its best validation round. Limits work too. The depth-4 trees with leaves of 20, from the ladder, are still improving slowly at round 300 and end better than the deep trees ever were.

### A rule can memorise too

The group average becomes more detailed, and less reliable, as its key grows. (The last column peeks at the test weeks, for the sake of the lesson.)

| Key for the average | Groups | Rows per group | Training | Validation | Test |
| --- | --- | --- | --- | --- | --- |
| Route, hour, day type | 288 | 18.7 | 4.90 | 4.93 | 4.93 |
| … and school day | 384 | 14.0 | 4.79 | 4.93 | 4.83 |
| … and school day and rain | 768 | 7.0 | 4.24 | 4.71 | 4.84 |
| Route, hour, weekday, school day, rain | 1,824 | 2.9 | 3.52 | 5.04 | 6.83 |

Each detail lowers the training error; validation first improves, then worsens as groups become too small to average away noise. In the last row, every trip on the dry holiday Tuesday and the wet holiday Wednesday of week 11, 192 trips, has a key never seen in training and falls back to 32.7, so the test error jumps to 6.83. Too little detail misses real effects, called *bias*; too much fits the noise of one sample, called *variance*.

### Borrow from the parent

The fallback is the clumsy part. A rule that knows nothing about route 5 at 08:00 on a dry holiday Tuesday still knows a good deal about route 5 at 08:00 on weekdays. It should answer with that, and move towards the finer group only as fast as the finer group earns it.

### Python
```python
def borrowing_rule(train, keys, strength=5):
    """Average by the finest key, pulled towards the average by the key before it.

    keys go from coarse to fine. A group of n rows counts as n votes against `strength`
    votes for its parent, so an unseen group simply answers with its parent.
    """
    levels = []
    for key in keys:
        groups = {}
        for row in train:
            total, count = groups.get(key(row), (0.0, 0))
            groups[key(row)] = (total + row["load"], count + 1)
        levels.append((key, groups))
    overall = sum(row["load"] for row in train) / len(train)

    def rule(row):
        guess = overall
        for key, groups in levels:
            total, count = groups.get(key(row), (0.0, 0))
            guess = (total + strength * guess) / (count + strength)
        return guess
    return rule
```

Read the inner line as a vote. The parent's answer counts as five trips, and the group's own trips count as themselves. A group with 40 trips gets 40 votes of 45 and hardly notices its parent. A group of 3 gets 3 of 8. A group never seen has no votes, and the answer is the parent's, unchanged. With the four keys of the table, from coarse to fine, the validation error is 4.74 and the test error 4.71, where the finest key alone gave 5.04 and 6.83. On the 192 trips of that Tuesday and Wednesday, the error falls from 16.8 to 5.4.

The strength is a setting. One vote for the parent gives 4.92 on validation, five give 4.74, and twenty give 5.42, because twenty votes at each of four levels drag every group towards the overall average. This way of estimating is called *partial pooling* or *shrinkage*. Chapter 3 uses its one-level form to turn a category into a number. It is the first thing to try when a baseline is good in the busy corners of the data and silly in the empty ones.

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

`errors_by_round` replays a boosted model tree by tree, which is how Figure 8 was drawn and how early stopping finds its round.

| Weeks of training | Average: training | Average: validation | Boosted: training | Boosted: validation |
| --- | --- | --- | --- | --- |
| 1 | 3.53 | 5.65 | 4.51 | 5.30 |
| 2 | 4.30 | 5.20 | 4.41 | 5.08 |
| 4 | 4.89 | 5.08 | 4.42 | 4.75 |
| 8 | 4.90 | 4.93 | 4.49 | 4.62 |

With one week, each weekend group holds a single trip and the average memorises: 3.53 against 5.65. By 8 weeks its lines meet near 4.9; it has run out of things to learn, because its key cannot express rain. The boosted model's validation error is still falling between 4 and 8 weeks, and its gap to training has shrunk to 0.13. More weeks would help a little; a better feature, more.

## Bias and variance, measured

Bias and variance are usually explained with a drawing of darts. In a made-up world they can be measured. Make twenty versions of the training weeks, with the same routes and calendar but new weather and new luck. Train the same kind of model on each. Then ask all twenty the same 1,344 questions, and compare their answers with `expected_load`.

If the twenty answers to one question agree with each other and are wrong, that is bias: no amount of luck would have saved this kind of model. If they scatter around the right answer, that is variance: each has been listening to its own sample.

### Python
```python
def bias_and_variance(fits, answers):
    """(bias squared, variance), averaged over questions.

    fits holds one list of predictions per training set; answers holds the true averages.
    """
    n, bias, variance = len(fits), 0.0, 0.0
    for guesses, truth in zip(zip(*fits), answers):
        centre = mean(guesses)
        spread = sum((g - centre) ** 2 for g in guesses) / (n - 1)
        variance += spread
        bias += (centre - truth) ** 2 - spread / n
    return bias / len(answers), variance / len(answers)
```

The function works in squares, because squares add up exactly: the expected squared error of a prediction is the noise, plus the squared bias, plus the variance. The small subtraction at the end removes the part of the apparent bias that comes from having only twenty fits.

![Horizontal stacked bars of squared error beyond the noise floor, split into bias and variance, for ten models. Constant 405.8 and linear 77.4, nearly all bias, are cut off. Average of 288 groups 8.0, mostly bias. Average of 768 groups 3.9 and of 1,824 groups 21.6, nearly all variance. One deep tree 6.9 and twenty deep trees 5.1, mostly variance. Boosted trees 3.0, half and half. Small network 3.1. Two numbers a route 0.8.](04-bias-variance.svg)
<p align="center">Figure 9: Where the avoidable error comes from. Twenty training sets for each model; the noise itself, 33.8, is left out.</p>

Figure 9 explains most of what the ladder showed. The linear model's error is all bias, so eight more weeks, or eighty, would leave it where it is. The finest group average is all variance, so it is the one that more data would rescue. The boosted trees split their error about evenly, which is what a well-tuned flexible model looks like: when one part is much larger than the other, there is usually a setting that trades some of it away.

The two-number model is low on both, and that is not a trade-off at all. Trading bias against variance is what you do *within* a family of models. Choosing a family whose shape fits the problem lowers both. That is what the time spent looking at plots of the data can buy.

You cannot draw Figure 9 for your own problem, since you have one world and no `expected_load`. You can come close. Train on two separate halves of your data and compare the two models' predictions on the same rows: half of the average squared difference is the variance, and needs no labels at all. The halves have half the data, so the answer is a little too pessimistic.

## The same recipe, ten answers

The boosted trees give the same model every time. The network does not: its starting weights and the order of the rows come from a random generator. Here is the same recipe, on the same data, with seeds 0 to 9.

```text
4.75 4.59 4.67 4.64 4.62 4.65 4.65 4.67 4.55 4.64      mean 4.64
```

The best and the worst are 0.2 apart, more than the gap between many models that people argue about. A colleague who reports "I widened the network and it improved from 4.67 to 4.59" may have changed nothing but the luck of the draw. For anything trained from random starts, compare the *average over several seeds*, and say how many.

Then notice that the ten networks are not only a nuisance. Average their predictions, trip by trip, and the result scores 4.54, better than any one of them. This is not a lucky accident. For every single trip, the squared error of an average prediction equals the average squared error of the members minus their spread around that average. Krogh and Vedelsby published the identity in the 1990s, and it follows from multiplying out the squares. On the validation trips:

$$34.78 = 36.31 - 1.53$$

The first number is the squared error of the average, the second the mean of the ten squared errors, and the third their disagreement. An average can never be worse than its members are on average, and it gains precisely as much as they disagree. Members that make the same mistakes gain nothing from being averaged.

### Many trees, averaged

That tells you what to do with deep trees, which have little bias and a lot of variance: make many and average them. They need to differ, so grow each on its own random resample of the rows.

### Python
```python
def bagged_rule(train, trees=20, depth=12, min_leaf=3, seed=0):
    """The average of deep trees, each grown on its own resample of the rows."""
    rng = random.Random(seed)
    grown = []
    for _ in range(trees):
        sample = rng.choices(train, k=len(train))
        grown.append(fit_tree([tree_columns(r) for r in sample], [r["load"] for r in sample],
                              depth, min_leaf))
    return lambda row: mean(tree_value(t, tree_columns(row)) for t in grown)
```

This is *bagging*. Adding a random choice of features at each split, so that the trees differ more, gives a *random forest*. In Figure 9, twenty bagged trees have less variance than one, 4.8 against 6.5, and no more bias. They do not have a twentieth of the variance, because all twenty were grown from the same eight weeks and share those weeks' luck. Averaging removes the disagreements between the members, and it cannot remove what they agree on.

Boosting and bagging both add up trees, and they work from opposite ends. Bagging starts from trees that are too flexible and averages the variance away; the trees can be grown side by side, and more trees never hurt. Boosting starts from trees that are too stiff and removes the bias step by step; the trees must be grown in order, and too many of them memorise.

### Blending two models

The same identity suggests averaging models of different kinds. On the validation weeks:

| Blend, half and half | Alone | Together |
| --- | --- | --- |
| Boosted trees and one network | 4.62 and 4.75 | 4.61 |
| Boosted trees and ten networks | 4.62 and 4.54 | 4.55 |
| Ten networks and two numbers a route | 4.54 and 4.50 | 4.49 |

The best of these gains is 0.01, and the second blend is worse than its better half. By now all of these models are near the floor, and what they get wrong, they get wrong together. Blending pays when the members are about equally good and fail differently, and its price is two models to feed, monitor and explain. Contests are won by blends. Services are usually run by one model.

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

With $q = 0.9$ the best single guess is a value that nine out of ten cases stay under, which is exactly what you want for a promise such as "arrives by" or "room for everyone". If a trip carries 20 against a prediction of 15, the loss is $0.9 \times 5 = 4.5$; if it carries 10, the loss is $0.1 \times 5 = 0.5$. Figure 10 shows the shape, often called the *pinball loss*.

![Two V-shaped graphs of loss against the miss, from minus 10 to plus 10 passengers. For q = 0.5 both arms rise to 5. For q = 0.9 the arm for predictions that were too low rises to 9 and the arm for predictions that were too high rises only to 1.](04-pinball.svg)
<p align="center">Figure 10: The quantile loss for q = 0.5 and q = 0.9. Tilting the V moves the best prediction upwards.</p>

Each loss has its own best constant, which is what a model trained with it aims for. For five trips carrying 10, 12, 13, 15 and 40, the last on a match day, squared error is best at the mean, 18, dragged up by the outlier; absolute error at the median, 13; and the quantile loss with $q = 0.9$ at 40. To see why, raise the prediction by one passenger: each trip above it costs $q$ less and each below costs $1 - q$ more, so the best point is where a share $1 - q$ of trips lies above. For $q = 0.5$ that is the median, and absolute error is just the quantile loss for $q = 0.5$, doubled.

Chapter 1's bakery fits exactly. A loaf short lost 2.80 of profit and a loaf over lost 1.20, and $2.80 \times \text{short} + 1.20 \times \text{over}$ is 4 times the quantile loss with $q = 2.80 / 4.00 = 0.7$. So `best_constant([78, 71, 82, 74], 0.7)`, over the four Saturdays of history, returns 78, the amount Chapter 1 found by trying every number. In general, $q$ is the cost of being short divided by the sum of the two costs.

Suppose the depot judges a crowded trip nine times as bad as an unneeded double-decker. That is a judgement, to be written down, and it gives $q = 0.9$.

### Python
```python
def coverage(actual, predicted):
    """Share of cases where the actual value came in at or under the prediction."""
    return sum(a <= p for a, p in zip(actual, predicted)) / len(actual)
```

The boosted trees were trained with squared error, so they aim at the average: only 49.9% of validation trips came in at or under their prediction. A rule that predicts the 90th percentile of each route, hour and day type, with `best_constant(loads, 0.9)` on each group's training loads, covers 92.5% of validation trips and 94.3% of test trips, at the price of planning for 8.2 more passengers per trip than the average rule does. Chapter 8, Promising a Delivery Time, shows another way: train for the average, then add a margin learned from validation errors.

For a yes-or-no answer, such as "will this trip carry more than 70?", the model outputs a probability $p$ and the usual loss is the *log loss*: $-\ln p$ if it happened, $-\ln(1 - p)$ if not. Saying 0.9 and being right costs 0.105; saying 0.9 and being wrong costs 2.303; saying 0.5 costs 0.693 either way. Confident mistakes are punished hard, which pushes the model towards honest probabilities. Chapter 5, Measuring What Matters, checks whether they are.

## One engine, many losses

`fit_boosted` minimises squared error because each tree is fitted to the residuals. Look at that from the point of view of Figure 3: the residual is the direction in which a prediction should move to lower its squared error, and each round takes a tenth of a step. For another loss, only the direction changes. That is Friedman's *gradient boosting*, published in 2001, and it turns one engine into many.

Two things have to be supplied. `pull` gives the direction for one row. `leaf` says how far to move all the rows that arrive in one leaf, since the average of the directions is seldom the right distance.

### Python
```python
def refit_leaves(tree, xs, items, best):
    """The same questions, with each leaf answering best(items that arrive there)."""
    if tree[0] == "leaf":
        return ("leaf", best(items))
    _, f, cut, left, right = tree
    go = [x[f] <= cut for x in xs]
    sides = [([x for x, g in zip(xs, go) if g == side], [i for i, g in zip(items, go) if g == side])
             for side in (True, False)]
    return ("split", f, cut, refit_leaves(left, *sides[0], best), refit_leaves(right, *sides[1], best))


def fit_boosted_for(xs, ys, start, pull, leaf, rounds=100, rate=0.1, depth=4, min_leaf=20):
    """Boosting for any loss. pull(y, value) says which way a prediction should move;
    leaf(pairs) gives the best single correction for some (y, value) pairs."""
    current, trees = [start] * len(ys), []
    for _ in range(rounds):
        tree = fit_tree(xs, [pull(y, c) for y, c in zip(ys, current)], depth, min_leaf)
        trees.append(refit_leaves(tree, xs, list(zip(ys, current)), leaf))
        current = [c + rate * tree_value(trees[-1], x) for c, x in zip(current, xs)]
    return start, rate, trees


def quantile_of(values, q):
    """The smallest value that at least a share q of the values do not exceed."""
    ordered = sorted(values)
    return ordered[max(0, math.ceil(q * len(ordered)) - 1)]


def quantile_parts(ys, q):
    return (quantile_of(ys, q),
            lambda y, c: q if y > c else q - 1,
            lambda pairs: quantile_of([y - c for y, c in pairs], q))


def chance(log_odds):
    return 1 / (1 + math.exp(-log_odds))


def yes_no_parts(ys):
    share = sum(ys) / len(ys)

    def leaf(pairs):
        ps = [chance(c) for _, c in pairs]
        return (sum(y - p for (y, _), p in zip(pairs, ps))
                / max(1e-6, sum(p * (1 - p) for p in ps)))
    return math.log(share / (1 - share)), lambda y, c: y - chance(c), leaf
```

For the quantile loss the direction is $q$ when the prediction is too low and $q - 1$ when it is too high, however large the miss. The best correction for a leaf is the $q$ quantile of its own misses.

Suppose ten trips arrive in one leaf and their loads stand at −4, −1, 0, 2, 3, 5, 9, 10, 12 and 20 from the current prediction. Squared error would move the leaf by their average, 5.6. With $q = 0.9$ the directions are 0.9 for the seven loads above the prediction and −0.1 for the other three, whatever the sizes. That tells the tree where to split and nothing about how far to go. The leaf answers that: nine of the ten loads lie at or below 12 above the prediction, so it moves by 12, times the rate.

Trained with $q = 0.9$ and 150 rounds of depth-4 trees:

| Planning level for each trip | Covered, validation | Average seats above the load | Quantile loss |
| --- | --- | --- | --- |
| 90th percentile of the group | 92.5% | 8.6 | 1.11 |
| Trees trained with the quantile loss | 90.6% | 7.7 | 1.03 |
| The true 90% level | 90.9% | 7.2 | 0.93 |

The trees keep the promise with a seat less per trip, because they know about rain and pupils and the group does not.

### The question or the number?

For yes or no, `yes_no_parts` works with the logarithm of the odds, where adding trees makes sense, and `chance` turns the sum into a probability. So the depot could train a model on the exact question it asks: will this trip carry more than 70?

Or it could keep the model of the load, work out how far loads stray from its predictions, and compute the chance from there.

### Python
```python
from statistics import NormalDist


def spread_line(rule, rows):
    """(base, growth): the typical size of a miss as a straight line in the prediction,
    scaled so that it is a standard deviation when misses are bell-shaped."""
    guesses = [rule(row) for row in rows]
    sizes = [abs(row["load"] - g) * math.sqrt(math.pi / 2) for row, g in zip(rows, guesses)]
    return fit_linear([[1, g] for g in guesses], sizes, 0.0)


def chance_over(limit, value, line):
    """Chance that a load passes the limit, given its prediction and a spread line."""
    return 1 - NormalDist(value, line[0] + line[1] * value).cdf(limit + 0.5)
```

For the boosted trees the line comes out as $2.96 + 0.082 \times \text{prediction}$. The hidden truth is $3 + 0.08 \times \text{mean}$, so the misses alone revealed it. A trip predicted at 60 has a 9% chance of passing 70, and one predicted at 65 has 25%.

| Model | Log loss, validation | Log loss, test |
| --- | --- | --- |
| Always the base rate, 6.5% | 0.230 | 0.226 |
| Trees trained on "more than 70?" | 0.051 | 0.051 |
| Trees trained on the load, with the spread line | 0.051 | 0.043 |
| The truth | 0.048 | 0.041 |

The two are level on validation, and the second is better on the test weeks. The reason is in what each was told. Only 6.5% of training trips pass 70. To the first model, a trip with 69 passengers and a trip with 3 are the same "no". The second sees that 69 was nearly a "yes" and learns from every trip. It also answers questions nobody has asked yet: when the company buys a bus with 85 places, nothing has to be trained again. The first approach has its place, when the outcome has no number behind it, or when the misses have a shape you cannot describe. When there is a number behind the yes or no, predict the number.

## Seventeen bad readings

The door counter on route 2 develops a fault. One reading in fifty arrives as 255, the largest number that fits in a byte. Over eight weeks that is 17 readings among 5,376.

### Python
```python
def stick_counter(rows, route=2, share=0.02, seed=1):
    """The same rows, in which a faulty counter on one route sometimes reports 255."""
    rng = random.Random(seed)
    return [{**row, "load": 255} if row["route"] == route and rng.random() < share else row
            for row in rows]


def huber_parts(ys, limit=12):
    """Squared error for misses up to the limit; beyond it, a miss pulls no harder."""
    def cut(miss):
        return max(-limit, min(limit, miss))
    return quantile_of(ys, 0.5), lambda y, c: cut(y - c), lambda pairs: mean(cut(y - c) for y, c in pairs)
```

| Trained on | Loss | MAE, all routes | MAE, route 2 |
| --- | --- | --- | --- |
| Clean readings | Squared | 4.68 | 4.13 |
| 17 bad readings | Squared | 5.19 | 6.58 |
| 17 bad readings | Absolute | 4.80 | 4.15 |
| 17 bad readings | Huber, limit 12 | 4.70 | 4.18 |

(Boosted trees, 100 rounds at a rate of 0.2, scored on clean validation trips.) A third of one per cent of the rows raises the error on the route by more than half. Squared error lets each reading pull in proportion to its distance, so one 255 pulls harder than twenty honest misses of ten.

The absolute loss lets every reading pull equally hard, and shrugs. It pays for that when the data is clean, 4.82 against 4.68 for squared error, because it ignores how far away the honest readings are. Peter Huber's compromise from 1964 is squared for small misses and linear for large ones: the pull grows with the distance up to a limit, here 12 passengers, and no further. On clean data it scores 4.71, and with the faulty counter 4.70.

Choose the limit from the noise. Two or three times the typical honest miss leaves nearly all honest readings untouched. And do not let a robust loss replace the repair. It hides the fault from the model and also from you, so count the clipped readings every night. If route 2 clips fifty times as often as its neighbours, somebody should look at a door.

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

### The luck of the best

Every look at validation leaks a little of it into your choices. If you try many equally good candidates, the best will look better than it is, by luck alone. How much better can be simulated.

### Python
```python
def luck_of_the_best(tries, trials=4000, seed=5):
    """How far the best of some equally good candidates stands above their true level,
    on average, in units of the noise of one comparison."""
    rng = random.Random(seed)
    return mean(max(rng.gauss(0, 1) for _ in range(tries)) for _ in range(trials))
```

| Candidates tried | 5 | 20 | 40 | 100 | 400 |
| --- | --- | --- | --- | --- | --- |
| The winner's luck, in spreads | 1.2 | 1.9 | 2.2 | 2.5 | 3.0 |

To turn spreads into passengers you need the right spread, and it is easy to pick the wrong one. The MAE of a single model on these two weeks has a spread of about 0.14, counting whole days as the unit as Chapter 5 recommends, since one rainy day moves many trips together. But most of that luck is shared. A wet fortnight is hard for every candidate, and a comparison on the same trips cancels it. What matters is the spread of the *difference* between two models, and that depends on how alike they are.

| Compared on the validation days | Difference in MAE | Middle 95% | Spread |
| --- | --- | --- | --- |
| Average rule and boosted trees | 0.32 | 0.18 to 0.46 | 0.07 |
| Boosted trees and two numbers a route | 0.12 | 0.05 to 0.19 | 0.04 |

So picking the best of 20 equally good settings would flatter the winner by about $1.9 \times 0.07 = 0.13$, if the settings differed from each other as much as trees differ from the average rule. Settings of one model differ less, and flatter less. The boosted trees' lead of 0.32 over the rule is well outside that. A lead of 0.05 after 40 tries is not.

I could check this, because in a made-up world the luck can be taken out: `expected_load` gives the error each model would average if the same fortnight were run many times. For the best of 40 random settings, described below, the validation score was 4.64 and the luck-free score 4.65. For the best of the ten networks, which differ among themselves by nothing *but* luck, it was 4.55 and 4.61. More than half of that network's lead over the average seed was luck.

### Which settings matter

A grid spends its trials badly. Four values each for four settings make 256 runs, and if only two of the settings matter, those runs contain 16 different experiments, each repeated 16 times. Drawing every setting at random costs the same per run and never repeats itself. Bergstra and Bengio made this argument in 2012, with experiments showing that only a few settings matter on most data sets and that they are different ones each time.

I drew 40 random settings for the bus trees: depth 3 to 8, leaves of 3 to 80, rates from 0.03 to 0.4, and 25 to 150 rounds.

![Validation error of 40 random settings against rate times rounds, both on logarithmic scales. Trees of depth 5 to 8 fall from about 7 to 4.7 as the product grows from 1 to 5, then stay flat. Trees of depth 3 or 4 fall more slowly and reach the same level near 25.](04-search.svg)
<p align="center">Figure 11: Forty random settings. The rate and the number of rounds collapse into one quantity, their product.</p>

Plotted against the rate or the rounds separately, the points are a cloud. Plotted against their *product*, as in Figure 11, they form two bands. Fifty rounds at 0.2 and a hundred at 0.1 are nearly the same model, because both walk the same distance towards the training data. So these are not two settings to be searched. They are one setting, how far to walk, and one price, how small the steps are.

The best of the 40 scored 4.64. It did not beat the grid's 4.62, whose 300 rounds were outside my random range. A search explores only what you let it, and the winning point at the edge of a range means that the range was wrong.

An order that wastes little time:

1. Fix the rate at 0.1 and let early stopping on the validation period choose the rounds.
2. Try three or four tree sizes. This is usually the setting that matters most.
3. Try two or three sizes of leaf, or a penalty, more if training and validation are far apart.
4. Lower the rate to 0.05 or 0.03 with correspondingly more rounds, and stop. The gain is small and is paid for in time.

Among settings that score within noise of each other, take the simplest: shallower, larger leaves, fewer rounds. Prefer settings that win across several periods, using walk-forward evaluation from Chapter 2. Record every try, failures included, so you know how many draws the winner was the best of. Then retrain on training and validation weeks together and score the test once.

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

Sorting by *total* error shows where the error mass is. Here are the test weeks, split by whether a trip is a school-time trip (routes 1, 3 and 4 at 08:00 and 15:00 on weekdays) and by the kind of day. The last column is the noise floor of those same trips. (In a real project this table is made on validation. I use the test weeks because the second holiday falls there, and no choice below depends on them.)

| Trips | Kind of day | Count | Average rule | Boosted trees | Two numbers | Floor |
| --- | --- | --- | --- | --- | --- | --- |
| School-time | Holiday | 30 | 16.78 | 7.09 | 4.65 | 5.6 |
| School-time | Term | 30 | 8.02 | 8.29 | 7.89 | 6.7 |
| Other | Holiday | 450 | 5.02 | 4.88 | 4.75 | 4.7 |
| Other | Term | 450 | 4.98 | 4.62 | 4.46 | 4.6 |
| Other | Weekend | 384 | 3.59 | 3.58 | 3.49 | 3.6 |

Thirty trips stand out. In the holiday, the rule still expects the pupils, because its weekday average includes 35 term days and 5 holiday days. The boosted trees know the `school` flag. Adding the school day to the rule's key brings those trips from 16.78 to 7.19 and the test MAE from 4.93 to 4.83. Other holiday trips got slightly worse, 5.02 to 5.34, because holiday groups now rest on only five training days: bias and variance again, in one row.

The second row looks like the next problem and is not. All three models miss by about 8 there, and the floor is 6.7, since full buses are noisier. Without the last column somebody would have spent a week on those trips. (Thirty trips wobble, which is how the two-number model can sit below the floor in the first row.) You can estimate such a floor for any slice with the pairs of `twin_floor`.

Rain is the other obvious split: 4.74 on dry days, 5.62 on wet ones for the average rule.

### Read the worst ones

Then read single trips, the worst first. Here are five from the validation weeks for the two-number model. The last column divides each miss by the spread that is normal at that prediction, from the spread line.

```text
route 5  Tue 07:00  dry   predicted  81.6   carried  53   miss -28.6   3.0 spreads
route 5  Tue 19:00  dry   predicted  40.5   carried  16   miss -24.5   3.9 spreads
route 5  Wed 08:00  dry   predicted  93.3   carried 117   miss +23.7   2.2 spreads
route 3  Wed 17:00  dry   predicted  56.6   carried  78   miss +21.4   2.8 spreads
route 3  Sat 18:00  dry   predicted  21.3   carried   1   miss -20.3   4.3 spreads
```

Sorted by the size of the miss, the list is mostly route 5, because the busiest route has the largest misses. That is no discovery. Sorted by spreads, the Saturday evening on route 3 comes first: one passenger where 21 were expected. In real data that is the row to telephone about. Was the trip cancelled after two stops? Did the sensor fail? Was there a football final on television?

Know how many surprises to expect before you explain them. With 1,344 trips and bell-shaped luck, about 61 should lie more than 2 spreads out and 3 or 4 more than 3. Here there are 57 and 4. So this list is what luck looks like, and every story told about it would be invented. (I know that it is luck, because I made it.) If there had been 150 and 40, the model would be missing something.

Then look for company. Bad trips that share a day usually mean an unrecorded event, such as a match, and a feature for it is worth more than any setting. Bad trips that share a vehicle mean a sensor. Bad trips that share an hour across all routes may mean a timetable that changed. A bad trip on its own usually means nothing, and the discipline is to leave it alone.

## Ask the model what it believes

A validation score says how often a model is right. It does not say whether it is right for reasons you would accept. You can ask, by putting made-up rows to it. Hold everything still, change one fact, and watch the answer.

Some of the answers are known in advance. On these buses rain should never *lower* the load. So ask about every route, hour, weekday and kind of day, dry and wet.

### Python
```python
def beliefs(rule, feature, low, high, slack=0.5):
    """How many situations have a prediction that falls when a feature goes from low to
    high, although it should never fall: (count, situations asked about)."""
    asked = [{"route": route, "hour": hour, "weekday": weekday, "school": school, "rain": False}
             for route in range(6) for hour in range(6, 22) for weekday in range(7)
             for school in ((False, True) if weekday < 5 else (False,))]
    falls = sum(rule({**q, feature: high}) < rule({**q, feature: low}) - slack for q in asked)
    return falls, len(asked)
```

| Model | Situations in which rain lowers the load by more than 0.5 |
| --- | --- |
| Average with school day and rain in the key | 134 of 1,152 |
| The finest average, with the weekday too | 309 of 1,152 |
| The finest average, borrowing from its parents | 108 of 1,152 |
| Boosted trees | 6 of 1,152 |
| Network | 1 of 1,152 |
| Two numbers a route, one rain factor | 0 of 1,152 |

The average rule with rain in its key had the better validation score, 4.71, and it believes, in one situation out of nine, that rain empties the buses. Those are the cells with a handful of wet trips. No average score would have told you, and the first dispatcher to compare two evenings will find it.

A check like this belongs in the release tests, next to the score. Write down five to ten beliefs that nobody in the company would dispute, such as *more pupils never means fewer passengers*, and count how often each model breaks them. A handful of small violations is noise. A broken belief that is large or systematic is a bug or a leak, and now and then it is a discovery.

When a belief is certain, it can be built in. The two-number model has it by construction, since one factor covers all the rain. Boosting libraries let you declare that a prediction may only rise with a given feature, and then refuse splits that break the rule. That removes a little variance as well, because it forbids one kind of nonsense.

Be careful with questions the data cannot answer. Asking about a school day on a Sunday gives a number, and it means nothing: no training row was ever near it. The same goes for shuffling one feature and measuring how much worse the model gets, a popular way of ranking features. If two columns carry the same information, shuffling either one does little, and the report will say that neither matters. Remove a fact and retrain if you want to know what it is worth.

## Is the gain worth it?

With the choices made, open the test weeks once.

| Model | Test MAE | Share of the gap closed, from the rule to the floor |
| --- | --- | --- |
| Average rule | 4.93 | 0 |
| Average rule with the school day | 4.83 | 15% |
| Boosted trees | 4.55 | 56% |
| Ten networks, averaged | 4.43 | 74% |
| Two numbers a route | 4.36 | 83% |
| Noise floor | 4.25 | 100% |

The order is the same as on validation, which is what an honest selection looks like. Compared in pairs by day, the two-number model beats the boosted trees by 0.19, with a range from 0.11 to 0.27.

Nobody at the depot buys passengers of mean absolute error. Suppose first that they send a double-decker whenever the prediction is 65 or more. On the two validation weeks, 82 trips carried more than 70. The average rule left 13 of them with a single-decker and sent 31 double-deckers that were not needed; the boosted trees left 7 and sent 26 for nothing. That looks like 6 crowded trips saved in a fortnight. It is one fortnight, and counts this small jump about. In a made-up world the same fortnight can be run again, with the same weather and new luck.

### Python
```python
def replay(rows, sends, rounds=200, seed=0):
    """Average (crowded single-deckers, unneeded double-deckers) and the spread of each,
    when the same rows are run again and again with new luck. sends[i] is a decision."""
    rng = random.Random(seed)
    crowded, unneeded = [], []
    plans = []
    for row, send in zip(rows, sends):
        mu = expected_load(row["route"], row["weekday"], row["hour"], row["school"], row["rain"])
        plans.append((mu, 3 + 0.08 * mu, send))
    for _ in range(rounds):
        full = [rng.gauss(mu, sd) > 70.5 for mu, sd, _ in plans]
        crowded.append(sum(f and not send for f, (_, _, send) in zip(full, plans)))
        unneeded.append(sum(send and not f for f, (_, _, send) in zip(full, plans)))
    return (mean(crowded), stdev(crowded)), (mean(unneeded), stdev(unneeded))
```

Averaged over 200 repeats, the rule leaves 11.8 crowded trips, give or take 2.9 from one fortnight to the next, and the trees 8.2. So the saving is about 3.6 trips, not 6. If you had only the one fortnight, you should have been told that range.

### The line was wrong

Where did 65 come from? Somebody at the depot thought that 70 less a small margin sounded safe. The costs say something else. If a crowded trip is nine times as bad as an unneeded double-decker, the depot should send one whenever the chance of passing 70 is above one in ten. With a prediction and a spread line, `chance_over(70, value, line) > 0.1` is that rule, and it starts at a prediction of about 60.

![Stacked bars of the cost of a fortnight, counting a crowded trip as 9 and an unneeded double-decker as 1. Sending at 65: average rule 136, boosted trees 101, two numbers 104. Sending at one chance in ten: average rule 90, boosted trees 84, two numbers 80, the truth 79.](04-policy.svg)
<p align="center">Figure 12: What the depot pays, averaged over 200 repeats of the validation fortnight. Sending no double-deckers at all would cost 739.</p>

Figure 12 is the most useful picture in this chapter for anyone who pays for models. Moving from the rule of thumb to the priced line, *with the model unchanged*, takes the cost from 136 to 90. Replacing the average by the best model afterwards takes it from 90 to 80. The first step took an afternoon and a conversation about costs. The second took most of the work described so far.

It also reverses a result. At a line of 65 the boosted trees look better than the two-number model, 101 against 104. With the line in the right place the order changes. A model compared under a bad policy is being asked the wrong question.

Put money on it, with invented prices: an unneeded double-decker costs £30 more than a single one. The new line saves 46 units a fortnight, about £36,000 a year. The two-number model saves a further 9, about £7,000 a year. The boosted trees would have saved £4,000. Against that stands the upkeep. The boosted trees need a training job, a model file, a service and somebody who understands them. The two-number model is a table with 141 entries, refitted every Sunday in under a second, and the planner can look at it. On six routes, that is what settles it. A company with 60 routes would see about ten times the benefit for a similar cost, and could afford to be curious about the rest of the gap.

So the depot launched two numbers a route, a spread line, and a rule about one chance in ten. The average rule stayed as the fallback for a night when the job fails.

## What it costs to train and to keep

The arithmetic of training is worth doing once, because it tells you which costs to worry about. Count the elementary steps, a multiplication or a comparison, for each model on the 5,376 training rows.

*Linear, one-hot.* Each row touches at most 6 of the 32 columns, so building the equations takes about $5{,}376 \times 6 \times 6 \approx 190{,}000$ steps, and solving them about $32^3/3 \approx 11{,}000$.

*Boosted trees.* In each round every row is looked at once per feature and level: $5{,}376 \times 5 \times 4 \approx 108{,}000$. Over 300 rounds that is 32 million.

*Network.* One row takes 528 multiplications to go forwards and about as many to come back. Over 30 epochs that makes $5{,}376 \times 30 \times 1{,}056 \approx 170$ million.

| Model | Steps, 5,376 rows | Steps, a million rows | One prediction | What must be stored |
| --- | --- | --- | --- | --- |
| Average rule | 5 thousand | 1 million | 1 look-up | 288 numbers |
| Linear, one-hot | 0.2 million | 38 million | 6 | 32 |
| Two numbers a route | About 0.1 million | 2 million | 3 | 141 |
| Boosted trees | 32 million | 6.3 billion | 1,200 | 4,671 leaves and their questions |
| Network | 170 million | 33 billion | 528 | 529 |

(The million rows are 60 routes for three years, 1,051,200 trips, with the same settings. The two-number model has to read every row once, and after that works on averages.)

Python managed between two and thirty million of these steps a second on my laptop, and compiled code can be a hundred times as fast. So with a library even the third column is a matter of minutes at most, and the first is over before you have let go of the key. On tables of this size, training time is not a reason to choose one model over another.

Multiplication changes that. A search over 40 settings, scored on four periods by walk-forward evaluation, is 160 fits. Averaging ten seeds makes it 1,600. A wait of ten seconds has become four and a half hours, and a habit of trying one more thing has become a habit of coming back tomorrow. Search on a quarter of the rows, keep the best three settings, and fit only those on everything.

Predictions matter even less here. Six routes make 96 predictions an evening. The same trees behind a page that ranks 500 items for each of 200 visitors a second would answer $500 \times 200 \times 1{,}200 = 120$ million comparisons every second, and then the size of the model is a line in the budget. Chapter 6 takes that up.

The cost that decides most projects is counted in days. Suppose keeping the boosted trees alive takes a day and a half a month: a library upgrade, a failed night, a question from the depot, the quarterly review. At an invented £350 a day that is £6,300 a year, for a model worth £4,000. The two-number model, at a quarter of a day a month, costs about £1,000 and brings in £7,000. Write this sum down before the launch, with the owner's name beside the days. An estimate nobody has agreed to is how a model ends up running for years with nobody to look after it.

## What the libraries do differently

The code in this chapter is for understanding. For work, use a library that thousands of people have tested. The ideas are the same, and a few differences will surprise you if you do not know them. The settings below are from the official documentation of the three common libraries, read in December 2026; look at the version you use.

| | scikit-learn (histogram boosting) | LightGBM | XGBoost |
| --- | --- | --- | --- |
| Rounds, unless told otherwise | 100 | 100 | 10 in `xgboost.train` |
| Rate | 0.1 | 0.1 | 0.3 |
| Size of a tree | 31 leaves | 31 leaves, no limit on depth | Depth 6 |
| Smallest leaf | 20 rows | 20 rows | A minimum weight of 1 |

*Leaves instead of depth.* `fit_tree` splits every node of a level. LightGBM always splits the leaf that promises the largest gain, wherever it is, so a tree with 31 leaves can be deep and lopsided. Its documentation warns that this can overfit on small data. If you carry over settings from one library to another, translate the size of the trees, not just the name of the setting.

*Bins.* They first sort numeric values into a few hundred bins and look for splits between bins. That is what makes them fast, and it is the same trick as summing the targets per value in `fit_tree`.

*Early stopping by a random tenth.* In scikit-learn's version, early stopping switches itself on above 10,000 rows, and by default holds back a random tenth of the *training rows*. On data ordered in time, those rows sit between training rows of the same days, which is the leak of Chapter 2, and the stopping round comes out too late. Recent versions accept a validation set of your own. Pass the later period.

*Losses and beliefs.* All three offer a quantile loss and constraints that make a prediction rise or fall with a feature. *Categories.* LightGBM can split a category into two groups of values directly, which saves the one-hot columns.

Defaults are somebody's guess about somebody else's data, and they change between versions. Write into your record every setting that matters, including the ones you left alone.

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

Here is one entry, laid out for reading. The time and the code version are invented; the rest is from this chapter.

```text
{"at": "2026-11-12 10:42:07", "why": "depth 6 looked as good at 100 rounds; does it hold at 300?",
 "data": "e398e1d9c809", "train_days": [0, 55], "valid_days": [56, 69], "code": "3f9a1c2",
 "model": "fit_boosted", "features": ["route", "hour", "weekday", "school", "rain"],
 "settings": {"rounds": 300, "rate": 0.1, "depth": 6, "min_leaf": 20},
 "valid_mae": 4.67, "valid_school_time": null, "verdict": "no: worse than 200 rounds, keep depth 4"}
```

Two fields earn their place more than the others. *Why* turns a list of runs into an argument that somebody can follow in March. And the `null` is honest: the slice was not computed, and the reader can see that it was not.

A record is only as good as the model you can rebuild from it, and that can be tested. Once a month, take the entry of the model in service, check out its code version, fetch the data with its fingerprint, train, and compare the predictions on a fixed list of a hundred rows. If they are identical, or agree to the last decimal you care about, you own the model. If nobody can do it, what is running is a file whose origin is unknown. The first attempt usually fails, on an unrecorded seed or a library that was upgraded, and it is far better to learn that on a quiet Tuesday.

## When training goes wrong

Ordinary software with a bug crashes or gives a wrong answer. Training code with a bug usually gives a slightly worse model, and somebody concludes that the problem is hard. So the tests have to ask questions whose answers are known beforehand.

### Python
```python
def health_check(fit, train, valid, seed=0):
    """Three questions for any function that turns training rows into a rule."""
    rng = random.Random(seed)
    few = rng.sample(train, 12)
    loads = [row["load"] for row in train]
    rng.shuffle(loads)
    mixed = [dict(row, load=load) for row, load in zip(train, loads)]
    again = [fit(train), fit(train)]
    return {
        "error on 12 rows it has seen": score(fit(few), few),
        "after shuffling the answers": score(fit(mixed), valid) / score(constant_rule(train), valid),
        "same rows, same model": all(again[0](r) == again[1](r) for r in valid),
    }
```

*Can it memorise twelve rows?* Any flexible model should drive the error on a dozen rows nearly to zero. If it cannot, information is being lost on the way in: a column that is always 0, labels that do not line up with their rows, a rate far too low. *Can it learn from shuffled answers?* With the loads dealt out at random there is nothing to learn, so its error should be about that of a constant, a ratio near 1. If it does much better, a feature contains the answer. *Is it the same twice?* If not, there is a source of chance you have not recorded.

| Training function | Twelve rows | Shuffled answers |
| --- | --- | --- |
| Average rule | 0.0 | 1.01 |
| Boosted trees, leaves of at least 1 | 0.0007 | 1.00 |
| Boosted trees, leaves of at least 20 | 15.3 | 1.00 |
| Two numbers a route | 0.013 | 1.01 |

The third row fails the first test, and for a good reason: twelve rows cannot be split into leaves of twenty. That is what these tests are for. A failure must be explained, and here the explanation takes one line.

### What the curves say

Print the training and validation error after every epoch or every twenty rounds, for every run, and look at the pair before you look at the final number. A few shapes come back again and again.

| What you see | Likely cause | First thing to try |
| --- | --- | --- |
| Both flat from the start, at the constant's score | Rate far too high or far too low; units all silent | Rates a factor of ten apart, on twelve rows |
| Training falls, validation follows, both still falling at the end | Stopped too soon | More rounds or epochs |
| Training keeps falling, validation turns up | Memorising | Keep the best round; larger leaves or a penalty |
| Validation better than training from the first round | Validation is easier, or it leaks | Compare the noise floors of the two periods |
| Validation jumps up and down between epochs | Rate too high at the end, or a small validation set | Shrink the rate; score on more rows |
| A sudden step in both | The data changed order, or one enormous value | Print the largest input and target of each epoch |

The fourth row is not always bad news. On the buses the floor is 4.58 on the training weeks and 4.46 on validation, so a model with nothing wrong scores slightly better on validation. Knowing the two floors saves an afternoon of looking for a leak that is not there.

### Five quiet faults

The five faults below all passed code review in the invented teams that made them. The numbers are real runs on the bus data, against 4.75 for the healthy network and 4.62 for the healthy trees.

### The rows arrived in order

```text
rows = sorted(rows, key=lambda r: r["route"])      # tidier in the log
for epoch in range(30):
    for x, y in rows: network_step(net, x, y, rate)
validation MAE 5.85
```

Nothing is missing except the shuffle. In each epoch the network sees all of route 0, then all of route 1, and by the time it reaches route 5 it has bent itself towards busy routes and partly forgotten the quiet ones. Descent on single examples assumes that each one is a fair draw from the whole. Rows in order of *day* did no harm here, 4.62, because each day contains every route. So the bug may sleep until somebody changes the export.

### Sixteen units doing the work of one

```text
hidden = [[0.1] * inputs for _ in range(16)]
validation MAE 6.80
```

(The run used one random row of weights copied sixteen times, which has the same effect.) Units that start equal compute the same value, receive the same blame and make the same correction, so they stay equal for ever. After 30 epochs the sixteen rows of weights were identical. Random starts are there to make the units differ, and one line shows whether they do: count the distinct rows after training.

### Two services count Monday differently

```text
training:  weekday = 0 on Monday
serving:   weekday = 1 on Monday
validation MAE 4.62 in training, 6.32 as served
```

Every Friday looks like a Saturday to the model, and every Sunday like a day of the week it has never seen. The predictions are plausible numbers of passengers, so nobody notices for weeks. The same mistake with the hours, 0 to 15 instead of 6 to 21, gives 15.7, which somebody does notice. Quiet errors are the ones that shift a little. Chapter 3 builds features in one place for this reason, and a cheap guard is to ship ten rows with their expected predictions inside the model package, and refuse to start if they differ.

### The average that shrank

```text
fit on log(1 + load), predict exp(value) - 1
validation MAE 4.66, average prediction minus average load: -0.51
```

The MAE is almost as good as before and every score on the dashboard is green. But the average of the logarithms belongs to a typical trip, not to the average trip, and it is lower. Half a passenger a trip is invisible on one bus and 685 missing passengers over a fortnight of planning. Compare the *sum* of the predictions with the sum of the loads whenever the target was transformed, and multiply by the ratio of the two on training rows, 1.018 here, which brings the lean down to +0.07.

### The better fortnight

```text
train = days(rows, 0, 69)       # "use all the data now"
validation MAE 4.40
```

A new record, on weeks the model was trained on. Here the noise floor pays for itself: 4.40 is below 4.46, and no honest model can be there. On the test weeks the same model scores 4.54, no better than before in any way that matters. Without a floor, this result would have been announced.

## Case: ninety wheels of cheese

A dairy in the hills makes a hard cheese in batches. Some batches are ready after 55 days and some after 125. Shops order three months ahead and want a delivery date they can trust to within a week, and the dairy promises 84 days for everything, because that is the average. Its affineur, Mirela, opens a test wheel from each batch and records the day on which she judges it ready. She has 90 of these records, and for each batch 24 measurements from the first week: the milk, the press, the brine, the cellar. The dairy, its people and its data are invented.

### Python
```python
def make_wheels(count=90, seed=3):
    """Made-up batches of cheese: ([1, 24 measurements], days until ready). Only four
    measurements matter; the others follow the same six hidden causes, or nothing."""
    rng = random.Random(seed)
    xs, ys = [], []
    for _ in range(count):
        causes = [rng.gauss(0, 1) for _ in range(6)]
        x = [0.8 * causes[j % 6] + rng.gauss(0, 0.6) for j in range(24)]
        ys.append(84 + 7 * x[0] - 6 * x[4] + 5 * x[8] - 3 * x[15] + rng.gauss(0, 6))
        xs.append([1.0] + x)
    return xs, ys


def cross_validated(xs, ys, fit, folds=10):
    """MAE when each fold is predicted by a model fitted on the others. Row i is in fold
    i % folds, so the rows must be in no meaningful order."""
    guesses = [0.0] * len(ys)
    for fold in range(folds):
        rest = [i for i in range(len(ys)) if i % folds != fold]
        rule = fit([xs[i] for i in rest], [ys[i] for i in rest])
        for i in range(fold, len(ys), folds):
            guesses[i] = rule(xs[i])
    return mae(ys, guesses)


def linear_fitter(fit, penalty):
    """Turn fit_linear or fit_lasso with a penalty into a function (xs, ys) -> rule."""
    def fitted(xs, ys):
        weights = fit(xs, ys, penalty)
        return lambda x: linear_value(weights, x)
    return fitted
```

Ninety rows are too few to put twenty aside. *Cross-validation* uses every row for both jobs: split the rows into ten parts, predict each part with a model trained on the other nine, and score all 90 predictions together. The batches here are independent and in no particular order. With batches from a whole year, the folds would have to be blocks of time, as in Chapter 2.

| Model | Error on its own 90 rows | Cross-validated |
| --- | --- | --- |
| Always the average | 10.9 | 11.0 |
| Linear, no penalty | 4.6 | 6.6 |
| Linear, penalty 30 | 5.1 | 6.0 |
| Boosted trees of depth 3, leaves of 5 | 0.6 | 7.1 |
| Boosted stumps, leaves of 5 | 3.6 | 6.2 |

The deeper trees learn their 90 rows by heart and predict worse than a plain linear model. This is the other end of Figure 7. Longer pressing makes the cheese later by about as much for a salty batch as for a mild one, so the effects add up, adding is all a linear model can do, and each tree has to approximate a slope with a flight of steps built from a handful of rows.

### A penalty that says no

A linear model with 24 weights for 90 rows is still too free. The ridge penalty shrinks all of them. Mirela asked a better question: "Which of these do I have to go on measuring?" The *lasso*, described by Robert Tibshirani in 1996, charges each weight for its absolute size instead of its square.

### Python
```python
def fit_lasso(xs, ys, penalty, sweeps=200):
    """Linear weights with a charge on their absolute size, which sets many to exactly 0.

    Column 0 must be all ones; it is not charged. Weights are improved one at a time.
    """
    n, columns = len(xs), [list(c) for c in zip(*xs)]
    size = [sum(v * v for v in c) / n for c in columns]
    weights, left = [0.0] * len(columns), list(ys)
    for _ in range(sweeps):
        moved = 0.0
        for j, column in enumerate(columns):
            if not size[j]:
                continue
            pull = sum(map(mul, column, left)) / n + size[j] * weights[j]
            allowed = max(0.0, abs(pull) - (penalty if j else 0.0))
            step = math.copysign(allowed, pull) / size[j] - weights[j]
            if step:
                left = [r - step * v for r, v in zip(left, column)]
                weights[j] += step
                moved = max(moved, abs(step))
        if moved < 1e-6:
            break
    return weights
```

It improves one weight at a time. `pull` is how much the column could still explain; if that is less than the penalty, the weight becomes exactly 0, and otherwise the penalty is subtracted from it. A squared charge falls away as a weight gets small, so ridge never quite closes the door. A charge on size stays the same all the way down.

![Weights of 24 measurements against the penalty, for ridge and lasso. Under ridge all lines sink gradually towards zero together. Under lasso the pale lines of the twenty irrelevant measurements reach exactly zero early, while press, salt, cellar and moisture remain; moisture goes last of the small ones, near a penalty of 2.](04-lasso.svg)
<p align="center">Figure 13: The same 24 weights under two penalties. The four measurements that matter in the made-up world are drawn dark.</p>

At a penalty of 0.5 the cross-validated error is 5.6, the best of all, with ten measurements in use. At 1.5 it is 6.0 with four: hours in the press, warmth of the cellar, salt, and moisture after pressing. Refitting a plain linear model on those four gives 5.5. In real life you would not know that these are the true four, and with a different 90 batches the list would differ at its edges: two measurements that rise and fall together can swap places. Treat such a list as a proposal to an expert. Mirela read it and said that she would have named the first three herself, and that moisture explained two batches she had argued about.

### The shortcut that finds gold in noise

One step deserves a warning, because it is easy to do wrong and flatters you every time. Somebody first ranks all the measurements by how well they follow the outcome, keeps the best six, and then cross-validates a model on those six.

### Python
```python
def strongest_columns(xs, ys, keep):
    """The columns, besides column 0, that follow ys most closely."""
    centre = mean(ys)

    def strength(j):
        column = [x[j] for x in xs]
        middle = mean(column)
        together = sum((v - middle) * (y - centre) for v, y in zip(column, ys))
        spread = math.sqrt(sum((v - middle) ** 2 for v in column))
        return abs(together) / spread if spread else 0.0
    return sorted(range(1, len(xs[0])), key=strength, reverse=True)[:keep]
```

I tried it on data with nothing in it: 90 rows, 300 columns of random numbers, and an outcome unrelated to any of them. The average over 30 such data sets:

| Procedure | Cross-validated error |
| --- | --- |
| Always the average | 10.5 |
| Six best columns chosen on all rows, then cross-validated | 9.2 |
| The columns chosen again inside each fold | 12.2 |

The shortcut reports an improvement of 13% on pure noise. The rows of each fold helped to choose the columns, so they were never unseen. Done properly the procedure is worse than the average, which is the truth. Ambroise and McLachlan showed in 2002, on two published sets of gene measurements, how large this error can be. Whatever is chosen by looking at outcomes, whether columns, penalties, outliers to drop or a transformation, belongs *inside* the loop.

By the same standard, the 5.5 above is slightly flattering, since the four were chosen with all 90 rows. The test was the next season.

### A card on the cellar wall

```text
Days until ready = 84
   + 7 for each step longer in the press         (one step: 40 minutes)
   - 6 for each step warmer in the cellar        (one step: 0.6 degrees)
   + 6 for each step saltier                     (one step: 0.2 per cent)
   - 3 for each step moister after pressing      (one step: 1.1 per cent)
```

The weights are the refitted ones, rounded; the steps are one standard deviation of each measurement, written in units a person can read off an instrument. On the next 40 batches the card missed by 5.2 days on average, against 10.4 for the old promise and 5.0 for the hidden truth. Two thirds of the batches were ready within a week of their date, where it had been three in eight.

No service, no library, no retraining job. The dairy stopped taking 20 of its 24 measurements, which freed a morning a week. The promise to the shops became the card's date plus five days, for the reasons in *Choose the loss to match the cost*: a cheese that waits a few days in the cellar costs little, and an empty shelf costs a customer. What stays open is written on the back of the card: *made from 90 batches between 55 and 125 days; nothing here has been tried with sheep's milk; look again after 100 more.*

## Case: a food bank that keeps growing

A food bank packs parcels of fresh and dry food for 14 collection points across a city. On Friday evening the coordinators decide how many parcels go to each point in the coming week. Too few, and somebody who came by bus with two children is asked to come back. Too many, and the fresh part spoils. When pressed, the coordinators put it at five to one: one person sent away is as bad as five surplus parcels. Their present rule is the average of the last four weeks plus a fifth.

Two years of records are available: the week, the point, and how many parcels were *asked for*, including the requests that could not be met. That last clause is luck, and it matters. Most organisations record only what they handed out, and a model trained on that learns the shortage. The organisation and its figures are invented, and made by this listing.

### Python
```python
def make_parcels(weeks=104, points=14, growth=0.007, seed=8):
    """Made-up food bank: one row per week and collection point, with parcels asked for."""
    rng = random.Random(seed)
    size = [rng.uniform(18, 75) for _ in range(points)]
    rows = []
    for week in range(weeks):
        holiday = week % 52 in (7, 14, 15, 22, 30, 31, 32, 33, 34, 35, 43, 51)
        night = round(8 - 7 * math.cos(2 * math.pi * (week - 2) / 52) + rng.gauss(0, 2), 1)
        for point in range(points):
            mu = size[point] * math.exp(growth * week) * (1, 1.03, 1.1, 1.25)[week % 4]
            mu *= 1.55 if holiday and point % 2 == 0 else 1.0       # near a school
            mu *= 1.4 if night < 3 and point % 3 == 0 else 1.0      # homes that are dear to heat
            asked = max(0, round(rng.gauss(mu, 1.2 * math.sqrt(mu))))
            rows.append({"week": week, "point": point, "part": week % 4, "holiday": holiday,
                         "night": night, "asked": asked})
    return rows


def with_recent(rows, weeks=4):
    """Rows from the fifth week on, each with its point's average over the weeks before."""
    asked = {(r["week"], r["point"]): r["asked"] for r in rows}
    return [dict(r, recent=mean(asked[(r["week"] - i, r["point"])] for i in range(1, weeks + 1)))
            for r in rows if r["week"] >= weeks]


def parcel_columns(row):
    return [row["point"], row["point"] % 2, row["point"] % 3 == 0,
            row["part"], row["holiday"], row["night"]]
```

Demand grows by about 0.7% a week. It rises towards the end of each month. Points near schools are busier in the holidays, and points in homes that are dear to heat are busier when the nights fall below 3 degrees. A model has a good deal to find, and the first sentence of this paragraph is going to cause all the trouble.

### Good on the past, hopeless on the future

The team trained boosted trees on weeks 4 to 77, with the point, the part of the month, the holidays and the night temperature, and tested on weeks 78 to 103. (The table holds the temperature that really came. As with the rain on the buses, a live system would have to use the forecast.)

| Predictor | MAE, parcels a point | Bias |
| --- | --- | --- |
| Average of the last four weeks | 19.2 | −4.6 |
| Boosted trees on the calendar | 33.7 | −32.6 |
| The same, with the recent average as a feature | 17.1 | −9.2 |

The first trees are wrong by a third and nearly always too low. Figure 14 shows what they do: they reproduce the shape of the past, at the height of the past. A leaf holds an average of training rows, and there is no training row from a year in which demand was this high.

![Parcels asked for each week, rising from about 750 to 2,300 over two years with monthly and seasonal peaks. After week 78, the calendar trees follow the peaks but stay near 1,000. The ratio trees follow the peaks at the right height.](04-parcels.svg)
<p align="center">Figure 14: Trees trained on parcels stay at the level of their training weeks. Trees trained on the ratio to recent demand move with it.</p>

Giving them the recent average as a feature helps, and does not cure it. The trees now know which weeks were busy lately. But at the points that have outgrown everything in the data, the highest leaf is still the highest leaf.

### Predict something that does not grow

The cure is to change the question. Ask by *how much* next week differs from the last four, and multiply the answer by their average. Demand has doubled, but "a school holiday makes this point half as busy again" is as true now as it was two years ago.

| Trees trained on | MAE | Bias |
| --- | --- | --- |
| Parcels, with the recent average as a feature | 17.1 | −9.2 |
| Parcels divided by the recent average | 16.1 | −0.1 |

The lean is gone. The same model, on the same rows, with a different column to predict. Before you reach for a model that extrapolates, look for the form of the question in which the future resembles the past: a ratio to last month, a difference from the usual, a share of the total, a price per square metre. It is the most useful single trick for trees, and it works for most other models as well.

A table of eight average ratios, by part of the month and holiday, scored 16.8, so this time the trees earned their place: whether a holiday matters depends on the point, and so does the cold.

### From forecast to parcels

The best forecast is still not the number to pack. At five to one, $q = 5/6$, so they trained the trees with `quantile_parts` on the ratios and packed the result.

| Rule, per week over all points | Requests not met | Parcels left over | Cost |
| --- | --- | --- | --- |
| Last four weeks plus a fifth (today) | 69 | 293 | 637 |
| Trees on parcels, packed as predicted | 180 | 58 | 955 |
| Trees on ratios, packed as predicted | 109 | 116 | 663 |
| Trees on ratios, quantile 5/6 | 36 | 288 | 467 |

The third row is worth a look. A better forecast, used as it stands, is worse than the crude rule, because the crude rule had a margin in it. The last row packs about as many parcels as today and halves the number of people sent away. The food did not increase. It went to the right doors: a margin that is wide where demand is uncertain and narrow where it is steady, instead of a fifth for everybody.

### What the wrong column would have taught

The requests that were turned away are in this data because one coordinator had insisted, two years earlier, on writing them down. I reran the case without her. In this version the records hold only parcels *handed out*: what was asked for, or what had been packed if that was less. The present rule, a fifth above the last four weeks, is applied to those records, week after week.

It starts to chase its own tail. A busy week in which 40 people are turned away is written down as a week of what was packed, so the next plan is based on too little, and more people are turned away. Then the same ratio trees with the same quantile are trained on the shortened records.

| Trees with quantile 5/6, trained on | Weeks covered, by the records | Weeks covered, in truth | Requests not met per week |
| --- | --- | --- | --- |
| Parcels asked for | 81% | 81% | 36 |
| Parcels handed out | 92% | 70% | 93 |

By its own records the second model is the better one. It promises five weeks in six and appears to deliver more than nine in ten, because a point that ran out looks exactly like a point that had just enough. In truth it turns away 93 people a week, far more than today's rule, which had been given honest numbers. No validation on that table could have shown it. If you take over a system of this kind, look for a pile-up: many weeks in which what was handed out equals what was packed, to the last parcel.

### What was launched

A sheet arrives by eight o'clock on Friday with a number for each point and one line of reason: *holiday, near a school: usual level times 1.5*. The coordinators can change any number, and the sheet asks them why. In the first twelve weeks they changed 19 of 168. Afterwards the team compared: in 13 of the 19 the coordinator had been closer. The reasons were things no column held, such as a factory that had laid people off or a road under water, and one point whose organiser knew that a coach party of volunteers was coming. The sheet gained a box: *anything we should know about next week?*

They did not try to make the model learn from the box. Nineteen cases are too few. What they did was agree that the model is refitted each month and judged each quarter by one number, requests not met, beside a second that must not grow, parcels thrown away.

## Case: forty thousand sherds

A county's archaeological store holds 40,000 fragments of combed pottery from three centuries, in boxes, unsorted. Two workshops made most of it. They can be told apart by the angle at which the potter held the comb, about 30 degrees from the base in one and 65 in the other. Where each workshop's pots ended up would show which roads people used. The store's specialist, Ilze, can sort 60 sherds an hour, which makes 40,000 a job of four months, and she has other work. Each sherd has been photographed for the insurance. The store, its people and its numbers are invented.

The question for a model is small, two classes. The trouble is that each photo is a grid of pixels and no single pixel means anything. Combed lines may start anywhere, so the same pot gives a dark pixel in one photo and a light one in the next. Here is a toy with the same difficulty: patches of 6 by 6 pixels, drawn at the left of Figure 15.

### Python
```python
def comb_patch(angle, rng, side=6, noise=0.5):
    """A made-up photo of parallel comb lines at an angle in degrees, after a leading 1."""
    turn, shift, wave = math.radians(angle), rng.uniform(0, 2 * math.pi), rng.uniform(1.4, 2.2)
    return [1.0] + [math.sin(wave * (c * math.cos(turn) + r * math.sin(turn)) + shift)
                    + rng.gauss(0, noise) for r in range(side) for c in range(side)]


def learn_to_see(count=3000, seed=1):
    """A network trained on plentiful, nameless patches to say how steep their lines are."""
    rng = random.Random(seed)
    angles = [rng.uniform(0, 180) for _ in range(count)]
    return fit_network([comb_patch(a, rng) for a in angles],
                       [math.cos(2 * math.radians(a)) for a in angles],
                       width=24, epochs=20, rate=0.01, seed=seed)


def workshop_patches(count, rng):
    """Patches from two workshops, +1 combing at about 65 degrees and -1 at about 30."""
    marks = [rng.choice((1.0, -1.0)) for _ in range(count)]
    return [comb_patch(rng.gauss(65 if m > 0 else 30, 10), rng) for m in marks], marks


def borrowed_rule(net, xs, ys, penalty=5.0):
    """Keep the network's hidden units as they are; fit only the final weights."""
    weights = fit_linear([[1.0] + hidden_values(net, x) for x in xs], ys, penalty)
    return lambda x: linear_value(weights, [1.0] + hidden_values(net, x))


def fine_tuned_rule(net, xs, ys, epochs, rate=0.003, seed=0):
    """Start from a copy of the borrowed network with a fresh final layer, and let
    every weight move a little."""
    weights = fit_linear([[1.0] + hidden_values(net, x) for x in xs], ys, 5.0)
    tuned = [[list(w) for w in net[0]], weights[1:], weights[0]]
    rng, order = random.Random(seed), list(range(len(xs)))
    for epoch in range(epochs):
        rng.shuffle(order)
        for i in order:
            network_step(tuned, xs[i], ys[i], rate * (1 - epoch / epochs))
    return lambda x: network_value(tuned, x)
```

### Three ways to start

*A linear model on the pixels* gives each pixel a weight. With 1,500 labelled patches it is right 53% of the time. More would not help: on average every pixel is equally dark in both workshops.

*A network from scratch* can learn what a line is, but it has to learn it from Ilze's labels, and each of those costs a minute of her day.

*A borrowed network* has already learned what lines are, somewhere else. `learn_to_see` trains a network with 24 hidden units on 3,000 patches that have nothing to do with pottery, to say how steep their lines are. Labels for that are free, since the patches are drawn by a program. Then `borrowed_rule` throws away the final layer, keeps the 24 hidden units exactly as they are, and fits a new linear model on their outputs to the few labelled sherds.

![Left, six blurry six-by-six patches with diagonal bands, three for each workshop. Right, share sorted correctly against the number of labelled sherds. The borrowed network rises from 82 per cent with 20 labels to 93 with 1,500. The network from scratch rises from 57 to 94, passing the borrowed one between 400 and 1,500. The linear model on pixels stays near 50.](04-comb.svg)
<p align="center">Figure 15: What borrowed eyes are worth. With 20 labelled sherds the borrowed network does better than the network from scratch does with 100. The best possible is 96%, because the angles overlap.</p>

With 20 labels the borrowed network is right 82% of the time and the one from scratch 57%. With 200 it is 92% against 88%, and by 1,500 the network from scratch has overtaken, 94% against 93%: with enough labels it can grow units for these two angles, where the borrowed ones were made for all angles.

The third function takes the middle way. `fine_tuned_rule` starts from the borrowed network, gives it the new final layer, and then lets every weight move at a very small rate. With 20 labels that changes nothing, 82%. With 400 it gives 93%, better than either parent, and with 1,500 it is level with the best. So: keep the borrowed part frozen while labels are few, and let it move when you have several hundred.

In practice the borrowed network is a large one, trained on millions of photographs, and `hidden_values` returns a list of some hundreds of numbers. The steps are the same three: run every image through it once and store the lists, fit a linear model on the lists, and fine-tune only if that falls short. The first two take an afternoon on an ordinary computer. Two checks matter more than the choice of network. Prepare your images exactly as its training images were prepared, in size and in brightness. And read its licence.

### What Ilze did with it

She labelled 200 sherds in just over three hours, drawn at random across boxes and not from the prettiest box, plus 100 more by the same rule for testing. On those 100 the borrowed model was right 91 times, which by Chapter 5's interval means somewhere between 84% and 95%.

That is not good enough to write a workshop on a label, and it did not have to be. Ilze wanted shares: how much of the pottery at each of 31 sites came from the second workshop. For shares, the mistakes largely cancel if they are known, and Chapter 2, in *Counting with an unreliable counter*, shows the correction. She kept 40 labelled sherds from each large site to check that the mistakes were equally common everywhere, since a site with sandier soil might scratch its pots differently. At one site they were not, and that site was sorted by hand.

The model also proposed something nobody had asked for. Among 300 sherds on which it was least decided, Ilze found 41 combed at about 48 degrees, on a finer clay. She is writing a paper about a third workshop. A model trained on two answers cannot give a third, but it can point to the pile where the third is hiding.

## Four models that looked ready

The four organisations below are invented, and so are their figures except where a sentence says otherwise. Each model passed the review it was given. Each time a question that takes less than a day would have stopped it.

### Sixty-one per cent better than what?

A laundry washes linen for 120 hotels and plans tomorrow's shifts from tomorrow's kilos. A consultancy delivers a network whose average miss is 160 kg per hotel, "61% better than the baseline". The slide is applauded, and the contract for running it is signed.

```text
February   launch; shifts are planned from the network
April      Oumar, who ran the shifts before, still keeps his own sheet "for the bank holidays"
September  a new analyst asks what the baseline was: the average of all days for that hotel
September  Oumar's sheet: rooms booked for tonight x 3.1 kg, plus a fifth on Mondays
October    both are scored on the same 30 days: network 160 kg, sheet 148 kg
```

The arithmetic on the slide was right. A miss of 410 kg had become 160, and $(410 - 160) / 410 = 0.61$. But nobody at the laundry had ever planned with the average, so the slide compared the network with a method that existed only on the slide. The network had not been given tonight's bookings either, because nobody had asked the person who planned with them.

Eight months of fees bought a step backwards. The repair was to give the bookings to a model with boosted trees, which reached 121 kg, and to print Oumar's rule beside it on every report. *A baseline is what happens if you do nothing, and to know that you have to go and watch.*

### The champion of four hundred

A harbour wants to know how late each incoming ship will be. The rule in use, the shipping line's own average delay, misses by 41.0 minutes. Over a winter a keen team tries 400 combinations of features and settings against the same month of ships, and the best misses by 38.9. In service, over the next three months, the model misses by 41.3 and the rule by 41.1.

Nothing broke. Two sums would have shown it in advance. Compared ship by ship, the difference between one of these models and the rule has a spread of about 0.7 minutes over a month. The luckiest of 400 candidates stands 3.0 spreads above its true level, from the table in the tuning section. That makes $3.0 \times 0.7 = 2.1$ minutes, and 2.1 minutes was the lead.

What gave it away afterwards was the list of runs. The second best was a very different model, the third different again, and all of the top twenty lay within 0.4 minutes. When a real improvement has been found, its neighbours are good too: change the depth by one and the score hardly moves. A winner surrounded by strangers is a lottery ticket. The team now keeps one month that is opened only for the final candidate, and has a budget of 30 tries for each question.

### The heating that made it colder

A growers' cooperative has a model of tonight's lowest temperature in each greenhouse, from the weather forecast, the state of the vents and the setting of the heating pipes. It misses by 0.6 degrees, which is excellent. In December somebody has an idea. If the model knows the temperature for every setting, let a program try all the settings and choose the cheapest that stays above 18.

```text
16:00  forecast: clear sky, -7 outside
16:05  the program asks the model about nine pipe settings
16:05  model: 35 degrees in the pipes gives 18.4 tonight; 60 degrees in the pipes gives 16.9
16:06  the program sets 35, the cheapest that passes
03:40  house 6 is at 11.9; the alarm goes to a phone on silent
```

The model said that hotter pipes make a colder house, and in its data that was true. The growers turn the heating up on bitter nights, so high settings had always come with low temperatures. As a *forecast*, given what the growers would do, it was fine. The program asked something else: what would happen if we did something that nobody would normally do on such a night? No row in the table answered that.

The sweep from *Ask the model what it believes* would have caught it: hold the weather still, raise the pipes, and see whether the answer rises. It fell in 23 of 40 situations. The cooperative now varies the settings by small random amounts on mild nights and trains on those nights, because only then does the setting vary for a reason unconnected with the weather. And an old thermostat, set at 16, overrules everything.

If you remember one line from this story, take this. *A model that predicts well under the present way of deciding tells you little about another way of deciding.*

### The instrument that became its neighbour

An observatory predicts how long each exposure must be, from the sky, the target and the instrument. The training code sorts the names of the instruments and numbers them from 0. The scheduler does the same when it starts. One morning a new camera is installed, called Corvid, and that evening the exposures of four instruments are wrong by up to a factor of two.

The new name sorted into third place, so every instrument after it moved up by one, and the scheduler asked the model about the wrong ones. No error was raised, since 5 is as good a number as 4.

I made the same mistake on the buses, and these numbers are real. A new route takes number 2, the routes after it move up, and the trees are not retrained.

| Route as it was | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| Validation MAE with shifted numbers | 3.6 | 3.8 | 8.9 | 8.8 | 10.4 | 6.4 |

Overall the error goes from 4.62 to 6.97. The routes before the newcomer are untouched. Routes 2 to 4 are predicted as if they were the next busier route, 8 to 9 passengers too high on average. Route 5 escapes, because to a tree "6" lies on the same side of every split as "5". A check on one or two favourite routes could have found nothing.

The table that turns names into numbers is part of the model. Save it in the same file, load it with the weights, and refuse names it does not contain. The ten rows with known answers, suggested in *When training goes wrong*, would have stopped the scheduler before dark.

## People around the model

### The passengers nobody counted

The made-up data has been kind to us in a way that real data would not be. It says that 95 people were on a bus with room for 70. In `make_trips` the load is what people *wanted*. A sensor on a real single-decker would have counted 70, and the other 25 would have been standing at the stop, in no table at all.

So repeat the exercise with a sensor that can count only what fits. Of the 5,376 training loads, 349 are above 70, and every one of them now reads 70.

| Two-number model trained on | Error against recorded loads | Error against true demand | Crowded trips, of 82 | Unneeded | Cost |
| --- | --- | --- | --- | --- | --- |
| True demand | 4.94 | 4.50 | 3.7 | 46.7 | 80 |
| Recorded loads | 4.31 | 5.21 | 8.8 | 24.7 | 104 |
| Recorded loads, full trips dropped | 4.53 | 4.81 | 8.3 | 27.2 | 102 |
| Recorded loads, full trips filled in | 4.78 | 4.58 | 3.7 | 46.7 | 80 |

Look at the first two columns. Judged by the sensors, the model trained on the sensors is the best of the four, better even than the one that knows the true demand. It is the worst at the job, and leaves more than twice as many trips crowded. On the busiest trips it predicts 10 passengers too few. *When the label is cut short by capacity, the usual score rewards the model for agreeing with the cut.*

The last row is a repair. A trip recorded as 70 says "at least 70". Given the route, the hour and the usual spread, one can work out how many people such a trip had on average, put that in place of the 70, fit again, and repeat until it settles.

### Python
```python
def fill_capped(rows, limit=70, turns=8):
    """Replace loads recorded as the limit by the average load that a full bus was
    probably hiding, given the facts of the trip."""
    filled = [dict(row) for row in rows]
    full = [i for i, row in enumerate(rows) if row["load"] >= limit]
    open_rows = [row for row in rows if row["load"] < limit]
    for _ in range(turns if full and open_rows else 0):
        rule = factor_rule(filled)
        base, growth = spread_line(rule, open_rows)
        for i in full:
            middle = rule(rows[i])
            spread = max(base + growth * middle, 0.1)
            bell = NormalDist(middle, spread)
            above = 1 - bell.cdf(limit)
            filled[i]["load"] = middle + spread ** 2 * bell.pdf(limit) / above if above > 1e-9 else limit
    return filled
```

It leans on the shape of the model and on bell-shaped luck, so the better remedy is to record the truth. Many drivers have a button for "bus full, passengers left behind". Ask whether anyone presses it, and what happens when they do. The same cut hides in every shop that sells out, every clinic that stops taking names and every course with a waiting list.

### Whose error is it?

Split the final model's errors by route and two stories appear. In passengers, the quiet route 0 is served best, with an error of 3.5 against 6.4 on route 5. As a share of the people on board, it is served worst: 24% against 12%. Which one counts depends on what the number is for. For choosing a bus, a miss of 3 on a load of 15 changes nothing. If the same predictions were used to decide which trips are too empty to keep, route 0 would be judged by the least reliable numbers in the company, and it is the route of people with no other way to travel.

That second use will be proposed. Somebody always finds a new purpose for a table of predictions. Say on the card what the model is for, and name the purpose that is most likely to be tried next and should not be.

The policy has a tilt of its own. Over the validation fortnight, 122 of the 125 double-deckers go to routes 3, 4 and 5, which is where the crowds are. The depot's drivers noticed something the cost of nine to one leaves out. A crowded trip is not equally bad for everybody left at the stop. At 08:00 on route 3 it means pupils late for school. At 21:00 on route 1 it would mean somebody waiting an hour in the dark. They asked for a different rule after 20:00, where the next bus is the last, and got it: one chance in thirty instead of one in ten. The model did not change. The price of a mistake did, and the people who knew that price were not in the meeting where nine to one was agreed.

### The planner at six o'clock

Danuta assigns the buses. What should she see? If the screen says "double-decker: yes", she can obey or disobey, and she learns nothing about when to do which. If it says only "63", she has to know what 63 means. The version that worked showed three things on one line.

```text
Route 3   08:00   expected 78   usual range 66 to 90   DOUBLE    term time, pupils from the second stop
Route 4   17:00   expected 72   usual range 60 to 83   DOUBLE    about average for a Wednesday
Route 3   17:00   expected 65   usual range 55 to 76   DOUBLE    rain forecast; dry it would be 57
```

The third line is the kind she looks at twice, because its reason can turn out wrong. If the rain has moved to the afternoon after, she knows which bus to take back first. The reasons come from the model by changing one fact and asking again, and for a model with 141 numbers this is honest. With hundreds of trees, a one-line reason is a summary of the model that may leave out half of it, and should be presented as such.

Agree beforehand who may overrule the list, and write each change down with its reason. After a month, score the changes as you would score a model. If Danuta's changes make the plan better, find out what she knows. If they make it worse, show her, with the trips, and without a lecture. In the invented first month she changed 31 trips. Twenty were right, and eleven of those concerned a building site that had closed a road.

### What not to collect

Someone will suggest using the smartcards. They would show who travels when, and the model could count regular passengers. It would also be a diary of the movements of a few thousand people, in a town where many of them know each other. Ask what the gain could be before you ask whether it is allowed. The two-number model stands at 4.50 with a floor of 4.46, so for this question the gain is close to nothing, and the discussion can end there. The noise floor is a good argument against collecting data as well as against buying computers.

Where personal data is needed, take the least that serves: the count per trip and not the card, the age band and not the birthday. Keep the raw version for as short a time as the purpose allows. And remember that a model may hold what its table held. A tree with leaves of one row stores that row's answer, exactly, for anyone who can ask.

## The card, the plan and the review

### One page that travels with the model

```text
MODEL      Peak load per trip, two numbers a route. Version 1.
USE        Choosing between a single- and a double-decker, the evening before.
NOT FOR    Cutting quiet trips. Setting timetables. Judging drivers.
DATA       Door counts, 8 weeks, 5,376 trips, 6 routes. Includes one school holiday week.
           Full buses are recorded as 70 and filled in before training.
METHOD     Route numbers x slot numbers, times one factor for rain (1.15). 141 numbers.
ERROR      4.50 on validation, 4.36 on test, in passengers.
           Average rule: 4.93 and 4.93. Best possible on these facts: about 4.5 and 4.3.
WORST AT   School-time trips in term (7.9; the floor there is 6.7). Route 5 (6.4).
BELIEVES   Rain never lowers a load. Checked over 1,152 situations.
DECISION   Double-decker if the chance of more than 70 passes 1 in 10; 1 in 30 after 20:00.
           About 4 crowded trips and 47 unneeded double-deckers a fortnight.
FALLBACK   The average by route, hour and day type, from last Sunday.
OWNER      Planning office. Refitted on Sundays; ten known answers must match first.
LOOK AGAIN When a route changes, when a school moves, or after 13 weeks.
```

Anybody in the company can read this, and that is its purpose. Four of its lines are the ones most often left out: *not for*, *worst at*, *fallback* and *look again*. If you cannot fill one of them in, you have found the next piece of work.

(The error figures come from the made-up demand, so the line about full buses describes what a real project would have to add.)

### Seven weeks, with a door at the end of each

| Week | Work | Go on if |
| --- | --- | --- |
| 1 | Watch how the decision is made today. Write down that rule, and the cost of each mistake | Two people who do the job agree with the rule as written |
| 2 | Split by time. Score a constant and the rule. Estimate the floor from pairs | The gap between rule and floor is worth money at the prices from week 1 |
| 3 | Plot the data. Linear model, then boosted trees with default settings | One of them closes a quarter of the gap |
| 4 | Look at the errors and add the facts they point to | A slice that matters improves by more than its luck |
| 5 | Choose the loss and the policy. Replay past weeks as decisions | The cost falls for the policy the planners would really use |
| 6 | A small search, written down. Beliefs, health check, rebuild from the record | The score holds on a second period, and a colleague can rebuild it |
| 7 | Open the test once. Write the card. Hand over to a trial | The owner signs the card |

Weeks 1 and 2 need no model, and they are where most projects should end. If the floor is close to the rule, congratulate whoever wrote the rule. If the gap is worth £900 a year, say so and stop, which costs two weeks and earns more trust than anything you could launch.

Tuning gets half of one week. In most projects it gets a month, because it is pleasant: a number goes up, and nobody has to be telephoned. The first week, with its telephone calls, moves the result more.

### Ten questions for a review

A review of a model should take an hour and need no slides. The author brings the card and the record. The reviewer asks, in this order:

1. What happens today without the model, and how good is that on the same rows?
2. What is the best anyone could do with these facts, and how was that estimated?
3. How many candidates were compared on this validation period?
4. What is the difference to the rule, compared in pairs, and what is its spread?
5. Which slice got worse?
6. What was the model trained to make small, and is that what the decision needs?
7. Where does the label come from, and what is missing from it?
8. Show me one belief that you tested and that failed.
9. If the seed changes, how much does the score move?
10. Who can rebuild this model without you?

Question 8 finds out whether anybody has looked. A project in which every check passed the first time has usually not run them. Question 7 is the one that would have found the 349 full buses.

The outcome is one of three: go on to a trial, go back for something specific, or stop. "Interesting, let us keep improving it" is not an outcome. It is how a seven-week project reaches its second birthday.

## Common mistakes

**Skipping the baseline, or choosing a weak one.** Beating a constant proves little. Beat the best rule a thoughtful person would write, and find out whether somebody already uses it.

**Feeding labels to a linear model as numbers.** Route 4 is not twice route 2.

**Expecting a linear model to find interactions.** Give it the interactions, transform the target, or use trees.

**Asking trees for something larger than they have seen.** Predict a ratio or a difference that stays within the range of the past.

**Training past the best round.** Watch validation error by round, or limit the trees.

**Tuning on the test set, or too often on validation.** The best of many tries looks better than it is.

**Judging a difference by the luck of a single score.** Compare two models on the same rows and use the spread of the difference.

**Optimising the wrong loss.** A model trained for the average promises nothing about nine trips in ten.

**Choosing columns before cross-validating.** Whatever looks at the outcomes belongs inside the loop.

**Reporting one seed.** Give the average over several, and their spread.

**Using a forecasting model to choose actions.** It has seen only the actions people took, for the reasons they had.

## A mock interview

The company in this conversation is invented. Its numbers are not quite: I made up a world with 40 shops and 120 kinds of tool, as with the buses, and the results quoted by the candidate come from it. Cover the candidate's lines and answer first. The remarks in italics are what the interviewer writes down.

**Interviewer:** We hire out tools. Forty shops, 120 kinds of tool, from ladders to concrete saws. Twice a year we decide how many of each every shop keeps. We'd like a model for that. Where do you start?

**Candidate:** With how it's decided now. Who does it, and what do they look at?

**Interviewer:** Each shop manager fills in a sheet from memory. Head office cuts it by a tenth.

**Candidate:** Then that sheet is my baseline, if we've kept the old ones. What does it cost to be wrong? A customer asks for a saw and there's none, or a saw stands on the shelf all spring.

**Interviewer:** A lost hire is about £24 of profit. A tool on the shelf costs around £6 a week, with the money tied up in it and the upkeep.

**Candidate:** And what data is there?

**Interviewer:** Every hire for the last half year. Shop, tool, week.

**Candidate:** Only the hires? If a customer asks and the last one is out, is that written anywhere?

**Interviewer:** No.

**Candidate:** Then the busiest tools look less wanted than they are, because they run out. I'd ask the shops to make a mark for each refusal from today, and I'd treat weeks in which every unit was out as "at least this many". I'll carry on with the hires and come back to that.

*Two minutes in, the candidate has a baseline, two prices and a hole in the labels. Nothing has been said about algorithms, and nothing was missing.*

**Interviewer:** Fine. What would you predict?

**Candidate:** Demand per week for each pair of shop and tool. That's 4,800 pairs. I expect most of them to be slow, a few hires in half a year, so I'd look at that first.

**Interviewer:** You're right. In 68% of the rows the number of hires is zero. A colleague of mine tried something last month. For the slower half of the pairs he compared several models by mean absolute error. The best was a model that always says zero. He concluded there's nothing to predict.

**Candidate:** The measure did that. If a tool goes out once in ten weeks, then in nine weeks of ten the exact answer is zero, and absolute error is smallest at the median. So zero wins even against someone who knows the true rate.

**Interviewer:** Can you put a number on that?

**Candidate:** In a simulation of a chain like yours, for the slow half, always-zero had an MAE of 0.12 and the true rates had 0.21. The perfect model lost. But those slow pairs brought in 7,400 hires in the half year, about a tenth of the business, and a chain that believed the zero would have stocked none of them.

*This is the centre of the interview. A weaker candidate defends MAE, or switches to squared error because it is the other one they know. This one says which quantity each measure asks for.*

**Interviewer:** So what do you use?

**Candidate:** Two things. For fitting and comparing I want a loss whose best answer is the average, and that expects the noise to grow with the level. For counts that's the Poisson loss. It has a property I like here: if a model says "never" and it happens, the loss is infinite. And for the final choice I'd replay old weeks with the prices you gave me.

**Interviewer:** All right. Now the model.

**Candidate:** I'd climb. The first rule is each pair's own average over the 26 weeks. It's fine for ladders in a big shop. For a slow pair it's mostly luck: in my simulation 373 pairs had no hire at all in the first half year, so their own average says never, and in the next half year they had 463 hires between them.

**Interviewer:** You can't know which ones.

**Candidate:** I can do better than zero for all. Big shops hire more of everything, and some tools are popular everywhere. So the second rule is the shop's level times the tool's level. For those 373 pairs it said 756, which is too many, since it ignores that they were quiet. The third rule combines them. Treat the shop-times-tool guess as if it were four hires already seen, add the real hires, divide by the matching number of weeks. It said 435 against the 463 that came.

**Interviewer:** Why four?

**Candidate:** I tried 1, 2, 4, 8 and 16 and the loss hardly moved between 2 and 8. If it had been sensitive I'd have worried. It means the pair's own history outweighs the guess once about four hires would have been expected.

*The number of settings tried was given without being asked for. So was the evidence that the setting does not matter much.*

**Interviewer:** We have a data science team who would like to use a neural network.

**Candidate:** What would it know that this rule doesn't? The rule has 160 levels and one setting. If there are facts it can't use, like the season, building permits near the shop, or whether a rival closed, then I'd go to boosted trees with a Poisson loss and give them the rule's prediction as a feature. If that beats the rule on later weeks, compared pair by pair, good. I'd let the network compete on the same terms. I'd be surprised if it won with half a year of counts.

**Interviewer:** Suppose the rule says 0.3 hires a week for some saw in some shop. How many do they keep?

**Candidate:** Say a hire lasts a week. Being short costs 24 and having one too many costs 6, so I want to cover 24 out of 30, 80% of weeks. With a rate of 0.3, a Poisson count is zero in 74% of weeks and at most one in 96%. So one saw. At 1.4 a week, zero or one covers 59% and two cover 83%, so two.

**Interviewer:** And when do they keep none?

**Candidate:** When zero already covers 80%. That's when $e^{-r}$ is above 0.8, a rate below 0.22, about six hires in half a year. That is a lot of pairs, roughly half. So the real answer for the slow half isn't in each shop at all. I'd group shops that are close to each other and let one of them hold the saw for all of them. Five shops at 0.1 each make 0.5 together, and then one saw is worth its shelf.

*The candidate followed the arithmetic to a conclusion that changes the question. The model was wanted for 4,800 separate decisions, and half of them should not be separate.*

**Interviewer:** I like that. Something else. The half year in our data is April to September.

**Candidate:** Ah. Then I don't know anything about winter, and neither does any model trained on this. Heaters and dryers will look dead. Do you have older years, even in a worse form? Invoices by month would do.

**Interviewer:** Monthly invoices for four years. By tool, not by shop.

**Candidate:** That's enough for a seasonal factor per tool. Winter over summer from the four years, multiplied onto the rate. I'd assume the factor is the same in every shop and write that down as an assumption, because I can't test it until spring.

**Interviewer:** How would you show me it works before we move a thousand tools?

**Candidate:** First on paper. Fit on the first four months, choose the stock, and replay the last two at your prices, beside the managers' sheets for the same period. The refusals aren't in the data, so the replay flatters whoever stocks too little, and I'd say so next to the result. Then ten shops for one season, with ten similar shops that carry on as now, and the refusal marks in both.

**Interviewer:** What would make you stop?

**Candidate:** If the sheets do as well as the rule in the replay. Then the managers know what's in the data already, and I'd spend the money on the shared saws, which need a van and not a model.

*Hire. The candidate used three models, all of which fit on a page, found the measure that made a useful model look useless, turned a rate into a number of saws, and admitted what the data could not contain. The weakest moment: nobody asked how large a hire is. A builder who takes six ladders at once breaks the Poisson assumption, and the interviewer noted it as a question for the next round.*

## In an interview

Name your baseline early and give the metric in the units of the decision. Then climb out loud: what the next rung can capture, and what it costs. Interviewers listen for the noise floor, a time-ordered validation set, and a loss chosen from the costs of mistakes. The answers below are longer than you would speak them. Learn the first sentence of each and why it is true.

### Two ways to spend the first two minutes

The question is: "We repair washing machines at people's homes. Predict how long each repair will take."

One candidate begins: "I'd collect the data, engineer features such as brand, age and fault code, and train XGBoost. I'd tune it with cross-validation and evaluate it with RMSE. If there's enough data I'd consider a neural network." Every word is defensible, and it would have been the same answer for house prices. The interviewer has learned that the candidate knows some names.

Another begins: "What is the time used for? If it's for planning a technician's day, then being too short makes every later customer wait, and being too long wastes a slot. So I'd ask what each costs, and I expect to aim above the average, at a quantile. Today the planner probably allows an hour for everything, so that's the number to beat, and the average per kind of fault is the next. I'd like to know how much two repairs of the same fault on the same model differ, because if that's half an hour, no model gets below it. And I'd split by time, since new models of machine keep arriving."

That took under a minute, and it contains a use, a loss, two baselines, a floor and a split. It names no algorithm. When the interviewer then asks "and which model?", the answer can be short: "boosted trees with a quantile loss, if they beat the average per fault by enough to matter".

### Questions you may be asked

**"Why not start with a deep network?"** On a table of a few thousand trips, boosted trees will match or beat it with far less effort, and a rule may come close to both. The rule comes first because it gives the number to beat, tests the pipeline and becomes the fallback.

**"Validation error is 4.6 for the model and 4.9 for the baseline. Is the model better?"** Probably. I would check that the gain holds across several periods, ask how many settings were tried before getting it, compare errors on the slices the decision depends on, and turn errors into decisions, such as crowded trips saved.

**"Validation error is below what you thought possible."** I would suspect a leak before celebrating: score each feature alone, check how each is known at the moment of prediction, and compare with features rebuilt as the live service sees them. Training on the validation weeks by accident gives the same symptom, and is quicker to rule out.

**"How do you choose the loss?"** From the costs of the two mistakes. If being short costs three times as much as being over, a quantile loss with $q = 3/4$; for probabilities, log loss. Then I report the metric the decision cares about, which may differ from the loss.

**"How would you find out what the best possible error is?"** I look for rows that agree on every feature and measure how far apart their outcomes are. The average gap, divided by the square root of two, estimates the error nobody can avoid *with these features*. If there are no such pairs, I ask two experts to judge the same cases, or take the best of several very different models as an upper limit.

**"A linear model does much worse than a table of averages. How can that be?"** Something multiplies where the model can only add. I would plot the outcome against one feature, a line for each level of another. If the lines fan out instead of running parallel, there is the interaction. Taking logarithms may repair it in one step.

**"What is the difference between bagging and boosting?"** Bagging grows flexible trees independently on resampled rows and averages them, which lowers variance. Boosting grows small trees in sequence, each on what is left over, which lowers bias. So more trees do no harm in the first, and in the second they eventually memorise. In practice boosting tends to win on tables if somebody watches the validation curve, and a random forest is harder to spoil.

**"You run the same training twice and get different scores."** I find out first whether that is expected. A network has random starting weights and a random order of rows; trees may sample rows or columns. Then I run five or ten seeds and report the average and the spread, and I treat any improvement smaller than that spread as unproven. If everything is seeded and the result still changes, I look for an unordered collection, or work done in parallel whose order of addition varies.

**"The loss does not go down."** I take twelve rows and try to memorise them. If that fails, the fault is in the code or the scales: I check the slopes against tiny differences, print the inputs after scaling, and try rates a factor of ten apart. If it works, the fault is in the full run, and I look at the order of the rows and at whether the units are still alive. What I do not do is add layers.

**"You have 300 labelled photographs."** I would borrow. Run them through a network trained on millions of images, keep its last hidden layer as features, and fit a penalised linear model on top. I would hold out 100 of the 300, chosen as future photos will arrive, and accept that the result has an uncertainty of five points or more. If it is nearly good enough, I would label more before touching the network.

**"Demand doubles every two years and your trees always forecast too low."** A leaf returns an average of training rows, so trees cannot go above the levels they have seen. I would predict the ratio to recent demand and multiply back. The ratios of the past still apply when the levels do not.

**"Which features matter most?"** I would ask what the answer is for. To drop columns, remove them and train again, because two columns with the same information hide each other's value. To explain one prediction, change one fact and predict again. To decide what to change in the world, none of this helps: importance in a forecast says nothing about what happens if you intervene, and that needs an experiment.

**"How would you tune a boosted model if you had one afternoon?"** Fix the rate at 0.1, stop the rounds early on a later period, try three sizes of tree and two sizes of leaf. That is six runs. Then I would spend the rest of the afternoon on the largest errors. If I have to search more widely I draw settings at random, since a grid repeats the same few values of the setting that matters.

**"Ridge or lasso?"** Ridge when I believe many features each matter a little, and when columns overlap, because it shares the weight between them. Lasso when I want a short list, for instance because each measurement costs money. The list is unstable when columns are similar, so I would check it on resampled data before telling anybody that a column is useless.

**"Your validation score improved and the business result did not."** Several things can cause that, and I would look at the step after the model first. If the action depends on a cutoff, the improvement may lie where no decision changes. On the bus data, moving the cutoff to match the costs was worth more than four times as much as the best model. After that I would check whether the label is what we care about, or only what we could record.

**"When would you not use machine learning here?"** When the rule is close to the floor, when there are too few decisions to pay for the upkeep, when no action depends on the answer, or when the question is what would happen if we changed something and we have never changed it. In the third case I would try to find the decision. In the fourth I would propose an experiment.

## Try it

1. What is a fair baseline for predicting tomorrow's temperature?
2. Training error is 2% and unseen error is 15%. Name two things to try, and one that would not help.
3. Six trips carried 3, 4, 4, 5, 9 and 25 passengers. What single prediction is best under squared error, absolute error, and the quantile loss with $q = 0.8$?
4. A colleague's model reaches a validation MAE of 4.30 on the bus data. What do you suspect?
5. What does the route, hour and day type average predict for route 3 at 08:00 on a dry holiday weekday, where the truth is 60.8? Why?
6. You tried 40 settings, and the best beats the baseline by 0.2 on validation. The *difference* between two such models has a spread of about 0.1 from one fortnight to the next. Should you believe it?
7. Five pairs of days at a swimming pool agree on every fact you record. Their visitor numbers differ by 4, 9, 0, 6 and 11. Estimate the noise floor. A model misses by 3.1 on unseen days. What do you conclude?
8. One row has inputs $(1, 2)$ and target 10. The weights are $(1, 2)$. Take one step of gradient descent on half the squared error with a rate of 0.1. At what rate would a single step reach the target exactly, and what happens at twice that rate?
9. A bookseller has 3 days of takings from a new stall by the station, averaging £40 a day, while the average over all the stalls is £25. Estimate the new stall's figure by borrowing from the parent with a strength of 5. What would the estimate be after 45 days with the same average? And for a stall with none?
10. Three models predict 20, 26 and 29 for a trip that carried 24. Show with these numbers that the squared error of the average prediction is the average squared error minus the spread. When would averaging have gained nothing?
11. The spread line of the two-number model is about $3.04 + 0.08 \times \text{prediction}$. A trip is predicted at 55. Roughly how likely is a load above 70, and should the depot send a double-decker? What if a crowded trip were only four times as bad as an unneeded double-decker?
12. A food point asked for 40, 44, 50 and 46 parcels in the last four weeks. In five comparable weeks in the past, demand stood at 0.9, 1.1, 1.2, 1.4 and 1.5 times the average of the four weeks before. A parcel short is three times as bad as one left over. How many do you pack? How many would you pack for the smallest average miss in squares?
13. Write `stop_round(errors, patience)`, which reads the validation errors round by round and returns how many rounds to keep, giving up when `patience` rounds in a row have brought no improvement. What goes wrong when the patience is too small?
14. Which model would you try first, and which baseline would you beat, in each case? (a) An oyster farm wants to predict the weight of its harvest from eight measurements, with 60 past harvests. (b) A radio archive wants 9,000 hours of recordings sorted into speech and music, and has 250 labelled minutes. (c) A chain of 900 launderettes wants to know tomorrow's takings for each shop, with three years of history.

## Worked answers

**1.** Two rules compete: tomorrow will be like today, and tomorrow will be like the average for this date in past years. A fair baseline is the better of the two on past data. A constant, such as the yearly average, would make any model look brilliant.

**2.** The model is memorising. Try more data, or stronger limits: shallower trees, larger leaves, a larger penalty, fewer features, or stopping earlier. A more flexible model, or more rounds, would widen the gap. Also check that validation resembles the training period, because a change in the world can look like memorising.

**3.** Squared error: the mean, $50/6 \approx 8.33$, pulled up by the 25. Absolute error: any value from 4 to 5, and `best_constant` returns 4, the first. Quantile with $q = 0.8$: 9. There, the trip above costs $0.8 \times 16 = 12.8$ and the four below cost $0.2 \times 20 = 4$, a total of 16.8, against 20 at 5 and 20 at 25.

**4.** A leak. The noise floor on validation is 4.46, so no honest model reaches 4.30. Look for a feature that contains the trip's own load, or something recorded after 18:00 the evening before. Ask also which days the model was trained on, since weeks 9 and 10 in the training data give the same result.

**5.** About 80.5, nearly 20 too many. The rule averages the 40 training weekdays at 08:00 on route 3. Thirty-five were in term, when 18 pupils board, adding about $35/40 \times 18 \approx 15.75$. And 18 of the 40 were wet, adding 15% on those days, about 4 more on average. Adding the school day and rain to the key removes both, at the price of smaller groups.

**6.** Not yet. The best of 40 equally good settings stands about 2.16 spreads above its true level on average, roughly 0.22 here, so a lead of 0.2 is what luck alone would produce. Two things could change your mind. If the other good settings are close neighbours of this one, fewer than 40 independent draws were made. And if the lead holds on another period with walk-forward evaluation, luck has no second chance to help.

**7.** The average gap is 6, so the floor is about $6 / 1.41 \approx 4.2$ visitors. A model at 3.1 looks impossible, and with fifty pairs you should hunt for a leak. With five you should first doubt the 4.2. The gaps run from 0 to 11 with a spread of 4.3, so their average is uncertain by about $4.3/\sqrt{5} \approx 1.9$, and the floor by about 1.4. A true floor of 3 is quite possible. Find more pairs by dropping a fact that hardly matters.

**8.** The prediction is $1 \times 1 + 2 \times 2 = 5$, so the miss is $-5$ and the slopes are $-5 \times (1, 2) = (-5, -10)$. The new weights are $(1.5, 3.0)$, and the new prediction is 7.5: the miss has halved. Each step multiplies the miss by $1 - \text{rate} \times (1^2 + 2^2)$. So a rate of $1/5$ reaches the target in one step. At $2/5$ the factor is $-1$, and the prediction jumps between 5 and 15 for ever. Above that it grows, which is what the three points did at 0.4.

**9.** With 3 days, $(3 \times 40 + 5 \times 25) / 8 = 245/8 \approx £30.60$. With 45 days, $(1{,}800 + 125)/50 = £38.50$: the parent has almost lost its vote. With none, £25, the parent's own figure.

**10.** The squared errors are 16, 4 and 25, with an average of 15. The average prediction is 25, with a squared error of 1. The predictions stand $-5$, $1$ and $4$ from their average, so the spread is $(25 + 1 + 16)/3 = 14$, and $15 - 14 = 1$. Had all three predicted the same number, the spread would be 0 and the average would be exactly as wrong as each of them.

**11.** The spread at 55 is $3.04 + 4.4 = 7.4$. A load above 70 means at least 71, so the boundary is 70.5, which is 15.5 away or 2.1 spreads. The chance is about 2%. Below 1 in 10, so a single-decker will do. At four to one the depot should send whenever the chance passes $1/(1 + 4)$, one in five, and the line rises from a prediction of about 60 to about 64. At 55 the answer is still no.

**12.** The recent average is 45. The cost of being short over the sum of the costs is $3/4$. Of the five ratios, 1.4 is the smallest with at least three quarters of them at or below it, so pack $1.4 \times 45 = 63$. For squared error the average ratio, 1.22, gives 55. Five weeks are very few for a quantile this high, since it rests on the two largest values. Other points with the same pattern would steady it.

**13.**

### Python
```python
def stop_round(errors, patience=20):
    """How many rounds to keep: the best round found before `patience` rounds pass
    without a better one."""
    best = 0
    for i, error in enumerate(errors):
        if error < errors[best]:
            best = i
        elif i - best >= patience:
            break
    return best + 1 if errors else 0
```

With too little patience, one unlucky round ends the training. On the depth-4 trees of the ladder, a patience of 1 stops at round 80 with an error of 4.85; a patience of 10 keeps 207 rounds and gives 4.65; and 20 keeps 282 and gives 4.62. The slower the rate, the smaller each round's gain and the more patience it needs. The error of the chosen round is also slightly flattered, since it is the best of many, so report the final figure on other data.

**14.** (a) A linear model with a penalty, judged by cross-validation against the average harvest and against the farmer's own guess, if he will write it down beforehand. Sixty rows cannot support trees with many leaves. If the farm harvests every season, let the folds be seasons. (b) A network that somebody else trained on sound, with a linear model on its outputs. The baseline is whatever is commoner, speech probably, and one cheap measurement, such as how often the volume drops to nothing, since talk has pauses. Split the 250 minutes by programme, not by minute. (c) First the same weekday averaged over the last four weeks, which will be hard to beat. Then boosted trees on the ratio to that average, with weather, holidays and the shop as features. A million rows are plenty, and the ratio lets new and growing shops share what the old ones know.

## Summary

Start with a constant, then the best rule a thoughtful person would write: it measures the difficulty, sets a number to beat and becomes the fallback. Estimate the noise floor from pairs of rows that agree on everything, and judge each model by how much of the gap between rule and floor it closes. The floor belongs to the facts you have, and only a new fact lowers it.

Know what each rung can express. A linear model adds effects, so give it interactions or move up. Trees find interactions but barely extrapolate, so ask them for ratios when the world grows. A few numbers per item, multiplied, can beat thousands of leaves when their form is right, and let a new item borrow from the old ones. Networks learn their own form, need care with scales, rates and seeds, and pay most when their first layers can be borrowed.

A training error below the floor is memorising. Bias asks for a better form, variance for more data, limits or averaging. Choose the loss from the costs of mistakes, with $q$ as the cost of being short over the sum of both costs, and expect bad readings.

Tune few settings. The best of many tries flatters itself, and the yardstick is the spread of the difference between two models on the same rows. Whatever looks at outcomes belongs inside the cross-validation loop. Open the test once.

Before you launch, replay the decisions with their prices, because the policy may matter more than the model. Break errors down by slices someone can act on, ask the model what it believes, and find out which outcomes your labels cannot show. Then write one page that says what the model is for, where it is worst, what replaces it when it fails, and who can build it again.
