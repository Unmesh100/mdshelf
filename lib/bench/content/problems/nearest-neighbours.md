---
title: Ask the Neighbours
topic: tables
difficulty: Easy
summary: Classify new points by a vote of the k nearest known ones.
entry: knn
params: X:array, y:ints, new:array, k
best: O(nmd)
tags: k-nearest neighbours, voting
reads: learning-systems/04-from-baseline-to-model
---
The simplest model learns nothing at all. It keeps the training rows, and to label a new point it asks the `k` nearest ones to vote.

For each row of `new`, find the `k` rows of `X` at the smallest straight-line distance and return the most common label among them. If neighbours tie on distance, take the lower row number. If labels tie on votes, take the lower label.

## Starter
```python
import numpy as np

def knn(X, y, new, k):
    # Return one label for each row of new.
    pass
```

## Solution
```python
import numpy as np

def knn(X, y, new, k):
    squared = ((new[:, None, :] - X[None, :, :]) ** 2).sum(axis=2)   # (m, n)
    nearest = np.argsort(squared, axis=1, kind="stable")[:, :k]
    # bincount counts the votes; argmax returns the first, and so the lowest, winner.
    return np.array([np.bincount(row).argmax() for row in y[nearest]])
```

## Why
The square root never changes the order, so leave it out.

`k` sets how smooth the model is. With `k = 1` every training point rules its own patch, mistakes included. With `k = n` everyone gets the most common label. The best value lies between, and validation data finds it.

The method leans completely on distance. Columns on larger scales dominate, so standardise first. And as columns are added, distances even out until the "nearest" neighbour is hardly nearer than any other, which is why this works on ten good features and fails on a thousand poor ones.

## Hints
- Compare squared distances; the root does not change who is nearest.
- `y[nearest]` is a table of the neighbours' labels.
- `np.bincount(votes).argmax()` picks the lowest label on a tie.

## Cases
```python
rng = np.random.default_rng(27)
examples = [[[[0, 0], [1, 0], [5, 5], [6, 5]], [0, 0, 1, 1], [[0, 1], [5, 4]], 3]]
tests = [[rng.normal(size=(n, d)).round(2), rng.integers(0, c, n), rng.normal(size=(m, d)).round(2), k] for n, d, m, c, k in [(5, 1, 3, 2, 1), (30, 3, 10, 3, 5), (12, 2, 6, 4, 12)]] + [[rng.integers(0, 3, (20, 2)), rng.integers(0, 3, 20), rng.integers(0, 3, (8, 2)), 4]]
```
