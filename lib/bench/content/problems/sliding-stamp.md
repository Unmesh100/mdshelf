---
title: Slide a Stamp Across the Picture
topic: networks
difficulty: Medium
summary: Write the 2-D convolution at the heart of an image model.
entry: conv2d
params: image:array, kernels:array, stride, padding
best: O(out k^2 c)
tags: convolution, computer vision
---
A convolution slides a small stamp over a picture. At each place it multiplies the stamp by the patch beneath it and adds everything up.

`image` has shape `(channels, height, width)`. `kernels` has shape `(filters, channels, k, k)`. First surround the picture with `padding` rows and columns of zeros on every side. Then place the stamp at every `stride`-th row and column where it fits completely.

Return an array of shape `(filters, out_h, out_w)`, where each output side is `(side + 2 * padding - k) // stride + 1`. As in every deep learning library, do **not** flip the kernel.

## Starter
```python
import numpy as np

def conv2d(image, kernels, stride, padding):
    # Return the (filters, out_h, out_w) result.
    pass
```

## Solution
```python
import numpy as np

def conv2d(image, kernels, stride, padding):
    x = np.pad(image, ((0, 0), (padding, padding), (padding, padding)))
    f, _, k, _ = kernels.shape
    h = (x.shape[1] - k) // stride + 1
    w = (x.shape[2] - k) // stride + 1
    out = np.zeros((f, h, w))
    for i in range(h):
        for j in range(w):
            patch = x[:, i * stride:i * stride + k, j * stride:j * stride + k]
            out[:, i, j] = np.tensordot(kernels, patch, axes=3)   # every filter at once
    return out
```

## Why
One stamp is used everywhere, so a detector learned in one corner works in all of them, and the number of weights does not depend on the size of the picture: a 3 by 3 kernel over 64 channels has 576 weights whether the image is a thumbnail or a poster.

`padding = 1` with a 3 by 3 kernel and `stride = 1` keeps the size the same. A stride of 2 halves each side.

`np.tensordot(kernels, patch, axes=3)` multiplies over the last three axes of the kernels and all three of the patch, leaving one number for each filter. Real libraries go further and turn the whole job into one large matrix product.

Flipping the kernel is what mathematicians mean by convolution. Networks learn their kernels, so it makes no difference to them, and they skip it.

## Hints
- `np.pad` takes a (before, after) pair for each axis; do not pad the channels.
- Two loops over the output positions are fine.
- Add up over channels, rows and columns, but not over filters.

## Cases
```python
rng = np.random.default_rng(57)
examples = [[[[[1, 2, 3], [4, 5, 6], [7, 8, 9]]], [[[[1, 0], [0, 1]]]], 1, 0]]
tests = [[rng.normal(size=(c, h, w)).round(2), rng.normal(size=(f, c, k, k)).round(2), s, p] for c, h, w, f, k, s, p in [(1, 4, 5, 1, 3, 1, 1), (3, 7, 6, 2, 3, 2, 1), (2, 5, 5, 4, 1, 1, 0), (1, 9, 9, 1, 5, 3, 2)]]
```
