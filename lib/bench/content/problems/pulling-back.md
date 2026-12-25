---
title: Hold the Weights Back
topic: tables
difficulty: Medium
summary: Solve ridge regression exactly for a whole list of penalties and pick one on held-out rows.
entry: ridge_search
params: X:array, y:array, X_val:array, y_val:array, penalties:array
best: O(nd^2 + p d^3)
tags: ridge regression, validation
reads: learning-systems/04-from-baseline-to-model
---
When two columns nearly copy each other, least squares may give one a weight of 900 and the other -899. Ridge regression adds a price for size, and the answer is still exact:

$$w = (X_c^\top X_c + \lambda I)^{-1} X_c^\top y_c, \qquad b = \bar y - \bar x \cdot w$$

Here $X_c$ and $y_c$ are the training data with their means removed, so the intercept $b$ is not penalised.

For each value in `penalties`, fit on the training rows and work out the mean squared error on the validation rows. Return `[best penalty, w, b]` for the lowest error, taking the earlier one on a tie.

## Starter
```python
import numpy as np

def ridge_search(X, y, X_val, y_val, penalties):
    # Return [best penalty, weights, intercept].
    pass
```

## Solution
```python
import numpy as np

def ridge_search(X, y, X_val, y_val, penalties):
    x_mean, y_mean = X.mean(axis=0), y.mean()
    A, b = X - x_mean, y - y_mean
    gram, target = A.T @ A, A.T @ b                    # these do not depend on the penalty
    best = None
    for lam in penalties:
        w = np.linalg.solve(gram + lam * np.eye(X.shape[1]), target)
        intercept = y_mean - x_mean @ w
        error = ((X_val @ w + intercept - y_val) ** 2).mean()
        if best is None or error < best[0]:
            best = (error, lam, w, intercept)
    return list(best[1:])
```

## Why
Adding $\lambda$ to the diagonal lifts every eigenvalue of $X^\top X$ by $\lambda$. The weak directions, where the data says little and the answer swings wildly, are damped most. The strong ones barely notice.

The training error always prefers no penalty, so it cannot choose for you. Held-out rows can. And because the expensive product is worked out once, trying fifty penalties costs little more than trying one.

Once the validation rows have picked the winner, their error flatters it slightly. For a number to report, keep a third set that has made no decisions.

## Hints
- Remove the means first; then put the intercept back with `y_mean - x_mean @ w`.
- `X.T @ X` is the same for every penalty.

## Cases
```python
rng = np.random.default_rng(30)
def data(n, m, d):
    w = rng.normal(size=d)
    X = rng.normal(size=(n + m, d)); X[:, -1] = X[:, 0] + rng.normal(size=n + m) * 0.05
    y = X @ w + 3 + rng.normal(size=n + m)
    X, y = X.round(3), y.round(3)
    return [X[:n], y[:n], X[n:], y[n:]]
examples = [[[[1], [2], [3]], [2, 4, 6], [[4]], [7], [0.0001, 1, 10]]]
tests = [data(8, 5, 2) + [[0.01, 0.1, 1, 10]], data(25, 15, 6) + [[0.001, 0.1, 3, 30, 300]], data(12, 30, 10) + [[1, 5, 25]]]
```
