# 02. Sliding Windows

A window is a run of neighbouring items. When it moves by one place, almost everything inside it stays the same, so there is no reason to add it all up again.

That one observation turns a whole family of problems from $O(n \cdot k)$ into $O(n)$. If a list has 10,000 items and the window is 500 wide, recomputing each window from scratch costs about five million steps; updating it as it moves costs about twenty thousand. This chapter shows the two kinds of window, fixed and elastic, through nineteen problems, and explains the one property that decides whether a window can be used at all. The first seven problems cover the shapes met most often. The other twelve each bend one part of the idea: the window lies on a ring, or is measured in seconds, or is counted and not maximised, or remembers something that cannot be subtracted.

## How to read this chapter

You do not need to read it in one sitting, or in order. The first seven problems and the two sections after them are the foundation. After that, each problem opens with the one idea it adds, and says when it leans on an earlier one.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 7, then exercises 1, 2, 7 and 9 | 25 minutes |
| Second | "Why no window is missed", "Testing a rule before you trust it", "What a window can remember", then Problems 8 to 15 | 35 minutes |
| Third | Problems 16 to 19, streams, the measurements and the later exercises | 30 minutes |
| The night before an interview | The templates, the debugging clinic, "Which pattern is it?" and the two mock interviews | 25 minutes |

For each problem, read the setting and the example, then cover the rest and answer two questions on paper: what does the window remember, and what makes it invalid? With those two answers the code nearly writes itself. Without them, no template will help.

Every listing is given in Python and JavaScript, and the two behave alike unless the text says otherwise.

## When it fits

The word to listen for is *contiguous*: the answer is a run of neighbouring items, not any selection of items. Problem statements say it in many ways.

| What the statement says | What it suggests |
| --- | --- |
| "every block of `k`", "each 7-day period", "a window of size `k`" | A fixed window |
| "longest run such that…", "at most", "no more than" | An elastic window, recording the longest valid one |
| "shortest run that reaches…", "at least", "contains all of" | An elastic window, recording the shortest valid one |
| "how many stretches", "how many runs" with a limit | An elastic window that counts |
| "within any ten minutes", "in a period of 30 seconds" | A window measured in time, not in items |
| "consecutive", "in a row", "stretch", "substring" | Some kind of window |

Three signals point elsewhere. A *subsequence*, which may skip items, is not a window; that is usually Chapter 13, Dynamic Programming. A sum that must hit an exact value when the numbers can be negative is a job for Chapter 4, Running Totals. And a question about any two items, not a run, belongs to Chapter 1, Two Indices, or Chapter 3, Hash Lookups.

The limits in a statement help too. There are $n(n+1)/2$ runs in a list of $n$ items. For 1,000 items that is half a million, and trying them all is fine. For 200,000 items it is 20 thousand million, so somebody expects you to avoid looking at most of them. When the words say "contiguous" and the limits say "about a million items", a window is the first thing to try.

## Two kinds of window

A *fixed* window has a width given in advance. It moves one place at a time: one item enters on the right and one leaves on the left. An *elastic* window has two ends that move independently. The right end advances one item at a time; the left end advances only when the window has to shrink. Its width is usually the answer.

| | Fixed | Elastic, longest | Elastic, shortest |
| --- | --- | --- | --- |
| Width | Given as `k` | The answer | The answer |
| Right end | One step each round | One step each round | One step each round |
| Left end | Exactly `k` behind | Moves while the window is *invalid* | Moves while the window is *valid* |
| When to record | Every round once full | After shrinking | Inside the shrinking loop |

Elastic windows rely on one property, and you should check it before writing any code. For a *longest* question, shrinking an invalid window must eventually make it valid, and a valid window must stay valid when it loses an item. For a *shortest* question, a valid window must stay valid when it gains an item. Properties like these are called *monotone*: they only ever change in one direction as the window grows. A daily cost that is never negative gives exactly that, because adding a day never lowers the total.

### A checklist

Before coding, answer three questions.

1. What does the window need to remember: a sum, a count, a set of letters?
2. Can that be updated when one item enters or leaves?
3. Which rule makes a window invalid, and does shrinking it always help?

If the answer to the second question is no, a plain window is not enough. The highest value in a window is an example: when the highest item leaves, you cannot tell what the new highest is from a single number. The section "What a window can remember" shows the extra structure that fixes it.

### Templates and their invariants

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

**The insight.** A sum is not enough to remember here, because "how many different" cannot be updated from a single number. Instead keep a count for each species in the window. When a bird enters, add one to its count. When a bird leaves, take one away, and if the count reaches zero, delete the species altogether. The number of species is then the number of entries.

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

### Why negative numbers break it

The method depends on one promise: a longer window never costs less. A refund, which is a negative cost, breaks that promise, because a window that is over budget now might be fine a day later.

Take costs `[4, 1, -5]` and a budget of 3. At position 0 the window costs 4, which is over budget, so the 4 is dropped for good. At position 2 a refund of 5 arrives, and the full run `4 + 1 - 5 = 0` would now fit, with length 3. The window has already thrown the 4 away, so it reports 2. Nothing in the code fails; the answer is simply wrong.

Running totals, covered in Chapter 4, handle that case. If the question is an exact sum, a map of earlier running totals finds the answer in $O(n)$. If it is "at most a budget" with negative values, the highest running total seen so far only ever rises, so binary search over it finds the best start for each end, for $O(n \log n)$ overall. The *shortest* run that reaches a target, with values that may fall, has a neat linear answer of its own: Problem 18.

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

There is a neat shortcut. Because only the *longest* window matters, the window never needs to shrink below the best length found so far. Replacing `while` with `if` makes the window slide at its best width instead of shrinking, and the final answer is `n - start`. It is the same $O(n)$, slightly faster, and harder to explain. The section "Why no window is missed" gives the explanation, and Problem 13 is a place where the shortcut earns its keep.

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

## Why no window is missed

A list of seven days has 28 runs. Problem 3 looked at the window seven times, recorded seven lengths, and claimed to have found the longest affordable run of them all. Why can the other 21 be ignored? The answer is worth ten minutes, because it tells you exactly which promise the method depends on, and that promise is weaker than most people think.

### The earliest start that works

Figure 5 shows all 28 runs of Problem 3. Each column is one possible last day; each row is one possible first day; the number is what the run costs. Within a column, going down means starting later, which can only make the run cheaper. So each column has a boundary, with runs that are too expensive above it and affordable ones below. Call the first affordable row in column $e$ the *earliest start*, $s(e)$. The longest affordable run ending on day $e$ is the one that begins at $s(e)$.

![A triangle of costs for every start and end, split by a staircase line that never goes up](02-start-curve.svg)
<p align="center">Figure 5: Every run of the seven days; the window walks along the line, and the line never goes back up</p>

The window's left end follows the boundary. It would miss something only if the boundary could go back up, so that $s(e+1) < s(e)$ for some day. Suppose it did. Then the run from $s(e+1)$ to $e+1$ is affordable. Take away its last day. What is left, from $s(e+1)$ to $e$, is affordable too, since it costs no more. But it ends on day $e$ and starts before $s(e)$, which was supposed to be the earliest start that works. That is a contradiction, so the boundary never goes up.

This is the whole proof. When the window moves on to a new day, every start it has already dropped is still wrong, and the loop that moves `start` right until the run fits stops exactly on the boundary. Each column's best run is recorded, and every run is in some column.

### Two halves of one promise

Look at what the argument used. A valid run had to stay valid when it lost its *last* item. Nothing was said about losing its first.

For sums the two go together, so the difference is easy to overlook. Here is a rule where they come apart: *no day is busier than the first day of the run*. The run 2, 1, 2 obeys it. Take away the last day and 2, 1 obeys it. Take away the first and 1, 2 does not. The template for the longest run is still correct for this rule, because the half it needs is true.

Counting is another matter. The counting version adds `end - start + 1` at each step, which claims that *every* start from the earliest one onwards gives a valid run. That is the other half of the promise. On the days 2, 1, 2 it counts six runs, and only five obey the rule. So: for the longest run, check that valid runs survive losing their last item. For a count, check both ends.

### The shortest run, seen from the start

For a shortest question, turn the picture round and ask, for each start $s$, for the first end at which the run becomes valid. Call it $f(s)$. If a valid run stays valid when an item is added in front, then the run from $s$ to $f(s+1)$ is valid, because it is a valid run with one more item in front. So $f(s) \le f(s+1)$: the first good end never goes back.

The template drops start $s$ in the very round when its run first becomes valid, and records the run just before dropping it. So it records $s$ to $f(s)$ for every start that has a valid run at all, and the shortest valid run is one of those.

The two questions are the same question from two sides. "Raised at least 7" fails exactly when "raised less than 7" holds, and runs that raise less than 7 are closed under losing days. One check on one rule covers both templates.

### The window that refuses to shrink

Problem 4 mentioned replacing `while` with `if`. The window then loses at most one item for each item gained, so its width never falls, and most of the time it is not even valid. Why is its final width the right answer?

It is never too wide. The width grows only in a round in which nothing was dropped, and nothing is dropped only when the window is valid. So for every width reached, some valid run of that width was seen.

It is never too narrow. Let the longest valid run go from $r$ to $e$. Could the window's left end have passed $r$ before the right end reached $e$? Only if the run from $r$ to some earlier end had been tested and found invalid. But that is the valid run with its last few items removed, so it is valid. When the right end reaches $e$, then, the window begins at $r$ or before, and is at least as wide.

Again only the first half of the promise was needed. The trick is good for the longest *length* and nothing else: the window it ends with is often not a valid run, so it cannot be returned, and a count or a shortest run needs the real thing.

### Drop a promise, find a counterexample

| Broken promise | Question and input | Template says | Truth |
| --- | --- | --- | --- |
| Costs are never negative | Longest run costing at most 3, in 4, 1, −5 | 2 | 3 |
| Amounts are never negative | Shortest run reaching 5, in 3, −2, 5 | 3 | 1 |
| Factors are at least 1 | Longest run with product at most 6, in 7, 0 | 1 | 2 |
| Survives losing its last item | Longest run with exactly two kinds, in a, b | 0 | 2 |
| Survives losing its first item | Count of runs led by their busiest day, in 2, 1, 2 | 6 | 5 |

The third row surprises people. Multiplying by whole numbers feels as safe as adding them, but a zero undoes everything before it, just as a large refund does.

## Testing a rule before you trust it

Under pressure it is easy to nod at a rule and call it monotone. A small program can check. Feed it a few possible values and a rule, and it goes through every short list, shortest first, looking for a valid run that becomes invalid when it loses an item at one end. Checking one item at a time is enough: any smaller run can be reached by removing items singly, and if some step on the way breaks the rule, the program will meet that step.

### Python
```python
from itertools import product


def first_rule_break(kinds, longest, valid):
    for length in range(2, longest + 1):
        for window in product(kinds, repeat=length):
            if not valid(window):
                continue
            if not valid(window[1:]):
                return list(window), "left"
            if not valid(window[:-1]):
                return list(window), "right"
    return None
```

### JavaScript
```javascript
function firstRuleBreak(kinds, longest, valid) {
  let windows = kinds.map((kind) => [kind]);
  for (let length = 2; length <= longest; length++) {
    windows = windows.flatMap((window) => kinds.map((kind) => [...window, kind]));
    for (const window of windows) {
      if (!valid(window)) continue;
      if (!valid(window.slice(1))) return [window, "left"];
      if (!valid(window.slice(0, -1))) return [window, "right"];
    }
  }
  return null;
}
```

The empty run is never tested, so a rule may use `max` without a special case. For a *shortest* rule, pass its opposite: `lambda run: not sum(run) >= 7`. Here is what the function reports for rules that come up often, with lists of up to five items.

| A run is valid when | Values tried | First break |
| --- | --- | --- |
| Its total is at most 3 | 0, 1, 2 | None |
| Its total is at most 3 | −2, 1, 2, 4 | −2, 4 fails without its first item |
| All items are different | a, b, c | None |
| Highest minus lowest is at most 1 | 1, 2, 3 | None |
| All items share a factor above 1 | 2, 3, 4, 6 | None |
| It never goes down | 1, 2, 3 | None |
| It has exactly two kinds of item | a, b, c | a, b fails without its first item |
| Each kind in it appears at least twice | a, b, c | a, a fails without its first item |
| Its average is at most 2 | 1, 2, 3 | 1, 3 fails without its first item |

"None" is not a proof. It says that no short list breaks the rule, and for rules as simple as these a break nearly always shows up within three or four items. Five minutes with this function before an afternoon of coding is a good trade.

### Rules made of rules

Real questions often join two conditions: "at most 30 pounds *and* at most three rainy days". There is no need to test every combination from the beginning, because the property behaves well.

If two rules both survive losing an item, so does "both hold", and so does "at least one holds". A run that obeys the first rule still obeys it after the loss, and that is enough for either combination. One window can carry the state of both rules and shrink while the combination is broken.

"Not" turns the property round. If a rule survives losing items, its opposite survives gaining them, which is the reason why longest and shortest questions come in pairs: "within the budget" and "over the budget" are opposites, and the second makes a good shortest question.

"This one but not that one" is where it fails. "At most two languages but not at most one" is a rule that survives nothing, as the table shows. Yet both kinds of question can be rescued. For a count, count the runs that obey the first rule and subtract those that obey the second. For the longest, walk with the first rule alone, and record the window only when the second rule fails. Nothing is missed: if some run ending here obeys the first rule and breaks the second, then the window, which contains that run, breaks the second as well.

The word "or" hides a trap of a different kind. To count the runs that obey at least one of two rules, adding the two counts is wrong, because runs that obey both are counted twice. Count the first, add the second, and take away the count for both together. All three are ordinary windows.

### When the rule fails the test

A failed test does not always mean that windows are useless. There are four ways out, and this chapter uses each of them.

**Subtract one good rule from another.** "Exactly two kinds" fails, but "at most two" and "at most one" both pass, and the first is the difference of the others. That is Problem 14.

**Add a condition that makes it pass.** "Each kind appears at least twice" fails. Fix the number of kinds allowed, and the window gets a rule that passes; then try each number in turn. The second mock interview does this.

**Rewrite the question.** "The average is at most 2" is the same as "the total of the values, each reduced by 2, is at most 0". That turns an average into a sum, with negative numbers in it, and hands the problem to Chapter 4.

**Keep several starts.** If a dropped start might be wanted again, do not drop it; keep a list of the starts that could still win, and find a reason to throw most of them away. That is Problem 18.

## What a window can remember

Each problem so far has kept some small summary of the window. Choosing that summary is most of the design work, and the choices are few enough to list.

| Remember | When an item enters | When an item leaves | Answers |
| --- | --- | --- | --- |
| A total | Add it | Subtract it | Sums and averages |
| A count of flagged items | Add 1 if flagged | Subtract 1 if flagged | "At most two damaged" |
| A count for each kind | Add 1 | Subtract 1, delete at zero | How many kinds, the commonest kind |
| Counts, plus how many are still missing | Lower the shortfall | Raise it again | "Contains all of these" |
| The last position of each kind | Overwrite it | Nothing: compare it with `start` | "No repeats" |
| A number built from the items | Multiply by the base, add | Subtract the leading item's share | "Have I seen this run before?" |
| A queue of candidates | Discard the beaten | Drop the front if it is out of range | Highest, lowest |
| Counts for each value, with a pointer | Add 1, adjust the pointer | Subtract 1, adjust | The middle value |

The third column decides. A total is easy because subtraction undoes addition: knowing the total and the item that leaves, you know the new total. For the highest value there is no such undoing. If the window's maximum was 9 and a 9 leaves, the maximum might still be 9, or might be anything lower, and the number alone cannot tell you.

### The highest value in each window

A river gauge records the water level each hour, and the flood team wants the highest level in every `k`-hour window. The fix is to keep a queue of *candidates*: positions whose level could still be the maximum of some future window. When a new level arrives, any candidate with a level no higher can never be the maximum again, because the newcomer is at least as high and will stay in the window longer. So remove those from the back. The front of the queue is then the window's maximum, once you drop it if it has slid out of the window.

