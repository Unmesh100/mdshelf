---
title: A Small Storyteller
order: 2
level: Advanced
summary: Train a transformer from nothing, in your browser, until it writes sentences that make sense.
reads: generative-systems/01-one-token-at-a-time, generative-systems/08-fast-enough-and-affordable
---
The large models are trained on the whole web, for months. The idea fits in a file you can read in one sitting, and it learns in under a minute, if the world it lives in is small enough.

Your world is a village where everybody has one trade. "the baker buys flour and bakes bread ." "the sailor buys rope and mends sails ." To finish such a sentence, a model must remember who it is about. A model that looks at one word back cannot do that. One with attention can.

You will build both, and see the difference in a single number.

The engine underneath is a small autograd library, `tensor.py`, given to you. If you want to know how it works, build it yourself in [Gradients by Themselves](/bench/projects/gradients-by-themselves/).

# count: Guess by Counting
The oldest language model there is: count which word follows which. After "the" come "baker", "sailor" and so on. After "bakes" comes "bread".

Turn the counts of each row into chances, and you can score a text. For every word, ask how surprised the model is: $-\log p$. The average over the text is the **loss**. Lower is better, and it is the same number that large models are trained on.

Give every pair a little extra count, or a pair that never came up would have a chance of 0 and a surprise without end.

## Given village.py
```python
"""A tiny world with its own small language."""
import numpy as np

TRADES = {
    "baker": ("flour", "bakes bread"),
    "sailor": ("rope", "mends sails"),
    "gardener": ("seeds", "grows roses"),
    "tailor": ("cloth", "sews coats"),
    "potter": ("clay", "makes bowls"),
    "smith": ("iron", "forges gates"),
}
DAYS = ["today", "tomorrow", "on monday", "in spring", "before noon"]


def stories(n, seed=0):
    """A text of n sentences."""
    r = np.random.default_rng(seed)
    names = list(TRADES)
    out = []
    for _ in range(n):
        who = names[r.integers(len(names))]
        buys, does = TRADES[who]
        day = DAYS[r.integers(len(DAYS))]
        out.append([f"{day} the {who} buys {buys} and {does} .", f"the {who} buys {buys} {day} and {does} .", f"the old {who} buys {buys} and {does} {day} ."][r.integers(3)])
    return " ".join(out)


def makes_sense(sentence):
    """Does the person in this sentence buy and do what belongs to their trade?"""
    words = sentence.split()
    who = [w for w in words if w in TRADES]
    if len(who) != 1:
        return False
    buys, does = TRADES[who[0]]
    return f"buys {buys} " in sentence and does in sentence


TEXT = stories(1500, seed=1)
FRESH = stories(200, seed=2)
```

## File count.py
```python
import numpy as np


class Words:
    """A number for each word, and back again."""

    def __init__(self, text):
        self.names = []       # every different word of the text, sorted
        self.number = {}      # word -> its place in names

    def encode(self, text):
        """The text as an array of word numbers."""
        return np.array([], dtype=int)

    def decode(self, numbers):
        return ""


class Pairs:
    """Guesses the next word from the one before it, by counting."""

    def __init__(self, tokens, size, extra=0.1):
        """tokens is an array of word numbers below size."""
        self.chance = np.full((size, size), 1 / max(size, 1))   # chance[a, b]: how likely b is after a

    def loss(self, tokens):
        """The average surprise at each token, given the one before."""
        return 0.0
```

## Run demo.py
```python
import numpy as np
from count import Pairs, Words
from village import FRESH, TEXT

print(TEXT[:180], "...")
words = Words(TEXT)
print(len(words.names), "different words:", " ".join(words.names))

pairs = Pairs(words.encode(TEXT), len(words.names))
print("loss on fresh text:", round(pairs.loss(words.encode(FRESH)), 3))
print("loss of a blind guess:", round(np.log(max(1, len(words.names))), 3))

if words.names:
    after = pairs.chance[words.number["and"]]
    print("after 'and':", ", ".join(f"{words.names[i]} {after[i]:.0%}" for i in np.argsort(-after)[:6]))
```

