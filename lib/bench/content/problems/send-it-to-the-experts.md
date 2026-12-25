---
title: Send It to the Experts
topic: language
difficulty: Hard
summary: Route each token to its best two experts and measure whether the work is shared.
entry: route
params: x:array, gate:array, experts:array, k
best: O(n (e d + k d^2))
tags: mixture of experts, routing
---
A mixture-of-experts layer holds many small networks and uses only a few for each token. The model can know a lot without working a lot.

`x` is `(n, d)`, `gate` is `(d, e)`, and `experts` is `(e, d, d)`: expert `j` turns a token `t` into `t @ experts[j]`.

For each token:

1. Its gate scores are `t @ gate`. Pick the `k` highest (the lower number on a tie).
2. Apply softmax to those `k` scores alone.
3. The output is the sum of the chosen experts' outputs, weighted by that softmax.

Return `[out, load, balance]`: the `(n, d)` outputs, how many tokens each expert received, and the balance loss $e \sum_j f_j \bar p_j$. In that loss, $f_j$ is the share of all `n * k` picks that went to expert `j`, and $\bar p_j$ is the average over the tokens of the **full** softmax over all `e` scores.

## Starter
```python
import numpy as np

def route(x, gate, experts, k):
    # Return [outputs, tokens for each expert, balance loss].
    pass
```

## Solution
```python
import numpy as np

def route(x, gate, experts, k):
    def softmax(s):
        w = np.exp(s - s.max(axis=1, keepdims=True))
        return w / w.sum(axis=1, keepdims=True)

    n, e = len(x), gate.shape[1]
    scores = x @ gate
    chosen = np.argsort(-scores, axis=1, kind="stable")[:, :k]        # (n, k)
    weight = softmax(np.take_along_axis(scores, chosen, axis=1))
    out = np.zeros_like(x)
    for j in range(e):
        row, slot = np.nonzero(chosen == j)                           # the tokens this expert gets
        out[row] += weight[row, slot][:, None] * (x[row] @ experts[j])
    load = np.bincount(chosen.ravel(), minlength=e)
    balance = e * (load / (n * k) * softmax(scores).mean(axis=0)).sum()
    return [out, load, balance]
```

## Why
Looping over the experts, not the tokens, lets each one handle all its tokens in a single matrix product. With eight experts that is eight products instead of thousands.

Left to itself, the gate plays favourites. An expert that is slightly better early on gets more tokens, learns more and gets more still, until a few do all the work. The balance loss pushes back. It is 1 when the load is even and climbs towards $e$ as one expert takes over. The counts have no gradient, but the average probability has, and that is the part that teaches the gate.

An even load is also a practical matter: the experts live on different machines, and everyone waits for the busiest.

## Hints
- `np.take_along_axis(scores, chosen, axis=1)` picks out the winning scores.
- For each expert, `np.nonzero(chosen == j)` finds its tokens and which of their picks it was.

## Cases
```python
rng = np.random.default_rng(74)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[[1, 0], [0, 1]], [[2, 0], [0, 2]], [[[1, 0], [0, 1]], [[10, 0], [0, 10]]], 1]]
tests = [[r(n, d), r(d, e), r(e, d, d), k] for n, d, e, k in [(3, 2, 3, 1), (10, 4, 6, 2), (6, 3, 4, 4)]]
```
