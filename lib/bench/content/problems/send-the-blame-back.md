---
title: Send the Blame Back
topic: networks
difficulty: Hard
summary: Write the forward and backward pass of a two-layer network by hand.
entry: loss_and_grads
params: X:array, y:array, W1:array, b1:array, W2:array, b2:array
best: O(n d h)
tags: backpropagation, chain rule, relu
---
A small network predicts one number for each row:

$$H = \max(0,\; X W_1 + b_1), \qquad \hat y = H W_2 + b_2, \qquad L = \frac{1}{n} \sum_i (\hat y_i - y_i)^2$$

The shapes are `X (n, d)`, `y (n,)`, `W1 (d, h)`, `b1 (h,)`, `W2 (h, 1)` and `b2 (1,)`.

Return `[L, dW1, db1, dW2, db2]`, where each gradient has the shape of the thing it belongs to. The slope of $\max(0, z)$ at exactly $z = 0$ counts as 0.

## Starter
```python
import numpy as np

def loss_and_grads(X, y, W1, b1, W2, b2):
    # Return [loss, dW1, db1, dW2, db2].
    pass
```

## Solution
```python
import numpy as np

def loss_and_grads(X, y, W1, b1, W2, b2):
    n = len(X)
    Z = X @ W1 + b1                    # forward: keep what backward will need
    H = np.maximum(Z, 0)
    pred = (H @ W2 + b2)[:, 0]
    loss = ((pred - y) ** 2).mean()

    dpred = (2 * (pred - y) / n)[:, None]   # (n, 1): the blame at the output
    dW2 = H.T @ dpred
    db2 = dpred.sum(axis=0)
    dH = dpred @ W2.T                       # passed back through W2
    dZ = dH * (Z > 0)                       # units that were off pass nothing on
    dW1 = X.T @ dZ
    db1 = dZ.sum(axis=0)
    return [loss, dW1, db1, dW2, db2]
```

## Why
Backpropagation is the chain rule done in a thrifty order. Each layer receives one array, the gradient with respect to its *output*, and turns it into gradients for its weights and for its *input*. That last one is the message to the layer before.

For a linear layer both follow the shapes. `dW2` must be `(h, 1)`, and the only way to make that from `H (n, h)` and `dpred (n, 1)` is `H.T @ dpred`. Shapes will not catch every mistake, but they catch most.

A bias is added to every row, so its gradient is the sum over the rows. A ReLU unit that was off in the forward pass had no effect on the answer, so it gets no blame. If it is off for every row, it learns nothing, which is how units "die".

The backward pass costs about as much as the forward one, however many weights there are. Nudging each weight and measuring would cost one forward pass *for each weight*.

## Hints
- Start at the end: the loss's slope with respect to `pred` is `2 * (pred - y) / n`.
- For `out = H @ W`, the gradients are `H.T @ dout` for `W` and `dout @ W.T` for `H`.
- Multiply by `(Z > 0)` to go back through the ReLU.

## Cases
```python
rng = np.random.default_rng(52)
def net(n, d, h):
    r = lambda *s: rng.normal(size=s).round(2)
    return [r(n, d), r(n), r(d, h), r(h), r(h, 1), r(1)]
examples = [[[[1, 2]], [1], [[1, 0], [0, -1]], [0, 0], [[2], [3]], [0]]]
tests = [net(1, 1, 1), net(4, 3, 5), net(10, 6, 4)]
def check(f):
    a = net(6, 3, 4); g = f(*a)
    for k in range(2, 6):
        for i in np.ndindex(a[k].shape):
            up, down = [x.copy() for x in a], [x.copy() for x in a]
            up[k][i] += 1e-6; down[k][i] -= 1e-6
            assert abs((f(*up)[0] - f(*down)[0]) / 2e-6 - g[k - 1][i]) < 1e-5
```
