---
title: The Best Question to Ask
topic: tables
difficulty: Medium
summary: Find the single threshold that splits labelled rows most cleanly.
entry: best_split
params: X:array, y:ints
best: O(d n log n)
tags: decision tree, information gain, entropy
reads: learning-systems/04-from-baseline-to-model
---
A decision tree asks one question at a time: "is this column at most that value?" The best question is the one that leaves the least uncertainty about the label.

The uncertainty of a group is its entropy, $-\sum_c p_c \log_2 p_c$, over the shares of each label. The **gain** of a question is the entropy before, minus the average entropy of the two groups after, weighted by their sizes.

For every column, try every threshold halfway between two neighbouring *different* values. Return `[column, threshold, gain]` for the best. If two questions gain the same (within `1e-12`), prefer the lower column, then the lower threshold. If nothing can be split, return `[-1, 0, 0]`.

## Starter
```python
import numpy as np

def best_split(X, y):
    # Return [column, threshold, gain in bits].
    pass
```

## Solution
```python
import numpy as np

def best_split(X, y):
    def entropy(labels):
        p = np.bincount(labels) / len(labels)
        p = p[p > 0]
        return -(p * np.log2(p)).sum()

    before, best = entropy(y), [-1, 0.0, 0.0]
    for c in range(X.shape[1]):
        values = np.unique(X[:, c])                       # sorted, without repeats
        for t in (values[:-1] + values[1:]) / 2:
            left = X[:, c] <= t
            after = left.mean() * entropy(y[left]) + (~left).mean() * entropy(y[~left])
            if best[0] < 0 or before - after > best[2] + 1e-12:
                best = [c, t, before - after]
    return best
```

## Why
Entropy is the average number of yes-or-no questions needed to pin down a label. The gain is how many of those questions this one saves. Weighting by size stops the tree from being charmed by a split that isolates one lucky row.

Only the midpoints between different values can matter, since any two thresholds in the same gap give the same groups. This solution counts labels afresh for each threshold; a serious implementation sorts each column once and moves rows from right to left, updating the counts as it goes.

Greedy choices can miss. If the label is "exactly one of these two switches is on", neither switch gains anything alone, though the two together decide everything.

## Hints
- Write `entropy(labels)` first and test it on `[0, 1]`, which is 1 bit.
- `np.unique` gives sorted values, and neighbours' averages are the thresholds.
- Compare with a small tolerance so that ties keep the earlier question.

## Cases
```python
rng = np.random.default_rng(26)
examples = [[[[1, 5], [2, 4], [8, 5], [9, 4]], [0, 0, 1, 1]], [[[3], [3]], [0, 1]]]
tests = [[rng.integers(0, 9, (n, d)), rng.integers(0, k, n)] for n, d, k in [(6, 2, 2), (25, 3, 3), (40, 4, 2)]] + [[[[0, 0], [0, 1], [1, 0], [1, 1]], [0, 1, 1, 0]]]
```