## Solution count.py
```python
import numpy as np


class Words:
    """A number for each word, and back again."""

    def __init__(self, text):
        self.names = sorted(set(text.split()))
        self.number = {name: i for i, name in enumerate(self.names)}

    def encode(self, text):
        """The text as an array of word numbers."""
        return np.array([self.number[w] for w in text.split()], dtype=int)

    def decode(self, numbers):
        return " ".join(self.names[i] for i in numbers)


class Pairs:
    """Guesses the next word from the one before it, by counting."""

    def __init__(self, tokens, size, extra=0.1):
        """tokens is an array of word numbers below size."""
        counts = np.full((size, size), extra)
        np.add.at(counts, (tokens[:-1], tokens[1:]), 1)
        self.chance = counts / counts.sum(axis=1, keepdims=True)

    def loss(self, tokens):
        """The average surprise at each token, given the one before."""
        return float(-np.log(self.chance[tokens[:-1], tokens[1:]]).mean())
```

## Task numbers: Words as numbers
Write `Words`: a sorted list of all different words, a dictionary back, `encode` and `decode`. Words are separated by spaces, and the full stop is a word too.

### Check There and back
```python
import numpy as np
from count import Words
from village import TEXT
w = Words(TEXT)
assert w.names == sorted(set(TEXT.split())), "names should hold every different word once, sorted"
t = w.encode("the baker buys flour .")
assert isinstance(t, np.ndarray) and t.dtype.kind == "i" and len(t) == 5, "encode should return an array of whole numbers"
assert w.decode(t) == "the baker buys flour .", f"decode gave {w.decode(t)!r}"
```

### Hints
- `sorted(set(text.split()))`

## Task pairs: Count the pairs
Fill `chance` from the counts, with `extra` added to every pair. Each row must add up to 1. Then write `loss`.

### Check Chances
```python
import numpy as np
from count import Pairs
p = Pairs(np.array([0, 1, 0, 1, 0, 2]), 3, extra=0.5)
want = np.array([[0.5, 2.5, 1.5], [2.5, 0.5, 0.5], [0.5, 0.5, 0.5]])
want /= want.sum(1, keepdims=True)
assert np.allclose(p.chance, want), f"expected\n{want.round(3)}\nbut got\n{np.round(p.chance, 3)}"
```

### Check The loss on fresh text
```python
from count import Pairs, Words
from village import FRESH, TEXT
w = Words(TEXT)
loss = Pairs(w.encode(TEXT), len(w.names)).loss(w.encode(FRESH))
assert 1.03 < loss < 1.13, f"counting pairs should reach about 1.08 on the fresh text, not {loss:.3f}"
```

### Hints
- `np.add.at(counts, (a, b), 1)` counts correctly even when a pair comes up many times. `counts[a, b] += 1` counts it only once.
- The pairs are `tokens[:-1]` and `tokens[1:]`.

# batches: Learn Instead of Counting
Now the same guess, but learned. A table gives each word a list of numbers, its **embedding**. A second table turns those into a score for every possible next word. Start both at random, and improve them with gradients.

Why bother, if counting is exact? Because counting stops working when you look further back. There are 37 words, so 1,369 pairs, but 2.5 billion combinations of six words, and you would have to see each one. A learned table can share what it knows between them.

A batch is a set of windows cut from random places in the text. The answer to each word is the word after it, so the answers are the same window moved on by one.

