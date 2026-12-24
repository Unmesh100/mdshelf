# 01. Two Indices

Many list problems look as if every item has to be compared with every other item. If the list has some order to it, two positions moving through it can often do the same job in one pass.

An index is just a position in a list: `0` for the first item, `1` for the second, and so on. The idea of this chapter is to keep two of them at once and move them according to a rule. The rule is where all the thinking goes. A good rule lets one comparison settle many candidate answers at a time, so a problem that seems to need $n^2$ comparisons needs only about $n$.

This chapter works through seven problems of rising difficulty, then variations, common slips, and how to explain the method in an interview.

## When it fits

- The list is sorted, or sorting it does not lose anything you need.
- You are looking for a pair, or you are rewriting a list in place.
- Moving one position rules out a whole group of answers, not just one.

The last point is the one that matters. Without it, two indices are only a nested loop in disguise.

Problem statements tend to give the pattern away with a few recurring phrases. None of them is proof, but each is worth a second look.

| What the statement says | What it suggests |
| --- | --- |
| "sorted", "in ascending order", "non-decreasing" | Closing in from both ends, or one index per list |
| "a pair", "two items whose total…", "closest to" | Closing in from both ends |
| "in place", "without extra memory", "return the new length" | One index reads, one writes |
| "two sorted lists", "merge", "in both lists" | One index per list, each only moving forward |
| "reads the same backwards", "mirror", "symmetric" | Closing in, comparing as you go |
| "three items", "triple" | Fix one item, then use two indices on the rest |

Two signals point the other way. If the order of the original list matters and sorting would destroy it, a hash map from Chapter 3, Hash Lookups, is usually the better tool. And if the problem asks about a run of neighbouring items rather than a pair, think of Chapter 2, Sliding Windows, which is a close cousin of this pattern.

## Why it works: each step rules out a group

Picture every possible pair as a cell in a grid, with the items down the side and again across the top. A pair of two different items is a cell above the diagonal, so $n$ items have $n(n-1)/2$ cells. A nested loop visits all of them: 499,500 for 1,000 parcels, almost five billion for 100,000.

Two indices never visit most of the cells. Each comparison looks at one cell, and the rule then crosses out an entire row or column. What remains is a smaller grid of the same shape, so after at most $n - 1$ steps nothing is left.

![A grid of every parcel pair, with the cells each step examines outlined](01-pair-grid.svg)
<p align="center">Figure 1: Every pair of six parcels as a cell. Five comparisons cover all fifteen cells</p>

The figure uses the van-loading example from Problem 1 below: six parcels and a limit of 20. The cell for `3 + 21` is too heavy, and since 3 is the lightest parcel left, every other cell in the `21` column is too heavy as well. One comparison removes five cells. The cell for `3 + 14` fits, and since 14 is the heaviest partner still possible for 3, no other cell in the `3` row can beat it. One comparison settles that whole row.

That is the whole argument for correctness, and you should be able to make it for any two-index solution you write: say which row or column each move rules out, and why nothing in it could have been the answer.

## Three shapes

The pattern comes in three shapes. They share the idea of ruling out groups, but the indices move differently.

| Shape | Where the indices start | How they move | Typical jobs |
| --- | --- | --- | --- |
| Closing in | One at each end | Towards each other; stop when they meet | Best pair, count of pairs, mirror checks |
| Reader and writer | Both at the start | Both forwards; the writer never passes the reader | Remove items in place, compact, partition |
| One per list | At the start of each list | Each forwards, one at a time | Merge, intersect, closest pair across lists |

Closing in needs a sorted list, because its rule relies on the left item being the smallest still in play and the right item the largest. Reader and writer needs only a rule for which items to keep. One index per list needs each list sorted on its own.

## A template and its invariant

An invariant is a statement that is true before the loop starts and stays true after every step. It is the most useful thing you can write down before coding, because it tells you what each move is allowed to do.

For closing in, the invariant is: *any pair better than the best recorded so far has both items between `left` and `right`*. At the start that is trivially true. Each move keeps it true by throwing out only an item that cannot be part of a better answer.

```text
left = 0, right = n - 1
while left < right:
    look at items[left] and items[right]
    if items[right] cannot pair with anything left:  right -= 1
    else if items[left] has met its best partner:    record it, left += 1
return what you recorded
```

For reader and writer, the invariant is: *the items before `write` are exactly the answer for the items read so far*. The writer never overtakes the reader, so it never overwrites something that has not been read yet.

```text
write = 0
for each item, in order:
    if the item should be kept:
        items[write] = item
        write += 1
cut the list down to its first `write` items
```

