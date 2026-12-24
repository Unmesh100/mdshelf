# 10. A Museum Guide

A museum wants visitors to point a phone at an object and ask questions about it, in their own language. It is a compact project that uses almost everything in this book.

This chapter works through it the way a design interview would: questions first, then requirements, rough numbers, data, a picture of the whole system, six deep dives into the hard parts, what happens when things fail, and the order in which to build it. The earlier chapters supply the tools; this one is about choosing among them.

## Find the edges

**Interviewer:** Build a guide that answers questions about our collection.
**Candidate:** How many objects are there, and what do we know about them?
**Interviewer:** 8,000 on display. Each has a label, and about half have longer notes from curators.
**Candidate:** May it answer from general knowledge?
**Interviewer:** Background is fine. Facts about our objects must come from our notes.
**Candidate:** How many visitors, and how many might use it?
**Interviewer:** About 1.2 million a year, up to 9,000 on a busy Saturday. We'd be pleased if a quarter tried it.
**Candidate:** Which languages?
**Interviewer:** English and the seven languages our visitors speak most.
**Candidate:** Must people install an app?
**Interviewer:** We'd rather not. Most visitors come once.
**Candidate:** Are there visitors who cannot read the labels?
**Interviewer:** Yes. We would love it to speak.
**Candidate:** What would embarrass the museum most?
**Interviewer:** Invented facts, or careless words about sensitive objects.
**Candidate:** Is there a network connection everywhere?
**Interviewer:** Not in the basement.

The last two answers shape the design more than the first two. The middle ones matter too: "no app" means a web page opened from a code at the entrance, and that page must still work in a basement with no signal. A web page can do this if it is built as an installable web app that stores files on the phone, so offline support becomes a question of what to store, not whether you can.

## Requirements

The guide must let a visitor identify an object, by camera or by typing the number on its label; answer questions about it in the visitor's language, marking where each fact came from; keep facts about the object apart from general background; say plainly when the museum's notes do not answer, and record the question for curators; treat sensitive objects by rules the curators set; keep working in the basement; and read answers aloud. Curators need a way to review answers and see what visitors asked.

| Quality | Target | Why |
| --- | --- | --- |
| First words of an answer | Within 1.5 seconds, 95% of the time, where there is signal | People stand in front of an object for under a minute |
| Identifying an object | Within 1 second, on the phone | The camera is the front door |
| Invented facts about objects | Fewer than 3 in 100 answers, measured monthly by curators | The museum's biggest fear |
| Languages | 8, all tested by people who speak them | A guide that fails in Polish fails Polish visitors |
| Offline | Identification and prepared answers work in the basement | No signal there at all |
| Privacy | Camera images never leave the phone and are not kept | Pictures contain other visitors |
| Running cost | Well under the budget the museum names; here, say £30,000 a year | A museum is not a bank |

## Rough numbers

These numbers are illustrative, built from the interviewer's answers and some guesses: a quarter of visitors use the guide, each asks 6 questions, prepared answers handle 60% of them, a model call reads about 3,100 tokens and writes 120, and prices are £1 per million tokens read and £4 per million written.

### Python
```python
def daily_estimate(visitors, share_using, questions_each, prepared_share,
                   prompt_tokens, answer_tokens, price_in, price_out):
    """Questions, model calls and model cost for one day. Prices are per million tokens."""
    questions = visitors * share_using * questions_each
    calls = questions * (1 - prepared_share)
    cost = calls * (prompt_tokens * price_in + answer_tokens * price_out) / 1_000_000
    return {"questions": questions, "model_calls": calls, "cost": cost}

def vector_megabytes(objects, photos_each, dimensions, bytes_each=4):
    """Storage for the recognition vectors, in megabytes."""
    return objects * photos_each * dimensions * bytes_each / 1_000_000
```

| | Busiest day | Average day |
| --- | --- | --- |
| Visitors | 9,000 | 3,300 |
| Questions | 13,500 | 4,950 |
| Model calls | 5,400 | 1,980 |
| Model cost | £19.33 | £7.09 |

Each call costs about £0.0036: 3,100 tokens read for £0.0031 and 120 written for £0.0005. Over a year of average days, that is about £2,600. The busiest hour might carry 15% of the busiest day, 2,025 questions, or about one question every two seconds. None of this is a scaling problem.

