# 03. Hash Lookups

A hash map answers one question quickly: have I met this before, and what did I note down about it? A lot of slow code is a loop asking that question the hard way.

A *hash map* stores pairs of a key and a value, and finds the value for a key in about the same time however many pairs it holds. Python calls it a `dict`, and JavaScript a `Map`. A *hash set* is the same thing with keys only: Python's `set`, JavaScript's `Set`. With one of these, an inner loop that searches a list, costing $O(n)$, becomes a single lookup costing $O(1)$ on average. That one swap turns many $O(n^2)$ solutions into $O(n)$ ones.

This chapter first explains how a hash map works, because the details explain both its speed and its traps. It then works through seven problems, from finding a matching pair to spotting near-duplicate payments, and ends with the mistakes people make, interview follow-ups and exercises.

## How a hash map works

A hash map keeps an array of slots, often called *buckets*. To store a key, it runs the key through a *hash function*, which turns any key into a whole number, and uses that number, modulo the number of buckets, to pick a bucket. To look a key up, it hashes the key the same way and goes straight to the same bucket. No searching is needed, which is where the speed comes from.

Two different keys can land in the same bucket. This is a *collision*, and every hash map has a way to handle it: either the bucket holds a short list of entries, or the map tries other buckets in a fixed order until it finds a free one. Python's `dict` uses the second approach. Either way, a lookup compares the key with the few entries it finds there.

![Five names hashed into eight buckets, two of them sharing bucket 6](03-buckets.svg)
<p align="center">Figure 1: A toy hash adds up letter positions (a = 1, b = 2, …) modulo 8. "ada" and "dee" both land in bucket 6</p>

The toy hash in Figure 1 is too simple for real use, since every rearrangement of the same letters collides, but it shows the mechanics. Real hash functions mix the bits thoroughly, so keys spread evenly across the buckets.

Speed depends on how full the table is. The *load factor* is the number of entries divided by the number of buckets. Implementations grow the table, typically to double its size or more, once it is roughly two-thirds to three-quarters full, and then move every entry to its new bucket. A resize costs $O(n)$, but it happens so rarely that the cost spread over all insertions is constant. This is called *amortised* $O(1)$.

| Operation | Average | Worst case | Why the worst case happens |
| --- | --- | --- | --- |
| Insert, look up, delete | $O(1)$ | $O(n)$ | Every key collides into one bucket |
| One insert that triggers a resize | $O(n)$ | $O(n)$ | Every entry moves; rare, so amortised $O(1)$ |
| Iterate over all entries | $O(n)$ | $O(n)$ | Both languages iterate in insertion order |
| Find the smallest key | $O(n)$ | $O(n)$ | A hash map keeps no order by size |

The worst case is not just theory. If an attacker can choose keys that all collide, a server's hash map slows to a crawl. Python guards against this for strings by adding a random seed to their hashes each time the program starts, which is why the order of a `set` of strings can change between runs.

Two rules follow from the mechanics, and most hash-map bugs break one of them.

1. **Equal keys must have equal hashes.** Otherwise a lookup goes to the wrong bucket. Python's built-in types keep this rule, which has a surprising effect: `1`, `1.0` and `True` are equal, so they are the same key.
2. **A key must not change while it is in the map.** Its hash would change and the map would look in the wrong bucket. This is why Python refuses mutable keys such as lists: `{[1, 2]: "x"}` raises a `TypeError`. A tuple of the same items works.

JavaScript's `Map` compares keys by identity for objects and arrays, so two arrays with the same contents are two different keys. Plain objects used as maps turn every key into a string, so `1` and `"1"` collide, and they inherit names such as `constructor` that make `"constructor" in {}` true. Use `Map` and `Set` for lookups, and turn compound keys into strings on purpose, as Problem 5 does.

## When it fits

| What the statement says | What the map stores |
| --- | --- |
| "have we seen", "duplicate", "already used" | A set of items seen so far |
| "two items that add up to", "a pair with difference" | Each item seen, so you can look for its partner |
| "how many times", "enough of each", "most common" | A count for each item |
| "within `k` positions", "most recent", "first occurrence" | The position where each item was last or first seen |
| "group", "classify", "which ones are alike" | A list for each key |
| "unsorted", "in any order", and "in $O(n)$" | Any of the above, since sorting would already cost $O(n \log n)$ |

The counter-signal is order. A hash map cannot answer "the smallest key", "every key between 10 and 20" or "the next key after this one" without scanning everything. For those, sort, or use the ordered structures of Chapter 6, Binary Search, and Chapter 10, Trees and Tries.

## Four jobs and one template

