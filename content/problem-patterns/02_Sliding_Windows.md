# 02. Sliding Windows

A window is a run of neighbouring items. When it moves by one place, almost everything inside it stays the same, so there is no reason to add it all up again.

That one observation turns a whole family of problems from $O(n \cdot k)$ into $O(n)$. If a list has 10,000 items and the window is 500 wide, recomputing each window from scratch costs about five million steps; updating it as it moves costs about twenty thousand. This chapter shows the two kinds of window, fixed and elastic, through seven problems of rising difficulty, and explains the one property that decides whether a window can be used at all.

## When it fits

The word to listen for is *contiguous*: the answer is a run of neighbouring items, not any selection of items. Problem statements say it in many ways.

| What the statement says | What it suggests |
| --- | --- |
| "every block of `k`", "each 7-day period", "a window of size `k`" | A fixed window |
| "longest run such that…", "at most", "no more than" | An elastic window, recording the longest valid one |
| "shortest run that reaches…", "at least", "contains all of" | An elastic window, recording the shortest valid one |
| "consecutive", "in a row", "stretch", "substring" | Some kind of window |

Three signals point elsewhere. A *subsequence*, which may skip items, is not a window; that is usually Chapter 13, Dynamic Programming. A sum that must hit an exact value when the numbers can be negative is a job for Chapter 4, Running Totals. And a question about any two items, not a run, belongs to Chapter 1, Two Indices, or Chapter 3, Hash Lookups.

## Two kinds of window

A *fixed* window has a width given in advance. It moves one place at a time: one item enters on the right and one leaves on the left. An *elastic* window has two ends that move independently. The right end advances one item at a time; the left end advances only when the window has to shrink. Its width is usually the answer.

| | Fixed | Elastic, longest | Elastic, shortest |
| --- | --- | --- | --- |
| Width | Given as `k` | The answer | The answer |
| Right end | One step each round | One step each round | One step each round |
| Left end | Exactly `k` behind | Moves while the window is *invalid* | Moves while the window is *valid* |
| When to record | Every round once full | After shrinking | Inside the shrinking loop |

Elastic windows rely on one property, and you should check it before writing any code. For a *longest* question, shrinking an invalid window must eventually make it valid, and a valid window must stay valid when it loses an item. For a *shortest* question, a valid window must stay valid when it gains an item. Properties like these are called *monotone*: they only ever change in one direction as the window grows. A daily cost that is never negative gives exactly that, because adding a day never lowers the total.

## A checklist

Before coding, answer three questions.

1. What does the window need to remember: a sum, a count, a set of letters?
2. Can that be updated when one item enters or leaves?
3. Which rule makes a window invalid, and does shrinking it always help?

If the answer to the second question is no, a plain window is not enough. The highest value in a window is an example: when the highest item leaves, you cannot tell what the new highest is from a single number. The variations section shows the extra structure that fixes it.

## Templates and their invariants

The fixed window keeps one invariant: *`total` is the sum of the `k` items ending at the current position*.

```text
total = sum of the first k items; best = total
for i from k to n - 1:
    total += items[i] - items[i - k]      # one enters, one leaves
    best = better of best and total
```

The elastic window for a longest question keeps this invariant: *after the inner loop, the window from `start` to `end` is the longest valid window that ends at `end`*. The answer is the best of these over every `end`.

```text
start = 0
for end from 0 to n - 1:
    add items[end] to the window
    while the window is invalid:
        remove items[start]; start += 1
    best = longer of best and (end - start + 1)
```

For a shortest question, the inner loop runs while the window is *valid*, recording each valid window before shrinking it.

```text
start = 0
for end from 0 to n - 1:
    add items[end] to the window
    while the window is valid:
        best = shorter of best and (end - start + 1)
        remove items[start]; start += 1
```

There is a loop inside a loop, but `start` only ever moves forwards and never passes `end + 1`. Over the whole run it moves at most $n$ times, so the inner loop does $O(n)$ work in total, not per round. This is the key to every complexity claim in this chapter.

## Problem 1: The busiest stretch at the help desk