Both loops do a constant amount of work per step, and every step moves at least one index closer to its end. That gives $O(n)$ time without any further argument.

## Problem 1: The heaviest pair for the van

A van can take two parcels up to a weight limit. Given the parcel weights in ascending order, find the heaviest pair that fits. Return the total weight, or nothing if no pair fits.

With weights `[3, 6, 8, 11, 14, 21]` and a limit of 20, the answer is 20, from `6 + 14`. With weights `[12, 15]` and a limit of 20, no pair fits.

**The slow way.** Try every pair and keep the best total that fits. That is correct, and for a handful of parcels it is fine. It costs $n(n-1)/2$ additions, so a depot with 50,000 parcels would make about 1.25 billion of them.

**The insight.** Add the lightest and heaviest parcels. If the pair is too heavy, the heaviest parcel cannot go with anything, because it was already paired with the lightest one left. Drop it. If the pair fits, the lightest parcel has met its best partner, so record the total and move on from it.

![Six sorted weights with one index at each end](two-indices.svg)
<p align="center">Figure 2: 3 + 21 is over a limit of 20, so 21 can be dropped for good</p>

**Trace.** Each row is one step. The limit is 20.

| Step | `left` | `right` | Pair | Total | Decision | Best so far |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0 | 5 | 3 + 21 | 24 | Too heavy: 21 is out | none |
| 2 | 0 | 4 | 3 + 14 | 17 | Fits: 3 is done | 17 |
| 3 | 1 | 4 | 6 + 14 | 20 | Fits: 6 is done | 20 |
| 4 | 2 | 4 | 8 + 14 | 22 | Too heavy: 14 is out | 20 |
| 5 | 2 | 3 | 8 + 11 | 19 | Fits: 8 is done | 20 |

After step 5, `left` and `right` both point at 11, and a parcel cannot pair with itself, so the loop stops. Compare these five rows with the five outlined cells in Figure 1: they are the same steps.

### Python
```python
def heaviest_pair(weights, limit):
    left, right = 0, len(weights) - 1
    best = None
    while left < right:
        total = weights[left] + weights[right]
        if total > limit:
            right -= 1
        else:
            if best is None or total > best:
                best = total
            left += 1
    return best
```

### JavaScript
```javascript
function heaviestPair(weights, limit) {
  let left = 0;
  let right = weights.length - 1;
  let best = null;
  while (left < right) {
    const total = weights[left] + weights[right];
    if (total > limit) {
      right--;
    } else {
      if (best === null || total > best) best = total;
      left++;
    }
  }
  return best;
}
```

**Complexity.** Every step removes one parcel, so the loop takes $O(n)$ time and $O(1)$ extra space. If the weights arrive unsorted, sorting them first costs $O(n \log n)$, which then dominates.

**Edge cases.** With fewer than two parcels the loop never runs and the function returns `None` (or `null`). If no pair fits, every step drops the heaviest parcel and nothing is recorded. Equal weights cause no trouble. A total exactly equal to the limit fits, which is why the test is `total > limit` and not `>=`. You could stop as soon as a total equals the limit, since nothing can beat it, but that does not change the worst case.

## Problem 2: How many pairs fit

The depot manager now wants to know how many different pairs of parcels the van could take, not just the heaviest. Two pairs are different if they use different parcels, even when their weights match.

With `[3, 6, 8, 11, 14, 21]` and a limit of 20 the answer is 8: the parcel weighing 3 pairs with 6, 8, 11 and 14; the one weighing 6 pairs with 8, 11 and 14; and 8 pairs with 11.

**The slow way.** The nested loop again, counting instead of keeping a maximum. It is $O(n^2)$, and counting seems to require looking at every pair you count.

**The insight.** It does not. When `weights[left] + weights[right]` fits, every parcel between them is no heavier than `weights[right]`, so each of them also fits with `weights[left]`. That is `right - left` pairs, counted in one step without looking at them. Then the lightest parcel is finished, and `left` moves on. This is the "settle a whole row" move from Figure 1, made literal: the step adds the size of the row.

| Step | `left`, `right` | Total | Decision | Count |
| --- | --- | --- | --- | --- |
| 1 | 0, 5 | 3 + 21 = 24 | Too heavy: 21 is out | 0 |
| 2 | 0, 4 | 3 + 14 = 17 | Fits: 3 pairs with 4 parcels | 4 |
| 3 | 1, 4 | 6 + 14 = 20 | Fits: 6 pairs with 3 parcels | 7 |
| 4 | 2, 4 | 8 + 14 = 22 | Too heavy: 14 is out | 7 |
| 5 | 2, 3 | 8 + 11 = 19 | Fits: 8 pairs with 1 parcel | 8 |

