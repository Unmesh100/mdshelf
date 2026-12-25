---
title: Keep the Gradient on a Leash
topic: networks
difficulty: Easy
summary: Clip a list of gradients by their combined length, without changing their direction.
entry: clip
params: grads, limit:float
best: O(n)
tags: gradient clipping, stability
---
One strange batch can produce a gradient so large that a single step wrecks weeks of training. Clipping puts a limit on its length.

`grads` is a list of layers, and each layer is a list of numbers of any length. Find the length of **all** the numbers together, as if they were one long vector. If it is above `limit`, scale every number by the same factor so that the new length is exactly `limit`. Otherwise leave them alone.

Return `[length before clipping, clipped grads]`.

## Starter
```python
import math

def clip(grads, limit):
    # Return [total length, grads scaled so that their length is at most limit].
    pass
```

## Solution
```python
import math

def clip(grads, limit):
    length = math.sqrt(sum(g * g for layer in grads for g in layer))
    scale = limit / length if length > limit else 1.0
    return [length, [[g * scale for g in layer] for layer in grads]]
```

## Why
Scaling everything by one factor keeps the direction, which is the useful part of the gradient, and limits only how far you go. Clipping each layer on its own, or each number to a range, would bend the direction, because the big parts shrink and the small ones do not.

It is worth logging the length before clipping. If almost every step is clipped, the limit has quietly become your learning rate. If a calm run suddenly spikes, look at the batch that did it.

## Hints
- One sum of squares over every number in every layer.
- Only scale when the length is above the limit.

## Cases
```python
rng = np.random.default_rng(54)
examples = [[[[3], [4]], 1], [[[0.3, 0.4], [0]], 1]]
tests = [[[(rng.normal(size=n) * s).round(3).tolist() for n in sizes], lim] for sizes, s, lim in [((2, 5, 1), 3, 1.0), ((10, 10), 0.01, 1.0), ((1, 30, 4), 100, 5.0)]] + [[[[0, 0], [0]], 1]]
```
