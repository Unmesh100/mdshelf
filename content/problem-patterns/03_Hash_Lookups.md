# 03. Hash Lookups

A hash map answers one question quickly: have I met this before, and what did I note down about it? A lot of slow code is a loop asking that question the hard way.

A *hash map* stores pairs of a key and a value, and finds the value for a key in about the same time however many pairs it holds. Python calls it a `dict`, and JavaScript a `Map`. A *hash set* is the same thing with keys only: Python's `set`, JavaScript's `Set`. With one of these, an inner loop that searches a list, costing $O(n)$, becomes a single lookup costing $O(1)$ on average. That one swap turns many $O(n^2)$ solutions into $O(n)$ ones.

This chapter first explains how a hash map works, because the details explain both its speed and its traps, and builds a small one to look inside. It then works through eighteen problems. The first seven are the shapes met most often: a partner, a last position, a count, a one-to-one link, a group, a run and a near match. The other eleven each add one idea to those, such as storing a thing under the key that will be asked for, keeping a map in step with an array, or using a map that is never allowed to grow.

## How to read this chapter

Nobody needs all of this in one sitting. Every problem can be read alone once you know Problem 1, and the few that lean on an earlier one say so.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 3, then Problems 5 and 6, then exercises 1 to 5 | 20 minutes |
| Second | Problems 4 and 7, the section on designing a key, the proofs, and Problems 8 to 13 | 30 minutes |
| Third | Problems 14 to 18, the measurements, the section on memory, and the rest of the exercises | 30 minutes |
| The night before an interview | The four jobs, the debugging clinic, "Which pattern is it?" and the two mock interviews | 25 minutes |

From Problem 8 onwards, try this before you read a solution. Finish the sentence "When I reach the next item, the map holds ..." with something precise. Most wrong solutions in this chapter come from a map whose contents nobody has put into words, and most right ones follow quickly from a good ending to that sentence. If you have an ending, compare it with the one in the text. If you have not, read as far as the paragraph marked "The insight" and then write the loop yourself.

Each listing appears in Python and in JavaScript. Both were run against the same cases, and where the two languages differ, the text says how. Timings come from one laptop with Python 3.14 and are there to show proportions, so expect different figures on your own machine.

## How a hash map works

A hash map keeps an array of slots, often called *buckets*. To store a key, it runs the key through a *hash function*, which turns any key into a whole number, and uses that number, modulo the number of buckets, to pick a bucket. To look a key up, it hashes the key the same way and goes straight to the same bucket. No searching is needed, which is where the speed comes from.

Two different keys can land in the same bucket. This is a *collision*, and every hash map has a way to handle it. Either the bucket holds a short list of entries, which is called *chaining*, or the map tries other buckets in a fixed order until it finds a free one, which is called *open addressing*. Python's `dict` uses the second approach. V8, the engine inside Node and Chrome, uses the first for `Map`. Either way, a lookup compares the key with the few entries it finds there.

![Five names hashed into eight buckets, two of them sharing bucket 6](03-buckets.svg)
<p align="center">Figure 1: A toy hash adds up letter positions (a = 1, b = 2, …) modulo 8. "ada" and "dee" both land in bucket 6</p>

The toy hash in Figure 1 is too simple for real use, since every rearrangement of the same letters collides, but it shows the mechanics. Real hash functions mix the bits thoroughly, so keys spread evenly across the buckets.

Speed depends on how full the table is. The *load factor* is the number of entries divided by the number of buckets. A Python dict grows when more than two-thirds of its slots are in use. V8 lets a `Map` hold two entries for each bucket, since a chain can be longer than one, and then grows. Growing means making a larger array, commonly twice the size, and moving every entry to its new bucket. A resize costs $O(n)$, but it happens so rarely that the cost spread over all insertions is constant. This is called *amortised* $O(1)$.

| Operation | Average | Worst case | Why the worst case happens |
| --- | --- | --- | --- |
| Insert, look up, delete | $O(1)$ | $O(n)$ | Every key collides into one bucket |
| One insert that triggers a resize | $O(n)$ | $O(n)$ | Every entry moves; rare, so amortised $O(1)$ |
| Iterate over all entries | $O(n)$ | $O(n)$ | Both languages iterate in insertion order |
| Find the smallest key | $O(n)$ | $O(n)$ | A hash map keeps no order by size |

The worst case can be provoked. If an attacker can choose keys that all collide, a server's hash map slows to a crawl. Python guards against this for strings and bytes by adding a random seed to their hashes each time the program starts, which is why the order of a `set` of strings can change between runs. Whole numbers are not seeded, and the section on counting steps shows what that allows.

Two rules follow from the mechanics, and many hash-map bugs break one of them.

1. **Equal keys must have equal hashes.** Otherwise a lookup goes to the wrong bucket. Python's built-in types keep this rule, which has a surprising effect: `1`, `1.0` and `True` are equal, so they are the same key.
2. **A key must not change while it is in the map.** Its hash would change and the map would look in the wrong bucket. This is why Python refuses mutable keys such as lists: `{[1, 2]: "x"}` raises a `TypeError`. A tuple of the same items works.

The reverse of the first rule is false. Unequal keys may share a hash: in CPython, the usual Python, `hash(-1)` and `hash(-2)` are both −2. The map copes, because after finding a bucket by hash it compares the keys themselves. A hash only says where to look. It never proves that two things are equal, which is a point Problem 17 depends on.

JavaScript's `Map` compares keys by identity for objects and arrays, so two arrays with the same contents are two different keys. Plain objects used as maps turn every key into a string, so `1` and `"1"` collide, and they inherit names such as `constructor` that make `"constructor" in {}` true. Use `Map` and `Set` for lookups, and turn compound keys into strings on purpose, as Problem 5 does.

### Build a small one

Fifty lines or so are enough for a working map, and writing them answers three questions that interviewers like: how is a collision resolved, how is an entry deleted, and why does growing not ruin the speed?

This one uses the simplest kind of open addressing, *linear probing*: if the slot is taken by another key, try the next one, and go round to slot 0 after the last. The heart of it is `find`, which walks from the key's own slot until it meets either the key or an empty slot. An empty slot proves that the key is absent, because if the key had ever been stored, it would have been put there or earlier.

With the names of Figure 1, "ada" goes to slot 6. Then "dee", whose slot is also 6, finds it taken and settles in slot 7. Now delete "ada". If its slot is simply emptied, a later search for "dee" starts at 6, sees an empty slot, and reports that "dee" is not in the map. The entry is still there, and nothing will ever find it.

![Three rows of eight slots: ada and dee stored, slot 6 emptied so the search for dee stops short, and slot 6 marked as gone so the search carries on](03-gone-marks.svg)
<p align="center">Figure 2: Emptying a slot breaks every search that has to pass through it; a mark saying "something was here" does not</p>

The cure is a special mark, which means "keep walking when you search, but feel free to reuse this slot when you store". CPython's dictionaries do the same and call such a slot a dummy. The marks take up room, so the code counts them as filled when it decides whether to rebuild the table, and rebuilding sweeps them away. If most of the filled slots turn out to be marks, the new table has the same size as the old. Without that rule, a map in which a few entries come and go all day would keep doubling for ever.

#### Python
```python
def letter_sum(word):
    return sum(ord(letter) - 96 for letter in word)


def scrambled(number):
    number ^= number >> 16
    number = (number * 0x85EBCA6B) & 0xFFFFFFFF
    number ^= number >> 13
    number = (number * 0xC2B2AE35) & 0xFFFFFFFF
    return number ^ (number >> 16)


class TinyMap:
    GONE = ("gone",)

    def __init__(self, hash_of, size=8, limit=2 / 3):
        self.hash_of, self.limit = hash_of, limit
        self.slots = [None] * size
        self.entries = self.filled = self.steps = self.moves = 0

    def find(self, key):
        place, spare = self.hash_of(key) % len(self.slots), None
        while True:
            self.steps += 1
            slot = self.slots[place]
            if slot is None:
                return (place if spare is None else spare), False
            if slot is TinyMap.GONE:
                spare = place if spare is None else spare
            elif slot[0] == key:
                return place, True
            place = (place + 1) % len(self.slots)

    def get(self, key, default=None):
        place, found = self.find(key)
        return self.slots[place][1] if found else default

    def set(self, key, value):
        place, found = self.find(key)
        if not found:
            self.entries += 1
            self.filled += self.slots[place] is None
        self.slots[place] = (key, value)
        if self.filled > self.limit * len(self.slots):
            self.grow()

    def delete(self, key):
        place, found = self.find(key)
        if found:
            self.slots[place] = TinyMap.GONE
            self.entries -= 1
        return found

    def grow(self):
        old = [slot for slot in self.slots if slot and slot is not TinyMap.GONE]
        crowded = 2 * self.entries > self.limit * len(self.slots)
        self.slots = [None] * (len(self.slots) * (2 if crowded else 1))
        self.filled = self.entries
        for slot in old:
            self.slots[self.find(slot[0])[0]] = slot
            self.moves += 1
```

#### JavaScript
```javascript
function letterSum(word) {
  let sum = 0;
  for (const letter of word) sum += letter.charCodeAt(0) - 96;
  return sum;
}

function scrambled(number) {
  number ^= number >>> 16;
  number = Math.imul(number, 0x85ebca6b);
  number ^= number >>> 13;
  number = Math.imul(number, 0xc2b2ae35);
  return (number ^ (number >>> 16)) >>> 0;
}

function tinyMap(hashOf, size = 8, limit = 2 / 3) {
  const GONE = ["gone"];
  const map = {
    slots: new Array(size).fill(null),
    entries: 0, filled: 0, steps: 0, moves: 0,
    find(key) {
      let place = hashOf(key) % map.slots.length;
      let spare = -1;
      while (true) {
        map.steps++;
        const slot = map.slots[place];
        if (slot === null) return [spare < 0 ? place : spare, false];
        if (slot === GONE) spare = spare < 0 ? place : spare;
        else if (slot[0] === key) return [place, true];
        place = (place + 1) % map.slots.length;
      }
    },
    get(key) {
      const [place, found] = map.find(key);
      return found ? map.slots[place][1] : undefined;
    },
    set(key, value) {
      const [place, found] = map.find(key);
      if (!found) {
        map.entries++;
        if (map.slots[place] === null) map.filled++;
      }
      map.slots[place] = [key, value];
      if (map.filled > limit * map.slots.length) map.grow();
    },
    delete(key) {
      const [place, found] = map.find(key);
      if (found) {
        map.slots[place] = GONE;
        map.entries--;
      }
      return found;
    },
    grow() {
      const old = map.slots.filter((slot) => slot !== null && slot !== GONE);
      const crowded = 2 * map.entries > limit * map.slots.length;
      map.slots = new Array(map.slots.length * (crowded ? 2 : 1)).fill(null);
      map.filled = map.entries;
      for (const slot of old) {
        map.slots[map.find(slot[0])[0]] = slot;
        map.moves++;
      }
    },
  };
  return map;
}
```

`scrambled` is the final mixing step of a well-known public-domain hash called MurmurHash3. Multiplying spreads each bit of the number upwards, and shifting right and combining brings the high bits back down, so after two rounds of each every bit of the input has had a chance to affect every bit of the result. Python's `& 0xFFFFFFFF` and JavaScript's `Math.imul` keep the arithmetic to 32 bits, and the two agree on every input the checks tried.

**Why growing is cheap.** Suppose the table doubles each time, and the last growth moved $m$ entries. The one before it moved about half as many, the one before that a quarter, and $m + m/2 + m/4 + \dots$ is less than $2m$. So all the moving ever done is less than two moves for each entry present at the last growth. Storing the numbers 0 to 999 in a `TinyMap` makes eight growths and moves 1,364 entries in all, about 1.4 for each number stored. If the table grew by a fixed 100 slots each time instead of doubling, the moves would add up like $100 + 200 + 300 + \dots$, which is quadratic. Growing by a *factor* is what matters.

**Why there must always be a free slot.** `find` stops only at the key or at an empty slot. In a completely full table, a search for an absent key would walk in circles for ever. That is why the load limit has to be below 1, even for someone who does not mind slow lookups.

The `steps` counter is there for the measurements near the end of the chapter, which show how quickly lookups slow down as the table fills.

## When it fits

| What the statement says | What the map stores |
| --- | --- |
| "have we seen", "duplicate", "already used" | A set of items seen so far |
| "two items that add up to", "a pair with difference" | Each item seen, so you can look for its partner |
| "how many times", "enough of each", "most common" | A count for each item |
| "within `k` positions", "most recent", "first occurrence" | The position where each item was last or first seen |
| "group", "classify", "which ones are alike" | A list for each key |
| "a huge number of steps", with few possible situations | The step at which each situation was first met |
| "unsorted", "in any order", and "in $O(n)$" | Any of the above, since sorting would already cost $O(n \log n)$ |

The counter-signal is order. A hash map cannot answer "the smallest key", "every key between 10 and 20" or "the next key after this one" without scanning everything. For those, sort, or use the ordered structures of Chapter 6, Binary Search, and Chapter 10, Trees and Tries.

## Four jobs and one template

Nearly every hash-map solution does one of four jobs.

| Job | Python | JavaScript | Problems in this chapter |
| --- | --- | --- | --- |
| Have I seen it? | `set`, `x in seen` | `Set`, `seen.has(x)` | 6, 17 |
| How many have I seen? | `dict` of counts | `Map` of counts | 3, 9, 10, 11, 13, 18 |
| Where did I see it? | `dict` of positions | `Map` of positions | 1, 2, 7, 8, 12, 16 |
| Which group is it in? | `dict` of lists | `Map` of arrays | 4, 5, 14, 15 |

Most single-pass solutions share one invariant: *before looking at item `i`, the map describes every item before `i`, and nothing else*. Then a lookup asks "does an earlier item fit with this one?", and the item is added only afterwards. Getting that order wrong is the most common hash-map bug, because the item can then match itself.

```text
seen = empty map
for i, item in enumerate(items):
    if the partner of item is in seen:      # look first
        report seen[partner] and i
    record item -> i in seen                 # then add
```

## Problem 1: Two invoices for one payment

A small business receives a single bank transfer and suspects it pays two open invoices at once. Given the invoice amounts in pence, in the order they were issued, find two different invoices whose amounts add up exactly to the payment. Return their positions, choosing the pair whose later invoice comes first, and the earliest partner for it. Return nothing if no pair matches.

With amounts `[120, 45, 310, 80, 200, 45]` and a payment of 280, the answer is positions 3 and 4: `80 + 200`. With a payment of 90, the answer is positions 1 and 5, the two invoices of 45. A single invoice of 45 must not pair with itself.

**The slow way.** Try every pair: $O(n^2)$. Sorting and closing in from both ends, as in Chapter 1, takes $O(n \log n)$, but sorting scrambles the positions, so you must carry each amount's original position along.

**The insight.** For each invoice, the partner it needs is known exactly: `payment - amount`. So the question for each invoice is "have I already seen an invoice of exactly that amount?", which a map from amount to position answers in one lookup. Look before adding, so an invoice cannot be its own partner.

| Position | Amount | Partner needed | Found? | Map afterwards |
| --- | --- | --- | --- | --- |
| 0 | 120 | 160 | no | 120→0 |
| 1 | 45 | 235 | no | 120→0, 45→1 |
| 2 | 310 | −30 | no | …, 310→2 |
| 3 | 80 | 200 | no | …, 80→3 |
| 4 | 200 | 80 | yes, at 3 | return (3, 4) |

### Python
```python
def matching_invoices(amounts, payment):
    seen = {}
    for j, amount in enumerate(amounts):
        i = seen.get(payment - amount)
        if i is not None:
            return i, j
        seen.setdefault(amount, j)
    return None
```

### JavaScript
```javascript
function matchingInvoices(amounts, payment) {
  const seen = new Map();
  for (let j = 0; j < amounts.length; j++) {
    const i = seen.get(payment - amounts[j]);
    if (i !== undefined) return [i, j];
    if (!seen.has(amounts[j])) seen.set(amounts[j], j);
  }
  return null;
}
```

`setdefault` stores a position only the first time an amount appears, so the earliest invoice of each amount is the one reported. Overwriting instead would report the latest; both are correct, and the problem statement decides.

**Complexity.** One pass with constant work per invoice: $O(n)$ time on average, and $O(n)$ space for the map.

**Edge cases.** The test in JavaScript is `i !== undefined`, not `if (i)`: a partner at position 0 is falsy and would be missed. Credit notes, which are negative amounts, cause no trouble, unlike with closing in from both ends, which needs sorting. Keep money in whole pence. With amounts in pounds as floating-point numbers, `0.1 + 0.2` is `0.30000000000000004`, so the partner looked up would not match the one stored.

## Problem 2: The badge used twice in a row

A door records badge numbers in order. Report the first time a badge is used again within `k` scans of its previous use.

This catches a badge being passed back through the door to a second person. With scans `[17, 42, 8, 42, 17, 17, 9]` and `k = 1`, the answer is positions 4 and 5: badge 17 scanned twice in a row. Badge 42 at positions 1 and 3 is two scans apart, which is too far.

**The slow way.** For each scan, look back over the previous `k` scans: $O(n \cdot k)$, which is $O(n^2)$ when `k` is large.

**The insight.** For each scan, only the latest earlier position matters, since any older one is further away. That is one map entry per badge, overwritten on every sighting.

| Position | Badge | Last seen | Gap | Action |
| --- | --- | --- | --- | --- |
| 0 | 17 | | | Record 17→0 |
| 1 | 42 | | | Record 42→1 |
| 2 | 8 | | | Record 8→2 |
| 3 | 42 | 1 | 2 | Too far; record 42→3 |
| 4 | 17 | 0 | 4 | Too far; record 17→4 |
| 5 | 17 | 4 | 1 | Return (4, 5) |

### Python
```python
def quick_repeat(scans, k):
    last_seen = {}
    for i, badge in enumerate(scans):
        if badge in last_seen and i - last_seen[badge] <= k:
            return last_seen[badge], i
        last_seen[badge] = i
    return None
```

### JavaScript
```javascript
function quickRepeat(scans, k) {
  const lastSeen = new Map();
  for (let i = 0; i < scans.length; i++) {
    const before = lastSeen.get(scans[i]);
    if (before !== undefined && i - before <= k) return [before, i];
    lastSeen.set(scans[i], i);
  }
  return null;
}
```

Comparing every pair of scans would take $O(n^2)$ time. The map brings that down to $O(n)$ on average, in exchange for $O(n)$ memory, or more precisely one entry per distinct badge.