![Eight bars of water level; three of them, each lower than the last, are marked as candidates](02-queue-candidates.svg)
<p align="center">Figure 6: Hour 7 with a six-hour window; only 6, 5 and 4 can still be the maximum of this window or a later one</p>

In Figure 6 the maximum is 6. When hour 9 arrives, the 6 will leave the window, and the 5 behind it is ready to take over. The 3 at hour 4 can never win: the 5 at hour 5 is higher and will outlast it.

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

The queue holds positions, not levels. Positions are what tell you when the front is out of range, and the levels can be looked up from them.

### When nothing can be undone

The queue works because one level can make another irrelevant for good. Some summaries offer neither undoing nor beating. A stonemason lays kerbs of different lengths and wants, for every three neighbouring kerbs, the longest tile that fits each of them a whole number of times: the greatest common divisor of the three. If the kerbs 12, 18 and 30 share 6, and the 12 leaves, what do 18, 30 and the newcomer share? The 6 does not say.

The way out is to arrange that nothing ever leaves. Cut the list into blocks of `k`. Within each block, work out the divisor from the block's left edge up to each position, and from each position up to the block's right edge. Any window of `k` items either is a block or crosses exactly one block boundary. If it crosses, it is the tail of one block and the head of the next, and both have been worked out.

![Eight kerb lengths in blocks of three with running divisors to the right and from the left](02-block-folds.svg)
<p align="center">Figure 7: The window of kerbs 1 to 3 is the tail of block 0 and the head of block 1, so two stored numbers give its answer</p>

### Python
```python
def window_folds(items, k, combine):
    n = len(items)
    if k <= 0 or k > n:
        return []
    from_left = list(items)
    to_right = list(items)
    for i in range(1, n):
        if i % k != 0:
            from_left[i] = combine(from_left[i - 1], items[i])
    for i in range(n - 2, -1, -1):
        if (i + 1) % k != 0:
            to_right[i] = combine(items[i], to_right[i + 1])
    result = []
    for start in range(n - k + 1):
        end = start + k - 1
        if start % k == 0:
            result.append(from_left[end])
        else:
            result.append(combine(to_right[start], from_left[end]))
    return result
```

### JavaScript
```javascript
function windowFolds(items, k, combine) {
  const n = items.length;
  if (k <= 0 || k > n) return [];
  const fromLeft = [...items];
  const toRight = [...items];
  for (let i = 1; i < n; i++) {
    if (i % k !== 0) fromLeft[i] = combine(fromLeft[i - 1], items[i]);
  }
  for (let i = n - 2; i >= 0; i--) {
    if ((i + 1) % k !== 0) toRight[i] = combine(items[i], toRight[i + 1]);
  }
  const result = [];
  for (let start = 0; start + k <= n; start++) {
    const end = start + k - 1;
    result.push(start % k === 0 ? fromLeft[end] : combine(toRight[start], fromLeft[end]));
  }
  return result;
}
```

With `gcd` as the combining function and the kerbs of Figure 7, the result is 6, 3, 15, 3, 12, 4. The work is at most three combinations per item, whatever `k` is. The function never asks what the combination *means*, so it does for the smallest, the largest, the common factor, or joining pieces of text, as long as the grouping does not matter: `combine(a, combine(b, c))` must equal `combine(combine(a, b), c)`. Order is respected, so the operation may be one like joining text, where `a` then `b` differs from `b` then `a`.

The test `start % k == 0` handles the windows that are whole blocks. For those, `to_right[start]` and `from_left[end]` both describe the entire block. Combining the two would be harmless for a divisor or a maximum, and would count everything twice for a sum.

Blocks need a fixed width and the whole list in advance. For an elastic window there is a cousin with the same cost, which keeps two stacks: the older half of the window with its folds towards the middle, and a single fold of everything newer. Items leave by popping the older stack; when it runs out, the newer half is poured into it, each item moving once. Exercise 15 has the code.

## Problem 8: Pots from either end of the polytunnel

A nursery keeps olive trees in heavy pots, in a single row down a narrow polytunnel with a door at each end. Pots cannot be lifted over one another, so the only ones that can be carried out are the ones nearest a door. A customer wants exactly `take` trees. Which set brings in the most money?

With prices `[7, 2, 1, 9, 3, 4, 8]` in tens of pounds and `take = 3`, the best is 19: one pot from the left and two from the right, `7 + 8 + 4`.

**A plausible rule.** Each time, compare the two pots by the doors and take the dearer. On the example this finds 19. Try prices `[4, 10, 1, 1, 5]` and two trees. The rule takes the 5, then the 4, for 9. Taking both from the left gives `4 + 10 = 14`. The rule never sees the 10, because a cheap pot stands in front of it.

**The slow way.** Try both doors at every step: $2^{take}$ sequences, more than a million for 20 trees. Most of them end with the same pots gone, though. Only the number taken from the left matters, so there are $take + 1$ different sets, and adding each one up from scratch costs $O(take^2)$.

**The insight.** Look at what stays behind. However the pots are taken, the ones left form one unbroken row of $n - take$ pots. Choosing pots from the two ends *is* choosing a fixed window in the middle, and the dearest set to take is the cheapest window to leave. That is Problem 1 with a minimum.

![Four rows showing which pots go for each split between the two doors, with totals 10, 17, 19 and 15](02-two-doors.svg)
<p align="center">Figure 8: The four ways to take three pots; from one row to the next, one pot comes back on the left and one goes on the right</p>

The figure also shows a shorter route. From one way of taking to the next, a single pot is returned on the left and a single one is taken on the right. So slide over the *taken* set directly. It needs only `take` moves, however long the polytunnel is.

| From the left | From the right | Returned | Newly taken | Total | Best |
| --- | --- | --- | --- | --- | --- |
| 3 | 0 | | | 10 | 10 |
| 2 | 1 | 1 | 8 | 17 | 17 |
| 1 | 2 | 2 | 4 | 19 | 19 |
| 0 | 3 | 7 | 3 | 15 | 19 |

### Python
```python
def best_from_ends(prices, take):
    if take < 0 or take > len(prices):
        return None
    total = sum(prices[:take])
    best = total
    for right in range(1, take + 1):
        total += prices[-right] - prices[take - right]
        best = max(best, total)
    return best
```

### JavaScript
```javascript
function bestFromEnds(prices, take) {
  if (take < 0 || take > prices.length) return null;
  let total = 0;
  for (let i = 0; i < take; i++) total += prices[i];
  let best = total;
  for (let right = 1; right <= take; right++) {
    total += prices[prices.length - right] - prices[take - right];
    best = Math.max(best, total);
  }
  return best;
}
```

**Complexity.** $O(take)$ time and $O(1)$ extra space. The window over the pots left behind would cost $O(n)$, which is worse when a few pots are taken from a long row and no different when most of them go.

**Edge cases.** Taking no pots earns 0, and here 0 is right: the customer who wants nothing gets nothing. Taking more pots than there are is impossible, so the function returns nothing. When every pot is taken, all the splits give the same total. In Python `prices[-right]` counts from the end; JavaScript needs `prices.length - right`, because `prices[-1]` is simply undefined.

**Seeing it elsewhere.** Statements about ends are often statements about a middle in disguise: trimming a recording at both ends, cutting a rope from both sides, dropping the first and last few pages of a scan. Whenever things are removed only from the outside, ask what the rest looks like. Exercise 4 uses the same turn on an elastic window.

## Problem 9: The shortest arc round the reservoir

A path runs all the way round a reservoir, with numbered posts at equal distances. The ranger has weighed the litter lying near each post. A volunteer has a sack to fill and wants the shortest unbroken arc of posts that holds at least `target` kilos. Return the first post of the arc and the number of posts in it. After the last post comes post 0 again.

With litter `[4, 1, 0, 2, 1, 3]` and a target of 7, the answer is post 5 and 2 posts: `3 + 4`, across the join. An answer that ignored the join would be four posts, 0 to 3.

**The slow way.** From each post, walk round until the sack is full: $O(n^2)$.

**The insight.** This is Problem 6 on a ring, so let the right end walk round twice and take every index modulo $n$. Two questions then need an answer. How far must the walk go? And can the arc overlap itself?

The second question is where programs go wrong. A common way to deal with a ring is to write the list out twice and run the ordinary code. With litter `[3, 1, 2]` and a target of 8, the doubled list is `3, 1, 2, 3, 1, 2`, and the ordinary code happily reports `3 + 1 + 2 + 3 = 9` over four posts. The ring has three. The litter at post 0 has been picked up twice.

One check before the loop settles it. If the whole ring holds less than the target, no arc can do it, so return nothing. If the ring holds at least the target, then from any start one full lap is enough, so the shortest arc from there never needs more than $n$ posts, and nothing is counted twice.

As for how far to walk: an arc is fixed by its first post, and there are only $n$ of those. Once `start` has moved past post $n - 1$, every further arc repeats one already seen.

![A ring of six posts with the arc from post 5 to post 0 marked, and the same posts written out twice in a row](02-reservoir-ring.svg)
<p align="center">Figure 9: On the unrolled ring the best arc crosses the join; the shaded posts of the second lap are never used as a start</p>

| `end` | Post | Kilos in the arc | Arcs recorded before shrinking | `start` after |
| --- | --- | --- | --- | --- |
| 0 to 2 | 0, 1, 2 | 4, 5, 5 | | 0 |
| 3 | 3 | 7 | four posts from 0 | 1 |
| 4 | 4 | 4 | | 1 |
| 5 | 5 | 7 | five from 1 | 2 |
| 6 | 0 | 10 | five from 2, four from 3, three from 4, two from 5 | 6, so stop |

### Python
```python
def shortest_arc(litter, target):
    n = len(litter)
    if target <= 0 or sum(litter) < target:
        return None
    start = total = 0
    best = None
    for end in range(2 * n):
        total += litter[end % n]
        while total >= target:
            length = end - start + 1
            if best is None or length < best[1]:
                best = (start % n, length)
            total -= litter[start % n]
            start += 1
        if start >= n:
            break
    return best
```

### JavaScript
```javascript
function shortestArc(litter, target) {
  const n = litter.length;
  if (target <= 0 || litter.reduce((sum, kilos) => sum + kilos, 0) < target) return null;
  let start = 0;
  let total = 0;
  let best = null;
  for (let end = 0; end < 2 * n && start < n; end++) {
    total += litter[end % n];
    while (total >= target) {
      const length = end - start + 1;
      if (best === null || length < best[1]) best = [start % n, length];
      total -= litter[start % n];
      start++;
    }
  }
  return best;
}
```

**Complexity.** The right end takes at most $2n$ steps and the left at most $n$, so $O(n)$ time and $O(1)$ extra space. The list is never copied.

**Edge cases.** An empty ring returns nothing, because its sum, 0, is below any positive target. A ring of one post returns that post if it holds enough. A target of 0 or less returns nothing here, since an arc of no posts has no first post; Problem 6 returned the number 0 instead, which made sense when only a length was asked for.

**Longest arcs.** For a longest question on a ring, the check changes sides. To find the longest arc with *at most* `budget` kilos, first ask whether the whole ring fits. If it does, the answer is all $n$ posts, and without that check the window would grow to twice the ring and beyond. If it does not, no arc of $n$ posts is valid, so every valid arc is shorter than a lap and the ordinary loop is safe. In both cases one question about the full lap, asked first, does the work of a cap on the width.

## Problem 10: Ten seconds at the castle gate

A sensor in the gateway of a ruined castle records the second at which each visitor walks in. The fire officer asks: what is the largest number of people who came through in any `span` seconds? The times are in order and may repeat.

With times `[0, 4, 9, 10, 13, 14, 21, 22, 23, 35]` and a span of 10, the answer is 4, first reached by the visitors at 4, 9, 10 and 13.

**A plausible solution.** Divide the clock into blocks of ten seconds, 0 to 9, 10 to 19 and so on, count each block and take the largest. It is one line with a counting map, and it says 3.

![Entries on a time line with four fixed blocks above and two sliding windows below](02-gate-times.svg)
<p align="center">Figure 10: Fixed blocks split the busy moments between them; a window anchored on an entry does not</p>

The busy moment from 4 to 13 straddles the line at 10, and the blocks share it out. How wrong can they be? Any ten seconds touch at most two blocks, so one of the two holds at least half of the people. The blocks report something between half the truth and the truth. For a fire officer that is not good enough. For drawing a chart of visitors through the day it is fine.

**Another slow way.** Try each second as the start of a span. The cost depends on the length of the day, 86,400 seconds, and not on the number of visitors, and it breaks down if the times are in milliseconds.

**The insight.** Two observations. First, only spans that *begin* at an entry need checking. Take any span and slide it later until its left edge meets the next entry: nobody inside is lost, and somebody may be gained on the right. Second, the window is now measured in seconds, not in items, so its two ends move by different numbers of visitors. That changes nothing in the template. An entry at the right end comes in; entries at the left end leave while they are too old.

"Too old" needs a decision. This version uses a *half-open* span: it includes its first second and stops just before `time + span`. A visitor at 4 and one at 14 are ten seconds apart, and the span from 4 up to 14 does not include the second of them. Counting both ends, the answer on this data would be 5: 4, 9, 10, 13 and 14. Half-open spans fit together without gaps or overlaps, which is why most software uses them. Say which one you mean; it is a single character in the code.

### Python
```python
def busiest_span(times, span):
    start = 0
    best = (0, None)
    for end, time in enumerate(times):
        while time - times[start] >= span:
            start += 1
        if end - start + 1 > best[0]:
            best = (end - start + 1, times[start])
    return best
```

### JavaScript
```javascript
function busiestSpan(times, span) {
  let start = 0;
  let best = [0, null];
  for (let end = 0; end < times.length; end++) {
    while (times[end] - times[start] >= span) start++;
    if (end - start + 1 > best[0]) best = [end - start + 1, times[start]];
  }
  return best;
}
```

**Complexity.** Each entry comes in once and leaves at most once: $O(n)$ time, $O(1)$ extra space, whatever the span. Unsorted times must be sorted first, for $O(n \log n)$.

**Edge cases.** With no visitors the count is 0 and there is no starting time. Several visitors in the same second are separate entries with equal times and are all counted. The span must be positive. Times taken from a wall clock can go backwards when the clocks change in autumn, so store them as seconds since a fixed moment.

**Turning it round.** Suppose the officer has a limit instead: never more than three people in any ten seconds. Was it broken? No window is needed. The limit is broken exactly when some entry and the third one before it are less than ten seconds apart, because those two and the two between them make four. So check `times[i] - times[i - 3] < span` for each `i` from 3. On this data `times[4] - times[1]` is `13 - 4 = 9`, so it was broken. The question fixed the time and measured the count; the check fixes the count and measures the time. The same check drives limits on password attempts, and Chapter 8 of Systems at Scale, Fair Use Limits, looks at what it costs to keep the times.

## Problem 11: Cylinders filled to the same level

A science teacher has a shelf of measuring cylinders holding different amounts of water, and a jug with `water` millilitres more. Water can be added to a cylinder but not poured out. For a demonstration she wants as many cylinders as possible to show exactly the same level. How many can it be?

With amounts `[3, 9, 6, 4, 10, 7]` and 5 millilitres in the jug, the answer is 3. One way is to raise the 3 and the 4 to 6, which uses 3 + 2.

**Where is the window?** Nothing here is in a row. The cylinders may be chosen from anywhere on the shelf, so by the test of "contiguous" this should not be a window at all. Look at the choice more closely, though. Suppose the final level is that of the fullest cylinder chosen; raising everyone above it would only waste water. Which others should join it? The ones that need the least, which are the ones just below it in amount. So sort the amounts, and the best choice for each level is an unbroken run that ends at that level. Order was never part of the question, so we were free to choose one that helps.