A help desk logs the number of calls in each hour. To plan staff, the manager wants the largest number of calls in any `k` consecutive hours. Return nothing if `k` is not between 1 and the number of hours.

With hourly calls `[4, 9, 2, 7, 8, 1, 6, 5]` and `k = 3`, the busiest stretch is positions 1 to 3 with `9 + 2 + 7 = 18` calls. Positions count from 0 throughout this chapter, as in the code.

**The slow way.** Add up every window from scratch. There are $n - k + 1$ windows of $k$ items each, so $O(n \cdot k)$. For a year of hourly counts, 8,760 hours, and a week-long window of 168 hours, that is about 1.4 million additions.

**The insight.** Start with the first `k` hours. For each later hour, add the hour that enters and subtract the one that leaves. Each move costs two operations, whatever `k` is.

![A window of three hours moving one place to the right](02-fixed-slide.svg)
<p align="center">Figure 1: Moving the window costs one addition and one subtraction, however wide it is</p>

| Hour entering | Hour leaving | Window | Total | Best |
| --- | --- | --- | --- | --- |
| (first three) | | 4 9 2 | 15 | 15 |
| 7 | 4 | 9 2 7 | 18 | 18 |
| 8 | 9 | 2 7 8 | 17 | 18 |
| 1 | 2 | 7 8 1 | 16 | 18 |
| 6 | 7 | 8 1 6 | 15 | 18 |
| 5 | 8 | 1 6 5 | 12 | 18 |

### Python
```python
def busiest_stretch(calls, k):
    if k <= 0 or k > len(calls):
        return None
    total = sum(calls[:k])
    best = total
    for i in range(k, len(calls)):
        total += calls[i] - calls[i - k]
        best = max(best, total)
    return best
```

### JavaScript
```javascript
function busiestStretch(calls, k) {
  if (k <= 0 || k > calls.length) return null;
  let total = 0;
  for (let i = 0; i < k; i++) total += calls[i];
  let best = total;
  for (let i = k; i < calls.length; i++) {
    total += calls[i] - calls[i - k];
    best = Math.max(best, total);
  }
  return best;
}
```

**Complexity.** $O(n)$ time: $k$ additions to fill the first window, then two operations per hour. $O(1)$ extra space.

**Edge cases.** A width of 0, a negative width, or a width longer than the log returns nothing; returning 0 instead would be a quiet lie, since no window exists. A width equal to the log length gives a single window. Hours with zero calls need no special care. To report *when* the busiest stretch started, record `i - k + 1` whenever `best` improves.

## Problem 2: Bird species in every window

A volunteer at a nature reserve logs the species seen in each minute of a survey. For every window of `k` consecutive minutes, report how many different species were seen.

With `["robin", "wren", "robin", "robin", "tit", "jay", "tit", "wren"]` and `k = 3`, the answer is `[2, 2, 2, 3, 2, 3]`. The first window holds robin, wren and robin, which is two species.

**The slow way.** Build a set from each window: $O(n \cdot k)$.

**The insight.** A sum is not enough to remember here, because "how many different" cannot be updated from a single number. Instead keep a count for each species in the window. When a bird enters, add one to its count. When a bird leaves, take one away, and if the count reaches zero, delete the species altogether. The number of species is then just the number of entries.

| Minute | Enters | Leaves | Counts afterwards | Species |
| --- | --- | --- | --- | --- |
| 0 | robin | | robin 1 | |
| 1 | wren | | robin 1, wren 1 | |
| 2 | robin | | robin 2, wren 1 | 2 |
| 3 | robin | robin | robin 2, wren 1 | 2 |
| 4 | tit | wren | robin 2, tit 1 | 2 |
| 5 | jay | robin | robin 1, tit 1, jay 1 | 3 |
| 6 | tit | robin | tit 2, jay 1 | 2 |
| 7 | wren | tit | tit 1, jay 1, wren 1 | 3 |

At minute 4, wren's count falls to zero and wren is deleted. Without the deletion, the map would still hold `wren: 0` and report three species instead of two.

