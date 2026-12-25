---
title: Words by the Company They Keep
topic: language
difficulty: Easy
summary: Collect skip-gram training pairs, thinning out the commonest words first.
entry: pairs
params: text:ints, frequency:array, window, threshold:float, draws:array
best: O(n window)
tags: word2vec, skip-gram, subsampling
compare: exact
---
Words that turn up in similar places tend to mean similar things. Word2vec learns from pairs: a word, and another word near it.

First thin out words like "the". A word with frequency $f$ (its share of all the text) is kept with probability $\min(1, \sqrt{t / f})$, where $t$ is `threshold`. Keep the word at place `i` when `draws[i]` is **below** that probability. The words that stay close up, so that distances are measured after the thinning.

Then, for each remaining word from left to right, pair it with every other word at most `window` places away, also from left to right.

`text` holds word numbers, and `frequency[w]` is the frequency of word `w`. Return a list of `[centre, neighbour]` pairs.

## Starter
```python
import numpy as np

def pairs(text, frequency, window, threshold, draws):
    # Return the list of [centre word, neighbouring word].
    pass
```

## Solution
```python
import numpy as np

def pairs(text, frequency, window, threshold, draws):
    chance = np.minimum(1, np.sqrt(threshold / frequency[text]))
    kept = text[draws < chance].tolist()
    out = []
    for i, centre in enumerate(kept):
        for j in range(max(0, i - window), min(len(kept), i + window + 1)):
            if j != i:
                out.append([centre, kept[j]])
    return out
```

## Why
"The" sits beside nearly every noun, so ten thousand pairs with "the" teach almost nothing. Dropping most of them speeds up training, and as the survivors close up, each window reaches further into the words that carry meaning.

The square root is gentle. A word a hundred times over the threshold is kept one time in ten, and not one time in a hundred.

The window decides what "similar" comes to mean. A narrow one, of two or so, groups words that can stand in for each other, like "cup" and "mug". A wide one groups words on the same subject, like "cup" and "kettle".

## Hints
- `frequency[text]` looks up the frequency at each place.
- Thin the text first, then build windows over what is left.

## Cases
```python
rng = np.random.default_rng(75)
examples = [[[0, 1, 2], [0.1, 0.1, 0.1], 1, 1, [0, 0, 0]], [[0, 1, 0, 2], [0.5, 0.25, 0.25], 1, 0.02, [0.9, 0.1, 0.1, 0.2]]]
def args(n, v, w, t):
    f = rng.random(v) + 0.05
    return [rng.integers(0, v, n), (f / f.sum()).round(4), w, t, rng.random(n).round(4)]
tests = [args(8, 4, 2, 0.1), args(30, 10, 3, 0.02), args(12, 3, 1, 1.0), args(5, 3, 9, 0.5)]
```