**What does the window remember?** The water needed to bring everyone up to the fullest. When a new cylinder enters, it is at least as full as the others, so the target level goes up for *all* of them. That sounds like a change to every item in the window, which is the kind of work a window is meant to avoid. But they all rise by the same amount. If the new level is $d$ higher and there are $w$ cylinders below it, the water needed grows by $d \cdot w$: one multiplication. When the emptiest cylinder leaves, take away what it alone would have needed.

| Enters | Rise times cylinders below | Needed | Dropped | Needed after | Window |
| --- | --- | --- | --- | --- | --- |
| 3 | | 0 | | 0 | 3 |
| 4 | 1 × 1 | 1 | | 1 | 3 4 |
| 6 | 2 × 2 | 5 | | 5 | 3 4 6 |
| 7 | 1 × 3 | 8 | the 3, which needed 4 | 4 | 4 6 7 |
| 9 | 2 × 3 | 10 | the 4, which needed 5 | 5 | 6 7 9 |
| 10 | 1 × 3 | 8 | the 6, which needed 4 | 4 | 7 9 10 |

Is the rule one that a window can use? Dropping the emptiest cylinder saves water. Dropping the fullest lowers the target for everyone, which saves water too. So yes, at both ends.

### Python
```python
def most_level(amounts, water):
    amounts = sorted(amounts)
    start = needed = best = 0
    for end, level in enumerate(amounts):
        if end > start:
            needed += (level - amounts[end - 1]) * (end - start)
        while needed > water:
            needed -= level - amounts[start]
            start += 1
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function mostLevel(amounts, water) {
  const sorted = [...amounts].sort((a, b) => a - b);
  let start = 0;
  let needed = 0;
  let best = 0;
  for (let end = 0; end < sorted.length; end++) {
    if (end > start) needed += (sorted[end] - sorted[end - 1]) * (end - start);
    while (needed > water) needed -= sorted[end] - sorted[start++];
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

**Complexity.** Sorting costs $O(n \log n)$ and the window $O(n)$, so the sort decides. If the amounts are small whole numbers, counting how many cylinders have each amount replaces the sort.

**Edge cases.** With an empty jug the answer is the largest number of cylinders that are already equal. Equal amounts add nothing, since the rise is 0. An empty shelf gives 0. In JavaScript the comparison function is not optional: without it, `sort` compares numbers as text and puts 10 before 9. Python's `sorted` returns a new list; the JavaScript version copies before sorting so that the caller's array is left as it was.

**Follow-up: water may also be poured out.** Moving water in either direction costs its volume, and the total moved must be at most `water`. The best level for a group is now its *middle* cylinder and not its fullest. The chosen group is still a run of the sorted list, but the cost is measured from the middle, and running totals from Chapter 4 give it for any run in constant time. The window's two ends move exactly as before.

## Problem 12: Two closures, one season

A swimming pool must close twice this season: `tiling` days in a row for the tilers, and `boiler` days in a row for the heating engineers. The two cannot work at the same time, and either may come first. Given the visitors expected each day, choose the days that turn away the fewest people.

With visitors `[8, 3, 2, 2, 1, 5, 8, 5, 7]` in tens, two days of tiling and three for the boiler, the fewest is 13: for example, tiling on days 1 and 2 and the boiler on days 3 to 5.

**A plausible rule.** Give one job its quietest days, then fit the other around it. The quietest two days are 3 and 4, with `2 + 1 = 3`. The boiler then has to go to days 0 to 2 for 13 or somewhere later, and the total is 16. Start with the boiler instead: its quietest days are 2 to 4, with 5, and the tiling is pushed out to days 0 and 1 for 11. Also 16. Both jobs want the same quiet dip, and whichever takes the middle of it wastes the rest.

**The slow way.** Try every pair of positions: $O(n^2)$ with sums from a sliding window.

**The insight.** Fix the order, tiling first. For any position of the boiler work, the tiling should take the cheapest place that ends before it. As the boiler moves one day later, exactly one more place becomes available for the tiling. So the cheapest place never has to be searched for again: compare the new one with the best so far. Two windows move together, one behind the other, and a single remembered value connects them. Then do the same with the order reversed and take the better.

![Five rows, one for each position of the boiler work, with the cheapest earlier place for the tiling](02-two-closures.svg)
<p align="center">Figure 11: Tiling before boiler; in the last row the newest place for the tiling costs 6, so the remembered 3 is kept</p>

The value remembered is not the current window. On the last row the tiling window has moved to days 4 and 5, which cost 6, while the best is still days 3 and 4, for 3.

### Python
```python
def cheapest_closures(visitors, tiling, boiler):
    def in_order(first, second):
        early = sum(visitors[:first])
        late = sum(visitors[first:first + second])
        cheapest, where = early, 0
        best = (early + late, 0, first)
        for start in range(first + 1, len(visitors) - second + 1):
            early += visitors[start - 1] - visitors[start - 1 - first]
            late += visitors[start + second - 1] - visitors[start - 1]
            if early < cheapest:
                cheapest, where = early, start - first
            if cheapest + late < best[0]:
                best = (cheapest + late, where, start)
        return best

    if tiling <= 0 or boiler <= 0 or tiling + boiler > len(visitors):
        return None
    lost, tiling_day, boiler_day = in_order(tiling, boiler)
    other_lost, other_boiler_day, other_tiling_day = in_order(boiler, tiling)
    if other_lost < lost:
        return other_lost, other_tiling_day, other_boiler_day
    return lost, tiling_day, boiler_day
```

### JavaScript
```javascript
function cheapestClosures(visitors, tiling, boiler) {
  function inOrder(first, second) {
    let early = 0;
    let late = 0;
    for (let i = 0; i < first; i++) early += visitors[i];
    for (let i = first; i < first + second; i++) late += visitors[i];
    let cheapest = early;
    let where = 0;
    let best = [early + late, 0, first];
    for (let start = first + 1; start + second <= visitors.length; start++) {
      early += visitors[start - 1] - visitors[start - 1 - first];
      late += visitors[start + second - 1] - visitors[start - 1];
      if (early < cheapest) {
        cheapest = early;
        where = start - first;
      }
      if (cheapest + late < best[0]) best = [cheapest + late, where, start];
    }
    return best;
  }

  if (tiling <= 0 || boiler <= 0 || tiling + boiler > visitors.length) return null;
  const [lost, tilingDay, boilerDay] = inOrder(tiling, boiler);
  const [otherLost, otherBoilerDay, otherTilingDay] = inOrder(boiler, tiling);
  if (otherLost < lost) return [otherLost, otherTilingDay, otherBoilerDay];
  return [lost, tilingDay, boilerDay];
}
```

**Complexity.** Each order takes one pass with four updates a day: $O(n)$ time and $O(1)$ extra space.

**Why both orders are needed.** A pair of closures has one of them first, so the two passes between them see every pair. If the jobs take the same number of days, the second pass finds nothing new. On the example the second pass also reaches 13, with the boiler on days 1 to 3 and the tiling on days 4 and 5. That is luck: with visitors `[1, 9, 9, 1, 1]`, one day of tiling and two for the boiler, tiling first costs 3 and boiler first costs 11.

**Edge cases.** If the two jobs need more days than the season has, there is no answer. The jobs may touch: tiling that ends on day 2 and a boiler that starts on day 3 do not overlap. When several plans turn away equally few people, this version keeps the first it met, with tiling first; if the caller cares about ties, ask how.

**A third job.** For three jobs in a fixed order, remember the best place for the first, then the best total for the first two, and add the third window. Each job adds one remembered value, and each possible order needs a pass. With many jobs of the same length this becomes a table with a row for each job, which is where Chapter 13, Dynamic Programming, takes over. The technique here is the smallest case of that: a best-so-far carried along behind a moving window.

## Problem 13: Beach huts for a postcard

A row of beach huts is painted in several colours. A photographer wants the longest unbroken row of a *single* colour for a postcard, and the council has paint for at most `pots` huts, in any colours. How long can the row be?

With huts red, red, blue, red, green, green, blue, green, green and one pot, the answer is 5: repaint the second blue hut, at position 6, and positions 4 to 8 are green.

**The insight.** Take any run of huts. The cheapest way to make it one colour is to keep its commonest colour and repaint the others. So a run is possible when its width minus the count of its commonest colour is at most `pots`. Losing a hut lowers the width by one and the commonest count by at most one, so the rule survives losing items at either end. The template applies, with a count for each colour.

One thing is awkward. When a hut enters, its colour may become the commonest, and one comparison updates the maximum. When a hut *leaves*, the maximum may fall, and finding the new one means looking through all the counts. With a handful of colours that is fine, and you could stop here at $O(n)$ steps of a few operations each. With thousands of kinds it is not.

**A number that is allowed to be wrong.** Only the longest row is wanted, so use the window that refuses to shrink: one hut in, at most one out. Now suppose we never lower `most`, the count of the commonest colour, even when it has gone out of date. It then means "the largest count any window has had so far". Can that lead to a wrong answer?

It could do so only by letting the window grow when it should not. A hut is dropped exactly when the test `width - most > pots` succeeds at the new width. From then on, every later round tests that same width, so the window cannot grow until `most` rises. And `most` rises only when the newest hut's colour really has that count, in this very window. If, on the other hand, nothing has been dropped since `most` last rose, then the huts that made it rise are all still inside. Either way, a window that grows has an honest count, and between growths the answer does not change.

| `end` | Hut | `most` | True commonest | Dropped | Window | Width |
| --- | --- | --- | --- | --- | --- | --- |
| 0 to 2 | red, red, blue | 2 | 2 | | R R B | 3 |
| 3 | red | 3 | 3 | | R R B R | 4 |
| 4 | green | 3 | 2 | red | R B R G | 4 |
| 5 | green | 3 | 2 | red | B R G G | 4 |
| 6 | blue | 3 | 2 | blue | R G G B | 4 |
| 7 | green | 3 | 3 | red | G G B G | 4 |
| 8 | green | 4 | 4 | | G G B G G | 5 |

From position 4 to 6 the window is a fiction. R B R G would need two pots, and there is one. No harm is done, because the width claimed, 4, was truly possible at position 3. At position 8 green reaches four, `most` rises, and the window is allowed to grow.

### Python
```python
def longest_one_colour(huts, pots):
    counts = {}
    start = most = 0
    for end, colour in enumerate(huts):
        counts[colour] = counts.get(colour, 0) + 1
        most = max(most, counts[colour])
        if end - start + 1 - most > pots:
            counts[huts[start]] -= 1
            start += 1
    return len(huts) - start
```

### JavaScript
```javascript
function longestOneColour(huts, pots) {
  const counts = new Map();
  let start = 0;
  let most = 0;
  for (let end = 0; end < huts.length; end++) {
    const count = (counts.get(huts[end]) ?? 0) + 1;
    counts.set(huts[end], count);
    most = Math.max(most, count);
    if (end - start + 1 - most > pots) {
      counts.set(huts[start], counts.get(huts[start]) - 1);
      start++;
    }
  }
  return huts.length - start;
}
```

**Complexity.** $O(n)$ time on average, one map update in and at most one out per hut, and $O(c)$ space for $c$ colours.

**Edge cases.** With no pots the answer is the longest run already of one colour. With enough pots the whole row qualifies. An empty row gives 0. The counts may fall to zero and stay in the map, which does not matter here, because nobody asks how many keys there are.

**If the huts themselves are wanted.** The final window may be one of the fictions, so do not return it. Note `start` and `end` in the rounds where the window grew, which are the rounds where nothing was dropped.

**The same answer from an older problem.** Pick a colour and call every other hut damaged. Then Problem 4 finds the longest row that `pots` repairs can make in that colour. Do it once for each colour and take the longest: $O(c \cdot n)$, four lines, and nothing to prove. It makes a good first answer in an interview and an excellent test for the clever one.

## Problem 14: Stretches with exactly two languages

A museum runs guided tours back to back, each in one language. A trainee guide will shadow an unbroken stretch of tours, and the trainer wants the stretch to contain exactly `kinds` different languages. How many stretches are there to choose from?

For tours fr, fr, de, fr, es, de, es and two languages, the answer is 9.

**A plausible solution.** Use the longest-window template with a counting map. Shrink while there are more than two languages, and whenever the window then has exactly two, add 1 to the count. On the example this gives 5.

The smallest input that shows the fault is fr, fr, de. Exactly two languages appear in tours 0 to 2 and in tours 1 to 2, so the answer is 2. The program looks at one window for each end, the longest, and counts 1. The template finds the *best* window for each end; here *every* good window for each end is wanted.

**The insight, in two steps.** First, count something easier: the stretches with *at most* two languages. Once the window has been shrunk to its earliest start, every later start works too, since dropping tours cannot add a language. So the number of good stretches ending at `end` is the width of the window, `end - start + 1`. Adding up widths counts all of them.

Second, a stretch has exactly two languages when it has at most two but does not have at most one. Everything with at most one also has at most two, so the exact count is a plain difference:

$$exactly(k) = atMost(k) - atMost(k - 1)$$

For the example that is $17 - 8 = 9$.

![A triangle of cells, one per stretch, with the cells holding exactly two languages forming a band between two staircases](02-exact-grid.svg)
<p align="center">Figure 12: Each end contributes the starts between the two lines; subtracting the lower region from the upper leaves the band</p>

This is why "exactly two" could not have a window of its own. In Figure 5 the good runs filled a region with one edge, and the window walked along that edge. Here the good runs form a band with two edges, and it takes two walks.

| `end` | Tour | Earliest start, at most 2 | Earliest start, at most 1 | Stretches added |
| --- | --- | --- | --- | --- |
| 0, 1 | fr, fr | 0 | 0 | 0 |
| 2 | de | 0 | 2 | 2 |
| 3 | fr | 0 | 3 | 3 |
| 4 | es | 3 | 4 | 1 |
| 5 | de | 4 | 5 | 1 |
| 6 | es | 4 | 6 | 2 |

### Python
```python
def stretches_at_most(tours, kinds):
    if kinds < 0:
        return 0
    counts = {}
    start = found = 0
    for end, language in enumerate(tours):
        counts[language] = counts.get(language, 0) + 1
        while len(counts) > kinds:
            first = tours[start]
            counts[first] -= 1
            if counts[first] == 0:
                del counts[first]
            start += 1
        found += end - start + 1
    return found


def stretches_exactly(tours, kinds):
    return stretches_at_most(tours, kinds) - stretches_at_most(tours, kinds - 1)
```

### JavaScript
```javascript
function stretchesAtMost(tours, kinds) {
  if (kinds < 0) return 0;
  const counts = new Map();
  let start = 0;
  let found = 0;
  for (let end = 0; end < tours.length; end++) {
    counts.set(tours[end], (counts.get(tours[end]) ?? 0) + 1);
    while (counts.size > kinds) {
      const first = tours[start];
      const left = counts.get(first) - 1;
      if (left === 0) counts.delete(first);
      else counts.set(first, left);
      start++;
    }
    found += end - start + 1;
  }
  return found;
}

