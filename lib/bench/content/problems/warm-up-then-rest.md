---
title: Warm Up, Then Wind Down
topic: networks
difficulty: Easy
summary: Plan the learning rate with a warm-up and a cosine curve.
entry: schedule
params: steps, warmup, peak:float, floor:float
best: O(steps)
tags: learning rate, warm-up, cosine
---
Large models start training gently, reach full speed, then slow down smoothly. Plan the learning rate for steps `0` to `steps - 1`:

- For the first `warmup` steps, climb in a straight line: step `i` uses `peak * (i + 1) / warmup`.
- After that, let `q = (i - warmup) / (steps - warmup)` and follow half a cosine from `peak` down towards `floor`:

$$\text{floor} + \tfrac12 (\text{peak} - \text{floor})(1 + \cos \pi q)$$

`warmup` may be 0 and is always less than `steps`. Return the list of rates.

## Starter
```python
import numpy as np

def schedule(steps, warmup, peak, floor):
    # Return one learning rate for each step.
    pass
```

## Solution
```python
import numpy as np

def schedule(steps, warmup, peak, floor):
    i = np.arange(steps)
    climb = peak * (i + 1) / max(warmup, 1)
    q = (i - warmup) / (steps - warmup)
    fall = floor + 0.5 * (peak - floor) * (1 + np.cos(np.pi * q))
    return np.where(i < warmup, climb, fall)
```

## Why
At the start the weights are random and Adam's averages are based on a few batches, so big steps go in poor directions, and the damage can last. A few hundred gentle steps let both settle.

Towards the end, a large step keeps bouncing across the bottom of the valley. Shrinking it lets the weights come to rest. The cosine spends a good while near the peak and a good while near the floor, with a quick change between them.

The `i + 1` means step 0 already moves a little. With `i` alone, the first step would be wasted on a rate of zero.

## Hints
- Work out both curves for every step and choose with `np.where`.
- `max(warmup, 1)` avoids dividing by zero.

## Cases
```python
examples = [[6, 2, 1, 0], [4, 0, 0.1, 0.02]]
tests = [[100, 10, 3e-1, 1e-2], [1, 0, 0.5, 0.1], [30, 29, 2.0, 0.0], [50, 5, 0.01, 0.01]]
```
