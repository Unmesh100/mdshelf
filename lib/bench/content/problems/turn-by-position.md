---
title: Turn by Position
topic: language
difficulty: Medium
summary: Rotate queries and keys so that attention sees distances instead of positions.
entry: rope
params: x:array, positions:array, base:float
best: O(nd)
tags: rotary embedding, position
---
Rotary embeddings turn each query and key by an angle that depends on its position. The dot product of two turned vectors depends only on how far apart they are.

Treat each row of `x` as `d / 2` pairs of neighbouring numbers: `(x[0], x[1])`, `(x[2], x[3])` and so on. For a row at position $p$, turn pair $i$ by the angle

$$\theta = p \cdot \text{base}^{-2i/d}$$

A turn sends $(a, b)$ to $(a \cos\theta - b \sin\theta,\; a \sin\theta + b \cos\theta)$. Return an array of the same shape.

## Starter
```python
import numpy as np

def rope(x, positions, base):
    # x is (n, d) with d even. Return the rotated rows.
    pass
```

## Solution
```python
import numpy as np

def rope(x, positions, base):
    d = x.shape[1]
    speed = base ** (-np.arange(0, d, 2) / d)          # one speed for each pair
    angle = positions[:, None] * speed                 # (n, d / 2)
    cos, sin = np.cos(angle), np.sin(angle)
    a, b = x[:, 0::2], x[:, 1::2]
    out = np.empty_like(x)
    out[:, 0::2] = a * cos - b * sin
    out[:, 1::2] = a * sin + b * cos
    return out
```

## Why
Turn one vector by $\alpha$ and another by $\beta$, and their dot product depends only on $\alpha - \beta$. Since the angles grow in step with position, attention scores depend on the distance between two words and not on where in the document they sit.

A turn also keeps lengths, so nothing needs scaling afterwards, and there is nothing to learn. It is applied to queries and keys in every layer, never to values, because the position should decide *who is listened to*, not *what is said*.

The slow pairs hardly turn, so distant words still look alike in them. Stretching the slow speeds is how a trained model can be taught to read longer texts than it was trained on.

Beware of a second convention, which pairs the first half of the vector with the second half. Weights trained with one give nonsense with the other.

## Hints
- `x[:, 0::2]` and `x[:, 1::2]` are the two halves of every pair.
- The table of angles is positions (a column) times speeds (a row).

## Cases
```python
rng = np.random.default_rng(65)
examples = [[[[1, 0], [1, 0]], [0, 1], 10000]]
tests = [[rng.normal(size=(n, d)).round(2), rng.integers(0, 50, n), b] for n, d, b in [(1, 2, 100.0), (4, 6, 10000.0), (8, 16, 500.0)]]
def check(f):
    q, k = rng.normal(size=(1, 8)), rng.normal(size=(1, 8))
    s = lambda i, j: (f(q, np.array([i]), 1e4) @ f(k, np.array([j]), 1e4).T).item()
    assert np.isclose(s(3, 10), s(43, 50))
```
