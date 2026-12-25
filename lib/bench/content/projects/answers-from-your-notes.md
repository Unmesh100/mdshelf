---
title: Answers from Your Own Notes
order: 3
level: Intermediate
summary: Cut up a handbook, search it in two ways, measure which one works, and check an answer against its sources.
reads: generative-systems/03-answers-from-documents, generative-systems/02-prompts-are-interfaces
---
A language model knows nothing about your guest house. Ask it when dinner is, and it will tell you something likely and wrong. The cure is to look things up first, and to hand the model the right page along with the question.

Most of that work is search. In this project you build it for the handbook of a small guest house: cut the notes into passages, find the ones that fit a question, and find out with numbers whether your search is any good. At the end you write the prompt, and a check that catches an answer that strays from its sources.

No model runs in this project. You build everything around it, which is where these systems usually go wrong.

# cut: Cut the Notes
A whole note is too much to hand over, and a single sentence is too little. "Dinner costs 28, and half of that for children under twelve" is fine by itself. "That heater needs forty minutes" is not. Which heater?

So cut each note into **windows** of a few sentences, and let neighbours **overlap**. With windows of 2 and an overlap of 1, every sentence appears next to the one before it and the one after it.

A passage keeps the title of its note. You need it to name the source, and it helps the search too.

## Given notes.py
```python
"""The handbook of a small guest house on an island. Every note was made up for this project."""

NOTES = {
    "arriving": """The ferry from the mainland takes fifty minutes. It leaves at 9:15, 13:30 and 18:45, and in winter there is no evening boat.
Guests who miss the last boat can sleep at the harbour inn, and we do not charge them for that night.
From the pier it is a ten minute walk uphill. Call ahead and Tomas fetches your luggage with the cart.""",
    "rooms": """There are nine rooms. Rooms 1 to 4 look out over the sea and cost 110 a night. The others face the garden and cost 85 a night.
Room 6 has no steps and a wide door, so it suits a wheelchair.
A cot for a baby is free. An extra bed for a child costs 20 a night.""",
    "check-in": """Rooms are ready from 15:00. If you come earlier, leave your bags in the hall and have a coffee.
On the day you leave, please hand back the key by 11:00.
After 21:00 the front door is locked. The code for the night door is on your key ring.""",
    "breakfast": """Breakfast is served from 7:30 to 10:00 in the glass room. Bread comes from the village bakery and eggs from our own hens.
Tell us the evening before if you catch the early boat, and we pack your breakfast in a paper bag.
We bake without gluten on request, but our kitchen also handles nuts, so we cannot promise a meal free of traces.""",
    "dinner": """We cook dinner on Tuesday, Thursday and Saturday at 19:00. There is one menu, with fish or without.
Sign up on the list in the hall before noon. Dinner costs 28, and half of that for children under twelve.
On the other evenings the harbour inn serves food until 21:00.""",
    "pets": """Dogs are welcome in rooms 5 to 9 for 10 a night. Please keep them on a lead near the hens.
Cats and other animals cannot stay, because of a guest with an allergy who comes every month.
Never leave a dog alone in the room. It barks, and the walls are thin.""",
    "heating": """Every room has a radiator with a dial from 1 to 5. Setting 3 gives about 20 degrees.
If the radiator stays cold, open the small valve at its side with the square tool until water comes out, then close it.
The boiler rests from 23:00 to 5:30, so a warm room at night needs a closed window and the wool blanket from the cupboard.""",
    "hot water": """The sun heats the water for the showers. After three grey days in a row the tank runs low, and the electric heater takes over.
That heater needs forty minutes. If your shower is cold, wait that long and try again before you call us.
Please keep showers short in August. The island has little fresh water.""",
    "internet": """The name of the network is glasshouse, and the password is on the back of your key ring.
The signal is weak in rooms 8 and 9. Sit in the hall if you need a steady connection for a video call.
When the line to the mainland is down, restart nothing. Tomas checks it, and it usually comes back within the hour.""",
    "bicycles": """We lend six bicycles for free. The shed is behind the garden, and its lock opens with your room key.
Take a helmet from the shelf, and pump up the tyres if they feel soft.
If a bike breaks down on the road, lock it to a fence and phone us. Do not try to push it home in the dark.""",
    "beach": """The sandy beach is on the south side, twenty minutes on foot or six by bike. There is no lifeguard.
Swim only when the green flag is up at the harbour. With a west wind the current pulls outward.
Towels for the beach hang in the hall. Please do not take the white ones from your bathroom.""",
    "walks": """The path around the island is eleven kilometres and takes about four hours. It is marked with blue stones.
The cliffs on the north side crumble. Stay two metres from the edge and turn back in fog.
From April to July the birds breed there, and the northern part of the path is closed.""",
    "doctor": """There is no doctor on the island. A nurse is at the village hall on Monday and Friday from 9:00 to 12:00.
For anything urgent call 112. The rescue helicopter lands on the football field and needs about twenty-five minutes.
A first aid kit and the defibrillator hang beside the kitchen door.""",
    "paying": """You pay when you leave, by card or in cash. There is no bank on the island, and the nearest cash machine is on the mainland.
We hold no deposit. For groups of more than eight we ask for a third of the price in advance.
The island tax is 2 a night for each adult, and it is not part of the room price.""",
    "cancelling": """You can cancel for free until seven days before you arrive. After that we charge the first night.
If the ferry does not sail because of a storm, you pay nothing, whatever the date.
To change your dates, write to us. We move a booking once without a fee.""",
    "laundry": """The washing machine is in the cellar and takes a token. Tokens cost 3 at the desk.
Hang wet clothes on the line in the garden or in the drying room next to the boiler, never over the radiator.
We change towels every three days and sheets once a week.""",
    "power cut": """Storms sometimes cut the electricity. Each room has a lamp with a battery in the drawer of the night table.
The fridge stays cold for about four hours if nobody opens it. The generator only feeds the kitchen and the hall.
Candles are not allowed anywhere in the house.""",
    "rubbish": """All rubbish leaves the island by boat, so please bring little. Glass, paper and tins go in the three bins by the shed.
Food scraps go to the hens, except onions, avocado and anything salty.
The boat collects the rest on Wednesday. On Tuesday evening the bags must be at the gate.""",
}

# Questions guests have asked, and the note that answers each.
QUESTIONS = [
    ("When does the ferry leave?", "arriving"),
    ("How much is a room with a view of the sea?", "rooms"),
    ("Is there a room for somebody in a wheelchair?", "rooms"),
    ("Can I bring my dog?", "pets"),
    ("What time is breakfast?", "breakfast"),
    ("What is the wifi password?", "internet"),
    ("My radiator stays cold, what can I do?", "heating"),
    ("The shower is cold", "hot water"),
    ("Can I borrow a bike?", "bicycles"),
    ("Is it safe to swim?", "beach"),
    ("How long is the walk around the island?", "walks"),
    ("Is there a doctor?", "doctor"),
    ("Can I pay with a card?", "paying"),
    ("What happens if a storm stops the ferry?", "cancelling"),
    ("Where can I wash my clothes?", "laundry"),
    ("The lights went out, is there a lamp?", "power cut"),
    ("Where do I put empty bottles made of glass?", "rubbish"),
    ("When do I have to give back the key?", "check-in"),
    ("Which evenings do you cook?", "dinner"),
    ("May I light a candle?", "power cut"),
    ("brekfast before the early boat", "breakfast"),
    ("Can we get dinner without fish on Thursday?", "dinner"),
    ("I am allergic to nuts", "breakfast"),
    ("How do I get into the house at night?", "check-in"),
    ("How warm is setting 3?", "heating"),
    ("Is the northern path open in May?", "walks"),
    ("bycicle tyre is flat", "bicycles"),
    ("How much is the tax?", "paying"),
    ("video calls from my room", "internet"),
    ("Can I cancell two weeks before?", "cancelling"),
    ("Is there an ATM?", "paying"),
    ("Who carries my suitcase up the hill?", "arriving"),
    ("When are the towels changed?", "laundry"),
    ("Does the fridge keep working in a storm?", "power cut"),
    ("What can the hens eat?", "rubbish"),
    ("Somebody is hurt, who do we call?", "doctor"),
]
UNANSWERED = ["Do you have a swimming pool?", "Is there a museum about whales?", "Can I rent a kayak?", "Who won the football match?"]
```