function stretchesExactly(tours, kinds) {
  return stretchesAtMost(tours, kinds) - stretchesAtMost(tours, kinds - 1);
}
```

**Complexity.** Two passes of $O(n)$ on average, with $O(kinds)$ space for the counts. If the tours arrive one at a time, run the two windows side by side in a single loop, each with its own map and its own start, and add the distance between the starts, as the table does.

**Edge cases.** With `kinds` equal to 0 the answer is 0, because every stretch has at least one tour; the function gets there by treating "at most −1" as impossible. With more languages asked for than exist, both counts include everything and the difference is 0. An empty list gives 0. The count itself can be large: a list of 200,000 tours has about 20 thousand million stretches. That is exact in Python and in JavaScript's ordinary numbers, but it overflows a 32-bit integer in many other languages.

**At least.** How many stretches have *at least* three languages? Every stretch either has at least three or has at most two, so it is the total less the other count: $28 - 17 = 11$. You can also count them directly. For each end, shrink while the window still has three languages; the number of starts dropped so far, which is `start`, is the number of good stretches ending here. "At most" adds the width of the window; "at least" adds the position of its left end.

## Problem 15: A cellar that keeps its temperature

A cheesemaker logs the temperature of a cellar once a day. Hard cheese ripens best when the temperature hardly moves, and she wants the longest run of days in which the warmest and the coldest day differ by at most `spread` degrees. Return the first and last day of the run, the earliest if several are equally long.

With temperatures `[12, 13, 11, 14, 13, 15, 14, 14, 17, 13]` and a spread of 2, the answer is days 3 to 7.

![A line of ten temperatures with a box around days 3 to 7](02-cellar.svg)
<p align="center">Figure 13: The longest box that is two degrees tall and holds every day it covers</p>

**The slow way.** For each start, extend to the right while keeping the highest and lowest so far: $O(n^2)$. Growing is easy, since a new value can only push the extremes out. It is shrinking that hurts, because the day that leaves may have been the extreme.

**The insight.** The rule passes the test: taking days away can only bring the highest and lowest closer. So the elastic template applies, and the window must remember its highest *and* its lowest value. That is the queue of candidates from Figure 6, twice: `highs`, whose values fall from front to back, and `lows`, whose values rise. The window is valid while the difference between the two fronts is at most `spread`.

When it is not valid, there is no need to drop days one at a time. The two fronts are the days that clash, and as long as both are inside, the window stays invalid. So the left end can jump straight past the *earlier* of the two. Removing that day from its queue brings up the next candidate, and the test is repeated.

| Day | Temperature | `highs` | `lows` | Clash | `start` | Length |
| --- | --- | --- | --- | --- | --- | --- |
| 0 | 12 | 12 | 12 | | 0 | 1 |
| 1 | 13 | 13 | 12, 13 | | 0 | 2 |
| 2 | 11 | 13, 11 | 11 | | 0 | 3 |
| 3 | 14 | 14 | 14 | 14 against the 11 of day 2 | 3 | 1 |
| 4 | 13 | 14, 13 | 13 | | 3 | 2 |
| 5 | 15 | 15 | 13, 15 | | 3 | 3 |
| 6 | 14 | 15, 14 | 13, 14 | | 3 | 4 |
| 7 | 14 | 15, 14 | 13, 14 | | 3 | 5 |
| 8 | 17 | 17 | 17 | 17 against 13, then against 14 | 8 | 1 |
| 9 | 13 | 13 | 13 | 17 against 13 | 9 | 1 |

On day 8 the first jump is past the 13 of day 4. The next lowest is the 14 of day 7, which clashes too, and a second jump leaves only day 8.

### Python
```python
def longest_steady(temps, spread):
    highs, lows = deque(), deque()
    start = 0
    best = None
    for end, temp in enumerate(temps):
        while highs and temps[highs[-1]] <= temp:
            highs.pop()
        highs.append(end)
        while lows and temps[lows[-1]] >= temp:
            lows.pop()
        lows.append(end)
        while temps[highs[0]] - temps[lows[0]] > spread:
            if highs[0] < lows[0]:
                start = highs.popleft() + 1
            else:
                start = lows.popleft() + 1
        if best is None or end - start > best[1] - best[0]:
            best = (start, end)
    return best
```

### JavaScript
```javascript
function longestSteady(temps, spread) {
  const highs = [];
  const lows = [];
  let highFront = 0;
  let lowFront = 0;
  let start = 0;
  let best = null;
  for (let end = 0; end < temps.length; end++) {
    while (highs.length > highFront && temps[highs[highs.length - 1]] <= temps[end]) highs.pop();
    highs.push(end);
    while (lows.length > lowFront && temps[lows[lows.length - 1]] >= temps[end]) lows.pop();
    lows.push(end);
    while (temps[highs[highFront]] - temps[lows[lowFront]] > spread) {
      if (highs[highFront] < lows[lowFront]) start = highs[highFront++] + 1;
      else start = lows[lowFront++] + 1;
    }
    if (best === null || end - start > best[1] - best[0]) best = [start, end];
  }
  return best;
}
```

The Python version uses the `deque` imported with `highest_levels`.

**Complexity.** Each day joins two queues and leaves each at most once, so $O(n)$ time. The queues can hold every day of the window, so $O(n)$ space in the worst case.

**Why no other queue entries need care.** After a jump, could a queue still hold a day before the new `start`? The front that was removed is the earlier of the two fronts. Positions in each queue increase from front to back, so everything behind it is later, and the other queue's front is later as well. No entry is left behind the new start.

**Edge cases.** An empty log has no run, so the function returns nothing. The spread must not be negative, or even a single day would fail the test. With a spread of 0 the answer is the longest run of equal temperatures, and the queues handle ties because equal values replace each other. Temperatures below zero are harmless: only differences matter. If the readings are decimals, compare with a small allowance, or store tenths of a degree as whole numbers; `0.3 - 0.1` is not exactly `0.2`.

**Other ways.** A sorted list of the window's values also gives both extremes, but inserting into it moves up to $k$ items each time. Two heaps work too, throwing away stale tops as they surface, for $O(n \log n)$. The heaps have one advantage: they still help when the window's items leave in some order other than arrival.

## Problem 16: A phrase that comes back

A folk-music archive stores each tune as a list of notes. A collector believes that dancers remember a tune by its first repeated phrase, and wants, for a phrase length `k`, the first place where a phrase of `k` notes is a repeat of an earlier one. Return the positions of both. The two may overlap.

Take a tune written as steps of the scale, `[1, 2, 3, 4, 5, 3, 2, 3, 4, 5, 6, 5]`, and `k = 4`. The phrase 2, 3, 4, 5 at position 1 comes back at position 6.

**The slow way.** Put every window of `k` notes in a set until one is already there. There are about $n$ windows and copying each costs $k$, so $O(n \cdot k)$ time and as much memory. For a few thousand notes and a phrase of eight, this is the right program: `tuple(notes[i:i + k])` in a set, and done. For a million notes and phrases of ten thousand, the copies alone come to 10 thousand million numbers.

**The insight.** Neighbouring windows differ by one note at each end, so describe a window by something that can be updated: a single number. Read the four notes as the digits of a decimal number. The window 1, 2, 3, 4 is 1,234. To move on, subtract the leading digit's share, multiply by ten, and add the new digit.

![A twelve-note tune with windows of four notes written as four-digit numbers](02-tune-numbers.svg)
<p align="center">Figure 14: Each window becomes a number, and the next number follows from the last in three operations; 2345 turns up twice</p>

Real notes need a larger base than ten, and a phrase of ten thousand notes would need a number with tens of thousands of digits. So keep only the remainder after dividing by a large number, the *modulus*. Subtracting, multiplying and adding all work on remainders. The result is a *fingerprint* of the window, and this method is usually called a *rolling hash*.

A fingerprint can lie. Equal phrases always have equal fingerprints, but two different phrases may share one by accident. So when a fingerprint turns up again, compare the notes themselves before believing it. The fingerprint's job is to make that comparison rare.

### Python
```python
def repeated_phrase(notes, k, base=131, modulus=1_000_000_000_039):
    if k <= 0 or k > len(notes):
        return None
    lead = pow(base, k - 1, modulus)
    seen = {}
    fingerprint = 0
    for end, note in enumerate(notes):
        if end >= k:
            fingerprint = (fingerprint - notes[end - k] * lead) % modulus
        fingerprint = (fingerprint * base + note) % modulus
        start = end - k + 1
        if start < 0:
            continue
        for earlier in seen.get(fingerprint, []):
            if notes[earlier:earlier + k] == notes[start:start + k]:
                return earlier, start
        seen.setdefault(fingerprint, []).append(start)
    return None
```

### JavaScript
```javascript
function repeatedPhrase(notes, k, base = 131, modulus = 1_000_000_000_039) {
  if (k <= 0 || k > notes.length) return null;
  let lead = 1;
  for (let i = 1; i < k; i++) lead = (lead * base) % modulus;
  const same = (a, b) => {
    for (let i = 0; i < k; i++) if (notes[a + i] !== notes[b + i]) return false;
    return true;
  };
  const seen = new Map();
  let fingerprint = 0;
  for (let end = 0; end < notes.length; end++) {
    if (end >= k) {
      fingerprint = (fingerprint - (notes[end - k] * lead) % modulus + modulus) % modulus;
    }
    fingerprint = (fingerprint * base + notes[end]) % modulus;
    const start = end - k + 1;
    if (start < 0) continue;
    if (!seen.has(fingerprint)) seen.set(fingerprint, []);
    const earlier = seen.get(fingerprint);
    for (const other of earlier) if (same(other, start)) return [other, start];
    earlier.push(start);
  }
  return null;
}
```

How rare? I made up a tune of 20,000 random notes and counted the pairs of windows of 12 notes that were different and still had the same fingerprint.

| Modulus | False matches |
| --- | --- |
| 97 | 2,059,345 |
| 10,007 | 19,769 |
| 1,000,003 | 205 |
| 1,000,000,000,039 | 0 |

There are about 200 million pairs, and each has roughly one chance in the modulus of clashing, which predicts 2 million, 20 thousand, 200 and 0.0002. The answers were right with every modulus, because every match was checked. With 97, though, the program spends its time checking.

**Complexity.** One pass with a constant number of operations per note, and a check of $k$ notes when a fingerprint repeats. With a large modulus that is $O(n + k)$ on average. The memory is one number per window, $O(n)$, whatever `k` is.

**Choosing the numbers.** The base should be larger than any note value, so that different short phrases get different numbers. The modulus should be large and prime. In JavaScript there is an upper limit too: every product must stay below $2^{53}$, or the last digits are lost and equal windows may stop matching. Here the largest product is about $131 \times 10^{12}$, well inside. If strangers supply the input and the base is known, they can construct phrases that all clash, and every check becomes slow; choosing the base at random when the program starts prevents that.

**Edge cases.** A phrase length of 0, or longer than the tune, gives nothing. One note repeated, such as 60, 60, 60 with `k = 2`, gives positions 0 and 1, which overlap; if overlapping is not wanted, accept a match only when `start - earlier >= k`. Leading zeros do no harm, because all the windows compared have the same length.

**The longest phrase that comes back.** If a phrase of five notes returns, so do its first four, and every shorter piece of it. So "some phrase of length `k` repeats" is true up to some length and false beyond, and binary search from Chapter 6 finds the turning point with about $\log_2 n$ runs of this function. Exercise 13 has the code.

## Problem 17: The weaver's motifs

A patterned band comes off a loom as a line of coloured stitches: `r` for red, `b` for blue, `w` for white. A motif is a short sequence of stitches, and all the motifs on the design sheet have the same width. The weaver wants every position where all the motifs on the sheet appear back to back, in any order, each as many times as it is listed.

With the band `brwbbbrrwbrwbbbrww` and the motifs `rwb`, `bbr`, `rwb`, the answer is `[1, 4, 7]`. At position 4, for instance, the band reads `bbr`, `rwb`, `rwb`.

**The slow way.** At each position, cut the next stretch into motifs and count them. For a band of $n$ stitches and $m$ motifs of width $w$ that is $O(n \cdot m \cdot w)$. With a band of 100,000 stitches and fifty motifs of ten stitches, 50 million character comparisons, most of them repeats of the ones made ten positions earlier.

**The insight.** Which earlier window shares its work with the window at position 7? Not the one at position 6: its pieces are cut in different places, and none of them is the same. It is the one at position 4, exactly one motif back, which has every piece but one in common.

So there are $w$ separate problems. Those starting at 0, $w$, $2w$ and so on form one *lane*; those starting at 1, $w + 1$, $2w + 1$ form the next. Within a lane the band is a list of pieces, and the question becomes "find every window of $m$ pieces that matches a list of counts". That is Problem 7 with nothing to spare.

![An eighteen-stitch band cut into three-stitch pieces in three different ways, with the pieces of lane 1 all matching motifs](02-motif-lanes.svg)
<p align="center">Figure 15: Three lanes, three ways of cutting the same band; only lane 1 lines up with the motifs</p>

Within a lane, two things can go wrong when a piece enters. If the piece is not a motif at all, no window can contain it, so throw everything away and start again after it. If it is a motif that the window already has enough of, drop pieces from the left until there is room. What remains is always a window in which nothing is over its count. When its length reaches $m$ pieces, every count must be exactly right, because $m$ pieces with none over can only be all of them.

| Piece | Position | Dropped | Window | Found |
| --- | --- | --- | --- | --- |
| rwb | 1 | | rwb | |
| bbr | 4 | | rwb bbr | |
| rwb | 7 | | rwb bbr rwb | 1 |
| rwb | 10 | rwb | bbr rwb rwb | 4 |
| bbr | 13 | bbr | rwb rwb bbr | 7 |

Nothing needs to be dropped after a match. The window is full, so whatever comes next is either not a motif, and clears it, or is one too many of something, and pushes the left end along.

### Python
```python
def motif_starts(band, motifs):
    if not motifs:
        return []
    width = len(motifs[0])
    need = {}
    for motif in motifs:
        need[motif] = need.get(motif, 0) + 1
    starts = []
    for lane in range(width):
        held = {}
        start = lane
        for end in range(lane, len(band) - width + 1, width):
            piece = band[end:end + width]
            if piece not in need:
                held = {}
                start = end + width
                continue
            held[piece] = held.get(piece, 0) + 1
            while held[piece] > need[piece]:
                held[band[start:start + width]] -= 1
                start += width
            if end + width - start == width * len(motifs):
                starts.append(start)
    return sorted(starts)
```

### JavaScript
```javascript
function motifStarts(band, motifs) {
  if (motifs.length === 0) return [];
  const width = motifs[0].length;
  const need = new Map();
  for (const motif of motifs) need.set(motif, (need.get(motif) ?? 0) + 1);
  const starts = [];
  for (let lane = 0; lane < width; lane++) {
    let held = new Map();
    let start = lane;
    for (let end = lane; end + width <= band.length; end += width) {
      const piece = band.slice(end, end + width);
      if (!need.has(piece)) {
        held = new Map();
        start = end + width;
        continue;
      }
      held.set(piece, (held.get(piece) ?? 0) + 1);
      while (held.get(piece) > need.get(piece)) {
        const first = band.slice(start, start + width);
        held.set(first, held.get(first) - 1);
        start += width;
      }
      if (end + width - start === width * motifs.length) starts.push(start);
    }
  }
  return starts.sort((a, b) => a - b);
}
```

**Complexity.** The lanes together cut the band into about $n$ pieces. Each enters once and leaves at most once, and cutting or looking up a piece costs $w$, so the total is $O(n \cdot w)$: the factor $m$ has gone. If $w$ is large as well, the fingerprints of Problem 16 replace the pieces and remove that factor too. Space is $O(m)$ counts.

**Edge cases.** An empty design sheet is defined here to match nowhere. A band shorter than one motif has no pieces in any lane. All motifs must have the same width; if they differ, the pieces no longer line up into lanes, and the problem becomes much harder. The starts are collected lane by lane, so they are sorted before being returned.

The idea travels. Whenever data comes in records of fixed length, and you do not know where the first record begins, there are as many lanes as positions in a record. Bytes read from the middle of a file of four-byte numbers have four lanes.

## Problem 18: The shortest climb

A cycling club wants its steepest training climb. A trail has marker posts every 100 metres, and the altitude at each is known. Find the shortest stretch of trail whose end is at least `gain` metres higher than its start. The trail may dip in between. Return the two posts, or nothing.

With altitudes `[310, 305, 322, 340, 330, 318, 326, 352, 371, 365, 398, 402]` and a gain of 45, the answer is posts 6 to 8, from 326 to 371.

**Why the ordinary window fails.** In terms of the steps between posts this is Problem 6: find the shortest run of changes that adds up to at least 45. But the changes can be negative, and Problem 6 needed them not to be. Take altitudes 0, 3, 1, 6 and a gain of 5. The changes are +3, −2 and +5, and the last alone is enough: a climb of one step. The template reaches a total of 6 at the end, records three steps, drops the +3, finds a total of 3 and stops. The dip hides the fact that dropping one *more* step would raise the total again.

**The insight.** Work with the altitudes and keep a list of starts that might still be the best one. For the moment imagine keeping all of them. When the trail reaches a new post, two arguments thin the list out.

*A start that has succeeded is finished.* If the climb from start $s$ reaches `gain` at this post, record it and remove $s$. Any later post would give a longer climb from the same start.

*A start that is higher and earlier is useless.* If an older start $s$ is at least as high as the new post, then whatever climb begins at $s$ could begin at the new post instead. The end would be the same, the gain at least as large, and the climb shorter. So remove $s$.

The second rule removes from the back everything at least as high as the newcomer, which leaves altitudes that rise from front to back. The lowest start is therefore at the front, and it is the first to succeed. So try the front, and if it fails, all the others fail too.

![A trail profile with the starts still in play marked at posts 5, 6 and 7 and the two-step climb to post 8](02-climb-profile.svg)
<p align="center">Figure 16: Post 5 succeeds first, with 53 metres in three steps; post 6 then succeeds with 45 metres in two</p>

At post 8, altitude 371, the queue holds posts 5, 6 and 7 with altitudes 318, 326 and 352. Post 5 succeeds, 53 metres in three steps, and is removed. Post 6 succeeds, 45 metres in two steps, and is removed. Post 7 fails, with 19. The others had gone earlier. Post 1 succeeded at post 7, with 47 metres in six steps, and each of posts 0, 2, 3 and 4 was beaten by a later post no higher than itself.

### Python
```python
def shortest_climb(altitudes, gain):
    if gain <= 0:
        return None
    starts = deque()
    best = None
    for end, height in enumerate(altitudes):
        while starts and height - altitudes[starts[0]] >= gain:
            start = starts.popleft()
            if best is None or end - start < best[1] - best[0]:
                best = (start, end)
        while starts and altitudes[starts[-1]] >= height:
            starts.pop()
        starts.append(end)
    return best
