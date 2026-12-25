---
title: Keep the Loudest
topic: networks
difficulty: Medium
summary: Shrink a feature map with max pooling and send the gradient back to the winners.
entry: max_pool
params: x:array, size, grad:array
best: O(hw)
tags: pooling, backward pass
---
Max pooling cuts a picture into tiles of `size` by `size` and keeps the largest value in each. The picture shrinks, and small shifts stop mattering.

`x` has shape `(h, w)`, and both sides divide evenly by `size`. `grad` is the gradient with respect to the pooled output. On the way back, each tile's gradient goes to the cell that won, and the others get 0. If several cells tie, the first wins, reading row by row.

Return `[pooled, dx]`, where `dx` has the shape of `x`.

## Starter
```python
import numpy as np

def max_pool(x, size, grad):
    # Return [pooled output, gradient with respect to x].
    pass
```

## Solution
```python
import numpy as np

def max_pool(x, size, grad):
    h, w = x.shape[0] // size, x.shape[1] // size
    # (h, size, w, size) -> (h, w, size, size) -> one flat row for each tile
    tiles = x.reshape(h, size, w, size).swapaxes(1, 2).reshape(h, w, size * size)
    winner = tiles.argmax(axis=2)
    back = np.zeros_like(tiles)
    np.put_along_axis(back, winner[:, :, None], grad[:, :, None], axis=2)
    dx = back.reshape(h, w, size, size).swapaxes(1, 2).reshape(x.shape)
    return [tiles.max(axis=2), dx]
```

## Why
Only the winning cell affected the output, so only it deserves the gradient. Nudge a loser by a little and nothing changes.

The reshape is worth drawing once. Splitting each side into (which tile, where inside it) gives four axes, and swapping the middle two puts each tile's cells next to one another. The same trick, the other way round, cuts a picture into the patches that a vision transformer reads.

## Hints
- `x.reshape(h, size, w, size)` separates tiles from positions inside them.
- `argmax` returns the first of several equal values.
- Undo the reshapes in the opposite order for the gradient.

## Cases
```python
rng = np.random.default_rng(58)
examples = [[[[1, 5, 2, 0], [3, 4, 8, 1]], 2, [[10, 20]]], [[[7, 7], [7, 7]], 2, [[1]]]]
tests = [[rng.integers(-9, 9, (h * s, w * s)), s, rng.normal(size=(h, w)).round(2)] for h, w, s in [(1, 1, 1), (3, 2, 2), (2, 4, 3), (5, 5, 1)]]
```
