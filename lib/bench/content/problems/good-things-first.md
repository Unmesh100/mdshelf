---
title: Good Things First
topic: measuring
difficulty: Medium
summary: Score a ranked list with NDCG, which pays more for good items near the top.
entry: ndcg
params: relevance:array, scores:array, k
best: O(n log n)
tags: ranking, ndcg, recommendations
reads: learning-systems/10-suggesting-recipes
---
A search page shows `k` recipes. Each has a true `relevance` (0 is useless, higher is better) and a model's score. Sort by score, highest first, keeping the original order on ties, and add up the gains of the first `k`, shrinking them down the page:

$$\text{DCG@}k = \sum_{i=1}^{k} \frac{2^{\text{rel}_i} - 1}{\log_2(i + 1)}$$

Divide by the DCG of the best possible order, so a perfect page scores 1. If nothing is relevant, return 0. `k` may be larger than the list.

## Starter
```python
import numpy as np

def ndcg(relevance, scores, k):
    # Return the normalised discounted cumulative gain at k.
    pass
```

## Solution
```python
import numpy as np

def ndcg(relevance, scores, k):
    def dcg(rel):
        top = rel[:k]
        return ((2 ** top - 1) / np.log2(np.arange(len(top)) + 2)).sum()
    shown = relevance[np.argsort(-scores, kind="stable")]
    ideal = dcg(np.sort(relevance)[::-1])
    return dcg(shown) / ideal if ideal > 0 else 0.0
```

## Why
People read from the top and give up. The logarithm in the bottom line models that gently: position 1 counts in full, position 3 half, position 7 a third.

The $2^{\text{rel}} - 1$ on top makes one excellent result worth more than several decent ones. It is a choice, not a law, and some teams use the relevance itself. Check which before comparing numbers with anyone.

Dividing by the ideal makes different searches comparable, since one query may have ten good answers and another only one. It also hides something: a page full of poor recipes, shown in the best order, still scores 1.

## Hints
- Position 1 is divided by `log2(2)`, position 2 by `log2(3)`.
- The best order is the relevances sorted from high to low.

## Cases
```python
rng = np.random.default_rng(36)
examples = [[[3, 0, 2], [0.2, 0.9, 0.5], 3], [[0, 0], [0.5, 0.1], 2]]
tests = [[rng.integers(0, 4, n), rng.random(n).round(2), k] for n, k in [(4, 2), (20, 10), (5, 50), (12, 1)]]
```
