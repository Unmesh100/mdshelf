---
title: Practise with Some Players Missing
topic: networks
difficulty: Easy
summary: Apply dropout in training and leave the network alone when it is used.
entry: dropout
params: x:array, draws:array, rate:float, training
best: O(n)
tags: dropout, regularisation
---
Dropout switches off a random part of a layer on each training step, so no unit can rely on one particular neighbour.

`draws` has the shape of `x` and holds random numbers from 0 to 1. In training, a unit is **dropped** when its draw is below `rate`. The units that stay are divided by `1 - rate`, so the layer's expected output is the same as without dropout.

When `training` is false, return `x` unchanged. `rate` is at least 0 and below 1.

## Starter
```python
import numpy as np

def dropout(x, draws, rate, training):
    # Return x with some entries dropped and the rest scaled up.
    pass
```

## Solution
```python
import numpy as np

def dropout(x, draws, rate, training):
    if not training:
        return x
    keep = draws >= rate
    return x * keep / (1 - rate)   # scale now, so nothing needs to change later
```

## Why
With a rate of 0.5, half the units vanish and the next layer receives about half of what it will get in real use. Doubling the survivors during training evens that out, so at test time the network runs exactly as it is. This version is called inverted dropout, and it is the one libraries use.

Forgetting to switch it off is a classic bug: the model still works, a little worse, and gives a different answer each time. If a model's predictions change between two identical calls, check this first.

## Hints
- A unit stays when its draw is at or above the rate.
- Divide by the share that stays.

## Cases
```python
rng = np.random.default_rng(55)
examples = [[[1, 2, 3, 4], [0.9, 0.1, 0.5, 0.3], 0.5, True], [[1, 2], [0, 0], 0.5, False]]
tests = [[rng.normal(size=s).round(2), rng.random(s).round(3), r, t] for s, r, t in [((3, 4), 0.2, True), ((10,), 0.0, True), ((5, 5), 0.75, True), ((2, 3), 0.9, False)]]
```