## File cut.py
```python
import re


def sentences(text):
    """The sentences of a text, without the spaces around them."""
    return [text]


def passages(notes, size=2, overlap=1):
    """Windows of `size` sentences from each note, as pairs (title, text)."""
    return []
```

## Run demo.py
```python
from cut import passages, sentences
from notes import NOTES

print(len(sentences(NOTES["dinner"])), "sentences about dinner")
cut = passages(NOTES)
print(len(cut), "passages from", len(NOTES), "notes")
for title, text in cut[:5]:
    print(f"\n[{title}]\n{text}")
```

## Solution cut.py
```python
import re


def sentences(text):
    """The sentences of a text, without the spaces around them."""
    return [s for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s]


def passages(notes, size=2, overlap=1):
    """Windows of `size` sentences from each note, as pairs (title, text)."""
    out = []
    for title, text in notes.items():
        parts = sentences(text)
        for start in range(0, max(1, len(parts) - overlap), size - overlap):
            out.append((title, " ".join(parts[start : start + size])))
    return out
```

## Task sentences: Find the sentences
A sentence ends with `.`, `!` or `?` followed by a space or a new line. The end mark belongs to it. Times such as `9:15` and numbers such as `4.5` must stay whole.

### Check End marks and numbers
```python
from cut import sentences
got = sentences("The boat leaves at 9:15.  Hurry!\nIs it 4.5 km? Yes")
assert got == ["The boat leaves at 9:15.", "Hurry!", "Is it 4.5 km?", "Yes"], f"got {got}"
```