**Bounding the memory.** A busy building may see a million different badges a day, while `k` is perhaps 5. Only badges scanned in the last `k` scans can ever match, so the map need not remember anything older. Before handling scan `i`, forget the scan that has just slid out of range, at position `i - k - 1`. This is Chapter 2's sliding window applied to a map, and the memory falls to $O(k)$.

### Python
```python
def quick_repeat_bounded(scans, k):
    recent = {}
    for i, badge in enumerate(scans):
        if i > k:
            old = scans[i - k - 1]
            if recent.get(old) == i - k - 1:
                del recent[old]
        if badge in recent:
            return recent[badge], i
        recent[badge] = i
    return None
```

### JavaScript
```javascript
function quickRepeatBounded(scans, k) {
  const recent = new Map();
  for (let i = 0; i < scans.length; i++) {
    if (i > k) {
      const old = scans[i - k - 1];
      if (recent.get(old) === i - k - 1) recent.delete(old);
    }
    if (recent.has(scans[i])) return [recent.get(scans[i]), i];
    recent.set(scans[i], i);
  }
  return null;
}
```

The check `recent.get(old) == i - k - 1` deletes the entry only if it still points at the scan that is leaving. In this function it always does, because any later scan of the same badge inside the range would already have been reported. But if you changed the function to report *every* quick repeat and carry on, the entry would by then point at a newer scan, and deleting it would forget a badge that is still in range. The check makes the code safe to change.

**Edge cases.** With `k = 0`, no two scans can be within 0 of each other, so both versions return nothing; `k` should never be negative. An empty log returns nothing. Badge numbers that arrive as strings from one reader and as numbers from another are different keys in both languages; normalise them before they reach the map.

## Problem 3: Letters for the cinema sign

A small cinema spells film titles on its front sign with plastic letter tiles kept in a box. Before climbing the ladder, the manager wants to know which letters, if any, are missing. Given the title and the tiles in the box, all as capital letters, return the letters that are short, in alphabetical order with repeats; an empty result means the title can be spelled. Spaces need no tile.

With the title `"NOON TRAIN"` and tiles `"AINORTNOX"`, the result is `"N"`: the title needs three Ns and the box has two.

**The slow way.** For each letter of the title, search the box for a matching tile and remove it: $O(t \cdot b)$ for a title of $t$ letters and a box of $b$ tiles, with the removals adding more.

**The insight.** Only how many of each letter matters, not where the tiles are. Count the box once, then walk the title, taking one tile of each letter from the count. A letter whose count is already at zero is short.

| Letter | Tiles left before | Result |
| --- | --- | --- |
| N | 2 | take one, 1 left |
| O | 2 | take one, 1 left |
| O | 1 | take one, 0 left |
| N | 1 | take one, 0 left |
| T, R, A, I | 1 each | take one each |
| N | 0 | short: N |

### Python
```python
def tiles_short(sign, tiles):
    box = {}
    for tile in tiles:
        box[tile] = box.get(tile, 0) + 1
    short = {}
    for letter in sign:
        if letter == " ":
            continue
        if box.get(letter, 0) > 0:
            box[letter] -= 1
        else:
            short[letter] = short.get(letter, 0) + 1
    return "".join(letter * short[letter] for letter in sorted(short))
```

### JavaScript
```javascript
function tilesShort(sign, tiles) {
  const box = new Map();
  for (const tile of tiles) box.set(tile, (box.get(tile) ?? 0) + 1);
  const short = new Map();
  for (const letter of sign) {
    if (letter === " ") continue;
    if ((box.get(letter) ?? 0) > 0) box.set(letter, box.get(letter) - 1);
    else short.set(letter, (short.get(letter) ?? 0) + 1);
  }
  return [...short.keys()].sort().map((letter) => letter.repeat(short.get(letter))).join("");
}
```

In Python, `collections.Counter` does the same in one line, since subtracting one counter from another keeps only the positive differences: `"".join(sorted((Counter(sign.replace(" ", "")) - Counter(tiles)).elements()))`. It is worth knowing, and worth being able to write the loop when an interviewer asks what it does underneath.

**Complexity.** $O(t + b)$ time to count and walk, plus sorting the short letters, of which there are at most 26 kinds. Space is $O(1)$ in a fixed alphabet, since the maps never hold more than 26 keys.

**Alternatives.** When the alphabet is small and known, an array of 26 counts indexed by letter is faster than a map and uses fixed memory. When it is not, such as titles in any script, the map handles every character without change. Sorting both strings and walking them together also works, in $O(t \log t + b \log b)$, but it is slower and no simpler.

| Approach | Time | Extra space | Good when |
| --- | --- | --- | --- |
| Search the box for each letter | $O(t \cdot b)$ | $O(1)$ | Never, beyond a handful of tiles |
| Sort both, walk together | $O(t \log t + b \log b)$ | $O(t + b)$ | The data is already sorted |
| Map of counts | $O(t + b)$ | $O(\text{distinct letters})$ | Any alphabet |
| Array of 26 counts | $O(t + b)$ | 26 numbers | Only A to Z |

**Edge cases.** An empty title needs nothing. Lower-case input would count `n` and `N` separately; convert both strings to capitals first if the box does not care. Punctuation such as an apostrophe is treated as a letter that needs a tile, which matches a real sign.

## Problem 4: A planting plan that follows a pattern

A garden designer draws planting plans as patterns of letters. The pattern `"ABBA"` means four plants in a row, where the first and last are the same kind, the middle two are the same kind, and the two kinds differ. Given a pattern and a row of plants as planted, decide whether the row follows the pattern.

`["rose", "lily", "lily", "rose"]` follows `"ABBA"`. `["rose", "lily", "lily", "fern"]` does not, because A would have to be both rose and fern. `["rose", "rose", "rose", "rose"]` does not either, because A and B would both be rose, and different letters must mean different plants.

**The slow way.** Compare every pair of positions: two positions must hold the same plant exactly when they hold the same letter. That is $O(n^2)$ comparisons.

**The insight.** Record what each letter stands for, and what each plant stands for. One map is not enough. A map from letter to plant catches `"ABBA"` against rose, lily, lily, fern, because A is already rose when fern arrives. But it accepts four roses, since A→rose and B→rose are both consistent on their own. The second map, from plant to letter, catches that: rose is already A when B tries to claim it. The two maps together check a *one-to-one* match.

| Position | Letter | Plant | Letter → plant | Plant → letter | Verdict |
| --- | --- | --- | --- | --- | --- |
| 0 | A | rose | A→rose (new) | rose→A (new) | |
| 1 | B | rose | B→rose (new) | rose is already A | Does not follow |

### Python
```python
def same_pattern(pattern, plants):
    if len(pattern) != len(plants):
        return False
    plant_for = {}
    symbol_for = {}
    for symbol, plant in zip(pattern, plants):
        if plant_for.setdefault(symbol, plant) != plant:
            return False
        if symbol_for.setdefault(plant, symbol) != symbol:
            return False
    return True
```

### JavaScript
```javascript
function samePattern(pattern, plants) {
  if (pattern.length !== plants.length) return false;
  const plantFor = new Map();
  const symbolFor = new Map();
  for (let i = 0; i < plants.length; i++) {
    const symbol = pattern[i];
    const plant = plants[i];
    if (!plantFor.has(symbol)) plantFor.set(symbol, plant);
    if (!symbolFor.has(plant)) symbolFor.set(plant, symbol);
    if (plantFor.get(symbol) !== plant || symbolFor.get(plant) !== symbol) return false;
  }
  return true;
}
```

`setdefault` stores the value only if the key is new, and returns whatever is stored, so one call both records and checks.

**Another way: a signature.** Replace each item with the order in which its kind first appeared: the first new item becomes 0, the next new one 1, and so on. `"ABBA"` becomes `[0, 1, 1, 0]`, and so do rose, lily, lily, rose. Two sequences follow the same pattern exactly when their signatures are equal. This is the idea of the next problem in miniature: turn each thing into a key that is equal exactly when the things should count as alike.

### Python
```python
def pattern_signature(items):
    first = {}
    return [first.setdefault(item, len(first)) for item in items]
```

### JavaScript
```javascript
function patternSignature(items) {
  const first = new Map();
  return Array.from(items, (item) => {
    if (!first.has(item)) first.set(item, first.size);
    return first.get(item);
  });
}
```

The signature is the better tool when there are many rows to sort into patterns: compute each signature once, as a tuple in Python or a string in JavaScript, and group by it.

**Complexity.** Both are $O(n)$ time and $O(n)$ space.

**Edge cases.** Different lengths fail at once. An empty pattern matches an empty row. Note that `zip` in Python stops at the shorter input, so without the length check `"AB"` would wrongly match a row of one plant.

## Problem 5: Delivery routes that are alike

Grouping is the other everyday use. The hard part is not the map but the key: two items should share a key exactly when you want them together.

Suppose two delivery routes count as alike if they visit the same stops, in any order and any number of times. Sorting the distinct stops gives every such route the same key.

With routes `early: Mill, Quay, Mill`, `late: Quay, Mill`, `express: Quay, Station` and `loop: Station, Quay, Station`, there are two groups: early with late, and express with loop.

**The slow way.** Compare each route with a representative of every group found so far, checking whether their sets of stops are equal: $O(n \cdot g \cdot s)$ for $n$ routes, $g$ groups and $s$ stops per route. With many small groups that approaches $O(n^2)$.

**The insight.** Compute a key for each route that ignores exactly what should be ignored, and nothing more. Order does not matter, so sort; repeats do not matter, so take distinct stops first. Then routes are alike exactly when their keys are equal, and the map does the grouping.

| Route | Stops | Distinct, sorted | Group |
| --- | --- | --- | --- |
| early | Mill, Quay, Mill | (Mill, Quay) | new group |
| late | Quay, Mill | (Mill, Quay) | joins early |
| express | Quay, Station | (Quay, Station) | new group |
| loop | Station, Quay, Station | (Quay, Station) | joins express |

### Python
```python
def group_routes(routes):
    groups = {}
    for name, stops in routes:
        key = tuple(sorted(set(stops)))
        groups.setdefault(key, []).append(name)
    return list(groups.values())
```

### JavaScript
```javascript
function groupRoutes(routes) {
  const groups = new Map();
  for (const [name, stops] of routes) {
    const key = JSON.stringify([...new Set(stops)].sort());
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(name);
  }
  return [...groups.values()];
}
```

`JSON.stringify` is there for a reason. Joining the stops with a comma would confuse the single stop `"A,B"` with the two stops `"A"` and `"B"`. Python needs no such care, because a tuple of strings is a key in its own right; it must be a tuple and not a list, since lists cannot be hashed.

**Choosing the key.** The key encodes the meaning of "alike", so a change in meaning is a change of key and nothing else.

| Routes count as alike if they… | Key |
| --- | --- |
| visit the same stops, any order, repeats ignored | sorted distinct stops |
| visit the same stops the same number of times | sorted stops, repeats kept |
| visit the same stops in the same order | the stops as they are |
| are the same loop, starting anywhere | the smallest of all rotations of the stops |
| have the same length | the number of stops |

**Complexity.** Building each key costs $O(s \log s)$ for the sort, so the whole job is $O(n \cdot s \log s)$, with $O(n \cdot s)$ space for the keys. Groups come out in the order their first route appeared, because both languages iterate over maps in insertion order.

**Edge cases.** A route with no stops gets the empty key, and all such routes form one group. Stop names that differ only in case, such as `"Quay"` and `"quay"`, are different; clean the data before building keys. In JavaScript, `sort()` with no argument compares strings by their UTF-16 code units, which is fine for a key as long as every key is built the same way.

## Problem 6: The longest run of ticket numbers

A theatre's box office finds a pile of unsold paper tickets, each with a number, in no particular order. The manager wants the longest run of consecutive numbers in the pile, to offer as a block to a school group. Duplicates may appear, since some tickets were printed twice.

With `[104, 7, 101, 9, 103, 8, 102, 50, 105]` the answer is 5: tickets 101 to 105.

**The slow way.** Sort and walk the list, counting runs: $O(n \log n)$, which is fine, but the question asks whether you can avoid sorting. A naive hash approach, starting a count from every ticket, is worse: a run of length $L$ gets counted from each of its $L$ tickets, so one long run costs $O(n^2)$.

**The insight.** Put every number in a set. A number starts a run exactly when the number one below it is missing. Only count from those starts. Each run is then walked once, from its start, so all the walking together costs $O(n)$.

![Ticket numbers on a number line, with runs 6 to 9 and 101 to 105 and the start of each run marked](03-ticket-runs.svg)
<p align="center">Figure 3: Only 7, 50 and 101 have no ticket just below them, so only they start a count</p>

| Number | Is one below in the set? | Action |
| --- | --- | --- |
| 104, 9, 103, 8, 102, 105 | yes | skip |
| 7 | no (6 is missing) | count 7, 8, 9: length 3 |
| 101 | no | count 101 to 105: length 5 |
| 50 | no | count 50: length 1 |

### Python
```python
def longest_ticket_run(tickets):
    numbers = set(tickets)
    best = 0
    for n in numbers:
        if n - 1 not in numbers:
            length = 1
            while n + length in numbers:
                length += 1
            best = max(best, length)
    return best
```

### JavaScript
```javascript
function longestTicketRun(tickets) {
  const numbers = new Set(tickets);
  let best = 0;
  for (const n of numbers) {
    if (numbers.has(n - 1)) continue;
    let length = 1;
    while (numbers.has(n + length)) length++;
    best = Math.max(best, length);
  }
  return best;
}
```

**Complexity.** Building the set is $O(n)$. The outer loop visits each distinct number once. The inner loop runs only from run starts, and each number is stepped over by exactly one of them, the start of its own run, so the inner loops together are $O(n)$. Total: $O(n)$ time on average, $O(n)$ space.

Looping over the set rather than the original list matters when there are duplicates. A pile with a thousand copies of ticket 1 would otherwise start a count from 1 a thousand times.

**Edge cases.** An empty pile gives 0. Negative numbers and 0 work unchanged. In practice, sorting is a good answer too. On one laptop the two took the same 0.12 milliseconds for 1,000 random tickets, and for a million they took 0.37 seconds with sorting and 0.26 with the set. Say so if asked. The set wins on growth and when the interviewer forbids sorting, and sorting wins when memory is short.

## Problem 7: A possible double charge

A café's card terminal sometimes charges a customer twice when the connection drops. The accountant wants to flag pairs of charges that are close together in the log, at most `k` positions apart, and close in amount, differing by at most `t` pence, since the second attempt may include a small tip. Report the first such pair: the one whose later charge comes earliest, and for that charge, the most recent earlier one. Return nothing if there is none.

With amounts `[1250, 899, 4000, 905, 1260, 3999]`, `k = 2` and `t = 10`, the answer is positions 1 and 3: 899 and 905 differ by 6 and are two positions apart. Charges 4000 and 3999 differ by only 1, but are three positions apart.

**The slow way.** For each charge, compare it with the previous `k`: $O(n \cdot k)$. If `k` is in the thousands, that is slow.

**Why Problem 2's map is not enough.** There, a match meant an *equal* key, which a map finds in one step. Here a match means a *nearby* amount, and a map cannot find "any key within 10 of 905" without trying all 21 values in between. With `t` in the thousands, that is worse than the slow way.

**The insight.** Group amounts into *buckets* of width `t + 1`: amounts 0 to 10 in bucket 0, 11 to 21 in bucket 1, and so on, using `amount // (t + 1)`. Two amounts in the same bucket differ by at most `t`, so they always match. Two amounts in neighbouring buckets may or may not match, so check the actual difference. Two amounts two or more buckets apart differ by more than `t`, so they never match. Each charge therefore needs to check only three buckets.

Keep only the last `k` charges in the buckets, as in the bounded version of Problem 2. Then each bucket holds at most one charge: if two charges within `k` positions shared a bucket, they would have matched and been reported already.

![A number line from 880 to 923 split into buckets of width 11, with 899 and 905 in neighbouring buckets](03-value-buckets.svg)
<p align="center">Figure 4: With t = 10, buckets are 11 wide. 905 checks its own bucket and both neighbours, and finds 899</p>

| Position | Amount | Bucket (width 11) | Leaves the window | Buckets checked | Result |
| --- | --- | --- | --- | --- | --- |
| 0 | 1250 | 113 | | 112–114: empty | store 113→0 |
| 1 | 899 | 81 | | 80–82: empty | store 81→1 |
| 2 | 4000 | 363 | | 362–364: empty | store 363→2 |
| 3 | 905 | 82 | position 0 (bucket 113) | 81 holds 899, differs by 6 | report (1, 3) |

### Python
```python
def possible_double_charge(amounts, k, t):
    if k <= 0 or t < 0:
        return None
    width = t + 1
    buckets = {}
    for j, amount in enumerate(amounts):
        if j > k:
            old = j - k - 1
            old_key = amounts[old] // width
            if buckets.get(old_key) == old:
                del buckets[old_key]
        key = amount // width
        best = -1
        for b in (key - 1, key, key + 1):
            i = buckets.get(b, -1)
            if i > best and abs(amounts[i] - amount) <= t:
                best = i
        if best >= 0:
            return best, j
        buckets[key] = j
    return None
```

### JavaScript
```javascript
function possibleDoubleCharge(amounts, k, t) {
  if (k <= 0 || t < 0) return null;
  const width = t + 1;
  const buckets = new Map();
  for (let j = 0; j < amounts.length; j++) {
    if (j > k) {
      const old = j - k - 1;
      const oldKey = Math.floor(amounts[old] / width);
      if (buckets.get(oldKey) === old) buckets.delete(oldKey);
    }
    const key = Math.floor(amounts[j] / width);
    let best = -1;
    for (const b of [key - 1, key, key + 1]) {
      const i = buckets.get(b) ?? -1;
      if (i > best && Math.abs(amounts[i] - amounts[j]) <= t) best = i;
    }
    if (best >= 0) return [best, j];
    buckets.set(key, j);
  }
  return null;
}
```

Every charge that could match lies in one of the three buckets, and each bucket holds at most one charge, so taking the highest matching position gives the most recent partner.

**Complexity.** Constant work per charge: $O(n)$ time on average and $O(k)$ space, whatever the size of `t`. A balanced search tree of the last `k` amounts would give $O(n \log k)$; the buckets beat it by using the fact that only "within `t`" matters, not the exact order.

**Edge cases.** Refunds are negative amounts, and the bucket must still be the floor of the division: Python's `//` rounds down, and so does `Math.floor`, whereas JavaScript's `Math.trunc` or a bitwise `| 0` would round −5 / 11 towards zero and put −5 in the same bucket as 5. With `t = 0` the width is 1, every amount has its own bucket, and this becomes Problem 2 with amounts in place of badges. `k` of 0 or less, or a negative `t`, can never match.

## Designing a key

