---
title: Even Out Each Token
topic: language
difficulty: Easy
summary: Normalise every row on its own, in the original way and in the modern one.
entry: normalise
params: x:array, scale:array, shift:array, kind
best: O(nd)
tags: layer norm, rmsnorm
---
Language models normalise each token by itself, along its own `d` numbers, so a token's result never depends on the rest of the batch.

- `kind = "layer"`: subtract the row's mean, divide by $\sqrt{\text{variance} + 10^{-5}}$ (dividing by `d`), multiply by `scale` and add `shift`.
- `kind = "rms"`: divide by $\sqrt{\text{mean of squares} + 10^{-5}}$ and multiply by `scale`. There is no mean to subtract, and `shift` is ignored.

`x` is `(n, d)`; `scale` and `shift` are `(d,)`. Return the `(n, d)` result.

## Starter
```python
import numpy as np

def normalise(x, scale, shift, kind):
    # Return x normalised row by row.
    pass
```

## Solution
```python
import numpy as np

def normalise(x, scale, shift, kind):
    if kind == "rms":
        return x / np.sqrt((x ** 2).mean(axis=-1, keepdims=True) + 1e-5) * scale
    centred = x - x.mean(axis=-1, keepdims=True)
    return centred / np.sqrt((centred ** 2).mean(axis=-1, keepdims=True) + 1e-5) * scale + shift
```

## Why
The only difference from batch normalisation is the direction: along a row instead of down a column. That makes it the same in training and in use, and the same for one sentence or a thousand.

The simpler version came later. Experiments showed that the scaling did nearly all the good and the centring very little, so many recent models leave the centring out. It saves a little time in an operation that runs twice in every layer for every token.

The `1e-5` belongs *inside* the root. Outside it, a row of zeros would still be divided by something very small, and code ported from one framework to another can differ in just this spot.

## Hints
- Average along `axis=-1`, and keep the dimension.
- The variance is the mean of the squared, centred values.

## Cases
```python
rng = np.random.default_rng(63)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[[1, 2, 3]], [1, 1, 1], [0, 0, 0], "layer"], [[[3, 4]], [1, 1], [9, 9], "rms"]]
tests = [[r(n, d) * 6, r(d), r(d), k] for n, d, k in [(2, 4, "layer"), (5, 8, "rms"), (3, 2, "layer")]] + [[[[0, 0]], [1, 2], [3, 4], "layer"]]
```
