---
title: A Thin Patch on a Big Layer
topic: language
difficulty: Medium
summary: Add a low-rank adapter to a frozen layer, and count what has to be trained.
entry: lora_forward
params: x:array, W:array, A:array, B:array, alpha:float
best: O(n d r)
tags: lora, fine-tuning
reads: generative-systems/05-teaching-a-model-your-way
---
Teaching a large model a new habit seldom needs all its weights to change. LoRA freezes the layer `W` and learns a small correction made of two thin tables.

`x` is `(n, d)`, `W` is `(d, m)`, `A` is `(d, r)` and `B` is `(r, m)`. The output is

$$y = xW + \frac{\alpha}{r} \, (xA)B$$

Return `[y, share]`, where `share` is the number of trainable weights (those of `A` and `B`) divided by the number in `W`. Never build the full `(d, m)` product `A @ B`.

## Starter
```python
import numpy as np

def lora_forward(x, W, A, B, alpha):
    # Return [output (n, m), trainable share].
    pass
```

## Solution
```python
import numpy as np

def lora_forward(x, W, A, B, alpha):
    r = A.shape[1]
    patch = (x @ A) @ B * (alpha / r)     # through the narrow middle, never the full table
    return [x @ W + patch, (A.size + B.size) / W.size]
```

## Why
The brackets decide the cost. `(x @ A) @ B` goes through a middle only `r` wide, while `x @ (A @ B)` first builds a table as large as `W`. The answer is the same, and for a wide layer the work differs by a factor of hundreds.

For a layer of 4,096 by 4,096 and `r = 16`, the patch has less than 1% of the weights. Fewer weights to train also means fewer gradients and fewer optimiser averages to store, and that memory is often what decides whether tuning fits on one card.

Training starts with `A` random and `B` at zero, so the patch does nothing at first and the model begins exactly where it was. If both were zero, neither would ever get a gradient. Dividing by `r` keeps the size of the correction steady when you try other ranks.

## Hints
- Multiply by `A` first, then by `B`.
- `A.size` is the number of entries in `A`.

## Cases
```python
rng = np.random.default_rng(78)
r_ = lambda *s: rng.normal(size=s).round(2)
examples = [[[[1, 2]], [[1, 0], [0, 1]], [[1], [0]], [[0, 3]], 1]]
tests = [[r_(n, d), r_(d, m), r_(d, r), r_(r, m), a] for n, d, m, r, a in [(2, 4, 3, 1, 8.0), (5, 10, 12, 2, 4.0), (3, 6, 6, 3, 1.0)]]
```
