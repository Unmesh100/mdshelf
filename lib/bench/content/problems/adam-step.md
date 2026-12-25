---
title: A Step Size for Every Weight
topic: networks
difficulty: Medium
summary: Update weights with Adam, including the correction for its cold start and decoupled weight decay.
entry: adam
params: w:array, grads:array, rate:float, beta1:float, beta2:float, decay:float
best: O(td)
tags: adam, adamw, optimiser
---
Plain gradient descent uses one step size for every weight. Adam keeps two running averages for each weight and uses them to scale its step.

`grads` has one row of gradients for each step. With $m$ and $v$ starting at zero, step $t = 1, 2, \dots$ does:

$$m = \beta_1 m + (1 - \beta_1) g \qquad v = \beta_2 v + (1 - \beta_2) g^2$$
$$\hat m = \frac{m}{1 - \beta_1^t} \qquad \hat v = \frac{v}{1 - \beta_2^t} \qquad w = w - \text{rate} \cdot \left( \frac{\hat m}{\sqrt{\hat v} + 10^{-8}} + \text{decay} \cdot w \right)$$

The decay uses the weights as they were before the step (this is the "W" in AdamW). Return the weights after the last step.

## Starter
```python
import numpy as np

def adam(w, grads, rate, beta1, beta2, decay):
    # Apply one update for each row of grads. Return the final weights.
    pass
```

## Solution
```python
import numpy as np

def adam(w, grads, rate, beta1, beta2, decay):
    m = np.zeros_like(w)
    v = np.zeros_like(w)
    for t, g in enumerate(grads, start=1):
        m = beta1 * m + (1 - beta1) * g            # which way, lately
        v = beta2 * v + (1 - beta2) * g ** 2       # how big, lately
        m_hat = m / (1 - beta1 ** t)               # undo the pull of starting at zero
        v_hat = v / (1 - beta2 ** t)
        w = w - rate * (m_hat / (np.sqrt(v_hat) + 1e-8) + decay * w)
    return w
```

## Why
Dividing the average gradient by its typical size leaves a number of about 1 at most, so each weight moves by roughly `rate`, whether its gradients are in the thousands or the thousandths. When a gradient keeps changing sign, the average is small next to the size, and the step shrinks by itself.

Both averages start at 0, which is a bad guess, and with $\beta_2 = 0.999$ it takes hundreds of steps to wear off. After one step, $v$ is only a thousandth of $g^2$. Dividing by $1 - \beta^t$ fixes this exactly, and fades to nothing later on.

Decay is applied straight to the weights. Adding it to the gradient instead would send it through the scaling, and the weights with the largest gradients would be decayed the least.

## Hints
- `enumerate(grads, start=1)` gives the step number that the correction needs.
- Update both averages before correcting them.

## Cases
```python
rng = np.random.default_rng(53)
examples = [[[1, 1], [[0.5, -4]], 0.1, 0.9, 0.999, 0], [[1], [[1], [1], [-1]], 0.1, 0.9, 0.99, 0.1]]
tests = [[rng.normal(size=d).round(2), (rng.normal(size=(t, d)) * s).round(3), r, 0.9, 0.999, dec] for d, t, s, r, dec in [(1, 1, 1, 0.01, 0.0), (4, 20, 100, 0.05, 0.01), (6, 60, 0.01, 0.001, 0.1)]]
```