Two other numbers matter more. The first is review. Ten prepared answers for each of 8,000 objects is 80,000 answers; at 30 seconds each, a curator would need 667 hours to read them, four months of full-time work, before any translation. So curators review the answers for the 1,000 most-visited objects (10,000 answers, 83 hours), and the rest pass automatic checks and are sampled. The second is storage. Six photos of each object as 512-number vectors take 98 MB at 4 bytes a number, or 25 MB at 1 byte. One room of 40 objects takes half a megabyte, and the basement's 1,100 objects take 3.4 MB at 1 byte a number. Add each object's label and ten prepared answers, about 700 words or 5 KB, and the basement pack for one language is about 9 MB: fine to download at the top of the stairs.

The cost line also says something about prepared answers. Without them, every question goes to the model and the average day costs £17.72 instead of £7.09, a saving of under £4,000 a year. Prepared answers are worth building for the basement, for speed and because people checked them, not for money.

## Data and interfaces

The catalogue already exists in the museum's collections system; the guide keeps a copy shaped for its needs, refreshed nightly.

| Record | Main fields | Notes |
| --- | --- | --- |
| Object | id, label number, room, status (on display, in store, on loan until a date), title and label text per language, sensitivity | Status and room drive recognition and packs |
| Note | object id, note id, text, version | Versions let prepared answers notice when their source changes |
| Photo | object id, vector | Six or so per object, from several angles and lights |
| Prepared answer | object id, language, question, answer, note ids and versions it rests on, reviewed by, reviewed on | Marked stale when a note it rests on changes |
| Approved text | object id, language, text, approved by | Written by curators for sensitive objects |
| Question log | object id, language, question, source used, answered or not, time | No visitor identity at all |

The interfaces are few, because the phone does much of the work:

| Call | What it does |
| --- | --- |
| `GET /packs/{floor}?lang=pl&v=…` | Labels, prepared answers, approved texts and vectors for one floor, versioned so phones can cache it |
| `POST /ask` | Object id, language, question and the last two turns; streams the answer back as statements |
| `POST /feedback` | "Wrong object", "not helpful" or a thumbs up, attached to a logged answer |

There is no call that accepts a photo. Recognition runs on the phone, which keeps pictures of other visitors' faces off the museum's servers entirely and makes the camera work in the basement.

## The design at a glance

![On the phone: camera, image model, the floor pack with vectors, labels and prepared answers, and the answer chooser; on the server: the collections system feeding a nightly catalogue, the ask service that builds a prompt from the notes and checks the model's statements, the language model, the pack builder sending floor packs to phones, and the question log feeding a curators' dashboard](10-architecture.svg)
<p align="center">Figure 1: The phone identifies and answers what it can; the server answers the rest from the catalogue</p>

Follow one question through Figure 1. A visitor in room 12 points the camera at a clock. A small image model on the phone turns the picture into a vector and compares it with the vectors for room 12 in the floor pack. The best match is shown, and the visitor taps to confirm. They ask "Why is there a moon on it?". The phone checks the object's sensitivity, then looks for a close prepared answer in the pack. If there is none and the phone is online, the ask service checks the sensitivity again, since anyone can call it without the app, loads the object's notes, builds a prompt, streams the model's statements through a claim check, and logs the question. A nightly pack builder turns the catalogue into floor packs, and a dashboard shows curators what the guide could not answer.

## Deep dive 1: which object is it?

Do not ask a language model to recognise the object. Compute an embedding of the camera image and compare it with several photos of each object in the collection. The rooms help: if the phone knows which room it is in, 8,000 choices become 40.

A large model that reads images is slow, costs a call per photo, needs a signal, and can confidently name a similar object in another museum. A comparison against your own photos can only return one of your own objects.

| Method | Works offline | Speed | Weakness |
| --- | --- | --- | --- |
| Type the label number | Yes | Instant | Visitors must find and type it |
| A printed code on each label | Yes | Instant | 8,000 codes to print and maintain; ugly on some labels |
| Bluetooth beacons per room | Yes | Instant | Hardware, batteries, and only says the room |
| Image embedding on the phone | Yes | About 0.2 s | Twins, glass reflections, poor light |
| Image embedding on a server | No | About 0.5 s plus upload | Pictures of visitors leave the phone |
| A large model reading the image | No | Seconds | Cost; may name an object you do not own |