## Given tensor.py
```python
"""A small autograd library: arrays that remember how they were made."""
import numpy as np


def fit(grad, shape):
    while grad.ndim > len(shape):
        grad = grad.sum(axis=0)
    for axis, size in enumerate(shape):
        if size == 1 and grad.shape[axis] != 1:
            grad = grad.sum(axis=axis, keepdims=True)
    return grad


class Tensor:
    def __init__(self, data, made_from=()):
        self.data = np.asarray(data, dtype=float)
        self.grad = None
        self.made_from = made_from
        self.pass_back = None

    @property
    def shape(self):
        return self.data.shape

    def _give(self, grad):
        grad = fit(grad, self.shape)
        self.grad = grad.copy() if self.grad is None else self.grad + grad

    def _op(self, data, others, back):
        out = Tensor(data, (self, *others))
        out.pass_back = lambda: back(out.grad)
        return out

    def __add__(self, other):
        other = other if isinstance(other, Tensor) else Tensor(other)
        return self._op(self.data + other.data, (other,), lambda g: (self._give(g), other._give(g)))

    def __mul__(self, other):
        other = other if isinstance(other, Tensor) else Tensor(other)
        return self._op(self.data * other.data, (other,), lambda g: (self._give(g * other.data), other._give(g * self.data)))

    def __matmul__(self, other):
        """The matrix product of the last two axes."""
        def back(g):
            self._give(g @ other.data.swapaxes(-1, -2))
            other._give(self.data.swapaxes(-1, -2) @ g)
        return self._op(self.data @ other.data, (other,), back)

    def swap(self):
        """Turn the last two axes round."""
        return self._op(self.data.swapaxes(-1, -2), (), lambda g: self._give(g.swapaxes(-1, -2)))

    def rows(self, numbers):
        """Pick rows by number. numbers may have any shape, such as (batch, length)."""
        def back(g):
            grad = np.zeros_like(self.data)
            np.add.at(grad, numbers, g)
            self._give(grad)
        return self._op(self.data[numbers], (), back)

    def relu(self):
        return self._op(np.maximum(0, self.data), (), lambda g: self._give(g * (self.data > 0)))

    def softmax(self):
        """Shares along the last axis."""
        e = np.exp(self.data - self.data.max(axis=-1, keepdims=True))
        p = e / e.sum(axis=-1, keepdims=True)
        return self._op(p, (), lambda g: self._give(p * (g - (g * p).sum(axis=-1, keepdims=True))))

    def even_out(self):
        """Give the last axis a mean of 0 and a spread of 1 (layer normalisation)."""
        mean = self.data.mean(axis=-1, keepdims=True)
        spread = np.sqrt(self.data.var(axis=-1, keepdims=True) + 1e-5)
        y = (self.data - mean) / spread
        def back(g):
            self._give((g - g.mean(axis=-1, keepdims=True) - y * (g * y).mean(axis=-1, keepdims=True)) / spread)
        return self._op(y, (), back)

    def surprise(self, answers):
        """The average cross-entropy of scores along the last axis against the numbers of the right answers."""
        s = self.data - self.data.max(axis=-1, keepdims=True)
        log_p = s - np.log(np.exp(s).sum(axis=-1, keepdims=True))
        picked = np.take_along_axis(log_p, answers[..., None], axis=-1)
        def back(g):
            blame = np.exp(log_p)
            np.put_along_axis(blame, answers[..., None], np.take_along_axis(blame, answers[..., None], axis=-1) - 1, axis=-1)
            self._give(g * blame / answers.size)
        return self._op(-picked.mean(), (), back)

    def backward(self):
        order, seen, stack = [], set(), [(self, False)]
        while stack:
            t, ready = stack.pop()
            if ready:
                order.append(t)
            elif id(t) not in seen:
                seen.add(id(t))
                stack.append((t, True))
                stack.extend((m, False) for m in t.made_from)
        for t in order:
            t.grad = None
        self.grad = np.ones_like(self.data)
        for t in reversed(order):
            if t.pass_back and t.grad is not None:
                t.pass_back()


class Adam:
    def __init__(self, weights, rate):
        self.weights, self.rate, self.steps = weights, rate, 0
        self.mean = [np.zeros(w.shape) for w in weights]
        self.square = [np.zeros(w.shape) for w in weights]

    def step(self):
        self.steps += 1
        for i, w in enumerate(self.weights):
            if w.grad is None:
                continue   # no blame reached it
            self.mean[i] = 0.9 * self.mean[i] + 0.1 * w.grad
            self.square[i] = 0.99 * self.square[i] + 0.01 * w.grad**2
            w.data -= self.rate * (self.mean[i] / (1 - 0.9**self.steps)) / (np.sqrt(self.square[i] / (1 - 0.99**self.steps)) + 1e-8)
```

