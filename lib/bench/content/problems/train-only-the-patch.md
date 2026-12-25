---
title: Train Only the Patch
topic: language
difficulty: Hard
summary: Work out the gradients of a LoRA layer and take a step, leaving the base layer frozen.
entry: lora_step
params: x:array, target:array, W:array, A:array, B:array, alpha:float, rate:float
best: O(n d m)
tags: lora, fine-tuning, gradient
---
Take one training step on the adapter from *A Thin Patch on a Big Layer*. The output is $y = xW + s\,(xA)B$ with $s = \alpha / r$, and the loss is the mean of the squared differences over **all** the entries of `y` and `target`.

Work out the gradients for `A` and `B` only, both from the starting values, and take one step of gradient descent with step size `rate`.

Return `[loss, new A, new B]`, with the loss measured before the step.

## Starter
```python
import numpy as np

def lora_step(x, target, W, A, B, alpha, rate):
    # Return [loss, new A, new B]. W must not change.
    pass
```

## Solution
```python
import numpy as np

def lora_step(x, target, W, A, B, alpha, rate):
    s = alpha / A.shape[1]
    middle = x @ A                                 # (n, r)
    y = x @ W + s * middle @ B
    loss = ((y - target) ** 2).mean()
    dy = 2 * (y - target) / y.size                 # (n, m)
    dB = s * middle.T @ dy
    dA = s * x.T @ (dy @ B.T)
    return [loss, A - rate * dA, B - rate * dB]
```

## Why
Two linear layers in a row, and each gradient is *its input, turned on its side, times the blame at its output*. For `B` the input is `x @ A`. For `A` the blame first travels back through `B`.

Look at the start of training, where `B` is all zeros. Then `dA` is zero, but `dB` is not, because `A` is random. So `B` moves first and `A` follows on the next step. Begin with both at zero and both gradients are zero for ever: a patch that never learns, with no error to tell you.

`W` appears in the forward pass and nowhere else, so its gradient is never worked out or stored.

## Hints
- `dy = 2 * (y - target) / y.size`, because the mean runs over every entry.
- Follow the shapes: `dB` is `(r, m)`, `dA` is `(d, r)`.
- Do not forget the factor `s` in both.

## Cases
```python
rng = np.random.default_rng(79)
r_ = lambda *s: rng.normal(size=s).round(2)
def args(n, d, m, r, a, lr):
    return [r_(n, d), r_(n, m), r_(d, m), r_(d, r), r_(r, m), a, lr]
examples = [[[[1, 1]], [[1]], [[0], [0]], [[1], [2]], [[0]], 1, 0.5]]
tests = [args(3, 4, 2, 1, 2.0, 0.1), args(6, 5, 7, 3, 6.0, 0.01), args(1, 2, 2, 2, 1.0, 1.0)]
def check(f):
    a = args(4, 3, 5, 2, 4.0, 1.0); L, A2, B2 = f(*a)
    for k, new in ((3, A2), (4, B2)):
        for i in np.ndindex(a[k].shape):
            u, d = [list(a) for _ in range(2)]; u[k] = a[k].copy(); d[k] = a[k].copy(); u[k][i] += 1e-6; d[k][i] -= 1e-6
            assert abs((f(*u)[0] - f(*d)[0]) / 2e-6 - (a[k] - new)[i]) < 1e-5
```
