---
title: One Step Back from the Noise
topic: making
difficulty: Medium
summary: Remove one step of noise the way DDPM does, given the network's guess.
entry: step_back
params: x:array, guess:array, beta:array, t, noise:array
best: O(d)
tags: diffusion, sampling, ddpm
reads: generative-systems/06-pictures-from-noise
---
You have a noisy picture `x` at step `t` (counting from 0) and the network's `guess` at the noise in it. Take one step towards a clean picture.

With $\alpha_t = 1 - \beta_t$ and $\bar\alpha_t$ the running product of the $\alpha$s:

$$\text{mean} = \frac{1}{\sqrt{\alpha_t}} \left( x - \frac{\beta_t}{\sqrt{1 - \bar\alpha_t}} \, \text{guess} \right)$$

If `t` is above 0, add fresh noise with a standard deviation of $\sqrt{\dfrac{1 - \bar\alpha_{t-1}}{1 - \bar\alpha_t} \beta_t}$. At step 0 add none.

`beta` holds the noise plan for every step, and `noise` is the fresh noise to use. Return the new picture.

## Starter
```python
import numpy as np

def step_back(x, guess, beta, t, noise):
    # Return the picture at step t - 1 (or the finished one, if t is 0).
    pass
```

## Solution
```python
import numpy as np

def step_back(x, guess, beta, t, noise):
    kept = np.cumprod(1 - beta)
    mean = (x - beta[t] / np.sqrt(1 - kept[t]) * guess) / np.sqrt(1 - beta[t])
    if t == 0:
        return mean                                    # the last step stays clean
    spread = np.sqrt((1 - kept[t - 1]) / (1 - kept[t]) * beta[t])
    return mean + spread * noise
```

## Why
Only a small part of the guessed noise is removed, $\beta_t / \sqrt{1 - \bar\alpha_t}$ of it, because the guess at a very noisy picture is only a rough direction. The next step looks again at a slightly cleaner picture and guesses better.

Adding noise while removing noise looks odd. The reason is that a noisy picture could have come from many slightly less noisy ones. Always taking the average of them gives something blurred. The fresh noise picks one.

The last step has nothing after it to clean up, so noise added there would stay in the picture as grain. Leaving out the `t == 0` case is a common slip, and it shows as a faint speckle.

## Hints
- `np.cumprod(1 - beta)` gives every $\bar\alpha$.
- Handle `t == 0` before you look up `kept[t - 1]`.

## Cases
```python
rng = np.random.default_rng(82)
examples = [[[1, 1], [0.5, -0.5], [0.1, 0.2], 1, [0, 1]], [[1], [0.5], [0.1, 0.2], 0, [9]]]
def args(d, T, t):
    r = lambda: rng.normal(size=d).round(2)
    return [r(), r(), np.linspace(0.001, 0.2, T).round(5), t, r()]
tests = [args(3, 5, 4), args(8, 20, 0), args(6, 50, 25)]
```