```

### JavaScript
```javascript
function shortestClimb(altitudes, gain) {
  if (gain <= 0) return null;
  const starts = [];
  let front = 0;
  let best = null;
  for (let end = 0; end < altitudes.length; end++) {
    while (starts.length > front && altitudes[end] - altitudes[starts[front]] >= gain) {
      const start = starts[front++];
      if (best === null || end - start < best[1] - best[0]) best = [start, end];
    }
    while (starts.length > front && altitudes[starts[starts.length - 1]] >= altitudes[end]) starts.pop();
    starts.push(end);
  }
  return best;
}
```

**Complexity.** Each post joins the queue once and leaves once, by the front or by the back: $O(n)$ time and $O(n)$ space.

**Is this still a sliding window?** The two ends of the search still move forwards only. What has changed is that the starts in play are no longer one unbroken block. The window has holes in it, where a start has been ruled out by a better one. The queue in Figure 6 is the same structure, with the roles swapped: there the survivors were candidates for the highest value, here for the best start.

**Edge cases.** The gain must be positive, or a climb of no length would do. If the trail never rises enough, the function returns nothing. A trail that only falls keeps exactly one start, the latest post. If two climbs are equally short, the one that ends first is returned.

**For any list of positive and negative numbers.** The altitudes are the running totals of the changes. So "the shortest run of days with a net profit of at least 500 pounds" is this problem after one pass that turns daily profits into running totals, with a 0 in front for the state before day 0. Chapter 4 explains running totals; the queue is what a window becomes when the totals can go down.

## Problem 19: Shots in the right order

An archive has a film reel described as a list of shots. An editor wants the shortest unbroken clip that shows certain shots *in a given order*, with any other shots allowed in between. Return the first and last shot of the clip, the earliest if several are equally short.

The reel, thirteen shots, is harbour, crowd, harbour, gull, ferry, crowd, ferry, sunset, harbour, ferry, gull, crowd, sunset. The editor wants harbour, then ferry, then sunset. The answer is shots 8 to 12.

**Why counting fails.** Problem 7 finds the shortest stretch that contains a list, and on this reel it reports shots 6 to 8: ferry, sunset, harbour. All three are there and the story runs backwards. Counts know what a window contains and nothing about the order, and there is no small change to the counts that would fix it. When the leftmost harbour leaves, whether the clip still works depends on where the other harbours stand among the ferries.

**The insight.** For any clip that ends at a given shot, only one start is worth having: the latest one that works. It can be found by walking backwards from the end, matching the wanted shots from last to first and taking each at the first opportunity.

So alternate two walks. Scan forwards from the current position, matching harbour, ferry, sunset in turn, until the last is found. That fixes the earliest possible *end*. Then walk back from it to find the latest *start* for that end. Record the clip, and begin the next scan one shot after that start.

![The thirteen shots with a forward scan and a backward walk for each of the two clips found](02-shots-walk.svg)
<p align="center">Figure 17: The scan forwards finds where a clip can end; the walk back finds how late it can begin</p>

The first scan matches harbour at 0, ferry at 4 and sunset at 7. Walking back from 7 it matches ferry at 6 and harbour at 2, so the clip is 2 to 7, six shots. The next scan starts at 3 and matches harbour at 8, ferry at 9 and sunset at 12. The walk back ends at 8, and the clip is five shots long. The next scan starts at 9 and finds no harbour, so the search is over.

### Python
```python
def shots_in_order(reel, wanted):
    if not wanted:
        return None
    best = None
    scan = 0
    while True:
        found = 0
        while scan < len(reel) and found < len(wanted):
            if reel[scan] == wanted[found]:
                found += 1
            scan += 1
        if found < len(wanted):
            return best
        start = scan
        while found > 0:
            start -= 1
            if reel[start] == wanted[found - 1]:
                found -= 1
        if best is None or scan - start < best[1] - best[0] + 1:
            best = (start, scan - 1)
        scan = start + 1
```

### JavaScript
```javascript
function shotsInOrder(reel, wanted) {
  if (wanted.length === 0) return null;
  let best = null;
  let scan = 0;
  while (true) {
    let found = 0;
    while (scan < reel.length && found < wanted.length) {
      if (reel[scan] === wanted[found]) found++;
      scan++;
    }
    if (found < wanted.length) return best;
    let start = scan;
    while (found > 0) {
      start--;
      if (reel[start] === wanted[found - 1]) found--;
    }
    if (best === null || scan - start < best[1] - best[0] + 1) best = [start, scan - 1];
    scan = start + 1;
  }
}
```

**Why nothing is missed.** Let the forward scan begin at position $p$ and end at $e$, and let the walk back stop at $s$. No clip that begins at $p$ or later can end before $e$, because the scan takes each wanted shot as early as possible. So any clip beginning between $p$ and $s$ is at least as long as the clip from $s$ to $e$, and the next scan may safely begin at $s + 1$.

**What does it cost?** At first sight each scan might cross most of the reel, and there might be $n$ of them, for $O(n^2)$. It is better than that. Take one shot at position $x$, and look at the clips found that contain it. Give each clip a number: how many of the wanted shots the walk back had still to match when it reached $x$, before it looked at $x$ itself. With $m$ wanted shots that number lies between 1 and $m$. Suppose two of the clips, $[s_1, e_1]$ and the later $[s_2, e_2]$, had the same number $j$. The later clip shows the first $j$ wanted shots somewhere from $s_2$ to $x$. The earlier clip shows the remaining ones after $x$ and up to $e_1$. Put together, the stretch from $s_2$ to $e_1$ contains everything in order, and it starts later than the clip the walk back found for the end $e_1$. That cannot be, since the walk back finds the latest start. So each shot lies in at most $m$ clips. The scans also pass over shots that lie between clips, but over each of those only once. The total is $O(n \cdot m)$ time, and $O(1)$ extra space.

**Edge cases.** An empty wish list returns nothing. If the shots never appear in order, the first scan runs off the end and returns nothing. A list that wants the same shot twice, harbour and harbour, needs two different harbours, and the walk handles that because each match uses up one position. The strict comparison keeps the earliest of equally short clips.

**A one-pass alternative.** Keep one number for each wanted shot: the latest start from which the wanted shots up to that one have appeared in order. When a shot arrives that matches number $j$ on the list, copy the value of number $j - 1$ to it, working from the last to the first. When the last number changes, a clip ends here. That also costs $O(n \cdot m)$, needs $O(m)$ space, and never looks back, so it works on a reel that is still being filmed. It is a small table of the kind Chapter 13 is about, and it shows where the border between the two patterns lies.

## Windows over a stream

So far the whole list was in memory. Often it is not: a sensor sends a reading every second and never stops, and a screen must show the average of the last minute.

A fixed window still works, but it has to know what leaves. That means keeping the last `k` readings, and nothing older. A plain list used in a circle is enough, called a *ring buffer*. Reading number `seen` goes into slot `seen % k`, and whatever was in that slot is exactly the reading that arrived `k` steps ago.

### Python
```python
def live_average(k):
    recent = [0.0] * k
    total = 0.0
    seen = 0

    def add(reading):
        nonlocal total, seen
        slot = seen % k
        total += reading - recent[slot]
        recent[slot] = reading
        seen += 1
        if slot == k - 1:
            total = sum(recent)
        return total / k if seen >= k else None

    return add
```

### JavaScript
```javascript
function liveAverage(k) {
  const recent = new Array(k).fill(0);
  let total = 0;
  let seen = 0;
  return function add(reading) {
    const slot = seen % k;
    total += reading - recent[slot];
    recent[slot] = reading;
    seen++;
    if (slot === k - 1) total = recent.reduce((sum, value) => sum + value, 0);
    return seen >= k ? total / k : null;
  };
}
```

Look at the line that recomputes the total whenever the last slot has been filled. It looks like a waste, but it happens once every `k` readings and costs `k` additions, so it adds one operation per reading on average. What it buys is a fresh start.

A running total of decimals collects small rounding errors, and it never forgets them. That is rarely the real trouble: in a million made-up readings between 10 and 20 with a window of 60, the total without the refresh was off by about $10^{-11}$. A single bad reading is worse. I put one reading of $10^{17}$, the kind of nonsense a loose cable produces, among the same million. While it is in the window the average is absurd, as it should be. When it leaves, the total should recover. It does not. Near $10^{17}$ the numbers an ordinary decimal can hold are 16 apart, so each small change made during that minute was rounded to a multiple of 16, most often to nothing. For the remaining readings, more than 999,000 of them, the program without the refresh showed an average 0.59 too high, 15.16 where the truth was 14.57. With the refresh it was right again within a lap.

**Windows in time.** For "visitors in the last ten minutes", keep the entry times in a queue. Add new ones at the back, drop those that are too old from the front, and the length is the answer. The memory is the number of entries in the window, which on a busy day may be more than you want. A cheaper version keeps one counter for each second, 600 for ten minutes, in a ring buffer. It cannot tell apart entries within the same second, so it may be wrong by the entries of a single second at the edge, which is a fair price for a fixed amount of memory.

**The last sixty readings are not the last minute.** Here is an invented story with a common cause. A greenhouse sends its temperature once a second, and a controller opens the roof when the average of the last 60 readings passes 28 degrees. One morning the radio link fails at 7:10, with the greenhouse at 16 degrees, and comes back at 11:40, when it is 33. The controller takes the first new reading, drops one from 7:09, and works out an average of 16.3. The average passes 28 with the 43rd new reading, and in normal times that would be 42 seconds later and no disaster. But the link is poor that day. It delivers five readings, fails for ten minutes, and delivers five more, and all the while the window still holds dozens of readings from the cool early morning. The roof opens at one in the afternoon.

Every line of the code did what it said. "The last 60 readings" had been written down as "the last minute", and the two are the same only while nothing goes wrong. The repair was to store a time with each reading and to drop by age, as in Problem 10, with a second rule: if fewer than 30 readings remain in the minute, report "not known" and raise an alarm. When you meet a window in a specification, ask which of the two is meant. A window of items always has something to say, even when it has no business saying it.

**Late arrivals.** Readings that travel over a network can arrive out of order, and a window that has moved on cannot take back a late one. The usual answer is to wait: hold readings for a few seconds, release them in order, and accept that anything later than that is lost or is reported as a correction. Chapter 8, Heaps, has a problem that puts readings back in order.

**Elastic windows.** The longest run within a budget also works on a stream, in one pass. But its memory is the width of the window, which may grow with the stream. If the budget is large enough for everything, everything is kept. Before promising to run an elastic window for ever, ask for a limit on its width.

## Counting the steps

The costs in this chapter were argued. Here they are counted, for two pairs of programs.

`run_work` counts the additions made by the slow way of Problem 3, which restarts from every day, and the moves made by the window. `peak_work` counts comparisons for the highest value in each window: scanning each one, and using the queue. The costs come from a small generator, so that both languages get the same made-up list of digits from 0 to 9.

### Python
```python
def made_up_costs(n):
    costs, x = [], 1
    for _ in range(n):
        x = x * 16807 % 2147483647
        costs.append(x % 10)
    return costs


def run_work(costs, budget):
    restarts = 0
    for start in range(len(costs)):
        total = 0
        for end in range(start, len(costs)):
            restarts += 1
            total += costs[end]
            if total > budget:
                break
    moves = start = total = 0
    for cost in costs:
        total += cost
        moves += 1
        while total > budget:
            total -= costs[start]
            start += 1
            moves += 1
    return restarts, moves


def peak_work(levels, k):
    scans = (len(levels) - k + 1) * (k - 1)
    compared = 0
    candidates = deque()
    for i, level in enumerate(levels):
        while candidates:
            compared += 1
            if levels[candidates[-1]] > level:
                break
            candidates.pop()
        candidates.append(i)
        if candidates[0] <= i - k:
            candidates.popleft()
    return scans, compared
```

### JavaScript
```javascript
function madeUpCosts(n) {
  const costs = [];
  let x = 1;
  for (let i = 0; i < n; i++) {
    x = (x * 16807) % 2147483647;
    costs.push(x % 10);
  }
  return costs;
}

function runWork(costs, budget) {
  let restarts = 0;
  for (let start = 0; start < costs.length; start++) {
    let total = 0;
    for (let end = start; end < costs.length; end++) {
      restarts++;
      total += costs[end];
      if (total > budget) break;
    }
  }
  let moves = 0;
  let start = 0;
  let total = 0;
  for (const cost of costs) {
    total += cost;
    moves++;
    while (total > budget) {
      total -= costs[start++];
      moves++;
    }
  }
  return [restarts, moves];
}

