---
title: A Serving Engine
order: 4
level: Advanced
summary: Turn a model that answers one person slowly into a server for many, without changing a single answer.
reads: generative-systems/08-fast-enough-and-affordable, systems-at-scale/02-rough-numbers
---
A model that writes well is half the job. The other half is a program that keeps it busy: one that never does the same work twice, that answers many people in one go, that fills an empty place at once, and that hands out memory by the page.

You will write that program around a tiny transformer. Its weights are random, so it writes nonsense. But it is always the *same* nonsense, and that is what makes it a good test. After every change, the answers must be identical to those of the slow, simple version.

Before you start, it helps to have solved [Do Not Read the Whole Page Again](/bench/problems/remember-the-keys/).

# remember: Read Everything Once
To write the next word, the simple version reads the whole text again. A text of 200 words costs 1 + 2 + 3 + … + 200 readings, about 20,000, to write 200 words.

Nothing about the old words has changed. They only look back, never ahead, so their keys and values stay the same for good. Keep them in a **cache**. Then a new word needs only its own query, key and value, and looks at the keys and values in the cache.

The model counts every word it reads in `model.words_read`, so you can see what you save.

## Given model.py
```python
import numpy as np


def shares(scores):
    e = np.exp(scores - scores.max(axis=-1, keepdims=True))
    return e / e.sum(axis=-1, keepdims=True)


class Model:
    """A small transformer with random weights. Every method takes rows of numbers, (..., width)."""

    def __init__(self, words=60, width=32, layers=2, places=400, seed=0):
        r = np.random.default_rng(seed)
        self.words, self.width, self.layers, self.places = words, width, layers, places
        self.table = r.normal(size=(words, width))
        self.place = r.normal(size=(places, width))
        self.w = [{name: strength * r.normal(size=(width, width)) / np.sqrt(width)
                   for name, strength in dict(q=2, k=1.5, v=1, o=2, a=1, b=1).items()} for _ in range(layers)]
        out = r.normal(size=(width, words))
        self.out = out / np.linalg.norm(out, axis=0)
        self.words_read = 0

    def enter(self, tokens, places):
        """The numbers of each token at its place."""
        tokens = np.asarray(tokens)
        self.words_read += tokens.size
        return self.table[tokens] + self.place[places]

    def qkv(self, layer, x):
        """Queries, keys and values for the rows of x."""
        w = self.w[layer]
        return x @ w["q"], x @ w["k"], x @ w["v"]

    def leave(self, layer, x, mixed):
        """The rest of a layer, after attention has mixed the values."""
        w = self.w[layer]
        x = x + mixed @ w["o"]
        x = x + np.tanh(x @ w["a"]) @ w["b"]
        return x / np.sqrt((x**2).mean(axis=-1, keepdims=True))

    def scores(self, x):
        """A score for every possible next word."""
        return x @ self.out


def read_all(model, tokens):
    """The simple way: read the whole text. Returns the scores after each word."""
    n = len(tokens)
    x = model.enter(tokens, np.arange(n))
    ahead = np.triu(np.full((n, n), -np.inf), k=1)
    for layer in range(model.layers):
        q, k, v = model.qkv(layer, x)
        x = model.leave(layer, x, shares(q @ k.T / np.sqrt(model.width) + ahead) @ v)
    return model.scores(x)


def write_slowly(model, prompt, count):
    """The count words that follow the prompt, always taking the best one."""
    tokens = list(prompt)
    for _ in range(count):
        tokens.append(int(read_all(model, tokens)[-1].argmax()))
    return tokens[len(prompt):]
```

## File cache.py
```python
import numpy as np
from model import read_all, shares


class Cache:
    """The keys and values of everything read so far, for each layer."""

    def __init__(self, model):
        self.keys = [np.zeros((0, model.width)) for _ in range(model.layers)]
        self.values = [np.zeros((0, model.width)) for _ in range(model.layers)]

    def __len__(self):
        return len(self.keys[0])


def read(model, tokens, cache):
    """Read new tokens that follow what is in the cache, and add them to it.

    Returns the scores after the last of them."""
    return read_all(model, tokens)[-1]


def write(model, prompt, count):
    """The same words as write_slowly, with a cache."""
    return []
```