## Carry village.py
## Carry count.py
## File learn.py
```python
import numpy as np
from tensor import Adam, Tensor


def batch(tokens, length, count, r):
    """count windows from random places. Returns the words (count, length) and the word after each."""
    return np.zeros((count, length), dtype=int), np.zeros((count, length), dtype=int)


class OneBack:
    """Scores the next word from the current one, with two learned tables."""

    def __init__(self, size, width=16, seed=0):
        r = np.random.default_rng(seed)
        self.table = Tensor(r.normal(scale=0.1, size=(size, width)))
        self.out = Tensor(r.normal(scale=0.1, size=(width, size)))

    def weights(self):
        return [self.table, self.out]

    def __call__(self, words):
        """Scores (count, length, size) for word numbers (count, length)."""
        return Tensor(np.zeros((*words.shape, self.out.shape[1])))


def train(model, tokens, steps, length=12, count=16, rate=0.02, seed=0):
    """Returns the loss at each step."""
    r = np.random.default_rng(seed)
    losses = []
    return losses


def loss_on(model, tokens, length=12):
    """The average surprise on a text, window by window."""
    n = (len(tokens) - 1) // length
    x = tokens[: n * length].reshape(n, length)
    y = tokens[1 : n * length + 1].reshape(n, length)
    return float(model(x).surprise(y).data)
```

## Run demo.py
```python
from count import Pairs, Words
from learn import OneBack, loss_on, train
from village import FRESH, TEXT

words = Words(TEXT)
tokens, fresh = words.encode(TEXT), words.encode(FRESH)
model = OneBack(len(words.names))
losses = train(model, tokens, steps=400)
for i in range(0, len(losses), 50):
    print(f"step {i:3}   loss {losses[i]:.3f}")
print("learned, on fresh text:", round(loss_on(model, fresh), 3))
print("counted, on fresh text:", round(Pairs(tokens, len(words.names)).loss(fresh), 3))
```

## Solution learn.py
```python
import numpy as np
from tensor import Adam, Tensor


def batch(tokens, length, count, r):
    """count windows from random places. Returns the words (count, length) and the word after each."""
    starts = r.integers(0, len(tokens) - length, size=count)
    places = starts[:, None] + np.arange(length)
    return tokens[places], tokens[places + 1]


class OneBack:
    """Scores the next word from the current one, with two learned tables."""

    def __init__(self, size, width=16, seed=0):
        r = np.random.default_rng(seed)
        self.table = Tensor(r.normal(scale=0.1, size=(size, width)))
        self.out = Tensor(r.normal(scale=0.1, size=(width, size)))

    def weights(self):
        return [self.table, self.out]

    def __call__(self, words):
        """Scores (count, length, size) for word numbers (count, length)."""
        return self.table.rows(words) @ self.out


def train(model, tokens, steps, length=12, count=16, rate=0.02, seed=0):
    """Returns the loss at each step."""
    r = np.random.default_rng(seed)
    losses = []
    adam = Adam(model.weights(), rate)
    for _ in range(steps):
        x, y = batch(tokens, length, count, r)
        loss = model(x).surprise(y)
        loss.backward()
        adam.step()
        losses.append(float(loss.data))
    return losses


def loss_on(model, tokens, length=12):
    """The average surprise on a text, window by window."""
    n = (len(tokens) - 1) // length
    x = tokens[: n * length].reshape(n, length)
    y = tokens[1 : n * length + 1].reshape(n, length)
    return float(model(x).surprise(y).data)
```

## Task windows: Cut windows
Write `batch(tokens, length, count, r)`. Pick `count` random starting places with `r.integers`, and return two arrays: the windows, and the same windows moved on by one word. Every place must have an answer, so mind the end of the text.

### Check Words and answers
```python
import numpy as np
from learn import batch
r = np.random.default_rng(0)
t = np.arange(50)
x, y = batch(t, 8, 5, r)
assert x.shape == (5, 8) and y.shape == (5, 8), f"the shapes are {x.shape} and {y.shape}"
assert (np.diff(x, axis=1) == 1).all(), "each window should be a run of neighbouring tokens"
assert (y == x + 1).all(), "each answer is the token after its word"
assert len({int(a) for a in x[:, 0]}) > 1, "the windows should start at different places"
```

