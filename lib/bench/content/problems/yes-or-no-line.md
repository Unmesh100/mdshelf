---
title: Learning a Yes or No
topic: tables
difficulty: Medium
summary: Train logistic regression with gradient descent and an L2 penalty that spares the intercept.
entry: train_logistic
params: X:array, y:array, rate:float, penalty:float, steps
best: O(steps n d)
tags: logistic regression, gradient descent, regularisation
reads: learning-systems/04-from-baseline-to-model
---
Will this parcel arrive late? Logistic regression turns a weighted sum into a chance between 0 and 1:

$$p_i = \sigma(x_i \cdot w + b), \qquad \sigma(z) = \frac{1}{1 + e^{-z}}$$

Start with all weights and the intercept at zero. In each step, work out both gradients from the **same** predictions, then update:

$$\nabla_w = \frac{1}{n} X^\top (p - y) + \lambda w \qquad \nabla_b = \frac{1}{n} \sum_i (p_i - y_i)$$

where $\lambda$ is `penalty`. The intercept is not penalised. Return `[w, b]` after `steps` steps with step size `rate`.

## Starter
```python
import numpy as np

def train_logistic(X, y, rate, penalty, steps):
    # Return [weights, intercept].
    pass
```

## Solution
```python
import numpy as np

def train_logistic(X, y, rate, penalty, steps):
    n, d = X.shape
    w, b = np.zeros(d), 0.0
    for _ in range(steps):
        p = 1 / (1 + np.exp(-(X @ w + b)))
        error = p - y                                # how far each prediction is off
        w = w - rate * (X.T @ error / n + penalty * w)
        b = b - rate * error.mean()
    return [w, b]
```

## Why
The gradient has a plain meaning: average each feature over the mistakes. A feature that is high when the model says too little pushes its weight up.

It comes out this simple because the sigmoid and the log loss were made for each other. The sigmoid's slope, $p(1-p)$, cancels against the loss's, and only $p - y$ is left. With squared error the slope stays, and confident mistakes learn slowest of all.

Without a penalty, data that a line can separate perfectly drives the weights up for ever: sharper is always slightly better. The penalty settles that argument. The intercept is left out of it because it only says how common a "yes" is, and there is no reason to pull that towards one half.

## Hints
- `X.T @ error / n` is the gradient for all the weights at once.
- Use the same `error` for the weights and the intercept.

## Cases
```python
rng = np.random.default_rng(29)
def data(n, d):
    X = rng.normal(size=(n, d)).round(2)
    return X, (X @ np.arange(1, d + 1) - 0.5 + rng.normal(size=n) > 0).astype(int)
examples = [[[[0], [1], [2], [3]], [0, 0, 1, 1], 0.5, 0, 1]]
a, b, c = data(10, 2), data(50, 4), data(30, 3)
tests = [[*a, 0.1, 0.0, 20], [*b, 0.5, 0.01, 200], [*c, 1.0, 0.5, 50]]
def check(f):
    X, y = data(200, 2); w, b = f(X, y, 1.0, 0.0, 3000)
    p = 1 / (1 + np.exp(-(X @ w + b)))
    assert np.abs(X.T @ (p - y) / 200).max() < 1e-3
```
