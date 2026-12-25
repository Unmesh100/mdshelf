---
title: Many Weak Votes
topic: tables
difficulty: Hard
summary: Boost simple one-column rules into a strong classifier with AdaBoost.
entry: adaboost
params: X:array, y:ints, rounds
best: O(rounds d n^2)
tags: boosting, decision stump
---
One question rarely decides anything. AdaBoost asks many in turn, each one concentrating on the rows the earlier ones got wrong.

`y` holds `-1` and `+1`. A rule is `(column, threshold, sign)`: it says `sign` when the value is **above** the threshold and `-sign` otherwise. Thresholds are the values found in the column.

Start with equal weights adding up to 1. In each round:

1. Find the rule with the smallest total weight of mistakes, `e`. On a tie (within `1e-12`), keep the first in this order: lower column, then lower threshold, then sign `+1` before `-1`.
2. Give it the say $\alpha = \frac12 \ln \frac{1 - e}{e}$, with `e` kept between `1e-10` and `1 - 1e-10`.
3. Multiply each row's weight by $e^{-\alpha\, y_i\, h(x_i)}$, then scale the weights to add up to 1.

Return `[rules, says, scores]`: a list of `[column, threshold, sign]`, the list of $\alpha$, and for every training row the sum of `say * rule`.

## Starter
```python
import numpy as np

def adaboost(X, y, rounds):
    # Return [rules, says, scores].
    pass
```

## Solution
```python
import numpy as np

def adaboost(X, y, rounds):
    n, d = X.shape
    weight = np.full(n, 1 / n)
    rules, says, scores = [], [], np.zeros(n)
    for _ in range(rounds):
        best = None
        for c in range(d):
            for t in np.unique(X[:, c]):
                above = np.where(X[:, c] > t, 1, -1)
                for sign in (1, -1):
                    e = weight[sign * above != y].sum()
                    if best is None or e < best[0] - 1e-12:
                        best = (e, [c, t, sign], sign * above)
        e, rule, votes = best
        e = min(max(e, 1e-10), 1 - 1e-10)
        say = 0.5 * np.log((1 - e) / e)
        weight = weight * np.exp(-say * y * votes)   # wrong rows grow, right rows shrink
        weight = weight / weight.sum()
        rules.append(rule)
        says.append(say)
        scores = scores + say * votes
    return [rules, says, scores]
```

## Why
After each round the rows the rule got wrong hold exactly half the total weight. So the rule that was just chosen is now no better than a coin, and the next round has to find something new.

A rule that is right 60% of the time has a small say, one that is right 95% has a large one, and one that is right half the time has none. A rule that is worse than a coin gets a negative say, which is why trying both signs is only a convenience.

The method is fitting $e^{-y \cdot \text{score}}$ step by step. That loss grows very fast for a row that is badly wrong, so a few mislabelled rows can take over the training. Gradient boosting keeps the idea and lets you choose a calmer loss.

## Hints
- For one column and threshold, `np.where(X[:, c] > t, 1, -1)` gives the votes, and flipping the sign gives the other rule.
- A rule's error is the sum of the weights where its vote differs from `y`.
- Compare errors with a small tolerance so ties keep the earlier rule.

## Cases
```python
rng = np.random.default_rng(32)
def data(n, d):
    X = rng.integers(0, 12, (n, d))
    y = np.where(X[:, 0] + (X[:, -1] > 5) * 4 + rng.normal(size=n) > 8, 1, -1)
    return [X, y]
examples = [[[[1], [2], [3], [4]], [-1, -1, 1, 1], 1], [[[1], [2], [3], [4]], [1, -1, 1, 1], 2]]
tests = [data(8, 1) + [3], data(20, 2) + [5], data(30, 3) + [8]]
```