## Run demo.py
```python
import time
from cache import write
from model import Model, write_slowly

model = Model()
prompt = [5, 9, 2, 14, 7]
for name, f in ("slowly", write_slowly), ("with a cache", write):
    model.words_read = 0
    t = time.time()
    out = f(model, prompt, 350)
    print(f"{name:13} read {model.words_read:6,} words in {time.time() - t:.2f} s:", *out[:10], "...")
```

## Solution cache.py
```python
import numpy as np
from model import shares


class Cache:
    """The keys and values of everything read so far, for each layer."""

    def __init__(self, model):
        self.keys = [np.zeros((0, model.width)) for _ in range(model.layers)]
        self.values = [np.zeros((0, model.width)) for _ in range(model.layers)]

    def __len__(self):
        return len(self.keys[0])


def read(model, tokens, cache):
    """Read new tokens that follow what is in the cache, and add them to it.

    Returns the scores after the last of them."""
    old, new = len(cache), len(tokens)
    x = model.enter(tokens, np.arange(old, old + new))
    ahead = np.triu(np.full((new, old + new), -np.inf), k=old + 1)
    for layer in range(model.layers):
        q, k, v = model.qkv(layer, x)
        k = cache.keys[layer] = np.concatenate([cache.keys[layer], k])
        v = cache.values[layer] = np.concatenate([cache.values[layer], v])
        x = model.leave(layer, x, shares(q @ k.T / np.sqrt(model.width) + ahead) @ v)
    return model.scores(x[-1])


def write(model, prompt, count):
    """The same words as write_slowly, with a cache."""
    cache = Cache(model)
    out = []
    new = list(prompt)
    while len(out) < count:
        out.append(int(read(model, new, cache).argmax()))
        new = out[-1:]
    return out
```

## Task read: Read only what is new
Write `read(model, tokens, cache)`. The new words stand at the places after those in the cache. They may look at everything in the cache, at themselves, and at new words before them.

### Check In one go, or in parts
```python
import numpy as np
from cache import Cache, read
from model import Model, read_all
m = Model()
t = [3, 14, 15, 9, 26, 5, 35, 8]
want = read_all(m, t)[-1]
for cut in ([8], [5, 3], [1] * 8, [2, 5, 1]):
    c, i = Cache(m), 0
    for n in cut:
        got = read(m, t[i:i + n], c)
        i += n
    assert np.shape(got) == (60,), f"return the scores after the last word only, 60 numbers, not {np.shape(got)}"
    assert np.allclose(got, want), f"reading in parts of {cut} gives other scores than reading everything at once"
    assert len(c) == 8, f"after 8 words the cache should hold 8 keys, not {len(c)}"
```

### Check Old words are not read again
```python
from cache import Cache, read
from model import Model
m = Model()
c = Cache(m)
read(m, [1, 2, 3, 4], c)
m.words_read = 0
read(m, [5], c)
assert m.words_read == 1, f"one new word was given, but {m.words_read} were read"
```

### Hints
- `np.concatenate([cache.keys[layer], k])` adds the new keys below the old ones. Do the same with the values.
- With `old` words in the cache and `new` new ones, the scores have the shape (new, old + new). Row i may look at the first old + i + 1 columns, so the mask is `np.triu(..., k=old + 1)`.

## Task write: Write with it
Write `write(model, prompt, count)`. Read the prompt in one go. After that, read one word at a time.

### Check The same words
```python
from cache import write
from model import Model, write_slowly
m = Model(seed=3)
for prompt, count in ([5, 9, 2], 25), ([1], 10), (list(range(20)), 1):
    got = write(m, prompt, count)
    assert got == write_slowly(m, prompt, count), f"after a prompt of {len(prompt)} words the answer differs: {got}"
```

### Check Far fewer readings
```python
from cache import write
from model import Model
m = Model()
write(m, list(range(10)), 50)
assert m.words_read <= 60, f"10 words of prompt and 50 of answer need at most 60 readings, but you made {m.words_read}"
```

### Hints
- What you read next is the word you have just written.
- The last word never has to be read, because nothing comes after it.

# together: Many at One Table
Your computer spends much of its time on getting ready: looking up the weights, setting up each multiplication. The arithmetic itself is quick. So let one step serve many conversations. Give each a **seat**, and keep all caches in one big array:

`keys[layer]` has the shape (seats, places, width).

The conversations have different lengths, and that is the difficulty. After 5 words, seat 0 has 5 keys, while seat 1 may have 40, and the rest of its row holds zeros or leftovers from an earlier guest. A **mask** makes sure that nobody looks at places that are not theirs.