### Check A note
```python
from cut import sentences
from notes import NOTES
got = sentences(NOTES["beach"])
assert len(got) == 6 and got[1] == "There is no lifeguard.", f"the note about the beach has 6 sentences, and yours are {got}"
```

### Hints
- `re.split` with the pattern `(?<=[.!?])\s+` cuts at the spaces that come right after an end mark, and leaves the mark alone.

## Task windows: Cut windows
Write `passages`. Each window starts `size - overlap` sentences after the last one, and stays within its note. Stop when the window has reached the end of the note, so that the last passage is not just a repeat. A note shorter than a window is a passage by itself.

### Check Windows that overlap
```python
from cut import passages
notes = {"a": "One. Two. Three. Four.", "b": "Only one."}
got = passages(notes)
want = [("a", "One. Two."), ("a", "Two. Three."), ("a", "Three. Four."), ("b", "Only one.")]
assert got == want, f"expected {want}, got {got}"
```

### Check Other sizes
```python
from cut import passages
notes = {"a": "1. 2. 3. 4. 5."}
got = [t for _, t in passages(notes, size=3, overlap=1)]
assert got == ["1. 2. 3.", "3. 4. 5."], f"size 3 with an overlap of 1 gave {got}"
got = [t for _, t in passages(notes, size=2, overlap=0)]
assert got == ["1. 2.", "3. 4.", "5."], f"size 2 without an overlap gave {got}"
```

### Hints
- `range(0, max(1, n - overlap), size - overlap)` gives the right starting places. Try it with n = 4 and n = 5.

# search: Two Ways to Search
**By words.** A passage is a good match if it has the words of the question, above all the rare ones. BM25 does this with some care: the tenth "ferry" adds less than the first, and long passages get no head start. The idea is spelled out in [Find the Right Page](/bench/problems/find-the-right-page/).

Its weak side: "candle" and "candles" are two different words to it, and so are "bicycle" and "bycicle".

**By pieces.** Cut each word into runs of three letters: `<ca`, `can`, `and`, `ndl`, `dle`, `le>`. Now "candle" and "candles" share most of their pieces, and even a typing mistake leaves some of them whole. Give each passage a long row of numbers, one for each piece, larger for rare pieces. The angle between two rows then says how alike they are.

Both classes answer in the same way. `search(question, k)` returns up to `k` pairs `(score, number of the passage)`, best first, and leaves out passages with a score of 0.

