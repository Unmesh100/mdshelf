# 10. A Museum Guide

A museum wants visitors to point a phone at an object and ask questions about it, in their own language. It is a compact project that uses almost everything in this book.

## Find the edges

**Interviewer:** Build a guide that answers questions about our collection.
**Candidate:** How many objects are there, and what do we know about them?
**Interviewer:** 8,000 on display. Each has a label, and about half have longer notes from curators.
**Candidate:** May it answer from general knowledge?
**Interviewer:** Background is fine. Facts about our objects must come from our notes.
**Candidate:** What would embarrass the museum most?
**Interviewer:** Invented facts, or careless words about sensitive objects.
**Candidate:** Is there a network connection everywhere?
**Interviewer:** Not in the basement.

The last two answers shape the design more than the first two.

## Which object is it?

Do not ask a language model to recognise the object. Compute an embedding of the camera image and compare it with several photos of each object in the collection. The rooms help: if the phone knows which room it is in, 8,000 choices become 40.

Show the best match and let the visitor confirm. If two are close, show both. A number on the label is a good fallback, and it always works.

## Answering

Once the object is known, there is little to search. Its label and notes fit in the prompt, with notes about the artist and period added. Search the rest of the collection only for questions such as "do you have others like this?"

The instructions separate two kinds of statement:

- About *this object*: only from the notes, with a small mark that opens the source.
- *Background*: allowed, and worded as such, for example "painters at that time often ...".

If the notes do not answer the question, the guide says so and records the question. A list of what visitors ask and the museum cannot answer is a gift to the curators.

## Sensitive objects

Curators mark certain objects, such as human remains or items taken in war. For these, the guide uses text approved by a person, and does not make jokes, write poems or speak as the object. This is a rule in code, driven by a field in the database.

## Speed and signal

People stand in front of an object for less than a minute. The first words should appear within a second or two, and answers should be short, with an offer to say more.

Many questions repeat. Prepare the ten most common ones for each object in advance, have them checked, and store them with the floor plan in the app. That covers the basement and saves money upstairs.

### Python
```python
def pick_source(online, question, prepared, similarity, line=0.85):
    """Use a checked answer if one is close enough, otherwise ask the model."""
    best = max(prepared, key=lambda known: similarity(question, known), default=None)
    if best is not None and similarity(question, best) >= line:
        return "prepared", prepared[best]
    return ("model", None) if online else ("offline", None)
```

Set the line by looking at real pairs of questions. "When was it made?" and "Where was it made?" can look very similar to an embedding, so test pairs like these on purpose.

## Is it good?

- Curators mark 200 answers each month: supported, unsupported or badly worded.
- Test every language, not only the one the team speaks.
- Compare visitors with and without the guide. Do they stay longer, and can they recall something the next day?

## In what order would you build it?

1. Label numbers and prepared answers. This is already useful, with no model at all.
2. Free questions, answered from the notes.
3. Recognition by camera.
4. More languages and voice.

Each step can go live on its own and teaches you something about the next.

## Try it

1. A visitor asks, "Is this stolen?" What should the guide do?
2. The museum lends an object to another city. What has to change, and who changes it?
