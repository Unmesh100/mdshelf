# 01. One Token at a Time

A language model does one thing. Given some text, it says how likely each possible next piece is. Everything else, from poems to working code, comes from doing that over and over.

## Tokens

Models do not read letters or words. Text is cut into *tokens*, which are common chunks of characters. A frequent word may be one token, and a rare one may be split into several. Three practical consequences follow:

- Limits and prices are counted in tokens, not words.
- The same sentence can take more tokens in one language than in another.
- Questions about spelling are oddly hard, because the model does not see letters directly.

## From scores to a choice

For the next position, the model gives every token a score. The softmax function turns the scores into probabilities. A setting called *temperature*, $T$, controls how sharp they are:

$$p_i = \frac{e^{z_i / T}}{\sum_j e^{z_j / T}}$$

A low temperature makes the favourite even more likely. A high one gives unusual tokens a chance. *Top-p* sampling then removes the long tail: keep the most likely tokens until their total reaches $p$, and choose among those.

### Python
```python
from math import exp

def next_token_odds(scores, temperature=1.0, top_p=1.0):
    """scores: token -> raw score. Returns the odds after both settings."""
    if temperature == 0:
        return {max(scores, key=scores.get): 1.0}
    highest = max(scores.values())
    weights = {t: exp((s - highest) / temperature) for t, s in scores.items()}
    total = sum(weights.values())
    kept, running = {}, 0.0
    for token, weight in sorted(weights.items(), key=lambda item: -item[1]):
        kept[token] = weight / total
        running += weight / total
        if running >= top_p:
            break
    return {token: odds / running for token, odds in kept.items()}
```

Subtracting the highest score first changes nothing in the result and avoids numbers too large to store.

| Task | Setting |
| --- | --- |
| Extracting facts, writing code | Low temperature |
| Brainstorming names | Higher temperature, and ask for many |

Even at temperature zero, do not promise identical answers. Small differences in how the hardware adds numbers can change a close decision.

## Where the ability comes from

A model is made in stages. First it reads a very large amount of text and learns to predict it, which teaches grammar, facts and patterns. Then it is shown examples of good answers to requests. Finally it is adjusted using judgements about which of two answers is better. The first stage gives knowledge, and the later ones give manners.

## Why it makes things up

The model produces *likely* text, and a wrong statement can be very likely. It has no separate store of facts to check. When it lacks the answer, a smooth guess is often the most probable continuation. The next chapters look at the remedies: give it the facts, let it look things up, and check what it says.

## Try it

1. Three tokens have scores 2, 1 and 0. What are their odds at temperature 1? What happens at 0.5?
2. Why might a model that writes well fail to count the letters in a word?
