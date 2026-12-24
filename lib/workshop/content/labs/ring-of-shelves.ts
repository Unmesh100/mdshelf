import type { Lab } from "../../types";

/* ------------------------------------------------------------ step 1: one point each */

const ring1Starter = `import hashlib
from bisect import bisect_left, insort


def position(text):
    """Where text sits on the ring: a whole number from 0 to 2**32 - 1 that never changes."""
    return 0


class Ring:
    """Consistent hashing with one point per shelf."""

    def __init__(self, shelves=()):
        self._points = []    # the shelves' positions, kept sorted
        self._shelf_at = {}  # position -> shelf
        for shelf in shelves:
            self.add(shelf)

    def add(self, shelf):
        pass

    def remove(self, shelf):
        pass

    def owner(self, key):
        """The shelf whose point is the first at or after the key's position, going round."""
        return None
`;

const ring1Solution = `import hashlib
from bisect import bisect_left, insort


def position(text):
    """Where text sits on the ring: a whole number from 0 to 2**32 - 1 that never changes."""
    digest = hashlib.sha256(text.encode("utf-8")).digest()
    return int.from_bytes(digest[:4], "big")


class Ring:
    """Consistent hashing with one point per shelf."""

    def __init__(self, shelves=()):
        self._points = []    # the shelves' positions, kept sorted
        self._shelf_at = {}  # position -> shelf
        for shelf in shelves:
            self.add(shelf)

    def add(self, shelf):
        point = position(shelf)
        if point in self._shelf_at:
            raise ValueError(f"{shelf!r} is already on the ring")
        self._shelf_at[point] = shelf
        insort(self._points, point)

    def remove(self, shelf):
        point = position(shelf)
        if self._shelf_at.get(point) != shelf:
            raise KeyError(shelf)
        del self._shelf_at[point]
        self._points.remove(point)

    def owner(self, key):
        """The shelf whose point is the first at or after the key's position, going round."""
        if not self._points:
            raise LookupError("the ring has no shelves")
        i = bisect_left(self._points, position(key))
        if i == len(self._points):
            i = 0  # past the last point: go round to the first
        return self._shelf_at[self._points[i]]
`;

const demo1 = `from ring import Ring, position

ring = Ring(["attic", "basement", "east-wing", "west-wing", "map-room"])
documents = ["deed-1834-017", "deed-1856-033", "map-1902-003", "census-1881-212", "minutes-1983-045", "photo-1950-048"]

for doc in documents:
    print(f"{doc:18} at {position(doc):>10}  ->  {ring.owner(doc)}")

print()
print("the attic's server is retired:")
ring.remove("attic")
for doc in documents:
    print(f"{doc:18} ->  {ring.owner(doc)}")
`;

/* ------------------------------------------------------------ step 2: many points each */

const ring2Starter = `import hashlib
from bisect import bisect_left, insort


def position(text):
    """Where text sits on the ring: the first four bytes of its SHA-256 digest, as a number."""
    return int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest()[:4], "big")


class Ring:
    """Consistent hashing in which every shelf has \`points\` points on the ring."""

    def __init__(self, shelves=(), points=100):
        self.points = points
        self._points = []    # every point on the ring, kept sorted
        self._shelf_at = {}  # point -> shelf
        for shelf in shelves:
            self.add(shelf)

    def shelves(self):
        """The shelves on the ring, sorted by name."""
        return sorted(set(self._shelf_at.values()))

    def add(self, shelf):
        # This still places one point, as in step 1. Place self.points points instead,
        # at position(f"{shelf}#{i}") for i = 0, 1, ..., self.points - 1.
        if shelf in self.shelves():
            raise ValueError(f"{shelf!r} is already on the ring")
        point = position(shelf)
        self._shelf_at[point] = shelf
        insort(self._points, point)

    def remove(self, shelf):
        # This still removes one point. Remove every point that belongs to the shelf.
        point = position(shelf)
        if self._shelf_at.get(point) != shelf:
            raise KeyError(shelf)
        del self._shelf_at[point]
        self._points.remove(point)

    def owner(self, key):
        """The shelf whose point is the first at or after the key's position, going round."""
        if not self._points:
            raise LookupError("the ring has no shelves")
        i = bisect_left(self._points, position(key))
        return self._shelf_at[self._points[i % len(self._points)]]


def spread(ring, keys):
    """How many of the keys each shelf owns: {shelf: count}, with every shelf included."""
    return {}
`;

