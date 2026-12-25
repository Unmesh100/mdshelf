---
title: Pull Together, Push Apart
topic: language
difficulty: Medium
summary: Take one word2vec training step with negative samples.
entry: sgns_step
params: centre:array, context:array, negatives:array, rate:float
best: O(kd)
tags: word2vec, negative sampling, gradient
---
Pulling the vectors of neighbouring words together is not enough, because making every vector the same would do that perfectly. So each true pair comes with a few random words to push away from.

`centre` is the centre word's vector $c$, `context` is its true neighbour's vector $o$, and `negatives` has one row $n_j$ for each random word. The loss is

$$L = -\ln \sigma(c \cdot o) - \sum_j \ln \sigma(-c \cdot n_j)$$

Return `[loss, centre, context, negatives]`: the loss before the step, and the three sets of vectors after one step of gradient descent with step size `rate`. Work out all the gradients from the original vectors.

## Starter
```python
import numpy as np

def sgns_step(centre, context, negatives, rate):
    # Return [loss, new centre, new context, new negatives].
    pass
```

## Solution
```python
import numpy as np

def sgns_step(centre, context, negatives, rate):
    sigmoid = lambda a: 1 / (1 + np.exp(-a))
    good = context @ centre
    bad = negatives @ centre
    loss = np.logaddexp(0, -good) + np.logaddexp(0, bad).sum()
    pull = sigmoid(good) - 1          # negative: the true pair should score higher
    push = sigmoid(bad)               # positive: the random pairs should score lower
    d_centre = pull * context + push @ negatives
    return [loss, centre - rate * d_centre, context - rate * pull * centre, negatives - rate * push[:, None] * centre]
```

## Why
Each pair becomes a yes-or-no question, "did these two really appear together?", and the gradient is again *predicted minus wanted*. A true pair that already scores near 1 hardly moves, and neither does a random pair near 0.

The honest alternative is a softmax over the whole vocabulary, which needs a dot product with every one of 100,000 words for each step. Five or ten random words do nearly as well.

They are drawn from the words' frequencies raised to the power 0.75, which gives rare words a bit more than their share. A few of the "random" words will be true neighbours by chance. It does not matter, because it averages out.

The same recipe, one good match against many poor ones, trains today's search embeddings and the models that connect pictures with captions.

## Hints
- $-\ln \sigma(x)$ is `np.logaddexp(0, -x)`.
- The slope of $-\ln \sigma(x)$ is $\sigma(x) - 1$; the slope of $-\ln \sigma(-x)$ is $\sigma(x)$.
- `push @ negatives` adds the random vectors up, each with its own weight.

## Cases
```python
rng = np.random.default_rng(76)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[1, 0], [0, 1], [[1, 1]], 0.5]]
tests = [[r(d), r(d), r(k, d), lr] for d, k, lr in [(2, 1, 0.1), (5, 5, 0.05), (8, 10, 1.0)]]
def check(f):
    c, o, N = r(3), r(3), r(4, 3); _, c2, o2, N2 = f(c, o, N, 1.0); L = lambda *a: f(*a, 0.0)[0]
    for i in range(3):
        e = np.zeros(3); e[i] = 1e-5
        assert abs((L(c + e, o, N) - L(c - e, o, N)) / 2e-5 - (c - c2)[i]) < 1e-6
        assert abs((L(c, o + e, N) - L(c, o - e, N)) / 2e-5 - (o - o2)[i]) < 1e-6
```