In one step, every seat reads one word. That is one query for each seat, against its own keys:

(seats, 1, width) @ (seats, width, places) → (seats, 1, places)

## Carry model.py
## Carry cache.py
## File seats.py
```python
import numpy as np
from cache import Cache, read
from model import shares


def mask(lengths, places):
    """(seats, places): 0 where a seat may look, -inf where it may not. Seat i may see its first lengths[i] places."""
    return np.zeros((len(lengths), places))


class Seats:
    """Several conversations in one set of arrays."""

    def __init__(self, model, seats):
        self.model = model
        self.lengths = np.zeros(seats, dtype=int)   # how many words each seat has read
        self.keys = [np.zeros((seats, model.places, model.width)) for _ in range(model.layers)]
        self.values = [np.zeros((seats, model.places, model.width)) for _ in range(model.layers)]

    def sit(self, seat, prompt):
        """Read a prompt for one seat, in place of whoever sat there. Returns the first word of the answer."""
        cache = Cache(self.model)
        first = int(read(self.model, prompt, cache).argmax())
        for layer in range(self.model.layers):
            self.keys[layer][seat, : len(cache)] = cache.keys[layer]
            self.values[layer][seat, : len(cache)] = cache.values[layer]
        self.lengths[seat] = len(cache)
        return first

    def step(self, seats, tokens):
        """Read one word for each of the given seats, all at once. Returns the next word of each."""
        return [0 for _ in seats]
```

## Run demo.py
```python
import time
import numpy as np
from cache import write
from model import Model
from seats import Seats

model = Model()
r = np.random.default_rng(0)
prompts = [list(map(int, r.integers(0, 60, r.integers(3, 30)))) for _ in range(32)]

t = time.time()
alone = [write(model, p, 100) for p in prompts]
one_by_one = time.time() - t

t = time.time()
table = Seats(model, len(prompts))
everyone = list(range(len(prompts)))
together = [[table.sit(i, p)] for i, p in enumerate(prompts)]
for _ in range(99):
    for out, word in zip(together, table.step(everyone, [out[-1] for out in together])):
        out.append(word)
at_once = time.time() - t

print("the same answers:", alone == together)
print(f"one by one {3200 / one_by_one:7,.0f} words a second")
print(f"together   {3200 / at_once:7,.0f} words a second")
```

## Solution seats.py
```python
import numpy as np
from cache import Cache, read
from model import shares


def mask(lengths, places):
    """(seats, places): 0 where a seat may look, -inf where it may not. Seat i may see its first lengths[i] places."""
    return np.where(np.arange(places) < np.asarray(lengths)[:, None], 0.0, -np.inf)


class Seats:
    """Several conversations in one set of arrays."""

    def __init__(self, model, seats):
        self.model = model
        self.lengths = np.zeros(seats, dtype=int)   # how many words each seat has read
        self.keys = [np.zeros((seats, model.places, model.width)) for _ in range(model.layers)]
        self.values = [np.zeros((seats, model.places, model.width)) for _ in range(model.layers)]

    def sit(self, seat, prompt):
        """Read a prompt for one seat, in place of whoever sat there. Returns the first word of the answer."""
        cache = Cache(self.model)
        first = int(read(self.model, prompt, cache).argmax())
        for layer in range(self.model.layers):
            self.keys[layer][seat, : len(cache)] = cache.keys[layer]
            self.values[layer][seat, : len(cache)] = cache.values[layer]
        self.lengths[seat] = len(cache)
        return first

    def step(self, seats, tokens):
        """Read one word for each of the given seats, all at once. Returns the next word of each."""
        model, seats = self.model, np.asarray(seats)
        at = self.lengths[seats]
        x = model.enter(tokens, at)
        self.lengths[seats] += 1
        longest = int(at.max()) + 1
        hidden = mask(at + 1, longest)
        for layer in range(model.layers):
            q, k, v = model.qkv(layer, x)
            self.keys[layer][seats, at] = k
            self.values[layer][seats, at] = v
            keys, values = self.keys[layer][seats, :longest], self.values[layer][seats, :longest]
            scores = (q[:, None, :] @ keys.swapaxes(1, 2))[:, 0] / np.sqrt(model.width)
            x = model.leave(layer, x, (shares(scores + hidden)[:, None, :] @ values)[:, 0])
        return [int(w) for w in model.scores(x).argmax(axis=1)]
```