const ring2Solution = `import hashlib
from bisect import bisect_left, insort


def position(text):
    """Where text sits on the ring: the first four bytes of its SHA-256 digest, as a number."""
    return int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest()[:4], "big")


class Ring:
    """Consistent hashing in which every shelf has \`points\` points on the ring."""

    def __init__(self, shelves=(), points=100):
        self.points = points
        self._points = []    # every point on the ring, kept sorted
        self._shelf_at = {}  # point -> shelf
        for shelf in shelves:
            self.add(shelf)

    def shelves(self):
        """The shelves on the ring, sorted by name."""
        return sorted(set(self._shelf_at.values()))

    def add(self, shelf):
        if shelf in self.shelves():
            raise ValueError(f"{shelf!r} is already on the ring")
        for i in range(self.points):
            point = position(f"{shelf}#{i}")
            if point in self._shelf_at:
                continue  # another shelf got there first; with 2**32 places this is very rare
            self._shelf_at[point] = shelf
            insort(self._points, point)

    def remove(self, shelf):
        if shelf not in self.shelves():
            raise KeyError(shelf)
        self._points = [p for p in self._points if self._shelf_at[p] != shelf]
        self._shelf_at = {p: s for p, s in self._shelf_at.items() if s != shelf}

    def owner(self, key):
        """The shelf whose point is the first at or after the key's position, going round."""
        if not self._points:
            raise LookupError("the ring has no shelves")
        i = bisect_left(self._points, position(key))
        return self._shelf_at[self._points[i % len(self._points)]]


def spread(ring, keys):
    """How many of the keys each shelf owns: {shelf: count}, with every shelf included."""
    counts = {shelf: 0 for shelf in ring.shelves()}
    for key in keys:
        counts[ring.owner(key)] += 1
    return counts
`;

const demo2 = `from ring import Ring, spread

shelves = ["attic", "basement", "east-wing", "west-wing", "map-room"]
keys = [f"doc-{i:05d}" for i in range(20000)]
fair = len(keys) / len(shelves)

for points in (1, 10, 100):
    counts = spread(Ring(shelves, points=points), keys)
    print(f"{points:>3} points each:", ", ".join(f"{s} {n}" for s, n in counts.items()))
    if counts:
        print(f"    busiest {max(counts.values()) / fair:.2f} x fair, quietest {min(counts.values()) / fair:.2f} x fair")
`;

/* ------------------------------------------------------------ step 3: measure the moves */

const measureStarter = `from ring import Ring, position


def moved(keys, before, after):
    """The keys whose shelf differs between before and after, in the order given.
    before and after are functions from a key to its shelf, such as ring.owner."""
    return []


def flows(keys, before, after):
    """For the keys that moved, how many went from each old shelf to each new one:
    {(old, new): count}."""
    return {}


def modulo_owner(shelves):
    """The simple rule, as a function: a key goes to shelves[position(key) % len(shelves)]."""
    return lambda key: None


def share_moved(keys, shelves, new_shelf, points=100):
    """Add new_shelf after the others, and return the share of keys that change shelf
    under each rule: {"ring": ..., "modulo": ...}, each from 0 to 1."""
    return {"ring": 0.0, "modulo": 0.0}
`;

const measureSolution = `from collections import Counter

from ring import Ring, position


def moved(keys, before, after):
    """The keys whose shelf differs between before and after, in the order given.
    before and after are functions from a key to its shelf, such as ring.owner."""
    return [key for key in keys if before(key) != after(key)]


def flows(keys, before, after):
    """For the keys that moved, how many went from each old shelf to each new one:
    {(old, new): count}."""
    counts = Counter()
    for key in keys:
        old, new = before(key), after(key)
        if old != new:
            counts[(old, new)] += 1
    return dict(counts)


def modulo_owner(shelves):
    """The simple rule, as a function: a key goes to shelves[position(key) % len(shelves)]."""
    shelves = list(shelves)
    return lambda key: shelves[position(key) % len(shelves)]


def share_moved(keys, shelves, new_shelf, points=100):
    """Add new_shelf after the others, and return the share of keys that change shelf
    under each rule: {"ring": ..., "modulo": ...}, each from 0 to 1."""
    grown = list(shelves) + [new_shelf]
    by_ring = moved(keys, Ring(shelves, points).owner, Ring(grown, points).owner)
    by_modulo = moved(keys, modulo_owner(shelves), modulo_owner(grown))
    return {"ring": len(by_ring) / len(keys), "modulo": len(by_modulo) / len(keys)}
`;

