---
title: Whose Sentence Is It?
order: 5
summary: Austen, Doyle or Wells? Tell three writers apart from one sentence at a time.
teaches: Text as counts, word pairs and smoothing
target: author
metric: accuracy
medals: 0.7, 0.75, 0.8
credit: Sentences from Pride and Prejudice by Jane Austen, The Adventures of Sherlock Holmes by Arthur Conan Doyle and The War of the Worlds by H. G. Wells
source: https://www.gutenberg.org/
licence: Public domain
licenceUrl: https://creativecommons.org/publicdomain/mark/1.0/
changed: 900 sentences from each book, with names of people and places replaced by [name].
tries: spam-or-not, good-things-first, how-surprised
reads: learning-systems/09-sorting-support-messages, generative-systems/01-one-token-at-a-time
---
"She could not win him, however, to any conversation; he merely answered her question and read on." You can probably hear who wrote that. Can your program?

Write `predict(train, test)` and return `Austen`, `Doyle` or `Wells` for each row of `test`.

| Column | What it is |
| --- | --- |
| `sentence` | one sentence, 60 to 220 characters long |
| `author` | what you predict |

Names of people and places have been replaced by `[name]`, so "Holmes" will not give the game away. What is left is style: which small words they like, how they join them, and where they put a semicolon.

## Starter
```python
def predict(train, test):
    # A first guess to beat: Austen, because she likes semicolons.
    return ["Austen" if ";" in s else "Doyle" for s in test["sentence"]]
```

## Hints
- Count how often each author uses each word. For a new sentence, ask under which author its words are most likely. This is naive Bayes, as in the problem "Spam or Not".
- Give every word a small extra count, so that a word an author never used does not rule them out. Try amounts between 0.1 and 1.
- Commas, semicolons and dashes are style too. Split with `re.findall(r"[\w']+|[^\w\s]", text.lower())`.
- Add pairs of neighbouring words. "to be" and "he had" say more than their parts.

## One way
Naive Bayes on single words gets about three sentences in four. Punctuation and word pairs lift it above 80%, mostly through the small words that nobody picks on purpose.

"Naive" means that it treats all words as if they came independently, which is plainly false. Its *confidence* is worthless for that reason, but the order of the three authors is usually right, and here that is all you need.

What limits you is length. In a short sentence such as "I went to the door and looked out", there is not much style to find.

```python
import math
import re
from collections import Counter

EXTRA = 0.3


def pieces(sentence):
    words = re.findall(r"[\w']+|[^\w\s]", sentence.lower())
    return words + [f"{a} {b}" for a, b in zip(words, words[1:])]


def predict(train, test):
    counts = {name: Counter() for name in sorted(train["author"].unique())}
    for sentence, author in zip(train["sentence"], train["author"]):
        counts[author].update(pieces(sentence))
    known = set().union(*counts.values())
    total = {name: sum(c.values()) + EXTRA * len(known) for name, c in counts.items()}

    def fit(sentence, name):
        c = counts[name]
        return sum(math.log((c[p] + EXTRA) / total[name]) for p in pieces(sentence) if p in known)

    return [max(counts, key=lambda name: fit(s, name)) for s in test["sentence"]]
```
