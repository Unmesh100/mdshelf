---
title: Would It Rank Them Right?
topic: measuring
difficulty: Medium
summary: Compute the area under the ROC curve from ranks, with ties counted fairly.
entry: auc
params: scores:array, truth:ints
best: O(n log n)
tags: roc, auc, ranking
reads: learning-systems/05-measuring-what-matters
---
Pick one real case and one ordinary one at random. The AUC is the chance that the model scores the real one higher, with a tie counting as half.

Comparing every pair is slow. Ranks are quicker. Give the lowest score rank 1, the next rank 2, and so on; equal scores share the average of the ranks they cover. Then, with $n_1$ real cases, $n_0$ others and $R$ the sum of the real cases' ranks:

$$\text{AUC} = \frac{R - n_1(n_1 + 1)/2}{n_1 \, n_0}$$

Return the AUC. If either group is empty, return `0.5`.

## Starter
```python
import numpy as np

def auc(scores, truth):
    # Return the area under the ROC curve.
    pass
```

## Solution
```python
import numpy as np

def auc(scores, truth):
    real = truth == 1
    n1, n0 = int(real.sum()), int((~real).sum())
    if n1 == 0 or n0 == 0:
        return 0.5
    _, group, size = np.unique(scores, return_inverse=True, return_counts=True)
    last = np.cumsum(size)                  # the highest rank in each group of equal scores
    rank = (last - (size - 1) / 2)[group]   # its average rank
    return (rank[real].sum() - n1 * (n1 + 1) / 2) / (n1 * n0)
```

## Why
A real case at rank $r$ beats everything below it: $r - 1$ rows, some of which are other real cases. Add up over all of them and subtract the pairs of real cases, which is $n_1(n_1 + 1)/2$ once the "minus one" is folded in. What is left counts wins over ordinary cases.

Ties deserve care. A model that gives everything the same score has learned nothing and should get 0.5. An implementation that sorts and ignores ties can award it anything from 0 to 1, depending on the order of the rows.

AUC only looks at the order, so it does not change if you double every score. It says nothing about whether "0.8" means eight in ten. That is calibration, a separate question.

## Hints
- `np.unique(..., return_inverse=True, return_counts=True)` groups equal scores.
- A group's average rank is its last rank minus half of (size minus one).

## Cases
```python
rng = np.random.default_rng(35)
examples = [[[0.1, 0.4, 0.35, 0.8], [0, 0, 1, 1]], [[0.5, 0.5, 0.5], [1, 0, 1]]]
tests = [[rng.random(n).round(r), rng.integers(0, 2, n)] for n, r in [(6, 1), (50, 1), (80, 3)]] + [[[0.3, 0.2], [1, 1]]]
def check(f):
    s, t = rng.integers(0, 6, 70) / 6, rng.integers(0, 2, 70)
    a, b = s[t == 1][:, None], s[t == 0][None]
    assert np.isclose(f(s, t), ((a > b) + 0.5 * (a == b)).mean())
```