Nearly every hash-map solution does one of four jobs.

| Job | Python | JavaScript | Problem in this chapter |
| --- | --- | --- | --- |
| Have I seen it? | `set`, `x in seen` | `Set`, `seen.has(x)` | 6 |
| How many have I seen? | `dict` of counts | `Map` of counts | 3 |
| Where did I see it? | `dict` of positions | `Map` of positions | 1, 2, 7 |
| Which group is it in? | `dict` of lists | `Map` of arrays | 4, 5 |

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
<p align="center">Figure 2: Only 7, 50 and 101 have no ticket just below them, so only they start a count</p>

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

**Edge cases.** An empty pile gives 0. Negative numbers and 0 work unchanged. In practice, the sorting approach may be just as fast for a few thousand tickets, since sorting is very well optimised and sets have overheads. Say so if asked; the hash approach wins as the pile grows, and when the interviewer forbids sorting.

## Problem 7: A possible double charge

A café's card terminal sometimes charges a customer twice when the connection drops. The accountant wants to flag pairs of charges that are close together in the log, at most `k` positions apart, and close in amount, differing by at most `t` pence, since the second attempt may include a small tip. Report the first such pair: the one whose later charge comes earliest, and for that charge, the most recent earlier one. Return nothing if there is none.

With amounts `[1250, 899, 4000, 905, 1260, 3999]`, `k = 2` and `t = 10`, the answer is positions 1 and 3: 899 and 905 differ by 6 and are two positions apart. Charges 4000 and 3999 differ by only 1, but are three positions apart.

**The slow way.** For each charge, compare it with the previous `k`: $O(n \cdot k)$. If `k` is in the thousands, that is slow.

**Why Problem 2's map is not enough.** There, a match meant an *equal* key, which a map finds in one step. Here a match means a *nearby* amount, and a map cannot find "any key within 10 of 905" without trying all 21 values in between. With `t` in the thousands, that is worse than the slow way.

**The insight.** Group amounts into *buckets* of width `t + 1`: amounts 0 to 10 in bucket 0, 11 to 21 in bucket 1, and so on, using `amount // (t + 1)`. Two amounts in the same bucket differ by at most `t`, so they always match. Two amounts in neighbouring buckets may or may not match, so check the actual difference. Two amounts two or more buckets apart differ by more than `t`, so they never match. Each charge therefore needs to check only three buckets.

Keep only the last `k` charges in the buckets, as in the bounded version of Problem 2. Then each bucket holds at most one charge: if two charges within `k` positions shared a bucket, they would have matched and been reported already.

![A number line from 880 to 923 split into buckets of width 11, with 899 and 905 in neighbouring buckets](03-value-buckets.svg)
<p align="center">Figure 3: With t = 10, buckets are 11 wide. 905 checks its own bucket and both neighbours, and finds 899</p>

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

## Variations

Several later chapters build on the same tool.

- **Running totals with a map.** To count runs of days whose totals hit an exact target, store how often each running total has occurred, and look up `total - target`. This is Problem 1's partner lookup applied to running totals, and it is the main subject of Chapter 4, Running Totals.
- **Seen states.** A search that might revisit the same position, such as a route through a maze, keeps a set of visited states. Chapter 11, Graphs, relies on it.
- **Most common items.** Count with a map, then pick the top `k` counts with a heap, from Chapter 8, Heaps.
- **A map with an order.** A cache that evicts the least recently used item pairs a map, for instant lookup, with a linked list, for the order of use; Chapter 9, Linked Lists, describes the list half.
- **Two maps for a two-way link,** as in Problem 4, whenever a relationship must be one-to-one: seats to guests, lockers to members.

## What to watch for

| Situation | What goes wrong |
| --- | --- |
| A list used as a key in Python | It is mutable, so it cannot be hashed. Use a tuple. |
| An array used as a key in a JavaScript `Map` | It is compared by identity, so equal arrays do not match. |
| Updating the map before checking it | An item can match itself. |
| Data that is already sorted | Two indices may do the job with no extra memory. |
| Testing a looked-up position with `if (i)` | Position 0 is falsy, so a real match is missed. |
| Counts left at zero in a counting map | The number of keys is too high; delete at zero. |
| Floating-point keys | `0.1 + 0.2` and `0.3` are different keys. Use whole units. |
| A plain JavaScript object as a map | Keys become strings, and inherited names such as `constructor` are already "present". |
| `1` and `True` as keys in one Python dict | They are equal, so they are the same key. |
| Relying on the order of a set of strings in Python | It can change between runs, because string hashes are seeded. |

