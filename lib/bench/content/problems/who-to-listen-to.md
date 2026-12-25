---
title: Who to Listen To
topic: language
difficulty: Medium
summary: Write scaled dot-product attention with a mask.
entry: attention
params: Q:array, K:array, V:array, mask
best: O(n m d)
tags: attention, transformer, softmax
reads: generative-systems/01-one-token-at-a-time
---
Each word asks a question (its query), every word offers a label (its key), and the better they match, the more of that word's content (its value) is taken:

$$\text{out} = \text{softmax}\!\left(\frac{Q K^\top}{\sqrt{d}}\right) V$$

`Q` is `(n, d)`, `K` is `(m, d)` and `V` is `(m, v)`. The softmax runs along each row.

`mask` is `None`, or an `(n, m)` table where a `0` means "this query may not look at this key". A masked pair must get a weight of exactly 0. Every query may look at one key at least.

Return `[out, weights]`.

## Starter
```python
import numpy as np

def attention(Q, K, V, mask):
    # Return [output (n, v), weights (n, m)].
    pass
```

## Solution
```python
import numpy as np

def attention(Q, K, V, mask):
    scores = Q @ K.T / np.sqrt(K.shape[1])
    if mask is not None:
        scores = np.where(np.array(mask) == 0, -np.inf, scores)   # exp(-inf) is exactly 0
    scores = scores - scores.max(axis=1, keepdims=True)
    weights = np.exp(scores)
    weights = weights / weights.sum(axis=1, keepdims=True)
    return [weights @ V, weights]
```

## Why
Each output row is a weighted average of the values, and the weights are decided afresh for every query. That is what "looking things up by meaning" amounts to.

The mask goes in **before** the softmax. Setting weights to 0 afterwards leaves rows that no longer add up to 1, and the hidden words still have an influence, through the total they were part of.

Dividing by $\sqrt{d}$ keeps the scores in a sensible range. The dot product of two random vectors with $d$ entries has a typical size of $\sqrt{d}$. Without the division, a wide model starts out with one weight near 1 and the rest near 0, where softmax is flat and there is almost no gradient to learn from.

## Hints
- `Q @ K.T` holds the match between every query and every key.
- Replace masked scores with minus infinity, then apply a stable softmax.
- Along which axis must the weights add up to 1?

## Cases
```python
rng = np.random.default_rng(61)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[[1, 0]], [[1, 0], [0, 1]], [[10], [20]], None], [[[1, 1], [1, 1]], [[1, 0], [5, 5]], [[1], [2]], [[1, 0], [1, 1]]]]
tests = [[r(3, 4), r(5, 4), r(5, 2), None], [r(6, 3), r(6, 3), r(6, 3), np.tril(np.ones((6, 6), int)).tolist()], [r(2, 8) * 40, r(4, 8), r(4, 1), [[0, 0, 1, 0], [1, 1, 0, 1]]]]
```
