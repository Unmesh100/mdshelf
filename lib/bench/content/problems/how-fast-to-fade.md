---
title: How Fast Should It Fade?
topic: making
difficulty: Easy
summary: Plan how a picture dissolves into noise, in a straight line or along a cosine.
entry: noise_plan
params: steps, kind
best: O(steps)
tags: diffusion, noise schedule
reads: generative-systems/06-pictures-from-noise
---
A diffusion model learns by watching pictures dissolve. The plan says how much noise is added at each of `steps` steps.

- `kind = "linear"`: the noise amounts $\beta_1 \dots \beta_T$ run evenly from `0.0001` to `0.02`.
- `kind = "cosine"`: let $g(t) = \cos^2\!\left(\dfrac{t/T + 0.008}{1.008} \cdot \dfrac{\pi}{2}\right)$ for $t = 0 \dots T$. Then $\beta_t = 1 - g(t)/g(t-1)$, never more than `0.999`.

Return `[beta, kept]`, two arrays of length `steps`. `kept[t]` is $\bar\alpha_t = \prod_{s \le t} (1 - \beta_s)$: how much of the original picture's *variance* is left after that step.

## Starter
```python
import numpy as np

def noise_plan(steps, kind):
    # Return [noise added at each step, share of the picture left after each step].
    pass
```

## Solution
```python
import numpy as np

def noise_plan(steps, kind):
    if kind == "linear":
        beta = np.linspace(0.0001, 0.02, steps)
    else:
        t = np.arange(steps + 1) / steps
        g = np.cos((t + 0.008) / 1.008 * np.pi / 2) ** 2
        beta = np.minimum(1 - g[1:] / g[:-1], 0.999)
    return [beta, np.cumprod(1 - beta)]
```

## Why
Each step shrinks the picture a little and adds fresh noise. Shrinkages multiply, so what is left after many steps is a running product.

With the straight-line plan the picture is nearly gone well before the end, and the last part of the training is spent on what is already pure noise. The cosine plan was designed backwards: choose how much picture should be left at each moment, then work out the noise that gets there. It spends more of the steps in the middle, where there is something to learn.

Both numbers were tuned for 1,000 steps. The linear plan with only 50 steps leaves over half of the picture's variance at the end, so a model trained that way never sees pure noise, and yet it is asked to begin from it.

## Hints
- `np.cumprod(1 - beta)` is the running product.
- For the cosine, work out `g` at `steps + 1` moments and compare neighbours.

## Cases
```python
examples = [[3, "linear"], [4, "cosine"]]
tests = [[1, "linear"], [50, "linear"], [50, "cosine"], [300, "cosine"]]
```
