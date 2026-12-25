---
title: Share the Keys
topic: language
difficulty: Hard
summary: Let several query heads share one key-value head, and count what the cache saves.
entry: grouped_attention
params: x:array, Wq:array, Wk:array, Wv:array, heads, groups
best: O(n^2 d)
tags: grouped-query attention, kv cache
---
The cache of keys and values is large because every head keeps its own. Grouped-query attention lets neighbouring query heads share.

`x` is `(n, d)`. There are `heads` query heads, each of width `w = d / heads`, but only `groups` key-value heads. So `Wq` is `(d, d)`, while `Wk` and `Wv` are `(d, groups * w)`. With `heads = 8` and `groups = 2`, query heads 0 to 3 use key-value head 0, and heads 4 to 7 use head 1.

Attention is causal, and scores are divided by $\sqrt{w}$. Join the query heads side by side; there is no output projection.

Return `[out, saved]`, where `saved` is the share of the cache that is no longer needed, compared with one key-value head for each query head.

## Starter
```python
import numpy as np

def grouped_attention(x, Wq, Wk, Wv, heads, groups):
    # Return [output (n, d), share of the cache saved].
    pass
```

## Solution
```python
import numpy as np

def grouped_attention(x, Wq, Wk, Wv, heads, groups):
    n, d = x.shape
    w = d // heads
    Q = (x @ Wq).reshape(n, heads, w).swapaxes(0, 1)       # (heads, n, w)
    K = (x @ Wk).reshape(n, groups, w).swapaxes(0, 1)      # (groups, n, w)
    V = (x @ Wv).reshape(n, groups, w).swapaxes(0, 1)
    K = np.repeat(K, heads // groups, axis=0)              # 0 0 0 0 1 1 1 1
    V = np.repeat(V, heads // groups, axis=0)
    s = Q @ K.swapaxes(1, 2) / np.sqrt(w)
    s = np.where(np.tril(np.ones((n, n))) == 0, -np.inf, s)
    p = np.exp(s - s.max(axis=-1, keepdims=True))
    p = p / p.sum(axis=-1, keepdims=True)
    return [(p @ V).swapaxes(0, 1).reshape(n, d), 1 - groups / heads]
```

## Why
With as many groups as heads this is ordinary multi-head attention, and with one group it is multi-query attention. In between, you choose how much quality to trade for memory. Going from 32 key-value heads to 8 cuts the cache by three quarters, usually for a very small loss.

The gain is not in arithmetic: every query head still works out all its scores. It is in memory, and in the time it takes to *read* the cache, which is what a server waits for when it writes one token at a time.

`np.repeat` gives `0 0 1 1`, while `np.tile` gives `0 1 0 1`. Both run, and only one matches how the weights were trained.

## Hints
- Keys and values have `groups` heads, so reshape them with `groups` instead of `heads`.
- `np.repeat(K, heads // groups, axis=0)` gives each query head its partner.

## Cases
```python
rng = np.random.default_rng(67)
r = lambda *s: rng.normal(size=s).round(2)
def args(n, d, h, g):
    return [r(n, d), r(d, d), r(d, g * d // h), r(d, g * d // h), h, g]
examples = [[[[1, 0], [0, 1]], np.eye(2), [[1], [1]], [[1], [2]], 2, 1]]
tests = [args(3, 4, 4, 2), args(5, 8, 8, 1), args(6, 8, 4, 4), args(4, 12, 6, 2)]
```
