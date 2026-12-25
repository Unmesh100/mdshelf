---
title: Fewer Columns, Most of the Story
topic: algebra
difficulty: Hard
summary: Reduce a table to its k main directions and report how much of the spread they keep.
entry: pca
params: X:array, k
best: O(nd^2)
tags: pca, svd, dimensionality reduction
---
A survey has forty questions, but the answers mostly move together. Principal component analysis finds the few directions along which people really differ.

1. Subtract each column's mean.
2. Take the singular value decomposition $X_c = U S V^\top$. The rows of $V^\top$ are the directions, strongest first.
3. Fix each direction's sign so that its **largest entry in size is positive** (the first one, if several tie).
4. Project the centred rows onto the first `k` directions.

Return `[Z, kept]`: `Z` has shape `(n, k)`, and `kept` is the share of the total variance that the `k` directions explain, between 0 and 1.

## Starter
```python
import numpy as np

def pca(X, k):
    # Return [projected rows, share of variance kept].
    pass
```

## Solution
```python
import numpy as np

def pca(X, k):
    centred = X - X.mean(axis=0)
    _, s, directions = np.linalg.svd(centred, full_matrices=False)
    directions = directions[:k]
    biggest = np.argmax(np.abs(directions), axis=1)
    signs = np.sign(directions[np.arange(k), biggest])
    directions = directions * signs[:, None]
    kept = (s[:k] ** 2).sum() / (s ** 2).sum()    # squared singular values are variances, up to a constant
    return [centred @ directions.T, kept]
```

## Why
The first direction is the line along which the points are most spread out; the second is the best one perpendicular to it, and so on. The same line is also the one that loses the least when you flatten the points onto it, because by Pythagoras spread kept plus error made is constant.

Centring matters. Without it the first direction mostly points from the origin to the middle of the cloud, which tells you where the data is and nothing about how it varies. Scaling often matters too: a column in millimetres beats the same column in metres.

Signs are arbitrary, so two correct programs can disagree. Fixing them by a rule is what makes results comparable between runs and machines.

## Hints
- Centre first. Then `np.linalg.svd(centred, full_matrices=False)`.
- Rows of the third output are the directions.
- Variance along each direction is proportional to its singular value squared.

## Cases
```python
rng = np.random.default_rng(13)
def cloud(n, d):
    basis = np.linalg.qr(rng.normal(size=(d, d)))[0]
    return ((rng.normal(size=(n, d)) * (2.0 ** -np.arange(d)) * 5) @ basis + rng.normal(size=d) * 3).round(3)
examples = [[[[1, 1], [2, 2], [3, 3]], 1], [[[2, 0], [0, 1], [-2, 0], [0, -1]], 1]]
tests = [[cloud(n, d), k] for n, d, k in [(6, 2, 2), (15, 4, 2), (30, 6, 3)]]
def check(f):
    X = cloud(40, 5); Z, kept = f(X, 2)
    w = np.linalg.eigvalsh(np.cov(X.T))[::-1]
    assert np.isclose(kept, w[:2].sum() / w.sum()) and np.allclose(Z.var(axis=0, ddof=1), w[:2])
```
