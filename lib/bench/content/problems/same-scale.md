---
title: Put Every Column on the Same Scale
topic: arrays
difficulty: Easy
summary: Standardise features with the training rows' mean and spread, and survive a constant column.
entry: standardise
params: train:array, test:array
best: O(nd)
tags: scaling, broadcasting, leakage
reads: learning-systems/03-features-without-leaks
---
A model for house prices sees floor area in square metres and age in years. The numbers live on different scales, so the bigger one shouts louder. Standardising fixes it: subtract each column's mean and divide by its standard deviation.

There are two rules:

1. The mean and standard deviation come from `train` **only**. Using the test rows would leak information the model will not have on the day.
2. A column that never changes in `train` has a standard deviation of 0. Divide it by 1 instead, so it becomes a column of zeros rather than a column of errors.

Use the population standard deviation (NumPy's default). Return the list `[train_scaled, test_scaled]`.

## Starter
```python
import numpy as np

def standardise(train, test):
    # Learn the scale from train, apply it to both.
    pass
```

## Solution
```python
import numpy as np

def standardise(train, test):
    mean = train.mean(axis=0)
    spread = train.std(axis=0)
    spread = np.where(spread == 0, 1.0, spread)  # a constant column is left at zero
    return [(train - mean) / spread, (test - mean) / spread]
```

## Why
`train.mean(axis=0)` has one number for each column. Subtracting it from an `(n, d)` array works because of **broadcasting**: NumPy lines shapes up from the right, sees `(n, d)` and `(d,)`, and repeats the short one down the rows without copying it.

The test rows will not have a mean of exactly 0 or a spread of exactly 1, and that is right. If they come out far from it, that is news: the new data does not look like the old data.

## Hints
- Averages over rows leave one number for each column: `axis=0`.
- `np.where(spread == 0, 1.0, spread)` swaps the zeros for ones.

## Cases
```python
rng = np.random.default_rng(2)
examples = [[[[50, 10], [70, 30]], [[60, 40]]], [[[5, 1], [5, 3]], [[7, 2]]]]
tests = [[(rng.normal(size=(n, d)) * 5 + 3).round(2), (rng.normal(size=(m, d)) * 5 + 3).round(2)] for n, m, d in [(3, 1, 1), (8, 4, 3), (30, 10, 5)]]
tests.append([np.column_stack([np.full(6, 2.0), np.arange(6)]), np.array([[9.0, 2.5]])])
def check(f):
    a, b = f(rng.normal(size=(40, 3)) * 9 + 4, np.zeros((1, 3)))
    assert np.allclose(a.mean(0), 0) and np.allclose(a.std(0), 1)
```
