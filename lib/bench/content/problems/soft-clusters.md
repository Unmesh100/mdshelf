---
title: A Little of Each
topic: tables
difficulty: Hard
summary: Take one step of the EM algorithm for a mixture of bell curves.
entry: em_step
params: x:array, share:array, mean:array, var:array
best: O(nk)
tags: gaussian mixture, em
---
The heights of a mixed group of ponies and horses make two overlapping humps. K-means would force each animal into one group. A Gaussian mixture says instead "70% likely a pony".

Do one round of expectation–maximisation on one-dimensional data:

1. **E step.** For each value and each group, multiply the group's `share` by its normal density at that value, then scale each row to add up to 1. These are the responsibilities $r_{ik}$.
2. **M step.** Let $N_k = \sum_i r_{ik}$. The new share is $N_k / n$, the new mean is the average of $x$ weighted by $r_{ik}$, and the new variance is the weighted average of $(x_i - \text{new mean}_k)^2$, plus `1e-6`.

Return `[share, mean, var, loglik]`, where `loglik` is the total log-likelihood of the data under the parameters you were **given**.

## Starter
```python
import numpy as np

def em_step(x, share, mean, var):
    # Return [new share, new mean, new variance, log-likelihood of the old parameters].
    pass
```

## Solution
```python
import numpy as np

def em_step(x, share, mean, var):
    gap = x[:, None] - mean[None, :]                                        # (n, k)
    density = np.exp(-gap ** 2 / (2 * var)) / np.sqrt(2 * np.pi * var)
    joint = share * density
    total = joint.sum(axis=1, keepdims=True)
    r = joint / total                                                       # who is responsible for each value
    size = r.sum(axis=0)
    new_mean = (r * x[:, None]).sum(axis=0) / size
    new_var = (r * (x[:, None] - new_mean) ** 2).sum(axis=0) / size + 1e-6
    return [size / len(x), new_mean, new_var, np.log(total).sum()]
```

## Why
If you knew which animal was which, the averages would be easy. If you knew the averages, guessing the animals would be easy. EM starts with a guess at one and takes turns, and each round can only raise the likelihood (the tiny `1e-6` aside).

K-means is the same dance with the softness removed: give every group the same shrinking variance and the responsibilities harden into 0s and 1s.

The `1e-6` is a safety net. A group that closes in on a single value has a variance heading for 0 and a likelihood heading for infinity, which is a perfect score for a useless answer.

## Hints
- `x[:, None] - mean[None, :]` is the table of gaps.
- The row totals before scaling are the likelihoods of the values.
- Use the *new* means when you work out the new variances.

## Cases
```python
rng = np.random.default_rng(33)
def data(n, ms):
    return np.concatenate([rng.normal(m, 1.2, n) for m in ms]).round(2)
examples = [[[0, 1, 9, 10], [0.5, 0.5], [1, 8], [4, 4]]]
tests = [[data(5, [0, 4]), [0.3, 0.7], [0, 3], [1, 2]], [data(12, [-4, 0, 5]), [0.2, 0.5, 0.3], [-3, 0, 3], [2, 2, 2]], [data(10, [2]), [1.0], [0], [9]]]
def check(f):
    x = data(80, [0, 6]); p = [np.array([0.5, 0.5]), np.array([1.0, 2.0]), np.array([3.0, 3.0])]; last = -np.inf
    for _ in range(40):
        *p, ll = f(x, *p)
        assert ll >= last - 1e-6; last = ll
    assert np.allclose(sorted(p[1]), [0, 6], atol=0.5)
```