### Python
```python
def species_per_window(sightings, k):
    if k <= 0 or k > len(sightings):
        return []
    counts = {}
    result = []
    for i, bird in enumerate(sightings):
        counts[bird] = counts.get(bird, 0) + 1
        if i >= k:
            old = sightings[i - k]
            counts[old] -= 1
            if counts[old] == 0:
                del counts[old]
        if i >= k - 1:
            result.append(len(counts))
    return result
```

### JavaScript
```javascript
function speciesPerWindow(sightings, k) {
  if (k <= 0 || k > sightings.length) return [];
  const counts = new Map();
  const result = [];
  for (let i = 0; i < sightings.length; i++) {
    const bird = sightings[i];
    counts.set(bird, (counts.get(bird) ?? 0) + 1);
    if (i >= k) {
      const old = sightings[i - k];
      const left = counts.get(old) - 1;
      if (left === 0) counts.delete(old);
      else counts.set(old, left);
    }
    if (i >= k - 1) result.push(counts.size);
  }
  return result;
}
```

**Complexity.** $O(n)$ time on average, since each minute does a constant number of map operations. $O(k)$ extra space for the counts, plus the output.

**Edge cases.** An invalid `k` gives an empty list. The new bird is added before the old one leaves; if they are the same species, its count rises and falls back with no harm. The same counting map turns up again in Problem 7, and Chapter 3, Hash Lookups, explains why its operations are fast.

## Problem 3: The longest run within a budget

Now the width is the answer. Given daily costs that are never negative, find the longest run of days that stays within a budget.

With costs `[6, 5, 2, 4, 3, 7, 1]` and a budget of 9, the answer is 3: the third to fifth days, positions 2 to 4, cost `2 + 4 + 3 = 9`.

![Seven daily costs with a window covering days three to five](sliding-window.svg)
<p align="center">Figure 2: The window covers three days that cost 9 in total</p>

**The slow way.** Try every start and extend to the right while the total fits: $O(n^2)$ in the worst case, which is when the whole list fits.

**The insight.** Stretch the window to the right one day at a time. While it costs too much, let go of days on the left. Because costs are never negative, dropping a day can only lower the total, and a dropped day is never needed again: the window from that day to `end` was already over budget, and any window from that day that ends later costs at least as much.

| `end` | Cost | Dropped from the left | Window | Total | Length | Best |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 6 | | 6 | 6 | 1 | 1 |
| 1 | 5 | 6 | 5 | 5 | 1 | 1 |
| 2 | 2 | | 5 2 | 7 | 2 | 2 |
| 3 | 4 | 5 | 2 4 | 6 | 2 | 2 |
| 4 | 3 | | 2 4 3 | 9 | 3 | 3 |
| 5 | 7 | 2, 4, 3 | 7 | 7 | 1 | 3 |
| 6 | 1 | | 7 1 | 8 | 2 | 3 |

![The window at each step, drawn as a staircase of rows](02-elastic-trace.svg)
<p align="center">Figure 3: Each row is the window after one step; both edges only move to the right</p>