### Check The very end of the text
```python
import numpy as np
from learn import batch
r = np.random.default_rng(1)
starts = set()
for _ in range(300):
    x, y = batch(np.arange(10), 8, 4, r)
    assert y.max() <= 9
    starts |= set(x[:, 0].tolist())
assert starts == {0, 1}, f"with 10 tokens and a length of 8, a window can start at 0 or 1, but yours start at {sorted(starts)}"
```

### Hints
- `starts[:, None] + np.arange(length)` gives all places at once.
- The last answer sits at `start + length`, so `start` must stay below `len(tokens) - length`.

## Task learned: Learn the table
Write `OneBack.__call__`: pick the rows of the words from `table`, and multiply by `out`. Then write `train`.

### Check The scores
```python
import numpy as np
from learn import OneBack
m = OneBack(7, width=4)
x = np.array([[1, 2, 3], [6, 6, 0]])
s = m(x)
assert s.shape == (2, 3, 7), f"expected (2, 3, 7), got {s.shape}"
assert np.allclose(s.data[1, 0], m.table.data[6] @ m.out.data)
```

### Check It gets as good as counting
```python
from count import Pairs, Words
from learn import OneBack, loss_on, train
from village import FRESH, TEXT
w = Words(TEXT)
t, f = w.encode(TEXT), w.encode(FRESH)
m = OneBack(len(w.names))
losses = train(m, t, steps=400)
assert len(losses) == 400
counted, learned = Pairs(t, len(w.names)).loss(f), loss_on(m, f)
assert learned < counted + 0.06, f"counting reaches {counted:.3f}, and the learned table {learned:.3f}. It should come within 0.06"
```

### Hints
- `self.table.rows(words)` has the shape (count, length, width). `@` works on the last two axes.
- Each step: a batch, the scores, `.surprise(y)`, `.backward()`, `adam.step()`.

# look-back: Look Back
Now let each word look at the ones before it. This is one **head** of attention.

From each word's numbers $x$, three tables make a query, a key and a value. The scores are the dot products of queries with keys, divided by the root of their length. **Hide the future** by adding a huge negative number wherever a word would see a later one. A softmax turns scores into shares, and the shares mix the values.

$$\text{softmax}\!\left(\frac{(xQ)(xK)^\top}{\sqrt{d}} + \text{mask}\right)(xV)$$

There is one more thing. The scores do not depend on the order of the words, so add a second learned table, with one row for each **place**.

## Carry tensor.py
## Carry village.py
## Carry count.py
## Carry learn.py
## File attention.py
```python
import numpy as np
from tensor import Tensor


def hide_future(length):
    """A (length, length) array: 0 where a word may look, -1e9 where it may not."""
    return np.zeros((length, length))


class Head:
    """One head of attention over words of the given width."""

    def __init__(self, width, r):
        self.q = Tensor(r.normal(size=(width, width)) / np.sqrt(width))
        self.k = Tensor(r.normal(size=(width, width)) / np.sqrt(width))
        self.v = Tensor(r.normal(size=(width, width)) / np.sqrt(width))
        self.shares = None   # kept from the last call, for looking at

    def weights(self):
        return [self.q, self.k, self.v]

    def __call__(self, x):
        """x is (count, length, width), and so is the result."""
        return x
```

## Run demo.py
```python
import numpy as np
from attention import Head, hide_future
from tensor import Tensor

print(hide_future(4))
r = np.random.default_rng(0)
head = Head(8, r)
x = Tensor(r.normal(size=(1, 5, 8)))
print("out:", head(x).shape)
if head.shares is not None:
    print("who looks at whom, before any training:")
    print(np.round(head.shares[0], 2))
```

