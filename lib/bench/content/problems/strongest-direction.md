---
title: The Direction That Grows
topic: algebra
difficulty: Medium
summary: Find a matrix's leading eigenvector by multiplying again and again.
entry: power_iteration
params: A:array, start:array, steps
best: O(steps n^2)
tags: eigenvector, power iteration
---
Multiply almost any vector by the same matrix again and again, and it turns towards one direction: the eigenvector whose eigenvalue is largest in size. Search engines once ranked pages this way.

Starting from `start`, do this `steps` times: multiply by `A`, then scale the result to length 1. Then estimate the eigenvalue with the Rayleigh quotient, $\lambda = v^\top A v$.

`A` is symmetric. An eigenvector may point either way, so return it with its **largest entry in size made positive** (the first one, if several tie). Return `[value, vector]`.

## Starter
```python
import numpy as np

def power_iteration(A, start, steps):
    # Return [eigenvalue, eigenvector].
    pass
```

## Solution
```python
import numpy as np

def power_iteration(A, start, steps):
    v = start / np.linalg.norm(start)
    for _ in range(steps):
        v = A @ v
        v = v / np.linalg.norm(v)         # without this the numbers run away
    value = v @ A @ v
    if v[np.argmax(np.abs(v))] < 0:       # one fixed way round, so answers can be compared
        v = -v
    return [value, v]
```

## Why
Write the starting vector as a mix of eigenvectors. Each multiplication scales every part by its own eigenvalue, so the part with the largest one gains on the others at every step. After $k$ steps the rest have shrunk by a factor of $(\lambda_2 / \lambda_1)^k$. When the two largest are close, it is slow.

Scaling to length 1 changes nothing about the direction and stops the numbers overflowing. The Rayleigh quotient is a very good estimate: if the vector is off by a little, the value is off by a little *squared*.

## Hints
- Multiply, then divide by the length, in a loop.
- With a unit vector, the eigenvalue is `v @ A @ v`.
- Flip the sign at the end if the largest entry in size is negative.

## Cases
```python
rng = np.random.default_rng(10)
def psd(n):
    Q, _ = np.linalg.qr(rng.normal(size=(n, n)))
    return ((Q * np.linspace(1, 3 * n, n)) @ Q.T)
def sym(n):
    M = psd(n).round(3)
    return (M + M.T) / 2
examples = [[[[2, 0], [0, 1]], [1, 1], 50], [[[2, 1], [1, 2]], [1, 0], 60]]
tests = [[sym(n), np.ones(n) + np.arange(n) / 10, k] for n, k in [(2, 5), (4, 80), (6, 200)]]
def check(f):
    A = sym(5)
    val, vec = f(A, np.arange(1.0, 6), 500)
    w, V = np.linalg.eigh(A)
    assert np.isclose(val, w[-1]) and np.isclose(abs(vec @ V[:, -1]), 1)
```
