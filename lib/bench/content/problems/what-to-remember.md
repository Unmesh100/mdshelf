---
title: What to Remember, What to Forget
topic: networks
difficulty: Medium
summary: Run a gated recurrent unit over a sequence, one step at a time.
entry: gru
params: x:array, h:array, Wz:array, Wr:array, Wh:array
best: O(t h (d + h))
tags: gru, recurrent network, gating
---
Before attention, networks read a sentence word by word and carried a memory along. A gated recurrent unit decides at each word how much of that memory to keep.

At each step, join the memory and the input into one vector $[h, x]$ (memory first), and compute:

$$z = \sigma([h, x] W_z) \qquad r = \sigma([h, x] W_r) \qquad \tilde h = \tanh([r \odot h,\; x] W_h)$$
$$h = (1 - z) \odot h + z \odot \tilde h$$

`x` has shape `(t, d)`, `h` is the starting memory of size `m`, and each weight table has shape `(m + d, m)`. There are no biases. Return the memory after every step, with shape `(t, m)`.

## Starter
```python
import numpy as np

def gru(x, h, Wz, Wr, Wh):
    # Return the memory after each step.
    pass
```

## Solution
```python
import numpy as np

def gru(x, h, Wz, Wr, Wh):
    sigmoid = lambda a: 1 / (1 + np.exp(-a))
    states = []
    for step in x:
        both = np.concatenate([h, step])
        z = sigmoid(both @ Wz)                               # how much to rewrite
        r = sigmoid(both @ Wr)                               # how much of the past to consult
        new = np.tanh(np.concatenate([r * h, step]) @ Wh)    # what to write
        h = (1 - z) * h + z * new
        states.append(h)
    return np.array(states)
```

## Why
The last line is the point. With $z$ near 0 the memory is copied unchanged, and so is the gradient on the way back. A plain recurrent network multiplies by the same matrix at every step instead, so signals from fifty words ago have either faded away or blown up.

This is the same idea as the residual shortcut, stretched along time instead of depth: give information a path on which nothing happens to it.

What it cannot do is look at all the words at once. Each step waits for the one before, so long texts cannot be split over a graphics card's thousands of cores. That, more than quality, is why attention took over.

## Hints
- `np.concatenate([h, step])` joins the memory and the input.
- Both gates use the old memory. The candidate uses the memory after `r` has scaled it.

## Cases
```python
rng = np.random.default_rng(60)
def args(t, d, m):
    r = lambda *s: rng.normal(size=s).round(2)
    return [r(t, d), r(m), r(m + d, m), r(m + d, m), r(m + d, m)]
examples = [[[[1], [0]], [0], [[0], [0]], [[0], [0]], [[1], [1]]]]
tests = [args(1, 1, 1), args(6, 3, 4), args(20, 2, 5)]
```