Problem 5 said that two items should share a key exactly when you want them together. That sentence makes two promises, and a bad key breaks one or the other.

- A key **splits** when two items that are alike get different keys. Groups come out too small.
- A key **merges** when two items that are not alike get the same key. Groups come out too large.

The two faults have different cures. A key that splits is carrying something it should ignore, so throw more away or put it in a standard form. A key that merges has thrown away something that matters, so put it back.

Take a new example. A folk-song collector has thousands of tunes written as note numbers, where each number is one semitone above the last. Singers start on whatever note suits them, so two tunes count as the same if one is the other moved up or down by a fixed amount: `(60, 62, 64, 60)` and `(55, 57, 59, 55)` are one tune sung by two people. What key puts them together?

You can argue about candidates, or you can test them. The function below takes a sample of items, a key, and a slow but obviously correct test for "alike", and looks for a pair on which the two disagree.

### Python
```python
def key_fault(items, key, alike):
    for i, later in enumerate(items):
        for earlier in items[:i]:
            same_key = key(earlier) == key(later)
            if same_key != alike(earlier, later):
                return "merges" if same_key else "splits", earlier, later
    return None


def tune_shape(notes):
    return tuple(b - a for a, b in zip(notes, notes[1:]))
```

### JavaScript
```javascript
function keyFault(items, key, alike) {
  for (let i = 0; i < items.length; i++) {
    for (let j = 0; j < i; j++) {
      const sameKey = key(items[j]) === key(items[i]);
      if (sameKey !== alike(items[j], items[i])) {
        return [sameKey ? "merges" : "splits", items[j], items[i]];
      }
    }
  }
  return null;
}

function tuneShape(notes) {
  return notes.slice(1).map((note, i) => note - notes[i]).join(",");
}
```

Try it on all 320 tunes of three or four notes that use four neighbouring pitches, numbered 0 to 3. This is what it finds for seven candidate keys:

| Key | Result | Smallest fault |
| --- | --- | --- |
| The notes themselves | splits | `(0, 0, 0)` and `(1, 1, 1)` |
| The steps between notes, sorted | merges | `(0, 0, 1)` and `(0, 1, 1)` |
| The set of steps | merges | `(0, 0, 1)` and `(0, 1, 1)` |
| The length, and last note minus first | merges | `(0, 0, 0)` and `(0, 1, 0)` |
| Only up, down or same at each step | merges | `(0, 0, 1)` and `(0, 0, 2)` |
| Each note minus the lowest note | no fault | |
| The steps between notes, in order | no fault | |

The last two both work, and it is worth seeing why, because they are the two general ways to build a key. "Each note minus the lowest" moves every tune to a fixed place: of all the tunes that count as the same, it picks the one whose lowest note is 0. This is a *canonical form*, one agreed representative for each group. "The steps between notes" does not pick a representative. It keeps only facts that shifting cannot change, and enough of them to rebuild the tune once a starting note is given. Such facts are called *invariants*.

Both promises can now be proved in a line each. Shifting a tune changes no step, so tunes that are alike share the key: it never splits. And if two tunes have the same steps, add up the steps from the first note, and the tunes differ only by the difference of their first notes: it never merges.

Notice how small the faults are. All five bad keys fail on tunes of three notes. When a key is wrong, a tiny pair nearly always shows it, so a check over all tiny inputs is worth more than a check over a few large ones.

### A cupboard of keys

| Alike if they differ only by... | A key that works |
| --- | --- |
| order | the items sorted |
| order, where the items come from a short fixed list | a tuple of counts, one for each possible item |
| being read forwards or backwards | the smaller of the sequence and its reverse |
| the starting point on a loop | the smallest of all rotations |
| overall scale, such as recipes for 2 and for 6 | every amount divided by the greatest common divisor of them all |
| what the parts are called, as in Problem 4 | the first-appearance signature |
| the order of branches in a nested structure | numbers given out from the bottom up, as in Problem 15 |

"The smaller of" and "the smallest of" work because each member of a group sees the same set of candidates and must pick the same one. Any rule for picking would do, as long as it depends on the candidates alone and not on which of them you started from.

### What a key costs

A lookup is $O(1)$ only if hashing and comparing a key is. For a string or tuple of length $s$ both are $O(s)$, so a loop over $n$ such keys costs $O(n \cdot s)$, and the map holds $n \cdot s$ characters if every key is new. Python remembers the hash of a string after computing it once, but not that of every compound key, and it must still compare the contents on a match.

Long keys have two cures in this chapter. Problem 15 replaces them with small numbers given out on first sight. Problem 17 keeps a running fingerprint and never builds the long key at all.

One cure does not work, though it looks tempting: using `hash(x)` as the key in place of `x`, to save memory. It merges. `{hash(-1), hash(-2)}` has one member, and for strings a clash is only a matter of time. If you keep fingerprints without the items, you must either accept a wrong answer now and then, as the section on memory does openly, or go back and compare the items when fingerprints match.

## Why one pass is enough

The single-pass template looks almost too simple. Here are the arguments behind its main shapes, each with what happens when a condition is dropped.

### Pairs: look first, then add

*Claim.* If a pair of positions $i < j$ fits together, the loop finds it when it reaches $j$, and it never reports a position paired with itself.

*Proof.* Call the statement "on arriving at position $j$, the map holds exactly the items at positions $0$ to $j - 1$" the invariant. It is true at $j = 0$, when the map is empty. If it is true at $j$, the loop looks, then adds item $j$, so it is true at $j + 1$. Now take any fitting pair $i < j$. On arriving at $j$, item $i$ is in the map by the invariant, and the lookup asks for exactly the partner that would fit, so it is found. Item $j$ is not yet in the map, so it cannot be found as its own partner.

*Drop "look first".* With the two steps swapped, a payment of 90 and a single invoice of 45 pairs the invoice with itself.

*Drop "exactly the partner".* The lookup works because the fitting partner has one exact value. If any partner within 10 pence would do, there are 21 values to look up, and Problem 7 needed buckets. If any partner *smaller* than the item would do, no lookup answers the question at all, and the right tool is an ordered one.

### Only one position is kept

In Problem 1 the map keeps the first position of each amount, and in Problem 2 the last position of each badge. Many positions are thrown away. Why is that safe?

For Problem 2, suppose badge $b$ was scanned at positions $p < q$, both before $i$. If scan $i$ is within $k$ of $p$, it is also within $k$ of $q$, since $i - q < i - p$. So whenever the older position gives a match, the newer one gives a match too, and a closer one. The older one *adds nothing*, and it may be overwritten.

The direction of the inequality decides which to keep. If the question were for two scans *at least* $k$ apart, the same argument runs the other way and the first position is the one to keep. If the question were for two scans *exactly* $k$ apart, neither position covers for the other, and keeping only one is wrong: with scans `[17, 17, 5, 17]` and a gap of exactly 3, the map must still remember position 0 after position 1 has gone by. In that case, though, no map is needed, since the only candidate is `scans[i - k]`.

So before you overwrite an entry, say why the old value can never again be the only one that works. If you cannot, keep a list for each key, or a count.

### Groups: equal keys, equal kind

*Claim.* If the key neither splits nor merges, the map's lists are exactly the groups, in one pass and in any order of arrival.

*Proof.* Take two items. If they are alike they have the same key, so both are appended to the same list. If they are not alike their keys differ, so they are in different lists. This says nothing about order, so no order of arrival can change it.

*Drop the requirement that "alike" is transitive.* Transitive means that if A is like B and B is like C, then A is like C. Say two walks are alike when their lengths differ by at most 1 kilometre. Walks of 4, 5 and 6 kilometres would need 4 with 5, 5 with 6, but not 4 with 6. No key can do that, because equality of keys is transitive and this relation is not. When "alike" means "close", stop looking for a key. Either ask a different question, as Problem 7 does with its buckets and an explicit check, or treat the items as a graph and look for connected groups, as in Chapter 11.

This is a quick and useful test. Before designing a key, ask whether three items can form a chain whose ends do not match.

### Runs: count from the start only

Problem 6 counts a run only from a number whose lower neighbour is missing. Two facts make it right and fast.

Every run has exactly one such number, its smallest, so every run is counted, and counted once. That gives the correct answer. For speed, the inner loop that starts at $s$ steps over the members of the run that $s$ begins and over no others. Runs do not share members, so all the inner loops together take as many steps as there are distinct numbers, and the total is $O(n)$ although there is a loop within a loop.

*Drop the set.* If the outer loop runs over the original list, a number that appears $c$ times starts $c$ walks. The answer is still right. The cost is not: 1,000 copies of ticket 1, followed by tickets 2 to 1,000 once each, take about a million steps.

*Drop whole numbers.* The argument needs every member of a run to be reachable from the start by steps of exactly 1. With readings such as 4.1, 4.2 and 4.3 in floating point, `4.1 + 0.1` is `4.199999999999999`, and the walk stops at once. Multiply by ten and round first.

## Problem 8: Splitting the tape archive

A community radio station has one enormous reel of tape. On it, in the order they were broadcast, are recordings by local performers. The archivist will cut the reel into shorter ones without changing the order. Each performer asks for one thing: all of their recordings must end up on the same reel. What is the largest number of reels, and how long is each?

With segments by Ama, Bo, Ama, Cai, Dot, Cai, Dot, Eli, the answer is three reels, of 3, 4 and 1 segments.

**The slow way.** Consider each of the $n - 1$ gaps between segments. A cut there is allowed if no performer appears on both sides, which can be tested by collecting the performers on each side in two sets and comparing them. That is $O(n)$ for each gap and $O(n^2)$ in all.

**The insight.** First, notice that there is no choice to make. Whether a gap may be cut depends only on who appears on each side of it, and not on which other gaps are cut. So the largest number of reels comes from cutting *every* allowed gap. The problem has the word "largest" in it, but nothing is being optimised.

Second, a gap is allowed exactly when everyone heard before it has been heard for the last time. Record each performer's last position in a first pass. In a second pass, keep the furthest last position of anyone met so far, and call it the horizon. The horizon says how far the present reel must stretch. When the position catches up with the horizon, nobody on this reel appears again, and the reel can end.

| Position | Performer | Last heard at | Horizon | Cut after? |
| --- | --- | --- | --- | --- |
| 0 | Ama | 2 | 2 | no |
| 1 | Bo | 1 | 2 | no |
| 2 | Ama | 2 | 2 | yes, reel of 3 |
| 3 | Cai | 5 | 5 | no |
| 4 | Dot | 6 | 6 | no |
| 5 | Cai | 5 | 6 | no |
| 6 | Dot | 6 | 6 | yes, reel of 4 |
| 7 | Eli | 7 | 7 | yes, reel of 1 |

![Five performers drawn as bars from first to last recording over eight positions, with vertical cuts after positions 2 and 6](03-reels.svg)
<p align="center">Figure 5: Each bar runs from a performer's first recording to the last; a cut is allowed only where it crosses no bar</p>

### Python
```python
def split_reels(segments):
    last = {who: i for i, who in enumerate(segments)}
    reels = []
    start = horizon = 0
    for i, who in enumerate(segments):
        horizon = max(horizon, last[who])
        if i == horizon:
            reels.append(i - start + 1)
            start = i + 1
    return reels
```

### JavaScript
```javascript
function splitReels(segments) {
  const last = new Map();
  segments.forEach((who, i) => last.set(who, i));
  const reels = [];
  let start = 0;
  let horizon = 0;
  for (let i = 0; i < segments.length; i++) {
    horizon = Math.max(horizon, last.get(segments[i]));
    if (i === horizon) {
      reels.push(i - start + 1);
      start = i + 1;
    }
  }
  return reels;
}
```

The dictionary comprehension writes to the same key again and again, and the last write wins, which is exactly what is wanted here. Problem 1 needed `setdefault` for the opposite reason.

**Complexity.** Two passes with one map operation per segment: $O(n)$ time, and one entry for each performer.

**Another view.** Figure 5 shows that each performer is an interval, and that the reels are what you get when overlapping intervals are joined, as in Chapter 5. The joining there needs a sort. Here the tape already gives the intervals in order of their starts, so the sort is free and one running maximum is enough.

**Edge cases.** An empty tape gives no reels. If the first performer also closes the tape, there is one reel. A performer with a single recording forces nothing, as Bo shows: a bar one cell wide can never be crossed.

**If there is a limit.** Suppose a reel holds at most 60 segments. The pieces found above cannot be cut further, so any piece longer than 60 makes the request impossible, and you can say which performers are to blame. Otherwise, to use as few reels as possible, put pieces on a reel in order until the next one does not fit. That is a greedy rule in the sense of Chapter 14, and it works on the output of this function, not on the tape.

## Problem 9: Sourdough that grows by the same factor

A bakery class keeps many jars of starter, and whoever feeds a jar writes its weight in the log. Nobody writes down which jar it was. The teacher wonders how many ways there are to pick three entries, in log order, so that each weighs exactly `ratio` times the one before. Those are the possible histories of a jar that grew by the same factor twice.

With weights `[10, 20, 20, 40, 10, 20, 40, 80]` and a ratio of 2, the answer is 11.

**The slow way.** Three nested loops over all triples: $O(n^3)$. For 2,000 entries that is about 1.3 thousand million triples.

**A first improvement.** Fix the middle entry. If it weighs $w$, multiply the number of earlier entries weighing $w / r$ by the number of later entries weighing $w \cdot r$. Two maps, one for what is behind and one for what is ahead, make this $O(n)$. It is a good solution. It needs the whole log in advance, it needs care when $w$ is not divisible by $r$, and it does not extend to chains of four or five.

**The insight.** Until now every map was keyed by what an item *is*. Key it instead by what a partial answer is *waiting for*. A single entry of weight 10 is waiting for a 20. A pair (10, 20) is waiting for a 40. Keep two maps:

- `waiting[1][w]`: how many single entries need `w` to become a pair;
- `waiting[2][w]`: how many pairs need `w` to become a triple.

When an entry of weight `w` arrives, it completes `waiting[2][w]` triples. It turns `waiting[1][w]` singles into pairs, all of which now wait for `w * ratio`. And it is itself a new single, waiting for `w * ratio`.

| Weight | Triples completed | New pairs, waiting for | New single, waiting for | Total |
| --- | --- | --- | --- | --- |
| 10 | 0 | 0 | 20 | 0 |
| 20 | 0 | 1, for 40 | 40 | 0 |
| 20 | 0 | 1, for 40 | 40 | 0 |
| 40 | 2 | 2, for 80 | 80 | 2 |
| 10 | 0 | 0 | 20 | 2 |
| 20 | 0 | 2, for 40 | 40 | 2 |
| 40 | 4 | 3, for 80 | 80 | 6 |
| 80 | 5 | 2, for 160 | 160 | 11 |

Nothing in this is special to three, so the code takes the length of the chain as a parameter. For chains of four in the same log the answer is 6.

### Python
```python
def growth_chains(weights, ratio, length=3):
    waiting = [{} for _ in range(length)]
    complete = 0
    for weight in weights:
        for stage in range(length - 1, -1, -1):
            chains = 1 if stage == 0 else waiting[stage].get(weight, 0)
            if chains == 0:
                continue
            if stage == length - 1:
                complete += chains
            else:
                wanted = weight * ratio
                waiting[stage + 1][wanted] = waiting[stage + 1].get(wanted, 0) + chains
    return complete
```

### JavaScript
```javascript
function growthChains(weights, ratio, length = 3) {
  const waiting = Array.from({ length }, () => new Map());
  let complete = 0;
  for (const weight of weights) {
    for (let stage = length - 1; stage >= 0; stage--) {
      const chains = stage === 0 ? 1 : waiting[stage].get(weight) ?? 0;
      if (chains === 0) continue;
      if (stage === length - 1) {
        complete += chains;
      } else {
        const wanted = weight * ratio;
        waiting[stage + 1].set(wanted, (waiting[stage + 1].get(wanted) ?? 0) + chains);
      }
    }
  }
  return complete;
}
```

**Why the stages run backwards.** Each entry updates the later stages first. If it were handled as a new single first, it would then find itself waiting, and with a ratio of 1 it would be its own partner: the one-entry log `[5]` would contain a "triple". It is the template's rule, look before you add, applied to several maps at once. With any other ratio (and no weights of 0) the wrong order happens to do no harm, which is how the bug survives a careless set of tests. Four entries of 5 with a ratio of 1 should give the number of ways to choose three from four, which is 4.

**Complexity.** With chains of length $m$, each entry does $O(m)$ map operations: $O(nm)$ time, and at most $n$ keys in each of the $m - 1$ maps.

**Edge cases.** A log shorter than the chain gives 0. The code only ever multiplies, so there is no division to go wrong. If the ratio is fractional, such as 1.5, store it as two whole numbers, and wait for a weight only if `weight * top` divides exactly by `bottom`. The counts themselves grow quickly: 3,000 entries of the same weight with a ratio of 1 hold about 4.5 thousand million triples. Python does not mind, and JavaScript numbers stay exact up to $2^{53}$, so a much longer chain would need `BigInt`.

**Where else.** Any question of the form "how many times does this short pattern of events occur in order" fits: a login, then a password change, then a large payment, for the same account. The key is whatever ties the events together, and the stages are the events.

## Problem 10: Four racks of counterweights

Scenery in a small theatre hangs from ropes, and each rope is balanced by a cradle holding four weights. By house rule, one weight comes from each of four racks, so that no rack runs out. Given the weights on each rack and the load on the rope, count the ways of filling the cradle that balance it exactly. Two weights of the same size on one rack are two different ways.

With racks `[4, 7, 9]`, `[3, 5]`, `[6, 8, 11]` and `[2, 5, 6]` and a load of 22, there are 6 ways.

**The slow way.** Four nested loops make $n^4$ combinations when each rack has $n$ weights. Problem 1's idea removes one loop: choose three weights, and look up how many on the last rack weigh exactly what is missing. That is $n^3$ steps and a map with $n$ entries. It is an improvement, but an unbalanced one, with nearly all the work on one side.

**The insight.** Share the work out evenly. The first two racks can be combined in $n^2$ ways and so can the last two. Work out all the totals on the left, counting how often each occurs, and do the same on the right. Then each left total $t$ needs a right total of `load - t`, and that is a lookup. The partner is no longer a single item. It is a *half-solution*.

![Left totals 7, 9, 10, 12, 14 and right totals 8 to 17 with their counts; lines join the pairs that add up to 22](03-half-totals.svg)
<p align="center">Figure 6: Totals of the first two racks on the left, of the last two on the right; each line is a pair that makes 22, and its ways are the two counts multiplied</p>

