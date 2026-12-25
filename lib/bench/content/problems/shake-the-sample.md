---
title: Shake the Sample
topic: chance
difficulty: Medium
summary: Put a range around a median by resampling, with the draws handed to you.
entry: bootstrap_median
params: values:array, draws:ints, level:float
best: O(B n log n)
tags: bootstrap, confidence interval
---
You have the delivery times of a few dozen parcels and want the median, with an honest range. There is a neat formula for the mean's range, but not for the median's. The bootstrap needs none: pretend your sample is the whole world, draw new samples from it with replacement, and see how much the median moves.

`draws` is a `(B, n)` table of positions into `values`; each row is one resample. (It is given so that everyone gets the same answer.) Work out each resample's median, then return `[median, low, high]`: the median of the original values, and the percentiles that hold the middle `level` of the resampled medians. For `level = 0.9` those are the 5th and 95th percentiles, from `np.percentile`.

## Starter
```python
import numpy as np

def bootstrap_median(values, draws, level):
    # Return [median, low, high].
    pass
```

## Solution
```python
import numpy as np

def bootstrap_median(values, draws, level):
    medians = np.median(values[draws], axis=1)     # one median for each resample
    tail = 100 * (1 - level) / 2
    low, high = np.percentile(medians, [tail, 100 - tail])
    return [np.median(values), low, high]
```

## Why
The range you want describes how the median would vary if you collected the data again. You cannot do that, but resampling your sample is the next best thing: each resample leaves some parcels out and repeats others, which is roughly what a fresh sample would do.

It works for almost any number you can compute: a median, a ratio, a model's accuracy on a test set. That last use is worth making a habit. A test set of 200 rows usually cannot tell 84% from 86%, and the bootstrap shows it at once.

It cannot invent what the sample never saw. The largest value, for example, is always the largest value you already have.

## Hints
- `values[draws]` is a `(B, n)` table of resampled values.
- Half of what is left outside the level goes in each tail.

## Cases
```python
rng = np.random.default_rng(23)
examples = [[[3, 5, 9], [[0, 0, 1], [2, 2, 1], [0, 1, 2], [1, 1, 1]], 0.5]]
tests = [[(rng.exponential(30, n)).round(1), rng.integers(0, n, (B, n)), lv] for n, B, lv in [(5, 40, 0.9), (30, 100, 0.95), (12, 60, 0.8)]]
```