## Task mask: Each to their own
Write `mask(lengths, places)`.

### Check Three seats
```python
import numpy as np
from seats import mask
got = np.asarray(mask(np.array([1, 3, 2]), 4), dtype=float)
i = -np.inf
assert got.tolist() == [[0, i, i, i], [0, 0, 0, i], [0, 0, i, i]], f"got\n{got}"
```

### Hints
- `np.arange(places) < lengths[:, None]` compares every place with every length at once.
- `np.where(condition, 0.0, -np.inf)`

## Task step: One step for everyone
Write `Seats.step(seats, tokens)`. For each given seat: read its word at its next place, store the key and the value there, add 1 to its length, and look at its own words only. Seats that are not given must stay as they are.

### Check The same answers as alone
```python
from cache import write
from model import Model
from seats import Seats
m = Model(seed=1)
prompts = [[4, 8], list(range(12)), [7], [9, 9, 9, 1, 2]]
s = Seats(m, 4)
out = [[s.sit(i, p)] for i, p in enumerate(prompts)]
for _ in range(14):
    for o, w in zip(out, s.step([0, 1, 2, 3], [o[-1] for o in out])):
        o.append(w)
for p, o in zip(prompts, out):
    assert o == write(m, p, 15), f"the seat with a prompt of {len(p)} words writes something else than it would alone"
assert s.lengths.tolist() == [16, 26, 15, 19], f"the lengths should be 16, 26, 15 and 19, not {s.lengths.tolist()}"
```

### Check Some seats, in any order
```python
from cache import write
from model import Model
from seats import Seats
m = Model(seed=2)
s = Seats(m, 3)
a, b, c = [s.sit(0, [1, 2, 3])], [s.sit(1, [4])], [s.sit(2, [5, 6])]
for _ in range(5):
    x, y = s.step([2, 0], [c[-1], a[-1]])
    c.append(x)
    a.append(y)
assert s.lengths[1] == 1, "seat 1 was not given, so its length should not change"
b += s.step([1], [b[-1]])
assert a == write(m, [1, 2, 3], 6) and c == write(m, [5, 6], 6) and b == write(m, [4], 2)
```

### Check A new guest does not see the old one
```python
from cache import write
from model import Model
from seats import Seats
m = Model(seed=4)
s = Seats(m, 1)
w = s.sit(0, list(range(30)))
s.step([0], [w])
o = [s.sit(0, [7, 7])]
for _ in range(6):
    o += s.step([0], [o[-1]])
assert o == write(m, [7, 7], 7), "the words of the guest before are still in the array, and the mask should hide them"
```

### Hints
- `self.keys[layer][seats, at] = k` writes one row for each seat, each at its own place.
- You need only the first `longest` places, where `longest` is the largest length among the given seats after this step.
- `q[:, None, :] @ keys.swapaxes(1, 2)` has the shape (seats, 1, places). Take `[:, 0]`.

# turns: No Empty Seats
A server has a fixed number of seats, and people keep coming. The simple plan: seat a group, wait until everyone has finished, seat the next group. But one long answer keeps the whole table waiting.

Better: look around after **every** step. Whoever has finished gets up, and the next in line sits down at once. The others do not notice. This is called **continuous batching**.

Your engine keeps a line of requests. In each round it

1. fills the empty seats from the front of the line, and each newcomer gets the first word of their answer,
2. takes one step for all seats that are not finished.

An answer ends after `count` words. It may be finished with its very first word, and then the seat is free again before the step.

With `refill=False`, the engine seats people only when *all* seats are empty. This is the simple plan, for comparison.

## Carry model.py
## Carry cache.py
## Carry seats.py
## File engine.py
```python
from collections import deque

from seats import Seats


class Engine:
    def __init__(self, model, seats=4, refill=True):
        self.table = Seats(model, seats)
        self.refill = refill
        self.line = deque()             # requests that wait: (name, prompt, count)
        self.guests = [None] * seats    # who sits where: (name, count), or None
        self.answers = {}               # name -> the words written so far
        self.steps = 0                  # steps taken so far
        self.first = {}                 # name -> value of steps when the first word came

    def ask(self, name, prompt, count):
        self.line.append((name, prompt, count))

    def fill(self):
        """Seat people from the line."""

    def round(self):
        """Fill the seats and take one step. Returns False when there is nothing left to do."""
        return False

    def run(self):
        while self.round():
            pass
        return self.answers
```