## Carry notes.py
## Carry cut.py
## Given words.py
```python
import re

SMALL = set("a an and are at be by can do does for from have how i if in is it me my of on or that the there this to we what when where which who will with you your our us may".split())


def words(text):
    """The words of a text that carry meaning, in lower case."""
    return [w for w in re.findall(r"[a-z0-9:]+", text.lower()) if w not in SMALL]


def pieces(text):
    """The runs of three letters in those words. < and > mark where a word starts and ends."""
    return [f"<{w}>"[i : i + 3] for w in words(text) for i in range(len(w))]
```

## File search.py
```python
import math
from collections import Counter

import numpy as np
from words import pieces, words


def best(scores, k):
    """The k highest scores above 0, as pairs (score, place), best first. Ties go to the lower place."""
    return []


class Keywords:
    """Finds passages by the words they share with the question (BM25)."""

    def __init__(self, passages, k=1.5, b=0.75):
        self.k, self.b = k, b
        self.counts = [Counter(words(title + " " + text)) for title, text in passages]
        self.length = np.array([sum(c.values()) for c in self.counts])
        self.having = Counter(w for c in self.counts for w in c)   # in how many passages a word is

    def search(self, question, k=3):
        scores = np.zeros(len(self.counts))
        # For each different word of the question, add its share to every passage.
        return best(scores, k)


class Pieces:
    """Finds passages by the pieces of words they share with the question."""

    def __init__(self, passages):
        counts = [Counter(pieces(title + " " + text)) for title, text in passages]
        self.place = {p: i for i, p in enumerate(sorted({p for c in counts for p in c}))}
        having = Counter(p for c in counts for p in c)
        self.rare = np.array([math.log((1 + len(counts)) / (1 + having[p])) + 1 for p in self.place])
        self.table = np.array([self.vector(c) for c in counts])

    def vector(self, counts):
        """(1 + log of the count) · rarity for each known piece, scaled to a length of 1."""
        return np.zeros(len(self.place))

    def search(self, question, k=3):
        return best(np.zeros(len(self.table)), k)
```

## Run demo.py
```python
from cut import passages
from notes import NOTES
from search import Keywords, Pieces

cut = passages(NOTES)
for question in ["What time is breakfast?", "May I light a candle?", "bycicle tyre is flat", "Is there an ATM?"]:
    print("\n" + question)
    for name, index in ("words ", Keywords(cut)), ("pieces", Pieces(cut)):
        found = index.search(question, 1)
        print(f"  {name}  {found[0][0]:.2f}  {cut[found[0][1]]}" if found else f"  {name}  nothing")
```

## Solution search.py
```python
import math
from collections import Counter

import numpy as np
from words import pieces, words


def best(scores, k):
    """The k highest scores above 0, as pairs (score, place), best first. Ties go to the lower place."""
    order = np.argsort(-np.asarray(scores), kind="stable")[:k]
    return [(float(scores[i]), int(i)) for i in order if scores[i] > 0]


class Keywords:
    """Finds passages by the words they share with the question (BM25)."""

    def __init__(self, passages, k=1.5, b=0.75):
        self.k, self.b = k, b
        self.counts = [Counter(words(title + " " + text)) for title, text in passages]
        self.length = np.array([sum(c.values()) for c in self.counts])
        self.having = Counter(w for c in self.counts for w in c)   # in how many passages a word is

    def search(self, question, k=3):
        scores = np.zeros(len(self.counts))
        for w in set(words(question)):
            n = self.having[w]
            if n:
                rare = math.log(1 + (len(self.counts) - n + 0.5) / (n + 0.5))
                f = np.array([c[w] for c in self.counts])
                scores += rare * f * (self.k + 1) / (f + self.k * (1 - self.b + self.b * self.length / self.length.mean()))
        return best(scores, k)


class Pieces:
    """Finds passages by the pieces of words they share with the question."""

    def __init__(self, passages):
        counts = [Counter(pieces(title + " " + text)) for title, text in passages]
        self.place = {p: i for i, p in enumerate(sorted({p for c in counts for p in c}))}
        having = Counter(p for c in counts for p in c)
        self.rare = np.array([math.log((1 + len(counts)) / (1 + having[p])) + 1 for p in self.place])
        self.table = np.array([self.vector(c) for c in counts])

    def vector(self, counts):
        """(1 + log of the count) · rarity for each known piece, scaled to a length of 1."""
        v = np.zeros(len(self.place))
        for piece, n in counts.items():
            if piece in self.place:
                v[self.place[piece]] = 1 + math.log(n)
        v *= self.rare
        return v / max(np.linalg.norm(v), 1e-12)

    def search(self, question, k=3):
        return best(self.table @ self.vector(Counter(pieces(question))), k)
```

