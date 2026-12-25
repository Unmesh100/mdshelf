---
title: The Forger and the Judge
topic: making
difficulty: Medium
summary: Compute both sides of a GAN's contest, and see why the forger's loss was changed.
entry: gan_losses
params: real:array, fake:array
best: O(n)
tags: gan, adversarial training
---
A forger makes pictures, and a judge says how likely each is to be real. They train against each other.

`real` and `fake` hold the judge's raw scores for real and forged pictures; $\sigma(\text{score})$ is the chance it gives to "real".

- The judge's loss is the mean of $-\ln \sigma(\text{real})$ plus the mean of $-\ln(1 - \sigma(\text{fake}))$.
- The forger's first loss, from the original game, is the mean of $\ln(1 - \sigma(\text{fake}))$.
- The forger's working loss is the mean of $-\ln \sigma(\text{fake})$.

Return `[judge, first, working, slope_first, slope_working]`. The last two are the average **size** (absolute value) of the gradient that each forger loss sends to a fake score, before dividing by `n`. Stay accurate for scores of 1,000 and more.

## Starter
```python
import numpy as np

def gan_losses(real, fake):
    # Return [judge's loss, forger's first loss, working loss, slope of each forger loss].
    pass
```

## Solution
```python
import numpy as np

def gan_losses(real, fake):
    softplus = lambda a: np.logaddexp(0, a)          # ln(1 + e^a), safe for any a
    p = np.exp(-softplus(-fake))                     # sigmoid(fake)
    judge = softplus(-real).mean() + softplus(fake).mean()
    first = -softplus(fake).mean()
    working = softplus(-fake).mean()
    return [judge, first, working, p.mean(), (1 - p).mean()]
```

## Why
Both forger losses want the same thing, a higher score for the fakes. The difference is *when* they push. The slope of the first is $\sigma$, which is nearly 0 when the judge is sure that a picture is fake. That is the start of training, when the forger has everything to learn. The working loss has slope $1 - \sigma$, which is largest exactly then.

It is a good example of two losses with the same best answer and very different roads to it.

The contest is delicate. If the judge is far ahead, the forger learns nothing; if the forger finds one picture that always works, it may paint nothing else. Diffusion models are slower to generate but simply minimise one loss, which is a large part of why they took over.

## Hints
- $-\ln \sigma(a) = \ln(1 + e^{-a})$ and $-\ln(1 - \sigma(a)) = \ln(1 + e^{a})$.
- `np.logaddexp(0, a)` computes $\ln(1 + e^a)$ without overflow.

## Cases
```python
rng = np.random.default_rng(85)
examples = [[[2, 1], [-1, 0]], [[0], [-1000]]]
tests = [[(rng.normal(size=n) * s + 1).round(2), (rng.normal(size=m) * s - 1).round(2)] for n, m, s in [(3, 3, 1), (10, 6, 4), (5, 8, 900)]]
```