function peakWork(levels, k) {
  const scans = (levels.length - k + 1) * (k - 1);
  let compared = 0;
  const candidates = [];
  let head = 0;
  for (let i = 0; i < levels.length; i++) {
    while (candidates.length > head) {
      compared++;
      if (levels[candidates[candidates.length - 1]] > levels[i]) break;
      candidates.pop();
    }
    candidates.push(i);
    if (candidates[head] <= i - k) head++;
  }
  return [scans, compared];
}
```

With a budget equal to the number of days, the affordable runs get longer as the list grows. With the budget held at 100 they stay at about 22 days.

| Days | Restarting, budget 100 | Restarting, budget = days | Window, budget 100 | Window, budget = days |
| --- | --- | --- | --- | --- |
| 1,000 | 23,087 | 201,712 | 1,974 | 1,765 |
| 2,000 | 46,550 | 806,987 | 3,979 | 3,561 |
| 4,000 | 92,533 | 3,187,793 | 7,976 | 7,118 |
| 8,000 | 184,015 | 12,645,326 | 15,983 | 14,267 |
| 16,000 | 369,025 | 50,399,569 | 31,983 | 28,388 |

![Three curves on logarithmic axes: restarting with a growing budget rises steeply, the other two rise together](02-slow-and-fast.svg)
<p align="center">Figure 18: Both axes multiply; a line that rises twice as steeply grows with the square of the list</p>

The first column of restarts is a surprise if you expected $O(n^2)$. It only doubles when the list doubles. Restarting costs $n$ times the *length of a typical run*, and here that length does not depend on $n$. For 16,000 days, this is how the budget changes the picture:

| Budget | Longest run | Additions, restarting | Moves, window | Ratio |
| --- | --- | --- | --- | --- |
| 10 | 10 | 49,082 | 31,999 | 1.5 |
| 100 | 35 | 369,025 | 31,983 | 12 |
| 1,000 | 253 | 3,545,243 | 31,756 | 112 |
| 10,000 | 2,282 | 33,026,900 | 29,723 | 1,111 |
| 80,000 | 16,000 | 128,008,000 | 16,000 | 8,000 |

So the slow way is fine when the runs are bound to be short, and that is worth saying in an interview: "If no run can be longer than about twenty, restarting is a small loop and harder to get wrong." The window's advantage is that its cost does not depend on the answer.

For the highest value in each window of 50, over 16,000 levels, scanning makes 781,599 comparisons and the queue 30,339. With windows of 1,600 the scan needs 23,027,199 and the queue 30,348, almost the same as before.

Counts are not seconds. On one laptop with Python 3.14, restarting with a budget of 16,000 took 4.1 seconds and the window 2 milliseconds, about as far apart as the counts suggest. But for the windows of 50, calling the built-in `max` on each slice took 15 milliseconds and the queue 3. Twenty-six times fewer comparisons made it five times faster, because `max` runs as compiled code and the queue runs as Python. Count steps to learn how a program grows. Time it to decide which one to ship.

## Debugging clinic

Something is wrong with each of these six short programs. All of them pass a few tests, and one passes every test you can give it. Before reading the diagnosis, look for a small input that breaks the program, or say what else is wrong with it.

### 1. The jump that goes backwards

The playlist of Problem 5, a line shorter.

```text
last_seen = {}
start = best = 0
for end, artist in enumerate(artists):
    if artist in last_seen:
        start = last_seen[artist] + 1
    last_seen[artist] = end
    best = max(best, end - start + 1)
```

It passes a, b, c and a, a and a, b, a. It fails on a, b, b, a, where it answers 3 and the truth is 2. At the second b the window jumps to position 2. At the second a, the map remembers an a at position 0, and `start` moves back to 1, which lets both b's in again.

The map describes the whole list so far; the window is only part of it. Every fact read from the map must be checked against the window. Either test `last_seen[artist] >= start`, or write `start = max(start, last_seen[artist] + 1)`. The second form states the rule outright: the left end never moves back. An `assert` that says the same will find this bug the first time a test runs into it.

### 2. A queue of values

The highest level in each window, keeping levels in the queue in place of positions.

```text
for i, level in enumerate(levels):
    while queue and queue[-1] <= level: queue.pop()
    queue.append(level)
    if i >= k and queue[0] == levels[i - k]: queue.popleft()
    if i >= k - 1: result.append(queue[0])
```

On levels 5, 5, 1 with `k = 2` it returns 5, 1. The second window holds 5 and 1, so its maximum is 5. When the second 5 arrived it removed the first, since an equal level is beaten. Then the first 5 leaves the window, the front of the queue is a 5, and the program removes it. It was the other 5.

Two fixes work. Keep equal levels, by popping only when `queue[-1] < level`, so that every 5 has its own entry. Or store positions, as this chapter does, and the question "has the front left the window?" never depends on the value. The second is safer, because it cannot be broken by a later change of `<=` into `<`.

### 3. The counter that gives up too easily

Problem 7 with two maps, `have` and `need`, and a count of the birds whose need is met.

```text
for end, bird in enumerate(sightings):
    have[bird] += 1
    if have[bird] == need.get(bird, 0): met += 1
    while met == len(need):
        record start and end if shorter
        first = sightings[start]
        have[first] -= 1
        if have[first] <= need.get(first, 0): met -= 1
        start += 1
```

With the sightings a, a, b and the list a, b, it returns positions 0 to 2. The best is 1 to 2. After the first record it drops an a. One a is left and one is needed, so the need is still met, but the test `<=` says that it is not, and the shrinking stops too early.

The test on the way in and the test on the way out must be mirror images. Coming in, the need becomes met when the count *reaches* the number needed. Going out, it stops being met when the count falls *below* it: `<`, not `<=`. It helps to write down, for one bird with a need of 2, the counts 0, 1, 2, 3 and mark the step where `met` changes. There is only one such step, between 1 and 2, and both tests must describe it.

### 4. Nothing wrong with the answers

```text
start = best = 0
for end in range(len(artists)):
    while artists[end] in artists[start:end]:
        start += 1
    best = max(best, end - start + 1)
```

This one is correct, and short enough to be tempting. The fault is its speed. `artists[start:end]` copies the window, and `in` then searches the copy. With a playlist of $n$ songs that are all different, the window grows to the full list, and about $n^2/2$ names are copied: 50 million for 10,000 songs, where the map of Problem 5 does 10,000 lookups. If one artist repeats after a long gap, the loop copies the window again for every single step to the left.

When reviewing window code, look for any expression inside the loop that mentions the whole window: a slice, a `sum`, a `max`, a `sorted`, a new set. Each brings back the factor `k` that the window was meant to remove. The same goes for `queue.shift()` in JavaScript, which may move everything behind the item it removes.

### 5. The average that never comes back

```text
total += reading - recent[slot]
recent[slot] = reading
show total / k
```

It ran for months on a weather station. One afternoon a sensor sent NaN, the value that stands for "not a number", and the display showed NaN until somebody restarted the program two days later. (The story is invented; the bug is common.)

Any sum with NaN in it is NaN. When the bad reading leaves the window, the program computes NaN minus NaN, which is NaN again. Recomputing each window from scratch would have healed after `k` readings; the running total carries the damage for ever. The smallest test is a window of 1 and the readings NaN, 5: the second average should be 5.

Either refuse bad readings at the door, and decide what the window should do about the gap, or use a total that is refreshed, as in `live_average`. Do both if anyone depends on the display. In general, a state that is only ever updated keeps every mistake it has made, and a state that is rebuilt from time to time does not.

### 6. One word

Problem 6 with `if` where it had `while`.

```text
for end, amount in enumerate(donations):
    total += amount
    if total >= target:
        best = shorter of best and (end - start + 1)
        total -= donations[start]
        start += 1
```

Amounts 1, 1, 5 and a target of 5: it answers 3, and the last day alone is enough. When the 5 arrives, the total is 7. The program records three days, drops one, and moves on, although two days and then one day would still have been valid.

The same change was harmless in Problem 4. There the longest run was wanted, and a window that stays too wide for a while does no damage, because only a *wider* one could improve the answer. Here narrower is better, so stopping early skips precisely the windows that matter. If you use the `if` trick, write a comment that says why it is safe for this question.

### Slips worth a last look

- A key whose count has fallen to zero is still in the map, and the number of kinds is too high.
- Both ends inclusive means the width is `end - start + 1`. Write the formula once.
- A window used on values that can be negative. The code runs and the answer is wrong.
- Returning 0 for "no window exists". Decide what impossible looks like and say it.
- On a ring, one item counted twice.

### Checks that need no second program

A brute force on small random lists is the best test for a window, and it takes five lines. A few relations between answers are quicker still, and hold at any size:

| Do this | Then |
| --- | --- |
| Reverse the list, if the rule ignores order | The longest and shortest lengths stay the same, and so do all counts |
| Raise the budget by one | The longest run never gets shorter |
| Raise the target by one | The shortest run never gets shorter |
| Allow every kind: `stretches_at_most(tours, len(tours))` | The count is $n(n+1)/2$ |
| Put a value above the budget in the middle | The answer is the better of the two halves |
| Negate all the levels | The highest of each window becomes minus the lowest |

Reversing finds program 3: on b, a, a it returns the right length, and on a, a, b it does not, so one of the two must be wrong.

## Which pattern is it?

Here are twelve questions of the kind you might be asked, made up for this chapter. Seven of them are not windows, although most sound as if they were. Decide which pattern fits each before reading on.

**1.** *A beekeeper weighs a hive every evening. In which seven days did it gain the most?*

A fixed window over the daily gains would work, but look again. The gain over seven days is the last weight minus the first, and everything between cancels. One subtraction per position, `weight[i + 7] - weight[i]`, and no window at all. When a quantity is already a running total, such as a weight, an altitude or a meter reading, a stretch is only its two ends.

**2.** *From a year of market days, find the ten with the highest takings.*

A heap of ten, from Chapter 8, or a sort. The ten days need not be neighbours. The missing word is "consecutive", and it changes everything.

**3.** *In a weather diary, find the longest stretch with as many sunny days as rainy ones.*

Running totals with a hash map, Chapter 4. Count a sunny day as +1 and a rainy day as −1; a stretch is balanced when the total is the same at both ends. A window fails here, because an unbalanced stretch may be mended by making it longer, so there is never a good reason to let go on the left.

**4.** *A tide gauge logs the water every minute. Find the longest stretch in which no two neighbouring readings differ by more than 5 centimetres.*

A counter. When a new reading breaks the rule, it breaks it together with the reading just before it, so the only valid stretch from there on starts at the new reading. The window never shrinks; it either grows or starts afresh. Add one, or reset to one.

**5.** *Lamp posts stand along a promenade at known distances from the pier. How many pairs are at most 50 metres apart?*

A window over the sorted positions, counting as in Problem 14: for each post, add the number of earlier posts still within reach, which is `end - start`. Chapter 1, Two Indices, has the same idea from the other side. The question asks for pairs, not runs, but after sorting, the partners of each post form a run.

**6.** *A gallery knows when each of its loans arrives and leaves. What is the most items on loan at the same moment?*

A sweep over sorted events, Chapter 5, Intervals. Compare it with Problem 10. There, things happened at a moment and the span was fixed. Here, each thing has a length of its own, and the question is about overlap.

**7.** *A web page lets visitors ask for the total rainfall between any two dates.*

Running totals, Chapter 4, built once. A window is good for a sequence of stretches whose ends only move forwards. Visitors ask in any order.

**8.** *Railway tickets change price every day. A ticket may be resold up to five days after it was bought. What is the most profit one ticket can make?*

A queue of candidates. For each selling day, the best buying day is the cheapest among the five before it, a sliding minimum. Without the limit of five days, a single running minimum would do, because then nothing ever leaves.

**9.** *For each day of a summer, how many days did it take until a warmer one came?*

A stack, Chapter 7. There is one answer for each day and the distance is not bounded by anything. The stack and the queue of candidates discard beaten items in the same way; the queue also lets go at the front, because a window has a left edge.

**10.** *In a row of coloured flags, find the longest stretch that reads the same from both ends.*

Two indices growing outwards from each centre, Chapter 1. The rule survives losing one item at *both* ends together, but not at one end alone, so a stretch cannot be found by moving the ends separately.

**11.** *A reservoir manager asks for the longest run of days on which the average inflow was at least 4 units.*

Subtract 4 from every day, and ask for the longest run with a total of at least 0. That is a sum with negative numbers, so it belongs to Chapter 4. "Average at least" is the phrase that sounds most like a window and is not one, unless the width is fixed.

**12.** *An exhibition has a row of labels, and some are repeated. Remove one unbroken stretch, as short as possible, so that no label appears twice in what is left.*

A window over what is *removed*. If removing a stretch works, removing a longer one around it works too, so the shortest-window template applies, with counts of the labels outside. Problem 8 looked at the part left over because the part taken was in two pieces; here it is the other way about.

If there is one habit to take from these, it is the order of the questions. Is the thing asked for contiguous? Is its width fixed, limited, or free? If free, what happens to a valid stretch that loses one item at one end? Descriptions 3, 10 and 11 pass the first question and fail the last.

## Explaining it in an interview

Start with the brute force and its cost: "Checking every run is $n^2$ windows." Then name the property that makes a window possible: "Costs are never negative, so a window that is over budget can only get better by losing items on the left, and once a window fits, every window inside it fits too."

Next, say what the window remembers and how it changes: "I keep the total. A day entering adds its cost; a day leaving subtracts it." Then explain why the nested loop is linear: "The left end only moves forwards and never passes the right end, so across the whole run it moves at most $n$ times."

Finally, trace a six-item example aloud, pointing at where the answer is recorded. Interviewers listen closely for that, because it is where longest and shortest differ.

### A rehearsal with a question you have not seen

Here is a statement with several conditions at once. *A sea wall can be repaired from a boat. The forecast gives the wave height for each hour. The crew can work through an unbroken stretch of hours if at most two of them are rough, meaning higher than 3 metres, if no two rough hours are next to each other, and if the heights add up to at most 15. How long a stretch can they work?*

Talk through the checklist. Contiguous: yes, "unbroken stretch". Longest with limits: an elastic window that records after shrinking. Does each rule survive losing an hour at one end? Fewer hours cannot contain more rough ones. Taking an hour off the end cannot bring two rough hours together. And heights are never negative, so the total cannot rise. Three rules that survive, joined by "and", make a rule that survives.

Now the memory. The total and the count of rough hours are familiar. "No two next to each other" is new, because it is about neighbours and not about single hours. Count the *pairs* of neighbouring rough hours inside the window, and require that count to be 0. A pair enters together with its right-hand hour and leaves together with its left-hand one:

```text
when hour `end` enters and end > start:
    if rough[end - 1] and rough[end]: pairs += 1
when hour `start` leaves and start < end:
    if rough[start] and rough[start + 1]: pairs -= 1
