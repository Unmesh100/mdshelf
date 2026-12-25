---
title: Bake It In
topic: language
difficulty: Medium
summary: Merge several adapters into one layer, and take one out again.
entry: merge_adapters
params: W:array, adapters, weights:array, remove
best: O(k d m r)
tags: lora, merging
---
An adapter costs a little extra work on every call. Once you are happy with it, add it to the layer for good, and the patched model runs at full speed.

`adapters` is a list of `[A, B, alpha]`, where `A` is `(d, r)` and `B` is `(r, m)`. The rank `r` may differ between adapters. Adapter `i` changes the layer by

$$\Delta_i = \text{weights}_i \cdot \frac{\alpha_i}{r_i} A_i B_i$$

Return `[merged, without]`. `merged` is `W` with every change added. `without` is the merged layer after adapter number `remove` is **taken out again**.

## Starter
```python
import numpy as np

def merge_adapters(W, adapters, weights, remove):
    # Return [W plus every adapter, the same without adapter number `remove`].
    pass
```

## Solution
```python
import numpy as np

def merge_adapters(W, adapters, weights, remove):
    changes = []
    for (A, B, alpha), weight in zip(adapters, weights):
        A, B = np.array(A, dtype=float), np.array(B, dtype=float)
        changes.append(weight * alpha / A.shape[1] * A @ B)
    merged = W + sum(changes)
    return [merged, merged - changes[remove]]
```

## Why
Matrix multiplication shares out over addition: $xW + x\Delta = x(W + \Delta)$. So the merged layer gives the same outputs as the layer and its patch side by side, with no trace of the patch at run time.

Whether to merge is a matter of how you serve it. One model for everyone: merge. A hundred customers, each with a small adapter: keep one shared base in memory and apply the right patch to each request.

Adding several adapters together often works, and nothing promises that it will. Each was trained on the bare model, without the others, and two that change the same directions can spoil each other. Always test the mixture, not only its parts.

Taking one out again is exact on paper. In low precision, a merge followed by a removal does not quite return to the start, so keep the original file.

## Hints
- `A.shape[1]` is that adapter's rank.
- Store each change, so that you can subtract one.

## Cases
```python
rng = np.random.default_rng(80)
r_ = lambda *s: rng.normal(size=s).round(2)
def args(d, m, ranks, rem):
    return [r_(d, m), [[r_(d, r).tolist(), r_(r, m).tolist(), float(rng.integers(1, 9))] for r in ranks], rng.random(len(ranks)).round(2), rem]
examples = [[[[1, 0], [0, 1]], [[[[1], [0]], [[0, 2]], 1]], [0.5], 0]]
tests = [args(3, 4, [1, 2], 0), args(5, 3, [2, 1, 3], 2), args(2, 2, [1], 0)]
```
