---
title: Four Counts That Explain a Classifier
topic: measuring
difficulty: Easy
summary: Turn scores into precision, recall and F1 at a threshold, without dividing by zero.
entry: report
params: scores:array, truth:ints, threshold:float
best: O(n)
tags: precision, recall, f1
reads: learning-systems/05-measuring-what-matters
---
A model gives each message a score, and you flag those **at or above** `threshold`. Compare the flags with the truth (`1` for a real case):

- precision: of those flagged, the share that are real;
- recall: of the real ones, the share that were flagged;
- F1: twice precision times recall, over their sum.

Any of these whose bottom line is 0 is defined as 0. Return `[hits, false alarms, misses, correct passes, precision, recall, f1]`.

## Starter
```python
import numpy as np

def report(scores, truth, threshold):
    # Return [tp, fp, fn, tn, precision, recall, f1].
    pass
```

## Solution
```python
import numpy as np

def report(scores, truth, threshold):
    flag = scores >= threshold
    real = truth == 1
    tp = int((flag & real).sum())
    fp = int((flag & ~real).sum())
    fn = int((~flag & real).sum())
    tn = int((~flag & ~real).sum())
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return [tp, fp, fn, tn, precision, recall, f1]
```

## Why
Accuracy hides what matters when real cases are rare. If one message in a hundred is urgent, a model that never flags anything is 99% accurate and useless. Its recall says so at once: 0.

Precision and recall pull against each other as the threshold moves, so quoting one without the other means little. F1 is their harmonic mean, which stays low unless both are good. It also treats them as equally important, which they seldom are: missing a gas leak and annoying an engineer do not cost the same. If you know the costs, use them.

## Hints
- `&` and `~` combine arrays of booleans entry by entry.
- Check each bottom line before dividing.

## Cases
```python
rng = np.random.default_rng(34)
examples = [[[0.9, 0.6, 0.4, 0.2], [1, 0, 1, 0], 0.5], [[0.1, 0.2], [1, 0], 0.9]]
tests = [[rng.random(n).round(2), rng.integers(0, 2, n), t] for n, t in [(1, 0.5), (20, 0.3), (60, 0.8)]] + [[[0.7, 0.8], [0, 0], 0.5], [[0.5], [1], 0.5]]
```