## Solution attention.py
```python
import numpy as np
from tensor import Tensor


def hide_future(length):
    """A (length, length) array: 0 where a word may look, -1e9 where it may not."""
    return np.triu(np.full((length, length), -1e9), k=1)


class Head:
    """One head of attention over words of the given width."""

    def __init__(self, width, r):
        self.q = Tensor(r.normal(size=(width, width)) / np.sqrt(width))
        self.k = Tensor(r.normal(size=(width, width)) / np.sqrt(width))
        self.v = Tensor(r.normal(size=(width, width)) / np.sqrt(width))
        self.shares = None   # kept from the last call, for looking at

    def weights(self):
        return [self.q, self.k, self.v]

    def __call__(self, x):
        """x is (count, length, width), and so is the result."""
        length, width = x.shape[-2:]
        scores = (x @ self.q) @ (x @ self.k).swap() * (1 / np.sqrt(width))
        shares = (scores + hide_future(length)).softmax()
        self.shares = shares.data
        return shares @ (x @ self.v)
```

## Task mask: Hide the future
Write `hide_future(length)`. Row $i$ is the word that looks, and column $j$ the word it looks at. It may see itself and everything before it.

### Check The corner
```python
import numpy as np
from attention import hide_future
m = np.asarray(hide_future(4))
assert m.shape == (4, 4)
for i in range(4):
    for j in range(4):
        if j <= i:
            assert m[i, j] == 0, f"word {i} may look at word {j}"
        else:
            assert m[i, j] <= -1e8, f"word {i} must not see word {j}"
```

### Hints
- `np.triu(a, k=1)` keeps what is above the diagonal and sets the rest to 0.

## Task head: One head
Write `Head.__call__`. Keep the shares in `self.shares` as a plain array, so that you can look at them later.

### Check The right mix
```python
import numpy as np
from attention import Head
from tensor import Tensor
r = np.random.default_rng(4)
h = Head(6, r)
x = r.normal(size=(2, 5, 6))
q, k, v = x @ h.q.data, x @ h.k.data, x @ h.v.data
s = q @ k.swapaxes(1, 2) / np.sqrt(6)
s[:, np.triu_indices(5, 1)[0], np.triu_indices(5, 1)[1]] = -np.inf
p = np.exp(s - s.max(-1, keepdims=True))
p /= p.sum(-1, keepdims=True)
out = h(Tensor(x))
assert out.shape == (2, 5, 6), f"the result should have the shape of x, not {out.shape}"
assert np.allclose(out.data, p @ v), "the mix is not right. Did you divide by the square root of the width?"
assert h.shares is not None and np.allclose(h.shares, p), "self.shares should hold the shares"
```

### Check No peeking
```python
import numpy as np
from attention import Head
from tensor import Tensor
r = np.random.default_rng(5)
h = Head(6, r)
x = r.normal(size=(1, 6, 6))
a = h(Tensor(x)).data.copy()
x[0, 4:] += 10
b = h(Tensor(x)).data
assert np.allclose(a[0, :4], b[0, :4]), "changing later words changed the result for earlier ones"
assert not np.allclose(a[0, 4:], b[0, 4:]), "the later words themselves should change"
```

### Check Blame reaches all three tables
```python
import numpy as np
from attention import Head
from tensor import Tensor
r = np.random.default_rng(6)
h = Head(4, r)
x = Tensor(r.normal(size=(1, 3, 4)))
h(x).surprise(np.array([[0, 1, 2]])).backward()
for name in "qkv":
    g = getattr(h, name).grad
    assert g is not None and np.abs(g).max() > 0, f"no blame reached {name}. Stay with Tensor operations all the way"
```

### Hints
- `(x @ self.k).swap()` turns the last two axes round, so that the product has the shape (count, length, length).
- A `Tensor` can be multiplied by a number and added to an array.

# tell: Tell Stories
A **block** is attention followed by a small network, each added to what was there before, so that nothing gets lost on the way. Evening out the numbers before each part keeps training calm.

One block is enough for this village. Put the parts together:

1. Words and places: `table.rows(words) + place.rows([0, 1, 2, …])`.
2. `x = x + head(even out x)`.
3. `x = x + (even out x) @ a, then ReLU, then @ b`.
4. Scores: `(even out x) @ out`.

Then let it write. Give it the words so far, look at the scores after the last one, turn them into chances, draw one, add it, and go again. The model has only `length` places, so show it the last `length` words at most.