## Task words: Search by words
Write `best`, and then `Keywords.search`. For each different word $w$ of the question, a passage gets

$$\ln\!\left(1 + \frac{N - n_w + 0.5}{n_w + 0.5}\right) \cdot \frac{f\,(k+1)}{f + k\left(1 - b + b\,\frac{\text{length}}{\text{average length}}\right)}$$

where $f$ is how often the word is in the passage, $n_w$ how many passages have it, and $N$ how many there are.

### Check The best few
```python
import numpy as np
from search import best
assert best(np.array([0.5, 2.0, 0.0, 2.0]), 3) == [(2.0, 1), (2.0, 3), (0.5, 0)], f"got {best(np.array([0.5, 2.0, 0.0, 2.0]), 3)}"
assert best(np.array([0.0, 1.0]), 5) == [(1.0, 1)], "a score of 0 is not a find"
```

### Check A score by hand
```python
import math
from search import Keywords
index = Keywords([("x", "red boat red"), ("y", "green boat"), ("z", "old green house")])
got = index.search("red red boat")
L = [4, 3, 4]
part = lambda f, length: f * 2.5 / (f + 1.5 * (0.25 + 0.75 * length / (11 / 3)))
rare = lambda n: math.log(1 + (3 - n + 0.5) / (n + 0.5))
want = [(rare(1) * part(2, 4) + rare(2) * part(1, 4), 0), (rare(2) * part(1, 3), 1)]
assert [i for _, i in got] == [0, 1], f"expected passages 0 and 1, got {got}"
assert all(abs(a - b) < 1e-9 for (a, _), (b, _) in zip(got, want)), f"expected {want}, got {got}. Each word of the question counts once"
```

### Check In the handbook
```python
from cut import passages
from notes import NOTES
from search import Keywords
cut = passages(NOTES)
found = Keywords(cut).search("What is the password?")
assert found and cut[found[0][1]][0] == "internet"
assert Keywords(cut).search("zzz") == [], "a word that no passage has should find nothing"
```

### Hints
- `np.argsort(-scores, kind="stable")` puts the best first and keeps the order of equals.
- `f = np.array([c[w] for c in self.counts])` gives one count for each passage, and the rest of the formula works on whole arrays.

## Task pieces: Search by pieces
Write `Pieces.vector` and `Pieces.search`. A piece that no passage has is ignored. The score is the dot product of the question's row with each passage's row.

### Check Rows of length 1
```python
import math
import numpy as np
from collections import Counter
from search import Pieces
index = Pieces([("a", "boat"), ("b", "boats")])
v = index.vector(Counter({"boa": 3, "zzz": 5}))
assert np.isclose(np.linalg.norm(v), 1) and np.count_nonzero(v) == 1, "one known piece, so one number, and it should be 1 after scaling"
v = index.vector(Counter({"boa": 3, "at>": 1}))
i, j = index.place["boa"], index.place["at>"]
assert np.isclose(v[i] / v[j], (1 + math.log(3)) * index.rare[i] / index.rare[j]), "use (1 + log of the count) times the rarity"
assert np.allclose(index.vector(Counter()), 0), "an empty question gives a row of zeros, and no division by zero"
```

### Check Plurals and typing mistakes
```python
from cut import passages
from notes import NOTES
from search import Pieces
cut = passages(NOTES)
index = Pieces(cut)
for question, note in ("May I light a candle?", "power cut"), ("bycicle tyre is flat", "bicycles"), ("brekfast before the early boat", "breakfast"):
    found = index.search(question)
    assert found and cut[found[0][1]][0] == note, f"{question!r} should lead to {note!r}"
```