### Python
```python
def pairs_that_fit(weights, limit):
    left, right = 0, len(weights) - 1
    count = 0
    while left < right:
        if weights[left] + weights[right] > limit:
            right -= 1
        else:
            count += right - left
            left += 1
    return count
```

### JavaScript
```javascript
function pairsThatFit(weights, limit) {
  let left = 0;
  let right = weights.length - 1;
  let count = 0;
  while (left < right) {
    if (weights[left] + weights[right] > limit) {
      right--;
    } else {
      count += right - left;
      left++;
    }
  }
  return count;
}
```

**Complexity.** $O(n)$ time and $O(1)$ space after sorting, even though the count itself can reach $n(n-1)/2$.

**Edge cases.** An empty list or a single parcel gives 0. Duplicate weights are counted as separate parcels, which is what the question asks. If the question were instead "how many different pairs of *weights*", you would need to skip repeats, as Problem 7 does.

## Problem 3: Dropping repeats from a sorted log

The second shape moves both indices in the same direction. One reads every item, and the other marks where the next item worth keeping should go. Here it removes repeats from a sorted log without a second list.

A sensor writes readings to a log, sorted, and often writes the same reading several times. Rewrite the log so each reading appears once, in order, using no second list. The log `[4, 4, 7, 9, 9, 9, 12]` becomes `[4, 7, 9, 12]`.

**The slow way.** Building a new list is $O(n)$ time but $O(n)$ extra memory. Deleting repeats one at a time from the original list is worse: each deletion shifts everything after it, so a log with many repeats costs $O(n^2)$.

**The insight.** Keep the answer at the front of the log itself. `write` marks the end of the answer so far. Because the log is sorted, a reading is new exactly when it differs from the last reading kept, `log[write - 1]`. Each kept reading is copied to `log[write]`, which is never ahead of the reading being read.

| Reading read | `write` before | Last kept | Kept? | Front of the log afterwards |
| --- | --- | --- | --- | --- |
| 4 | 0 | none | yes | `[4]` |
| 4 | 1 | 4 | no | `[4]` |
| 7 | 1 | 4 | yes | `[4, 7]` |
| 9 | 2 | 7 | yes | `[4, 7, 9]` |
| 9 | 3 | 9 | no | `[4, 7, 9]` |
| 9 | 3 | 9 | no | `[4, 7, 9]` |
| 12 | 3 | 9 | yes | `[4, 7, 9, 12]` |

At the end, `write` is 4, and everything from position 4 onwards is cut off.

### Python
```python
def drop_repeats(log):
    write = 0
    for entry in log:
        if write == 0 or entry != log[write - 1]:
            log[write] = entry
            write += 1
    del log[write:]
    return log
```

### JavaScript
```javascript
function dropRepeats(log) {
  let write = 0;
  for (const entry of log) {
    if (write === 0 || entry !== log[write - 1]) log[write++] = entry;
  }
  log.length = write;
  return log;
}
```

The writer never overtakes the reader, so nothing is overwritten before it has been read. While the loop runs, the reading index is always at least `write`, and only position `write` is ever changed.

**Complexity.** One pass, so $O(n)$ time, and $O(1)$ extra space. Cutting the tail with `del log[write:]` or `log.length = write` is also $O(n)$ at worst.

**Edge cases.** An empty log stays empty; the `write == 0` test also stops the code from reading `log[-1]` on the first item, which in Python would silently read the *last* item instead of failing. A log with one repeated value shrinks to one entry. The comparison is with the last kept reading, not with the previous reading in the original log. For this problem both happen to work, but only the first generalises, as the variations section shows.

## Problem 4: Bunting that reads the same both ways

A village fête hangs a string of bunting across the green. Each flag has a colour code, written as a letter, and a hyphen marks a gap where a flag is missing. The organisers want the colours to read the same from either end, ignoring the gaps.

`"RG-Y-BYG--R"` passes: without the gaps it is `RGYBYGR`, which is the same backwards. `"RG-BR"` fails: without the gap it is `RGBR`, and the second flag is green while the second from the end is blue.

**The slow way.** Copy the flags without gaps, reverse the copy, and compare. That is $O(n)$ time but $O(n)$ extra space, and it does not extend to the second part of the problem.

**The insight.** Put one index at each end and compare inwards. If either index sits on a gap, step past it without comparing. The invariant is that everything outside the two indices has already been matched.

