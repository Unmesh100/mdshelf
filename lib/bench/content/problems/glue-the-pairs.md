---
title: Glue the Commonest Pair
topic: language
difficulty: Medium
summary: Learn byte-pair merges from a word list, the way tokenizers are trained.
entry: learn_merges
params: words, counts, merges
best: O(merges * total length)
tags: tokenizer, bpe
compare: exact
reads: generative-systems/01-one-token-at-a-time
---
A language model reads tokens, not letters. Byte-pair encoding learns them from text: start with single characters, and again and again glue together the neighbouring pair that appears most often.

`words` is a list of words and `counts` says how often each appears. Each word starts as a list of its characters. Then, up to `merges` times:

1. Count every neighbouring pair, weighted by the word's count.
2. Choose the most frequent. On a tie, take the pair that comes first alphabetically, comparing the left part and then the right.
3. Glue it everywhere, scanning each word from left to right.

Stop early if no word has two parts left. Return `[pairs, words]`: the pairs chosen, in order, and each word's final list of parts.

## Starter
```python
def learn_merges(words, counts, merges):
    # Return [list of [left, right] pairs in the order learned, final parts of each word].
    pass
```

## Solution
```python
def learn_merges(words, counts, merges):
    parts = [list(w) for w in words]
    learned = []
    for _ in range(merges):
        seen = {}
        for word, n in zip(parts, counts):
            for pair in zip(word, word[1:]):
                seen[pair] = seen.get(pair, 0) + n
        if not seen:
            break
        best = min(seen, key=lambda pair: (-seen[pair], pair))   # most frequent, then alphabetical
        learned.append(list(best))
        for k, word in enumerate(parts):
            glued, i = [], 0
            while i < len(word):
                if i + 1 < len(word) and (word[i], word[i + 1]) == best:
                    glued.append(word[i] + word[i + 1])
                    i += 2
                else:
                    glued.append(word[i])
                    i += 1
            parts[k] = glued
    return [learned, parts]
```

## Why
Common words end up as one token, rare ones as a few familiar pieces, and nothing is ever unknown, because single characters are always there to fall back on.

The order of the merges is the tokenizer. To split new text, you apply the same merges in the same order, not whichever pairs are common in the new text.

This explains some odd habits of language models. A model that sees "strawberry" as two or three chunks has no direct view of its letters, so counting them is harder than it looks. And a language that was rare in the training text gets split finely, which makes the same sentence longer, slower and more expensive.

## Hints
- A dictionary from pair to weighted count, rebuilt in every round, is fast enough.
- `min` with the key `(-count, pair)` handles the tie.
- When you glue, skip two places after a match so parts do not overlap.

## Cases
```python
examples = [[["low", "lower", "newest"], [5, 2, 6], 3], [["aaa"], [1], 5]]
tests = [[["banana", "bandana", "cabana", "ban"], [3, 1, 2, 7], 6], [["a", "b"], [1, 1], 4], [["river", "rivers", "driver", "drivers", "driven"], [10, 4, 6, 2, 1], 12], [["mississippi", "miss", "sip", "sips"], [2, 9, 4, 4], 8], [["abab", "baba"], [1, 1], 1]]
```
