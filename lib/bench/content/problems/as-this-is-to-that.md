---
title: This Is to That as These Are to Those
topic: language
difficulty: Easy
summary: Solve word analogies with vector arithmetic.
entry: analogy
params: vectors:array, a, b, c
best: O(vd)
tags: word2vec, analogy, cosine
---
In a good set of word vectors, directions carry meaning. The step from "walk" to "walked" is much the same as the step from "jump" to "jumped".

Each row of `vectors` is one word. To solve "`a` is to `b` as `c` is to what?", first scale every row to length 1. Then build the target `b - a + c`, and return the number of the word whose vector has the highest cosine similarity to it, **leaving out `a`, `b` and `c`**. On a tie take the lower number.

There are at least four words, and none has a vector of zeros. The target is never zero.

## Starter
```python
import numpy as np

def analogy(vectors, a, b, c):
    # Return the number of the best word.
    pass
```

## Solution
```python
import numpy as np

def analogy(vectors, a, b, c):
    V = vectors / np.linalg.norm(vectors, axis=1, keepdims=True)
    score = V @ (V[b] - V[a] + V[c])   # the target's own length changes no ranking
    score[[a, b, c]] = -np.inf
    return int(np.argmax(score))
```

## Why
Every similarity is divided by the target's length, which is the same for all words, so the ranking does not need it.

Leaving out the three question words is not a small print matter. The nearest word to `b - a + c` is very often `c` or `b` itself, and early reports of vector arithmetic were sometimes less impressive than they sounded because this rule was not mentioned. If you quote an analogy result, say so.

The vectors learn what the text says, habits and prejudices included. A pair such as a job and a gender will be linked if the training text linked them, which matters as soon as the vectors are used to rank people.

## Hints
- Scale all the rows first.
- Set the scores of the three given words to minus infinity.

## Cases
```python
rng = np.random.default_rng(77)
base = rng.normal(size=(6, 5)); step = rng.normal(size=5) * 1.5
W = np.vstack([base, base + step + rng.normal(size=(6, 5)) * 0.05]).round(3)
examples = [[[[1, 0], [1, 1], [3, 0.1], [2.1, 2], [0, -1]], 0, 1, 2]]
tests = [[W, 0, 6, 1], [W, 2, 8, 4], [W, 9, 3, 11], [rng.normal(size=(40, 3)).round(2), 5, 17, 30]]
```
