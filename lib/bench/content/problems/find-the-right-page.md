---
title: Find the Right Page
topic: language
difficulty: Medium
summary: Rank documents for a search with BM25, the method embeddings still have to beat.
entry: bm25
params: docs, query, k1:float, b:float
best: O(total words)
tags: search, bm25, retrieval
reads: generative-systems/03-answers-from-documents
---
`docs` is a list of documents, each a list of words, and `query` is a list of words. Score each document by adding up, over the **different** words of the query:

$$\text{idf}(w) \cdot \frac{f \,(k_1 + 1)}{f + k_1 \left(1 - b + b \, \dfrac{\text{length}}{\text{average length}}\right)} \qquad \text{idf}(w) = \ln\!\left(1 + \frac{N - n_w + 0.5}{n_w + 0.5}\right)$$

Here $f$ is how often $w$ appears in the document, $N$ is the number of documents, and $n_w$ is how many of them contain $w$.

Return the list of scores. No document is empty.

## Starter
```python
import math

def bm25(docs, query, k1, b):
    # Return one score for each document.
    pass
```

## Solution
```python
import math

def bm25(docs, query, k1, b):
    n = len(docs)
    average = sum(map(len, docs)) / n
    scores = [0.0] * n
    for word in set(query):
        found = sum(word in d for d in docs)
        rarity = math.log(1 + (n - found + 0.5) / (found + 0.5))
        for i, d in enumerate(docs):
            f = d.count(word)
            length = 1 - b + b * len(d) / average
            scores[i] += rarity * f * (k1 + 1) / (f + k1 * length)
    return scores
```

## Why
Three common-sense ideas are packed into the formula. A rare word says more than a common one. The second mention of a word counts for less than the first, and the tenth for almost nothing. And a match in a short document means more than the same match in a long one.

`k1` sets how quickly repeats stop counting, and `b` how much length matters. Values near 1.2 and 0.75 work well nearly everywhere.

Embeddings find documents that say the same thing in other words, while BM25 finds exact names, part numbers and error codes, which embeddings often blur. Good retrieval systems run both and merge the lists.

A search engine would not scan the documents for each query. It keeps a list for each word of where that word appears, and only touches those.

## Hints
- `set(query)` gives the different words.
- Work out a word's rarity once, then loop over the documents.

## Cases
```python
A = "the boiler shows error e4 when the pressure is low".split()
B = "to reset the boiler hold the button".split()
C = "low pressure in the radiator means air in the pipes so bleed the radiator".split()
D = "warranty".split()
examples = [[[["red", "fish"], ["blue", "fish", "fish"]], ["red", "fish"], 1.2, 0.75]]
tests = [[[A, B, C, D], "boiler error e4".split(), 1.2, 0.75], [[A, B, C, D], "low pressure low radiator".split(), 2.0, 0.0], [[A, B, C], ["missing"], 1.2, 0.75], [[D, D, A], ["warranty", "the"], 0.5, 1.0]]
```
