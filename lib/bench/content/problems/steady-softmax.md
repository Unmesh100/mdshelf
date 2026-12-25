---
title: Softmax Without the Explosion
topic: networks
difficulty: Easy
summary: Turn scores into probabilities, even when the scores are in the thousands.
entry: softmax
params: scores:array, temperature:float
best: O(nk)
tags: softmax, numerical stability
---
A network ends with one raw score for each choice. Softmax turns every row of scores into probabilities:

$$p_i = \frac{e^{s_i / T}}{\sum_j e^{s_j / T}}$$

`temperature` $T$ is above 0. Low values sharpen the row towards its largest score, and high ones flatten it.

Written as it stands, the formula breaks: `np.exp(1000)` is infinity, and infinity over infinity is `nan`. Return the right answer for scores of any size. `scores` has shape `(n, k)`.

## Starter
```python
import numpy as np

def softmax(scores, temperature):
    # Return an (n, k) array whose rows add up to 1.
    pass
```

## Solution
```python
import numpy as np

def softmax(scores, temperature):
    z = scores / temperature
    z = z - z.max(axis=1, keepdims=True)   # the largest becomes 0, so exp never overflows
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)
```

## Why
Subtracting the same number from every score multiplies the top and the bottom by the same factor, so nothing changes on paper. In floating point it changes everything: the largest exponent becomes 0, `exp` gives at most 1, and very low scores fade to 0, which is what they should be.

The same shift is worth knowing by its other name, the log-sum-exp trick. Whenever you see a sum of exponentials, take the largest out first.

## Hints
- Adding a constant to every score in a row does not change its probabilities.
- Choose the constant that makes the largest score 0.

## Cases
```python
rng = np.random.default_rng(50)
examples = [[[[1, 1], [0, 2]], 1], [[[1000, 1001, 1002]], 1]]
tests = [[rng.normal(size=(4, 5)).round(2), 0.5], [rng.normal(size=(3, 3)).round(2) * 5000, 1.0], [(rng.normal(size=(2, 8)) * 3).round(2), 10.0], [[[-2000, -2001]], 0.7]]
```
