# 03. Answers From Documents

A model knows nothing about your company's holiday rules, and what it learned in training may be out of date. Instead of teaching it, look up the right pages when a question arrives and let it read them. This is known as retrieval-augmented generation.

![Documents are cut and indexed in advance; a question then finds passages and the model answers from them](grounded-answers.svg)
<p align="center">Figure 1: One path runs ahead of time and the other runs for each question</p>

## Cutting documents up

Pages are too long to compare as a whole, so cut them into passages. A passage should make sense alone. Cut at headings and paragraphs, keep tables in one piece, and store the title and section with each passage. "It is 25 days" is useless without knowing what *it* is.

Let neighbours overlap a little, so that a sentence at the edge keeps its context.

### Python
```python
def passages(paragraphs, limit=200, overlap=1):
    """Join paragraphs into passages of about `limit` words, repeating the last few.

    A paragraph longer than the limit is kept whole.
    """
    result, current = [], []
    size = lambda parts: sum(len(part.split()) for part in parts)
    for paragraph in paragraphs:
        if current and size(current) + size([paragraph]) > limit:
            result.append("\n\n".join(current))
            current = current[-overlap:] if overlap else []
            while current and size(current) + size([paragraph]) > limit:
                current.pop(0)
        current.append(paragraph)
    if current:
        result.append("\n\n".join(current))
    return result
```

## Finding the right ones

**By meaning.** An embedding model turns text into a list of numbers so that similar meanings lie close together. "Time off for a new baby" finds "parental leave".

**By words.** Classic search is better at exact things: product codes, names, error numbers.

Use both and merge the two lists. A simple and sturdy way to merge is to ignore the scores, which are not comparable, and use only the positions:

### Python
```python
def merge_rankings(*rankings, k=60):
    """Reciprocal rank fusion: reward items that appear near the top of any list."""
    points = {}
    for ranking in rankings:
        for place, item in enumerate(ranking, start=1):
            points[item] = points.get(item, 0) + 1 / (k + place)
    return sorted(points, key=lambda item: (-points[item], item))
```

Then let a stronger model reorder the best 50 and keep the top few. More passages are not always better. Irrelevant ones distract the model and cost money.

## Answering honestly

Tell the model to use only the passages, to name the ones it used, and to say when the answer is not there. Show the sources as links. They let readers check, and they let you check automatically that each quoted passage was really supplied.

## Respect who may read what

Filter by the *reader's* permissions during the search, before anything reaches the model. Asking a model to keep a secret it has already been shown is not security.

## When it goes wrong

Find out which half failed. If the right passage was not found, work on cutting and searching. If it was found and the answer is still wrong, work on the prompt or the model. Keep a set of questions with the passage that answers each, so you can measure the first half alone.

## Try it

1. A policy changed yesterday, and the assistant still quotes the old one. List the places where the old text could be.
2. Which kind of search would you trust for "error E-4417", and why?
