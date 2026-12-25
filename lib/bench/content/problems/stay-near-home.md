---
title: A Small Code with Room to Breathe
topic: making
difficulty: Medium
summary: Compute the VAE loss, with its sampling trick and its pull towards the centre.
entry: vae_loss
params: x:array, mean:array, logvar:array, noise:array, D:array, beta:float
best: O(n z d)
tags: vae, kl divergence, reparameterisation
---
An autoencoder squeezes a picture into a short code and rebuilds it. A *variational* one gives each picture a small cloud of codes, so that the space between the clouds makes sense too and new pictures can be drawn from it.

For `n` pictures `x` of shape `(n, d)`, the encoder has produced a `mean` and a `logvar` (the log of the variance) for each of `z` code numbers. Then:

1. Draw a code: $c = \text{mean} + e^{\text{logvar}/2} \cdot \text{noise}$.
2. Rebuild the picture: here the decoder is simply `c @ D`, with `D` of shape `(z, d)`.
3. The rebuilding error is the sum of the squared differences for each picture.
4. The pull towards a standard bell curve is, for each picture, $\text{KL} = \tfrac12 \sum_j \left( \text{mean}_j^2 + e^{\text{logvar}_j} - \text{logvar}_j - 1 \right)$.

Return `[loss, error, KL]`, each averaged over the pictures, where the loss is `error + beta * KL`.

## Starter
```python
import numpy as np

def vae_loss(x, mean, logvar, noise, D, beta):
    # Return [loss, rebuilding error, KL], averaged over the pictures.
    pass
```

## Solution
```python
import numpy as np

def vae_loss(x, mean, logvar, noise, D, beta):
    code = mean + np.exp(logvar / 2) * noise          # randomness comes in from outside
    error = ((code @ D - x) ** 2).sum(axis=1).mean()
    kl = 0.5 * (mean ** 2 + np.exp(logvar) - logvar - 1).sum(axis=1).mean()
    return [error + beta * kl, error, kl]
```

## Why
You cannot send a gradient through "pick a random number". Writing the draw as *mean plus spread times noise* moves the randomness outside: the noise is just an input, and the mean and the spread get ordinary gradients.

The two parts of the loss disagree on purpose. Rebuilding wants tiny clouds far apart, one for each picture. The pull wants every cloud to be the same standard bell curve, which would say nothing about the picture. Between them, similar pictures end up with overlapping clouds.

If the pull wins, codes carry no information and every picture is rebuilt as the average one. Watch the KL while you train: if it falls to 0, that is what has happened. Starting with a small `beta` and raising it slowly is the usual cure.

The encoder gives the log of the variance because a variance must be positive, while a network's output can be anything.

## Hints
- `np.exp(logvar / 2)` is the standard deviation.
- Sum over a picture's numbers, then average over the pictures.
- With a mean of 0 and a `logvar` of 0, the KL is exactly 0.

## Cases
```python
rng = np.random.default_rng(84)
r = lambda *s: rng.normal(size=s).round(2)
examples = [[[[1, 0]], [[0]], [[0]], [[1]], [[1, 1]], 1]]
tests = [[r(n, d), r(n, z), r(n, z), r(n, z), r(z, d), b] for n, d, z, b in [(1, 3, 2, 1.0), (5, 6, 3, 0.1), (8, 4, 4, 4.0)]]
def check(f):
    m, lv = np.array([[0.7]]), np.array([[-0.4]]); s = np.exp(-0.2); g = m[0, 0] + s * rng.normal(size=400000)
    mc = (-0.5 * ((g - 0.7) / s) ** 2 - np.log(s) + 0.5 * g ** 2).mean()
    assert abs(f(np.zeros((1, 1)), m, lv, np.zeros((1, 1)), np.zeros((1, 1)), 1.0)[2] - mc) < 0.01
```