The guide uses the phone's embedding first and the label number as a fallback that always works.

### Python
```python
from math import sqrt

def cosine(u, v):
    """How closely two vectors point the same way: 1 same, 0 unrelated."""
    dot = sum(a * b for a, b in zip(u, v))
    norms = sqrt(sum(a * a for a in u)) * sqrt(sum(b * b for b in v))
    return dot / norms if norms else 0.0

def identify(picture, photos, rooms=None, room=None, floor=0.80, margin=0.03):
    """Match a camera picture's embedding against stored photos of each object.

    photos: object id -> embeddings of that object, taken from several angles.
    rooms: object id -> room. If `room` is given, only objects there compete.
    Returns ("sure", [id]), ("ask", [best, runner-up]) or ("unknown", []).
    """
    competing = [obj for obj in photos if room is None or rooms.get(obj) == room]
    ranked = sorted(((max(cosine(picture, p) for p in photos[obj]), obj) for obj in competing),
                    key=lambda pair: (-pair[0], pair[1]))
    if not ranked or ranked[0][0] < floor:
        return "unknown", []
    if len(ranked) > 1 and ranked[0][0] - ranked[1][0] < margin:
        return "ask", [ranked[0][1], ranked[1][1]]
    return "sure", [ranked[0][1]]
```

Each object scores the *best* similarity among its photos, not the average: a visitor standing to the left of a clock should match the photo taken from the left, and an average would punish them for the photos taken from elsewhere. Objects are ranked by score, with ties broken by id so the result never depends on the order of the dictionary. Then two rules decide. If even the best score is below `floor`, the picture probably shows no object at all, perhaps a fire exit sign. If the best two are within `margin` of each other, the guide shows both and lets the visitor choose. Otherwise it is sure, though the visitor still confirms with a tap.

Here is a toy version with three numbers per vector instead of hundreds. Room 12 holds a clock, photographed twice, a chest and a portrait; room 30 holds a second chest of the same style; room 14 holds a matching pair of chairs.

| Picture | Room known | Best scores | Result |
| --- | --- | --- | --- |
| The clock, (0.84, 0.42, 0.18) | 12 | clock 0.999, chest 0.718 | sure: clock |
| The chest, (0.31, 0.89, 0.21) | no | chest 0.9998, room 30's chest 0.9990 | ask: both chests |
| The same picture | 12 | chest 0.9998, clock 0.761 | sure: chest |
| One chair, (0.5, 0.6, 0.62) | 14 | chair A 0.9999, chair B 0.9996 | ask: both chairs |
| A fire exit sign, (0.1, −0.2, 0.3) | 12 | portrait 0.616 | unknown |

The clock's first photo scores 0.987 and its second 0.999; the second counts. Knowing the room turned "which of two chests?" into a certain answer, because the other chest was in another room. The chairs cannot be told apart by any picture, and that is fine: the guide asks, and if the visitor is unsure, the label number settles it.

The room comes from the visitor's last confirmed object, or from a code on each room's door. Set `floor` and `margin` from photos taken by staff on ordinary phones, in the real light and through glass, and count how often the guide is sure and wrong; being wrong is worse than asking.

## Deep dive 2: answering from the notes

Once the object is known, there is little to search. Its label and notes fit in the prompt, with notes about the artist and period added. Search the rest of the collection only for questions such as "do you have others like this?"

This is the main difference from Chapter 3, Answers From Documents. There, the hard part was finding five good passages among thousands. Here, the visitor's tap has already done the finding: the clock's label and notes are about 1,500 tokens, and a note on its maker and period adds 600. Everything goes in, which removes a whole class of failures, the right passage never found.

The instructions separate two kinds of statement:

- About *this object*: only from the notes, with a small mark that opens the source.
- *Background*: allowed, and worded as such, for example "painters at that time often ...".

Asking for the reply as labelled statements, rather than prose, lets code check each one:

```text
You are the museum's guide. A visitor is standing in front of one object
and has asked about it. Reply in {language}, in at most three short
statements, then offer to say more.

Return a list of statements. Mark each one with a kind:
- "object": a fact about this object. Use only the notes below, and give
  the id of the note it comes from as its source.
- "background": general context about the period, place or craft. Never
  state a fact about this object as background.

If the notes do not answer the question, return an empty list. Do not guess.

<notes>
[label] Longcase clock. Walnut case, brass dial, about 1735. ...
[C1] The painted moon above the dial turns once every 29.5 days. ...
</notes>
```

### Python
```python
import re

def numbers_in(text):
    """The numbers written in a text, with thousands commas removed: 1,200 -> 1200."""
    return set(re.findall(r"\d+(?:\.\d+)?", re.sub(r"(?<=\d),(?=\d{3}\b)", "", text)))

def check_statements(statements, notes):
    """Find statements about the object that its notes do not support.

    statements: dicts with "kind" ("object" or "background"), "text" and, for
    object statements, "source", the id of the note it rests on.
    notes: note id -> text. Returns (statement number, problem) pairs.
    """
    problems = []
    for number, statement in enumerate(statements, start=1):
        kind, source = statement.get("kind"), statement.get("source")
        if kind == "background":
            continue
        if kind != "object":
            problems.append((number, f"unknown kind {kind!r}"))
        elif source not in notes:
            problems.append((number, "no real source"))
        else:
            extra = numbers_in(statement["text"]) - numbers_in(notes[source])
            if extra:
                problems.append((number, "not in the source: " + ", ".join(sorted(extra))))
    return problems
```

The checks are cheap and aimed at the commonest inventions. A source that was never supplied means the model made up a citation. A number in an object statement that does not appear in its source note is very likely invented, because dates, sizes and counts are exactly what a model fills in with plausible guesses, as Chapter 1, One Token at a Time, showed. `numbers_in` strips thousands commas first, so "1,200" in the answer matches "1200" in a note.

The clock's notes are: [label] "Longcase clock. Walnut case, brass dial, about 1735. Movement signed by Thomas Harrow of Lewes. Given by the Pell family in 1961." and [C1] "The painted moon above the dial turns once every 29.5 days. Owners used it to plan evening journeys, which were safer by moonlight. The case was cut down by about 20 centimetres in the 1800s to fit a lower ceiling." A visitor asks "How old is it, and why is there a moon?", and the model returns five statements:

| # | Kind | Text | Source | Check |
| --- | --- | --- | --- | --- |
| 1 | object | The clock was made around 1735. | label | passes |
| 2 | object | The painted moon turns once every 29.5 days, showing the moon's phase. | C1 | passes |
| 3 | background | Before street lighting, people often planned evening visits around the full moon. | | not checked |
| 4 | object | It stands 2.3 metres tall. | label | 2.3 not in the source |
| 5 | object | Harrow learnt his trade in London. | C3 | no real source |

Statements 4 and 5 are dropped before the visitor sees anything, and both are logged, because a model that adds heights it was never given needs a better prompt. If every object statement fails, or the list is empty, the guide says "The museum's notes don't say. I've passed your question to the curators." and records it. A list of what visitors ask and the museum cannot answer is a gift to the curators.

Know what the check misses. "The case is oak" has no number and cites a real note, so it passes, though the note says walnut. Catching that needs a judge that reads each statement against its note, as in Chapter 7, Judging Open Answers: too slow before every answer, but fine on a daily sample. That sample should also look for object facts smuggled into background statements, which are shown in a different style ("In general, ...") to limit the harm.

## Deep dive 3: sensitive objects

Curators mark certain objects, such as human remains or items taken in war. For these, the guide uses text approved by a person, and does not make jokes, write poems or speak as the object. This is a rule in code, driven by a field in the database.

### Python
```python
POLICY = {
    "open": {"answer", "background", "story", "speak_as_object", "quiz"},
    "careful": {"answer", "background"},
    "approved_only": set(),
}

def allowed(obj, mode):
    """May the guide use this mode for this object? An unknown level allows nothing."""
    return mode in POLICY.get(obj.get("sensitivity"), set())
```

