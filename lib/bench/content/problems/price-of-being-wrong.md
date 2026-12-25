---
title: The Price of Being Wrong
topic: networks
difficulty: Medium
summary: Compute cross-entropy from raw scores, with label smoothing, and its gradient.
entry: cross_entropy
params: logits:array, target:ints, smoothing:float
best: O(nk)
tags: cross-entropy, label smoothing, gradient
---
A classifier with `k` classes is charged $-\sum_j t_j \log p_j$ for each row, where $p$ is the softmax of its scores and $t$ is the target.

With label smoothing $\varepsilon$, the target is not a pure 1 and 0s. Every class gets $\varepsilon / k$, and the right one gets an extra $1 - \varepsilon$.

Return `[loss, gradient]`: the average loss over the `n` rows, and its gradient with respect to `logits`, an `(n, k)` array. Work with log-probabilities so that a very wrong, very confident row does not give infinity.

## Starter
```python
import numpy as np

def cross_entropy(logits, target, smoothing):
    # Return [mean loss, gradient with respect to the logits].
    pass
```

## Solution
```python
import numpy as np

def cross_entropy(logits, target, smoothing):
    n, k = logits.shape
    z = logits - logits.max(axis=1, keepdims=True)
    log_p = z - np.log(np.exp(z).sum(axis=1, keepdims=True))   # never take the log of a rounded zero
    t = np.full((n, k), smoothing / k)
    t[np.arange(n), target] += 1 - smoothing
    loss = -(t * log_p).sum() / n
    return [loss, (np.exp(log_p) - t) / n]                     # predicted minus wanted
```

## Why
The gradient is *what the model said minus what it should have said*. Each score is pushed down by the probability the model gave it and up by the probability it deserved. When they agree, the gradient is zero and learning stops by itself.

Computing `log(softmax(x))` in two steps loses information: a probability of $10^{-400}$ rounds to 0, whose log is minus infinity. Staying in logs keeps it at about $-921$, a large but usable number.

Smoothing stops the model from chasing certainty. With pure 1s and 0s the loss always falls a little if the scores grow, so they grow for ever. With a target of 0.9 there is a best score, and it is finite.

## Hints
- `log_p = z - log(sum(exp(z)))` after shifting `z` by its row maximum.
- The gradient for one row is `p - t`.
- Divide by `n`, since the loss is an average.

## Cases
```python
rng = np.random.default_rng(51)
examples = [[[[2, 0], [0, 0]], [0, 1], 0], [[[0, 1000]], [0], 0]]
tests = [[rng.normal(size=(n, k)).round(2) * s, rng.integers(0, k, n), e] for n, k, s, e in [(1, 2, 1, 0.0), (5, 4, 2, 0.1), (10, 6, 50, 0.2)]]
def check(f):
    L, t = rng.normal(size=(3, 4)), np.array([1, 0, 3]); _, g = f(L, t, 0.1); num = np.zeros_like(L)
    for i in np.ndindex(L.shape):
        d = np.zeros_like(L); d[i] = 1e-5
        num[i] = (f(L + d, t, 0.1)[0] - f(L - d, t, 0.1)[0]) / 2e-5
    assert np.allclose(g, num, atol=1e-7)
```