Reading Figure 6 from the top: 9 needs 13, which occurs in 2 ways; 10 needs 12, 1 way; 12 occurs twice and needs 10, so 2 × 1 = 2 ways; 14 needs 8, 1 way. In all, 6. The total 7 needs 15, which the right side cannot make.

### Python
```python
def rack_totals(racks):
    totals = {0: 1}
    for rack in racks:
        fuller = {}
        for total, ways in totals.items():
            for weight in rack:
                fuller[total + weight] = fuller.get(total + weight, 0) + ways
        totals = fuller
    return totals


def balanced_loads(racks, load):
    middle = len(racks) // 2
    left = rack_totals(racks[:middle])
    right = rack_totals(racks[middle:])
    return sum(ways * right.get(load - total, 0) for total, ways in left.items())
```

### JavaScript
```javascript
function rackTotals(racks) {
  let totals = new Map([[0, 1]]);
  for (const rack of racks) {
    const fuller = new Map();
    for (const [total, ways] of totals) {
      for (const weight of rack) {
        fuller.set(total + weight, (fuller.get(total + weight) ?? 0) + ways);
      }
    }
    totals = fuller;
  }
  return totals;
}

function balancedLoads(racks, load) {
  const middle = Math.floor(racks.length / 2);
  const left = rackTotals(racks.slice(0, middle));
  const right = rackTotals(racks.slice(middle));
  let count = 0;
  for (const [total, ways] of left) count += ways * (right.get(load - total) ?? 0);
  return count;
}
```

`rack_totals` works for any number of racks. It starts with one way to weigh nothing, and each rack turns every total into several new ones. Equal totals fall together and their counts add up.

| Method, for 200 weights on each rack | Steps |
| --- | --- |
| Four loops | 1,600,000,000 |
| Three loops and a lookup | 8,000,000 |
| Two halves | 80,000 to build both halves, then at most 40,000 lookups |

**Complexity.** $O(n^2)$ time and $O(n^2)$ space for four racks. In general, $m$ racks take about $n^{m/2}$ of both, in place of $n^m$. This way of cutting an exponent in half is called *meet in the middle*, and it works whenever a choice splits into two independent parts whose results are simply added.

**When to fold all the racks instead.** Why not let `rack_totals` run over all four racks and look up the load? With weights spread over a wide range, the number of different totals grows nearly as fast as the number of combinations. Two random racks of 200 weights up to a million gave 39,492 different totals out of 40,000. But if every weight is a whole number of kilograms up to 50, four of them can never exceed 200, so there are at most 200 different totals whatever the size of the racks, and `rack_totals(racks).get(load, 0)` takes about $n \times 150$ steps for the last rack. That is the table over amounts from Chapter 13, found by a different road. Ask how many *different* totals there can be. If they are crowded, fold. If they are spread out, split.

**Memory.** The halves are the price. With 2,000 weights to a rack, each half has 4 million combinations, and a Python dict with that many entries takes 168 megabytes before counting the numbers in it. One easy saving is to store only one half: build the left map, then run through the right half with two loops and look each total up without storing it.

**Edge cases.** An empty rack makes every count 0, since a weight must come from each. With no racks at all, a load of 0 balances in exactly one way. Negative "weights", for a part of the cradle that pulls the other way, need no change.

## Problem 11: The longest row of postholes

An excavation has found dozens of postholes, dark circles in the soil where timber posts once stood, and logged each one as a pair of whole numbers: decimetres east and north of a corner peg. A wall leaves a straight row. What is the largest number of holes on one straight line?

**A plausible solution.** A line is fixed by its slope and by where it crosses the north axis. For every pair of holes, compute both and count how many pairs share them:

```text
for each pair of holes (x1, y1), (x2, y2):
    slope = (y2 - y1) / (x2 - x1)
    crossing = y1 - slope * x1
    pairs_on[slope, crossing] += 1
```

It fails at once on a wall that runs due north, with a division by zero. That can be patched with a special case. The next failure is worse, because nothing crashes. Take the three holes `(1, 0)`, `(4, 1)` and `(7, 2)`, which lie on one line with slope one third. The pairs starting from `(1, 0)` get a crossing of −0.3333333333333333, and the pair starting from `(4, 1)` gets −0.33333333333333326. The map sees two lines. The key *splits*, in the sense of the section on designing a key, because it contains the result of rounded arithmetic.

**The insight, in two parts.** First, get rid of the crossing. Fix one hole and look at the others from there. All holes in the same *direction* lie on the same line through it, so the direction alone is the key. Start a fresh map for each fixed hole.

Second, make the direction exact. From `(1, 1)` to `(7, 3)` is 6 east and 2 north. Divide both by their greatest common divisor and you get `(3, 1)`, the smallest whole step in that direction. Every hole further along the row reduces to the same pair. One more detail: a hole on the opposite side reduces to `(-3, -1)`, which is the same line, so choose one of the two for good. The code flips the signs whenever the step points west, or due south.

![Ten postholes on a grid with a line through the five that form a wall, and the reduced step from the first hole to each of the others](03-postholes.svg)
<p align="center">Figure 7: Seen from the hole at (1, 1), four others lie in direction (3, 1); no other direction occurs twice</p>

### Python
```python
from math import gcd


def bearing(here, there):
    dx, dy = there[0] - here[0], there[1] - here[1]
    shared = gcd(dx, dy)
    if dx < 0 or (dx == 0 and dy < 0):
        shared = -shared
    return dx // shared, dy // shared


def longest_posthole_row(log):
    holes = list(dict.fromkeys(log))
    best = min(len(holes), 1)
    for i, hole in enumerate(holes):
        if len(holes) - i <= best:
            break
        along = {}
        for other in holes[i + 1:]:
            way = bearing(hole, other)
            along[way] = along.get(way, 1) + 1
        best = max(best, max(along.values()))
    return best
```

### JavaScript
```javascript
function bearing(here, there) {
  let dx = there[0] - here[0];
  let dy = there[1] - here[1];
  let shared = Math.abs(dx);
  let rest = Math.abs(dy);
  while (rest !== 0) [shared, rest] = [rest, shared % rest];
  if (dx < 0 || (dx === 0 && dy < 0)) shared = -shared;
  return `${dx / shared},${dy / shared}`;
}

function longestPostholeRow(log) {
  const holes = [...new Map(log.map((hole) => [`${hole[0]},${hole[1]}`, hole])).values()];
  let best = Math.min(holes.length, 1);
  for (let i = 0; i < holes.length && holes.length - i > best; i++) {
    const along = new Map();
    for (let j = i + 1; j < holes.length; j++) {
      const way = bearing(holes[i], holes[j]);
      along.set(way, (along.get(way) ?? 1) + 1);
      best = Math.max(best, along.get(way));
    }
  }
  return best;
}
```

Each count starts at 1, for the fixed hole itself, so the first hole found in a direction makes 2. The loop looks only at *later* holes. That loses nothing: take the longest row, and the member of it that comes first in the log. When that one is fixed, all the others are later. And when so few holes are left that they could not beat the best row even if all of them lay on it, the search stops.

**Complexity.** For each of $n$ holes, a pass over the rest: $O(n^2)$ pairs. Each needs a greatest common divisor, which takes $O(\log C)$ steps for coordinates up to $C$. Space is $O(n)$, since the map is thrown away after each hole. Testing every pair against every third hole would be $O(n^3)$.

**Are slopes on their own safe as floats?** It is often said that they are not. For moderate numbers they are. Division in both languages is correctly rounded, so equal fractions such as 2/6 and 1/3 give exactly the same result: a bare slope never splits. It can merge, if two different slopes are closer together than floating-point numbers are, but two different fractions made from numbers below $2^{26}$, about 67 million, are always far enough apart. Beyond that it does happen: 134217727/134217728 and 134217728/134217729 are different, and as floats they are equal. What broke the plausible solution was the multiplication and subtraction after the division. The reduced pair needs no such analysis, which is a good reason to prefer it.

**Edge cases.** No holes give 0, one gives 1, and any two are in line. The same hole logged twice must be counted once: without the first line of the function, the step to a copy would be `(0, 0)`, and dividing by its greatest common divisor of 0 would fail. In JavaScript, the reduced step can contain `-0`, but a template string writes it as `0`, so the key is safe.

## Problem 12: Names in the washing-up jar

At a mountain hut, names go into a jar. At each meal, one name is drawn for the washing-up, and every name in the jar must have the same chance. People arrive and leave all day. Build a jar with three operations, each in constant time: put a name in, take a particular name out, and draw a name at random without removing it.

**What each structure can do.** A set of names adds and removes in constant time but cannot draw fairly. Python's `set.pop()` removes an *arbitrary* element, which is not a random one, and picking a random element from a set means copying it to a list first, at $O(n)$ a time. A plain array draws at once, by picking a random position, but to remove a name it must find it and close the gap, both $O(n)$.

**The insight.** Use both, and let the map tell you where each name is in the array. That removes the search. To remove the gap, use the fact that the order of names in the jar means nothing: take the *last* name, put it in the gap, and shorten the array by one.

![The jar as an array and a map, before and after Ferdia leaves: the last name moves into the gap and its entry in the map changes](03-duty-jar.svg)
<p align="center">Figure 8: Removing Ferdia from the middle; one name moves, two map entries change, and the array has no hole</p>

The two structures must always agree. Written as an invariant: for every name `n` in the map, `names[place[n]]` is `n`, and the two hold the same number of names. Every operation must restore it before it returns.

### Python
```python
import random


class DutyJar:
    def __init__(self, pick=random.randrange):
        self.names = []
        self.place = {}
        self.pick = pick

    def add(self, name):
        if name in self.place:
            return False
        self.place[name] = len(self.names)
        self.names.append(name)
        return True

    def remove(self, name):
        if name not in self.place:
            return False
        gap = self.place[name]
        last = self.names[-1]
        self.names[gap] = last
        self.place[last] = gap
        self.names.pop()
        del self.place[name]
        return True

    def draw(self):
        return self.names[self.pick(len(self.names))] if self.names else None
```

### JavaScript
```javascript
function dutyJar(pick = (n) => Math.floor(Math.random() * n)) {
  const names = [];
  const place = new Map();
  return {
    names,
    place,
    add(name) {
      if (place.has(name)) return false;
      place.set(name, names.length);
      names.push(name);
      return true;
    },
    remove(name) {
      if (!place.has(name)) return false;
      const gap = place.get(name);
      const last = names[names.length - 1];
      names[gap] = last;
      place.set(last, gap);
      names.pop();
      place.delete(name);
      return true;
    },
    draw() {
      return names.length ? names[pick(names.length)] : null;
    },
  };
}
```

**The line that goes wrong.** Many versions of `remove` delete the departing name from the map *first*, then move the last name and record its new place. Consider removing the name that is itself last, for instance the only name in the jar. The deletion takes it out of the map. Then "record the new place of the last name" puts it straight back in, because it is the last name. The array is empty, the map says the hut has a guest, and the next `add` of that name is refused. Doing the deletion last, as above, is right in every case, without a special test. The alternative is an explicit `if` for the last position. Either is fine, as long as you have run the case with one name.

**Complexity.** Every operation is a fixed number of map and array steps: $O(1)$ on average, with the usual occasional resize. Space is $O(n)$, with each name held twice by reference.

**Testing something random.** The class takes its random source as an argument. A test can pass a function that returns a chosen position, and check the result exactly. For the fairness itself, count: after removing one of six names, 50,000 draws should give each of the other five about 10,000, and the checks for this chapter accept anything between 9,400 and 10,600.

**Follow-ups.** If the same name may be in the jar several times, map each name to a *set* of places, and move the last copy into the gap in the same way. If the drawn name must also leave the jar, call `remove` on it. If some people have two chances and others one, this structure no longer fits, and a list of running totals with a binary search, Chapters 4 and 6, is the usual answer.

**A last idea, for the curious.** With the open-addressing table from the start of the chapter, no second structure is needed. Pick a slot at random, and if it holds no entry, pick again. Each entry occupies exactly one slot, so each is equally likely. As long as the table is, say, at least an eighth full, that is eight tries on average at worst. It would not be fair with a table that chains, because an entry alone in its bucket would be drawn more often than one that shares.

## Problem 13: Votes that can be taken back

A film club chooses its next film on a noticeboard. Members add a vote or withdraw one, and may change their minds as often as they like. After every change, the board must show the highest number of votes that any film has, and how many films share it.

| Event | Votes afterwards | Shown |
| --- | --- | --- |
| vote Harbour | Harbour 1 | 1 vote, 1 film |
| vote Lantern | Harbour 1, Lantern 1 | 1 vote, 2 films |
| vote Harbour | Harbour 2, Lantern 1 | 2 votes, 1 film |
| vote Moss | Harbour 2, Lantern 1, Moss 1 | 2 votes, 1 film |
| vote Lantern | Harbour 2, Lantern 2, Moss 1 | 2 votes, 2 films |
| withdraw Harbour | Harbour 1, Lantern 2, Moss 1 | 2 votes, 1 film |
| withdraw Lantern | Harbour 1, Lantern 1, Moss 1 | 1 vote, 3 films |

**The slow way.** Keep a count for each film, and take the maximum after every event. With $f$ films and $n$ events that is $O(nf)$.

If votes could only be added, no scan would be needed: the maximum can rise only to the count just changed, so one comparison is enough. Withdrawals break this. When Lantern drops from 2 to 1, is the maximum still 2? That depends on whether some *other* film has 2, and the counts alone cannot say without a scan. A heap with out-of-date entries, as in Chapter 8, would do it in $O(\log n)$ an event. There is something simpler.

**The insight.** Ask the map the question you are stuck on: how many films have exactly 2 votes? Keep a second map, from a number of votes to the number of films that have it. Every event moves one film from one count to the next, so it changes two entries of that map by 1. And the top can be maintained, because of one small fact:

*When a film leaves the top count and nobody is left there, the new top is exactly one lower.* The film that just left now has `top - 1` votes, so the top cannot be lower than that, and nobody has `top`, so it cannot be higher.

![Two charts of films stacked by their number of votes, before and after Lantern loses a vote: the column for two votes empties and the top moves down by one](03-vote-columns.svg)
<p align="center">Figure 9: Films stacked by number of votes; when the highest column empties, its last film has moved one column to the left, so that is where the new top is</p>

### Python
```python
def leading_votes(events):
    votes = {}
    films_with = {}
    top = 0
    leaders = []
    for action, film in events:
        before = votes.get(film, 0)
        after = before + 1 if action == "vote" else max(before - 1, 0)
        votes[film] = after
        films_with[before] = films_with.get(before, 0) - 1
        films_with[after] = films_with.get(after, 0) + 1
        if after > top:
            top = after
        elif top and films_with[top] == 0:
            top -= 1
        leaders.append((top, films_with[top] if top else 0))
    return leaders
```

### JavaScript
```javascript
function leadingVotes(events) {
  const votes = new Map();
  const filmsWith = new Map();
  let top = 0;
  const leaders = [];
  for (const [action, film] of events) {
    const before = votes.get(film) ?? 0;
    const after = action === "vote" ? before + 1 : Math.max(before - 1, 0);
    votes.set(film, after);
    filmsWith.set(before, (filmsWith.get(before) ?? 0) - 1);
    filmsWith.set(after, (filmsWith.get(after) ?? 0) + 1);
    if (after > top) top = after;
    else if (top > 0 && filmsWith.get(top) === 0) top--;
    leaders.push([top, top ? filmsWith.get(top) : 0]);
  }
  return leaders;
}
```

The entry `films_with[0]` counts films that lost all their votes, minus films that have just appeared for the first time, so it is not meaningful and may be negative. Nothing reads it, because a top of 0 is handled on its own. If you need it to be right, start it at the number of films in the programme.

**Complexity.** Each event is a fixed number of map operations: $O(1)$, so $O(n)$ for the whole log. Space is one entry for each film, and one for each different number of votes.

**Which film is leading?** Replace the number in the second map by the *set* of films with that count. Moving a film means deleting it from one set and adding it to another, both constant, and the leaders are the set at `top`. If ties should go to the film that reached the count first, keep the sets in order of insertion and take the first member; a JavaScript `Set` keeps that order by itself, and so does a Python `dict` with empty values. With both maps in place, "remove the most popular item" is constant as well.

**Edge cases.** A withdrawal from a film that has no votes is ignored: the count stays at 0. In production it would deserve a complaint, since it means that the log and the counts disagree. An event that changes nothing still produces a line of output, because the board is refreshed after every event.

**Why it needs steps of one.** The proof uses the fact that a count changes by 1. If one event could withdraw five votes, the top might fall by up to five, and the new top would have to be searched for downwards, one count at a time. If events can move counts by any amount, use a heap or a sorted structure after all.

## Problem 14: Lamps along the pier, lit one at a time

A long pier has numbered lamps. On the evening of a festival, volunteers light them in whatever order they reach them. After each lamp is lit, a sign at the entrance must show the longest unbroken stretch of lit lamps. Lamp numbers can be large and most lamps may never be lit.

If the order is 5, 8, 6, 9, 3, 7, 4, the sign shows 1, 1, 2, 2, 2, 5, 7.

**The slow way.** Run Problem 6 again after every lamp: $O(n)$ each time, $O(n^2)$ in all.

**The insight.** A new lamp can do only a few things. It starts a stretch, extends one, or joins two. To do that it needs the length of the stretch that ends just before it and of the one that begins just after it. So keep a map from lamp to the length of its stretch, and make sure that it is right *at the two ends of every stretch*.

The entries in the middle of a stretch would be costly to keep right, since joining two stretches of 1,000 lamps would mean 2,000 updates. So do not keep them right. Let them hold whatever length was true when they were last an end.

![The pier after six lamps and after seven: only the numbers at the ends of the stretch are up to date, and the ones between are old](03-pier-ends.svg)
<p align="center">Figure 10: Lengths stored in the map after lamp 7 and after lamp 4; shaded entries are at the ends and correct, and the pale ones are out of date and never read again</p>

**Is it safe to leave wrong values in the map?** It is, if nobody reads them, and that needs an argument. The code reads the map only at `lamp - 1` and `lamp + 1`, at a moment when `lamp` itself is not lit. If `lamp - 1` is lit and `lamp` is not, then `lamp - 1` is the right-hand end of its stretch, and ends are correct. The same holds on the other side. A lamp in the middle has lit neighbours on both sides, lamps never go out, and so no later lamp will ever ask for it.

| Lamp lit | Stretch on its left | On its right | Joined length | Written at | Longest |
| --- | --- | --- | --- | --- | --- |
| 5 | 0 | 0 | 1 | 5 | 1 |
| 8 | 0 | 0 | 1 | 8 | 1 |
| 6 | 1 | 0 | 2 | 6, 5 | 2 |
| 9 | 1 | 0 | 2 | 9, 8 | 2 |
| 3 | 0 | 0 | 1 | 3 | 2 |
| 7 | 2 | 2 | 5 | 7, 5, 9 | 5 |
| 4 | 1 | 5 | 7 | 4, 3, 9 | 7 |

