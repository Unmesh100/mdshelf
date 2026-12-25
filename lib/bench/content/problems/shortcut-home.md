---
title: A Shortcut Past the Hard Part
topic: networks
difficulty: Hard
summary: Build a residual block, with a projection when the shapes change.
entry: residual_block
params: x:array, K1:array, K2:array, P:array, stride
best: O(hw k^2 c^2)
tags: residual connection, convolution
---
Very deep networks used to get *worse* with every extra layer, even on their own training data. The residual block fixed it: let the layers learn a correction, and add it to a copy of the input.

For `x` of shape `(c, h, w)`:

1. Convolve with `K1` (3 by 3, padding 1, the given `stride`), then apply ReLU.
2. Convolve with `K2` (3 by 3, padding 1, stride 1).
3. Take the shortcut. If `P` is `None` it is `x` itself. Otherwise convolve `x` with `P` (1 by 1, no padding, the given `stride`) so that the shapes match.
4. Add the two, then apply ReLU.

Kernels have shape `(filters, channels, k, k)`. Batch normalisation is left out to keep the block readable. Return the output.

## Starter
```python
import numpy as np

def residual_block(x, K1, K2, P, stride):
    # Return relu(conv(relu(conv(x))) + shortcut).
    pass
```

## Solution
```python
import numpy as np

def residual_block(x, K1, K2, P, stride):
    def conv(img, kernels, step, pad):
        img = np.pad(img, ((0, 0), (pad, pad), (pad, pad)))
        k = kernels.shape[2]
        # Every k-by-k window of the picture, without a loop: (c, h', w', k, k)
        win = np.lib.stride_tricks.sliding_window_view(img, (k, k), axis=(1, 2))[:, ::step, ::step]
        return np.einsum("fcab,chwab->fhw", kernels, win)

    out = np.maximum(conv(x, K1, stride, 1), 0)
    out = conv(out, K2, 1, 1)
    shortcut = x if P is None else conv(x, P, stride, 0)
    return np.maximum(out + shortcut, 0)
```

## Why
If the best thing a block can do is nothing, a plain block has to learn to copy its input exactly, which is surprisingly hard. A residual block only has to push its kernels to zero. So adding one should never hurt much, and hundreds can be stacked.

It helps on the way back too. The gradient of a sum goes to both parts untouched, so the shortcut gives early layers a direct line to the loss, however many layers sit in between.

The projection is there only for blocks that change the number of channels or shrink the picture. Everywhere else the plain copy works as well and costs nothing.

## Hints
- Write one `conv(img, kernels, step, pad)` helper and use it three times.
- `sliding_window_view` gives all the windows, or use two loops.
- Add the shortcut before the last ReLU, not after it.

## Cases
```python
rng = np.random.default_rng(59)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[[[1, 2], [3, 4]]], np.zeros((1, 1, 3, 3)), np.zeros((1, 1, 3, 3)), None, 1]]
tests = [[r(2, 5, 5), r(3, 2, 3, 3), r(2, 3, 3, 3), None, 1], [r(2, 6, 6), r(4, 2, 3, 3), r(4, 4, 3, 3), r(4, 2, 1, 1), 2], [r(1, 4, 7), r(1, 1, 3, 3), r(2, 1, 3, 3), r(2, 1, 1, 1), 1]]
```