## Run demo.py
```python
import numpy as np
from engine import Engine
from model import Model

model = Model()
r = np.random.default_rng(1)
people = [(f"guest {i}", list(map(int, r.integers(0, 60, 5))), int(r.choice([5, 10, 80]))) for i in range(24)]
words = sum(count for _, _, count in people)

for refill in (False, True):
    engine = Engine(model, seats=6, refill=refill)
    for p in people:
        engine.ask(*p)
    engine.run()
    waits = sorted(engine.first.values()) or [0]
    print("fill at once " if refill else "whole groups ", f"{engine.steps:4} steps for {words} words,",
          f"{words / max(1, engine.steps):.1f} words a step, the first word came after {np.mean(waits):.0f} steps on average")
```

## Solution engine.py
```python
from collections import deque

from seats import Seats


class Engine:
    def __init__(self, model, seats=4, refill=True):
        self.table = Seats(model, seats)
        self.refill = refill
        self.line = deque()             # requests that wait: (name, prompt, count)
        self.guests = [None] * seats    # who sits where: (name, count), or None
        self.answers = {}               # name -> the words written so far
        self.steps = 0                  # steps taken so far
        self.first = {}                 # name -> value of steps when the first word came

    def ask(self, name, prompt, count):
        self.line.append((name, prompt, count))

    def fill(self):
        """Seat people from the line."""
        if not self.refill and any(self.guests):
            return
        for seat in range(len(self.guests)):
            while self.guests[seat] is None and self.line:
                name, prompt, count = self.line.popleft()
                self.answers[name] = [self.table.sit(seat, prompt)]
                self.first[name] = self.steps
                if count > 1:
                    self.guests[seat] = (name, count)

    def round(self):
        """Fill the seats and take one step. Returns False when there is nothing left to do."""
        self.fill()
        busy = [seat for seat, guest in enumerate(self.guests) if guest]
        if not busy:
            return bool(self.line)
        last = [self.answers[self.guests[seat][0]][-1] for seat in busy]
        for seat, word in zip(busy, self.table.step(busy, last)):
            name, count = self.guests[seat]
            self.answers[name].append(word)
            if len(self.answers[name]) == count:
                self.guests[seat] = None
        self.steps += 1
        return any(self.guests) or bool(self.line)

    def run(self):
        while self.round():
            pass
        return self.answers
```

## Task rounds: Keep the seats full
Write `fill` and `round`. People sit down in the order in which they asked, and take the free seat with the lowest number. Note `steps` in `first` when somebody's first word comes, and count each step in `steps`.

### Check Everyone gets their own answer
```python
from cache import write
from engine import Engine
from model import Model
m = Model(seed=5)
people = [("a", [1, 2], 4), ("b", [3], 9), ("c", [4, 5, 6], 1), ("d", [7] * 9, 6), ("e", [8], 3), ("f", [9, 1], 7)]
e = Engine(m, seats=2)
for p in people:
    e.ask(*p)
got = e.run()
for name, prompt, count in people:
    assert got.get(name) == write(m, prompt, count), f"{name} asked for {count} words after {prompt}, and got {got.get(name)}"
```

### Check A free seat is filled at once
```python
from engine import Engine
from model import Model
e = Engine(Model(), seats=2)
for name, count in ("long", 11), ("short", 3), ("next", 3), ("last", 3):
    e.ask(name, [1, 2], count)
e.run()
assert e.first == {"long": 0, "short": 0, "next": 2, "last": 4}, f"short leaves after 2 steps, so next sits down then, and last after 4. Yours: {e.first}"
assert e.steps == 10, f"the longest answer needs 10 steps after its first word, and everyone else fits beside it. You took {e.steps}"
```

### Check An answer of one word
```python
from engine import Engine
from model import Model
e = Engine(Model(), seats=2)
for name, count in ("story", 6), ("yes or no", 1), ("sentence", 4):
    e.ask(name, [3, 4], count)
e.run()
assert e.first == {"story": 0, "yes or no": 0, "sentence": 0}, f"an answer of one word is finished at once, so the next in line should sit down before the step. Yours: {e.first}"
assert e.steps == 5, f"the story needs 5 steps, and the sentence fits beside it, but you took {e.steps}"
```