```

The two conditions on `start` and `end` are where this goes wrong. A window of one hour has no pairs, so an hour that enters an empty window adds none, and the last hour to leave takes none with it. In an interview, say that sentence before writing the code, and test a stretch of three rough hours in a row, where each of these cases occurs.

For heights 1, 4, 2, 4, 4, 1, 2, 5, 1, 1 the answer is 6, from hour 4 to hour 9, with rough hours at 4 and 7 and a total of 14. Anything that depends on neighbouring items can be remembered in this way: how often a list of moves changes direction, the total distance between consecutive stops, or how many times a tune repeats a note.

### Follow-up questions

**What if some values are negative?** The window's validity is no longer monotone, so the method can drop items that a later refund would have made acceptable. For an exact sum, use running totals with a hash map, as in Chapter 4. For "at most a budget", running totals plus binary search give $O(n \log n)$, and for the shortest run reaching a target, the queue of Problem 18 gives $O(n)$.

**Why is a loop inside a loop linear here?** Count moves of the left end instead of iterations. It starts at 0, only increases, and never exceeds $n$, so the inner loop's bodies add up to at most $n$ across the whole run.

**What if the window is two-dimensional, such as every 3-by-3 block of a grid?** Slide along each row to get row sums of width 3, then slide down each column of those sums. Each step is still constant, so the whole grid is $O(\text{rows} \times \text{columns})$. Two-dimensional running totals, from Chapter 4, also work.

**Can the same code count windows instead of finding the longest?** Yes, if valid runs stay valid when they lose an item at either end. After shrinking, every window ending at `end` and starting from `start` onwards is valid, which is `end - start + 1` of them.

**How much memory does the playlist problem need for a million songs and fifty artists?** Fifty map entries. The memory depends on the number of distinct keys, not the length of the list.

**What if one item in the run may be skipped?** Then the window remembers how many it has skipped, as Problem 4 counts repairs. "Longest run within a budget, leaving out the dearest day" needs the total and the maximum, so the total and a queue of candidates.

**Can the work be shared between machines?** For a fixed window, yes: cut the list into pieces and give each machine the `k - 1` items after its piece, so that no window falls between two of them. An elastic window has no limit on its width, so a piece cannot know how much of its neighbour it needs. If the interviewer presses, agree on a maximum width first.

**How would you hand back the window and not its size?** Record `start` and `end` whenever the best improves. It costs nothing, and it settles which of several equal answers is returned, which is a question worth asking before you start.

## Two mock interviews

Both conversations are invented and shorter than real ones. The remarks in italics are what an interviewer might be thinking.

### The first: a puppet theatre on tour

**Interviewer:** A puppet theatre tours along a coast road. The towns are in a fixed order, and the theatre plays an unbroken run of them. Each town charges a fee for its hall. The theatre also needs one insurance policy for the whole tour, and its price is set by the most demanding town on the route: each town names a premium, and the tour pays the highest. Given a budget, what is the largest number of towns the tour can take in?

**Candidate:** So the cost of a run is the sum of its fees plus the largest premium in it. Are the fees and premiums whole numbers, and never negative?

**Interviewer:** Yes to both.

**Candidate:** And I return the number of towns, 0 if even one town is too dear?

**Interviewer:** Yes.

**Candidate:** Let me make a small example. Fees 3, 2, 4, 1, 2, 5, premiums 1, 6, 2, 3, 1, 4, budget 10. The towns at positions 2 to 4 have fees 4 + 1 + 2 = 7 and a highest premium of 3, so 10 in all. That fits. Four towns have fees of at least 9, and then the premium takes them over. So 3.

*Good questions, and an example that uses both parts of the cost. The remark about four towns shows that the candidate checked that 3 is the best and did not stop at the first run that fits.*

**Candidate:** The slow way is every start and every end, carrying the sum and the maximum along: $n^2$. How long can the list be?

**Interviewer:** Say 200,000.

**Candidate:** Then I need something close to linear. The towns are contiguous and it is "longest within a limit", so I think of a sliding window. The condition for that is that a run that fits still fits when I take a town away. Fees are not negative, so the sum cannot rise. The highest premium cannot rise either. So yes.

**Interviewer:** Suppose the cost were the *average* fee plus the highest premium.

**Candidate:** Then it breaks. Taking away a cheap town raises the average. Fees 1, 5 and premiums 0 with a limit of 3: both towns together cost 3, and the second alone costs 5.

*The follow-up tests whether the property was understood or recited. A two-item counterexample, straight away, settles it.*

**Candidate:** For the window I need the sum, which is easy, and the maximum premium, which is not: when the highest leaves I do not know the next. Three options. Recompute the maximum when that happens, which can be $n^2$ if the premiums fall steadily. A heap with old entries thrown away when they reach the top, $O(n \log n)$. Or a queue of candidates in falling order, which is $O(n)$. When a town comes in, every earlier town with a premium no higher is irrelevant, because the newcomer matches it and stays longer.

**Interviewer:** Take the queue.

### Python
```python
def longest_tour(fees, deposits, budget):
    dearest = deque()
    start = total = best = 0
    for end, fee in enumerate(fees):
        total += fee
        while dearest and deposits[dearest[-1]] <= deposits[end]:
            dearest.pop()
        dearest.append(end)
        while dearest and total + deposits[dearest[0]] > budget:
            total -= fees[start]
            if dearest[0] == start:
                dearest.popleft()
            start += 1
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function longestTour(fees, deposits, budget) {
  const dearest = [];
  let front = 0;
  let start = 0;
  let total = 0;
  let best = 0;
  for (let end = 0; end < fees.length; end++) {
    total += fees[end];
    while (dearest.length > front && deposits[dearest[dearest.length - 1]] <= deposits[end]) dearest.pop();
    dearest.push(end);
    while (dearest.length > front && total + deposits[dearest[front]] > budget) {
      total -= fees[start];
      if (dearest[front] === start) front++;
      start++;
    }
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

**Candidate:** The inner loop runs while the cost is over the budget. I subtract the fee of the leftmost town, and if that town is at the front of the queue I remove it there too. The loop also stops when the queue is empty, which only happens when the window is empty.

Let me trace the example. Town 0: 3 + 1 fits, best 1. Town 1: fees 5, premium 6, 11 is too much; drop town 0, leaving 2 + 6 = 8. Town 2: fees 6, still premium 6, so 12; drop town 1, and it was the front, so the front is now town 2 with 2: 4 + 2 = 6. Town 3: 5 + 3 = 8, best 2. Town 4: 7 + 3 = 10, best 3. Town 5: fees 12, premium 4, 16. Drop town 2: 8 + 4 = 12. Drop town 3, which had already been beaten in the queue: 7 + 4 = 11. Drop town 4: 5 + 4 = 9. Best stays 3.

*The trace includes the interesting case, a town that leaves the window after it has already left the queue. The candidate mentions it, so it was noticed.*

**Interviewer:** How would you test it?

**Candidate:** Against the $n^2$ version on random lists of up to ten towns with small numbers, so that ties are common. Then by hand: an empty list, a budget of 0, a town with a fee of 0 and a premium of 0, all premiums equal, premiums falling steadily, which keeps the queue as long as the window. And with all premiums 0 it should agree with the plain budget problem.

**Interviewer:** Could you do it with binary search?

**Candidate:** On the answer, yes. If a tour of five towns fits, so does one of four. For each length, one pass with a fixed window gives the sum and maximum for every position, so $O(n \log n)$ in all. It is more code to run than this, but both windows are the simple fixed kind.

*A correct second method with its cost, offered calmly when asked. Nothing here needed rescue. A strong yes.*

### The second: fair strips of patchwork

**Interviewer:** A quilter has a long band of patches, each cut from one fabric. She cuts out an unbroken strip and calls it fair if every fabric in the strip appears in it at least `least` times. How long can a fair strip be?

**Candidate:** Longest contiguous stretch with a condition, so a sliding window with a map of counts. While some fabric in the window has fewer than `least`, I move the left end. Then I record the width.

```text
for end, patch in enumerate(patches):
    counts[patch] += 1
    while some fabric in counts has a count below least:
        remove patches[start]; start += 1
    best = max(best, end - start + 1)
```

*Quick, fluent and wrong. The property was not mentioned. A good interviewer will not say so, but will ask for an example.*

**Interviewer:** Run it on two patches, both linen, with `least` equal to 2.

**Candidate:** The first linen comes in. Its count is 1, below 2, so I remove it. The window is empty. The second linen, the same. The answer is 0. And it should be 2. So... the window throws the patch away before its partner arrives.

**Interviewer:** What does that tell you?

**Candidate:** That an invalid window can become valid by growing. I assumed that shrinking was the only cure. I should have checked: linen, linen is fair, and one linen is not, so fair strips do not stay fair when they lose a patch. The template does not apply to this rule.

*The recovery starts here. The candidate names the broken assumption in general terms, using the counterexample, and does not start patching the loop.*

**Candidate:** Let me first put down something that is correct. For each start, extend to the right with a map of counts, and keep the number of fabrics that have reached `least`. The strip is fair when that number equals the number of fabrics in the map. $O(n^2)$, and I can test anything better against it.

**Interviewer:** Fine. Can you do better?

**Candidate:** I want a rule that survives shrinking and helps with this one. What makes a strip unfair is a fabric with too few patches. What brings in new fabrics is growing. If I knew how many fabrics the best strip had, say three, I could look only at windows with *at most* three fabrics. That rule does survive shrinking. It is the "at most k kinds" window.

**Interviewer:** And how does that find a fair strip?

**Candidate:** For each end I have the longest window with at most three fabrics. I check whether it is fair, that is, whether all of its fabrics have at least `least`. If it is, I record it. I need to be sure that I do not miss the best strip that way. Suppose the best fair strip has exactly three fabrics and ends at `e`. My window for `e` begins at the same place or earlier, and still has at most three fabrics. So it has the same three, each with at least as many patches. So it is fair as well, and at least as long. It cannot be longer than the best, so it is the best.

*That is a proof, worked out on the spot. It also explains why "at most" is enough and "exactly" is not needed, which many people get muddled over.*

**Candidate:** I do not know the number of fabrics, so I try each: 1, 2, 3, up to the number of different fabrics in the band.

### Python
```python
def longest_fair_strip(patches, least):
    best = 0
    for allowed in range(1, len(set(patches)) + 1):
        counts = {}
        start = enough = 0
        for end, patch in enumerate(patches):
            counts[patch] = counts.get(patch, 0) + 1
            if counts[patch] == least:
                enough += 1
            while len(counts) > allowed:
                first = patches[start]
                if counts[first] == least:
                    enough -= 1
                counts[first] -= 1
                if counts[first] == 0:
                    del counts[first]
                start += 1
            if enough == len(counts):
                best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function longestFairStrip(patches, least) {
  let best = 0;
  const kinds = new Set(patches).size;
  for (let allowed = 1; allowed <= kinds; allowed++) {
    const counts = new Map();
    let start = 0;
    let enough = 0;
    for (let end = 0; end < patches.length; end++) {
      const count = (counts.get(patches[end]) ?? 0) + 1;
      counts.set(patches[end], count);
      if (count === least) enough++;
      while (counts.size > allowed) {
        const first = patches[start++];
        const before = counts.get(first);
        if (before === least) enough--;
        if (before === 1) counts.delete(first);
        else counts.set(first, before - 1);
      }
      if (enough === counts.size) best = Math.max(best, end - start + 1);
    }
  }
  return best;
}
```

**Interviewer:** What does it cost?

**Candidate:** With $K$ different fabrics, $O(K \cdot n)$. And the best strip cannot have more than $n / least$ fabrics, so I could stop there.

Let me run a small one: a, b, a, c, c, b, b, d, a, a with `least` 2. With at most one fabric, the best is c, c or b, b or a, a: 2. With at most two: a, b, a has a single b; c, c, b, b is fair, 4. With at most three: a, b, a, c, c, b, b is fair with 2, 3 and 2: 7. With all four, the d is alone, so any window with a d in it fails. The answer is 7.

*The trace covers every value of the outer loop and arrives at the right answer. The count for `enough` was handled correctly in both directions, coming in and going out.*

**Interviewer:** Suppose there are thousands of fabrics.

**Candidate:** Then $K \cdot n$ hurts. Another idea: count the whole band first. A fabric with fewer than `least` patches in all, like the d, cannot be in any fair strip. So cut the band at every d and solve each piece separately, counting again, because cutting may leave other fabrics short. If a piece has no short fabric, all of it is fair. That is quick when a few cuts settle it. In the worst case each round removes a single fabric and I am back at $K$ rounds, so the bound is the same but it often does much less.

**Interviewer:** Last question. What would you do differently next time?

**Candidate:** Say the rule out loud before writing a loop: "if a strip is good, is it still good without its first patch?" Two linens would have answered that in ten seconds.

*The opening would have cost a weaker candidate the interview. Here it cost five minutes. The notes might read: "Matched the template too early. Saw the flaw from one example, went back to a correct baseline, then found the extra condition and proved it. Yes."*

## Notes on Python and JavaScript

**Sums of decimals.** Since version 3.12, Python's built-in `sum` corrects for rounding when it adds floats: `sum([0.1] * 10)` gives exactly 1.0, while adding 0.1 ten times in a loop gives 0.9999999999999999. A running total is a loop, so it gets no such help, and may differ in the last digits from a `sum` over the same window. JavaScript has the loop's result either way. Compare decimal totals with a small allowance, or keep whole pence, grams or tenths.

**Queues.** `collections.deque` removes from the front in constant time, and `list.pop(0)` does not: it moves every item that remains. JavaScript's `shift` has the same trouble on long arrays. Emptying an array of 200,000 numbers with `shift` took about 5 seconds under Node 22 on one laptop, and moving an index along it took under 2 milliseconds. That is why the JavaScript listings here keep a `head` or `front` index. The array then holds on to its old entries; if the program runs for days, cut them off from time to time.

**Counting maps.** `collections.Counter` is convenient, but reading a missing key returns 0 without creating it, and a key whose count has fallen to 0 stays in place and is included in `len`. A `defaultdict(int)` creates the key as soon as you read it, so even a harmless-looking test can change the number of kinds. A plain dictionary with an explicit delete leaves no doubt. In JavaScript use a `Map` and `size`. A plain object turns every key into text, so the number 7 and the string "7" become the same kind.

**Remainders of negative numbers.** Stepping backwards on a ring, or subtracting in a fingerprint, can give a negative number before the remainder is taken. In Python `-1 % 6` is 5. In JavaScript it is −1, which is not a position on any ring. Write `(i - 1 + n) % n`.

**Negative positions.** Python's `items[-1]` is the last item, so an off-by-one at the left edge, `items[i - k]` with `i` less than `k`, reads a real value from the wrong end and carries on. JavaScript gives `undefined`, and the total turns into NaN. The guard `if i >= k` belongs in both.

**Slices.** `items[start:end]` leaves out `end`, and this chapter's windows include it. Every conversion between the two needs a `+ 1`. In both languages a slice copies, so a slice inside the loop costs the width of the window.

**Text.** A JavaScript string is a sequence of 16-bit units, and many emoji and some letters take two. A window over such a string can begin in the middle of a character. `Array.from(text)` gives whole code points. Python strings are already sequences of code points. In either language an accented letter may be stored as two of them.

## Try it

Sixteen exercises, roughly in order of difficulty. Exercises 1, 2, 7 and 9 need only the first seven problems.

**1. Weekly average temperature.** Given daily temperatures, return the average of every 7-day window.

*Hint:* a fixed window over a sum; divide when recording.

*Solution:* keep the sum of the last 7 days and append `total / 7` each time the window is full. Keep the sum as whole tenths of a degree if the inputs are, so rounding does not build up over a long series.

**2. Affordable runs.** Count the runs of consecutive days whose total cost is within the budget. Costs are never negative.

*Hint:* Problem 3, but add instead of taking a maximum.

*Solution:* after shrinking, add `end - start + 1` to the count. With costs `[2, 4, 3]` and a budget of 7, the valid runs are `[2]`, `[4]`, `[3]`, `[2, 4]` and `[4, 3]`, so the answer is 5. A day that costs more than the budget empties the window, and the width is then 0, so it adds nothing, as it should.

**3. Which rules survive?** For each rule, say whether the longest-window template works, and whether adding up widths counts the valid runs correctly.
(a) No two neighbouring items are equal. (b) The total is even. (c) The highest value appears only once. (d) The sum of the squares is at most 100, and the values may be negative. (e) No value is more than 1 above the first value of the run.

*Hint:* try to break each with a run of two or three items, once at each end.

*Solution:* (a) Both work: removing an end item creates no new neighbours. (b) Neither: 1, 1 is even and 1 is not. (c) Neither: 1, 1, 2 is valid, and 1, 1 is not. (d) Both. The values may be negative but their squares are not, and it is the squares that are added. (e) Only the longest. Losing the last item can never lift another item above the first, but 2, 1, 3 is valid and, without its first item, 1, 3 is not. `first_rule_break` reports the losses at the front before those at the back, so when it says "left", as it does here, check by hand whether the other end is safe.

**4. Fewest pots to pay a bill.** In the polytunnel of Problem 8, the customer now needs trees worth at least `bill`, and wants to take as few pots as possible, still from the two ends only.

*Hint:* what is true of the pots that stay?

*Solution:* taking pots worth at least `bill` means leaving pots worth at most `sum(prices) - bill`, and taking few means leaving many. So the answer is `len(prices) - longest_within(prices, sum(prices) - bill)`. With prices `[7, 2, 1, 9, 3, 4, 8]`, which total 34, and a bill of 15, the longest run worth at most 19 has five pots, so two are enough: the 7 and the 8 from the two ends. If the bill is larger than the total, there is no answer, and it must be caught first: `longest_within` with a negative budget returns 0, and the formula would claim that taking every pot pays the bill.

**5. Pumpkins of a size.** From a barn full of pumpkins with known weights, choose any `k` so that the heaviest and the lightest differ by as little as possible.

*Hint:* Problem 11 faced the same difficulty.

*Solution:* sort by weight. The best choice is then a block of neighbours: if a chosen set had a gap, replacing its lightest pumpkin by one from the gap would not make the spread larger. So slide a window of `k` along the sorted list and take the smallest `weights[i + k - 1] - weights[i]`. With weights 31, 12, 18, 27, 14, 35, 16 and 29 and four to choose, the sorted list starts 12, 14, 16, 18, a spread of 6. The cost is $O(n \log n)$ for the sort. Whenever only the values matter and not the positions, sorting is allowed, and it often turns "any `k`" into "`k` neighbours".

**6. Gear trains.** Each stage of a gearbox multiplies the speed by a whole number, 1 or more. Count the stretches of consecutive stages whose combined ratio is at most `limit`.

*Hint:* the window remembers a product. What undoes a multiplication?

*Solution:* multiply when a stage enters and divide when one leaves; whole-number division is exact here, because the product contains the stage as a factor. Shrink while the product exceeds `limit` and `start <= end`, and add the width. With stages 2, 5, 1, 3, 2 and a limit of 10 there are 11 such stretches. A limit below 1 allows none, and the guard on `start` handles it. In JavaScript the product must stay below $2^{53}$: it never exceeds `limit` times the largest stage. If a stage could be 0 the division would fail, and so would the rule itself, as the table of broken promises shows: a 0 can rescue a stretch that was over the limit.

**7. A group arriving together.** A group of friends will join a queue in some order. Given the queue as a list of names and the group as a list, find every position where the next `len(group)` people are exactly the group, in any order.

*Hint:* a fixed window with counts, as in Problem 2.

*Solution:* keep, for each name, the count needed less the count in the window, plus a single number of *mismatches*: the names for which that difference is not 0. When someone enters, their difference goes down by one. If it becomes 0, one mismatch is gone; if it was 0 before, there is a new one. Leaving is the mirror image. Record the start whenever the mismatches reach 0. This is $O(n)$, against $O(n \cdot g \log g)$ for sorting each window. With the queue Mo, Al, Bea, Cy, Al, Bea, Dan, Cy and the group Al, Bea, Cy, the positions are 1, 2 and 3.

**8. Every instrument at least once.** A bandstand programme lists one instrument for each short piece. Count the stretches of consecutive pieces in which each of three given instruments is heard at least once.

*Hint:* for a fixed end, if one start works, which others do?

*Solution:* if a stretch has all three, a longer one that starts earlier has them too. So for each end the good starts are 0 up to some position. Keep a window with a counting map, and shrink while it still has all three. When the loop stops, `start` is the first position that does *not* work, so there are `start` good starts; add that. For the pieces drum, flute, drum, harp, flute, flute, drum, harp the amounts added are 0, 0, 0, 2, 3, 3, 4 and 6, which makes 18. Compare this with exercise 2, where the good starts were at the other end of the window.

**9. A flight of wines.** A tasting menu is a block of exactly `k` consecutive wines from a list, no two from the same grower. Each wine has a score. Find the block with the highest total.

*Hint:* a fixed window can remember two things.

*Solution:* carry the total as in Problem 1 and the count for each grower as in Problem 2. A block qualifies when the map has `k` entries, one per wine. With growers and scores A 7, B 9, A 8, C 4, D 6, B 9, D 5 and `k = 3`, the first block scores 24 but has grower A twice. The best that qualifies is B, A, C with 21. If no block qualifies, return nothing. The map size does the checking in constant time; building a set from each block would cost $k$ each time.

**10. The latest reading counts most.** A water company wants, for every window of `k` hourly readings, a weighted total in which the oldest reading counts once, the next twice, and the newest `k` times.

*Hint:* when the window moves, by how much does each reading's weight change?

*Solution:* every reading that stays loses one from its weight, and the one that leaves goes from weight 1 to nothing. So the weighted total falls by the *plain* total of the old window. Then the newcomer is added `k` times. Keep both totals and update the weighted one first.

### Python
```python
def weighted_windows(readings, k):
    if k <= 0 or k > len(readings):
        return []
    plain = weighted = 0
    result = []
    for i, reading in enumerate(readings):
        if i < k:
            plain += reading
            weighted += (i + 1) * reading
        else:
            weighted += k * reading - plain
            plain += reading - readings[i - k]
        if i >= k - 1:
            result.append(weighted)
    return result
```

### JavaScript
```javascript
function weightedWindows(readings, k) {
  if (k <= 0 || k > readings.length) return [];
  let plain = 0;
  let weighted = 0;
  const result = [];
  readings.forEach((reading, i) => {
    if (i < k) {
      plain += reading;
      weighted += (i + 1) * reading;
    } else {
      weighted += k * reading - plain;
      plain += reading - readings[i - k];
    }
    if (i >= k - 1) result.push(weighted);
  });
  return result;
}
```

With readings 4, 1, 3, 5, 2 and `k = 3` the results are 15, 22 and 19. Dividing by $k(k+1)/2$ gives a weighted average. The lesson is general: when a summary cannot be updated from itself alone, ask whether one more number would make it possible.

**11. One gust should not stop the kites.** A kite festival measures the wind in whole knots every minute and closes when it is too strong. An average over the last few minutes is upset by a single gust. Show the *middle* value of each window of `k` readings instead, for odd `k`. Readings run from 0 to `highest`.

*Hint:* there are only `highest + 1` possible readings.

*Solution:* keep a count for each possible reading, and a pointer to the current middle value together with the number of readings below it. When a reading enters or leaves, adjust the counts and, if needed, the number below. Then walk the pointer up or down until at most half the window is below it and more than half is at or below it.

### Python
```python
def gust_medians(readings, k, highest):
    if k <= 0 or k > len(readings):
        return []
    counts = [0] * (highest + 1)
    median = below = 0
    half = k // 2
    result = []
    for i, knots in enumerate(readings):
        counts[knots] += 1
        below += knots < median
        if i >= k:
            old = readings[i - k]
            counts[old] -= 1
            below -= old < median
        if i >= k - 1:
            while below > half:
                median -= 1
                below -= counts[median]
            while below + counts[median] <= half:
                below += counts[median]
                median += 1
            result.append(median)
    return result
```

### JavaScript
```javascript
function gustMedians(readings, k, highest) {
  if (k <= 0 || k > readings.length) return [];
  const counts = new Array(highest + 1).fill(0);
  let median = 0;
  let below = 0;
  const half = Math.floor(k / 2);
  const result = [];
  readings.forEach((knots, i) => {
    counts[knots]++;
    if (knots < median) below++;
    if (i >= k) {
      const old = readings[i - k];
      counts[old]--;
      if (old < median) below--;
    }
    if (i < k - 1) return;
    while (below > half) below -= counts[--median];
    while (below + counts[median] <= half) below += counts[median++];
    result.push(median);
  });
  return result;
}
```

With readings 12, 14, 13, 38, 12, 15, 14, 13 and `k = 3`, the middles are 13, 14, 13, 15, 14, 14. The averages would be 13.0, 21.7, 21.0, 21.7, 13.7 and 14.0, so the single gust of 38 spoils three of them. This is the one listing in the chapter whose inner loop is not covered by the counting argument: the pointer can move back and forth. Each step costs at most `highest` moves, so the bound is $O(n \cdot highest)$, but the wind rarely jumps and the pointer rarely moves far. For readings without a small range, use two heaps as in Chapter 8, and throw away readings that have left the window when they come to the top.

**12. The highest point in every patch.** A moor is mapped as a grid of heights. For every rectangle of `rows` by `cols` squares, find the highest point.

*Hint:* you already have the answer for a row.

*Solution:* run `highest_levels` along each row with a width of `cols`. Each result is the highest of a strip one row tall. Then run it down each column of the results with a width of `rows`. The highest of a patch is the highest of its strips.

### Python
```python
def highest_patches(grid, rows, cols):
    across = [highest_levels(row, cols) for row in grid]
    down = [highest_levels(list(column), rows) for column in zip(*across)]
    return [list(row) for row in zip(*down)]
```

### JavaScript
```javascript
function highestPatches(grid, rows, cols) {
  const turn = (table) => (table[0] ?? []).map((_, c) => table.map((row) => row[c]));
  const across = grid.map((row) => highestLevels(row, cols));
  const down = turn(across).map((column) => highestLevels(column, rows));
  return turn(down);
}
```

For the grid with rows 3, 1, 2, 0 and 4, 9, 1, 5 and 0, 2, 8, 6, and patches of 2 by 2, the result is 9, 9, 5 and 9, 9, 8. Each square is handled a constant number of times in each direction, whatever the size of the patch. Checking each patch directly costs `rows * cols` as much. The same two passes work for sums, for the lowest point and for the common factor of `window_folds`.

**13. The longest phrase that comes back.** For the tunes of Problem 16, find the length of the longest phrase that occurs at least twice, overlaps allowed.

*Hint:* if a phrase of `k` notes comes back, what about one of `k - 1`?

*Solution:* it comes back too, since it is part of the longer one. So lengths split into those that work, up to some point, and those that do not, and binary search finds the last that works.

### Python
```python
def longest_repeated_phrase(notes):
    low, high = 0, max(0, len(notes) - 1)
    while low < high:
        middle = (low + high + 1) // 2
        if repeated_phrase(notes, middle):
            low = middle
        else:
            high = middle - 1
    return low
```

### JavaScript
```javascript
function longestRepeatedPhrase(notes) {
  let low = 0;
  let high = Math.max(0, notes.length - 1);
  while (low < high) {
    const middle = Math.floor((low + high + 1) / 2);
    if (repeatedPhrase(notes, middle)) low = middle;
    else high = middle - 1;
  }
  return low;
}
```

For the twelve-note tune it returns 4. The cost is about $\log_2 n$ passes, so $O(n \log n)$ on average. The search starts from 0, "no phrase at all", which is always true, and rounds the middle *up*, so that the range shrinks even when only two lengths are left.

**14. Two officers at the gate.** The fire officer of Problem 10 has a colleague. Each can watch the gate for one unbroken span of `span` seconds, and their spans must not overlap. What is the most entries they can see between them?

*Hint:* Problems 10 and 12.

*Solution:* slide the later officer's span later until it *begins* at an entry, and the earlier officer's span earlier until its last second *is* an entry. Neither move loses anybody, and neither makes the spans overlap. So for each entry count two things with windows: how many fall in the span that begins there, and how many in the span that ends there. Then go through the entries in order. For each time, add the count of the span beginning there to the best count among spans that ended at a strictly earlier entry. It is linear once the times are sorted. Letting the earlier span also begin at an entry looks natural and is wrong: with entries at 5, 6 and 12, the span from 5 is not over at 12, but the one from 2 is, and it sees both. With the ten times of Problem 10 and a span of 10 seconds the answer is 8, watching from 4 and from 14. Choosing the single best span first is not safe. Several spans tie at 4 entries, and one of them, starting at 9, leaves at most 3 for the colleague.

**15. Gears that share a factor.** A row of gears has known numbers of teeth. Find the longest run in which all the tooth counts share a common factor greater than 1.

*Hint:* the rule passes the test, but the factor of a window cannot be updated when a gear leaves. The window is elastic, so blocks of fixed width do not help.

*Solution:* split the window in two. For the older part, keep a stack of factors: the top is the common factor of the whole older part, and popping it gives the factor without the oldest gear. For the newer part a single number is enough. The factor of the window is the common factor of the two. When the older part runs out, turn the newer part into a stack, working from right to left.

### Python
```python
from math import gcd


def longest_shared_factor(teeth):
    older = []
    newer = 0
    start = best = 0
    for end, count in enumerate(teeth):
        newer = gcd(newer, count)
        while start <= end and gcd(older[-1] if older else 0, newer) == 1:
            if not older:
                fold = 0
                for i in range(end, start - 1, -1):
                    fold = gcd(fold, teeth[i])
                    older.append(fold)
                newer = 0
            older.pop()
            start += 1
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function commonFactor(a, b) {
  while (b !== 0) [a, b] = [b, a % b];
  return a;
}

function longestSharedFactor(teeth) {
  const older = [];
  let newer = 0;
  let start = 0;
  let best = 0;
  for (let end = 0; end < teeth.length; end++) {
    newer = commonFactor(newer, teeth[end]);
    while (start <= end && commonFactor(older.at(-1) ?? 0, newer) === 1) {
      if (older.length === 0) {
        let fold = 0;
        for (let i = end; i >= start; i--) {
          fold = commonFactor(fold, teeth[i]);
          older.push(fold);
        }
        newer = 0;
      }
      older.pop();
      start++;
    }
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

With tooth counts 14, 12, 18, 30, 25, 35, 10, 9 the answer is 4: the first four are all even. The last four before the 9, from 30 to 10, share a 5, which is another run of four. Each gear is pushed onto the stack once and popped once, so the number of factor calculations is linear. A factor of 0 stands for "no gears yet", because the common factor of 0 and any number is that number. The same two-part window works for any operation that can be grouped freely, such as the highest value, where it is an alternative to the queue.

**16. Replanting a hedge.** A hedge has plants of several kinds in a row. The gardener wants equally many of each kind, and will dig up one unbroken stretch and replant it with whatever is needed. How short can the stretch be?

*Hint:* which plants does the condition talk about, those in the stretch or those outside it?

*Solution:* the stretch can be replanted freely, so it can fix a shortage but not a surplus among the plants that stay. The stretch works exactly when, *outside* it, no kind has more than its share. A longer stretch leaves fewer plants outside, so the rule survives growth, and the shortest-window template applies with counts of what is outside: a plant entering the window lowers its count, a plant leaving raises it.

### Python
```python
def shortest_replant(hedge, kinds):
    if len(hedge) % len(kinds) != 0:
        return None
    quota = len(hedge) // len(kinds)
    outside = {kind: hedge.count(kind) for kind in kinds}
    over = sum(count > quota for count in outside.values())
    if over == 0:
        return 0
    start = 0
    best = len(hedge)
    for end, kind in enumerate(hedge):
        outside[kind] -= 1
        if outside[kind] == quota:
            over -= 1
        while over == 0:
            best = min(best, end - start + 1)
            outside[hedge[start]] += 1
            if outside[hedge[start]] == quota + 1:
                over += 1
            start += 1
    return best
```

### JavaScript
```javascript
function shortestReplant(hedge, kinds) {
  if (hedge.length % kinds.length !== 0) return null;
  const quota = hedge.length / kinds.length;
  const outside = new Map(kinds.map((kind) => [kind, 0]));
  for (const kind of hedge) outside.set(kind, outside.get(kind) + 1);
  let over = [...outside.values()].filter((count) => count > quota).length;
  if (over === 0) return 0;
  let start = 0;
  let best = hedge.length;
  for (let end = 0; end < hedge.length; end++) {
    outside.set(hedge[end], outside.get(hedge[end]) - 1);
    if (outside.get(hedge[end]) === quota) over--;
    while (over === 0) {
      best = Math.min(best, end - start + 1);
      const first = hedge[start++];
      outside.set(first, outside.get(first) + 1);
      if (outside.get(first) === quota + 1) over++;
    }
  }
  return best;
}
```

Eight plants, beech, holly, beech, yew, beech, laurel, beech, holly, with four kinds, should have two of each. Beech has two too many, and the shortest stretch that holds two of them has 3 plants: the first three, for example, can become holly, yew and laurel. If the hedge is already balanced, the answer is 0, and if its length is not a multiple of the number of kinds, there is no answer. As in Problem 7, one number, here the count of kinds over their share, saves comparing all the counts at each step.

## Summary

A sliding window turns repeated work over overlapping runs into constant work per step. A fixed window adds what enters and removes what leaves. An elastic window grows on the right and shrinks on the left, and its width is usually the answer.

Before coding, decide what the window remembers, check that it can be updated when one item enters or leaves, and check that the rule for a valid window is monotone. That last check is what rules out negative numbers. A longest run needs valid runs to stay valid when they lose their last item; a count needs it at both ends. If you are not sure, let a small program look for a counterexample. For a longest question, record after shrinking; for a shortest one, record while shrinking; for a count, add the number of good starts.

When something leaves and cannot be subtracted, keep more: counts with keys deleted at zero, a queue of candidates for the highest or lowest, folds over blocks, or a fingerprint that is a number. When the rule is not monotone, look for one nearby that is. "Exactly" is the difference of two "at most"s, "at least of each" becomes monotone once the number of kinds is fixed, and a list with rises and falls keeps a queue of the starts that can still win.

Many windows are in disguise. What is left behind may be the run, the row may be a ring, the width may be in seconds, and one list may hold several interleaved ones. The question to ask is always the same: when the window moves by one step, what stays?

Every elastic window here is linear for the same reason: the left end only moves forwards.