## Carry tensor.py
## Carry village.py
## Carry count.py
## Carry learn.py
## Carry attention.py
## File storyteller.py
```python
import numpy as np
from attention import Head
from tensor import Tensor


class Storyteller:
    """A transformer with a single block."""

    def __init__(self, size, length=12, width=24, seed=0):
        r = np.random.default_rng(seed)
        self.length = length
        self.table = Tensor(r.normal(scale=0.1, size=(size, width)))
        self.place = Tensor(r.normal(scale=0.1, size=(length, width)))
        self.head = Head(width, r)
        self.a = Tensor(r.normal(size=(width, 2 * width)) / np.sqrt(width))
        self.b = Tensor(np.zeros((2 * width, width)))
        self.out = Tensor(r.normal(scale=0.1, size=(width, size)))

    def weights(self):
        return [self.table, self.place, *self.head.weights(), self.a, self.b, self.out]

    def __call__(self, words):
        """Scores (count, length, size) for word numbers (count, length)."""
        return self.table.rows(words) @ self.out


def write(model, start, count, heat=1.0, seed=0):
    """Go on from the word numbers in start, by count more. Returns the whole list."""
    r = np.random.default_rng(seed)
    tokens = [int(t) for t in start]
    return tokens
```

## Run demo.py
```python
import time
from count import Pairs, Words
from learn import loss_on, train
from storyteller import Storyteller, write
from village import FRESH, TEXT, makes_sense

words = Words(TEXT)
tokens, fresh = words.encode(TEXT), words.encode(FRESH)
model = Storyteller(len(words.names))
t = time.time()
losses = train(model, tokens, steps=500, rate=0.01)
print(f"trained in {time.time() - t:.1f} s")
for i in range(0, len(losses), 100):
    print(f"step {i:3}   loss {losses[i]:.3f}")
print("counting pairs, on fresh text: ", round(Pairs(tokens, len(words.names)).loss(fresh), 3))
print("the storyteller, on fresh text:", round(loss_on(model, fresh), 3))

text = words.decode(write(model, words.encode("the"), 80, heat=0.8))
print()
for s in text.split(" . "):
    print("   " if makes_sense(s + " .") else " ? ", s)
```

## Solution storyteller.py
```python
import numpy as np
from attention import Head
from tensor import Tensor


class Storyteller:
    """A transformer with a single block."""

    def __init__(self, size, length=12, width=24, seed=0):
        r = np.random.default_rng(seed)
        self.length = length
        self.table = Tensor(r.normal(scale=0.1, size=(size, width)))
        self.place = Tensor(r.normal(scale=0.1, size=(length, width)))
        self.head = Head(width, r)
        self.a = Tensor(r.normal(size=(width, 2 * width)) / np.sqrt(width))
        self.b = Tensor(np.zeros((2 * width, width)))
        self.out = Tensor(r.normal(scale=0.1, size=(width, size)))

    def weights(self):
        return [self.table, self.place, *self.head.weights(), self.a, self.b, self.out]

    def __call__(self, words):
        """Scores (count, length, size) for word numbers (count, length)."""
        x = self.table.rows(words) + self.place.rows(np.arange(words.shape[1]))
        x = x + self.head(x.even_out())
        x = x + (x.even_out() @ self.a).relu() @ self.b
        return x.even_out() @ self.out


def write(model, start, count, heat=1.0, seed=0):
    """Go on from the word numbers in start, by count more. Returns the whole list."""
    r = np.random.default_rng(seed)
    tokens = [int(t) for t in start]
    for _ in range(count):
        seen = np.array([tokens[-model.length :]])
        scores = model(seen).data[0, -1]
        if heat == 0:
            tokens.append(int(scores.argmax()))
            continue
        p = np.exp((scores - scores.max()) / heat)
        tokens.append(int(r.choice(len(p), p=p / p.sum())))
    return tokens
```

## Task block: Build the block
Write `Storyteller.__call__` from the four parts above, and train it. It should leave the pair counter far behind.

