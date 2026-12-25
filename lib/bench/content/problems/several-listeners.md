---
title: Several Listeners at Once
topic: language
difficulty: Medium
summary: Split attention into heads, run them side by side and join the results.
entry: multi_head
params: x:array, Wq:array, Wk:array, Wv:array, Wo:array, heads, causal
best: O(n^2 d)
tags: attention, transformer, heads
---
One set of attention weights has to serve every purpose. Several smaller ones can each specialise: one follows the subject of the sentence, another the last few words.

For `x` of shape `(n, d)`, with every weight table `(d, d)` and `d` divisible by `heads`:

1. Compute `Q = x @ Wq`, `K = x @ Wk` and `V = x @ Wv`.
2. Cut each into `heads` pieces along the last axis, each `d / heads` wide. The first piece belongs to head 0.
3. In each head, run scaled dot-product attention, dividing by the square root of the **head's** width. If `causal` is true, a word may look only at itself and at earlier words.
4. Join the heads side by side in order, and multiply by `Wo`.

Return the `(n, d)` result.

## Starter
```python
import numpy as np

def multi_head(x, Wq, Wk, Wv, Wo, heads, causal):
    # Return the (n, d) output.
    pass
```

## Solution
```python
import numpy as np

def multi_head(x, Wq, Wk, Wv, Wo, heads, causal):
    n, d = x.shape
    split = lambda M: M.reshape(n, heads, d // heads).swapaxes(0, 1)   # (heads, n, width)
    Q, K, V = split(x @ Wq), split(x @ Wk), split(x @ Wv)
    scores = Q @ K.swapaxes(1, 2) / np.sqrt(d // heads)                # (heads, n, n)
    if causal:
        scores = np.where(np.tril(np.ones((n, n))) == 0, -np.inf, scores)
    w = np.exp(scores - scores.max(axis=-1, keepdims=True))
    w = w / w.sum(axis=-1, keepdims=True)
    out = (w @ V).swapaxes(0, 1).reshape(n, d)                         # back side by side
    return out @ Wo
```

## Why
The heads cost nothing extra. Eight heads of width 64 do about the same arithmetic as one of width 512, since the work is only divided differently.

Watch the order of the reshape. `reshape(n, heads, width)` cuts each word's vector into pieces, which is what you want. `reshape(heads, n, width)` has the same number of elements and raises no error, but it mixes different words together. It is one of the most common bugs in home-made transformers, and the model still trains, just badly.

`@` on arrays with three axes multiplies the last two and treats the first as a batch, so all the heads run in one line. The final `Wo` lets the heads' findings be combined; without it they would never meet inside the layer.

## Hints
- Reshape to `(n, heads, width)` first, then swap the first two axes.
- `np.tril` builds the table of allowed pairs.
- Undo the swap before joining the heads.

## Cases
```python
rng = np.random.default_rng(62)
r = lambda *s: rng.normal(size=s).round(2)
def args(n, d, h, c):
    return [r(n, d), r(d, d), r(d, d), r(d, d), r(d, d), h, c]
examples = [[[[1, 0], [0, 1]], [[1, 0], [0, 1]], [[1, 0], [0, 1]], [[1, 0], [0, 1]], [[1, 0], [0, 1]], 1, True]]
tests = [args(1, 2, 2, False), args(5, 6, 3, False), args(7, 8, 4, True), args(4, 4, 1, True)]
```
