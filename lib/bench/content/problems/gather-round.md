---
title: Gather Round the Centres
topic: tables
difficulty: Medium
summary: Run k-means from given starting centres until nothing moves.
entry: kmeans
params: X:array, centres:array, steps
best: O(steps n k d)
tags: k-means, clustering
---
A bakery wants `k` pick-up points for its regular customers. K-means finds them by repeating two moves:

1. **Assign** each point to its nearest centre (the lower number on a tie).
2. **Move** each centre to the average of its points. A centre with no points stays where it is.

Start from `centres`, and stop after `steps` rounds or as soon as a round leaves every centre exactly where it was. Then assign once more with the final centres.

Return `[centres, labels, inertia]`, where the inertia is the sum of squared distances from each point to its centre.

## Starter
```python
import numpy as np

def kmeans(X, centres, steps):
    # Return [centres, labels, inertia].
    pass
```

## Solution
```python
import numpy as np

def kmeans(X, centres, steps):
    def assign(C):
        squared = ((X[:, None, :] - C[None, :, :]) ** 2).sum(axis=2)
        return squared.argmin(axis=1), squared.min(axis=1).sum()

    C = centres.copy()
    for _ in range(steps):
        labels, _ = assign(C)
        moved = C.copy()
        for k in range(len(C)):
            if (labels == k).any():
                moved[k] = X[labels == k].mean(axis=0)
        if (moved == C).all():
            break
        C = moved
    labels, inertia = assign(C)
    return [C, labels, inertia]
```

## Why
Neither move can make the inertia larger. Assigning picks the nearest centre, which is the best choice with the centres fixed; the average is the point with the smallest total squared distance to its group, which is the best choice with the groups fixed. A number that only falls, over a finite number of ways to group the points, must stop.

It stops at *a* resting place, not always the best one. Two centres can end up sharing one clump while another clump goes short. The usual cure is to start several times from spread-out points and keep the lowest inertia.

The inertia always falls as `k` grows, down to 0 with a centre for every point, so it cannot choose `k` by itself.

## Hints
- `argmin(axis=1)` over an `(n, k)` table of squared distances assigns the points.
- Check that a cluster has points before taking its mean.
- Work on a copy so the starting centres are not changed.

## Cases
```python
rng = np.random.default_rng(28)
def blobs(n, k, d):
    m = rng.normal(size=(k, d)) * 6
    return (m[rng.integers(0, k, n)] + rng.normal(size=(n, d))).round(2)
examples = [[[[0, 0], [0, 2], [9, 9], [9, 7]], [[0, 0], [9, 9]], 10]]
X1, X2, X3 = blobs(12, 2, 2), blobs(40, 3, 3), blobs(15, 2, 1)
tests = [[X1, X1[:2], 1], [X2, X2[:3], 50], [X3, np.array([[0.0], [500.0], [1.0]]), 20]]
```