## Explaining it in an interview

Name the slow inner loop first: "For each invoice, I would search all earlier invoices for its partner, which is $n^2$." Then say what replaces it: "Instead, I keep a map from amount to position, so the search becomes one lookup." State the invariant: "When I reach invoice `j`, the map holds exactly the invoices before `j`, so a match can never be the invoice itself."

Then give both costs, time and memory: "$O(n)$ time on average, and $O(n)$ extra memory for the map." Interviewers often probe the memory, so be ready to say when you would trade it back, for instance by sorting in place when memory is tight.

When the problem is about grouping, spend your words on the key: "Two routes are alike if they visit the same stops in any order, so the key is the sorted list of distinct stops." A clear key is most of the solution.

### Follow-up questions

**Is a hash map really $O(1)$?** On average, yes, assuming a good hash function and a table that resizes as it fills. A single operation can cost $O(n)$, during a resize or when many keys collide, but resizes are rare enough that the average stays constant. Deliberate collisions are a real attack, which is why Python seeds its string hashes.

**When would you sort instead of hashing?** When memory is tight, because sorting in place needs no extra structure; when the data is already sorted; when you need order-based answers such as ranges or the nearest value; or when results must come out in a predictable order.

**What if the data does not fit in memory?** Split it by hash: write each record to one of, say, 100 files chosen by `hash(key) % 100`. Equal keys always land in the same file, so each file can be processed on its own with an ordinary map. If an approximate answer will do, compact structures such as Bloom filters answer "have I seen this?" in far less memory, at the cost of occasional false positives.

**How do you use your own objects as keys?** In Python, define `__eq__` and `__hash__` consistently, based only on fields that never change; a frozen dataclass does this for you. In JavaScript, a `Map` compares objects by identity, so build a string key from the fields that define equality.

**Could the invoice problem find three invoices?** Fix the first invoice and run Problem 1 on the rest with the remaining amount: $O(n^2)$ time, the same as the sorted method of Chapter 1, Problem 7, but without sorting.

## Try it

1. **Two invoices for one payment.** This is Problem 1. As a follow-up, count *how many* pairs of invoices add up to the payment.

   *Hint:* store counts instead of positions.

   *Solution:* keep a map from amount to how many times it has appeared so far. For each invoice, add the count of `payment - amount` to the total, then increase the count of `amount`. Looking before adding keeps an invoice from pairing with itself. With `[45, 45, 45]` and a payment of 90, the total is 0 + 1 + 2 = 3.

2. **The longest run of ticket numbers.** This is Problem 6. As a follow-up, return the run itself, not just its length.

   *Hint:* remember the start whenever the best length improves.

   *Solution:* when `length` beats `best`, store `n` as well; the run is `n` to `n + best - 1`.

3. **The first visitor who came once.** A museum's entry log lists member numbers in order. Find the first member who visited exactly once.

   *Hint:* two passes.

   *Solution:* count every number in one pass, then walk the log again and return the first number whose count is 1. Both passes are $O(n)$. One pass is not enough, because you cannot know a visitor came only once until you have seen the whole log.

4. **The same parcels, reordered.** Two delivery manifests list parcel codes. Decide whether one is a reordering of the other, with the same codes the same number of times.

   *Hint:* Problem 3, with an exact match instead of "enough".

   *Solution:* count the first manifest, subtract the second, and check that every count ends at exactly 0. If the lengths differ, answer no at once. $O(n)$ time.

5. **Equal tea and coffee.** A café logs each order as tea or coffee. Find the longest stretch of consecutive orders with as many teas as coffees.

   *Hint:* score tea as +1 and coffee as −1, and keep a running total.

   *Solution:* a stretch is balanced exactly when the running total is the same at its two ends. Store the *first* position at which each running total appears, starting with total 0 at position −1. At each order, if the total has been seen before, the stretch since then is balanced; keep the longest. This is a map of running totals, previewing Chapter 4.

## Summary

A hash map turns "search for this among everything so far" into one step, on average. It does that by hashing each key to a bucket, and it stays fast by resizing as it fills. It costs memory, and it knows nothing about order.

Most solutions do one of four jobs: remember what was seen, count it, remember where it was, or group it. In a single pass, look up before adding, so an item never matches itself. When "alike" is the question, the key is the solution: design it so that two items share a key exactly when they belong together. When "close" rather than "equal" is the question, buckets of the right width turn it back into a lookup.

Know the traps: mutable keys, identity comparison of JavaScript arrays, position 0 being falsy, counts left at zero, and floating-point amounts. And know when not to hash: sorted data, tight memory, or questions about order.
