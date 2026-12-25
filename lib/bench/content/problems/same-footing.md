---
title: Start Every Layer on the Same Footing
topic: networks
difficulty: Medium
summary: Normalise a layer by its batch in training and by running averages in use.
entry: batch_norm
params: x:array, gamma:array, beta:array, mean:array, var:array, momentum:float, training
best: O(nd)
tags: batch normalisation, running average
---
Batch normalisation gives every feature a mean of 0 and a spread of 1, then lets the network choose a scale `gamma` and a shift `beta` for it.

In training:

1. Work out each column's mean and variance over the batch (dividing by `n`).
2. Output $\gamma \cdot \dfrac{x - \text{mean}}{\sqrt{\text{var} + 10^{-5}}} + \beta$.
3. Update the running values: `new = (1 - momentum) * old + momentum * batch`. For the running variance use the **unbiased** batch variance (dividing by `n - 1`), as PyTorch does.

When `training` is false, use the running `mean` and `var` in place of the batch's, and leave them as they are.

Return `[output, running mean, running var]`. Training batches have at least two rows.

## Starter
```python
import numpy as np

def batch_norm(x, gamma, beta, mean, var, momentum, training):
    # Return [output, running mean, running variance].
    pass
```

## Solution
```python
import numpy as np

def batch_norm(x, gamma, beta, mean, var, momentum, training):
    if training:
        m, v = x.mean(axis=0), x.var(axis=0)
        mean = (1 - momentum) * mean + momentum * m
        var = (1 - momentum) * var + momentum * x.var(axis=0, ddof=1)
    else:
        m, v = mean, var
    out = gamma * (x - m) / np.sqrt(v + 1e-5) + beta
    return [out, mean, var]
```

## Why
As the early layers learn, the inputs of the later ones shift under them. Fixing each feature's mean and spread keeps every layer working in the same range, which allows larger steps.

At use time there may be only one row, and its answer should not depend on who else happens to be in the batch. So training keeps running averages for later. Two ways of running means two ways of going wrong: calling the model in training mode gives answers that depend on the batch, and quietly damages the averages too.

With tiny batches the batch's own mean is noise. That is why language models use layer normalisation, which looks along one row and never at its neighbours.

## Hints
- Columns are features, so statistics run over `axis=0`.
- Use the biased variance to normalise and the unbiased one for the running value.

## Cases
```python
rng = np.random.default_rng(56)
examples = [[[[1, 10], [3, 30]], [1, 1], [0, 0], [0, 0], [1, 1], 0.1, True], [[[4]], [2], [1], [2], [4], 0.1, False]]
def args(n, d, mom, t):
    r = lambda *s: rng.normal(size=s).round(2)
    return [r(n, d) * 4, r(d), r(d), r(d), np.abs(r(d)) + 0.5, mom, t]
tests = [args(2, 1, 0.1, True), args(16, 5, 0.3, True), args(1, 4, 0.1, False)]
```
