---
title: Averages with Gaps
topic: arrays
difficulty: Easy
summary: Average each row over the entries that are really there.
entry: masked_mean
params: values:array, present:array
best: O(nm)
tags: masking, padding
---
Weather stations send readings through the week, and some go missing. `values` is an `(n, m)` table, and `present` has the same shape with a 1 where a reading arrived and a 0 where it did not. Whatever number sits in a missing cell is rubbish and must not count.

Return the mean of each row over its present readings. A row with none has a mean of 0.

## Starter
```python
import numpy as np

def masked_mean(values, present):
    # Average each row over the cells where present is 1.
    pass
```

## Solution
```python
import numpy as np

def masked_mean(values, present):
    total = (values * present).sum(axis=1)      # missing cells add nothing
    seen = present.sum(axis=1)
    return total / np.maximum(seen, 1)          # an empty row gives 0 / 1
```

## Why
Multiplying by the mask wipes out the missing cells, and dividing by the number of *present* cells, not by the width of the table, gives an honest mean.

The same three lines pool a sentence's word vectors when sentences are padded to the same length. Forgetting the mask there is a famous quiet bug: short sentences are averaged with padding, and their vectors all drift towards the padding's.

## Hints
- A masked cell should add nothing to the sum.
- Divide by how many are present, not by the width.
- `np.maximum(count, 1)` avoids dividing by zero.

## Cases
```python
rng = np.random.default_rng(7)
examples = [[[[10, 20, 999], [4, 999, 999]], [[1, 1, 0], [1, 0, 0]]], [[[5, 5]], [[0, 0]]]]
tests = [[(rng.normal(size=s) * 10).round(2), rng.integers(0, 2, s)] for s in [(1, 1), (4, 5), (20, 8), (6, 30)]]
```