### Python
```python
def pier_stretches(lamps):
    stretch = {}
    longest = 0
    after_each = []
    for lamp in lamps:
        if lamp not in stretch:
            left = stretch.get(lamp - 1, 0)
            right = stretch.get(lamp + 1, 0)
            joined = left + 1 + right
            stretch[lamp] = joined
            stretch[lamp - left] = joined
            stretch[lamp + right] = joined
            longest = max(longest, joined)
        after_each.append(longest)
    return after_each
```

### JavaScript
```javascript
function pierStretches(lamps) {
  const stretch = new Map();
  let longest = 0;
  const afterEach = [];
  for (const lamp of lamps) {
    if (!stretch.has(lamp)) {
      const left = stretch.get(lamp - 1) ?? 0;
      const right = stretch.get(lamp + 1) ?? 0;
      const joined = left + 1 + right;
      stretch.set(lamp, joined);
      stretch.set(lamp - left, joined);
      stretch.set(lamp + right, joined);
      longest = Math.max(longest, joined);
    }
    afterEach.push(longest);
  }
  return afterEach;
}
```

The new lamp gets an entry even when it lands in the middle, because `lamp not in stretch` is also the test for "already lit". Its value then does not matter; its presence does.

**Complexity.** Two lookups and at most three writes for each lamp: $O(1)$ on average, whatever the lengths of the stretches. Space is one entry for each lit lamp, not for each lamp on the pier.

**Compared with Problem 6.** That solution needs all the numbers before it starts. This one gives an answer after every arrival, and its last answer is the answer to Problem 6, so it could replace it. It is a little harder to explain, which is why the simpler one comes first.

**If lamps can go out.** Then the argument fails at the words "lamps never go out". Lamp 6 going out would leave 5 as an end, and the length stored at 5 is wrong. Two ways are open. If the whole list of events is known in advance and lamps *only* go out, process it backwards: read in reverse, every extinguished lamp is a lamp being lit. If lamps go on and off in any order, keep the stretches in an ordered structure and split them, at $O(\log n)$ an event.

**A close relative.** Joining groups that meet is also the business of the union-find structure in Chapter 11, which handles any pattern of connections. Here each group is an interval, with exactly two places where it can grow, and that is why a plain map is enough.

## Problem 15: Repeated sub-assemblies

A maker of flat-pack furniture describes each product as a nested list. A string is a part. A list is an assembly, made of parts and smaller assemblies, in no particular order. Any assembly that occurs more than once can be put together in advance, so the planner wants every repeated assembly, with its number of copies.

```text
["carcass",
 ["front", ["rail", "screw"], ["rail", "screw"]],      a drawer
 [["screw", "rail"], "front", ["rail", "screw"]],      the same drawer, listed differently
 ["panel", ["rail", "screw"]]]                         a door
```

The answer is `["rail", "screw"]` five times and the drawer twice.

**A plausible solution.** Turn every assembly into text, with its contents sorted so that order does not matter, and count the texts. That is Problem 5's method, and it is correct. Its cost is hidden in the length of the texts. The text of an assembly contains the texts of everything inside it, so a rail deep down is written out again at every level above. For a chain of 100 assemblies, each holding a rail and the next assembly, all the texts together have 35,650 characters. For a chain of 400 they have 562,600. Four times the parts cost sixteen times the text.

**The insight.** The text is needed only to tell whether two assemblies are equal. A number does that as well, if equal assemblies get equal numbers and different ones get different numbers. So give out numbers from the inside to the outside. Each new kind of thing gets the next free number. An assembly is then described by the sorted numbers of its direct contents, which is a short key, and looking that key up in a map gives the assembly its own number.

![The furniture drawn as a tree with a number at every node; equal assemblies carry equal numbers](03-assembly-numbers.svg)
<p align="center">Figure 11: Numbers given out from the bottom up; both drawers become (1, 4, 4) and so both are number 5</p>

| Thing | Key looked up | Number |
| --- | --- | --- |
| carcass | `"carcass"` | 0 |
| front | `"front"` | 1 |
| rail | `"rail"` | 2 |
| screw | `"screw"` | 3 |
| rail and screw, in any order | `(2, 3)` | 4 |
| a drawer, either way round | `(1, 4, 4)` | 5 |
| panel | `"panel"` | 6 |
| the door | `(4, 6)` | 7 |
| the whole product | `(0, 5, 5, 7)` | 8 |

### Python
```python
def repeated_assemblies(product):
    number_of = {}
    copies = {}
    example = {}

    def number(item):
        if isinstance(item, str):
            return number_of.setdefault(item, len(number_of))
        key = tuple(sorted(number(part) for part in item))
        n = number_of.setdefault(key, len(number_of))
        copies[n] = copies.get(n, 0) + 1
        example.setdefault(n, item)
        return n

    number(product)
    return [(example[n], count) for n, count in copies.items() if count > 1]
```

### JavaScript
```javascript
function repeatedAssemblies(product) {
  const numberOf = new Map();
  const copies = new Map();
  const example = new Map();

  function numberFor(key) {
    if (!numberOf.has(key)) numberOf.set(key, numberOf.size);
    return numberOf.get(key);
  }

  function number(item) {
    if (typeof item === "string") return numberFor("part " + item);
    const n = numberFor("made of " + item.map(number).sort((a, b) => a - b).join(","));
    copies.set(n, (copies.get(n) ?? 0) + 1);
    if (!example.has(n)) example.set(n, item);
    return n;
  }

  number(product);
  return [...copies].filter(([, count]) => count > 1).map(([n, count]) => [example.get(n), count]);
}
```

**Why the numbers can be trusted.** The claim is that two things get the same number exactly when they are the same. For parts, that is what the map does. For assemblies, argue by depth. Suppose the claim holds for everything nested less deeply than the two assemblies in hand. If the two have the same contents, their contents have the same numbers, so the sorted lists agree and the map gives one number. If they differ, some content occurs a different number of times, so some number does, and the lists differ. This is the two promises of "Designing a key" once more, proved from the bottom up.

**Two kinds of thing in one map.** Parts and assemblies share the number map, so their keys must not be confused. In Python a string never equals a tuple, so nothing needs doing. In JavaScript every key here is a string, and a part that some joker has named `2,3` would look like an assembly. The words `part` and `made of` in front of the keys keep them apart.

**Complexity.** Let $N$ be the number of items in the whole description. Each item appears in the key of exactly one assembly, the one directly around it, so all the keys together have $N$ entries, and the sorting costs at most $O(N \log N)$. Text keys can take $O(N^2)$, as the chain shows.

**The name for this.** Replacing each distinct value by one small number, or one shared copy, is called *interning*. Compilers do it to names, and to whole expressions, so that comparing two of them takes one step. Whenever long keys are compared again and again, intern them once and compare the numbers.

**Edge cases.** An empty assembly has the empty key, and all empty assemblies are equal. The function calls itself once for each level of nesting, and in Python the generator inside `sorted` takes a stack frame of its own, so the default recursion limit of 1,000 is reached at about 490 levels. No wardrobe is that deep. If your data might be, Chapter 10 shows how to replace such recursion with a stack. If the order of contents does matter, as in a recipe, leave out the sort.

## Problem 16: The sluice gates after a thousand million tides

Eight sluice gates stand in a ring around a harbour basin. An old mechanism moves them at each tide, by one rule: a gate with at least one open neighbour changes over, from open to shut or from shut to open, and a gate whose two neighbours are both shut stays as it is. All gates move at the same moment. Given the gates now, written as `O` for open and `.` for shut, how do they stand after a given number of tides, which may be a thousand million?

**The slow way.** Work out one tide after another. Each takes a fixed number of steps, so 1,000 tides are instant. A thousand million would take about 26 minutes in Python on the laptop used here.

**The insight.** The next position depends on the present position and on nothing else. Eight gates have only $2^8 = 256$ positions. So within 256 tides some position must come back, and from then on everything repeats exactly. Store the number of the tide at which each position was first seen. When one turns up for the second time, you know the length of the loop, and the remaining tides can be reduced to a remainder.

![Nine positions of the gates, tides 0 to 8, with an arrow from tide 8 back to tide 3](03-sluice-loop.svg)
<p align="center">Figure 12: Starting from "...O..OO"; tide 9 would give the position of tide 3, so tides 3 to 8 repeat for ever</p>

In Figure 12 the first repeat is the position of tide 3, met again at tide 9. The loop has 9 − 3 = 6 tides. A thousand million tides is 3 tides to reach the loop and then 999,999,997 more, which leaves a remainder of 1 when divided by 6. So the position is the one after 3 + 1 = 4 tides, `.OOOOOO.`.

Note that the starting position is *not* in the loop. A common slip is to compute `history[tides % loop]`, as if the loop began at tide 0. For this example that is `history[4]` as well, since 1,000,000,000 leaves 4 when divided by 6, so the example would not reveal the mistake. For 9 tides the slip is right again. For 6, 7 and 8 tides it is wrong. One large number is a poor test here; compare every number of tides from 0 to 20 with the slow way instead.

### Python
```python
def next_tide(gates):
    after = []
    for i, gate in enumerate(gates):
        neighbours = gates[i - 1] + gates[(i + 1) % len(gates)]
        if "O" in neighbours:
            gate = "." if gate == "O" else "O"
        after.append(gate)
    return "".join(after)


def gates_after(gates, tides):
    seen = {}
    history = []
    while gates not in seen:
        if len(history) == tides:
            return gates
        seen[gates] = len(history)
        history.append(gates)
        gates = next_tide(gates)
    start = seen[gates]
    loop = len(history) - start
    return history[start + (tides - start) % loop]
```

### JavaScript
```javascript
function nextTide(gates) {
  const n = gates.length;
  let after = "";
  for (let i = 0; i < n; i++) {
    const stirred = gates[(i + n - 1) % n] === "O" || gates[(i + 1) % n] === "O";
    after += stirred === (gates[i] === "O") ? "." : "O";
  }
  return after;
}

function gatesAfter(gates, tides) {
  const seen = new Map();
  const history = [];
  while (!seen.has(gates)) {
    if (history.length === tides) return gates;
    seen.set(gates, history.length);
    history.push(gates);
    gates = nextTide(gates);
  }
  const start = seen.get(gates);
  const loop = history.length - start;
  return history[start + ((tides - start) % loop)];
}
```

**Complexity.** At most one entry for each possible position. If the first repeat comes after $s$ positions, the cost is $s$ tides of work and $s$ stored positions, whatever the number of tides asked for. Among all starting positions of eight gates, the longest path before a repeat has 10 positions. With 14 gates it is 120, out of 16,384 possible.

**What must be in the key.** The method depends on one condition: the key must hold *everything* that the future depends on. Suppose the mechanism is greased every seventh tide and skips a move then. Now the same gates at a greasing tide and at an ordinary one have different futures, and the key must become the pair of the gates and the tide number modulo 7. Leaving that out does not crash. It finds a "repeat" that is none, and jumps to a wrong answer. If the rule involved the weather, no key would be enough, since nothing makes the weather repeat.

The other condition is that the number of positions be finite, and small in practice. A process that carries a growing total never returns to the same state. Sometimes part of it does repeat: if each tide also adds to a count of the gates moved, leave the count out of the key, and when the positions repeat, multiply the count for one loop by the number of loops skipped.

**With almost no memory.** If storing the positions is too much, two walkers moving at different speeds find the loop with two positions in memory, as Chapter 9 does for a chain that loops back. The map is quicker to write and visits each position once; the two walkers go over the same ground several times.

**Edge cases.** With 0 tides the answer is the starting position, and the check inside the loop returns before any move is made. If the gates come to rest, as when all are shut, the loop has length 1, and the remainder is always 0.

## Problem 17: A stretch of knitting that occurs twice

A long knitting chart is written as one letter for each row: `K` for a knit row, `P` for purl, `T` for twist. The designer wants to print a shorter chart that says "repeat from row 1", and asks for the first block of `length` rows that has occurred before. Return where it was first and where it occurs again. The two may overlap.

In `KPKTPKPKTKK` with a length of 4, the block `KPKT` at 0 comes back at 5. That is the first repeat.

**The obvious way.** Keep a map from each block to its first position. It is correct and short. But cutting out and hashing a block of $L$ letters takes $O(L)$, for each of about $n$ positions, and the map holds $n$ blocks of $L$ letters. For a chart of 100,000 rows and a block of 5,000 that is nearly 500 million characters.

**The insight.** Neighbouring blocks are almost the same: the next one loses a letter at the front and gains one at the back. If the key were a *number* that could be brought up to date in one step, no block would have to be read in full.

Write K as 1, P as 2 and T as 3, and read a block as a decimal number. `KPKT` is 1213. To slide along by one, remove the first digit, move the rest one place to the left, and add the new digit:

$$(1213 - 1 \times 1000) \times 10 + 2 = 2132$$

and 2132 is `PKTP`, the next block. Three operations, whatever the length.

![The chart with a window of four letters moving one step, and the arithmetic that turns 1213 into 2132](03-rolling-mark.svg)
<p align="center">Figure 13: Sliding the window by one row; the number loses its first digit, shifts, and gains a last one</p>

For long blocks these numbers would be enormous, so keep only the remainder after division by a fixed modulus. The three operations work on remainders just as well. With modulus 97, 1213 becomes 49, and the leading place value 1000 becomes 30. Sliding gives $(49 - 1 \times 30) \times 10 + 2 = 192$, whose remainder is 95, and 2132 indeed leaves 95 when divided by 97.

The price is that different blocks can now share a number. Remainders only narrow the search. When the number has been met before, compare the actual rows, and remember every position that has this number and not just the first.

### Python
```python
def repeated_block(rows, length, base=257, modulus=67108859):
    if length <= 0 or length > len(rows):
        return None
    lead = pow(base, length - 1, modulus)
    mark = 0
    starts = {}
    for end, row in enumerate(rows):
        if end >= length:
            mark = (mark - ord(rows[end - length]) * lead) % modulus
        mark = (mark * base + ord(row)) % modulus
        start = end - length + 1
        if start < 0:
            continue
        for earlier in starts.setdefault(mark, []):
            if rows[earlier:earlier + length] == rows[start:end + 1]:
                return earlier, start
        starts[mark].append(start)
    return None
```

### JavaScript
```javascript
function repeatedBlock(rows, length, base = 257, modulus = 67108859) {
  if (length <= 0 || length > rows.length) return null;
  let lead = 1;
  for (let i = 1; i < length; i++) lead = (lead * base) % modulus;
  let mark = 0;
  const starts = new Map();
  for (let end = 0; end < rows.length; end++) {
    if (end >= length) {
      const leaving = (rows.charCodeAt(end - length) * lead) % modulus;
      mark = (mark - leaving + modulus) % modulus;
    }
    mark = (mark * base + rows.charCodeAt(end)) % modulus;
    const start = end - length + 1;
    if (start < 0) continue;
    if (!starts.has(mark)) starts.set(mark, []);
    for (const earlier of starts.get(mark)) {
      if (rows.slice(earlier, earlier + length) === rows.slice(start, end + 1)) return [earlier, start];
    }
    starts.get(mark).push(start);
  }
  return null;
}
```

A number built this way is called a *rolling hash*, and its use for searching text goes back to Richard Karp and Michael Rabin. The base 257 is larger than any one-byte character code, and the modulus is the largest prime below $2^{26}$. The size is chosen for JavaScript: a remainder times the base, or times a character code, stays far below $2^{53}$, so every product is exact.

**Is the comparison really necessary?** Work it out. A chart of 100,000 rows has nearly 5 thousand million pairs of blocks. If each pair of different blocks agrees by accident once in 67 million, there should be about 75 false matches. In a trial with 100,000 random rows and blocks of 30, there were 67, and not one true repeat. Without the comparison, the function would have returned nonsense. In Python, whose whole numbers have no upper limit, a modulus near $2^{61}$ makes an accident very unlikely, but someone who knows the base and the modulus can construct blocks that clash on purpose. Comparing on a match is cheap insurance.

**Complexity.** Updating the number is $O(1)$ for each row, so the scan takes $O(n)$. A true repeat costs one comparison of $O(L)$ and ends the search. Each false match costs $O(L)$ as well, because both blocks are cut out to be compared, and with this modulus false matches are rare. Space is one number and one position for each row. In the worst case, if an opponent makes everything clash, it is as slow as comparing all pairs.

**The slip that undoes it.** An early draft of this function cut out the block at the top of the loop, "to have it ready", and compared it later. The answers were right, and every step read $L$ letters again, so the clever arithmetic had bought nothing. Slices are not free. Cut only when there is something to compare.

**Edge cases.** A length of 0, or longer than the chart, returns nothing. With length 1 the question becomes "which row type occurs twice first?". JavaScript's `charCodeAt` works on units of 16 bits, so for text with emoji a block could begin in the middle of a character; for charts of plain letters that cannot happen.

**The follow-up everyone asks.** What is the *longest* block that occurs twice? If a block of length 20 repeats, so does its beginning of length 19. So the lengths that repeat run from 1 up to some limit and then stop, and binary search, Chapter 6, finds the limit with about $\log_2 n$ calls. Exercise 12 has the code.

## Problem 18: Who is keeping the line busy?

A helpline for museum visitors gets millions of calls a day. The operator suspects that a handful of numbers account for a large share of them, and asks for every caller responsible for *more than* one call in `k`. The log can be read from start to end as often as you like, but the little machine that reads it has room for only `k - 1` counters.

With the calls `A B A C A D B A C A E A` and `k = 3`, the answer is caller A alone, who made 6 of the 12 calls. More than 4 are needed.

**With enough memory** this is a counting map and a filter. The map has an entry for every different caller, perhaps millions, although at most `k - 1` callers can be in the answer: if `k` callers each made more than one call in `k`, there would be more calls than there are.

**A plausible way to save memory.** Keep `k - 1` counters. When a new caller arrives and all are in use, throw out the smallest and start the newcomer at 1. Five calls are enough to break it: `A A B B C` with `k = 3`. After four calls the counters are A 2 and B 2. C arrives, one of them is thrown out, and A is gone. Yet A made 2 calls of 5, which is more than a third. The counter for A had real information in it, and one stray call destroyed all of it.

**The insight.** Let the stray call do *limited* damage, and spread it evenly. When a newcomer finds all counters taken, do not store the newcomer, and take 1 off every counter. Think of it as setting aside a group of `k` calls from `k` *different* callers: the newcomer, and one from each counter. Those `k` calls cancel each other out.

