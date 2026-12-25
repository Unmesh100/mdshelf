---
title: Keep a Few Stories Going
topic: language
difficulty: Hard
summary: Search for the likeliest sequence with a beam.
entry: beam_search
params: logp:array, start, end, width, steps
best: O(steps width v log)
tags: beam search, decoding
---
Taking the best word at each step can lead into a dead end. Beam search keeps the `width` best unfinished sequences and grows them all together.

To keep things small, the model here looks at the last token only: `logp[a][b]` is the log-probability that token `b` follows token `a`.

Begin with the single sequence `[start]` and a score of 0. Repeat at most `steps` times:

1. Extend every unfinished sequence by every token, adding the log-probability to its score.
2. Pool these with the sequences that have already finished (those ending in `end`), which stay as they are.
3. Keep the `width` best by score. On a tie, keep the sequence that comes first when compared token by token.

Stop early when everything kept has finished. Return `[sequence, score]` for the best one kept.

## Starter
```python
def beam_search(logp, start, end, width, steps):
    # Return [best sequence, its total log-probability].
    pass
```

## Solution
```python
def beam_search(logp, start, end, width, steps):
    beams = [(0.0, [start])]
    for _ in range(steps):
        pool = []
        for score, seq in beams:
            if len(seq) > 1 and seq[-1] == end:
                pool.append((score, seq))                      # finished: carry it along
                continue
            for token, lp in enumerate(logp[seq[-1]]):
                pool.append((score + float(lp), seq + [token]))
        beams = sorted(pool, key=lambda b: (-b[0], b[1]))[:width]
        if all(len(s) > 1 and s[-1] == end for _, s in beams):
            break
    score, seq = beams[0]
    return [seq, score]
```

## Why
With a width of 1 this is greedy search. Wider beams can recover from a tempting first word that leads nowhere good. They are still not exhaustive: a sequence dropped at step 3 never comes back, however well it would have ended.

Notice the bias. Every extra token adds a negative number, so longer sequences score lower simply for being longer, and the search likes to stop early. Real systems divide by the length, or a power of it, before comparing.

Beam search suits tasks with one right answer, such as translation or speech. For open-ended writing it does badly: the likeliest text turns out to be bland and circular, which is why chat models sample instead.

## Hints
- Keep a list of `(score, sequence)` pairs.
- Sort by `(-score, sequence)` and cut to `width`.
- Finished sequences compete with the growing ones; do not extend them.

## Cases
```python
rng = np.random.default_rng(69)
def table(v):
    x = rng.random((v, v)) ** 2 + 0.01
    return np.log(x / x.sum(1, keepdims=True)).round(4)
G = np.log(np.array([[0.01, 0.55, 0.43, 0.01], [0.3, 0.3, 0.3, 0.1], [0.02, 0.02, 0.01, 0.95], [0.25, 0.25, 0.25, 0.25]])).round(4)
examples = [[G, 0, 3, 1, 3], [G, 0, 3, 2, 3]]
tests = [[table(v), 0, v - 1, w, s] for v, w, s in [(3, 2, 4), (6, 4, 8), (10, 5, 6), (4, 1, 5)]]
def check(f):
    from itertools import product
    T = table(3); seq, sc = f(T, 0, 2, 100, 4); best = -9e9
    for n in range(1, 5):
        for c in product(range(3), repeat=n):
            if (c[-1] == 2 or n == 4) and 2 not in c[:-1]:
                s = 0; a = 0
                for b in c: s += T[a][b]; a = b
                best = max(best, s)
    assert abs(best - sc) < 1e-9
```