### Hints
- `self.place` tells you which column belongs to a piece.
- All rows of the table have a length of 1, so `self.table @ v` gives the cosines.

# measure: Which One Is Better?
You could try a few questions and go with your gut. Better: take the questions that guests really ask, write down which note holds the answer, and count.

- **Hit rate at 3:** for what share of the questions is the right note among the first three finds? If it is not, no model can give the right answer.
- **Mean reciprocal rank:** 1 if the right note comes first, ½ if it comes second, ⅓ for the third, 0 if it is missing. Take the average. This one rewards a good order.

Two searches fail on different questions, so people like to merge them. **Rank fusion** ignores the scores, which are not comparable, and looks only at the places. A passage at place $r$ of a list gets $\frac{1}{60 + r}$, and you add up over the lists.

Does that help here? Do not guess. Run it.

## Carry notes.py
## Carry cut.py
## Carry words.py
## Carry search.py
## File measure.py
```python
def grade(search, cut, questions, k=3):
    """Returns (hit rate at k, mean reciprocal rank within k, the questions it missed).

    search(question, k) gives pairs (score, place in cut). questions are pairs (question, title)."""
    return 0.0, 0.0, []


def fuse(searches, depth=20):
    """A new search function that merges several by rank."""

    def search(question, k=3):
        return []

    return search
```

## Run demo.py
```python
from cut import passages
from measure import fuse, grade
from notes import NOTES, QUESTIONS
from search import Keywords, Pieces

cut = passages(NOTES)
by_words, by_pieces = Keywords(cut).search, Pieces(cut).search
print(f"{len(QUESTIONS)} questions        in the first 3   rank score")
for name, search in ("words", by_words), ("pieces", by_pieces), ("both, fused", fuse([by_words, by_pieces])):
    hits, order, missed = grade(search, cut, QUESTIONS)
    print(f"{name:14} {hits:14.0%} {order:14.2f}")
    for q in missed:
        print("     missed:", q)
```

## Solution measure.py
```python
def grade(search, cut, questions, k=3):
    """Returns (hit rate at k, mean reciprocal rank within k, the questions it missed).

    search(question, k) gives pairs (score, place in cut). questions are pairs (question, title)."""
    hits, order, missed = 0, 0.0, []
    for question, title in questions:
        titles = [cut[i][0] for _, i in search(question, k)]
        if title in titles:
            hits += 1
            order += 1 / (titles.index(title) + 1)
        else:
            missed.append(question)
    return hits / len(questions), order / len(questions), missed


def fuse(searches, depth=20):
    """A new search function that merges several by rank."""

    def search(question, k=3):
        total = {}
        for one in searches:
            for rank, (_, i) in enumerate(one(question, depth), start=1):
                total[i] = total.get(i, 0) + 1 / (60 + rank)
        return sorted(((s, i) for i, s in total.items()), key=lambda x: (-x[0], x[1]))[:k]

    return search
```

## Task grade: Keep the score
Write `grade`. A find is right if the passage comes from the right note.

### Check A small exam
```python
from measure import grade
cut = [("a", ""), ("b", ""), ("c", ""), ("b", "")]
finds = {"q1": [1, 0, 2], "q2": [2, 3, 1], "q3": [0, 2], "q4": []}
search = lambda q, k: [(1.0, i) for i in finds[q]][:k]
got = grade(search, cut, [("q1", "b"), ("q2", "b"), ("q3", "b"), ("q4", "a")])
assert got[0] == 0.5, f"two of four questions are answered, but you return {got[0]}"
assert abs(got[1] - (1 + 0.5) / 4) < 1e-9, f"the ranks are 1st, 2nd, missing, missing, so the average is 0.375, not {got[1]}"
assert got[2] == ["q3", "q4"], f"the missed questions are q3 and q4, not {got[2]}"
```

### Hints
- Turn the finds into a list of titles. `titles.index(title)` gives the first place, counted from 0.

