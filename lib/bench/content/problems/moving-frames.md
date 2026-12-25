---
title: Moving Frames
topic: arrays
difficulty: Medium
summary: Cut a long recording into overlapping frames by building the indices.
entry: frames
params: signal:array, size, hop
best: O(n)
tags: windows, indexing
---
A microphone gives one long list of numbers. To look at it a moment at a time, cut it into frames of `size` samples, each starting `hop` samples after the last. Drop samples at the end that do not fill a whole frame.

Return an array of shape `(count, size)`. If the signal is shorter than one frame, return an empty array of shape `(0, size)`.

Build the positions first and index once, rather than collecting slices in a loop.

## Starter
```python
import numpy as np

def frames(signal, size, hop):
    # Return overlapping frames, one for each row.
    pass
```

## Solution
```python
import numpy as np

def frames(signal, size, hop):
    count = max(0, 1 + (len(signal) - size) // hop)
    starts = hop * np.arange(count)[:, None]     # (count, 1)
    inside = np.arange(size)[None, :]            # (1, size)
    return signal[starts + inside]               # every position, picked at once
```

## Why
Think of the table of positions before the table of values. Row `i` starts at `i * hop`, and column `j` is `j` steps further on, so the position is `i * hop + j`. A column of starts plus a row of offsets makes the whole table by broadcasting, and one indexing step reads it.

The count is the part people get wrong. The last frame must *start* no later than `n - size`, so there are `(n - size) // hop + 1` of them: the "plus one" is the frame that starts at zero. The same formula gives the output size of a convolution.

## Hints
- How many frames fit? The last one starts at or before `len(signal) - size`.
- Position `(i, j)` is `i * hop + j`.
- `signal[positions]` with a 2-D array of positions returns a 2-D array.

## Cases
```python
rng = np.random.default_rng(6)
examples = [[[1, 2, 3, 4, 5, 6], 3, 2], [[1, 2, 3, 4], 2, 1]]
tests = [[rng.random(n).round(3), s, h] for n, s, h in [(10, 4, 3), (50, 10, 5), (7, 7, 2), (30, 1, 1), (31, 8, 11)]] + [[[1, 2], 5, 1]]
def check(f):
    x = rng.random(97)
    assert np.allclose(f(x, 9, 4), np.array([x[i:i + 9] for i in range(0, 97 - 9 + 1, 4)]))
```