### Hints
- The first word comes from `table.sit`, without a step. So an answer of `count` words needs `count - 1` steps.
- In `round`, give `table.step` the last word of each busy seat, and add the words it returns to the answers.
- If an answer has only one word, its seat is still free. A `while` loop in `fill` takes the next in line.

## Task groups: The simple plan, to compare
Make `refill=False` work: seat people only when every seat is empty.

### Check Groups wait for their slowest
```python
from engine import Engine
from model import Model
e = Engine(Model(), seats=2, refill=False)
for name, count in ("long", 11), ("short", 3), ("next", 3), ("last", 3):
    e.ask(name, [1, 2], count)
e.run()
assert e.steps == 12, f"the groups are long + short with 10 steps, and next + last with 2. That makes 12 steps, not {e.steps}"
assert e.first == {"long": 0, "short": 0, "next": 10, "last": 10}, f"first words: {e.first}"
```

### Check The answers do not change
```python
from engine import Engine
from model import Model
m = Model(seed=6)
people = [(i, [i, i + 1], 2 + i * 3 % 7) for i in range(9)]
out = []
for refill in (True, False):
    e = Engine(m, seats=3, refill=refill)
    for p in people:
        e.ask(*p)
    out.append(e.run())
assert out[0] == out[1] and len(out[0]) == 9, "both plans must give the same answers"
```

### Hints
- One line at the top of `fill` is enough.

# pages: Memory by the Page
Your seats have room for 400 words each, whether the guest writes 5 words or 300. On a real chip this memory is the scarcest thing there is, and most of it would sit empty.

Operating systems solved this long ago. Cut the memory into **pages** of a fixed size, and hand out a page only when the one before it is full. A list says which pages belong to whom. At most one page per guest is partly empty.

Then something better becomes possible. Many conversations **start with the same words**, such as the instructions of an assistant. Their keys and values are the same too, so they can share pages. The first guest reads the instructions, and everyone after gets them for free.

When is a page the same? A key depends on *everything* before it, not only on its own page. So the name of a page is made from the name of the page before it and from its own words. And only **full** pages are shared, because others are still being written.

A page that nobody uses goes to the end of the list of free pages, but keeps its content. If somebody needs those words before the page is handed out again, it is still there. The list is used from the front, so what goes first is what nobody has needed for longest.

You write only the bookkeeping in this step. The keys and values themselves would sit in one big array, with a row for each page.

## File pages.py
```python
import hashlib
from collections import deque


class Full(Exception):
    """There are not enough free pages."""


def name_of(before, words):
    """The name of a full page. before is the name of the page before it, or "" for the first."""
    return hashlib.sha256(f"{before} {list(words)}".encode()).hexdigest()


class Book:
    """What belongs to one conversation."""

    def __init__(self, words, pages):
        self.words, self.pages = words, pages


class Pages:
    def __init__(self, total, size, share=False):
        self.size, self.share = size, share
        self.free = deque(range(total))   # free pages, the next one to hand out first
        self.users = [0] * total          # how many books use each page
        self.name = [None] * total        # the name of a page, once it is full
        self.found = {}                   # name -> page

    def take(self):
        """Hand out the page at the front of the free list. What it held is forgotten."""
        return 0

    def open(self, words):
        """Start a book with a prompt. Returns (book, known): the first `known` words need no reading.

        Raises Full, and changes nothing, if there are not enough pages."""
        return Book(list(words), []), 0

    def add(self, book, word):
        """Write one more word. Takes a new page when the last one is full."""

    def close(self, book):
        """Give the pages back."""
```

## Run demo.py
```python
from pages import Full, Pages

SIZE, PLACES = 16, 400
instructions = list(range(96))
chats = [instructions + [1000 + i] * (10 + i) for i in range(20)]
answer = 30

print("reserved in full:    ", len(chats) * PLACES // SIZE, "pages")
for share in (False, True):
    memory = Pages(500, SIZE, share)
    known = 0
    for words in chats:
        book, k = memory.open(words)
        known += k
        for i in range(answer):
            memory.add(book, i)
    print("by the page, shared: " if share else "by the page:         ", 500 - len(memory.free), "pages,",
          f"{known:,} of {sum(map(len, chats)):,} words need no reading")
```