## Task fuse: Merge two rankings
Write `fuse`. Ask each search for `depth` finds, add up $1 / (60 + r)$ with $r$ counted from 1, and return the best `k` pairs `(score, place)`. Ties go to the lower place.

### Check Two lists
```python
from measure import fuse
one = lambda q, k: [(9.0, 4), (8.0, 1), (7.0, 2)][:k]
two = lambda q, k: [(0.3, 2), (0.2, 4)][:k]
got = fuse([one, two])("?", 3)
assert [i for _, i in got] == [4, 2, 1], f"place 4 is 1st and 2nd, place 2 is 3rd and 1st, place 1 is only 2nd. Got {got}"
assert abs(got[0][0] - (1 / 61 + 1 / 62)) < 1e-12, "the score of place 4 should be 1/61 + 1/62"
assert len(fuse([one, two])("?", 1)) == 1
```

### Check On the guests' questions
```python
from cut import passages
from measure import fuse, grade
from notes import NOTES, QUESTIONS
from search import Keywords, Pieces
cut = passages(NOTES)
a, b = Keywords(cut).search, Pieces(cut).search
hits, order, missed = grade(fuse([a, b]), cut, QUESTIONS)
assert hits > grade(a, cut, QUESTIONS)[0], "fusion should beat the search by words alone"
assert "Is there an ATM?" in missed, "no search by spelling can know that an ATM is a cash machine"
```

### Hints
- Collect the sums in a dictionary from place to score.
- `sorted(..., key=lambda x: (-x[0], x[1]))` sorts by falling score, then by rising place.

# answer: Ask, and Check the Answer
You ran the numbers, so you know: here the search by pieces does best **on its own**, and fusing it with the weaker one costs a little. In a larger collection with many names and codes it often goes the other way. That is why you measure.

And all of them miss the ATM, because the handbook says "cash machine". Knowing that the two mean the same takes a model that has read a lot of text. This is what learned **embeddings** add. Your measuring tool will tell you what they are worth.

Now the last mile. The prompt has three parts: what to do, the passages, each with a number, and the question. Passages must fit a **budget**, because room in the prompt costs time and money, and too much of it distracts the model.

Then distrust the answer. Two checks are cheap and catch a lot:

- Does every sentence name a source, and does that source exist?
- Is every **number** in the sentence also in one of the sources it names? Prices and times are what people act on.

## Carry notes.py
## Carry cut.py
## Carry words.py
## Carry search.py
## File answer.py
```python
import re

from cut import sentences

UNKNOWN = "The notes do not say."


def prompt(question, found, budget=60):
    """The text for the model. found is a list of passages (title, text), best first.

    Takes passages in order while their texts have at most `budget` words together."""
    return question


def problems(answer, used):
    """What is wrong with an answer, as pairs (sentence, problem). used is the list of passages in the prompt.

    A problem is "no source", "unknown source" or "wrong number"."""
    return []
```

## Run demo.py
```python
from answer import problems, prompt
from cut import passages
from notes import NOTES
from search import Pieces

cut = passages(NOTES)
question = "What does dinner cost?"
found = [cut[i] for _, i in Pieces(cut).search(question, 3)]
print(prompt(question, found))

print("\n--- three answers a model might give ---")
for answer in ["Dinner costs 28 [1].", "Dinner costs 25 [1]. Children pay half.", "The notes do not say."]:
    print(answer, "->", problems(answer, found) or "fine")
```

## Solution answer.py
```python
import re

from cut import sentences

UNKNOWN = "The notes do not say."


def prompt(question, found, budget=60):
    """The text for the model. found is a list of passages (title, text), best first.

    Takes passages in order while their texts have at most `budget` words together."""
    lines, used = [], 0
    for title, text in found:
        used += len(text.split())
        if used > budget:
            break
        lines.append(f"[{len(lines) + 1}] ({title}) {text}")
    return "\n".join([
        "Answer the guest's question from the notes below, and from nothing else.",
        "After each sentence, name the note it comes from, like this: [1].",
        f"If the notes do not hold the answer, write only: {UNKNOWN}",
        "",
        *lines,
        "",
        f"Question: {question}",
    ])


def problems(answer, used):
    """What is wrong with an answer, as pairs (sentence, problem). used is the list of passages in the prompt.

    A problem is "no source", "unknown source" or "wrong number"."""
    if answer.strip() == UNKNOWN:
        return []
    numbers = lambda text: set(re.findall(r"\d+(?:[.:]\d+)*", text))
    out = []
    for s in sentences(answer):
        cited = [int(n) for n in re.findall(r"\[(\d+)\]", s)]
        if not cited:
            out.append((s, "no source"))
        elif any(not 1 <= n <= len(used) for n in cited):
            out.append((s, "unknown source"))
        else:
            known = set().union(*(numbers(used[n - 1][1]) for n in cited))
            if not numbers(re.sub(r"\[\d+\]", "", s)) <= known:
                out.append((s, "wrong number"))
    return out
```

