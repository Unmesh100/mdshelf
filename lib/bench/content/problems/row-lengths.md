---
title: How Long Is Each Row?
topic: arrays
difficulty: Easy
summary: Find the length of every row vector in a table, without a loop.
entry: row_lengths
params: X:array
best: O(nd)
tags: norm, axis
---
Each row of `X` is a vector: one parcel's displacement in metres, one word's embedding, one customer's features. Return the Euclidean length of every row.

$$\text{length}_i = \sqrt{\sum_j X_{ij}^2}$$

`X` has shape `(n, d)`. Return an array of shape `(n,)`. Do it in one line of array operations, with no loop over the rows.

## Starter
```python
import numpy as np

def row_lengths(X):
    # X has shape (n, d). Return n lengths.
    pass
```

## Solution
```python
import numpy as np

def row_lengths(X):
    return np.sqrt((X ** 2).sum(axis=1))  # square each entry, add along each row, take the root
```

## Why
`axis=1` means "make axis 1 disappear": the sum runs along the columns and leaves one number for each row. That single idea, naming the axis that vanishes, explains `sum`, `mean`, `max` and `argmax` on arrays of any shape.

NumPy also has `np.linalg.norm(X, axis=1)`, which does the same thing. Writing it out once is worth it, because the same three steps (square, add, root) turn up inside distances, cosine similarity, weight decay and gradient clipping.

## Hints
- Squaring an array squares every entry.
- `sum(axis=1)` adds along each row and leaves one number for each.

## Cases
```python
rng = np.random.default_rng(1)
examples = [[[[3, 4], [0, 0], [1, 1]]], [[[2, 3, 6]]]]
tests = [[rng.normal(size=(n, d)).round(3)] for n, d in [(1, 1), (4, 3), (10, 8), (50, 5)]] + [[np.zeros((3, 4))]]
def check(f):
    X = rng.normal(size=(20, 7))
    assert np.allclose(f(X), np.linalg.norm(X, axis=1))
```
