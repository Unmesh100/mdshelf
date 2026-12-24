# 02. Data and Labels

A model learns whatever its examples teach, including their mistakes. Time spent looking at the data usually pays back more than time spent choosing an algorithm.

## Where labels come from

- **From what people do.** They bought it, skipped it or sent it back. This is plentiful and cheap, but it reflects what they were shown.
- **From experts.** This is accurate, slow and expensive.
- **From rules or other models.** This is fast and makes consistent mistakes.
- **From time.** Wait, and you will learn whether the loan was repaid. The answer can take a year.

Most projects mix them: a large, rough set to learn from and a small, careful set to measure with. Never save effort on the second one.

## Do people agree?

Give the same hundred items to two people. If they disagree on 20 of them, a model cannot be expected to score 95%, because there is no single right answer to match.

Plain agreement flatters you when one answer is common. If 90% of photos are fine, two people who guess will still agree most of the time. Cohen's kappa corrects for that. With $p_o$ for the agreement you see and $p_e$ for what chance would give:

$$\kappa = \frac{p_o - p_e}{1 - p_e}$$

### Python
```python
from collections import Counter

def kappa(first, second):
    n = len(first)
    observed = sum(a == b for a, b in zip(first, second)) / n
    ones, twos = Counter(first), Counter(second)
    by_chance = sum(ones[label] * twos[label] for label in ones) / n ** 2
    if by_chance == 1:
        return 1.0
    return (observed - by_chance) / (1 - by_chance)
```

A low value usually means that the instructions are unclear. Talk through the disagreements, improve the guide with real examples, and try again.

## Split by time and by person

Before training, set some data aside to test with. A random split is often wrong:

- If the model will predict the future, test on the *latest* weeks. Otherwise it learns from Tuesday to predict Monday.
- If the same person appears many times, keep all their rows on one side. Otherwise the model recognises the person instead of learning the pattern.

Open the test set rarely. Each time you adjust something after looking at it, it becomes a little more like training data.

## When one answer is rare

If 1 payment in 1,000 is fraudulent, a model that always says "fine" is 99.9% accurate and useless. You can keep all the rare cases and only some of the common ones for training, or give rare cases more weight. Leave the *test* set with its natural mix, and remember that the model's probabilities will need correcting.

## Look at it

Read a hundred examples yourself. You will find duplicates, empty fields, test accounts and labels that are simply wrong. No chart shows this as well as reading does.

## Try it

1. Two people label 50 items. Both say "yes" to the same 40 and "no" to the same 5, and they split on the other 5. Is that good agreement?
2. You are predicting next week's sales for 200 shops. How would you split three years of data?
