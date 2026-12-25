---
title: The Best Straight Line, Exactly
topic: algebra
difficulty: Medium
summary: Fit a linear model with an intercept by solving the normal equations.
entry: fit_line
params: X:array, y:array
best: O(nd^2)
tags: least squares, normal equations
reads: learning-systems/04-from-baseline-to-model
---
Find the weights that make the squared error of a linear model as small as possible. For least squares there is no need to search: setting the gradient to zero gives equations you can solve,

$$X^\top X \, w = X^\top y$$

First add a column of ones to the **front** of `X`, so the model has an intercept. Return `d + 1` numbers: the intercept, then the weight of each column.

The columns are never copies of one another. You may use `np.linalg.solve`, but not `lstsq` or `inv`.

## Starter
```python
import numpy as np

def fit_line(X, y):
    # Return [intercept, w1, ..., wd].
    pass
```

## Solution
```python
import numpy as np

def fit_line(X, y):
    A = np.column_stack([np.ones(len(X)), X])
    return np.linalg.solve(A.T @ A, A.T @ y)
```

## Why
The predictions $Aw$ can only reach points in the flat space spanned by the columns of $A$. The closest such point to $y$ is where the leftover error is at right angles to every column, which is $A^\top(y - Aw) = 0$. That is the normal equation, and it is geometry rather than calculus.

`A.T @ A` is only `(d + 1, d + 1)`, however many rows there are, so a million rows and ten columns solve in a blink. When columns are nearly copies of each other this matrix is close to unsolvable; adding a little to its diagonal (ridge regression) or using a QR factorisation is the cure.

## Hints
- `np.column_stack([np.ones(n), X])` adds the intercept's column.
- The two sides are `A.T @ A` and `A.T @ y`.

## Cases
```python
rng = np.random.default_rng(11)
examples = [[[[0], [1], [2]], [1, 3, 5]], [[[1], [2], [3], [4]], [2, 2, 4, 4]]]
def make(n, d):
    X = rng.normal(size=(n, d)).round(3)
    return [X, (X @ np.arange(1, d + 1) + 2 + rng.normal(size=n) * 0.3).round(3)]
tests = [make(5, 1), make(20, 3), make(60, 6), make(9, 8)]
def check(f):
    X, y = make(30, 4)
    assert np.allclose(f(X, y), np.linalg.lstsq(np.column_stack([np.ones(30), X]), y, rcond=None)[0])
```
