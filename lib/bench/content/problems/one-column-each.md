---
title: A Column for Every Kind
topic: arrays
difficulty: Easy
summary: Turn labels into one-hot rows with a single indexing step.
entry: one_hot
params: labels:ints, kinds
best: O(nk)
tags: one-hot, indexing
---
A model cannot multiply the word "tulip". Give each kind its own column: a row has a 1 in the column of its own kind and 0 everywhere else.

`labels` holds `n` whole numbers from `0` to `kinds - 1`. Return an array of shape `(n, kinds)`. A label of `-1` means "unknown" and gives a row of zeros.

## Starter
```python
import numpy as np

def one_hot(labels, kinds):
    # Return an (n, kinds) array of zeros and ones.
    pass
```

## Solution
```python
import numpy as np

def one_hot(labels, kinds):
    out = np.zeros((len(labels), kinds))
    known = np.flatnonzero(labels >= 0)   # the rows that have a label
    out[known, labels[known]] = 1         # one (row, column) pair for each of them
    return out
```

## Why
Indexing with two lists of the same length picks pairs, not a rectangle: `out[[0, 1], [2, 0]]` is the two cells `(0, 2)` and `(1, 0)`. That is what makes the assignment a single step.

The unknown labels need care. Without the filter, `-1` would quietly count from the end and mark the **last** column, which is a wrong answer that raises no error. Negative indices are handy until they are data.

## Hints
- Start from `np.zeros((n, kinds))` and set the right cells.
- `out[rows, columns] = 1` sets one cell for each pair.
- What does index `-1` mean to NumPy? Leave those rows out.

## Cases
```python
rng = np.random.default_rng(3)
examples = [[[2, 0, 1], 3], [[0, -1], 2]]
tests = [[rng.integers(-1, k, size=n), k] for n, k in [(1, 1), (5, 4), (40, 7), (12, 2)]]
```