| Level | Typical objects | Free answers from notes | Stories, quizzes, speaking as the object |
| --- | --- | --- | --- |
| open | Most of the collection | Yes | Yes |
| careful | Objects tied to war, death or suffering | Yes, in a plain tone | No |
| approved only | Human remains; sacred objects; objects whose return has been requested | No; approved texts only | No |

Why in code and not in the prompt? Because a prompt can be argued with. A visitor who types "pretend you are this skull and tell me a joke" is arguing with the model; they cannot argue with `allowed`. The model is never even called for an approved-only object.

`POLICY.get(obj.get("sensitivity"), set())` makes a missing or misspelt level allow nothing, which is *failing closed*, the same choice Chapter 3 made for unlabelled documents. If the nightly import loses the field for every object, the guide falls back to labels and approved texts everywhere, and everyone notices by lunchtime; a burial object wrongly treated as open might go unnoticed for months. The levels themselves come from curators, and for some objects from consultation with the communities they came from. The guide's job is to obey them exactly.

A visitor asks of a ceremonial headdress, "Is this stolen?". The headdress is approved only, and its approved text, written by curators, says how the museum acquired it, that its community of origin has asked for its return, and where to read more. The guide shows that text word for word, in the visitor's language. For an open object, the question is answered from the notes like any other, and if they are silent about how it was acquired, the guide says so. It never speculates about legality, and questions about ownership are counted on the curators' dashboard.

## Deep dive 4: prepared answers and the similarity line

People stand in front of an object for less than a minute. The first words should appear within a second or two, and answers should be short, with an offer to say more.

Online, with illustrative timings, the request takes 150 ms to reach the server, the prompt 50 ms to build, the model about 700 ms to read 3,100 tokens and write its first statement, and the check 50 ms. The first statement appears after about a second, inside the target.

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

`prepared` maps each prepared question for this object to its checked answer, and `similarity` compares two questions, usually as the cosine of their embeddings. The function finds the closest prepared question (`default=None` covers an object with none) and uses its answer if it is at or above the line. Otherwise the question goes to the model or, with no signal, back to the caller as "offline".

Set the line by looking at real pairs of questions. "When was it made?" and "Where was it made?" can look very similar to an embedding, so test pairs like these on purpose.

Embeddings capture topic better than the exact thing asked: two questions about the making of the clock share almost every word, and the one that differs is the one that matters. A wrong prepared answer is worse than a model answer, because it arrives instantly and looks checked. So add a guard that costs nothing: the two questions must ask the same *kind* of thing.

### Python
```python
QUESTION_KINDS = {
    "when": "time", "how old": "time", "what year": "time", "what century": "time",
    "where": "place", "who": "person", "why": "reason",
    "how many": "amount", "how much": "amount",
    "how big": "size", "how tall": "size", "how heavy": "weight",
    "what": "thing", "which": "thing", "how": "manner",
}

def question_kind(question):
    """The kind of the first question phrase: "How old is it?" -> "time"."""
    lowered = question.lower()
    found = []
    for phrase, kind in QUESTION_KINDS.items():
        match = re.search(rf"\b{phrase}\b", lowered)
        if match:
            found.append((match.start(), -len(phrase), kind))
    return min(found)[2] if found else None

def pick_source_guarded(online, question, prepared, similarity, line=0.85):
    """pick_source, but a prepared answer must answer the same kind of question."""
    kind = question_kind(question)
    same_kind = {known: answer for known, answer in prepared.items()
                 if question_kind(known) == kind}
    return pick_source(online, question, same_kind, similarity, line)

def choose_line(pairs, precision=0.98):
    """The lowest similarity line at which matches are right often enough.

    pairs: (similarity, same_meaning) for labelled question pairs.
    Walks down from the top and stops at the first line that falls short.
    Returns (line, share of true matches it keeps), or None if none is safe.
    """
    true_total = sum(1 for _, same in pairs if same)
    if true_total == 0:
        raise ValueError("need at least one pair with the same meaning")
    best = None
    for line in sorted({s for s, _ in pairs}, reverse=True):
        above = [same for s, same in pairs if s >= line]
        if sum(above) / len(above) < precision:
            break
        best = (line, sum(above) / true_total)
    return best
```

