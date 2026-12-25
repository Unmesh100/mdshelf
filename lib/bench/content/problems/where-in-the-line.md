---
title: Where Am I in the Line?
topic: language
difficulty: Easy
summary: Give every position its own pattern of sines and cosines.
entry: positions
params: length, width
best: O(length width)
tags: positional encoding, transformer
---
Attention treats a sentence as a bag of words: shuffle them and it sees the same thing. The original transformer adds a pattern to each word that says where it stands.

For position $p$ and column pair $i = 0, 1, \dots, \text{width}/2 - 1$:

$$PE_{p,\,2i} = \sin\!\left(\frac{p}{10000^{2i/\text{width}}}\right) \qquad PE_{p,\,2i+1} = \cos\!\left(\frac{p}{10000^{2i/\text{width}}}\right)$$

`width` is even. Return an array of shape `(length, width)`.

## Starter
```python
import numpy as np

def positions(length, width):
    # Return the (length, width) table of position patterns.
    pass
```

## Solution
```python
import numpy as np

def positions(length, width):
    p = np.arange(length)[:, None]                     # (length, 1)
    speed = 10000.0 ** (-np.arange(0, width, 2) / width)   # (width / 2,)
    out = np.zeros((length, width))
    out[:, 0::2] = np.sin(p * speed)
    out[:, 1::2] = np.cos(p * speed)
    return out
```

## Why
Think of the hands of a clock. The first pair of columns spins quickly and tells neighbours apart; the last turns so slowly that it hardly moves over a whole page. Together they give each position a pattern of its own, with every value between -1 and 1.

The sine and cosine come in pairs for a reason. Moving on by $k$ places is the same rotation of each pair, wherever you start, so "three words back" looks alike everywhere in the text, and a layer can learn it.

Newer models drop the added pattern and rotate the queries and keys instead. That is the same idea, put straight into the attention score.

## Hints
- Shape the positions as a column and the speeds as a row, and let them broadcast.
- `out[:, 0::2]` selects the even columns.

## Cases
```python
examples = [[2, 4]]
tests = [[1, 2], [10, 6], [40, 16]]
def check(f):
    P = f(50, 8); d = lambda a, b: P[a] @ P[b]
    assert np.isclose(d(3, 9), d(20, 26))
```
