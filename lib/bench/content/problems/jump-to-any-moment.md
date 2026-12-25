---
title: Jump to Any Moment
topic: making
difficulty: Easy
summary: Add many steps of noise in one go, then undo it if you know the noise.
entry: add_noise
params: x0:array, noise:array, kept:array, t:ints
best: O(nd)
tags: diffusion, forward process
reads: generative-systems/06-pictures-from-noise
---
To train at step 700 you do not need to add noise 700 times. Many small helpings of bell-curve noise add up to one large helping, so you can jump:

$$x_t = \sqrt{\bar\alpha_t}\; x_0 + \sqrt{1 - \bar\alpha_t}\; \epsilon$$

`x0` and `noise` are `(n, d)`, one picture to a row. `kept` holds $\bar\alpha$ for every step, and `t[i]` is the step for picture `i`.

Return `[xt, back]`: the noisy pictures, and the originals worked out again from `xt` and `noise` by turning the formula round.

## Starter
```python
import numpy as np

def add_noise(x0, noise, kept, t):
    # Return [noisy pictures, originals recovered from them].
    pass
```

## Solution
```python
import numpy as np

def add_noise(x0, noise, kept, t):
    a = kept[t][:, None]                            # one value for each picture, as a column
    xt = np.sqrt(a) * x0 + np.sqrt(1 - a) * noise
    back = (xt - np.sqrt(1 - a) * noise) / np.sqrt(a)
    return [xt, back]
```

## Why
The two weights are square roots because it is variances that add. If the picture and the noise both have a variance of 1, the mix has $\bar\alpha + (1 - \bar\alpha) = 1$ as well, so the network sees inputs of the same size at every step.

The jump is what makes training practical. Each batch takes random pictures at random moments, and no picture has to be walked through its whole history.

The second line shows what the network is for. If something could look at `xt` and say what the noise was, the picture would follow by simple arithmetic. So that is what the model is trained to do: guess the noise.

Near the end $\sqrt{\bar\alpha}$ is tiny, and dividing by it blows up any small mistake in the guess. That is why generation takes many small steps instead of one long jump.

## Hints
- `kept[t]` has one number for each picture; `[:, None]` makes it a column.
- Solve the formula for $x_0$.

## Cases
```python
rng = np.random.default_rng(81)
examples = [[[[1, 2]], [[0, 1]], [0.64, 0.36], [0]]]
def args(n, d, T):
    return [rng.normal(size=(n, d)).round(2), rng.normal(size=(n, d)).round(2), np.linspace(0.99, 0.05, T).round(4), rng.integers(0, T, n)]
tests = [args(1, 1, 3), args(4, 6, 10), args(8, 3, 50)]
```
