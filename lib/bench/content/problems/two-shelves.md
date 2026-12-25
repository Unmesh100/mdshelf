---
title: Did the New Shelf Sell More?
topic: chance
difficulty: Medium
summary: Compare two averages with Welch's t statistic and its degrees of freedom.
entry: welch
params: a:array, b:array
best: O(n)
tags: t-test, experiment
reads: learning-systems/05-measuring-what-matters
---
A shop tries a new shelf in some branches and records daily sales in both groups. The averages differ, but averages always differ a little. Welch's test compares the gap with how much it would wobble by chance, without assuming both groups vary equally.

With sample means $\bar a, \bar b$, sample variances $s_a^2, s_b^2$ (dividing by $n - 1$) and $u = s_a^2 / n_a$, $v = s_b^2 / n_b$:

$$t = \frac{\bar a - \bar b}{\sqrt{u + v}} \qquad \text{df} = \frac{(u + v)^2}{\dfrac{u^2}{n_a - 1} + \dfrac{v^2}{n_b - 1}}$$

Return `[t, df]`. Each group has at least two values, and they are not all equal.

## Starter
```python
import numpy as np

def welch(a, b):
    # Return [t, degrees of freedom].
    pass
```

## Solution
```python
import numpy as np

def welch(a, b):
    u = a.var(ddof=1) / len(a)     # how much the mean of a wobbles, squared
    v = b.var(ddof=1) / len(b)
    t = (a.mean() - b.mean()) / np.sqrt(u + v)
    df = (u + v) ** 2 / (u ** 2 / (len(a) - 1) + v ** 2 / (len(b) - 1))
    return [t, df]
```

## Why
A mean of $n$ values varies less than a single value does: its variance is $s^2 / n$. The gap between two independent means has the two variances added together. So $t$ is the gap measured in units of its own typical wobble. Around 2 or more, chance alone starts to look like a poor explanation.

`ddof=1` matters. The sample mean sits closer to its own sample than the true mean does, so dividing by $n$ makes the spread look too small. NumPy divides by $n$ unless you say otherwise; pandas divides by $n - 1$. The same data can give two answers in one project.

## Hints
- `x.var(ddof=1)` divides by `n - 1`.
- Work out `u` and `v` first; both formulas use them.

## Cases
```python
rng = np.random.default_rng(21)
examples = [[[12, 14, 16], [10, 11, 12]], [[5, 7], [5, 7, 9, 11]]]
tests = [[(rng.normal(20, s, n)).round(2), (rng.normal(21, 2, m)).round(2)] for n, m, s in [(2, 2, 1), (10, 15, 4), (60, 12, 1)]]
```
