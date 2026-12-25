---
title: Do Not Read the Whole Page Again
topic: language
difficulty: Hard
summary: Generate with a key-value cache and get exactly the same answers.
entry: cached_steps
params: x:array, Wq:array, Wk:array, Wv:array, prompt
best: O(n^2 d)
tags: kv cache, inference
reads: generative-systems/08-fast-enough-and-affordable
---
A model writes one token at a time. Without care, it works through the whole text again for each new one. But with causal attention, an old word's key and value never change, so they can be kept.

Process the rows of `x` (shape `(n, d)`) in two phases:

1. **Prompt:** the first `prompt` rows at once, with causal attention.
2. **Steps:** the other rows one by one. For each, work out its query, key and value only, add the key and value to the cache, and attend to everything in the cache.

There is one head, and scores are divided by $\sqrt{d}$. Return `[out, computed]`: the `(n, d)` outputs, and how many attention **scores** you worked out in total. For the prompt, count all `prompt * prompt` scores, masked ones included.

`prompt` is at least 1.

## Starter
```python
import numpy as np

def cached_steps(x, Wq, Wk, Wv, prompt):
    # Return [outputs for every row, number of scores computed].
    pass
```

## Solution
```python
import numpy as np

def cached_steps(x, Wq, Wk, Wv, prompt):
    d = x.shape[1]

    def attend(Q, K, V, mask=None):
        s = Q @ K.T / np.sqrt(d)
        if mask is not None:
            s = np.where(mask == 0, -np.inf, s)
        w = np.exp(s - s.max(axis=1, keepdims=True))
        return w / w.sum(axis=1, keepdims=True) @ V

    head = x[:prompt]
    K, V = head @ Wk, head @ Wv                              # the cache
    out = [attend(head @ Wq, K, V, np.tril(np.ones((prompt, prompt))))]
    computed = prompt * prompt
    for row in x[prompt:]:
        row = row[None]
        K = np.vstack([K, row @ Wk])                         # one new line in the cache
        V = np.vstack([V, row @ Wv])
        out.append(attend(row @ Wq, K, V))                   # no mask: the cache is all past
        computed += len(K)
    return [np.vstack(out), computed]
```

## Why
Causal attention means that a word looks only backwards, so nothing written later can change its key or its value. The cache is not an approximation. The outputs are the same as working through everything at once.

Writing 1,000 tokens after a 1,000-token prompt takes about 2.5 million scores with the cache. Starting again each time takes over 2 billion.

The price is memory. The cache holds two vectors for every token, in every layer, for every conversation, and it is often what limits how many people a server can handle. That is why so much work goes into making it smaller: sharing keys between heads, storing them in fewer bits, and moving idle conversations elsewhere.

`np.vstack` copies the cache at each step. A real server reserves the space first and writes into it.

## Hints
- The new token's query is needed once and never kept.
- In the step phase, everything in the cache is already in the past, so no mask is needed.
- Step number `t` works out as many scores as there are rows in the cache.

## Cases
```python
rng = np.random.default_rng(66)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[[1, 0], [0, 1], [1, 1]], np.eye(2), np.eye(2), np.eye(2), 2]]
tests = [[r(n, d), r(d, d), r(d, d), r(d, d), p] for n, d, p in [(1, 2, 1), (8, 4, 3), (12, 6, 12), (10, 3, 1)]]
def check(f):
    a = [r(9, 4), r(4, 4), r(4, 4), r(4, 4)]
    assert np.allclose(f(*a, 9)[0], f(*a, 2)[0])
```
