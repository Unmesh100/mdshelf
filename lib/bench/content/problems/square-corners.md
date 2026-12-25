---
title: Make the Corners Square
topic: algebra
difficulty: Medium
summary: Turn any independent vectors into a perpendicular set of unit vectors.
entry: orthonormal
params: V:array
best: O(nd^2)
tags: gram-schmidt, projection, qr
---
A set of directions is easiest to work with when each is at right angles to the others and has length 1. The Gram–Schmidt method builds one from any set of independent vectors.

Take the **columns** of `V` from left to right. From each, remove the part that lies along every direction you have already kept, then scale what is left to length 1.

Return an array of the same shape. For accuracy, subtract each projection from what is left so far, not from the original column.

## Starter
```python
import numpy as np

def orthonormal(V):
    # V is (n, d) with independent columns. Return an (n, d) array with perpendicular unit columns.
    pass
```

## Solution
```python
import numpy as np

def orthonormal(V):
    Q = V.astype(float).copy()
    for j in range(Q.shape[1]):
        for i in range(j):
            Q[:, j] -= (Q[:, i] @ Q[:, j]) * Q[:, i]   # remove the part along direction i
        Q[:, j] /= np.linalg.norm(Q[:, j])
    return Q
```

## Why
The projection of $v$ on a unit vector $q$ is $(q \cdot v)\,q$. Take it away, and what is left is perpendicular to $q$. Do that for every earlier direction and the leftover is perpendicular to all of them.

Using the running leftover, instead of the original column, is called *modified* Gram–Schmidt. On paper the two are the same. In floating point the classic version lets small errors build up until the "perpendicular" vectors visibly lean, while the modified one corrects them as it goes.

Keep the numbers you subtracted and you have the QR factorisation, the standard tool for least squares.

## Hints
- With a unit vector `q`, the part of `v` along it is `(q @ v) * q`.
- Handle columns from left to right, and scale each before moving on.

## Cases
```python
rng = np.random.default_rng(12)
examples = [[[[1, 1], [0, 1]]], [[[3], [4]]]]
tests = [[(rng.normal(size=(n, d)) + np.eye(n, d) * 2).round(2)] for n, d in [(2, 2), (5, 3), (6, 6), (20, 4)]]
def check(f):
    V = rng.normal(size=(12, 7)); Q = f(V)
    assert np.allclose(Q.T @ Q, np.eye(7)) and np.allclose(Q @ (Q.T @ V), V)
```
