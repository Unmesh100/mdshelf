---
title: One Whole Block
topic: language
difficulty: Hard
summary: Put attention, normalisation, a small network and two shortcuts together.
entry: block
params: x:array, Wqkv:array, Wo:array, W1:array, W2:array, heads
best: O(n^2 d + n d^2)
tags: transformer, residual, gelu
---
A language model is the same block repeated dozens of times. Build one, in the pre-normalised form that modern models use:

$$x = x + \text{attention}(\text{norm}(x)) \qquad x = x + \text{mlp}(\text{norm}(x))$$

- `norm` is RMS normalisation with no weights: divide each row by $\sqrt{\text{mean of squares} + 10^{-5}}$.
- `attention` is causal, with `heads` heads. `Wqkv` is `(d, 3d)`: the first `d` columns of `x @ Wqkv` are the queries, then the keys, then the values. Join the heads and multiply by `Wo`, which is `(d, d)`.
- `mlp` is `gelu(x @ W1) @ W2`, with `W1` of shape `(d, h)` and `W2` of shape `(h, d)`. Use the tanh form of GELU:

$$\text{gelu}(a) = \tfrac12 a \left(1 + \tanh\!\left(\sqrt{2/\pi}\,(a + 0.044715\,a^3)\right)\right)$$

Return the `(n, d)` output.

## Starter
```python
import numpy as np

def block(x, Wqkv, Wo, W1, W2, heads):
    # Return the output of one transformer block.
    pass
```

## Solution
```python
import numpy as np

def block(x, Wqkv, Wo, W1, W2, heads):
    n, d = x.shape
    norm = lambda a: a / np.sqrt((a ** 2).mean(axis=-1, keepdims=True) + 1e-5)
    gelu = lambda a: 0.5 * a * (1 + np.tanh(np.sqrt(2 / np.pi) * (a + 0.044715 * a ** 3)))

    def attend(a):
        q, k, v = (m.reshape(n, heads, d // heads).swapaxes(0, 1) for m in np.split(a @ Wqkv, 3, axis=1))
        s = q @ k.swapaxes(1, 2) / np.sqrt(d // heads)
        s = np.where(np.tril(np.ones((n, n))) == 0, -np.inf, s)
        w = np.exp(s - s.max(axis=-1, keepdims=True))
        w = w / w.sum(axis=-1, keepdims=True)
        return (w @ v).swapaxes(0, 1).reshape(n, d) @ Wo

    x = x + attend(norm(x))                    # words exchange information
    return x + gelu(norm(x) @ W1) @ W2         # each word thinks on its own
```

## Why
The two halves do different jobs. Attention is the only place where words see one another. The small network then works on each word separately, and holds most of the model's weights.

Normalising *before* each part, and adding the result to the untouched `x`, leaves a clean path from the first layer to the last. The original design normalised after adding, which puts a step in the middle of that path; deep stacks of it only trained with a careful warm-up.

Everything else in a language model is small by comparison: a table that turns tokens into vectors, a stack of these blocks, one last normalisation, and a multiplication that turns the final vector into a score for every token.

## Hints
- `np.split(a, 3, axis=1)` cuts the joint projection into queries, keys and values.
- The second normalisation applies to `x` *after* the attention has been added.
- Test it with `Wo` and `W2` set to zero: the block should then return its input.

## Cases
```python
rng = np.random.default_rng(64)
r = lambda *s: (rng.normal(size=s) * 0.6).round(2)
def args(n, d, h, heads):
    return [r(n, d), r(d, 3 * d), r(d, d), r(d, h), r(h, d), heads]
examples = [[[[1, 2]], np.zeros((2, 6)), np.eye(2), np.zeros((2, 2)), np.eye(2), 1]]
tests = [args(1, 2, 3, 1), args(4, 4, 8, 2), args(6, 6, 5, 3)]
def check(f):
    a = args(5, 4, 6, 2); full = f(*a); b = [x.copy() if hasattr(x, "copy") else x for x in a]; b[0][3:] += 1
    assert np.allclose(full[:3], f(*b)[:3])  # later words cannot change earlier ones
```