### Check Order matters, and the future stays hidden
```python
import numpy as np
from storyteller import Storyteller
m = Storyteller(9, length=6)
a = m(np.array([[1, 2, 3, 4]])).data
assert a.shape == (1, 4, 9), f"expected (1, 4, 9), got {a.shape}"
b = m(np.array([[2, 1, 3, 4]])).data
assert not np.allclose(a[0, 3], b[0, 3]), "the scores after 1 2 3 4 and 2 1 3 4 are the same, so the places are not used"
c = m(np.array([[1, 2, 8, 8]])).data
assert np.allclose(a[0, :2], c[0, :2]), "later words changed earlier scores"
```

### Check Each part is added
```python
import numpy as np
from storyteller import Storyteller
m = Storyteller(9, length=6)
m.head.v.data[:] = 0
m.b.data[:] = 0
x = m.table.data[[1, 2, 3]] + m.place.data[:3]
x = (x - x.mean(-1, keepdims=True)) / np.sqrt(x.var(-1, keepdims=True) + 1e-5)
assert np.allclose(m(np.array([[1, 2, 3]])).data[0], x @ m.out.data), "with the head and the network silenced, the words and places should come through unchanged. Are both parts added to x?"
```

### Check It remembers who the sentence is about
```python
from count import Words
from learn import loss_on, train
from storyteller import Storyteller
from village import FRESH, TEXT
w = Words(TEXT)
m = Storyteller(len(w.names))
train(m, w.encode(TEXT), steps=500, rate=0.01)
loss = loss_on(m, w.encode(FRESH))
assert loss < 0.75, f"counting pairs reaches about 1.08. Yours reached {loss:.3f}, and should get below 0.75"
```

### Hints
- `np.arange(words.shape[1])` gives the places.
- Every part is *added* to `x`. Write `x = x + …` each time.
- If the loss stays near 1.1, the words cannot see each other. Check that the head is used.

## Task write: Let it write
Write `write(model, start, count, heat, seed)`. Divide the scores by `heat` before you turn them into chances. With `heat=0`, always take the best word.

### Check The same seed, the same story
```python
import numpy as np
from storyteller import Storyteller, write
m = Storyteller(9, length=5)
a = write(m, [1, 2], 20, heat=1.0, seed=3)
assert len(a) == 22 and a[:2] == [1, 2], "the result is the start and count more words"
assert all(isinstance(t, int) and 0 <= t < 9 for t in a)
assert a == write(m, [1, 2], 20, heat=1.0, seed=3), "the same seed should give the same words"
assert a != write(m, [1, 2], 20, heat=1.0, seed=4), "another seed should give other words"
```

### Check Little heat, few surprises
```python
from storyteller import Storyteller, write
m = Storyteller(9, length=5, seed=2)
cold, best = write(m, [1, 2], 20, heat=0.0001), write(m, [1, 2], 20, heat=0)
assert cold == best, "close to no heat, the best word should win every time"
hot = {tuple(write(m, [1, 2], 20, heat=5.0, seed=s)) for s in range(5)}
assert len(hot) == 5, "with a lot of heat, every seed should tell another story"
```

### Check Without heat, always the best word
```python
import numpy as np
from storyteller import Storyteller, write
m = Storyteller(9, length=5, seed=2)
t = write(m, [3], 12, heat=0)
for i in range(1, 13):
    seen = np.array([t[max(0, i - 5):i]])
    assert t[i] == int(m(seen).data[0, -1].argmax()), f"word {i} is not the one with the highest score"
```

### Check The village makes sense
```python
from count import Words
from learn import train
from storyteller import Storyteller, write
from village import TEXT, makes_sense
w = Words(TEXT)
m = Storyteller(len(w.names))
train(m, w.encode(TEXT), steps=500, rate=0.01)
text = w.decode(write(m, w.encode("."), 300, heat=0.7, seed=1))
s = [x.strip() + " ." for x in text.split(".")[1:-1]]
good = sum(map(makes_sense, s))
assert len(s) >= 20, "the story should have at least 20 sentences"
assert good >= 0.8 * len(s), f"only {good} of {len(s)} sentences make sense"
```

### Hints
- `tokens[-model.length:]` are the words it can see, and `[0, -1]` picks the scores after the last of them.
- `r.choice(len(p), p=p / p.sum())` draws a number with the given chances.