| `left`, `right` | Flags seen | Action |
| --- | --- | --- |
| 0, 10 | R and R | Match, move both |
| 1, 9 | G and gap | Skip the gap on the right |
| 1, 8 | G and gap | Skip the gap on the right |
| 1, 7 | G and G | Match, move both |
| 2, 6 | gap and Y | Skip the gap on the left |
| 3, 6 | Y and Y | Match, move both |
| 4, 5 | gap and B | Skip the gap on the left |
| 5, 5 | | Indices meet: the bunting passes |

### Python
```python
def bunting_reads_same(flags):
    left, right = 0, len(flags) - 1
    while left < right:
        if flags[left] == "-":
            left += 1
        elif flags[right] == "-":
            right -= 1
        elif flags[left] != flags[right]:
            return False
        else:
            left += 1
            right -= 1
    return True
```

### JavaScript
```javascript
function buntingReadsSame(flags) {
  let left = 0;
  let right = flags.length - 1;
  while (left < right) {
    if (flags[left] === "-") left++;
    else if (flags[right] === "-") right--;
    else if (flags[left] !== flags[right]) return false;
    else {
      left++;
      right--;
    }
  }
  return true;
}
```

**A harder version.** The next year there are no gaps, but a flag may have been hung in the wrong place. The question becomes: can the bunting read the same both ways after taking down at most one flag?

Trying each flag in turn and checking the rest costs $n$ checks of $O(n)$ each, so $O(n^2)$. The better route walks inwards as before. Matching pairs on the outside never need touching. At the first mismatch, one of those two flags must come down, because they cannot both stay. So check whether the flags strictly between them, plus either the left one or the right one, read the same. That is two straight checks, each $O(n)$.

With `"GYRBRYBG"`, the ends match (G and G), then Y at position 1 meets B at position 6. Taking down the left one leaves `RBRYB` in the middle, which fails. Taking down the right one leaves `YRBRY`, which passes, so the answer is yes: removing the B at position 6 gives `GYRBRYG`.

It is tempting to decide which flag to remove by peeking at its neighbour, but that guess can be wrong. In `"RRGGRGR"` the first mismatch is R at position 1 against G at position 5. The flag after the R is a G, matching the right end, and the flag before the G is an R, matching the left end, so both peeks look promising. Only removing the right flag works: `RGGR` reads the same, while `GGRG` does not. You have to check both ranges in full.

### Python
```python
def bunting_mirrored(flags, left, right):
    while left < right:
        if flags[left] != flags[right]:
            return False
        left += 1
        right -= 1
    return True


def bunting_one_off(flags):
    left, right = 0, len(flags) - 1
    while left < right:
        if flags[left] != flags[right]:
            return (bunting_mirrored(flags, left + 1, right)
                    or bunting_mirrored(flags, left, right - 1))
        left += 1
        right -= 1
    return True
```

### JavaScript
```javascript
function buntingMirrored(flags, left, right) {
  while (left < right) {
    if (flags[left] !== flags[right]) return false;
    left++;
    right--;
  }
  return true;
}

function buntingOneOff(flags) {
  let left = 0;
  let right = flags.length - 1;
  while (left < right) {
    if (flags[left] !== flags[right]) {
      return buntingMirrored(flags, left + 1, right) || buntingMirrored(flags, left, right - 1);
    }
    left++;
    right--;
  }
  return true;
}
```

**Complexity.** Both functions are $O(n)$ time. The helper takes the two indices rather than a slice; slicing would copy the middle of the string and cost $O(n)$ extra space for no gain.

**Edge cases.** An empty string and a single flag both read the same. A string of only gaps passes in the first version, which may or may not be what the organisers want; that is a question to ask, not to guess. In the second version a string that already reads the same passes without removing anything, because the question says *at most* one.

## Problem 5: The shortest wait for a connection

A rural bus arrives at a railway station at fixed times, and trains leave the same station at fixed times. Both timetables are sorted, and times are minutes after midnight. A passenger needs at least `change` minutes to walk from the bus stop to the platform. Over the whole day, what is the shortest possible wait between a bus arriving and a train the passenger can catch?

Take buses at 06:40, 07:35, 08:50 and 10:10, trains at 07:00, 07:50, 08:00, 10:00 and 10:40, and a five-minute change. The best connection is the 07:35 bus to the 07:50 train, a wait of 15 minutes.

**The slow way.** Check every bus against every train: $O(b \times t)$ for $b$ buses and $t$ trains. Two timetables of 300 entries make 90,000 comparisons, and a journey planner repeats this for every station in a network.

**The insight.** For one bus, the only train worth considering is the first one that leaves at least `change` minutes after it arrives; any later train means a longer wait. And when the next bus arrives later, its first catchable train cannot be earlier than the previous bus's. So the train index only ever moves forwards. Walk through the buses in order and push the train index on until the train is catchable.

