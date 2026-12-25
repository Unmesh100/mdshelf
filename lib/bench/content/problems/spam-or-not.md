---
title: Words That Give It Away
topic: tables
difficulty: Medium
summary: Train a naive Bayes text classifier with smoothing, and work in logs.
entry: naive_bayes
params: counts:array, labels:ints, new:array
best: O(nv)
tags: naive bayes, smoothing, text
reads: learning-systems/09-sorting-support-messages
---
Each row of `counts` says how often each word of a small vocabulary appears in one message, and `labels` says which kind of message it is (`0` to `k - 1`, each seen at least once).

Learn two things:

- the log share of each kind among the messages;
- for each kind, the log chance of each word: the word's total count in that kind **plus 1**, over all the words in that kind **plus the size of the vocabulary**.

The score of a new message for a kind is the kind's log share plus, for each word, its count times its log chance. Return the `(m, k)` table of scores turned into probabilities: each row adds up to 1. Long messages have scores near `-10,000`, so take care not to underflow.

## Starter
```python
import numpy as np

def naive_bayes(counts, labels, new):
    # Return the chance of each kind for every new message.
    pass
```

## Solution
```python
import numpy as np

def naive_bayes(counts, labels, new):
    kinds = labels.max() + 1
    prior = np.log(np.bincount(labels) / len(labels))
    totals = np.array([counts[labels == c].sum(axis=0) for c in range(kinds)]) + 1   # (k, v)
    word = np.log(totals / totals.sum(axis=1, keepdims=True))
    score = prior + new @ word.T                                                     # (m, k)
    score = score - score.max(axis=1, keepdims=True)   # shift before exp, so the best is exp(0)
    p = np.exp(score)
    return p / p.sum(axis=1, keepdims=True)
```

## Why
The model is called naive because it treats words as independent once the kind is known. They are not, but the *ranking* of the kinds usually survives, and training is a single pass of counting.

Adding 1 to every count is Laplace smoothing. Without it, one word never seen in a kind has a chance of 0, and that single word vetoes everything else in the message.

Multiplying thousands of small chances gives 0 in floating point, for every kind, and the comparison is lost. Adding logs avoids it. Shifting by the largest score before `exp` changes nothing in the final ratio and keeps the numbers in range.

The independence assumption does have a cost: repeated evidence is counted twice, so the probabilities crowd towards 0 and 1. Trust the order more than the numbers.

## Hints
- Sum the rows of each kind to get its word totals, then add 1.
- `new @ word.T` scores every message for every kind.
- Subtract each row's maximum before `np.exp`.

## Cases
```python
rng = np.random.default_rng(31)
examples = [[[[2, 0], [0, 2]], [0, 1], [[1, 0], [1, 1]]]]
def data(n, v, k, m, scale):
    y = np.concatenate([np.arange(k), rng.integers(0, k, n - k)])
    rates = rng.random((k, v)) * scale
    return [rng.poisson(rates[y]), y, rng.poisson(rates[rng.integers(0, k, m)])]
tests = [data(6, 5, 2, 4, 2), data(40, 20, 3, 10, 3), data(10, 8, 2, 3, 900)]
def check(f):
    assert np.isfinite(f(np.array([[5.0, 1], [1, 5]]), np.array([0, 1]), np.array([[9000.0, 8000]]))).all()
```
