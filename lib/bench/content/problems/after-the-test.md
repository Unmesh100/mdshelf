---
title: After the Test Comes Back
topic: chance
difficulty: Easy
summary: Update a belief with Bayes' rule, once for each piece of evidence.
entry: update
params: prior:array, likelihoods:array
best: O(nk)
tags: bayes, posterior
---
A museum's alarm can go off because of a burglar, a cat, or a fault. Before it rings you have a `prior` belief in each cause, adding up to 1. Then evidence arrives, one piece at a time.

`likelihoods` has one row for each piece of evidence and one column for each cause: how likely that evidence is **if** the cause is the true one. The pieces are independent once you know the cause.

After each piece, multiply the current belief by its likelihoods and scale the result to add up to 1. Return the belief after every piece, as an array with the same shape as `likelihoods`.

## Starter
```python
import numpy as np

def update(prior, likelihoods):
    # Return the belief after each row of evidence.
    pass
```

## Solution
```python
import numpy as np

def update(prior, likelihoods):
    belief = prior
    history = []
    for row in likelihoods:
        belief = belief * row            # Bayes' rule, before scaling
        belief = belief / belief.sum()   # the total chance of seeing this evidence
        history.append(belief)
    return np.array(history)
```

## Why
Bayes' rule says that new belief is proportional to old belief times how well the cause explains what you saw. The sum you divide by is the overall chance of the evidence. You never need to work it out separately; it is whatever makes the total 1.

Yesterday's answer is today's prior, so evidence can be taken in any order and in any grouping with the same result. And a cause that starts at exactly 0 stays at 0 whatever happens, which is why it is unwise to rule anything out completely.

## Hints
- Multiply entry by entry, then divide by the sum.
- Keep the result of each step as the starting point of the next.

## Cases
```python
rng = np.random.default_rng(20)
examples = [[[0.01, 0.99], [[0.9, 0.05]]], [[0.2, 0.5, 0.3], [[0.8, 0.1, 0.4], [0.9, 0.6, 0.1]]]]
tests = [[(lambda p: (p / p.sum()))(rng.random(k) + 0.1), (rng.random((n, k)) * 0.9 + 0.05).round(3)] for n, k in [(1, 2), (4, 3), (12, 5)]]
def check(f):
    p, L = np.array([0.3, 0.7]), rng.random((6, 2)) + 0.1
    whole = p * L.prod(0)
    assert np.allclose(f(p, L)[-1], whole / whole.sum())
```