![The twelve calls, with three groups of three different callers crossed out together and three calls by A left over](03-cancelled-calls.svg)
<p align="center">Figure 14: With k = 3, each cancellation removes three calls by three different callers; whoever has more than a third cannot be cancelled completely</p>

| Call | Counters afterwards | |
| --- | --- | --- |
| A | A 1 | |
| B | A 1, B 1 | |
| A | A 2, B 1 | |
| C | A 1 | C, A and B cancel |
| A | A 2 | |
| D | A 2, D 1 | |
| B | A 1 | B, A and D cancel |
| A | A 2 | |
| C | A 2, C 1 | |
| A | A 3, C 1 | |
| E | A 2 | E, A and C cancel |
| A | A 3 | |

**Why no frequent caller is lost.** Let there be $n$ calls. Each cancellation uses up $k$ calls, so there are at most $n / k$ cancellations. Each takes at most one call from any one caller. A caller with more than $n / k$ calls therefore has at least one left at the end, and so still has a counter.

The reverse is not true. A caller who still has a counter need not be frequent: change the last call to F and the counters end as A 2, F 1, though F called once. So the first pass gives a list of at most `k - 1` *suspects* that is sure to contain everyone we want, and a second pass counts those few exactly.

### Python
```python
def frequent_callers(calls, k):
    counters = {}
    for caller in calls:
        if caller in counters:
            counters[caller] += 1
        elif len(counters) < k - 1:
            counters[caller] = 1
        else:
            for name in list(counters):
                counters[name] -= 1
                if counters[name] == 0:
                    del counters[name]
    exact = dict.fromkeys(counters, 0)
    for caller in calls:
        if caller in exact:
            exact[caller] += 1
    return sorted(name for name, count in exact.items() if count * k > len(calls))
```

### JavaScript
```javascript
function frequentCallers(calls, k) {
  const counters = new Map();
  for (const caller of calls) {
    if (counters.has(caller)) {
      counters.set(caller, counters.get(caller) + 1);
    } else if (counters.size < k - 1) {
      counters.set(caller, 1);
    } else {
      for (const [name, count] of counters) {
        if (count === 1) counters.delete(name);
        else counters.set(name, count - 1);
      }
    }
  }
  const exact = new Map([...counters.keys()].map((name) => [name, 0]));
  for (const caller of calls) {
    if (exact.has(caller)) exact.set(caller, exact.get(caller) + 1);
  }
  return [...exact.keys()].filter((name) => exact.get(name) * k > calls.length).sort();
}
```

This is the Misra–Gries method, published in 1982. With `k = 2` there is a single counter, and it finds a caller with more than half of all calls: that case is widely known as majority voting.

**Complexity.** The cancelling loop touches `k - 1` counters, which looks like $O(nk)$. But every step of it removes 1 from a counter, and each 1 was put there by one earlier call. There cannot be more removals than calls, so all cancelling together costs $O(n)$. The whole is $O(n)$ time and $O(k)$ space, in two passes.

**Edge cases.** "More than one in `k`" is strict. With `A B C` and `k = 3` nobody qualifies, and the code multiplies in place of dividing, `count * k > n`, so that no rounding is involved. With `k = 1` there are no counters and no answers, which is right, because nobody can make more than all the calls.

**If only one pass is possible**, as with a live stream, you must report the suspects as they are, together with a bound. Each counter is too low by at most the number of cancellations, which is at most $n / k$. With `k = 1000`, every count is right to within a thousandth of the traffic. That is often all that a dashboard needs.

Compare this problem with Problem 2. There the map could forget old entries because the question was about the *recent* past. Here nothing may be forgotten outright, and the map stays small only because the question is about large shares. Before you accept a memory limit, ask which part of the question allows you to forget.

## Counting the steps

"Constant on average" hides three questions: constant compared with what, averaged over what, and what happens when the average does not hold? The small map from the start of the chapter counts its own steps, so it can answer.

### Python
```python
def lookup_steps(load, hash_of, spacing=1, size=1024):
    table = TinyMap(hash_of, size, limit=1)
    count = int(load * size)
    for i in range(count):
        table.set(i * spacing, i)
    table.steps = 0
    for i in range(count):
        table.get(i * spacing)
    present = table.steps / count
    table.steps = 0
    for i in range(count, 2 * count):
        table.get(i * spacing)
    return present, table.steps / count


def run_steps(tickets):
    numbers = set(tickets)
    from_every = from_starts = 0
    for n in numbers:
        length = 0
        while n + length in numbers:
            length += 1
        from_every += length
        if n - 1 not in numbers:
            from_starts += length
    return from_every, from_starts
```

### JavaScript
```javascript
function lookupSteps(load, hashOf, spacing = 1, size = 1024) {
  const table = tinyMap(hashOf, size, 1);
  const count = Math.floor(load * size);
  for (let i = 0; i < count; i++) table.set(i * spacing, i);
  table.steps = 0;
  for (let i = 0; i < count; i++) table.get(i * spacing);
  const present = table.steps / count;
  table.steps = 0;
  for (let i = count; i < 2 * count; i++) table.get(i * spacing);
  return [present, table.steps / count];
}

function runSteps(tickets) {
  const numbers = new Set(tickets);
  let fromEvery = 0;
  let fromStarts = 0;
  for (const n of numbers) {
    let length = 0;
    while (numbers.has(n + length)) length++;
    fromEvery += length;
    if (!numbers.has(n - 1)) fromStarts += length;
  }
  return [fromEvery, fromStarts];
}
```

### How full is too full?

`lookup_steps` fills a table to a given load and then measures the average number of slots visited, first for keys that are present and then for keys that are not. These are the results for a table of 32,768 slots with the scrambling hash.

| Load | Steps, key present | Steps, key absent |
| --- | --- | --- |
| 0.25 | 1.2 | 1.4 |
| 0.50 | 1.5 | 2.5 |
| 0.67 | 2.0 | 5.0 |
| 0.75 | 2.5 | 8.0 |
| 0.90 | 5.4 | 49.5 |
| 0.95 | 9.3 | 141.1 |

![Steps per lookup against load: both curves are flat up to about half full and then climb, the one for absent keys far more steeply](03-load-curve.svg)
<p align="center">Figure 15: Average steps in the small map as it fills; dots are measured, lines are the known formulas for linear probing</p>

Absent keys cost more because a search for them cannot stop at a match: it has to walk to the end of the whole cluster of occupied slots. And clusters feed themselves. The longer one is, the more likely it is that the next key lands somewhere in it and makes it longer still. For a good hash the averages are close to $\frac{1}{2}\left(1 + \frac{1}{1 - a}\right)$ and $\frac{1}{2}\left(1 + \frac{1}{(1 - a)^2}\right)$ at load $a$, which are the lines in the figure.

Two-thirds full costs 2 steps to find a key and 5 to miss one. Nine-tenths full costs 50 to miss one, and saves only a quarter of the memory. That is the trade behind the growth limit in every real implementation. They differ in the details: CPython spreads collisions over the table with a less regular sequence of probes than "the next slot", which avoids most of the clustering.

Notice what does *not* appear in the table: the number of entries. The cost depends on the load alone, and growing keeps the load bounded. That is the whole reason why a lookup among a million keys costs about the same as one among a hundred.

### When the keys have a pattern

Now leave out the scrambling and let each number be its own hash. For the keys 0, 1, 2, 3 and so on, this is perfect: every key gets a slot of its own, and a lookup takes 1.0 steps. For the keys 0, 64, 128, 192 and so on, in a table of 1,024 slots that is half full, it takes 16.5 steps to find a key and 33 to miss one. All 512 keys are multiples of 64, so only 16 slots are ever chosen as a starting point. With scrambling, the same keys take 1.5 and 2.7.

Regular keys are common in practice: sizes rounded to a multiple of 8, times rounded to the minute, codes that all end in 00. When you write a hash of your own, mix the bits.

### When the keys are chosen against you

The last question is what an opponent can do. In CPython a whole number is its own hash, up to a point: it is reduced modulo $2^{61} - 1$ on a 64-bit build. So every multiple of $2^{61} - 1$ has hash 0. Building a set from such numbers, against building one from 1, 2, 3 and so on, took this long:

| Numbers | Ordinary | Multiples of $2^{61} - 1$ |
| --- | --- | --- |
| 2,000 | 0.03 ms | 32 ms |
| 4,000 | 0.04 ms | 140 ms |
| 8,000 | 0.15 ms | 534 ms |
| 16,000 | 0.18 ms | 2,230 ms |

Each doubling costs four times as much: the $O(n^2)$ of the worst case, plain to see. The 16,000 numbers fit in less than 400 kilobytes of JSON. If your service parses numbers from strangers and uses them as keys, limit how many it accepts in one request, or convert them to strings first, whose hashes are seeded.

### Where the slow way wins

A list of names was searched for a name that is not in it, and so was a set.

| Names | List | Set |
| --- | --- | --- |
| 1 | 39 ns | 29 ns |
| 4 | 77 ns | 31 ns |
| 16 | 222 ns | 29 ns |
| 64 | 651 ns | 32 ns |
| 1,000 | 9,082 ns | 32 ns |

For four names the difference is 46 thousand-millionths of a second. Nobody will ever notice it, and a list keeps order and duplicates. Reach for a set when the collection can grow, or when the search sits inside a loop.

Inside a loop it adds up quickly. Problem 1 was run on amounts with no matching pair, so that both versions had to finish.

![Time in microseconds for 10 to 4,000 invoices on logarithmic scales: all pairs climbs twice as steeply as the map](03-pair-times.svg)
<p align="center">Figure 16: Problem 1 without a match; at 10 invoices the two are close, at 4,000 the map is about 540 times faster</p>

On scales where each step is ten times the last, a straight line's steepness shows the power of $n$. The line for all pairs climbs two decades for each decade of invoices, and the map's line climbs one. The same shape appears in Problem 6: on a pile holding one unbroken run of 4,000 tickets, `run_steps` counts 8,002,000 steps when every ticket starts a count and 4,000 when only the start of the run does. On 4,000 tickets with no two adjacent, both count 4,000. The careless version looks fine on random data and fails on the very data the question is about.

## When memory runs short

A map trades memory for time, and sometimes the memory is not there. A Python set of a million short strings needs about 34 megabytes for its table alone, and the strings themselves take more than that again. Problem 18 showed one way out, for a question that allowed some forgetting. Here are two more.

### Split by hash

Two files each hold a thousand million order numbers, and you want the numbers that occur in both. Neither file fits in memory.

Read the first file and write each number to one of 200 smaller files, chosen by `fingerprint(number) % 200`. Do the same with the second file and 200 more. A number that occurs in both must have gone to parts with the same index, because the index depends on the number alone. So load part 0 of the first file into a set, check part 0 of the second against it, throw the set away, and go on to part 1. Each set holds about 5 million numbers. Everything is read twice and written once, always from start to end, which is the way disks like it.

Databases join large tables this way, and systems that spread work over many machines do the same with machines in place of files. Three things go wrong with it in practice.

- **The hash must be the same everywhere.** Python's `hash()` of a string changes from one process to the next, so two programs that split two files with it will disagree about where things belong. Use a fixed function such as `zlib.crc32`, or one from `hashlib`.
- **One key can be heavy.** If a third of all records have the same customer number, one part has a third of the data, whatever the hash. Splitting again does not help, since equal keys stay together. Such keys need treatment of their own.
- **Splitting twice needs two hashes.** If a part is still too large, splitting it with the same function modulo 200 puts all of it into one part again. Use a different function, or a different seed.

### A set that may say yes by mistake

Sometimes a wrong "yes" costs little and a wrong "no" would be serious. A library van carries a small computer that should warn the driver when a reader's card has been reported lost. Checking a card against the central list takes a slow radio link. If the van could say "certainly not on the list" by itself for nearly every card, the link would hardly be used.

A *Bloom filter* does that in a few bits for each item. It is a row of bits, all 0 at first. To add an item, compute several positions from it, with several hash functions, and set the bit at each. To test an item, look at its positions. If any bit is 0, the item was certainly never added, since adding it would have set that bit. If all are 1, it was *probably* added, but other items may have set those bits between them.

### Python
```python
def text_hash(text, seed=0):
    number = 2166136261 ^ seed
    for byte in text.encode():
        number = ((number ^ byte) * 16777619) & 0xFFFFFFFF
    return scrambled(number)


class MaybeSeen:
    def __init__(self, bits, marks):
        self.bits, self.marks = bits, marks
        self.field = bytearray((bits + 7) // 8)

    def places(self, item):
        first, step = text_hash(item), text_hash(item, 1)
        return [(first + i * step) % self.bits for i in range(self.marks)]

    def add(self, item):
        for place in self.places(item):
            self.field[place >> 3] |= 1 << (place & 7)

    def might_have(self, item):
        return all(self.field[p >> 3] >> (p & 7) & 1 for p in self.places(item))
```

### JavaScript
```javascript
function textHash(text, seed = 0) {
  let number = 2166136261 ^ seed;
  for (const byte of new TextEncoder().encode(text)) {
    number = Math.imul(number ^ byte, 16777619);
  }
  return scrambled(number);
}

function maybeSeen(bits, marks) {
  const field = new Uint8Array(Math.ceil(bits / 8));
  function places(item) {
    const first = textHash(item);
    const step = textHash(item, 1);
    return Array.from({ length: marks }, (_, i) => (first + i * step) % bits);
  }
  return {
    places,
    add(item) {
      for (const place of places(item)) field[place >> 3] |= 1 << (place & 7);
    },
    mightHave(item) {
      return places(item).every((place) => (field[place >> 3] >> (place & 7)) & 1);
    },
  };
}
```

`text_hash` is a simple published hash called FNV-1a, followed by the scrambler. The filter does not need seven separate functions: two are enough, and the positions are the first hash plus 0, 1, 2 and more times the second.

How often is a "yes" wrong? With $b$ bits for each item and $k$ positions, about $(1 - e^{-k/b})^k$ of the items that were never added get a "yes". The best $k$ is about $0.69\,b$. Here is the filter with 10,000 members, asked about 100,000 strangers:

| Bits for each item | Positions | Wrong yes, formula | Wrong yes, measured |
| --- | --- | --- | --- |
| 4 | 3 | 14.7% | 14.4% |
| 6 | 4 | 5.6% | 5.4% |
| 8 | 6 | 2.2% | 2.2% |
| 10 | 7 | 0.82% | 0.82% |
| 12 | 8 | 0.31% | 0.29% |
| 16 | 11 | 0.05% | 0.06% |

![Chance of a wrong yes against bits for each item on a logarithmic scale, falling in a nearly straight line](03-wrong-yes.svg)
<p align="center">Figure 17: Every 5 bits or so for each item make a wrong yes about ten times rarer</p>

Ten bits for each item is 1.25 megabytes for a million cards, and the length of the card numbers does not matter, because they are not stored. That is also the limitation. You cannot list the members. You cannot remove one, because its bits may belong to others as well. And you must know roughly how many items will come, since a filter filled far beyond its plan says yes to nearly everything.

In an interview, mention a Bloom filter only together with what happens on a "yes". Here the van asks the central list, so a wrong yes costs one slow call. If a wrong yes would mean refusing a reader, the filter alone is the wrong tool.

## Debugging clinic

Here are six short programs with a fault. None of the faults is exotic, and every program passes at least one reasonable test. Look for the smallest input that breaks it before you read the diagnosis.

### 1. One list for everybody

Grouping routes by key, with the groups prepared in advance.

```text
groups = dict.fromkeys(all_keys, [])
for name, stops in routes:
    groups[key_of(stops)].append(name)
return groups
```

Two routes with different keys are enough. With "early" under key `a` and "night" under key `b`, the result is `{'a': ['early', 'night'], 'b': ['early', 'night']}`.

`[]` is evaluated once, so there is one list, and every key refers to it. The version of this in JavaScript is `new Array(3).fill([])`. With a number as the starting value the same line is harmless, which is why people learn the habit: `dict.fromkeys(keys, 0)` is fine, because adding to a number makes a new number. Create the list at the moment a key is first needed, with `setdefault` or `defaultdict(list)`, or build the map with a comprehension, which evaluates `[]` afresh for each key.

### 2. The map that grows when you look at it

Problem 6, using a map of counts because the counts will be needed later.

```text
counts = defaultdict(int)
for ticket in tickets:
    counts[ticket] += 1
for n in counts:
    if counts[n - 1] == 0:
        count upwards from n
```

A single ticket breaks it: `RuntimeError: dictionary changed size during iteration`. Reading `counts[n - 1]` from a `defaultdict` *stores* a 0 under `n - 1`, and Python refuses to go on with a loop over a dict whose size has changed.

The usual quick repair is `for n in list(counts)`. That stops the crash and leaves the fault: the map still fills with zeros for tickets that do not exist, and a later `len(counts)` is wrong. Ask without storing: `n - 1 in counts`, or `counts.get(n - 1, 0)`, or use a `Counter`, which returns 0 for a missing key and does not add it.

JavaScript has a cousin of this. A `Map` does not mind being changed during a `for...of` loop, and the loop goes on to visit the entries added along the way. A loop that adds a new entry for each one it visits runs until the map is too large to grow.

### 3. Half of a pair

Exercise 1 below asks how many pairs of invoices add up to a payment. This version counts all the amounts first.

```text
counts = tally of all the amounts
total = 0
for amount in amounts:
    total += counts[payment - amount]
return total // 2
```

The reasoning is that each pair is seen from both sides, so the total should be halved. With invoices of 40 and 50 and a payment of 90, that gives 1, correctly. With two invoices of 45 it gives 2. Each 45 looks up how many 45s there are and finds two, one of which is itself. With a single 45 the total is 1, and rounding down hides the fault.

Halving is right for pairs, but the total also contains every item that is its own partner, once. Either subtract those before halving, or go back to looking before adding, where each pair is counted once, at its later member, and there is nothing to correct.

### 4. The latest is not always the best

Exercise 5: the longest stretch with as many teas as coffees. A running total goes up for tea and down for coffee, and a stretch is balanced when the total is the same at both ends.

```text
position = {0: -1}
total = best = 0
for i, order in enumerate(orders):
    total += 1 if order is tea else -1
    if total in position:
        best = max(best, i - position[total])
    position[total] = i
return best
```

Four orders are needed: tea, coffee, tea, coffee. The answer should be 4, and the program says 2. After the second order the total is 0 again, and the last line overwrites the −1 with a 1. The long stretch that began before the first order can no longer be found.

This is the question from the section on proofs: which of two old positions covers for the other? For the *nearest* earlier match, the latest position does, as in Problem 2. For the *longest* stretch, the first one does, and it must never be overwritten. The last line should run only when `total` is new.

