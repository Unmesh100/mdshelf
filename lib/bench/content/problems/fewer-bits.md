---
title: Fewer Bits, Nearly the Same Answer
topic: language
difficulty: Medium
summary: Store weights as small integers with a scale for each row, and measure the damage.
entry: quantise
params: W:array, bits
best: O(nd)
tags: quantisation, inference
reads: generative-systems/08-fast-enough-and-affordable
---
A 7-billion-weight model takes 28 GB at 32 bits each. Stored as 4-bit integers it fits in under 4 GB, if the answers survive.

Use symmetric quantisation with one scale for each row of `W`:

1. The largest integer is $m = 2^{\text{bits} - 1} - 1$ (for 8 bits, 127).
2. A row's scale is its largest absolute value divided by $m$. For a row of zeros, use 1.
3. Divide by the scale, round to the nearest whole number (NumPy's `round`), and keep it between $-m$ and $m$.

Return `[integers, scales, error]`, where `error` is the root mean squared difference between `W` and the integers multiplied back by their scales.

## Starter
```python
import numpy as np

def quantise(W, bits):
    # Return [integer table, one scale for each row, root mean squared error].
    pass
```

## Solution
```python
import numpy as np

def quantise(W, bits):
    m = 2 ** (bits - 1) - 1
    scale = np.abs(W).max(axis=1) / m
    scale = np.where(scale == 0, 1.0, scale)
    q = np.clip(np.round(W / scale[:, None]), -m, m).astype(int)
    error = np.sqrt(((q * scale[:, None] - W) ** 2).mean())
    return [q, scale, error]
```

## Why
Rounding moves a weight by at most half a step, and a step is the row's largest weight over $m$. So one unusually large weight makes the steps coarse for its entire row. Giving each row its own scale keeps the damage in that row; one scale for the whole table would spread it everywhere.

Each bit you remove doubles the step and with it the error. Going from 16 bits to 8 is nearly free for most models, 4 needs care, and below that the model usually has to be trained with the rounding in place.

The speed comes from memory. When a model writes one token at a time, it spends most of its time fetching weights, and a quarter of the bytes arrive in a quarter of the time.

## Hints
- `np.abs(W).max(axis=1)` finds each row's largest size.
- `scale[:, None]` lines the scales up with the rows.

## Cases
```python
rng = np.random.default_rng(71)
examples = [[[[1, -0.5, 0.26], [0, 0, 0]], 4]]
tests = [[rng.normal(size=(n, d)).round(4), b] for n, d, b in [(2, 3, 8), (6, 10, 4), (5, 5, 2), (1, 20, 6)]]
```
