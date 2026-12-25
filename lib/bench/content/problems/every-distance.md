---
title: Every Distance at Once
topic: arrays
difficulty: Medium
summary: Compute all distances between two sets of points without a loop, and without tiny negative numbers.
entry: distances
params: A:array, B:array
best: O(nmd)
tags: broadcasting, distance
---
A courier has `n` parcels and `m` lockers. Return the `(n, m)` table of straight-line distances, where entry `(i, j)` is the distance from `A[i]` to `B[j]`.

Do it without a Python loop. The expansion below turns the job into one matrix product, which is far quicker than building every difference:

$$\lVert a - b \rVert^2 = \lVert a \rVert^2 - 2\,a \cdot b + \lVert b \rVert^2$$

Rounding can push a squared distance slightly below zero when two points are the same. Make sure you never take the root of a negative number.

## Starter
```python
import numpy as np

def distances(A, B):
    # A is (n, d), B is (m, d). Return the (n, m) table of distances.
    pass
```

## Solution
```python
import numpy as np

def distances(A, B):
    a2 = (A ** 2).sum(axis=1)[:, None]   # (n, 1): one squared length for each row of A
    b2 = (B ** 2).sum(axis=1)[None, :]   # (1, m): one for each row of B
    squared = a2 - 2 * A @ B.T + b2      # the three terms, broadcast to (n, m)
    return np.sqrt(np.maximum(squared, 0))
```

## Why
`A @ B.T` holds every dot product, so after one matrix multiplication only two short sums are left. The shapes do the bookkeeping: `(n, 1)` and `(1, m)` broadcast against `(n, m)`.

The direct way, `A[:, None, :] - B[None, :, :]`, is also free of loops, but it builds an `(n, m, d)` block. For 10,000 points against 10,000 points with 100 features that is 80 GB. The expansion never holds more than `(n, m)`.

The price is precision. Subtracting two large, nearly equal numbers loses digits, so a distance that should be 0 can come out as `-1e-16`, and its root as `nan`. Clamping at zero is the usual cure.

## Hints
- `(A ** 2).sum(axis=1)[:, None]` has shape `(n, 1)`.
- `A @ B.T` holds the dot product of every pair.
- `np.maximum(x, 0)` clears small negatives before the root.

## Cases
```python
rng = np.random.default_rng(4)
examples = [[[[0, 0], [3, 4]], [[0, 0], [3, 0]]]]
tests = [[rng.normal(size=(n, d)).round(3), rng.normal(size=(m, d)).round(3)] for n, m, d in [(1, 1, 1), (4, 6, 2), (12, 9, 10)]]
P = (rng.normal(size=(8, 3)) * 100).round(1)
def check(f):
    A, B = rng.normal(size=(9, 4)), rng.normal(size=(5, 4))
    assert np.allclose(f(A, B), np.linalg.norm(A[:, None] - B[None], axis=2))
    assert not np.isnan(f(rng.normal(size=(200, 7)) * 1e3 + 1e4, rng.normal(size=(3, 7)))).any()
```