### 5. The box that is there and cannot be found

A warehouse keeps a set of boxes. A box is equal to another if label and weight agree, and its hash is computed from both.

```text
box = Box("tea", 12)
boxes = {box}
box.weight += 1
box in boxes        ->  False
list(boxes)         ->  shows the box, with weight 13
```

One box is enough. It was filed by the hash of ("tea", 12). The search uses the hash of ("tea", 13), which leads to another slot. The box cannot be found, and it cannot be deleted either. If you add it again, the set will hold it twice.

This is the second rule from the start of the chapter, and a class of your own can break it where a list cannot, because Python has no way of knowing that `weight` will change. Hash only by what never changes, such as a serial number, or take the object out of the set, change it, and put it back. In JavaScript the same accident happens with string keys: `map.set(keyOf(box), box)`, then a change to the box, then `map.get(keyOf(box))`.

### 6. Right answer, wrong speed

Does any name occur twice in the guest list?

```text
for i, name in enumerate(names):
    if name in set(names[:i]):
        return True
return False
```

There is no input with a wrong answer. But each round builds a new set from all the names so far, which costs more than searching the list would have. For 1,000 names without a repeat it took 9.9 milliseconds; for 10,000 it took 1.2 seconds. Keeping one set and adding to it takes half a millisecond for the 10,000.

A lookup is fast only in a set that already exists. Look for the same waste in milder clothes: `x in list(seen)`, `x in counts.values()` and `[...seen].includes(x)` all walk through everything, although the word on the right looks like a map. In a review, ask of every `in` what kind of thing is on its right-hand side, and when it was built.

### The short list

| Situation | What goes wrong |
| --- | --- |
| A list used as a key in Python | It is mutable, so it cannot be hashed. Use a tuple. |
| An array used as a key in a JavaScript `Map` | It is compared by identity, so equal arrays do not match. |
| Testing a looked-up position with `if (i)` | Position 0 is falsy, so a real match is missed. |
| Counts left at zero in a counting map | The number of keys is too high; delete at zero. |
| Floating-point keys | `0.1 + 0.2` and `0.3` are different keys. Use whole units. |
| A plain JavaScript object as a map | Keys become strings, and inherited names such as `constructor` are already "present". |
| `1` and `True` as keys in one Python dict | They are equal, so they are the same key. |
| Data that is already sorted | Nothing goes wrong, but two indices may do the job with no extra memory. |

### Tests that need no answers

You can test a solution without knowing any right answers, by changing the input in a way whose effect is known.

| Change | The answer should |
| --- | --- |
| Shuffle the input, for a question that does not depend on order | Stay the same, as a set of groups or a number |
| Give every key a new name, one for one | Stay the same, with the new names |
| Add an item that can match nothing | Stay the same |
| Write the whole input twice | Change in a way you can predict: every count doubles, the longest run stays |
| Run the same Python program under several values of `PYTHONHASHSEED` | Stay the same, character for character |

The last one is specific to this chapter. A program that prints a set of strings, or takes "the first" element of one, gives different output on different days, and a test that passed yesterday fails today. Setting the variable `PYTHONHASHSEED` to a few different numbers brings such a fault out on purpose.

## Which pattern is it?

Twelve invented descriptions. For each, decide on a tool and on the word that told you, then read the answer below it. Several look like hash-map problems and are not.

**1.** *A dance teacher has the heights of 3,000 pupils and wants the number of pairs who differ by exactly 3 centimetres.*

A map of counts. "Exactly" means that each pupil has only two possible partner heights, 3 above and 3 below, and both can be looked up. Change "exactly" to "at most", and there are many partner heights, so sort and close a window over the sorted list, as in Chapters 1 and 2.

**2.** *Planks are stored in order of length. Find two whose lengths add up to 240 centimetres. The controller has almost no free memory.*

Two indices, Chapter 1. A map would find the pair too, but the planks are already sorted, and the last sentence rules the map out. Problem 1 is the same question with neither of those facts.

**3.** *From a concert season's running order, find the longest stretch of consecutive pieces in which no composer appears twice.*

A sliding window, Chapter 2, with a map inside it. The word "stretch" decides the shape, and "no composer twice" decides what the window must remember. A map on its own would find the first repeat and nothing more.

**4.** *Each day a village's population changes by some number, up or down. Count the periods of consecutive days over which the net change was exactly zero.*

Running totals in a map, Chapter 4. The numbers can be negative, so a window cannot know whether to grow or shrink. A period sums to zero when the running total is the same before and after it, and that is a lookup for an equal value.

**5.** *For every day of a frost record, how many days passed until a colder night?*

A stack, Chapter 7. The wanted item is the *nearest* one that is *colder*. A map finds equal things. There is no key to look up for "anything colder than this".

**6.** *A library has a log of five million loans. Which ten books were borrowed most?*

Both a map and a heap. The map turns five million loans into perhaps 80,000 counts, and a heap of size ten, Chapter 8, picks the winners without sorting all of them. "Which ten" is the signal for the second half.

**7.** *A pottery keeps 40,000 glaze recipes, each a list of ingredients with amounts. Which recipes are the same glaze mixed in different batch sizes?*

Grouping, with all the work in the key. Divide each recipe's amounts by their greatest common divisor, sort by ingredient, and use the result. The giveaway is "the same ... in different ...": the second gap names what the key must ignore.

**8.** *As a visitor types a surname at the reception desk, show all booked guests whose names begin with the letters typed so far.*

Not a hash map of whole names, since hashing destroys the closeness of "Mar" and "Martens". Use a trie, Chapter 10, or a sorted list with a binary search for the first match, Chapter 6. A map from every *beginning* of every name to a list of guests does work and is fast. It pays for that with memory, and for a hotel with 300 guests that may be perfectly acceptable.

**9.** *For each new reading from a river gauge, find the earlier reading closest to it in value.*

An ordered structure, such as a balanced tree, or a sorted list with binary search and insertion. "Closest" has no fixed reach, so the buckets of Problem 7 have no natural width. Had the question been "is there an earlier reading within 5 millimetres", buckets would be right.

**10.** *A sliding-tile toy has one arrangement to start from and one to reach. What is the least number of moves?*

A search in widening circles, Chapter 11, with a set of the arrangements already visited. The set is essential, because without it the search walks in circles, but it is the servant here and not the pattern. "Least number of moves" is what names the pattern.

**11.** *A cloakroom gave out tickets 1 to 500, and 499 of them have come back. Which number is missing?*

No map. Add up the numbers from 1 to 500, subtract the returned ones, and the difference is the answer, in no memory at all; Chapter 15 has a version with exclusive-or that finds two. Even for many missing numbers an array of 501 yes-or-no values beats a set, since the keys are small whole numbers without gaps. An array is a hash map whose hash function is perfect.

**12.** *A viewer for old maps keeps the 500 most recently shown tiles in memory. Any tile must be found at once, and when a new one arrives the one unused for longest must go.*

A map together with a linked list, Chapter 9. The map finds a tile, and the list knows the order of use. Whenever a map needs help, ask which question it cannot answer, here "which is oldest?", and add the structure that can.

Three checks sort out most cases. Does the question ask for something *equal*, or for something larger, closer or next? Is the thing wanted scattered, or is it a contiguous stretch? And is the order of the data already doing some of the work?

## Explaining it in an interview

Name the slow inner loop first: "For each invoice, I would search all earlier invoices for its partner, which is $n^2$." Then say what replaces it: "Instead, I keep a map from amount to position, so the search becomes one lookup." State the invariant: "When I reach invoice `j`, the map holds exactly the invoices before `j`, so a match can never be the invoice itself."

Then give both costs, time and memory: "$O(n)$ time on average, and $O(n)$ extra memory for the map." Interviewers often probe the memory, so be ready to say when you would trade it back, for instance by sorting in place when memory is tight.

When the problem is about grouping, spend your words on the key: "Two routes are alike if they visit the same stops in any order, so the key is the sorted list of distinct stops." A clear key is most of the solution.

### Follow-up questions

**Is a hash map really $O(1)$?** On average, yes, assuming a good hash function and a table that resizes as it fills. A single operation can cost $O(n)$, during a resize or when many keys collide, but resizes are rare enough that the average stays constant. Deliberate collisions are a real attack, which is why Python seeds its string hashes. For keys of length $s$, hashing and comparing cost $O(s)$ on top.

**When would you sort instead of hashing?** When memory is tight, because sorting in place needs no extra structure; when the data is already sorted; when you need order-based answers such as ranges or the nearest value; or when results must come out in a predictable order.

**When is an array better than a map?** When the keys are small whole numbers without large gaps, such as days of the year or the 26 letters. The key is the index, there are no collisions, and nothing is hashed. With days numbered 0 to 365, `count[day]` does the job of a map and takes less memory.

**What if the data does not fit in memory?** Split it by hash into parts that do, and handle each part on its own, as in "When memory runs short". If an approximate answer will do, a Bloom filter or a fixed number of counters may be enough.

**What if the input never ends?** Then a map that only grows will fill the memory in the end, and you need a rule for forgetting. "Within the last hour" allows you to drop anything older. "Among the most frequent" allows Problem 18. If the question allows no forgetting at all, say that it cannot be answered exactly in bounded memory, and ask which half of the requirement can give way.

**How do you use your own objects as keys?** In Python, define `__eq__` and `__hash__` consistently, based only on fields that never change; a frozen dataclass does this for you. In JavaScript, a `Map` compares objects by identity, so build a string key from the fields that define equality.

**Could the invoice problem find three invoices?** Fix the first invoice and run Problem 1 on the rest with the remaining amount: $O(n^2)$ time, the same as the sorted method of Chapter 1, Problem 7, but without sorting.

## Two mock interviews

Both conversations are invented, and cut down from about 40 minutes. Remarks in italics are what an interviewer might be noting down.

### The first: where was the painting?

**Interviewer:** A museum moves its paintings about: from a gallery to the store, out on loan, back again. Each move is recorded with a day. I would like to ask where a given painting was on a given day. Design that for me.

**Candidate:** Two operations, then: record that a painting went to a place on a day, and ask for the place on a day. Are days whole numbers I can compare, say counted from some first day?

**Interviewer:** Yes.

**Candidate:** If I ask about a day with no move, I suppose the answer is wherever it went last before that day. And on the day of a move itself?

**Interviewer:** The new place counts from that day on.

**Candidate:** Before the first record?

**Interviewer:** Unknown. Return nothing.

**Candidate:** Last one: do records arrive in order of day?

**Interviewer:** What would you like the answer to be?

**Candidate:** In order would be easier, because I could always append. But somebody will find a forgotten slip of paper, so I will first assume order and then see what it costs to do without.

*Four short questions, and each settles a line of code. The last answer shows a feeling for how data really arrives.*

**Candidate:** The first thing that comes to mind is a map from painting and day to place. Recording is one step. But asking only works on days when something moved. For the other days I would have to step back day by day until I hit a record, which could take years' worth of steps. Or I fill in every day at recording time, which stores the same place hundreds of times.

The trouble is that a map answers "exactly this day", and the question is "the last move on or before this day". That is a question about order. So: use a map for the part that is exact, the painting, and something ordered for the day. A map from painting to its list of moves, sorted by day, with a binary search inside the list.

*This is the moment that decides the interview. The candidate tried the obvious map, said precisely which question it cannot answer, and split the key into an exact part and an ordered part.*

**Interviewer:** Costs?

**Candidate:** With $m$ moves for one painting, a question costs one lookup and $O(\log m)$ for the search. Recording at the end is constant. A late slip has to be inserted in the middle, which shifts the later entries, $O(m)$. For a painting that moves ten times a year, that is nothing. If one item had millions of moves arriving out of order I would use a balanced tree for its list.

**Interviewer:** Fine. Please write it with late slips allowed.

#### Python
```python
from bisect import bisect_left, bisect_right


class LoanHistory:
    def __init__(self):
        self.days = {}
        self.places = {}

    def record(self, item, day, place):
        days = self.days.setdefault(item, [])
        places = self.places.setdefault(item, [])
        at = bisect_left(days, day)
        if at < len(days) and days[at] == day:
            places[at] = place
        else:
            days.insert(at, day)
            places.insert(at, place)

    def where(self, item, day):
        at = bisect_right(self.days.get(item, []), day)
        return self.places[item][at - 1] if at else None
```

#### JavaScript
```javascript
function loanHistory() {
  const moves = new Map();
  function firstAfter(list, day) {
    let low = 0;
    let high = list.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (list[middle].day > day) high = middle;
      else low = middle + 1;
    }
    return low;
  }
  return {
    record(item, day, place) {
      if (!moves.has(item)) moves.set(item, []);
      const list = moves.get(item);
      const at = firstAfter(list, day);
      if (at > 0 && list[at - 1].day === day) list[at - 1].place = place;
      else list.splice(at, 0, { day, place });
    },
    where(item, day) {
      const list = moves.get(item) ?? [];
      const at = firstAfter(list, day);
      return at > 0 ? list[at - 1].place : null;
    },
  };
}
```

**Candidate:** For two records on the same day I replace the place, on the grounds that the later record is a correction. I should have asked that. Let me test. "Harbour at Dusk" goes to the East Room on day 10 and on loan on day 50. Day 9: the search finds position 0, so nothing. Day 10: position 1, so the East Room. Day 49, the same. Day 50, on loan. Now a slip says it was in the store from day 30. It goes in between, and day 49 becomes the store, while day 29 is still the East Room.

*The boundary days were tested, 9 and 10, 49 and 50, not a day in the comfortable middle.*

**Interviewer:** Now a different question. Which paintings were in the East Room on day 40?

**Candidate:** This structure is keyed the wrong way round for that. I can ask `where` for every painting and keep those that say East Room. With 5,000 paintings that is 5,000 short searches, some milliseconds. If it is asked once a day by a curator, I would stop there.

If it is asked all the time, I need a second index, from room to stays, where a stay is a painting with a first and a last day. "Which stays contain day 40" is an interval question. For one room I might simply keep the stays in order of first day. The cost I worry about is another one: two structures that must agree. A late slip changes one list in the first structure, but in the second it cuts one stay in two. I would write that update once, in one place, and check it against the slow scan in the tests.

**Interviewer:** And if there were fifty million records, too many for one machine?

**Candidate:** Every question names one painting, and only that painting's list is needed. So I can spread paintings over machines by a hash of the painting's number, and each question goes to one machine. The room question is then the expensive one, since it has to ask them all.

*Practical throughout: the slow scan was offered first with a number attached, and the harder structure came with its real cost, which is keeping two things in step. A strong pass.*

### The second: wagons into trains

**Interviewer:** A model railway club has a box of wagons, each with a number painted on it. Numbers can repeat. A train is three or more wagons with consecutive numbers, such as 4, 5, 6, 7. Can the whole box be made up into trains, with every wagon used exactly once?

**Candidate:** That is like finding runs of consecutive numbers. I put the numbers in a set, find the start of each run, and measure its length. If every run is at least three long, the answer is yes.

**Interviewer:** What does that give for 1, 2, 3, 3?

**Candidate:** The set is 1, 2, 3, a run of three. So yes. But... there are two 3s, and one of them is left over. So the set is wrong, because it drops the copies. I need counts.

*Recognising a familiar problem is good. Coding it before asking what is different is not. The word "repeat" was in the question.*

**Candidate:** So, counts. Then I take the longest train I can, remove its wagons from the counts, and repeat until the box is empty or I am left with something shorter than three.

**Interviewer:** Try that on 1, 2, 3, 3, 4, 5.

**Candidate:** The longest is 1 to 5. That leaves a 3 on its own, so I would say no. But 1, 2, 3 and 3, 4, 5 works. Hmm. So longest is wrong. Shortest, then? Always take exactly three?

**Interviewer:** Would that do for 1, 2, 3, 4?

**Candidate:** Three from the front leaves a 4 on its own. No, that is wrong too.

*Three ideas so far, each killed by a small example. Up to here the candidate has been choosing rules and hoping. What counts now is whether something changes.*

**Candidate:** Let me stop guessing at rules. Neither "long" nor "short" can be right, because it depends on what comes later. Can I decide wagon by wagon?

**Interviewer:** Suppose you go through them in order of number. You are holding a wagon numbered `n`. What can be done with it?

**Candidate:** It can join a train that so far ends at `n - 1`. Or it can start a new train, which then needs an `n + 1` and an `n + 2`. There is nothing else. So what I need to know about the past is... how many trains end at `n - 1`. Not what is in them, just where they end. That is a map, from the number a train ends with to how many such trains there are.

*There it is. A modest hint, and the candidate asked the right question of it: what must be remembered about the past, and what need not be.*

**Interviewer:** And if both are possible, joining and starting?

**Candidate:** I would join. Let me see if I can defend it. Say there is a train T ending at `n - 1`, and some solution starts a new train with this wagon instead, `n`, `n + 1`, `n + 2` and so on. Then I can take that whole new train and hang it on the end of T. All the wagons are still used, T is longer, and there is one train fewer. If T was already continued by a different wagon numbered `n`, the two wagons are interchangeable, so I let them swap places. Either way, if any solution starts a new train here, there is also one that joins. Joining can never hurt.

One catch: T must already be long enough, in case nothing else joins it. So when I start a train I will claim three wagons at once, `n`, `n + 1` and `n + 2`. Then every train in my map has at least three.

**Interviewer:** Good. Write it.

#### Python
```python
def trains_possible(wagons):
    spare = {}
    for wagon in wagons:
        spare[wagon] = spare.get(wagon, 0) + 1
    ending = {}
    for wagon in sorted(wagons):
        if spare[wagon] == 0:
            continue
        spare[wagon] -= 1
        if ending.get(wagon - 1, 0) > 0:
            ending[wagon - 1] -= 1
            ending[wagon] = ending.get(wagon, 0) + 1
        elif spare.get(wagon + 1, 0) > 0 and spare.get(wagon + 2, 0) > 0:
            spare[wagon + 1] -= 1
            spare[wagon + 2] -= 1
            ending[wagon + 2] = ending.get(wagon + 2, 0) + 1
        else:
            return False
    return True
```

#### JavaScript
```javascript
function trainsPossible(wagons) {
  const spare = new Map();
  const ending = new Map();
  const add = (map, key, change) => map.set(key, (map.get(key) ?? 0) + change);
  for (const wagon of wagons) add(spare, wagon, 1);
  for (const wagon of [...wagons].sort((a, b) => a - b)) {
    if (spare.get(wagon) === 0) continue;
    add(spare, wagon, -1);
    if ((ending.get(wagon - 1) ?? 0) > 0) {
      add(ending, wagon - 1, -1);
      add(ending, wagon, 1);
    } else if ((spare.get(wagon + 1) ?? 0) > 0 && (spare.get(wagon + 2) ?? 0) > 0) {
      add(spare, wagon + 1, -1);
      add(spare, wagon + 2, -1);
      add(ending, wagon + 2, 1);
    } else {
      return false;
    }
  }
  return true;
}
```