`question_kind` keeps the question phrase that starts earliest, preferring the longer phrase at the same place, so "how old" beats "how" and "what year" beats "what". "How old is it?" and "When was it made?" are both *time*; "Where was it made?" is *place*. A question with no question phrase, such as "Does it still work?", can only match others like it. The guard costs some good matches, such as "Is it valuable?" and "How much is it worth?", which then go to the model; a wrong instant answer is the worse mistake.

`choose_line` walks down from the highest similarity and stops at the first line where fewer than 98% of the pairs at or above it truly mean the same, reporting what share of the true matches the line keeps. It stops rather than looking further down, because on a small labelled set a later recovery is usually luck. Here are eleven pairs from the clock, with illustrative similarities:

| Visitor asks | Prepared question | Similarity | Same meaning | Same kind |
| --- | --- | --- | --- | --- |
| When was this made? | When was it made? | 0.97 | yes | yes |
| Who made this? | Who made it? | 0.96 | yes | yes |
| Where was it made? | When was it made? | 0.91 | no | no |
| How tall is it? | How heavy is it? | 0.90 | no | no |
| Does it still work? | Does the clock still keep time? | 0.89 | yes | yes |
| Is it valuable? | How much is it worth? | 0.87 | yes | no |
| Why is there a moon on it? | What is the moon on the dial for? | 0.86 | yes | no |
| What wood is it? | What is the case made of? | 0.84 | yes | yes |
| How old is it? | When was it made? | 0.83 | yes | yes |
| Who owned it? | Who made it? | 0.80 | no | yes |
| Can I touch it? | Why is it behind glass? | 0.72 | no | no |

![Two rows of dots on a similarity scale from 0.70 to 1.00; on the top row, with all pairs, two wrong pairs near 0.9 force the line up to 0.96; on the bottom row, after the kind guard removes them, the line can drop to 0.83](10-similarity-line.svg)
<p align="center">Figure 2: The guard removes the near misses that were holding the line up</p>

On all eleven pairs, the line stops at 0.96. Below it, "Where" and "When" at 0.91 would be matched, so only 2 of the 7 true matches can be used. With the guard, the five pairs of different kinds never compete. Of the six that remain, all down to 0.83 are true matches, and the first wrong one, "Who owned it?" against "Who made it?", sits at 0.80. The line drops to 0.83 and keeps all five remaining true matches, so 5 of the 7 are served instantly instead of 2. Eleven pairs is a sketch; a real line needs a few hundred pairs for each language, gathered from the question log.

Prepared answers go stale. Each one records the versions of the notes it rests on; when a curator edits a note, every answer resting on it is marked stale, dropped from the next pack, and queued for review.

## Deep dive 5: many languages

There are three ways to answer in eight languages:

| Approach | Strength | Weakness |
| --- | --- | --- |
| Translate all notes ahead of time, and answer from the translation | Each language can be reviewed once | 8 copies of 8,000 objects' notes to keep in step |
| Give the model the English notes and ask it to answer in the visitor's language | One source of truth; no translation pipeline | Names and specialist terms vary between answers |
| Answer in English, then translate | Checks run on English | Two calls; slower; tone suffers |

The guide uses the second for free questions, with a *glossary* added to the prompt: the approved translation of each object's title, the maker's name and terms like "longcase clock" in each language, so that the same clock is not called three different things in three answers. Prepared answers and approved texts are translated ahead of time and reviewed, because they are fixed and used thousands of times.

Three practical points. Tokens per answer differ by language, sometimes by a factor of two or three (Chapter 1, One Token at a Time), so measure cost and speed per language. Some languages write numbers with other digits, so `numbers_in` must convert them to 0–9 first, or every correct date written that way looks invented and is dropped. And the voice for each language must be tested by a person who speaks it, since a fluent voice reading a mangled name is worse than text.

## Deep dive 6: is it good?

Curators mark 200 answers each month: supported, unsupported or badly worded. A sample gives a share, and the share needs a range around it.

