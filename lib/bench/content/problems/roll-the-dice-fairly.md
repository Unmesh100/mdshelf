---
title: Roll the Dice, but Not Any Dice
topic: language
difficulty: Medium
summary: Shape the next-token odds with temperature, top-k and top-p, then pick with a given draw.
entry: next_token
params: logits:array, temperature:float, top_k, top_p:float, draw:float
best: O(v log v)
tags: sampling, temperature, nucleus
reads: generative-systems/01-one-token-at-a-time
---
Always taking the likeliest token makes dull, repetitive text. Rolling freely sometimes picks nonsense. The usual controls shape the odds first.

1. If `temperature` is 0, return `[best token, probabilities]` with all the probability on the best token (the lowest number on a tie).
2. Otherwise apply softmax to `logits / temperature`.
3. If `top_k` is above 0, keep only the `top_k` likeliest tokens.
4. Keep the smallest group of likeliest tokens whose probabilities add up to at least `top_p`, measured on the probabilities **from step 2**. At least one token always stays.
5. Scale what is left to add up to 1.

Break ties by lower token number throughout. Then go through the tokens **in number order**, adding up their probabilities, and pick the first where the running total is above `draw` (a number from 0 up to but not including 1).

Return `[token, probabilities]`.

## Starter
```python
import numpy as np

def next_token(logits, temperature, top_k, top_p, draw):
    # Return [chosen token, the shaped probabilities].
    pass
```

## Solution
```python
import numpy as np

def next_token(logits, temperature, top_k, top_p, draw):
    v = len(logits)
    if temperature == 0:
        best = int(np.argmax(logits))
        return [best, np.eye(v)[best]]
    z = logits / temperature
    p = np.exp(z - z.max())
    p = p / p.sum()
    order = np.argsort(-p, kind="stable")                    # likeliest first
    before = np.cumsum(p[order]) - p[order]                  # the total ahead of each token
    keep = before < top_p - 1e-12                            # still needed to reach top_p
    keep[0] = True
    if top_k > 0:
        keep[top_k:] = False
    shaped = np.zeros(v)
    shaped[order[keep]] = p[order[keep]]
    shaped = shaped / shaped.sum()
    token = int(np.searchsorted(np.cumsum(shaped), draw, side="right"))
    return [min(token, int(np.flatnonzero(shaped)[-1])), shaped]
```

## Why
Temperature changes the shape of the odds, and the two cuts remove the tail. The tail matters more than it seems: ten thousand tokens at one chance in a hundred thousand each add up to a 10% chance of something silly, at every single step.

Top-p adapts where top-k cannot. After "the capital of France is", one token holds nearly everything and the group is tiny. After "once upon a time there was a", hundreds are reasonable and it grows.

A token stays if the total *ahead of it* is still short of `top_p`. Checking the total *including* it would drop the token that crosses the line, and leave the group too small.

The last `min` is for rounding: a running total can end at 0.9999999, and a draw above that would point past the end.

## Hints
- Sort by probability, and look at the running total before each token.
- Apply both cuts in sorted order, then put the survivors back in their own places.
- `np.searchsorted(running_total, draw, side="right")` finds the first total above the draw.

## Cases
```python
rng = np.random.default_rng(68)
examples = [[[2, 1, 0], 1, 0, 0.9, 0.7], [[1, 3, 3], 0, 0, 1, 0.5]]
tests = [[(rng.normal(size=v) * 2).round(2), t, k, p, d] for v, t, k, p, d in [(5, 0.7, 0, 0.8, 0.31), (12, 1.5, 4, 1.0, 0.92), (30, 1.0, 10, 0.5, 0.05), (8, 0.2, 3, 0.95, 0.999), (6, 1.0, 0, 0.01, 0.6)]]
```