const demo3 = `from ring import Ring
from measure import flows, share_moved

keys = [f"doc-{i:05d}" for i in range(20000)]
boxes = [f"box-{i:02d}" for i in range(1, 11)]

shares = share_moved(keys, boxes, "box-11")
print(f"adding an eleventh shelf to ten moves {shares['ring']:.1%} of keys on the ring")
print(f"and {shares['modulo']:.1%} with the remainder rule; the ideal is {1 / 11:.1%}")
print()

before = Ring(boxes)
after = Ring(boxes + ["box-11"])
print("where the moved keys came from:")
for (old, new), n in sorted(flows(keys, before.owner, after.owner).items()):
    print(f"  {old} -> {new}: {n}")
`;

/* ------------------------------------------------------------ tests */

const five = `SHELVES = ["attic", "basement", "east-wing", "west-wing", "map-room"]
KEYS = [f"doc-{i:05d}" for i in range(1000)]`;

const model1 = `import hashlib
def pos(text):
    return int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest()[:4], "big")
def model_owner(shelves, key):
    points = sorted((pos(s), s) for s in shelves)
    p = pos(key)
    for point, shelf in points:
        if point >= p:
            return shelf
    return points[0][1]`;

const model2 = `import hashlib
def pos(text):
    return int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest()[:4], "big")
def model_owner(shelves, points, key):
    ring = sorted((pos(f"{s}#{i}"), s) for s in shelves for i in range(points))
    p = pos(key)
    for point, shelf in ring:
        if point >= p:
            return shelf
    return ring[0][1]`;