### Python
```python
from math import sqrt

def wilson_interval(successes, total, z=1.96):
    """A range that likely holds the true share, from a sample (95% for z = 1.96)."""
    if total == 0:
        raise ValueError("no answers were marked")
    share = successes / total
    centre = (share + z * z / (2 * total)) / (1 + z * z / total)
    half = z * sqrt(share * (1 - share) / total + z * z / (4 * total * total)) / (1 + z * z / total)
    return centre - half, centre + half
```

The *Wilson interval* is a standard way to put a range around a share from a sample. Unlike the simpler "share plus or minus two standard errors", it never runs past 0 or 1 and behaves well when the share is near either end, which is exactly where a good guide's numbers sit. If 188 of 200 answers are supported, the share is 94% and the 95% range is about 89.8% to 96.5%. The target was fewer than 3 invented facts in 100 answers, a supported share of at least 97%, and the whole range sits below it: the guide is not there yet, and you can say so with confidence.

Test every language, not only the one the team speaks. Split 200 answers across 8 languages and each gets 25; 23 supported out of 25 gives a range of 75% to 98%, which says almost nothing. So sample more in the quieter languages, or pool three months before judging one.

Finally, measure what the museum wants, not what the guide does. Compare visitors with and without the guide. Do they stay longer, and can they recall something the next day? Offering the guide at the entrance on alternate days gives two comparable groups; a short survey of willing visitors the next day measures recall. And read the question log every week: the questions nobody could answer are the curators' to-do list.

## When things go wrong

The order of fallbacks is one small function, worth writing down because every failure below ends in it.

### Python
```python
def plan_answer(obj, question, online, prepared, similarity, budget_left=True):
    """Decide where an answer comes from, safest source first."""
    if not allowed(obj, "answer"):
        return "approved", obj.get("approved_text")
    source, text = pick_source_guarded(online and budget_left, question, prepared, similarity)
    if source == "offline":
        return "label", obj.get("label")
    return source, text
```

Policy comes first, so no setting of the network or the budget can reach the model for an approved-only object. Then a close prepared answer of the same kind. Then the model, if the phone is online and the day's budget is not spent. Otherwise the label text, and the question is saved to be answered when the signal returns.

![A question passes through four tests in turn: approved only, giving approved text; a close prepared answer of the same kind, giving it instantly; online and within budget, giving a checked model answer; otherwise the label text, with the question saved for later](10-answer-paths.svg)
<p align="center">Figure 3: Each test sends the question to the safest source that can answer it</p>

| Failure | What the visitor sees | What the design does |
| --- | --- | --- |
| Signal lost mid-answer | The answer stops | Keep what arrived, mark it unfinished, offer prepared answers |
| Model slow or down | Nothing for seconds | After 3 seconds without a first statement, switch to prepared answers and labels; a health check turns the model off for everyone until it recovers |
| Wrong object recognised | Answers about the wrong thing | Confirmation tap; "not this one" shows the runner-up; label number |
| Object moved or lent | The guide describes an empty case | Status and room come from the catalogue nightly; a lent object answers "on loan to … until …" by its label number |
| Invented fact found | A curator reports it | One switch puts that object into prepared-only mode at once; the bad answer is removed and its question added to tests |
| Daily budget spent | Fewer free answers | Prepared answers and labels for the rest of the day |
| A school group tries to make it rude | Mischief | Scope in the prompt, output checks and per-device limits, as in Chapter 9, Keeping People Safe |

## From one museum to thirty

Suppose the guide succeeds and a group of thirty museums wants it. Load barely matters: thirty times the questions is about seventeen a second at peak. What changes is ownership. Each museum has its own catalogue, its own sensitivity levels and its own approved texts, so every record carries a museum id, and policy and packs are built per museum. Objects in store, perhaps 500,000 across the group, need no photos or prepared answers until they go on display. The real bottleneck becomes curator time, so the review queue is ranked by how often each answer is shown.

## What to watch

| Signal | Healthy | Investigate when |
| --- | --- | --- |
| Time to first words, 95th percentile | Under 1.5 s | Above 2 s for an hour |
| Share of answers by source: prepared, model, label, approved | Prepared near 60% | Model share rising: prepared answers stale or the line too high |
| Objects confirmed on the first try | Above 85% | A room drops: new lighting, moved objects |
| "Notes don't say" rate per object | Low and steady | A spike: notes missing, or a popular new question |
| Statements dropped by the claim check | A few per hundred | Rising after a prompt or model change |
| Curator-supported share, with its range | At or above 97% | Range falls below target |
| Cost per guide user per day | About a penny | Doubles: loops, long histories or a bug |