![Bus arrivals above a time line and train departures below, with arrows for each connection](01-connections.svg)
<p align="center">Figure 3: Each bus connects to the first train it can catch; the train index never moves back</p>

| Bus | Earliest catchable | Train index moves past | Train taken | Wait | Best |
| --- | --- | --- | --- | --- | --- |
| 06:40 (400) | 405 | nothing | 07:00 (420) | 20 | 20 |
| 07:35 (455) | 460 | 07:00 | 07:50 (470) | 15 | 15 |
| 08:50 (530) | 535 | 07:50, 08:00 | 10:00 (600) | 70 | 15 |
| 10:10 (610) | 615 | 10:00 | 10:40 (640) | 30 | 15 |

### Python
```python
def shortest_connection(buses, trains, change):
    best = None
    t = 0
    for arrive in buses:
        while t < len(trains) and trains[t] < arrive + change:
            t += 1
        if t == len(trains):
            break
        wait = trains[t] - arrive
        if best is None or wait < best:
            best = wait
    return best
```

### JavaScript
```javascript
function shortestConnection(buses, trains, change) {
  let best = null;
  let t = 0;
  for (const arrive of buses) {
    while (t < trains.length && trains[t] < arrive + change) t++;
    if (t === trains.length) break;
    const wait = trains[t] - arrive;
    if (best === null || wait < best) best = wait;
  }
  return best;
}
```

**Complexity.** The bus index moves $b$ times and the train index at most $t$ times, so $O(b + t)$ time and $O(1)$ space. There is a loop inside a loop, but the inner one never restarts; adding up all its steps across the whole run gives at most $t$.

There are three reasonable ways to solve this, and which one wins depends on the sizes of the two lists.

| Approach | Time | Extra space | Notes |
| --- | --- | --- | --- |
| Every bus with every train | $O(b \cdot t)$ | $O(1)$ | Simple; fine for tiny timetables |
| Binary search for each bus | $O(b \log t)$ | $O(1)$ | Good when there are few buses and a huge train list |
| One index per list | $O(b + t)$ | $O(1)$ | Best when both lists are long and sorted |

Binary search, covered in Chapter 6, is not a worse idea: with 3 buses and a million trains, $3 \log_2 10^6 \approx 60$ steps beats a million. Saying that the choice depends on the sizes is a good answer in an interview.

**Edge cases.** No buses or no trains gives no answer. If the last trains leave before the later buses arrive, the loop breaks early, because no later bus can do better. A train leaving exactly `arrive + change` is catchable, which is why the inner test is `<` and not `<=`. With `change` set to 0 a bus and train at the same minute give a wait of 0.

## Problem 6: Three bins in one pass

A parcel depot's conveyor holds parcels marked 0 (express), 1 (standard) or 2 (economy). Each parcel is a pair: its mark and its tracking code. Rearrange the conveyor in place so that every express parcel comes first, then standard, then economy, in a single pass and with no second conveyor.

`[(2, "a"), (0, "b"), (1, "c"), (2, "d"), (1, "e"), (0, "f")]` becomes `[(0, "f"), (0, "b"), (1, "c"), (1, "e"), (2, "d"), (2, "a")]`.

**The slow way.** Sorting by mark works in $O(n \log n)$. Counting the marks and writing out that many 0s, 1s and 2s is $O(n)$, but only if a parcel is nothing more than its mark. Real parcels carry tracking codes, so the parcels themselves must move.

**The insight.** Use three indices that split the conveyor into four regions, as Figure 4 shows. Everything before `low` is express. Everything from `low` up to `mid` is standard. Everything after `high` is economy. The parcels from `mid` to `high` have not been looked at yet. Each step looks at the parcel at `mid` and shrinks the unknown region by one:

- an express parcel swaps with the first standard one at `low`, and both `low` and `mid` move on;
- a standard parcel is already in the right region, so only `mid` moves;
- an economy parcel swaps with the parcel at `high`, and `high` moves back. `mid` stays put, because the parcel that just arrived from `high` has not been looked at.

![A conveyor split into express, standard, unknown and economy regions by three indices](01-three-bins.svg)
<p align="center">Figure 4: The regions before low, between low and mid, and after high are finished; mid to high is still unknown</p>

