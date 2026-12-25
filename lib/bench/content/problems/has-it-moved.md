---
title: Has the World Moved?
topic: measuring
difficulty: Medium
summary: Raise a drift alarm with the population stability index, using bins from the old data.
entry: stability
params: old:array, new:array, bins
best: O(n log n)
tags: drift, psi, monitoring
reads: learning-systems/07-watching-for-drift
---
Your model was trained on last year's orders. Is this week like last year? The population stability index compares how the two fall into the same bins.

1. Cut the **old** values into `bins` groups of equal size, with edges at the inner quantiles, `np.quantile(old, [1/bins, 2/bins, ...])`.
2. Find the share of each data set in every bin. A value equal to an edge belongs to the bin above it.
3. Raise shares below `0.0001` to `0.0001`, so that an empty bin does not give an infinity.
4. Return $\sum_i (\text{new}_i - \text{old}_i) \ln(\text{new}_i / \text{old}_i)$.

## Starter
```python
import numpy as np

def stability(old, new, bins):
    # Return the population stability index.
    pass
```

## Solution
```python
import numpy as np

def stability(old, new, bins):
    edges = np.quantile(old, np.arange(1, bins) / bins)
    def shares(x):
        slot = np.searchsorted(edges, x, side="right")   # an edge belongs to the bin above it
        return np.maximum(np.bincount(slot, minlength=bins) / len(x), 1e-4)
    a, b = shares(old), shares(new)
    return ((b - a) * np.log(b / a)).sum()
```

## Why
The edges come from the old data only, because the old data is the yardstick. Using quantiles puts the same number of old rows in every bin, so no bin is nearly empty by design and each can notice a change.

The formula is the Kullback–Leibler divergence added up in both directions, so it does not matter which data set is called old, apart from the edges. A common rule of thumb reads below 0.1 as calm and above 0.25 as a real shift. Treat that as a starting point: with few rows the index is noisy, and with millions even harmless changes stand out.

Drift in the inputs is a question, not a verdict. The model may cope perfectly well. It is a reason to look, and to check fresh labels when they arrive.

## Hints
- `np.searchsorted(edges, x, side="right")` gives each value's bin.
- `np.maximum(share, 1e-4)` lifts the empty bins.

## Cases
```python
rng = np.random.default_rng(38)
examples = [[[1, 2, 3, 4], [1, 2, 3, 4], 2], [[1, 2, 3, 4], [3, 4, 5, 6], 2]]
tests = [[rng.normal(0, 1, 60).round(3), rng.normal(s, w, 50).round(3), b] for s, w, b in [(0, 1, 5), (1, 1, 10), (0, 3, 4)]]
```