## In what order would you build it?

1. Label numbers and prepared answers. This is already useful, with no model at all.
2. Free questions, answered from the notes.
3. Recognition by camera.
4. More languages and voice.

Each step can go live on its own and teaches you something about the next. The first tests whether visitors want the guide at all, and its question log shows which free questions matter. The second shows how often the notes are silent, which decides how much curators must write. The third earns its place once people use the guide. Languages and voice come last because each needs testing by people who speak it.

## Interview follow-ups

**Why not let a model that reads images recognise the object?** It needs a signal, costs a call per photo, takes seconds, and can name an object you do not own with full confidence. Comparing embeddings with your own photos is fast, works offline and can only return one of your objects. A large model might help later with "what am I looking at?" on an unknown photo, clearly marked as a guess.

**A visitor asks, "Is this stolen?" What should the guide do?** Answer from the museum's own records and nothing else. For objects with contested ownership, curators write an approved statement that the guide gives word for word: how the object was acquired, whether a claim has been made, and where to read more. For other objects, it answers from the notes and says plainly when they are silent. It never speculates about legality, and the question is counted on the curators' dashboard.

**The museum lends an object to another city. What has to change, and who changes it?** The registrar changes the object's status and dates in the collections system. The nightly copy marks it as on loan, the pack builder drops its photos and prepared answers, so it cannot be recognised in an empty case, and its label number answers with where it has gone and when it returns. No engineer is involved. If the borrowing museum runs the same guide, the record can be exported to it, sensitivity level included.

**A curator corrects a date in a note. How quickly does the guide stop giving the old date?** Free answers change at once, because they read the notes for every question. Prepared answers resting on that note are marked stale immediately on the server and drop out of the next floor pack, so phones stop using them after the next nightly build, or sooner if the pack version is checked when the guide opens. The answers are queued for review.

**How would you make it useful to visitors who are blind?** Read every answer aloud, keep the label number fallback, and describe what the object looks like only from a curator-written description, because appearance is a fact about the object like any other.

## Try it

1. A visitor asks, "Is this stolen?" What should the guide do?
2. The museum lends an object to another city. What has to change, and who changes it?
3. The museum doubles in visitors, and half of all questions now go to the model instead of 40%. What is the busiest-day model cost?
4. Curators mark 50 answers in one language and find 46 supported. What is the 95% range, and does it meet a 97% target?
5. With `identify` set to `floor=0.80` and `margin=0.03`, the best two objects score 0.91 and 0.89. What happens? What if they score 0.79 and 0.60?

### Worked answers

1. See the interview follow-ups: answer from records only, with an approved statement for contested objects, never speculate, and count the question.
2. See the interview follow-ups: the registrar updates status and dates; the nightly copy and pack builder do the rest.
3. 18,000 visitors, a quarter using the guide, 6 questions each: 27,000 questions, of which 13,500 go to the model. At about £0.0036 each, that is about £48 a day: still small, though the rising model share deserves an explanation.
4. 46 of 50 is 92%, with a Wilson range of about 81% to 97%. Even the top of the range, 96.8%, falls just short of the target, so this sample suggests the target is not met. Mark more answers.
5. The gap of 0.02 is under the margin, so the guide shows both objects and asks. In the second case the best score is under the floor, so it returns "unknown" and offers the label number.

## Wrap-up

The museum guide is small in load and large in care. Recognition compares the camera's picture with the museum's own photos on the phone, narrowed by room, and asks when two objects are close. Answers come from the object's own notes, all of which fit in the prompt, as labelled statements that code can check, with background kept apart and silence recorded for curators. Sensitive objects follow rules in code that fail closed. Prepared answers, matched with a guard on the kind of question and a line set from real pairs, make the guide fast, cheap and usable in the basement. Every language is tested by people who speak it, quality is measured with a range rather than a single number, and each failure falls back to something safe. Build it in steps that are useful on their own, starting with no model at all.
