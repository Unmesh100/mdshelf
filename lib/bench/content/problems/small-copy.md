---
title: A Good Copy with Fewer Numbers
topic: algebra
difficulty: Medium
summary: Squeeze a table with the SVD, keeping as few parts as the error allows.
entry: squeeze
params: A:array, tolerance:float
best: O(nm min(n,m))
tags: svd, low rank, compression
---
Any table is a sum of simple layers, each a column times a row. The singular value decomposition lists them in order of importance, and keeping the first few gives the best possible copy of that size.

Find the smallest rank `r`, at least 1, whose copy has a relative error of at most `tolerance`, where

$$\text{error} = \frac{\lVert A - A_r \rVert_F}{\lVert A \rVert_F}$$

and $\lVert \cdot \rVert_F$ is the square root of the sum of the squares of all the entries. Return `[r, copy]`.

## Starter
```python
import numpy as np

def squeeze(A, tolerance):
    # Return [smallest rank that is good enough, the copy].
    pass
```

## Solution
```python
import numpy as np

def squeeze(A, tolerance):
    U, s, Vt = np.linalg.svd(A, full_matrices=False)
    energy = s ** 2
    # lost[r - 1] is the squared error left after keeping r layers.
    lost = np.maximum(energy.sum() - np.cumsum(energy), 0)
    error = np.sqrt(lost / energy.sum())
    r = int(np.argmax(error <= tolerance + 1e-12)) + 1
    return [r, (U[:, :r] * s[:r]) @ Vt[:r]]
```

## Why
You never need to build a copy to know its error. The layers are perpendicular to one another, so the squared error is just the sum of the squares of the singular values you threw away. One decomposition answers the question for every rank at once.

An `(n, m)` table takes `nm` numbers; a rank-`r` copy takes `r(n + m)`. For a 1,000 by 1,000 layer of a neural network at rank 8 that is 16,000 instead of a million, which is the idea behind LoRA.

## Hints
- `U * s` scales each column of `U` by its singular value.
- The squared error of a rank-`r` copy is the sum of the later singular values, squared.
- `np.argmax` on an array of booleans finds the first `True`.

## Cases
```python
rng = np.random.default_rng(14)
def low(n, m, r, noise):
    return (rng.normal(size=(n, r)) @ rng.normal(size=(r, m)) + noise * rng.normal(size=(n, m))).round(3)
examples = [[[[1, 2], [2, 4]], 0.01], [[[3, 0], [0, 1]], 0.4]]
tests = [[low(6, 5, 2, 0.05), 0.1], [low(12, 8, 3, 0.2), 0.05], [low(10, 10, 1, 0.01), 0.5], [low(5, 9, 5, 0.1), 0.0]]
def check(f):
    A = low(15, 9, 4, 0.3); r, B = f(A, 0.2)
    assert np.linalg.norm(A - B) / np.linalg.norm(A) <= 0.2 and np.linalg.matrix_rank(B) == r
```
