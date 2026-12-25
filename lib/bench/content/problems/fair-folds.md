---
title: Folds That Do Not Peek
topic: measuring
difficulty: Medium
summary: Split rows into cross-validation folds that keep each customer in one place.
entry: group_folds
params: groups:ints, folds
best: O(n + g log g + g folds)
tags: cross-validation, leakage, groups
compare: exact
reads: learning-systems/03-features-without-leaks
---
Several rows come from the same customer. If some land in training and others in validation, the model can recognise the customer instead of learning the pattern, and the score looks better than it is.

Assign whole groups to folds so that the folds come out as even as possible:

1. Count the rows of each group.
2. Take the groups from largest to smallest, breaking ties by lower group number.
3. Put each into the fold with the fewest rows so far, breaking ties by lower fold number.

Return the fold number of every row.

## Starter
```python
import numpy as np

def group_folds(groups, folds):
    # Return the fold of each row. Rows of one group share a fold.
    pass
```

## Solution
```python
import numpy as np

def group_folds(groups, folds):
    names, member, size = np.unique(groups, return_inverse=True, return_counts=True)
    load = np.zeros(folds, dtype=int)
    home = np.zeros(len(names), dtype=int)
    for g in np.argsort(-size, kind="stable"):   # largest first
        f = int(np.argmin(load))                 # the emptiest fold
        home[g] = f
        load[f] += size[g]
    return home[member]
```

## Why
The question cross-validation should answer is "how will this do on people it has never met?" Splitting by row answers a different one: "how will this do on people it already knows?" The gap between the two is often the biggest surprise in a project.

Placing the largest groups first leaves the small ones to even things out at the end. It is not always perfect, since perfect balance is a hard puzzle, but it is quick and close.

The same thinking applies to anything that ties rows together: photos of one animal, readings from one sensor, sentences from one document. For time, split so that validation always comes later than training.

## Hints
- `np.unique` can return each row's group position and the size of each group.
- Keep a running count of rows in each fold.

## Cases
```python
rng = np.random.default_rng(39)
examples = [[[7, 7, 7, 2, 2, 5], 2], [[1, 1, 1], 2]]
tests = [[rng.integers(0, g, n), f] for n, g, f in [(10, 4, 3), (60, 12, 5), (40, 40, 4)]]
def check(f):
    g = rng.integers(0, 15, 100); r = f(g, 4)
    assert all(len(set(r[g == k])) == 1 for k in set(g.tolist()))
```
