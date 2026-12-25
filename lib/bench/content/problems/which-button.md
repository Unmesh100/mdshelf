---
title: Which Button Wins?
topic: chance
difficulty: Medium
summary: Test two conversion rates and give an honest range for the difference.
entry: compare_rates
params: wins_a, total_a, wins_b, total_b
best: O(1)
tags: a/b test, confidence interval
reads: learning-systems/05-measuring-what-matters
---
Two versions of a sign-up page ran side by side. Version A had `wins_a` sign-ups from `total_a` visitors, and B had `wins_b` from `total_b`.

Work out three numbers:

1. `lift`: B's rate minus A's rate.
2. `z`: the lift divided by its standard error **if there were no difference**. For that, pool both groups into one rate $p$ and use $\sqrt{p(1-p)(1/n_a + 1/n_b)}$.
3. `low` and `high`: a 95% interval for the lift, which is the lift plus or minus `1.96` standard errors. Here nothing is assumed equal, so use $\sqrt{p_a(1-p_a)/n_a + p_b(1-p_b)/n_b}$.

Return `[lift, z, low, high]`.

## Starter
```python
import math

def compare_rates(wins_a, total_a, wins_b, total_b):
    # Return [lift, z, low, high].
    pass
```

## Solution
```python
import math

def compare_rates(wins_a, total_a, wins_b, total_b):
    a, b = wins_a / total_a, wins_b / total_b
    lift = b - a
    p = (wins_a + wins_b) / (total_a + total_b)
    z = lift / math.sqrt(p * (1 - p) * (1 / total_a + 1 / total_b))
    error = math.sqrt(a * (1 - a) / total_a + b * (1 - b) / total_b)
    return [lift, z, lift - 1.96 * error, lift + 1.96 * error]
```

## Why
The two standard errors answer different questions. The test asks "how surprising is this if the pages are really the same?", so it uses one shared rate. The interval asks "what differences fit what we saw?", so each group keeps its own.

Report the interval, not just the verdict. "Between 0.1 and 2.3 points better" tells a team whether the change is worth its cost. "Significant" does not.

Both rest on the number of visitors being fixed in advance. Checking every morning and stopping when `z` passes 1.96 finds a "winner" far more often than one time in twenty, even between identical pages.

## Hints
- The pooled rate is all the sign-ups over all the visitors.
- The interval uses each group's own rate.

## Cases
```python
examples = [[100, 1000, 130, 1000], [48, 400, 45, 410]]
tests = [[1, 10, 5, 12], [5000, 100000, 5200, 100000], [30, 90, 30, 90], [700, 1000, 300, 1000]]
```
