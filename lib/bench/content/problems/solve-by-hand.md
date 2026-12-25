---
title: Solve It the Way You Did at School
topic: algebra
difficulty: Medium
summary: Solve a set of linear equations by elimination, choosing a safe pivot each time.
entry: solve
params: A:array, b:array
best: O(n^3)
tags: gaussian elimination, pivoting
---
Three kinds of box have unknown weights, and you have three weighings of mixed piles. That is a system $Ax = b$.

Solve it by elimination:

1. For each column in turn, find the row at or below the diagonal with the **largest absolute value** in that column, and swap it up. This is the pivot.
2. Subtract multiples of the pivot row from the rows below, so the column becomes zero under the diagonal.
3. Work back up from the last row to find $x$.

`A` is square and can always be solved. Do not call `np.linalg.solve` or `np.linalg.inv`.

## Starter
```python
import numpy as np

def solve(A, b):
    # Return x such that A @ x equals b.
    pass
```

## Solution
```python
import numpy as np

def solve(A, b):
    M = np.column_stack([A, b]).astype(float)       # work on a copy, with b as an extra column
    n = len(b)
    for c in range(n):
        p = c + np.argmax(np.abs(M[c:, c]))         # the safest row to divide by
        M[[c, p]] = M[[p, c]]
        factors = M[c + 1:, c] / M[c, c]
        M[c + 1:] -= factors[:, None] * M[c]        # clear the column below the pivot
    x = np.zeros(n)
    for r in range(n - 1, -1, -1):                  # last unknown first
        x[r] = (M[r, -1] - M[r, r + 1:n] @ x[r + 1:]) / M[r, r]
    return x
```

## Why
Elimination turns the system into a triangle, which can be read from the bottom: the last row has one unknown, the row above has two, one of them already known.

Swapping for the largest pivot is not a detail. Dividing by a tiny number makes huge factors, and rounding errors grow with them. With a pivot of exactly 0 the method simply stops, although the system may be perfectly solvable, as `[[0, 1], [1, 0]]` shows.

Library solvers do exactly this, in blocks that suit the processor's memory. When you need $A^{-1}b$, always solve; forming the inverse costs more and is less accurate.

## Hints
- Put `b` beside `A` as one more column, so row operations carry it along.
- `M[[c, p]] = M[[p, c]]` swaps two rows.
- After elimination, start with the last unknown and work upwards.

## Cases
```python
rng = np.random.default_rng(9)
examples = [[[[2, 1], [1, 3]], [5, 10]], [[[0, 1], [1, 0]], [7, 4]]]
tests = [[(rng.normal(size=(n, n)) * 3 + np.eye(n) * 4).round(2), rng.normal(size=n).round(2)] for n in [1, 3, 5, 8]] + [[[[0, 2, 1], [1, 0, 0], [3, 0, 1]], [4, 1, 5]]]
def check(f):
    for n in (2, 6, 20):
        A, b = rng.normal(size=(n, n)), rng.normal(size=n)
        assert np.allclose(A @ f(A, b), b)
```
