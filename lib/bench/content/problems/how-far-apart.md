---
title: How Wrong Is the Other Forecast?
topic: chance
difficulty: Medium
summary: Measure the gap between two distributions in bits, in both directions and in the middle.
entry: divergences
params: p:array, q:array
best: O(n)
tags: kl divergence, jensen-shannon, entropy
---
The weather truly follows `p`, and a forecaster believes `q`. The Kullback–Leibler divergence is the extra surprise, in bits, that comes from believing `q`:

$$D(p \,\Vert\, q) = \sum_i p_i \log_2 \frac{p_i}{q_i}$$

A term with $p_i = 0$ counts as 0. It is not symmetric, and it is infinite if `q` rules out something that happens. The Jensen–Shannon divergence fixes both by comparing each with the average $m = (p + q)/2$:

$$\text{JS} = \tfrac12 D(p \,\Vert\, m) + \tfrac12 D(q \,\Vert\, m)$$

Return `[D(p || q), D(q || p), JS]`. Where a divergence is infinite, return `-1` in its place.

## Starter
```python
import numpy as np

def divergences(p, q):
    # Return [D(p||q), D(q||p), Jensen-Shannon], in bits.
    pass
```

## Solution
```python
import numpy as np

def divergences(p, q):
    def kl(a, b):
        seen = a > 0                       # 0 log 0 counts as 0
        if (b[seen] == 0).any():
            return -1.0                    # b rules out something that happens
        return float((a[seen] * np.log2(a[seen] / b[seen])).sum())
    m = (p + q) / 2
    return [kl(p, q), kl(q, p), (kl(p, m) + kl(q, m)) / 2]
```

## Why
The direction carries meaning. Training a classifier with cross-entropy makes $D(\text{data} \,\Vert\, \text{model})$ small, which punishes a model that says "impossible" about something that then happens. The other direction punishes a model for putting weight where the data has none.

The middle one is always between 0 and 1 bit, and never infinite, because the average is above zero wherever either one is. That makes it a comfortable choice for a drift alarm, where a new category must not produce an infinity.

## Hints
- Select the entries where the first distribution is above zero before taking logs.
- Use the same helper three times.

## Cases
```python
rng = np.random.default_rng(25)
def dist(n, zero=0):
    x = rng.random(n) + 0.02
    x[:zero] = 0
    return x / x.sum()
examples = [[[0.5, 0.5], [0.9, 0.1]], [[1, 0], [0.5, 0.5]]]
tests = [[dist(3), dist(3)], [dist(10, 2), dist(10)], [dist(5), dist(5, 1)], [[0, 1], [1, 0]]]
```