export const lab: Lab = {
  id: "ring-of-shelves",
  title: "A ring of shelves",
  kind: "lab",
  lang: "python",
  level: "Intermediate",
  summary: "Spread a town archive's documents over several servers with consistent hashing, then measure how few documents move when a server joins.",
  about: `A town archive has scanned a century of deeds, maps and letters, far too much for one server. The files are spread over several servers, which the staff call shelves: the attic, the basement, the east and west wings, the map room. Every time someone asks for a document, the archive must know at once which shelf holds it, and when a new shelf arrives, as few documents as possible should have to move.

In three steps you build the rule that decides, in Python:

1. **One point each.** Hash every shelf and every document to a point on a ring of numbers; a document belongs to the next shelf round the ring.
2. **Many points each.** One point per shelf leaves the shares very uneven. Give each shelf a hundred points and measure the difference.
3. **Measure the moves.** Add a shelf and count which documents move, and where from, against the simple remainder rule.

This is the ring from *Systems at Scale*, chapter 6, Splitting and Copying.`,
  chapters: ["systems-at-scale/06-splitting-and-copying"],
  steps: [
    {
      id: "one-point-each",
      title: "One point each",
      body: `The obvious rule, \`hash(key) % number_of_shelves\`, has a nasty property: change the number of shelves and almost every document gets a new home. The ring avoids that. Think of the numbers from 0 to $2^{32} - 1$ bent round into a circle. Every shelf gets a point on it, and so does every document. A document belongs to the **first shelf point at or after its own position**, going round; past the last point, you go round to the first. A new shelf takes only the documents between its point and the point before it.

The position must never change: not between runs, not between servers. Python's built-in \`hash()\` of a string is salted differently in every process, so two servers would disagree about where a document lives. Use \`hashlib\` instead, which gives the same digest everywhere: here, the first four bytes of the SHA-256 digest of the text's UTF-8 bytes, read as a big-endian number.

Keep the points in a sorted list. Then \`bisect_left\` finds the first point at or after a position in $O(\\log n)$ steps, and \`insort\` adds a point in order. Write \`position\` and \`Ring\` in \`ring.py\`.`,
      files: { "ring.py": ring1Starter, "demo.py": demo1 },
      main: "demo.py",
      tasks: [
        {
          id: "position",
          title: "A position that never changes",
          body: "`position(text)` returns the first four bytes of `hashlib.sha256(text.encode(\"utf-8\")).digest()`, read as a big-endian unsigned number, so a whole number from 0 to 2**32 − 1.",
          hints: [
            "`hashlib.sha256(b).digest()` gives 32 bytes; slice the first four with `[:4]`.",
            "`int.from_bytes(four_bytes, \"big\")` reads them as one number, most significant byte first.",
          ],
          tests: [
            {
              id: "sha",
              name: "matches the first four bytes of SHA-256",
              code: `import hashlib
from ring import position
assert position("attic") == 2277185281, f"position('attic') should be 2277185281, got {position('attic')!r}"
for text in ["basement", "doc-00001", "", "café-ledger"]:
    want = int.from_bytes(hashlib.sha256(text.encode("utf-8")).digest()[:4], "big")
    got = position(text)
    assert got == want, f"position({text!r}) gave {got!r}, expected {want}"`,
            },
            {
              id: "range",
              name: "always a whole number on the ring",
              code: `from ring import position
for i in range(2000):
    p = position(f"doc-{i}")
    assert isinstance(p, int) and 0 <= p < 2 ** 32, f"position('doc-{i}') gave {p!r}, which is not a whole number from 0 to 2**32 - 1"`,
            },
          ],
        },
        {
          id: "owner",
          title: "The next point round",
          body: "`Ring(shelves)` places one point per shelf, at `position(shelf)`. `owner(key)` returns the shelf whose point is the first **at or after** `position(key)`, going round to the lowest point if there is none. A ring with no shelves raises `LookupError`.",
          hints: [
            "In `add`, store `self._shelf_at[point] = shelf` and `insort(self._points, point)`.",
            "`i = bisect_left(self._points, position(key))` is the index of the first point at or after the key. If `i == len(self._points)`, go round to 0.",
          ],
          tests: [
            {
              id: "model",
              name: "matches a search of every point, for 1,000 keys",
              code: `from ring import Ring
${model1}
${five}
ring = Ring(SHELVES)
for key in KEYS:
    got, want = ring.owner(key), model_owner(SHELVES, key)
    assert got == want, f"owner({key!r}) gave {got!r}, expected {want!r}"`,
            },
            {
              id: "edges",
              name: "goes round past the top, and a key on a point belongs to it",
              code: `from ring import Ring
${five}
ring = Ring(SHELVES)
# doc-00017 sits above every shelf's point, so it goes round to the lowest point, the west wing's.
assert ring.owner("doc-00017") == "west-wing", f"doc-00017 is past the last point and should go round to 'west-wing', got {ring.owner('doc-00017')!r}"
# A key named like a shelf sits exactly on that shelf's point.
assert ring.owner("attic") == "attic", f"the key 'attic' sits exactly on the attic's point, so 'at or after' gives 'attic', got {ring.owner('attic')!r}"`,
            },
            {
              id: "empty",
              name: "an empty ring raises LookupError",
              code: `from ring import Ring
try:
    Ring().owner("doc-1")
except LookupError:
    pass
else:
    raise AssertionError("owner() on a ring with no shelves should raise LookupError")`,
            },
          ],
        },
        {
          id: "add-remove",
          title: "Shelves come and go",
          body: "`add(shelf)` puts a new shelf on the ring and raises `ValueError` if it is already there. `remove(shelf)` takes it off and raises `KeyError` if it is not there. The point of the ring: removing a shelf moves **only its own** keys, each to the next shelf round.",
          hints: [
            "In `remove`, check `self._shelf_at.get(point) != shelf` before deleting anything.",
            "Remove the point from both `self._shelf_at` and `self._points`.",
          ],
          tests: [
            {
              id: "errors",
              name: "adding twice or removing a stranger is an error",
              code: `from ring import Ring
ring = Ring(["attic", "basement"])
try:
    ring.add("attic")
except ValueError:
    pass
else:
    raise AssertionError("adding 'attic' a second time should raise ValueError")
try:
    ring.remove("boathouse")
except KeyError:
    pass
else:
    raise AssertionError("removing 'boathouse', which was never added, should raise KeyError")`,
            },
            {
              id: "remove",
              name: "removing a shelf moves only its keys",
              code: `from ring import Ring
${model1}
${five}
ring = Ring(SHELVES)
before = {k: ring.owner(k) for k in KEYS}
ring.remove("attic")
rest = [s for s in SHELVES if s != "attic"]
for k in KEYS:
    got = ring.owner(k)
    if before[k] != "attic":
        assert got == before[k], f"{k} was on {before[k]!r} and should stay there when the attic goes, but owner gave {got!r}"
    else:
        want = model_owner(rest, k)
        assert got == want, f"{k} was in the attic and should move to the next shelf round, {want!r}, but owner gave {got!r}"`,
            },
            {
              id: "add",
              name: "a new shelf takes keys only for itself",
              code: `from ring import Ring
${five}
ring = Ring(SHELVES)
before = {k: ring.owner(k) for k in KEYS}
ring.add("annexe")
changed = [k for k in KEYS if ring.owner(k) != before[k]]
assert changed, "adding 'annexe' should take at least some keys"
for k in changed:
    assert ring.owner(k) == "annexe", f"{k} moved from {before[k]!r} to {ring.owner(k)!r}; a new shelf should only take keys for itself"`,
            },
          ],
        },
      ],
      solution: { "ring.py": ring1Solution },
    },
    {
      id: "many-points-each",
      title: "Many points each",
      body: `Run the step 1 demo with a few thousand documents and the shares are very uneven: one shelf's point happens to sit after a long empty arc and it gets a quarter of everything, while another gets almost nothing. Five random points cannot divide a circle fairly.

The fix is to give every shelf many points, called **virtual nodes**: the attic sits at \`position("attic#0")\`, \`position("attic#1")\` and so on, scattered all round the ring. Each shelf's share is then the sum of many small arcs, and sums of many random pieces come out close to their average. Removing a shelf now hands its keys to *many* different neighbours instead of dumping all of them on one.

\`ring.py\` already has a working \`owner\`; it does not care how many points each shelf has. Change \`add\` and \`remove\` so each shelf has \`self.points\` points, then write \`spread\` to see the effect.`,
      files: { "ring.py": ring2Starter, "demo.py": demo2 },
      main: "demo.py",
      tasks: [
        {
          id: "virtual",
          title: "Many points per shelf",
          body: "`Ring(shelves, points=100)` gives each shelf `points` points, at `position(f\"{shelf}#{i}\")` for `i` from 0 to `points − 1`. `remove(shelf)` takes away **all** of that shelf's points. Adding a shelf twice still raises `ValueError`, and removing a stranger `KeyError`.",
          hints: [
            "In `add`, loop `for i in range(self.points)` and add each point as before.",
            "In `remove`, rebuild both structures without the shelf: `[p for p in self._points if self._shelf_at[p] != shelf]` and a dict comprehension for `self._shelf_at`.",
          ],
          tests: [
            {
              id: "model",
              name: "owners match a search of every virtual point",
              code: `from ring import Ring
${model2}
${five}
for points in (1, 7, 100):
    ring = Ring(SHELVES, points=points)
    for key in KEYS[:400]:
        got, want = ring.owner(key), model_owner(SHELVES, points, key)
        assert got == want, f"with {points} points each, owner({key!r}) gave {got!r}, expected {want!r}"`,
            },
            {
              id: "remove",
              name: "removing a shelf removes all its points, and only its keys move",
              code: `from ring import Ring
${model2}
${five}
ring = Ring(SHELVES, points=50)
before = {k: ring.owner(k) for k in KEYS}
ring.remove("attic")
assert ring.shelves() == sorted(s for s in SHELVES if s != "attic"), f"after removing the attic, shelves() gave {ring.shelves()}"
rest = [s for s in SHELVES if s != "attic"]
for k in KEYS:
    got = ring.owner(k)
    assert got != "attic", f"{k} still went to the attic after it was removed: some of its points are left"
    if before[k] != "attic":
        assert got == before[k], f"{k} was on {before[k]!r} and should not move when the attic goes, but went to {got!r}"
    else:
        assert got == model_owner(rest, 50, k), f"{k} left the attic for {got!r}, expected {model_owner(rest, 50, k)!r}"`,
            },
            {
              id: "errors",
              name: "adding twice or removing a stranger is still an error",
              code: `from ring import Ring
ring = Ring(["attic"], points=10)
for bad, call, err in [("add attic again", lambda: ring.add("attic"), ValueError), ("remove boathouse", lambda: ring.remove("boathouse"), KeyError)]:
    try:
        call()
    except err:
        pass
    else:
        raise AssertionError(f"{bad} should raise {err.__name__}")`,
            },
          ],
        },
        {
          id: "spread",
          title: "How even is it?",
          body: "`spread(ring, keys)` returns `{shelf: count}`: how many of the keys each shelf owns. Every shelf on the ring appears, even with a count of 0.",
          hints: [
            "Start from `{shelf: 0 for shelf in ring.shelves()}` so empty shelves are listed.",
            "Then add one for `ring.owner(key)` for every key.",
          ],
          tests: [
            {
              id: "counts",
              name: "every key counted once, every shelf listed",
              code: `from ring import Ring, spread
ring = Ring(["attic", "basement", "east-wing"], points=20)
counts = spread(ring, ["doc-1", "doc-2"])
assert set(counts) == {"attic", "basement", "east-wing"}, f"every shelf should be listed, even with 0, got {counts}"
assert sum(counts.values()) == 2, f"two keys should give counts adding up to 2, got {counts}"
keys = [f"doc-{i:05d}" for i in range(3000)]
counts = spread(ring, keys)
for shelf, n in counts.items():
    want = sum(1 for k in keys if ring.owner(k) == shelf)
    assert n == want, f"{shelf} owns {want} of the 3,000 keys, but spread says {n}"`,
            },
            {
              id: "even",
              name: "100 points each comes within 25% of a fair share",
              code: `from ring import Ring, spread
shelves = ["attic", "basement", "east-wing", "west-wing", "map-room"]
keys = [f"doc-{i:05d}" for i in range(20000)]
counts = spread(Ring(shelves, points=100), keys)
fair = len(keys) / len(shelves)
assert sum(counts.values()) == len(keys), f"the counts should add up to {len(keys)}, got {sum(counts.values())}"
for shelf, n in counts.items():
    assert 0.75 * fair <= n <= 1.25 * fair, f"with 100 points each, {shelf} owns {n} of 20,000 keys; a fair share is {fair:.0f}. Are all 100 points placed?"`,
            },
          ],
        },
      ],
      solution: { "ring.py": ring2Solution },
    },
    {
      id: "measure-the-moves",
      title: "Measure the moves",
      body: `The reason for the ring is what happens when shelves change. Moving a document means copying it to another server while people are using the archive, so every move costs time and network. The ring promises that adding an eleventh shelf to ten moves about one key in eleven, all of them onto the new shelf. The remainder rule moves almost everything: a key stays put only if its hash leaves the same remainder when divided by 10 and by 11.

Promises are worth checking. Write three small measuring tools in \`measure.py\`, then compare the two rules on the same 20,000 keys. A placement here is any function from a key to its shelf: \`ring.owner\` is one, and \`modulo_owner(shelves)\` makes another.

\`ring.py\` is the finished ring from step 2.`,
      files: { "measure.py": measureStarter, "ring.py": ring2Solution, "demo.py": demo3 },
      readOnly: ["ring.py"],
      main: "demo.py",
      tasks: [
        {
          id: "moved",
          title: "Which keys moved?",
          body: "`moved(keys, before, after)` returns the keys whose shelf differs between the placement `before` and the placement `after`, in the order they were given.",
          hints: ["A list comprehension: keep `key` when `before(key) != after(key)`."],
          tests: [
            {
              id: "small",
              name: "a small example with plain functions",
              code: `from measure import moved
before = lambda k: "x" if k in "abcd" else "y"
after = lambda k: "x" if k in "abef" else "y"
got = moved(list("fedcba"), before, after)
assert got == ["f", "e", "d", "c"], f"c and d moved to y, e and f moved to x; in the order given that is ['f', 'e', 'd', 'c'], got {got!r}"
assert moved([], before, after) == [], "no keys means nothing moved"`,
            },
            {
              id: "ring",
              name: "on a ring, only keys for the new shelf move",
              code: `from measure import moved
from ring import Ring
shelves = ["attic", "basement", "east-wing", "west-wing", "map-room"]
keys = [f"doc-{i:05d}" for i in range(5000)]
before, after = Ring(shelves), Ring(shelves + ["annexe"])
got = moved(keys, before.owner, after.owner)
taken = [k for k in keys if after.owner(k) == "annexe"]
assert got == taken, f"exactly the {len(taken)} keys the annexe takes should move, but moved() returned {len(got)} keys"`,
            },
          ],
        },
        {
          id: "flows",
          title: "Where did they go?",
          body: "`flows(keys, before, after)` counts the moved keys by where they came from and where they went: `{(old, new): count}`. Keys that did not move are not counted.",
          hints: ["`collections.Counter` counts tuples as well as anything else; turn it into a plain `dict` at the end."],
          tests: [
            {
              id: "small",
              name: "a small example with plain functions",
              code: `from measure import flows
before = lambda k: "x" if k in "abcd" else "y"
after = lambda k: "x" if k in "abef" else "y"
got = flows(list("abcdefg"), before, after)
assert got == {("x", "y"): 2, ("y", "x"): 2}, f"c and d went x to y, e and f went y to x, g stayed: expected {{('x', 'y'): 2, ('y', 'x'): 2}}, got {got!r}"`,
            },
            {
              id: "leaving",
              name: "when a shelf leaves, every flow starts from it",
              code: `from measure import flows
from ring import Ring
shelves = ["attic", "basement", "east-wing", "west-wing", "map-room"]
keys = [f"doc-{i:05d}" for i in range(5000)]
before = Ring(shelves)
after = Ring([s for s in shelves if s != "attic"])
got = flows(keys, before.owner, after.owner)
assert got, "the attic's keys must go somewhere, so there should be flows"
for (old, new), n in got.items():
    assert old == "attic", f"only the attic's keys should move, but {n} went from {old} to {new}"
in_attic = sum(1 for k in keys if before.owner(k) == "attic")
assert sum(got.values()) == in_attic, f"all {in_attic} of the attic's keys should be counted, got {sum(got.values())}"
assert len(got) > 1, "with 100 points the attic's keys should spread over several shelves, not one"`,
            },
          ],
        },
        {
          id: "compare",
          title: "The ring against the remainder",
          body: "`modulo_owner(shelves)` returns a placement function: a key goes to `shelves[position(key) % len(shelves)]`. `share_moved(keys, shelves, new_shelf, points=100)` adds `new_shelf` **after** the others and returns `{\"ring\": r, \"modulo\": m}`: the share of keys, from 0 to 1, that change shelf under each rule.",
          hints: [
            "Build the grown list once: `grown = list(shelves) + [new_shelf]`.",
            "For the ring, compare `Ring(shelves, points).owner` with `Ring(grown, points).owner`; for the remainder rule, `modulo_owner(shelves)` with `modulo_owner(grown)`. Your `moved` does the counting.",
          ],
          tests: [
            {
              id: "modulo",
              name: "modulo_owner uses the remainder of the position",
              code: `from measure import modulo_owner
from ring import position
shelves = ["north", "south", "cellar"]
place = modulo_owner(shelves)
for i in range(300):
    k = f"doc-{i}"
    want = shelves[position(k) % 3]
    assert place(k) == want, f"modulo_owner gave {place(k)!r} for {k}, expected {want!r}"`,
            },
            {
              id: "shares",
              name: "ten shelves to eleven: about 9% on the ring, about 91% by remainder",
              code: `from measure import share_moved
from ring import Ring, position
keys = [f"doc-{i:05d}" for i in range(20000)]
boxes = [f"box-{i:02d}" for i in range(1, 11)]
got = share_moved(keys, boxes, "box-11")
grown = boxes + ["box-11"]
b, a = Ring(boxes), Ring(grown)
ring_want = sum(1 for k in keys if b.owner(k) != a.owner(k)) / len(keys)
mod_want = sum(1 for k in keys if boxes[position(k) % 10] != grown[position(k) % 11]) / len(keys)
assert set(got) == {"ring", "modulo"}, f"share_moved should return a dict with keys 'ring' and 'modulo', got {got!r}"
assert abs(got["ring"] - ring_want) < 1e-9, f"on the ring {ring_want:.4f} of the keys move, share_moved said {got['ring']!r}"
assert abs(got["modulo"] - mod_want) < 1e-9, f"by remainder {mod_want:.4f} of the keys move, share_moved said {got['modulo']!r}"`,
            },
          ],
        },
      ],
      solution: { "measure.py": measureSolution },
    },
  ],
};