### Python
```python
def longest_within(costs, budget):
    start = total = best = 0
    for end, cost in enumerate(costs):
        total += cost
        while total > budget and start <= end:
            total -= costs[start]
            start += 1
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function longestWithin(costs, budget) {
  let start = 0;
  let total = 0;
  let best = 0;
  for (let end = 0; end < costs.length; end++) {
    total += costs[end];
    while (total > budget && start <= end) total -= costs[start++];
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

There is a loop inside a loop, but each day enters once and leaves at most once. The total work is $O(n)$, with $O(1)$ extra space.

**Edge cases.** A single day that costs more than the whole budget empties the window: `start` becomes `end + 1`, the length is 0, and `best` is unchanged. The `start <= end` guard stops the loop there; without it, a negative budget would walk `start` off the end of the list. An empty list, or one where every day is too expensive, gives 0.

## Why negative numbers break it

The method depends on one promise: a longer window never costs less. A refund, which is a negative cost, breaks that promise, because a window that is over budget now might be fine a day later.

Take costs `[4, 1, -5]` and a budget of 3. At position 0 the window costs 4, which is over budget, so the 4 is dropped for good. At position 2 a refund of 5 arrives, and the full run `4 + 1 - 5 = 0` would now fit, with length 3. The window has already thrown the 4 away, so it reports 2. Nothing in the code fails; the answer is simply wrong.

Running totals, covered in Chapter 4, handle that case. If the question is an exact sum, a map of earlier running totals finds the answer in $O(n)$. If it is "at most a budget" with negative values, the highest running total seen so far only ever rises, so binary search over it finds the best start for each end, for $O(n \log n)$ overall.

## Problem 4: The longest smooth stretch of road

A council survey marks each 100-metre segment of a cycle path as smooth (1) or damaged (0). There is money to resurface `repairs` segments. What is the longest stretch of consecutive segments that could be smooth after the repairs?

With segments `[1, 1, 0, 1, 0, 0, 1, 1, 1, 0, 1]` and 2 repairs, the answer is 6: segments 3 to 8, `1 0 0 1 1 1`, contain exactly two damaged ones.

**The slow way.** For each start, extend while there are at most `repairs` damaged segments: $O(n^2)$.

**The insight.** Rephrase the question: find the longest window containing at most `repairs` zeros. Repairing anything outside the window would not help it, so the window is all that matters. The state is one number, the count of damaged segments inside. A segment entering may raise it; a segment leaving may lower it. Shrinking always helps, so this is the longest-window template with a count in place of a sum.

| `end` | Segment | Damaged in window | `start` | Length | Best |
| --- | --- | --- | --- | --- | --- |
| 0–4 | 1 1 0 1 0 | 2 | 0 | 5 | 5 |
| 5 | 0 | 3, so shrink past segment 2 | 3 | 3 | 5 |
| 6 | 1 | 2 | 3 | 4 | 5 |
| 7 | 1 | 2 | 3 | 5 | 5 |
| 8 | 1 | 2 | 3 | 6 | 6 |
| 9 | 0 | 3, so shrink past segment 4 | 5 | 5 | 6 |
| 10 | 1 | 2 | 5 | 6 | 6 |

At step 5, a third damaged segment enters. The left end moves past segments 0, 1 and 2; only the last of these is damaged, and dropping it brings the count back to 2.

### Python
```python
def longest_smooth(segments, repairs):
    start = damaged = best = 0
    for end, smooth in enumerate(segments):
        if not smooth:
            damaged += 1
        while damaged > repairs:
            if not segments[start]:
                damaged -= 1
            start += 1
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function longestSmooth(segments, repairs) {
  let start = 0;
  let damaged = 0;
  let best = 0;
  for (let end = 0; end < segments.length; end++) {
    if (!segments[end]) damaged++;
    while (damaged > repairs) {
      if (!segments[start]) damaged--;
      start++;
    }
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

**Complexity.** $O(n)$ time and $O(1)$ space, by the same argument as before.

**Edge cases.** With 0 repairs, the answer is the longest run of smooth segments. With at least as many repairs as damaged segments, the answer is the whole path. An empty path gives 0. The number of repairs must not be negative.

There is a neat shortcut. Because only the *longest* window matters, the window never needs to shrink below the best length found so far. Replacing `while` with `if` makes the window slide at its best width instead of shrinking, and the final answer is `n - start`. It is the same $O(n)$, slightly faster, and much harder to explain, so use it only if you can justify it.

## Problem 5: A playlist with no artist twice

A radio station's evening playlist lists the artist of each song in order. The producer wants the longest run of consecutive songs in which no artist appears twice.

With `["Ada", "Bo", "Cy", "Bo", "Dee", "Ada", "Eve", "Cy"]` the answer is 5: songs 2 to 6, `Cy, Bo, Dee, Ada, Eve`.

**The slow way.** For every start, walk right with a set until an artist repeats: $O(n^2)$, or worse if each check copies the run.

**The insight.** The window is valid while every artist in it is different. When an artist enters who is already in the window, the left end must move just past that artist's earlier song; nothing short of that removes the repeat. A set of artists would let you shrink one song at a time. A map from each artist to the position of their latest song lets the left end jump straight there.

The map keeps entries for songs that have already left the window. An entry only counts if its position is at or after `start`. Otherwise it is *stale*, and following it would move the left end backwards.

| `end` | Artist | Last seen | Action | Window | Best |
| --- | --- | --- | --- | --- | --- |
| 0 | Ada | | | Ada | 1 |
| 1 | Bo | | | Ada Bo | 2 |
| 2 | Cy | | | Ada Bo Cy | 3 |
| 3 | Bo | 1 | Jump `start` to 2 | Cy Bo | 3 |
| 4 | Dee | | | Cy Bo Dee | 3 |
| 5 | Ada | 0 | Stale: 0 is before `start` | Cy Bo Dee Ada | 4 |
| 6 | Eve | | | Cy Bo Dee Ada Eve | 5 |
| 7 | Cy | 2 | Jump `start` to 3 | Bo Dee Ada Eve Cy | 5 |

Row 5 is the one to study. Ada was seen at position 0, but the window starts at 2, so that Ada is no longer inside it. Jumping to position 1 would make the window *longer* and wrongly include a second Bo.

### Python
```python
def longest_fresh_run(artists):
    last_seen = {}
    start = best = 0
    for end, artist in enumerate(artists):
        if artist in last_seen and last_seen[artist] >= start:
            start = last_seen[artist] + 1
        last_seen[artist] = end
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function longestFreshRun(artists) {
  const lastSeen = new Map();
  let start = 0;
  let best = 0;
  for (let end = 0; end < artists.length; end++) {
    const before = lastSeen.get(artists[end]);
    if (before !== undefined && before >= start) start = before + 1;
    lastSeen.set(artists[end], end);
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

**Complexity.** One pass with constant work per song: $O(n)$ time on average. The map holds one entry per distinct artist, so $O(a)$ space for $a$ artists.

**Edge cases.** An empty playlist gives 0, and one artist repeated throughout gives 1. In JavaScript, `before !== undefined` matters: an artist last seen at position 0 would fail a plain truthiness test such as `if (before)`. Artist names that differ only in case or spacing are different keys; decide up front whether "ada" and "Ada" are the same artist.

## Problem 6: The shortest run that reaches a target

A school fundraiser records the money raised each day. The head teacher asks for the shortest run of consecutive days that together raised at least a target. Daily amounts are never negative. Return the number of days, or nothing if no run reaches the target. A target of 0 or less is reached by an empty run, so return 0.

With amounts `[2, 1, 5, 2, 3, 2]` and a target of 7, the answer is 2: positions 2 and 3 raised `5 + 2 = 7`.

**The slow way.** For each start, extend until the target is reached: $O(n^2)$.

**The insight.** This is the mirror image of Problem 3. Grow the window until it is valid. Then, *while* it stays valid, record its length and drop the leftmost day, because a shorter valid window might end at the same place. Recording happens inside the shrinking loop, since every valid window is a candidate and the shrinking stops at the first invalid one.

| `end` | Amount | Valid windows (total), recorded, then shrunk | `start` after | Total after | Best |
| --- | --- | --- | --- | --- | --- |
| 0 | 2 | | 0 | 2 | none |
| 1 | 1 | | 0 | 3 | none |
| 2 | 5 | 0–2 (8), length 3 | 1 | 6 | 3 |
| 3 | 2 | 1–3 (8), length 3; 2–3 (7), length 2 | 3 | 2 | 2 |
| 4 | 3 | | 3 | 5 | 2 |
| 5 | 2 | 3–5 (7), length 3 | 4 | 5 | 2 |

### Python
```python
def shortest_reaching(donations, target):
    if target <= 0:
        return 0
    start = total = 0
    best = None
    for end, amount in enumerate(donations):
        total += amount
        while total >= target:
            length = end - start + 1
            if best is None or length < best:
                best = length
            total -= donations[start]
            start += 1
    return best
```

### JavaScript
```javascript
function shortestReaching(donations, target) {
  if (target <= 0) return 0;
  let start = 0;
  let total = 0;
  let best = null;
  for (let end = 0; end < donations.length; end++) {
    total += donations[end];
    while (total >= target) {
      const length = end - start + 1;
      if (best === null || length < best) best = length;
      total -= donations[start++];
    }
  }
  return best;
}
```

**Complexity.** $O(n)$ time and $O(1)$ space.

**Edge cases.** The early return for a target of 0 or less matters: without it, the inner loop would record a window, empty it, and keep going with `start` past `end`. With a positive target, the loop always stops by the time the window is empty, because an empty window totals 0. If the whole list falls short, the answer is nothing, not 0, so the caller can tell "impossible" from "trivially done".

## Problem 7: The shortest stretch that covers a list

A photographer in a bird hide logs one sighting per minute. To get the shots a magazine wants, they need a stretch of consecutive minutes containing every bird on a list, with repeats meaning more than one sighting: the list `["heron", "heron", "kite"]` asks for at least two heron sightings and one kite. Find the shortest such stretch and return its first and last minute, or nothing if there is none. If several are equally short, return the earliest.

With sightings `["coot", "heron", "duck", "kite", "heron", "coot", "duck", "heron", "kite"]`, the answer is minutes 1 to 4: heron, duck, kite, heron.

**The slow way.** Check every start and end, counting the birds each time: $O(n^3)$, or $O(n^2)$ if the counts are carried along as the end moves.

**The insight.** This is Problem 6 with a richer idea of "valid". Keep `need`, a map from each wanted bird to how many more sightings the window still needs; it can go below zero when the window has spare sightings. Keep `missing`, the total still needed across all birds. A sighting entering lowers `missing` only if its bird was still needed. A sighting leaving raises `missing` only if its bird's count climbs back above zero. The window is valid exactly when `missing` is 0, so checking validity costs nothing.

Birds not on the list are ignored completely. They still take up a minute in the window, which is why the window's length counts them.

![Nine sightings with the shortest covering stretch highlighted](02-cover-window.svg)
<p align="center">Figure 4: Minutes 1 to 4 hold two herons and a kite, and no shorter stretch does</p>

| `end` | Sighting | `need` afterwards | `missing` | Shrinking | Best |
| --- | --- | --- | --- | --- | --- |
| 0 | coot | heron 2, kite 1 | 3 | | none |
| 1 | heron | heron 1, kite 1 | 2 | | none |
| 2 | duck | heron 1, kite 1 | 2 | | none |
| 3 | kite | heron 1, kite 0 | 1 | | none |
| 4 | heron | heron 0, kite 0 | 0 | Record 0–4; drop coot; record 1–4; drop heron, now missing 1 | 1–4 |
| 5, 6 | coot, duck | heron 1, kite 0 | 1 | | 1–4 |
| 7 | heron | heron 0, kite 0 | 0 | 2–7 and 3–7 are longer; drop duck, then kite | 1–4 |
| 8 | kite | heron 0, kite 0 | 0 | 4–8 is longer; drop heron | 1–4 |

### Python
```python
def shortest_cover(sightings, wanted):
    if not wanted:
        return None
    need = {}
    for bird in wanted:
        need[bird] = need.get(bird, 0) + 1
    missing = len(wanted)
    start = 0
    best = None
    for end, bird in enumerate(sightings):
        if bird in need:
            if need[bird] > 0:
                missing -= 1
            need[bird] -= 1
        while missing == 0:
            if best is None or end - start < best[1] - best[0]:
                best = (start, end)
            first = sightings[start]
            if first in need:
                need[first] += 1
                if need[first] > 0:
                    missing += 1
            start += 1
    return best
```

### JavaScript
```javascript
function shortestCover(sightings, wanted) {
  if (wanted.length === 0) return null;
  const need = new Map();
  for (const bird of wanted) need.set(bird, (need.get(bird) ?? 0) + 1);
  let missing = wanted.length;
  let start = 0;
  let best = null;
  for (let end = 0; end < sightings.length; end++) {
    const bird = sightings[end];
    if (need.has(bird)) {
      if (need.get(bird) > 0) missing--;
      need.set(bird, need.get(bird) - 1);
    }
    while (missing === 0) {
      if (best === null || end - start < best[1] - best[0]) best = [start, end];
      const first = sightings[start];
      if (need.has(first)) {
        need.set(first, need.get(first) + 1);
        if (need.get(first) > 0) missing++;
      }
      start++;
    }
  }
  return best;
}
```

**Complexity.** Each minute enters and leaves the window at most once, with constant map work each time: $O(n + m)$ time for $n$ sightings and a list of $m$ birds. Space is $O(d)$ for the $d$ distinct birds on the list.

**Edge cases.** An empty list returns nothing, by choice; one could argue for an empty stretch, and that is worth agreeing with the interviewer. If a bird on the list is never sighted, `missing` never reaches 0 and the answer is nothing. The strict `<` in the comparison keeps the earliest of equally short stretches. A tempting shortcut is to check validity by comparing two whole maps after every step; that costs $O(d)$ per step instead of $O(1)$, and `missing` exists to avoid it.

## Variations

**The highest value in each window.** A river gauge records the water level each hour, and the flood team wants the highest level in every `k`-hour window. A running maximum cannot be updated when the highest item leaves. The fix is to keep a queue of *candidates*: positions whose level could still be the maximum of some future window. When a new level arrives, any candidate with a level no higher can never be the maximum again, because the newcomer is at least as high and will stay in the window longer. So remove those from the back. The front of the queue is then the window's maximum, once you drop it if it has slid out of the window.

### Python
```python
from collections import deque


def highest_levels(levels, k):
    if k <= 0 or k > len(levels):
        return []
    candidates = deque()
    result = []
    for i, level in enumerate(levels):
        while candidates and levels[candidates[-1]] <= level:
            candidates.pop()
        candidates.append(i)
        if candidates[0] <= i - k:
            candidates.popleft()
        if i >= k - 1:
            result.append(levels[candidates[0]])
    return result
```

### JavaScript
```javascript
function highestLevels(levels, k) {
  if (k <= 0 || k > levels.length) return [];
  const candidates = [];
  let head = 0;
  const result = [];
  for (let i = 0; i < levels.length; i++) {
    while (candidates.length > head && levels[candidates[candidates.length - 1]] <= levels[i]) candidates.pop();
    candidates.push(i);
    if (candidates[head] <= i - k) head++;
    if (i >= k - 1) result.push(levels[candidates[head]]);
  }
  return result;
}
```

With levels `[3, 1, 4, 1, 5, 9, 2, 6]` and `k = 3`, the result is `[4, 4, 5, 9, 9, 9]`. Each position joins the queue once and leaves once, so this is $O(n)$, against $O(n \cdot k)$ for scanning each window. JavaScript has no built-in double-ended queue, so the code moves a `head` index instead of removing from the front, which would cost $O(n)$ each time. The queue's levels always decrease from front to back, which is why it is called a *monotonic queue*; Chapter 7, Stacks, uses the same trick.

**Exactly `k` different items.** "How many windows contain exactly 3 species?" is not monotone: adding a bird can push the count from 3 to 4, and removing one can drop it to 2. But "at most 3 species" *is* monotone, and windows with exactly 3 are those with at most 3 minus those with at most 2. Counting windows with "at most" is the longest-window template with one change: at each `end`, every window ending there and starting at or after `start` is valid, so add `end - start + 1`.

**Windows over a stream.** If readings arrive one at a time and never stop, a fixed window still works, but it needs the last `k` readings to know what leaves. Keep them in a circular buffer of size `k`: $O(k)$ memory, $O(1)$ per reading.

**Returning the window, not its size.** Record `start` and `end` whenever the best improves. It costs nothing, and interviewers often ask for it as a follow-up.

## Common slips

- Forgetting to delete a key whose count has fallen to zero, so the number of distinct items is too high.
- Following a stale last-seen position, which moves the left end backwards.
- Recording the answer in the wrong place: after the shrinking loop for longest, inside it for shortest.
- Using a window when values can be negative. The code runs and the answer is wrong.
- Mixing up inclusive and exclusive ends. With both ends inclusive the length is `end - start + 1`; write that formula once and reuse it.
- Returning 0 for "no window exists". Decide what impossible looks like and say it.
- Checking validity by rebuilding something from the whole window each step, which quietly brings back the $O(n \cdot k)$ cost.

## Explaining it in an interview

Start with the brute force and its cost: "Checking every run is $n^2$ windows." Then name the property that makes a window possible: "Costs are never negative, so a window that is over budget can only get better by losing items on the left, and once a window fits, every window inside it fits too."

Next, say what the window remembers and how it changes: "I keep the total. A day entering adds its cost; a day leaving subtracts it." Then explain why the nested loop is linear: "The left end only moves forwards and never passes the right end, so across the whole run it moves at most $n$ times."

Finally, trace a six-item example aloud, pointing at where the answer is recorded. Interviewers listen closely for that, because it is where longest and shortest differ.

### Follow-up questions

**What if some values are negative?** The window's validity is no longer monotone, so the method can drop items that a later refund would have made acceptable. For an exact sum, use running totals with a hash map, as in Chapter 4. For "at most a budget", running totals plus binary search give $O(n \log n)$.

**Why is a loop inside a loop linear here?** Count moves of the left end instead of iterations. It starts at 0, only increases, and never exceeds $n$, so the inner loop's bodies add up to at most $n$ across the whole run.

**What if the window is two-dimensional, such as every 3-by-3 block of a grid?** Slide along each row to get row sums of width 3, then slide down each column of those sums. Each step is still constant, so the whole grid is $O(\text{rows} \times \text{columns})$. Two-dimensional running totals, from Chapter 4, also work.

**Can the same code count windows instead of finding the longest?** Yes, for monotone rules. After shrinking, every window ending at `end` and starting from `start` onwards is valid, which is `end - start + 1` of them.

**How much memory does the playlist problem need for a million songs and fifty artists?** Fifty map entries. The memory depends on the number of distinct keys, not the length of the list.

## Try it

1. **Weekly average temperature.** Given daily temperatures, return the average of every 7-day window.

   *Hint:* a fixed window over a sum; divide when recording.

   *Solution:* keep the sum of the last 7 days and append `total / 7` each time the window is full. Keep the sum as whole tenths of a degree if the inputs are, so rounding does not build up over a long series.

2. **Steady readings.** Find the longest run of days in which the highest and lowest temperatures differ by at most `d`.

   *Hint:* the window needs both its maximum and its minimum.

   *Solution:* keep two monotonic queues as in the river-gauge variation, one for the maximum and one for the minimum. While the front of the max queue minus the front of the min queue exceeds `d`, move `start` on and drop queue fronts that fall outside. Shrinking always helps, so the longest-window template applies, in $O(n)$.

3. **Affordable runs.** Count the runs of consecutive days whose total cost is within the budget.

   *Hint:* Problem 3, but add instead of taking a maximum.

   *Solution:* after shrinking, add `end - start + 1` to the count. With costs `[2, 4, 3]` and a budget of 7, the valid runs are `[2]`, `[4]`, `[3]`, `[2, 4]` and `[4, 3]`, so the answer is 5.

4. **A group arriving together.** A group of friends will join a queue in some order. Given the queue as a list of names and the group as a list, find every position where the next `len(group)` people are exactly the group, in any order.

   *Hint:* a fixed window with counts, as in Problem 2.

   *Solution:* keep a map of counts still needed, plus a single number of mismatches, updated as each person enters and leaves. Record the start whenever the mismatches reach 0. This is $O(n)$, against $O(n \cdot g \log g)$ for sorting each window.

5. **Exactly two species.** Count the windows that contain exactly two different species.

   *Hint:* exactly two is at most two minus at most one.

   *Solution:* write a function that counts windows with at most `m` species, using a counting map and the `end - start + 1` trick, and return `at_most(2) - at_most(1)`.

## Summary

A sliding window turns repeated work over overlapping runs into constant work per step. A fixed window adds what enters and removes what leaves. An elastic window grows on the right and shrinks on the left, and its width is usually the answer.

Before coding, decide what the window remembers, check that it can be updated when one item enters or leaves, and check that the rule for a valid window is monotone. That last check is what rules out negative numbers. For a longest question, record after shrinking; for a shortest one, record while shrinking. Counting maps, with keys deleted at zero, handle "different items" and "covers a list". A monotonic queue handles the maximum or minimum.

Every elastic window is $O(n)$ for the same reason: the left end only moves forwards.