## Solution pages.py
```python
import hashlib
from collections import deque


class Full(Exception):
    """There are not enough free pages."""


def name_of(before, words):
    """The name of a full page. before is the name of the page before it, or "" for the first."""
    return hashlib.sha256(f"{before} {list(words)}".encode()).hexdigest()


class Book:
    """What belongs to one conversation."""

    def __init__(self, words, pages):
        self.words, self.pages = words, pages


class Pages:
    def __init__(self, total, size, share=False):
        self.size, self.share = size, share
        self.free = deque(range(total))   # free pages, the next one to hand out first
        self.users = [0] * total          # how many books use each page
        self.name = [None] * total        # the name of a page, once it is full
        self.found = {}                   # name -> page

    def take(self):
        """Hand out the page at the front of the free list. What it held is forgotten."""
        if not self.free:
            raise Full
        page = self.free.popleft()
        if self.name[page] is not None:
            del self.found[self.name[page]]
            self.name[page] = None
        self.users[page] = 1
        return page

    def filled(self, page, before, words):
        """A page is full: give it a name, unless another page has it already."""
        name = name_of(before, words)
        if self.share and name not in self.found:
            self.name[page] = name
            self.found[name] = page

    def names(self, words):
        """The names of the full pages of a text."""
        out = [""]
        for i in range(0, len(words) - self.size + 1, self.size):
            out.append(name_of(out[-1], words[i : i + self.size]))
        return out[1:]

    def open(self, words):
        """Start a book with a prompt. Returns (book, known): the first `known` words need no reading.

        Raises Full, and changes nothing, if there are not enough pages."""
        words, pages = list(words), []
        names = self.names(words)
        if self.share:
            for name in names[: (len(words) - 1) // self.size]:   # leave at least one word to read
                if name not in self.found:
                    break
                pages.append(self.found[name])
        known = len(pages)
        fresh = -(-len(words) // self.size) - known
        if fresh > len(self.free) - sum(self.users[p] == 0 for p in pages):
            raise Full
        for p in pages:
            if self.users[p] == 0:
                self.free.remove(p)
            self.users[p] += 1
        for i in range(known, known + fresh):
            pages.append(self.take())
            if i < len(names):
                self.filled(pages[i], names[i - 1] if i else "", words[i * self.size : (i + 1) * self.size])
        return Book(words, pages), known * self.size

    def add(self, book, word):
        """Write one more word. Takes a new page when the last one is full."""
        if len(book.words) == len(book.pages) * self.size:
            book.pages.append(self.take())
        book.words.append(word)
        if self.share and len(book.words) % self.size == 0:
            names = self.names(book.words)
            self.filled(book.pages[-1], names[-2] if len(names) > 1 else "", book.words[-self.size :])

    def close(self, book):
        """Give the pages back."""
        for page in reversed(book.pages):
            self.users[page] -= 1
            if self.users[page] == 0:
                self.free.append(page)
        book.pages = []
```

## Task paging: Pages on demand
Leave sharing aside for now, and return 0 for `known`. Write `take`, `open`, `add` and `close`. `open` takes as many pages as the prompt needs, and raises `Full` without taking any if there are too few. `close` gives the pages back to the end of the free list, **last page first**.

### Check One page at a time
```python
from pages import Pages
m = Pages(6, 4)
a, known = m.open([1, 2, 3, 4, 5])
assert known == 0 and a.pages == [0, 1], f"5 words need two pages of 4, so 0 and 1, but the book has {a.pages}"
for w in (6, 7, 8):
    m.add(a, w)
assert a.pages == [0, 1], "8 words still fit on two pages"
m.add(a, 9)
assert a.pages == [0, 1, 2] and a.words == [1, 2, 3, 4, 5, 6, 7, 8, 9], f"the ninth word needs a third page: {a.pages}, {a.words}"
b, _ = m.open([1, 2, 3, 4])
assert b.pages == [3], "4 words fill exactly one page"
```

### Check Giving back
```python
from pages import Pages
m = Pages(5, 2)
a, _ = m.open([1, 2, 3, 4, 5])
b, _ = m.open([6])
m.close(a)
assert list(m.free) == [4, 2, 1, 0], f"page 4 was free, then come the pages of the book, last one first. Your list: {list(m.free)}"
c, _ = m.open([7, 8, 9])
assert c.pages == [4, 2] and b.pages == [3], f"pages are handed out from the front of the list, but the new book has {c.pages}"
```

