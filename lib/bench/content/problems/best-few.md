---
title: The Best Few in Each Row
topic: arrays
difficulty: Medium
summary: Pick the top k columns of every row, in order, with ties going to the left.
entry: top_k
params: scores:array, k
best: O(n m log m)
tags: argsort, ranking
---
Each row of `scores` holds one visitor's score for every recipe. Return, for each row, the column numbers of the `k` highest scores, best first. When two scores tie, the lower column number comes first.

Return an `(n, k)` array of whole numbers.

## Starter
```python
import numpy as np

def top_k(scores, k):
    # Return the column numbers of the k best scores in every row, best first.
    pass
```

## Solution
```python
import numpy as np

def top_k(scores, k):
    # Sorting the negated scores puts the best first; a stable sort keeps ties in column order.
    return np.argsort(-scores, axis=1, kind="stable")[:, :k]
```

## Why
`argsort` returns positions instead of values, which is what you want when the position means something. It only sorts upwards, so negate the scores to put the largest first.

Reversing the result (`argsort(scores)[:, ::-1]`) looks like the same trick, but it reverses the ties too, so equal scores come out in the wrong order. Ties are common in real scores, and an order that changes from run to run makes bugs that are hard to repeat.

For a handful out of millions, sorting everything is wasteful. `np.argpartition` finds the top `k` in linear time, unsorted, and you then sort only those.

## Hints
- `np.argsort` gives positions, smallest value first.
- Negate the scores rather than reversing the result.
- `kind="stable"` keeps equal items in their original order.

## Cases
```python
rng = np.random.default_rng(5)
examples = [[[[0.1, 0.7, 0.2], [0.5, 0.5, 0.4]], 2]]
tests = [[rng.random((n, m)).round(2), k] for n, m, k in [(1, 1, 1), (5, 6, 3), (10, 10, 10)]] + [[rng.integers(0, 3, (8, 12)), 5]]
def check(f):
    S = rng.integers(0, 4, (30, 9)).astype(float)
    slow = [sorted(range(9), key=lambda j: (-row[j], j))[:4] for row in S]
    assert (f(S, 4) == np.array(slow)).all()
```
