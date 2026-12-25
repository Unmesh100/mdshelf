---
title: When It Says 80%, Is It Right 80% of the Time?
topic: measuring
difficulty: Medium
summary: Measure calibration by comparing promised and actual rates in bins.
entry: calibration_error
params: p:array, truth:ints, bins
best: O(n)
tags: calibration, ece
reads: learning-systems/05-measuring-what-matters
---
A forecaster who says "80% chance of rain" should see rain on about four such days in five. To check a model, sort its predictions into `bins` equal slices of the range from 0 to 1. In each slice, compare the average prediction with the share of rows that turned out true.

The expected calibration error is the average size of that gap, weighted by how many rows fall in each slice. Slice `i` holds predictions from `i / bins` up to but not including `(i + 1) / bins`, and the last one also includes 1. Empty slices are skipped.

Return `[error, worst]`, where `worst` is the largest gap in any slice.

## Starter
```python
import numpy as np

def calibration_error(p, truth, bins):
    # Return [expected calibration error, largest gap].
    pass
```

## Solution
```python
import numpy as np

def calibration_error(p, truth, bins):
    slot = np.minimum((p * bins).astype(int), bins - 1)   # 1.0 belongs to the last slice
    size = np.bincount(slot, minlength=bins)
    said = np.bincount(slot, weights=p, minlength=bins)
    was = np.bincount(slot, weights=truth, minlength=bins)
    used = size > 0
    gap = np.abs(said[used] - was[used]) / size[used]
    return [(gap * size[used]).sum() / len(p), gap.max()]
```

## Why
Calibration matters whenever the number itself is used: to work out an expected cost, to combine two models, or to tell a person how sure you are. A model can rank perfectly and still be badly calibrated, and modern neural networks are often overconfident in just this way.

`np.bincount` with `weights` adds values up by group, which turns three loops into three lines.

The error depends on the bins. Few slices average real problems away, while many leave a handful of rows in each and measure noise. Always look at the curve as well as the number.

## Hints
- `(p * bins).astype(int)` gives the slice. What does it give for `p = 1`?
- `np.bincount(slot, weights=p)` adds up the predictions in each slice.

## Cases
```python
rng = np.random.default_rng(37)
examples = [[[0.1, 0.3, 0.8, 1.0], [0, 1, 1, 1], 2]]
def data(n):
    p = rng.random(n).round(3)
    return [np.where(np.isclose(p * 40, np.round(p * 40)), p + 0.0007, p).round(4), (rng.random(n) < p ** 1.5).astype(int)]
tests = [data(10) + [4], data(80) + [10], data(60) + [1], [[1.0, 0.0], [1, 0], 5]]
```