| Parcel at `mid` | Action | `low`, `mid`, `high` after | Conveyor after |
| --- | --- | --- | --- |
| (start) | | 0, 0, 5 | 2a 0b 1c 2d 1e 0f |
| 2a | Swap with `high` | 0, 0, 4 | 0f 0b 1c 2d 1e 2a |
| 0f | Swap with `low` | 1, 1, 4 | 0f 0b 1c 2d 1e 2a |
| 0b | Swap with `low` | 2, 2, 4 | 0f 0b 1c 2d 1e 2a |
| 1c | Leave it | 2, 3, 4 | 0f 0b 1c 2d 1e 2a |
| 2d | Swap with `high` | 2, 3, 3 | 0f 0b 1c 1e 2d 2a |
| 1e | Leave it | 2, 4, 3 | 0f 0b 1c 1e 2d 2a |

When `mid` passes `high`, the unknown region is empty and the conveyor is sorted.

### Python
```python
def three_bins(parcels):
    low, mid, high = 0, 0, len(parcels) - 1
    while mid <= high:
        mark = parcels[mid][0]
        if mark == 0:
            parcels[low], parcels[mid] = parcels[mid], parcels[low]
            low += 1
            mid += 1
        elif mark == 1:
            mid += 1
        else:
            parcels[mid], parcels[high] = parcels[high], parcels[mid]
            high -= 1
    return parcels
```

### JavaScript
```javascript
function threeBins(parcels) {
  let low = 0;
  let mid = 0;
  let high = parcels.length - 1;
  while (mid <= high) {
    const mark = parcels[mid][0];
    if (mark === 0) {
      [parcels[low], parcels[mid]] = [parcels[mid], parcels[low]];
      low++;
      mid++;
    } else if (mark === 1) {
      mid++;
    } else {
      [parcels[mid], parcels[high]] = [parcels[high], parcels[mid]];
      high--;
    }
  }
  return parcels;
}
```

**Complexity.** Each step either moves `mid` forwards or `high` backwards, so the unknown region shrinks by one every time: $O(n)$ time and $O(1)$ space.

Why can the express branch move `mid` on without looking at the parcel that arrives from `low`? Because everything between `low` and `mid` has already been looked at and is standard. The parcel that comes back is a standard one, or, when `low` equals `mid`, the very parcel just checked.

**Edge cases.** An empty conveyor never enters the loop, since `high` starts at −1. Look at the trace again: `b` came before `f` at the start, and `f` comes first at the end; `a` and `d` have swapped too. This method is not *stable*, meaning that items with equal marks do not keep their original order. If the depot needs first come, first served within each bin, use three separate lists joined at the end, at a cost of $O(n)$ extra space.

## Problem 7: Gift boxes of three cakes

A bakery sells a gift box of three different cakes for a fixed price. Given the price of each cake on the counter in pence, list every distinct set of three prices that adds up exactly to the box price. Two cakes may share a price, and each cake can be used only once in a box. List each set of prices once, smallest price first.

With prices `[4, 2, 7, 4, 5, 3, 6, 2]` and a box price of 13, the answer is `(2, 4, 7)`, `(2, 5, 6)`, `(3, 4, 6)` and `(4, 4, 5)`. The set `(4, 4, 5)` is allowed because there are two cakes priced 4. There is no `(3, 5, 5)`, because there is only one cake priced 5.

**The slow way.** Three nested loops try every triple: $O(n^3)$. The same set of prices also turns up many times and has to be filtered out afterwards.

**The insight.** Sort the prices. Fix the cheapest cake of the box, `prices[i]`, and what is left is Problem 1 with an exact target: find pairs after position `i` that add to `box_price - prices[i]`. Closing in does that in $O(n)$, so the whole job is $O(n^2)$.

Duplicates are skipped rather than filtered. If `prices[i]` equals the price before it, every box it could start has already been found. After a match, `left` moves past every cake with the same price, so the same pair is not found twice. Both indices may move after a match: keeping `left` and moving only `right` would make the total too small, unless the new right price is the same as before, and that pair has just been recorded.

Sorted, the prices are `[2, 2, 3, 4, 4, 5, 6, 7]`.

| Fixed price | Need | Pairs examined, in order | Boxes found |
| --- | --- | --- | --- |
| 2 (position 0) | 11 | 2+7 low, 3+7 low, 4+7 match, skip the second 4, 5+6 match | (2, 4, 7), (2, 5, 6) |
| 2 (position 1) | | Same price as before: skipped | |
| 3 | 10 | 4+7 high, 4+6 match, skip the second 4 | (3, 4, 6) |
| 4 (position 3) | 9 | 4+7 high, 4+6 high, 4+5 match | (4, 4, 5) |
| 4 (position 4) | | Same price as before: skipped | |
| 5 | 8 | 6+7 high | |

