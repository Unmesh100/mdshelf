---
title: How Surprised Is It?
topic: language
difficulty: Easy
summary: Turn next-token log-probabilities into a perplexity, leaving out the padding.
entry: perplexity
params: logp:array, targets:ints, pad
best: O(nt)
tags: perplexity, evaluation
---
Perplexity says how many equally likely choices a language model seems to be weighing up at each word. Lower is better, and 1 is perfect foresight.

`logp` has shape `(n, t, v)`: for each of `n` texts and `t` places, the natural log-probability of every token in the vocabulary. `targets` has shape `(n, t)` and holds the token that really came next. Places where the target equals `pad` are padding and do not count.

Return $\exp$ of the average negative log-probability of the true tokens, taken over **all** the real places together.

## Starter
```python
import numpy as np

def perplexity(logp, targets, pad):
    # Return exp(mean negative log-probability of the real targets).
    pass
```

## Solution
```python
import numpy as np

def perplexity(logp, targets, pad):
    true = np.take_along_axis(logp, targets[:, :, None], axis=2)[:, :, 0]
    return np.exp(-true[targets != pad].mean())
```

## Why
A model that spreads its belief evenly over 50 words has a perplexity of 50. The number turns an average of logs back into something you can picture.

Average over tokens, not over texts. Averaging each text first gives a two-word reply the same weight as a two-page essay, and the result cannot be compared with anyone else's.

It can only be compared between models with the **same tokenizer**. Longer tokens are harder to guess but there are fewer of them, so a model can look worse per token and be better per page. Dividing by characters or bytes instead settles it.

## Hints
- `np.take_along_axis` picks one entry from the last axis at each place.
- Select the places that are not padding before you average.

## Cases
```python
rng = np.random.default_rng(70)
def args(n, t, v):
    x = rng.random((n, t, v)) + 0.05
    y = rng.integers(1, v, (n, t)); y[-1, t // 2 + 1:] = 0
    return [np.log(x / x.sum(2, keepdims=True)).round(5), y, 0]
examples = [[np.log([[[0.5, 0.5], [0.25, 0.75]]]).round(6), [[0, 1]], 9]]
tests = [args(1, 1, 3), args(3, 6, 5), args(4, 10, 8)]
```
