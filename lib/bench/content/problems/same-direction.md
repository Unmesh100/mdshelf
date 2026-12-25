---
title: Pointing the Same Way
topic: arrays
difficulty: Easy
summary: Compare every query with every document by cosine similarity.
entry: cosine_table
params: Q:array, D:array
best: O(nmd)
tags: cosine, embeddings, search
reads: generative-systems/03-answers-from-documents
---
Two texts can mean the same thing when one is much longer. Cosine similarity ignores length and compares direction only:

$$\cos(q, d) = \frac{q \cdot d}{\lVert q \rVert \, \lVert d \rVert}$$

`Q` holds `n` query vectors and `D` holds `m` document vectors, one in each row. Return the `(n, m)` table of similarities. A vector of zeros has no direction, so its similarity to anything is 0.

## Starter
```python
import numpy as np

def cosine_table(Q, D):
    # Return the similarity of every query with every document.
    pass
```

## Solution
```python
import numpy as np

def cosine_table(Q, D):
    def unit(X):
        length = np.linalg.norm(X, axis=1, keepdims=True)
        return X / np.where(length == 0, 1.0, length)   # zeros stay zeros
    return unit(Q) @ unit(D).T
```

## Why
Scale every row to length 1 first and the formula collapses to a dot product, so the whole table is one matrix multiplication. This is how vector search works in practice: documents are scaled once, when they are stored, and each query costs one product.

`keepdims=True` keeps the lengths as an `(n, 1)` column instead of a flat `(n,)`. Without it, `X / length` would try to line lengths up with the *columns*, which fails, or worse, works by accident when `n` equals `d`.

## Hints
- Make every row length 1, then multiply.
- `keepdims=True` keeps the shape ready for division.

## Cases
```python
rng = np.random.default_rng(8)
examples = [[[[1, 0], [1, 1]], [[2, 0], [0, 5]]], [[[0, 0]], [[1, 2]]]]
tests = [[rng.normal(size=(n, d)).round(3), rng.normal(size=(m, d)).round(3)] for n, m, d in [(1, 1, 2), (3, 7, 5), (6, 6, 6)]] + [[np.vstack([np.zeros(3), np.ones(3)]), np.vstack([np.ones(3) * -2, np.zeros(3)])]]
```