### Python
```python
def cake_triples(prices, box_price):
    prices = sorted(prices)
    found = []
    n = len(prices)
    for i in range(n - 2):
        if i > 0 and prices[i] == prices[i - 1]:
            continue
        left, right = i + 1, n - 1
        need = box_price - prices[i]
        while left < right:
            pair = prices[left] + prices[right]
            if pair < need:
                left += 1
            elif pair > need:
                right -= 1
            else:
                found.append((prices[i], prices[left], prices[right]))
                left += 1
                right -= 1
                while left < right and prices[left] == prices[left - 1]:
                    left += 1
    return found
```

### JavaScript
```javascript
function cakeTriples(prices, boxPrice) {
  const sorted = [...prices].sort((a, b) => a - b);
  const found = [];
  const n = sorted.length;
  for (let i = 0; i < n - 2; i++) {
    if (i > 0 && sorted[i] === sorted[i - 1]) continue;
    let left = i + 1;
    let right = n - 1;
    const need = boxPrice - sorted[i];
    while (left < right) {
      const pair = sorted[left] + sorted[right];
      if (pair < need) left++;
      else if (pair > need) right--;
      else {
        found.push([sorted[i], sorted[left], sorted[right]]);
        left++;
        right--;
        while (left < right && sorted[left] === sorted[left - 1]) left++;
      }
    }
  }
  return found;
}
```

**Complexity.** Sorting is $O(n \log n)$, and the outer loop runs $n$ times with an $O(n)$ inner loop, so $O(n^2)$ overall. Space is $O(n)$ for the sorted copy, which leaves the caller's list untouched.

**Edge cases.** Fewer than three cakes gives an empty list. In JavaScript, `sort()` with no comparison function sorts numbers as text, so `[10, 9, 100]` becomes `[10, 100, 9]`; always pass `(a, b) => a - b`. Prices in pence avoid the rounding trouble that floating-point pounds would cause: `0.1 + 0.2` is not exactly `0.3` in either language.

The same method extends to boxes of four cakes, by fixing two prices and closing in on the rest, for $O(n^3)$. In general, $k$ items take $O(n^{k-1})$.

## Variations

**Keeping up to a fixed number of copies.** Suppose the sensor log may keep each reading up to twice. The reader-and-writer loop barely changes: a reading is kept if fewer than `copies` items have been written, or if it differs from the item `copies` places back in the kept part. Because the log is sorted, if that item matches, so does everything after it, which means `copies` of the reading are already kept. This is why Problem 3 compares with the kept part, `log[write - 1]`, and not with the previous item read: only the kept part tells you how many copies you already have.

### Python
```python
def keep_copies(log, copies):
    write = 0
    for entry in log:
        if write < copies or entry != log[write - copies]:
            log[write] = entry
            write += 1
    del log[write:]
    return log
```

### JavaScript
```javascript
function keepCopies(log, copies) {
  let write = 0;
  for (const entry of log) {
    if (write < copies || entry !== log[write - copies]) log[write++] = entry;
  }
  log.length = write;
  return log;
}
```

With `copies` set to 2, `[1, 1, 1, 2, 3, 3, 3, 3]` becomes `[1, 1, 2, 3, 3]`. Setting `copies` to 1 gives exactly `drop_repeats`. The value of `copies` must be at least 1.

**Rules that look at one item.** Reader and writer does not need a sorted list when the rule for keeping an item looks at that item alone, such as "is this slot on the shelf holding a book?". Such a loop is stable: kept items stay in their original order, because the writer only copies forwards. Exercise 3 below is one of these.

**Indices that move at different speeds.** In a linked list you cannot jump to the end, so closing in is impossible. Instead, two references start at the head and one moves two steps for each step of the other. That finds the middle and detects loops; Chapter 9, Linked Lists, covers it.

**Closest rather than exact.** If the van problem asked for the total closest to the limit, over or under, the loop is the same, but each step records the distance from the limit before moving.

## Common slips

- Using `left <= right` when a pair needs two different items. With `<=`, the last step pairs an item with itself.
- Sorting first and then returning positions, which no longer match the original list. If the caller wants positions, sort pairs of `(value, original position)`, or use a hash map instead.
- Moving both indices after a match when only one of them has been ruled out. In Problem 1, a fitting pair finishes the left item but says nothing about the right one, which may still pair with a heavier left item.
- In the three-bins problem, moving `mid` after swapping with `high`. The incoming item has not been looked at yet.
- Comparing with the previous item *read* instead of the last item *kept* in reader-and-writer loops. It works for single copies and fails as soon as the rule depends on what has been kept.
- In JavaScript, sorting numbers without a comparison function.
- Writing the loop so that a branch moves neither index. If some case leaves both indices where they were, the loop never ends. Check that every branch makes progress.

