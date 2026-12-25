---
title: Where Does It Settle?
topic: chance
difficulty: Medium
summary: Find the long-run shares of a Markov chain.
entry: settle
params: P:array
best: O(n^3)
tags: markov chain, stationary distribution
---
Hire bikes move between stations. Row `i` of `P` says where a bike at station `i` will be tomorrow: `P[i][j]` is the chance of moving from `i` to `j`, and each row adds up to 1.

Whatever the starting point, the shares of bikes at each station settle to the same mix $\pi$. It is the one that a day of movement leaves alone:

$$\pi P = \pi, \qquad \sum_i \pi_i = 1$$

Return $\pi$. Every station can be reached from every other, so there is exactly one answer. Some of the test chains mix slowly, so solve for it rather than simulating days.

## Starter
```python
import numpy as np

def settle(P):
    # Return the long-run share of each state.
    pass
```

## Solution
```python
import numpy as np

def settle(P):
    n = len(P)
    A = P.T - np.eye(n)        # (P^T - I) pi = 0
    A[-1] = 1                  # one equation is spare: use it for "the shares add up to 1"
    b = np.zeros(n)
    b[-1] = 1
    return np.linalg.solve(A, b)
```

## Why
Rewrite $\pi P = \pi$ as $(P^\top - I)\pi^\top = 0$. That system has $n$ equations but only $n - 1$ carry news, because every bike that leaves one station arrives at another. Replace the spare one with "the shares add up to 1" and there is one solution.

Multiplying by `P` many times also gets there, and it is what you would do for a very large chain. How fast depends on the second-largest eigenvalue: at 0.999, it takes thousands of steps to forget the start.

The settled share is not where bikes *like* to go in a single day. A station can have a modest inflow and still collect bikes, because they rarely leave.

## Hints
- Turn the condition into a linear system with the transpose of `P`.
- One row is redundant. Replace it with a row of ones equal to 1.

## Cases
```python
rng = np.random.default_rng(24)
def chain(n, stay):
    M = rng.random((n, n)) + 0.05
    M = M / M.sum(1, keepdims=True)
    return stay * np.eye(n) + (1 - stay) * M
examples = [[[[0.9, 0.1], [0.5, 0.5]]], [[[0.5, 0.5, 0], [0.25, 0.5, 0.25], [0, 0.5, 0.5]]]]
tests = [[chain(3, 0)], [chain(6, 0.5)], [chain(5, 0.9995)]]
def check(f):
    P = chain(7, 0.2); pi = f(P)
    assert np.allclose(pi @ P, pi) and np.isclose(pi.sum(), 1) and np.allclose(np.linalg.matrix_power(P, 500)[0], pi)
```
