---
title: Turn Up the Prompt
topic: making
difficulty: Medium
summary: Steer generation with guidance, and take a deterministic step of any length.
entry: guided_step
params: x:array, with_prompt:array, without:array, scale:float, kept_now:float, kept_next:float
best: O(d)
tags: diffusion, classifier-free guidance, ddim
reads: generative-systems/06-pictures-from-noise
---
A picture model often follows the prompt only loosely. Guidance asks it twice, with and without the prompt, and exaggerates the difference:

$$\epsilon = \epsilon_{\text{without}} + \text{scale} \cdot (\epsilon_{\text{with}} - \epsilon_{\text{without}})$$

Then take a DDIM step, which adds no fresh noise and can skip as many steps as you like:

1. Work out the clean picture this guess implies: $\hat x_0 = \dfrac{x - \sqrt{1 - \bar\alpha}\, \epsilon}{\sqrt{\bar\alpha}}$, with $\bar\alpha$ = `kept_now`.
2. Keep every value of it between -1 and 1.
3. Work out the noise again from the clipped picture, so that the two agree: $\hat\epsilon = \dfrac{x - \sqrt{\bar\alpha}\, \hat x_0}{\sqrt{1 - \bar\alpha}}$.
4. Mix them again for the next moment: $\sqrt{\bar\alpha'}\, \hat x_0 + \sqrt{1 - \bar\alpha'}\, \hat\epsilon$, with $\bar\alpha'$ = `kept_next`.

Return `[next picture, clean picture implied]`.

## Starter
```python
import numpy as np

def guided_step(x, with_prompt, without, scale, kept_now, kept_next):
    # Return [x at the next moment, the clean picture implied by the guess].
    pass
```

## Solution
```python
import numpy as np

def guided_step(x, with_prompt, without, scale, kept_now, kept_next):
    guess = without + scale * (with_prompt - without)
    clean = (x - np.sqrt(1 - kept_now) * guess) / np.sqrt(kept_now)
    clean = np.clip(clean, -1, 1)
    guess = (x - np.sqrt(kept_now) * clean) / np.sqrt(1 - kept_now)   # make them agree again
    return [np.sqrt(kept_next) * clean + np.sqrt(1 - kept_next) * guess, clean]
```

## Why
A scale of 1 is the model as trained, and 0 ignores the prompt. Above 1 the model goes further in the prompt's direction than it ever saw in training: pictures match the words better and vary less, and at high values colours burn out. That is what the clipping is holding back.

Guidance doubles the work, because the network runs twice for every step. Many newer models are trained to imitate their own guided output in one pass.

The step itself redraws the picture for a chosen moment: *this much picture, that much noise*. Since `kept_next` can be any later moment, 1,000 training steps can become 30 at generation time. And because no fresh noise is added, the same starting noise always gives the same picture.

## Hints
- Combine the two guesses first and use the result everywhere after that.
- Recompute the noise after clipping.
- With `kept_next = 1` the result is simply the clean picture.

## Cases
```python
rng = np.random.default_rng(83)
examples = [[[0.5, -0.2], [0.1, 0.2], [0, 0], 2, 0.5, 0.8]]
def args(d, s, a, b):
    r = lambda: rng.normal(size=d).round(2)
    return [r(), r(), r(), s, a, b]
tests = [args(4, 1.0, 0.3, 0.6), args(10, 7.5, 0.05, 0.2), args(6, 0.0, 0.9, 1.0)]
```
