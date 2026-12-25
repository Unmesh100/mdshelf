---
title: This Answer, Please, Not That One
topic: language
difficulty: Medium
summary: Compute the DPO loss from the log-probabilities of a preferred and a rejected answer.
entry: dpo
params: chosen:array, rejected:array, ref_chosen:array, ref_rejected:array, beta:float
best: O(n)
tags: dpo, preference tuning, alignment
reads: generative-systems/05-teaching-a-model-your-way
---
People compared pairs of answers and marked the better one. Direct preference optimisation trains on the pairs without a separate reward model.

Each array holds one total log-probability for each pair: of the preferred and the rejected answer, under the model being trained and under the frozen original (`ref_`). For each pair, work out how much more the model has moved towards the good answer than towards the bad one:

$$m = \beta \left[ (\text{chosen} - \text{ref chosen}) - (\text{rejected} - \text{ref rejected}) \right]$$

The loss is the average of $-\ln \sigma(m)$, where $\sigma$ is the sigmoid. It must stay finite even when $m$ is $-1000$.

Return `[loss, accuracy, gradient]`: `accuracy` is the share of pairs with $m$ above 0, and `gradient` is the loss's gradient with respect to `chosen`.

## Starter
```python
import numpy as np

def dpo(chosen, rejected, ref_chosen, ref_rejected, beta):
    # Return [mean loss, share of pairs preferred correctly, gradient for chosen].
    pass
```

## Solution
```python
import numpy as np

def dpo(chosen, rejected, ref_chosen, ref_rejected, beta):
    m = beta * ((chosen - ref_chosen) - (rejected - ref_rejected))
    loss = np.logaddexp(0, -m).mean()                 # -log(sigmoid(m)), safely
    wrong = 1 / (1 + np.exp(np.clip(m, -500, 500)))   # how unconvinced the model still is
    return [loss, (m > 0).mean(), -beta * wrong / len(m)]
```

## Why
At the start the model equals the original, so every margin is 0, and the loss is $\ln 2$, about 0.69. If your first reading is anything else, there is a bug.

The original model is the anchor. Rewarding high probability alone would push the model towards whatever makes the preferred answers likely, sensible or not. Measuring the *change* keeps it near what it already knew, and `beta` says how tight the leash is.

The gradient fades as the margin grows, so pairs that are already settled stop pulling. The ones that matter are those the model still gets wrong.

Watch both log-probabilities as you train. The margin can widen because the good answer became likelier, or because both became less likely and the bad one fell faster. The second is common and not what most people hope for.

## Hints
- $-\ln \sigma(m) = \ln(1 + e^{-m})$, which is `np.logaddexp(0, -m)`.
- The slope of $-\ln\sigma(m)$ is $-(1 - \sigma(m))$.

## Cases
```python
rng = np.random.default_rng(73)
examples = [[[-10], [-12], [-10], [-12], 0.1], [[-10, -9], [-14, -8], [-11, -9], [-12, -9], 1]]
def args(n, s, b):
    r = lambda: (-20 + rng.normal(size=n) * s).round(2)
    return [r(), r(), r(), r(), b]
tests = [args(4, 3, 0.1), args(12, 5, 0.5), args(3, 2000, 1.0)]
def check(f):
    a = args(5, 2, 0.3); g = f(*a)[2]
    for i in range(5):
        u, d = a[0].copy(), a[0].copy(); u[i] += 1e-5; d[i] -= 1e-5
        assert abs((f(u, *a[1:])[0] - f(d, *a[1:])[0]) / 2e-5 - g[i]) < 1e-7
```