## Task prompt: Write the prompt
Put the instruction first, then the passages, then the question. Each passage goes on a line of its own, as `[1] (title) text`, numbered from 1. Stop before the first passage that would take the texts over the budget. Tell the model to use only the notes, to name its sources, and to write exactly `UNKNOWN` if the notes hold no answer.

### Check Everything in its place
```python
from answer import UNKNOWN, prompt
p = prompt("When is lunch?", [("a", "one two three"), ("b", "four five"), ("c", "six")], budget=5)
assert "[1] (a) one two three" in p.split("\n"), "the first passage should be on its own line, as [1] (a) one two three"
assert "[2] (b) four five" in p.split("\n"), "3 + 2 words fit a budget of 5"
assert "six" not in p, "the third passage goes over the budget"
assert p.index("[1] (a)") < p.index("When is lunch?"), "the question comes after the notes"
assert UNKNOWN in p, "tell the model what to write if it finds nothing"
```

### Check Stop at the first that does not fit
```python
from answer import prompt
p = prompt("?", [("a", "one two"), ("b", "three four five six"), ("c", "seven")], budget=4)
assert "[1] (a) one two" in p and "three four" not in p and "seven" not in p, "a worse passage should not slip in because it is short"
```

### Hints
- Count words with `len(text.split())`, and stop with `break`.

## Task check: Check the answer
Write `problems(answer, used)`. Report at most one problem for each sentence, in the order: no source, unknown source, wrong number. An answer that is exactly `UNKNOWN` is fine. A number is a run of digits that may have `.` or `:` inside, such as `28`, `4.5` or `9:15`.

### Check Sources
```python
from answer import UNKNOWN, problems
used = [("dinner", "Dinner costs 28. We start at 19:00."), ("arriving", "The ferry leaves at 9:15.")]
assert problems("Dinner costs 28 [1]. The ferry leaves at 9:15 [2].", used) == []
assert problems("It is lovely.", used) == [("It is lovely.", "no source")]
assert problems("It is lovely [3].", used) == [("It is lovely [3].", "unknown source")]
assert problems("It is lovely [0].", used) == [("It is lovely [0].", "unknown source")], "sources are numbered from 1"
assert problems(UNKNOWN, used) == [], "saying that the notes do not say needs no source"
```

### Check Numbers
```python
from answer import problems
used = [("dinner", "Dinner costs 28. We start at 19:00."), ("arriving", "The ferry leaves at 9:15.")]
assert problems("Dinner costs 25 [1].", used) == [("Dinner costs 25 [1].", "wrong number")]
assert problems("Dinner costs 28 [2].", used) == [("Dinner costs 28 [2].", "wrong number")], "28 is in the notes, but not in the source named"
assert problems("Come at 19:00, the ferry is at 9:15 [1][2].", used) == [], "a sentence may name two sources"
assert problems("Dinner costs 2 [1].", used) == [("Dinner costs 2 [1].", "wrong number")], "2 is not 28"
assert problems("We start at 19 [1].", used) == [("We start at 19 [1].", "wrong number")], "19 is not 19:00"
```

### Hints
- `re.findall(r"\[(\d+)\]", s)` gives the numbers of the sources.
- Take the sources out of the sentence before you look for numbers, or `[1]` counts as one.
- `re.findall(r"\d+(?:[.:]\d+)*", text)` finds whole numbers and times. Compare sets with `<=`.
