---
title: Guess Ahead, Then Check
topic: language
difficulty: Hard
summary: Let a small model draft tokens and a large one accept or correct them, without changing the odds.
entry: speculate
params: draft:array, target:array, tokens:ints, draws:array
best: O(kv)
tags: speculative decoding, inference
reads: generative-systems/08-fast-enough-and-affordable
---
A small model drafts `k` tokens quickly. The large model then checks them all in one pass, which costs it about as much as writing one.

`draft` is `(k, v)`: the small model's probabilities at each place, from which `tokens` were drawn. `target` is `(k + 1, v)`: the large model's probabilities at the same places, and one place beyond. `draws` holds `k + 1` random numbers from 0 to 1.

Go through the drafted tokens in order. Accept token `x` at place `i` if `draws[i] < target[i][x] / draft[i][x]`. At the first refusal, choose a replacement and stop: draw from the leftover odds, `max(0, target[i] - draft[i])` scaled to add up to 1. If all `k` are accepted, draw one more token from `target[k]`.

To draw from a set of odds with the number `u = draws[k]`, take the first token, in number order, where the running total is above `u`.

Return `[kept, how many drafted tokens were accepted]`, where `kept` is the accepted tokens followed by the replacement or the extra one.

## Starter
```python
import numpy as np

def speculate(draft, target, tokens, draws):
    # Return [tokens to keep, number accepted].
    pass
```

## Solution
```python
import numpy as np

def speculate(draft, target, tokens, draws):
    def pick(odds):
        total = np.cumsum(odds / odds.sum())
        return min(int(np.searchsorted(total, draws[-1], side="right")), int(np.flatnonzero(odds)[-1]))

    kept = []
    for i, x in enumerate(tokens):
        if draws[i] < target[i, x] / draft[i, x]:
            kept.append(int(x))
            continue
        left = np.maximum(target[i] - draft[i], 0)   # what the draft gives too little of
        return [kept + [pick(left)], i]
    return [kept + [pick(target[len(tokens)])], len(tokens)]
```

## Why
The result has *exactly* the large model's odds. A token that the draft likes too much is accepted only some of the time, which brings it down to the right level. The refusals are then spent on the tokens the draft offered too rarely. Both parts together give back the target, whatever the draft was.

So a poor draft costs speed and never quality. Each round keeps at least one token, so progress is guaranteed.

The gain comes from an odd fact about hardware: checking five tokens at once takes a large model hardly longer than writing one, because it spends most of its time loading its weights, and it loads them once either way.

## Hints
- When the ratio is above 1, the token is always accepted.
- After a refusal, nothing further along can be kept, since it was written after the wrong token.
- Scale the leftover odds before you draw from them.

## Cases
```python
rng = np.random.default_rng(72)
def dist(n, v, s):
    x = rng.random((n, v)) ** s + 0.02
    return (x / x.sum(1, keepdims=True))
examples = [[[[0.5, 0.5]], [[0.9, 0.1], [0.5, 0.5]], [1], [0.6, 0.3]], [[[0.5, 0.5]], [[0.5, 0.5], [0.2, 0.8]], [0], [0.99, 0.5]]]
def args(k, v, s, shift):
    d, t = dist(k, v, 1), dist(k + 1, v, s)
    if shift: t[:k] = 0.9 * d + 0.1 * t[:k]
    return [d, t, [int(rng.choice(v, p=p)) for p in d], rng.random(k + 1).round(4)]
tests = [args(4, 5, 1, True), args(6, 8, 3, False), args(3, 4, 1, True), args(5, 6, 2, True), args(2, 3, 4, False)]
def check(f):
    d, t = dist(1, 4, 1), dist(2, 4, 3); seen = np.zeros(4)
    for _ in range(40000):
        kept, _n = f(d, t, np.array([rng.choice(4, p=d[0])]), rng.random(2)); seen[kept[0]] += 1
    assert np.abs(seen / seen.sum() - t[0]).max() < 0.012
```