### Check Full
```python
from pages import Full, Pages
m = Pages(3, 2)
a, _ = m.open([1, 2, 3])
try:
    m.open([4, 5, 6])
    assert False, "3 words need two pages and only one is free, so open should raise Full"
except Full:
    pass
assert len(m.free) == 1, "a failed open must not keep any pages"
m.add(a, 4)
m.add(a, 5)
try:
    m.add(a, 6)
    m.add(a, 7)
    assert False, "there is no page left for a seventh word"
except Full:
    pass
```

### Hints
- `-(-n // size)` rounds up.
- In `add`, the last page is full when `len(book.words) == len(book.pages) * self.size`.

## Task sharing: Share the beginning
Now for `share=True`. A page that becomes full gets a name, in `self.name` and in `self.found`, unless another page has that name already. In `open`, use the pages that are there, from the start until the first that is missing. A page in use by several books is free only when the last one closes.

Always leave at least one word to read, even if all of the prompt is known, because the model must read something to say what comes next.

### Check The same beginning
```python
from pages import Pages
m = Pages(10, 4, share=True)
a, k = m.open([1, 2, 3, 4, 5, 6, 7, 8, 9])
assert k == 0 and a.pages == [0, 1, 2]
b, k = m.open([1, 2, 3, 4, 5, 6, 7, 8, 5, 5])
assert (b.pages, k) == ([0, 1, 3], 8), f"two full pages are the same, so 8 words are known. Got pages {b.pages} and known {k}"
c, k = m.open([1, 2, 3, 4, 5, 6, 0, 0, 0])
assert (c.pages[0], k) == (0, 4), "only the first page is the same here"
d, k = m.open([5, 6, 7, 8, 1])
assert k == 0, "the same words after another beginning are not the same page"
```

### Check One word is always read
```python
from pages import Pages
m = Pages(10, 4, share=True)
m.open([1, 2, 3, 4, 5, 6, 7, 8])
b, k = m.open([1, 2, 3, 4, 5, 6, 7, 8])
assert k == 4 and len(b.pages) == 2, f"all 8 words are known, but the last page has to be read again, so known is 4, not {k}"
```

### Check Pages filled while writing
```python
from pages import Pages
m = Pages(10, 4, share=True)
a, _ = m.open([1, 2])
for w in (3, 4, 5):
    m.add(a, w)
b, k = m.open([1, 2, 3, 4, 9])
assert k == 4 and b.pages[0] == a.pages[0], "a page that filled up while writing can be shared too"
```

### Check Closed, but not forgotten
```python
from pages import Full, Pages
m = Pages(4, 2, share=True)
a, _ = m.open([1, 2, 3, 4, 5])
m.close(a)
assert len(m.free) == 4
b, k = m.open([1, 2, 3, 4, 6])
assert k == 4 and len(m.free) == 1, f"the pages were given back, but nobody has taken them yet, so 4 words are still known, not {k}"
c, _ = m.open([1, 2, 7])
m.close(b)
assert m.users[c.pages[0]] == 1 and c.pages[0] not in m.free, "the first page is still in use by the other book"
m.close(c)
d, _ = m.open([8, 8, 8, 8, 8, 8, 8])
e_known = None
m.close(d)
_, e_known = m.open([1, 2, 3, 4, 5])
assert e_known == 0, "all pages were handed out in between, so nothing is left of the old text"
```

### Check Shared pages are not free
```python
from pages import Full, Pages
m = Pages(3, 2, share=True)
a, _ = m.open([1, 2, 3, 4, 5])
m.close(a)
try:
    m.open([1, 2, 3, 4, 5, 6, 7])
    assert False, "two pages are known, and two more are needed, but only one other page exists"
except Full:
    pass
assert len(m.free) == 3 and m.users == [0, 0, 0], "a failed open must change nothing"
b, k = m.open([1, 2, 3, 4, 9])
assert k == 4, "after the failed open, the old pages should still be known"
```

### Hints
- Make the names in a chain: `name = name_of(name, next words)`, starting with `""`.
- When you use a page that nobody else uses, take it out of the free list with `self.free.remove(page)`. Do this before you take fresh pages, or one of them might be handed out.
- When `take` hands out a page that has a name, delete the name from `found`.
- Before you change anything, count: the fresh pages you need, against the free pages that are not among the ones you found.