**Candidate:** On 1, 2, 3, 3, 4, 5: the 1 starts a train and claims 2 and 3, so one train ends at 3. The 2 is used up. The first 3 in the list finds one spare 3 left. No train ends at 2. There are a 4 and a 5, so it starts 3, 4, 5. The rest are used up. Yes.

On 1, 2, 3, 4, 4, 5: the train 1, 2, 3, then a 4 joins it. The second 4 finds no train ending at 3 any more, since that one now ends at 4. Starting needs a 5 and a 6, and there is no 6. No. And that is right: the two 4s must be in different trains, a train with a 4 in it and no 6 must also have a 3, and there is only one 3.

**Interviewer:** Cost?

**Candidate:** Sorting is $O(n \log n)$ and the pass is linear, with two maps of at most one entry for each number. If the wagons came sorted, the whole would be $O(n)$.

**Interviewer:** You had two rules that failed. How do you know this one will not?

**Candidate:** The first two I had only tried. For this one I have the argument: any solution that differs from mine at this wagon can be turned into one that agrees with it. In real life I would also compare it with a slow search on a few thousand random small boxes.

*The first ten minutes were weak, and the notes will say so. The rest was good: the candidate gave up guessing, found the state, proved the choice, and foresaw the short-train problem without being told. Many interviewers would pass this, and nearly all would prefer it to a silent, correct solution that the candidate could not explain.*

What separated the two interviews was the opening. The first candidate spent two minutes on questions. The second matched the problem to one already known and began to write, and it took three counterexamples to undo that. If you catch yourself saying "this is just like...", finish the sentence with "except that...".

## Notes on Python and JavaScript

**Three ways to start a count or a list in Python.** `counts.get(x, 0) + 1` never adds a key by accident. `defaultdict(int)` is shorter, and adds a key whenever you read one. `Counter` returns 0 for a missing key without adding it, has `most_common`, and subtracts in a way that drops results of 0 or less. For lists, `groups.setdefault(key, []).append(x)` builds a new empty list on every call and usually throws it away, which is cheap; if the default is expensive to build, test for the key first.

**Order.** Python dicts and JavaScript Maps and Sets keep the order in which keys were first inserted. Setting an existing key again does not move it to the end; delete it first if you want that. Python sets promise no order at all. JavaScript plain objects have an order that surprises people: keys that look like whole numbers come first, in increasing order, so adding `"10"` and then `"9"` gives `"9", "10"`.

**Compound keys.** Python tuples of strings and numbers work as keys as they are. So does a `frozenset`, when order and repeats should not matter, and a frozen dataclass. In JavaScript, build a string. `JSON.stringify([a, b])` is safe for strings and numbers, but be careful with objects: `{x: 1, y: 2}` and `{y: 2, x: 1}` give different text. For two small whole numbers, `a * width + b` makes a number key with no text at all, provided that `b` is always at least 0 and less than `width`.

**Not a number.** `NaN` is not equal to itself. JavaScript's `Map` makes an exception and treats every `NaN` as the same key. Python does not: each new `float("nan")` is a different member of a set, so a set of a thousand of them has a thousand members. Remove such values before counting.

**Zero and missing.** `map.get(key) || 1` replaces a stored 0 by 1, while `map.get(key) ?? 1` replaces only a missing value. In Python, `if seen.get(x):` has the same fault as `if (i)`: write `if x in seen` or `is not None`.

**Changing while looping.** Python raises an error if a dict or set changes size during a loop over it; loop over `list(d)` to delete as you go, as Problem 18 does. JavaScript allows it: deleted entries are skipped, and added ones are visited.

**Size.** In Node 22, a `Map` refuses to hold more than $2^{24}$ entries, about 16.8 million, with `RangeError: Map maximum size exceeded`. For more, split the keys over several maps by a hash, or use arrays of numbers. Python dicts have no such limit short of memory.

**Printing.** `JSON.stringify(new Map([["a", 1]]))` is `{}`, with no error. Convert with `[...map]` or `Object.fromEntries(map)` first. Recent engines also have `Map.groupBy(items, keyFunction)`, which does Problem 5 in one call, and leaves you the key to design.

## Try it

Sixteen problems. The first five are warm-ups, the next five need one idea each, and the last six combine ideas from different parts of the chapter.

**1. Two invoices for one payment.** This is Problem 1. As a follow-up, count *how many* pairs of invoices add up to the payment.

*Hint:* store counts instead of positions.

*Solution:* keep a map from amount to how many times it has appeared so far. For each invoice, add the count of `payment - amount` to the total, then increase the count of `amount`. Looking before adding keeps an invoice from pairing with itself. With `[45, 45, 45]` and a payment of 90, the total is 0 + 1 + 2 = 3.

**2. The longest run of ticket numbers.** This is Problem 6. As a follow-up, return the run itself, not just its length.

*Hint:* remember the start whenever the best length improves.

*Solution:* when `length` beats `best`, store `n` as well; the run is `n` to `n + best - 1`.

**3. The first visitor who came once.** A museum's entry log lists member numbers in order. Find the first member who visited exactly once.

*Hint:* two passes.

*Solution:* count every number in one pass, then walk the log again and return the first number whose count is 1. Both passes are $O(n)$. One pass over the log is not enough on its own, because you cannot know a visitor came only once until you have seen the whole log. If the log is long and the visitors few, make the second pass over the map: it keeps the order of first visits.

**4. The same parcels, reordered.** Two delivery manifests list parcel codes. Decide whether one is a reordering of the other, with the same codes the same number of times.

*Hint:* Problem 3, with an exact match instead of "enough".

*Solution:* count the first manifest, subtract the second, and check that every count ends at exactly 0. If the lengths differ, answer no at once. $O(n)$ time.

**5. Equal tea and coffee.** A café logs each order as tea or coffee. Find the longest stretch of consecutive orders with as many teas as coffees.

*Hint:* score tea as +1 and coffee as −1, and keep a running total.

*Solution:* a stretch is balanced exactly when the running total is the same at its two ends. Store the *first* position at which each running total appears, starting with total 0 at position −1. At each order, if the total has been seen before, the stretch since then is balanced; keep the longest. This is a map of running totals, previewing Chapter 4.

**6. A path that mirrors itself.** A gardener has a heap of paving slabs in several colours. Can all of them be laid in a single row that looks the same from both ends?

*Hint:* which slabs have no partner?

*Solution:* every slab needs one of the same colour at the mirrored place, except a single slab in the middle. So at most one colour may occur an odd number of times. No counts are needed: keep a set, and for each slab remove its colour if it is there and add it if it is not. At the end the set holds the colours with an odd count, and the answer is yes if it has at most one member. An empty heap is a yes.

**7. Full egg boxes.** Egg boxes hold 12. Count the pairs of orders that together fill whole boxes with nothing over.

*Hint:* which part of an order's size matters?

*Solution:* only the remainder on division by 12. An order with remainder $r$ needs a partner with remainder $(12 - r) \bmod 12$; the outer remainder makes 0 pair with 0. Go through the orders, add the number of earlier orders with the needed remainder, then count this one. For orders of 5, 7, 12, 24, 19 and 3 the answer is 3: 5 with 7, 5 with 19, and 12 with 24. Since there are only 12 possible keys, an array of 12 numbers will do.

**8. All the gaps between visits.** A ranger notes which animal passes a camera at each hour. For all pairs of sightings of the same animal, add up the number of hours between them.

*Hint:* when a fox appears at hour $i$ after sightings at hours $p$, $q$ and $r$, what does it add?

*Solution:* it adds $(i - p) + (i - q) + (i - r) = 3i - (p + q + r)$. So keep two numbers for each animal, how many sightings so far and the sum of their hours, and add `count * i - total` before updating both. For fox, badger, fox, fox the additions are 0, 0, 2 and 4, and the answer is 6. The slow way looks at every pair. This is $O(n)$, and it shows that a map's value can be a small summary where a list would be the first thought.

**9. Two ledgers.** A seed library writes loans in one ledger and returns in another. Both list packet codes, and the same code can occur several times. In one pass over each, report which packets are still out, and which were returned without ever being lent.

*Hint:* one map is enough.

*Solution:* add 1 to a packet's count for a loan and subtract 1 for a return. At the end, a positive count is the number still out, a negative one is the number returned without a loan, and zero means that all is well. If the two ledgers are read side by side in order of date, delete a packet when its count reaches 0. The map then holds only what is out at the moment, and not everything ever lent. That works even if a return is read slightly before its loan, since the count passes through −1 and comes back to 0.

**10. Squares on the pegboard.** Pegs stand at whole-number positions on a board. How many squares, tilted ones included, have a peg at all four corners?

*Hint:* two corners decide the rest.

*Solution:* take an ordered pair of pegs as one side of a square, walked from the first to the second. If that step is `(dx, dy)`, then a quarter turn to the left is `(-dy, dx)`, and the other two corners must be at both ends of the side plus that turn. Look both up in a set. Every square is found once for each of its four sides, walked anticlockwise, so divide by 4. This takes $O(n^2)$ steps in place of $O(n^4)$ for all choices of four.

### Python
```python
def pegboard_squares(pegs):
    board = set(pegs)
    corners = 0
    for ax, ay in board:
        for bx, by in board:
            dx, dy = bx - ax, by - ay
            if (dx, dy) != (0, 0):
                corners += (bx - dy, by + dx) in board and (ax - dy, ay + dx) in board
    return corners // 4
```

### JavaScript
```javascript
function pegboardSquares(pegs) {
  const board = new Set(pegs.map(([x, y]) => `${x},${y}`));
  const spots = [...board].map((spot) => spot.split(",").map(Number));
  let corners = 0;
  for (const [ax, ay] of spots) {
    for (const [bx, by] of spots) {
      const dx = bx - ax;
      const dy = by - ay;
      if (dx === 0 && dy === 0) continue;
      if (board.has(`${bx - dy},${by + dx}`) && board.has(`${ax - dy},${ay + dx}`)) corners++;
    }
  }
  return corners / 4;
}
```

On the nine pegs of a full 3 by 3 board the answer is 6: four small squares, one large, and one standing on its corner.

**11. Reels from a tape that is still running.** Problem 8 needs two passes, because the first collects the last positions. Solve it for recordings that arrive one at a time, so that at any moment you can say how the tape so far would be split.

*Hint:* start a new reel for every new performer, and be ready to change your mind.

*Solution:* keep a list of the positions where the reels start. A performer never heard before starts a new reel, for now. A performer heard before must be on the same reel as their first recording, so every reel that starts after that recording is joined to the one containing it: remove its start from the list. Each start is added once and removed at most once, so the whole takes $O(n)$, although a single recording may remove many.

### Python
```python
def split_reels_live(segments):
    first = {}
    starts = []
    for i, who in enumerate(segments):
        if who not in first:
            first[who] = i
            starts.append(i)
        while starts[-1] > first[who]:
            starts.pop()
    ends = starts[1:] + [len(segments)]
    return [end - start for start, end in zip(starts, ends)]
```

### JavaScript
```javascript
function splitReelsLive(segments) {
  const first = new Map();
  const starts = [];
  segments.forEach((who, i) => {
    if (!first.has(who)) {
      first.set(who, i);
      starts.push(i);
    }
    while (starts[starts.length - 1] > first.get(who)) starts.pop();
  });
  return starts.map((start, r) => (starts[r + 1] ?? segments.length) - start);
}
```

**12. The longest block that occurs twice.** Finish the follow-up of Problem 17.

*Hint:* if a block of length 20 occurs twice, so does one of length 19.

*Solution:* the lengths that repeat are 1, 2, 3 and so on up to a limit. Search for the limit by halving, keeping `low` as a length known to repeat (0 counts, trivially) and `high` as one known not to (the whole chart cannot occur twice).

### Python
```python
def longest_repeat(rows):
    low, high = 0, len(rows)
    while high - low > 1:
        length = (low + high) // 2
        if repeated_block(rows, length):
            low = length
        else:
            high = length
    return low
```

### JavaScript
```javascript
function longestRepeat(rows) {
  let low = 0;
  let high = rows.length;
  while (high - low > 1) {
    const length = (low + high) >> 1;
    if (repeatedBlock(rows, length)) low = length;
    else high = length;
  }
  return low;
}
```

Each try costs $O(n)$ and there are about $\log_2 n$ tries. On 100,000 random rows of three kinds the answer was 20, found in 0.7 seconds. That matches a rough estimate: there are about 5 thousand million pairs of positions, and $3^{20}$ is about 3.5 thousand million.

**13. The lighting desk.** A theatre's desk controls lamps by name. Build three operations, each in constant time: set one lamp to a level, set *all* lamps to a level, including lamps never mentioned before, and read a lamp's level. Lamps start at 0.

*Hint:* do not touch the lamps when all are set. When is a lamp's own setting out of date?

*Solution:* give every command a number from a clock. Store the time with each lamp's own level, and store the last "all" command with its time. To read a lamp, compare the two times, and the later one wins.

### Python
```python
class LightingDesk:
    def __init__(self):
        self.clock = 0
        self.lamps = {}
        self.all = (0, 0)

    def set_one(self, lamp, level):
        self.clock += 1
        self.lamps[lamp] = (self.clock, level)

    def set_all(self, level):
        self.clock += 1
        self.all = (self.clock, level)

    def read(self, lamp):
        return max(self.all, self.lamps.get(lamp, (-1, 0)))[1]
```

### JavaScript
```javascript
function lightingDesk() {
  let clock = 0;
  let all = { time: 0, level: 0 };
  const lamps = new Map();
  return {
    setOne(lamp, level) {
      lamps.set(lamp, { time: ++clock, level });
    },
    setAll(level) {
      all = { time: ++clock, level };
    },
    read(lamp) {
      const own = lamps.get(lamp);
      return own && own.time > all.time ? own.level : all.level;
    },
  };
}
```

The old entries are not deleted, only outvoted. The idea of leaving out-of-date entries in place and recognising them when read is the same as on the pier in Problem 14, but here they are read, and so they must carry a date.

**14. A locker that works, in one draw.** A swimming pool has lockers numbered from 0, and some are broken. The desk can ask its random generator for one number below any limit. Give a guest a working locker, each with the same chance, with exactly one draw and memory only for the broken ones.

*Hint:* with 1,000 lockers and 30 broken, draw a number below 970. When is that number itself a good answer?

*Solution:* it is good unless that locker is broken. The broken lockers below 970 are exactly as many as the working ones from 970 upwards, because 970 lockers work in all. So pair them off: a map sends each broken locker below the limit to a working one above it. Draw, look up, and use the number itself if it is not in the map. Setting up takes $O(b)$ for $b$ broken lockers, plus a sort that is only there to make the result predictable.

### Python
```python
def locker_chooser(count, broken):
    broken = set(broken)
    working = count - len(broken)
    stand_in = {}
    spare = working
    for locker in sorted(broken):
        if locker < working:
            while spare in broken:
                spare += 1
            stand_in[locker] = spare
            spare += 1
    return working, lambda ticket: stand_in.get(ticket, ticket)
```

### JavaScript
```javascript
function lockerChooser(count, broken) {
  const bad = new Set(broken);
  const working = count - bad.size;
  const standIn = new Map();
  let spare = working;
  for (const locker of [...bad].sort((a, b) => a - b)) {
    if (locker < working) {
      while (bad.has(spare)) spare++;
      standIn.set(locker, spare++);
    }
  }
  return [working, (ticket) => standIn.get(ticket) ?? ticket];
}
```

Drawing again until a working locker comes up is fair as well, and simpler. It is the better answer when few lockers are broken, but it does not keep to one draw.

**15. Backwards counts too.** The folk-song collector from "Designing a key" now says that a tune played backwards is also the same tune. What is the key?

*Hint:* what happens to the steps when a tune is reversed?

*Solution:* reversed, the steps come in the opposite order and each changes sign, since a rise becomes a fall. So `2, 2, -4` turns into `4, -2, -2`. Compute the step sequence of the tune and of its reverse, and take the smaller of the two as the key. A tune and its reverse see the same two candidates, so they choose the same one, and it still does not matter where the singer starts. For `(0, 1, 0, 2)` the steps are `1, -1, 2` and those of the reverse are `-2, 1, -1`. The second is smaller, and every shifted or reversed copy agrees. The usual slip is to reverse the steps and forget the signs. That key does both kinds of damage: it merges `(0, 1, 3)` with `(0, 2, 3)`, which are different tunes, and splits `(0, 1, 3)` from `(3, 1, 0)`, which is the same tune backwards. `key_fault` finds such a pair at once.

**16. Two machines, one answer.** The calls of Problem 18 are split over two machines, each with its own half of the log and room for `k - 1` counters. How do you find everyone with more than one call in `k` overall?

*Hint:* can a caller be frequent overall and frequent on neither machine?

*Solution:* no. If a caller has at most $n_1 / k$ calls on the first machine and at most $n_2 / k$ on the second, then the total is at most $(n_1 + n_2) / k$, which is not more than one in `k`. So everyone wanted is among the suspects of at least one machine. Put the two lists together, which makes at most $2(k - 1)$ names, send the list to both machines, let each count those names exactly, and add up. The same argument covers any number of machines. It also shows why it would be wrong to combine only the *confirmed* callers' counts from each machine: a caller confirmed on one may have many more calls on the other that nobody counted.

## Summary

A hash map turns "search for this among everything so far" into one step, on average. It does that by hashing each key to a bucket, and it stays fast by growing as it fills. It costs memory, and it knows nothing about order.

Most solutions do one of four jobs: remember what was seen, count it, remember where it was, or group it. In a single pass, look up before adding, so an item never matches itself. Before overwriting an entry, say why the old one can never be needed again.

When "alike" is the question, the key is the solution. It must neither split things that belong together nor merge things that do not, and a check over tiny inputs finds nearly every bad one. When "close" is the question, buckets of the right width turn it back into a lookup, and when it is "nearest" or "larger", a map is the wrong tool.

The later problems each bent the basic idea once. Store a partial answer under what it is waiting for. Let the partner be half a solution. Keep a map in step with an array, or a count of the counts. Let entries go out of date if you can prove that nobody reads them. Give structures numbers, and make a whole situation the key. Update a key where rebuilding it would be slow, and compare the real things when keys agree. And if memory is short, find out what the question allows you to forget.

Know the traps: mutable keys, arrays compared by identity, position 0 being falsy, defaults that are stored when read, and arithmetic on floating-point keys.