## Explaining it in an interview

A clear explanation has four parts, in this order.

1. The brute force and its cost: "Checking every pair is $n^2$, about five billion pairs for 100,000 parcels." This shows you have a correct baseline.
2. The property you will use: "The list is sorted, so the left item is the lightest still in play and the right one is the heaviest."
3. What each move rules out, and why: "If the lightest plus the heaviest is over the limit, the heaviest cannot go with anything, so I drop it. If it fits, the lightest has met its best partner, so I record the total and drop the lightest." This is the correctness argument, and the part interviewers most want to hear.
4. The cost: "Each step drops one item, so it is linear with constant extra space, plus $n \log n$ if I have to sort first."

Then walk through a small example aloud before writing code, and again on the finished code. A six-item trace takes under a minute and catches most off-by-one slips.

### Follow-up questions

**What if the list is not sorted?** Sort it first, for $O(n \log n)$ overall. If positions in the original list are needed, sort pairs of value and position. If the target is an exact total, a hash map finds a pair in $O(n)$ without sorting, at the cost of $O(n)$ memory.

**Why not use binary search to find each item's best partner?** It works, in $O(n \log n)$. Two indices are $O(n)$ once the list is sorted, because they reuse what the previous step learned, whereas each binary search starts from scratch.

**What if there are a billion parcels in a file on disk?** Reader and writer works on a stream: read one item, write the kept ones, and nothing needs to be in memory at once. Merging two sorted files works the same way. Closing in needs to read from both ends, which a file can do by seeking, but a pure stream cannot.

**Could the van take three parcels?** Fix the lightest parcel of the three and close in on the rest, as in Problem 7. That is $O(n^2)$.

## Try it

Each problem below has a hint, then a short worked solution. Try each one before reading the solution.

1. **Merge two sorted logs.** Two branches of a library each keep a sorted list of returned book numbers. The first list has spare room at its end, exactly as many empty places as the second list is long. Merge the second into the first, in place, so that the first is sorted.

   *Hint:* the empty space is at the end, so fill from the end.

   *Solution:* put one index on the last real item of each list and a writer on the very last slot. Copy the larger of the two items to the writer, and step that list's index and the writer back. When the second list runs out, stop: the rest of the first list is already in place. The writer is always ahead of the first list's index, so it never overwrites an unread item. It takes $O(m + n)$ time and no extra space.

2. **Sorted squares.** A thermostat logs how far each hour was from the target temperature, sorted, for example `[-7, -3, 0, 2, 5]`. Produce the squares of these numbers in sorted order.

   *Hint:* the largest square is at one of the two ends.

   *Solution:* close in from both ends and fill a new list from the back. At each step, compare the squares at `left` and `right`, write the larger at the back, and move that index. `[-7, -3, 0, 2, 5]` gives `[0, 4, 9, 25, 49]` in $O(n)$, instead of $O(n \log n)$ for squaring and sorting.

3. **Close the gaps on a shelf.** A library shelf is a list of slots, each holding a book or empty. Slide the books to the left, keeping their order, with the empty slots at the right.

   *Hint:* the rule for keeping looks at one slot at a time.

   *Solution:* the writer copies each book forwards, then every slot from `write` onwards is set to empty. Order is kept, and the time is $O(n)$.

4. **Boxes under a budget.** Count the triples of cakes whose total is at most the box price.

   *Hint:* combine Problem 2 and Problem 7.

   *Solution:* sort, fix the cheapest cake `i`, and close in on the rest with a budget of `box_price - prices[i]`, adding `right - left` whenever a pair fits. It runs in $O(n^2)$.

5. **Members of both branches.** Two sorted lists hold the card numbers of members at two library branches. List the numbers that appear in both.

   *Hint:* one index per list; move the one pointing at the smaller number.

   *Solution:* if the two numbers match, record it and move both indices; if not, the smaller number cannot appear in the other list later, because that list only grows from here, so move its index. The time is $O(m + n)$.

## Summary

Two indices replace a nested loop when each comparison can rule out a whole row or column of candidate pairs. That needs order: a sorted list, or a rule for keeping items that looks at one item at a time.

There are three shapes. Closing in from both ends finds best pairs, counts pairs and checks mirrors. A reader and a writer moving forwards together clean, compact and partition lists in place. One index per list merges and matches two sorted lists. Fixing one item and closing in on the rest extends the idea to triples.

For every solution, state the invariant, say what each move rules out, check that every branch makes progress, and trace a small example by hand. The cost is $O(n)$ time and $O(1)$ extra space, plus $O(n \log n)$ if you have to sort first.
