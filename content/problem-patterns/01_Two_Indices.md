# 01. Two Indices

Many list problems look as if every item has to be compared with every other item. If the list has some order to it, two positions moving through it can often do the same job in one pass.

An index is just a position in a list: `0` for the first item, `1` for the second, and so on. The idea of this chapter is to keep two of them at once and move them according to a rule. The rule is where all the thinking goes. A good rule lets one comparison settle many candidate answers at a time, so a problem that seems to need $n^2$ comparisons needs only about $n$.

The code is short, often ten lines, and that makes the pattern look easier than it is. The hard part is to know that a move is safe. Two programs can differ by a single `<`, both pass the examples, and only one be right. So this chapter spends as much effort on why each move is allowed as on the moves themselves, and it includes a small tool that checks a rule for you before you trust it.

## How to read this chapter

There are eighteen problems. The first seven teach the three basic shapes and are enough for most interviews. The next eleven each break one of the habits those seven leave behind: that the list must be sorted, that both indices start at the ends, that a writer starts at the front, that the smallest item is the one to fix.

| When | What to read | Minutes |
| --- | --- | --- |
| First sitting | Everything up to and including Problem 5, then exercises 1, 2, 3 and 5 | 22 |
| Second sitting | Problems 6 and 7, "Is your rule safe?", Problems 8 to 11 | 23 |
| Third sitting | Problems 12 to 18, the measurements, and the exercises from 6 onwards | 42 |
| Before an interview | "Finding the rule", the debugging clinic, the twelve short descriptions, both mock interviews | 25 |

From Problem 8 onwards, stop after the example and decide two things on paper: where the indices start, and what one comparison lets you throw away. If you can answer the second question the code follows in a few minutes. If you cannot, more code will not help, and it is time to read on.

All listings come in Python and JavaScript and give the same results, except where a difference is pointed out.

## When it fits

- The list is sorted, or sorting it does not lose anything you need.
- You are looking for a pair, or you are rewriting a list in place.
- Moving one position rules out a whole group of answers, not just one.

The last point is the one that matters. Without it, two indices are only a nested loop in disguise. With it, you can sometimes do without the first point as well, as Problems 12 to 14 show.

Problem statements tend to give the pattern away with a few recurring phrases. None of them is proof, but each is worth a second look.

| What the statement says | What it suggests |
| --- | --- |
| "sorted", "in ascending order", "non-decreasing" | Closing in from both ends, or one index per list |
| "a pair", "two items whose total…", "closest to" | Closing in from both ends |
| "in place", "without extra memory", "return the new length" | One index reads, one writes |
| "two sorted lists", "merge", "in both lists" | One index per list, each only moving forward |
| "reads the same backwards", "mirror", "symmetric" | Closing in, comparing as you go |
| "three items", "triple" | Fix one item, then use two indices on the rest |
| "differ by exactly", "this far apart" | Two indices moving the same way, one trailing the other |
| "in this order, not necessarily next to each other" | One index per list, taking each match as early as possible |

Two signals point the other way. If the order of the original list matters and sorting would destroy it, a hash map from Chapter 3, Hash Lookups, is usually the better tool. And if the problem asks about a run of neighbouring items rather than a pair, think of Chapter 2, Sliding Windows, which is a close cousin of this pattern.

## Why it works: each step rules out a group

Picture every possible pair as a cell in a grid, with the items down the side and again across the top. A pair of two different items is a cell above the diagonal, so $n$ items have $n(n-1)/2$ cells. A nested loop visits all of them: 499,500 for 1,000 parcels, almost five billion for 100,000.

Two indices never visit most of the cells. Each comparison looks at one cell, and the rule then crosses out an entire row or column. What remains is a smaller grid of the same shape, so after at most $n - 1$ steps nothing is left.

![A grid of every parcel pair, with the cells each step examines outlined](01-pair-grid.svg)
<p align="center">Figure 1: Every pair of six parcels as a cell. Five comparisons cover all fifteen cells</p>

The figure uses the van-loading example from Problem 1 below: six parcels and a limit of 20. The cell for `3 + 21` is too heavy, and since 3 is the lightest parcel left, every other cell in the `21` column is too heavy as well. One comparison removes five cells. The cell for `3 + 14` fits, and since 14 is the heaviest partner still possible for 3, no other cell in the `3` row can beat it. One comparison settles that whole row.

That is the whole argument for correctness, and you should be able to make it for any two-index solution you write: say which row or column each move rules out, and why nothing in it could have been the answer.

The grid also shows a limit. The answer to "list every pair that fits" can have as many entries as the grid has cells, and no walk along its edge can print them all. Two indices are for questions with a short answer: one pair, one number, one rearranged list.

## Three shapes

The pattern comes in three shapes. They share the idea of ruling out groups, but the indices move differently.

| Shape | Where the indices start | How they move | Typical jobs |
| --- | --- | --- | --- |
| Closing in | One at each end | Towards each other; stop when they meet | Best pair, count of pairs, mirror checks |
| Reader and writer | Both at the start | Both forwards; the writer never passes the reader | Remove items in place, compact, partition |
| One per list | At the start of each list | Each forwards, one at a time | Merge, intersect, closest pair across lists |

Closing in needs a sorted list, because its rule relies on the left item being the smallest still in play and the right item the largest. Reader and writer needs only a rule for which items to keep. One index per list needs each list sorted on its own.

![Three small charts of index position against steps taken, one for each shape](01-walks.svg)
<p align="center">Figure 2: Where the two indices stand after every step of Problems 1, 3 and 5. No line ever turns back</p>

Figure 2 plots real runs of three of the problems below. The three pictures look different, and yet they have one thing in common, which is where the speed comes from. Each line only ever goes one way. In the middle picture the reader climbs at every step and the writer climbs or waits, and the gap between them is the number of items dropped so far. In the third the two lines cross and recross: neither timetable gets far ahead, because the index that is behind in time is the one that moves.

If you find yourself wanting to move an index back, stop. Either the rule is wrong, or the problem needs a different pattern, or, as in Problem 17, you owe the reader an argument for why the extra steps do not add up.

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

## Finding the rule

Knowing the templates does not tell you what to put in the `if`. When a problem is new, these four questions usually do.

**What does one candidate answer look like?** Write it as a pair of positions, `(i, j)`, and write the formula that scores it. For the van that is `weights[i] + weights[j]`, allowed only up to the limit. If the answer is not a pair of positions but a rearranged list, the question becomes: what is true of the part I have finished?

**What happens to the formula when one position moves?** Hold `j` still and move `i` to the right. Does the score rise, fall, or do either? Then hold `i` and move `j`. For a sum in a sorted list, moving `i` right raises the total and moving `j` left lowers it. Each index is a dial, and the two dials turn in opposite directions.

**Where can I stand so that the two dials disagree?** This decides where the indices start. You want a place where one move can only raise the score and the other can only lower it, because then "too high" and "too low" each point to a single move. For sums it is the two ends. For differences it is not, and Problem 8 is about what goes wrong if you start there anyway.

**What is the best that the thing I am about to drop could still do?** This is the test of the move. Imagine the item at `left` with every partner it might still have, and find the most favourable. If that is no better than something you have already recorded, drop the item. If you cannot name the most favourable partner, you cannot drop it.

Here are the four questions on a small case. A choir director has the singers' ranges in half-tones, sorted, and wants two singers whose ranges *multiply* to as much as possible without passing 600. The candidate is a pair and the score is a product. Ranges are positive, so moving `i` right raises the product and moving `j` left lowers it: the dials disagree at the two ends. And if the pair at the ends is over 600, the widest range has just met its smallest partner and failed, so it can go. Nothing in the argument used addition. It used only that a larger item gives a larger score, so the loop of Problem 1 works with the plus sign changed to a multiplication sign.

Change one word and it stops working. If the list holds temperature differences instead of ranges, some are negative, and a larger item no longer gives a larger product: −9 beats −2 when the partner is −5. The second question catches this at once, before a line of code is written.

## Problem 1: The heaviest pair for the van

A van can take two parcels up to a weight limit. Given the parcel weights in ascending order, find the heaviest pair that fits. Return the total weight, or nothing if no pair fits.

With weights `[3, 6, 8, 11, 14, 21]` and a limit of 20, the answer is 20, from `6 + 14`. With weights `[12, 15]` and a limit of 20, no pair fits.

**The slow way.** Try every pair and keep the best total that fits. That is correct, and for a handful of parcels it is fine. It costs $n(n-1)/2$ additions, so a depot with 50,000 parcels would make about 1.25 billion of them.

**The insight.** Add the lightest and heaviest parcels. If the pair is too heavy, the heaviest parcel cannot go with anything, because it was already paired with the lightest one left. Drop it. If the pair fits, the lightest parcel has met its best partner, so record the total and move on from it.

![Six sorted weights with one index at each end](two-indices.svg)
<p align="center">Figure 3: 3 + 21 is over a limit of 20, so 21 can be dropped for good</p>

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

**Which two parcels?** The driver needs the parcels, not only their total. Store the pair of positions together with the best total, and overwrite both at once. If several pairs tie for the best, this code keeps the first one it meets, which is the pair with the lightest left parcel. Say so if it matters, because `>=` in place of `>` would keep the last one instead.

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

**If two flags may come down,** the same idea branches twice. At a mismatch, try each side; inside each attempt the next mismatch branches again. With `k` removals allowed there are at most $2^k$ paths, each a single walk inwards, for $O(2^k \cdot n)$. For one or two removals that is excellent. For ten it is a thousand walks, and a table over ranges from Chapter 13, Dynamic Programming, is steadier at $O(n^2)$ whatever `k` is.

## Problem 5: The shortest wait for a connection

A rural bus arrives at a railway station at fixed times, and trains leave the same station at fixed times. Both timetables are sorted, and times are minutes after midnight. A passenger needs at least `change` minutes to walk from the bus stop to the platform. Over the whole day, what is the shortest possible wait between a bus arriving and a train the passenger can catch?

Take buses at 06:40, 07:35, 08:50 and 10:10, trains at 07:00, 07:50, 08:00, 10:00 and 10:40, and a five-minute change. The best connection is the 07:35 bus to the 07:50 train, a wait of 15 minutes.

**The slow way.** Check every bus against every train: $O(b \times t)$ for $b$ buses and $t$ trains. Two timetables of 300 entries make 90,000 comparisons, and a journey planner repeats this for every station in a network.

**The insight.** For one bus, the only train worth considering is the first one that leaves at least `change` minutes after it arrives; any later train means a longer wait. And when the next bus arrives later, its first catchable train cannot be earlier than the previous bus's. So the train index only ever moves forwards. Walk through the buses in order and push the train index on until the train is catchable.

![Bus arrivals above a time line and train departures below, with arrows for each connection](01-connections.svg)
<p align="center">Figure 4: Each bus connects to the first train it can catch; the train index never moves back</p>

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

Binary search, covered in Chapter 6, is not a worse idea: with 3 buses and a million trains, $3 \log_2 10^6 \approx 60$ steps beats a million. Saying that the choice depends on the sizes is a good answer in an interview. The section "Counting the steps" measures all three, and adds a fourth that is close to the best of them at every size.

**Edge cases.** No buses or no trains gives no answer. If the last trains leave before the later buses arrive, the loop breaks early, because no later bus can do better. A train leaving exactly `arrive + change` is catchable, which is why the inner test is `<` and not `<=`. With `change` set to 0 a bus and train at the same minute give a wait of 0.

## Problem 6: Three bins in one pass

A parcel depot's conveyor holds parcels marked 0 (express), 1 (standard) or 2 (economy). Each parcel is a pair: its mark and its tracking code. Rearrange the conveyor in place so that every express parcel comes first, then standard, then economy, in a single pass and with no second conveyor.

`[(2, "a"), (0, "b"), (1, "c"), (2, "d"), (1, "e"), (0, "f")]` becomes `[(0, "f"), (0, "b"), (1, "c"), (1, "e"), (2, "d"), (2, "a")]`.

**The slow way.** Sorting by mark works in $O(n \log n)$. Counting the marks and writing out that many 0s, 1s and 2s is $O(n)$, but only if a parcel is nothing more than its mark. Real parcels carry tracking codes, so the parcels themselves must move.

**The insight.** Use three indices that split the conveyor into four regions, as Figure 5 shows. Everything before `low` is express. Everything from `low` up to `mid` is standard. Everything after `high` is economy. The parcels from `mid` to `high` have not been looked at yet. Each step looks at the parcel at `mid` and shrinks the unknown region by one:

- an express parcel swaps with the first standard one at `low`, and both `low` and `mid` move on;
- a standard parcel is already in the right region, so only `mid` moves;
- an economy parcel swaps with the parcel at `high`, and `high` moves back. `mid` stays put, because the parcel that just arrived from `high` has not been looked at.

![A conveyor split into express, standard, unknown and economy regions by three indices](01-three-bins.svg)
<p align="center">Figure 5: The regions before low, between low and mid, and after high are finished; mid to high is still unknown</p>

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

**Edge cases.** An empty conveyor never enters the loop, since `high` starts at −1. Look at the trace again: `b` came before `f` at the start, and `f` comes first at the end; `a` and `d` have swapped too. This method is not *stable*, meaning that items with equal marks do not keep their original order. If the depot needs first come, first served within each bin, use three separate lists joined at the end, at a cost of $O(n)$ extra space. Problem 18 keeps the order without a second list, for a price in time.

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

## Is your rule safe?

"It passed the examples" says little about a two-index loop, because an unsafe move does harm only when the best answer happens to sit in the row or column it crosses out. Here is a proof for each shape, short enough to give aloud, and for each condition a small input that shows what happens without it.

### Closing in: the first to arrive

Figure 1 argued by crossing out cells. There is a second argument that many people find easier to say, because it follows one particular pair.

Let the best pair that fits sit at positions `a` and `b`, with `a` before `b`. At the start, `left` is at or before `a`, and `right` is at or after `b`. The two indices end up side by side, so at some moment one of them must step onto its own place, `a` or `b`, while the other is still outside. Take the first such moment.

*Suppose `left` reaches `a` first,* with `right` somewhere beyond `b`. The item at `right` is at least as heavy as the one at `b`, so the pair on view is at least as heavy as the best pair. If it is over the limit, `right` steps inwards and `left` waits. If it fits, it is a pair that fits and is no lighter than the best, so it *is* a best pair, and it gets recorded. Either way we do not miss.

*Suppose `right` reaches `b` first,* with `left` still before `a`. The item at `left` is no heavier than the one at `a`, so the pair on view is no heavier than the best pair, and therefore fits. So `left` steps inwards and `right` waits.

In both cases the index that arrived first stands still until the other joins it. The best pair is looked at, or one just as good.

**Drop the sorting,** and both cases fail, since "beyond `b`" no longer means "at least as heavy". Swap just two parcels of the example, the 3 and the 8, and the loop returns 19 instead of 20.

![The grid of pairs for an unsorted list, with the path of the rule and the best pair it never looks at](01-unsafe.svg)
<p align="center">Figure 6: With the 3 and the 8 swapped, step 2 crosses out the column that holds the best pair</p>

At step 2 the rule sees 8 + 14 = 22 and drops the 14, reasoning that it was paired with the lightest parcel left. It was not: the 6 and the 3 are lighter. The error is small and quiet. The answer is a real pair that fits, and it is one short of the best.

### Reader and writer: two promises

The loop is right if it keeps two promises. The first is that `write` never passes `read`, so no item is lost before it has been read. The second is that the decision to keep an item can be made *now*, from the item itself and the part already kept.

**Break the first promise** by letting one item be written twice, and the writer runs ahead. Doubling every item of `[1, 2, 3]` this way writes 1 into slots 0 and 1, and the 2 is gone before the reader gets there. Problem 11 repairs this by starting from the other end.

**Break the second promise** by asking for something that depends on the future. Suppose the sensor log of Problem 3 should keep only the readings that occur *exactly once*. For `[4, 4, 7]` the answer is `[7]`. When the reader meets the first 4, nothing in the kept part says that another is coming, so a rule that looks backwards keeps it. The repair is to read a whole run of equal values before deciding: move the reader to the end of the run, and write one copy only if the run had length one. The writer still trails, and the decision is now made with everything it needs.

### One index per list: partners in order

This shape assumes that partners never go backwards: if item 1 of the first list has its best partner at position 6 of the second, then item 2 has its best partner at position 6 or later. For the buses this holds because a later arrival can only rule out more trains.

**Break the order of partners,** and the index in the second list goes too far. Suppose the walk to the platform depends on the bus: the first bus, at minute 400, stops on the far side and needs 30 minutes, while the second, at 405, stops at the door and needs 5. Trains leave at 415 and 440. The first bus pushes the train index past 415 to 440, a wait of 40. The second bus could have caught the 415, a wait of 10, but the index has gone by, so the loop reports 440 − 405 = 35.

The buses are sorted by arrival, but what decides the partner is arrival *plus* walk. Sort by that sum, 410 before 430, and partners are in order again. When a one-per-list loop misbehaves, ask which quantity picks the partner, and check that the list is sorted by that quantity and not by a similar one.

### Every branch must make progress

The last part of any proof is that the loop stops. Name a number that gets smaller at every step whatever the data: `right - left` for closing in, the items not yet read for the other two shapes. Then check every branch against it, including the branch for "equal". A branch that records something and moves nothing is the usual cause of a program that hangs.

### Let the machine look for an unsafe move

A test against a brute force tells you *that* an answer is wrong. When you are inventing a rule it is more useful to know *which move* was wrong. The function below walks as a closing-in loop does, asks your rule which side to drop, and then tries every pair the move crosses out. If one of them scores higher than anything recorded so far, it stops and reports the place.

### Python
```python
def first_unsafe_move(size, drop, value):
    left, right = 0, size - 1
    best = float("-inf")
    while left < right:
        best = max(best, value(left, right))
        side = drop(left, right)
        for other in range(left + 1, right):
            lost = (left, other) if side == "left" else (other, right)
            if value(*lost) > best:
                return (left, right), side, lost
        if side == "left":
            left += 1
        else:
            right -= 1
    return None
```

### JavaScript
```javascript
function firstUnsafeMove(size, drop, value) {
  let left = 0;
  let right = size - 1;
  let best = -Infinity;
  while (left < right) {
    best = Math.max(best, value(left, right));
    const side = drop(left, right);
    for (let other = left + 1; other < right; other++) {
      const lost = side === "left" ? [left, other] : [other, right];
      if (value(...lost) > best) return [[left, right], side, lost];
    }
    if (side === "left") left++;
    else right--;
  }
  return null;
}
```

`drop(left, right)` is your rule and returns `"left"` or `"right"`. `value(left, right)` is the score of a pair, with minus infinity for a pair that is not allowed. The result is `None` if every move was safe, and otherwise the two positions, the side dropped, and the pair that was lost.

For the van and the sorted list it returns `None`. For the swapped list of Figure 6 it returns `(0, 4)`, `"right"`, `(1, 4)`: standing at positions 0 and 4, the rule dropped the right-hand item, and the pair at positions 1 and 4 was better than anything seen. That is the sentence you need in order to see the mistake.

The audit costs $O(n^2)$, so it belongs in your tests and not in your program. Run it on a few hundred random lists of three to nine items. Short lists are enough: a rule that is wrong at all is nearly always wrong for some list of four or five, and a short list is one you can read. It is also strict. It complains about a move that throws away something better than the best so far, even if the loop later finds something just as good by luck, because luck is not a proof.

## Problem 8: Acrobats twelve centimetres apart

A small circus has an act in which one acrobat stands on another's shoulders and both reach for the same bar. It works only when their heights differ by exactly 12 centimetres. Given everyone's height in centimetres, in ascending order, how many different pairs could perform it?

For the troupe `[150, 152, 152, 160, 164, 164, 164, 172, 176]` the answer is 10. Each of the two people at 152 can work with each of the three at 164, which is six pairs. The 160 goes with the 172, one more. Each of the three at 164 goes with the 176, three more.

**A plausible wrong answer.** The list is sorted and we want pairs, so close in from the ends. If the difference is too big, drop the tallest; if it is too small, drop the shortest.

Try it on `[150, 152, 160, 164, 172]`, which has two good pairs. The ends differ by 22, too big, so 172 goes. Then 164 − 150 = 14 is too big, so 164 goes. Then 10 is too small, 150 goes, 160 − 152 = 8 is too small, 152 goes, and the loop ends with a count of 0. It threw away 172 without noticing that 160 was waiting for it. Dropping the shortest instead when the difference is too big does no better. It finds one of the two pairs here, and neither of the two in the mirror image, `[150, 158, 162, 170, 172]`.

**What went wrong.** Ask the second and third questions from "Finding the rule". For a sum, moving `left` up raises the total and moving `right` down lowers it. For a difference, moving `left` up makes the gap smaller, and moving `right` down *also* makes it smaller. Both dials turn the same way. When the gap is too big, either move might be the right one, and the comparison gives no way to choose.

![Two grids for five heights, sums on the left and differences on the right, with the starting cell of each walk outlined](01-corners.svg)
<p align="center">Figure 7: Sums are walked from the corner; differences from beside the diagonal. The shaded cells are the ones each walk visits, for a sum of 324 and a gap of 12</p>

The grid of differences shows the way out. The top right corner holds the largest value of all, and everything from there is downhill. Beside the diagonal it is different: moving right makes the gap larger and moving down makes it smaller. There the dials disagree. So both indices start at the *front* of the list and both move forwards, one trailing the other. If the gap is too small, the taller index moves on. If it is too big, the shorter index does.

**With repeated heights,** single steps are awkward, because six pairs come from one group of two and one group of three. It is tidier to let the taller index visit everyone once, and to keep two trailing indices around the group of partners it needs. For a person of height `h`, `first` is the first position whose height is at least `h - gap`, and `past` is the first position whose height is more than that. The number of partners is `past - first`. As `h` grows, neither can move back.

| Taller | Needs | `first` | `past` | New pairs | Count |
| --- | --- | --- | --- | --- | --- |
| 150, 152, 152, 160 | 138, 140, 140, 148 | 0 | 0 | 0 | 0 |
| 164 (three times) | 152 | 1 | 3 | 2 each | 6 |
| 172 | 160 | 3 | 4 | 1 | 7 |
| 176 | 164 | 4 | 7 | 3 | 10 |

### Python
```python
def pairs_apart(heights, gap):
    count = first = past = 0
    for taller, height in enumerate(heights):
        target = height - gap
        while heights[first] < target:
            first += 1
        while past < taller and heights[past] <= target:
            past += 1
        count += past - first
    return count
```

### JavaScript
```javascript
function pairsApart(heights, gap) {
  let count = 0;
  let first = 0;
  let past = 0;
  heights.forEach((height, taller) => {
    const target = height - gap;
    while (heights[first] < target) first++;
    while (past < taller && heights[past] <= target) past++;
    count += past - first;
  });
  return count;
}
```

**Complexity.** Three indices, each moving forwards at most $n$ times: $O(n)$ time, $O(1)$ space. The count itself can be as large as a quarter of $n^2$, when half the troupe has one height and half the other, and still takes one pass.

**Edge cases.** A gap of 0 asks for pairs of equal height, and here the code needs the test `past < taller`. Without it, `past` would run to the end of the group and count each person as their own partner. With it, the k-th person of a group is paired with the $k-1$ before, and three people of one height give $0 + 1 + 2 = 3$ pairs. The inner loop on `first` needs no bound, because it always stops at `taller` at the latest: with a gap of zero or more, nobody is shorter than their own height minus the gap. A negative gap would break that, so reject it at the door.

**Follow-up: at most 12 apart.** Now every partner between `first` and the taller person will do, so add `taller - first` and drop `past` altogether. For heights in whole centimetres, "at least 12 apart" is all the pairs minus "at most 11 apart".

**Would a hash map be better?** For heights in no particular order, yes: count the heights seen so far and look up `h - gap` for each, $O(n)$ time and $O(n)$ space, as in Chapter 3. If the list is already sorted, or if the question is "at most", the trailing indices win. A hash map can only find exact matches.

## Problem 9: The goods lift to the mountain hut

A mountain hut gets its supplies by a cable lift. The cabin takes at most two sacks and at most `limit` kilos. Every sack has to go up. What is the smallest number of trips?

With sacks of 12, 45, 28, 33, 40 and 17 kilos and a limit of 60, four trips are enough: 45 + 12, 40 + 17, and then 33 and 28 on their own, because together they weigh 61.

The total weight is 175 kilos, which is under three full cabins, so you might hope for three trips. And if you load greedily from the light end, 12 + 17 first, then 28, 33, 40 and 45 each travel alone, for five. The heavy sacks need the light ones as partners, and using up two light sacks in one trip wastes them.

**The slow way.** Try every way of pairing the sacks. For an even number of sacks there are $(n-1)(n-3)\cdots 3 \cdot 1$ ways to pair them all off: 945 for ten sacks and 654,729,075 for twenty.

**The insight.** Start with the sack that has the fewest options, the heaviest. If it cannot travel even with the lightest sack, it cannot travel with any, so it goes alone in every plan. If it can travel with the lightest, let it. Then repeat with the sacks that are left.

The first half is the row-and-column argument from the van. The second half is different. We did not show that the lightest sack is the *best* partner for the heaviest, and in an ordinary sense it is not: it looks wasteful to send 12 kilos with 45 if 14 kilos would also fit. Why is it safe?

![A best plan with heaviest sack H and partner b, and the same plan after b is exchanged for the chosen sack a](01-lift-exchange.svg)
<p align="center">Figure 8: Any partner that fits with the heaviest sack can be swapped in without adding a trip</p>

**The exchange.** Take any best plan. Let H be the heaviest sack and `a` the partner we chose for it. If the plan already sends them together, nothing needs to change. Suppose instead it sends H with `b`, and `a` with `z`, as in Figure 8. Swap `a` and `b`. The cabin with H and `a` is within the limit, because we checked. The cabin with `b` and `z` is within the limit too, because `b` fitted with H, and `z` weighs no more than H. The number of trips is the same. If H or `a` travelled alone in the plan, the swap is easier still. So there is always a best plan that agrees with our first choice, and the same holds for what is left.

Read the argument again and notice what it does not say. It never uses the fact that `a` is the lightest. *Any* partner that fits is as good as any other. The lightest is chosen for a practical reason: it is the one that settles whether a partner exists at all, and it is waiting at the end of the sorted list. That is worth knowing, because a rule can be simpler than the reasons you first imagined for it.

This style of proof is the main tool of Chapter 14, Greedy Choices. Closing in and greedy often meet like this: sorting puts the extreme items at the ends, and the ends are where greedy rules look.

### Python
```python
def fewest_lifts(sacks, limit):
    sacks = sorted(sacks)
    if sacks and sacks[-1] > limit:
        return None
    left, right = 0, len(sacks) - 1
    trips = 0
    while left <= right:
        if sacks[left] + sacks[right] <= limit:
            left += 1
        right -= 1
        trips += 1
    return trips
```

### JavaScript
```javascript
function fewestLifts(sacks, limit) {
  const sorted = [...sacks].sort((a, b) => a - b);
  if (sorted.length && sorted[sorted.length - 1] > limit) return null;
  let left = 0;
  let right = sorted.length - 1;
  let trips = 0;
  while (left <= right) {
    if (sorted[left] + sorted[right] <= limit) left++;
    right--;
    trips++;
  }
  return trips;
}
```

Two details differ from the earlier loops. The condition is `left <= right`, since the last sack left over still needs a trip. And `right` moves in *every* step, because the heaviest sack always leaves, with or without company.

**Complexity.** $O(n \log n)$ to sort, then one pass. Sorting a copy keeps the caller's list as it was.

**Edge cases.** No sacks need no trips. A single sack over the limit makes the whole job impossible, and the function says so at once instead of counting a trip that could never run. When `left` and `right` meet on one sack, the test adds its weight to itself; whatever the test says, `right` moves and one trip is counted, so the answer is right, though the comparison is meaningless.

**Follow-up: three sacks to a cabin.** It is tempting to fix the heaviest and close in on two partners. That gives an answer, but not always the best one, and no quick rule is known that does. Splitting a set of numbers into threes with equal totals is a famous hard problem, and it is a special case of this one. "At most two" is what makes pairs of indices enough. If an interviewer raises the number, say that the problem has changed its nature, and offer a good approximation, or a table over sets if there are at most twenty or so sacks.

## Problem 10: Two shims for one gap

A joiner is hanging a door and must fill a gap behind the hinge. She has a set of steel shims and a set of brass ones, both sorted by thickness in hundredths of a millimetre, and will use one of each. Which pair comes closest to the gap, over or under?

With steel `[12, 20, 35, 50]`, brass `[8, 15, 27, 44, 60]` and a gap of 61, the best is steel 35 with brass 27: 62, which misses by 1.

**The slow way.** All $4 \times 5 = 20$ totals, or $O(s \cdot b)$ in general. A binary search in the brass set for each steel shim takes $O(s \log b)$.

**Where to start.** There are two lists, so "one index per list, both from the front" comes to mind. Test it with the dials. From the two thinnest shims, moving either index raises the total. If the total is too small, which one should move? The comparison cannot say.

Draw the totals as a grid, steel down the side and brass across the top. Every row rises to the right and every column rises downwards. The top left corner is the smallest total and the bottom right the largest, and from both of them all roads lead the same way. The other two corners are the useful ones. From the top right, thinnest steel with thickest brass, moving left makes the total smaller and moving down makes it larger.

![A grid of twenty totals with a staircase of eight outlined cells from the top right to the bottom left](01-shim-staircase.svg)
<p align="center">Figure 9: The walk follows the border between "under" and "over" and looks at eight of the twenty totals</p>

If a total is over the gap, everything below it in the same column is further over, so the column is finished: move left. If a total is under, everything to its left in the same row is further under, so the row is finished: move down. Each total looked at is the best of the row or column being dropped, which is why the best of all must be among them.

| Step | Steel | Brass | Total | Off by | Decision |
| --- | --- | --- | --- | --- | --- |
| 1 | 12 | 60 | 72 | 11 | Over: brass 60 is finished |
| 2 | 12 | 44 | 56 | 5 | Under: steel 12 is finished |
| 3 | 20 | 44 | 64 | 3 | Over: brass 44 is finished |
| 4 | 20 | 27 | 47 | 14 | Under: steel 20 is finished |
| 5 | 35 | 27 | 62 | 1 | Over: brass 27 is finished |
| 6 | 35 | 15 | 50 | 11 | Under: steel 35 is finished |
| 7 | 50 | 15 | 65 | 4 | Over: brass 15 is finished |
| 8 | 50 | 8 | 58 | 3 | Under: nothing thicker, so stop |

### Python
```python
def nearest_shims(steel, brass, gap):
    s, b = 0, len(brass) - 1
    best = None
    while s < len(steel) and b >= 0:
        total = steel[s] + brass[b]
        miss = abs(total - gap)
        if best is None or miss < best[0]:
            best = (miss, steel[s], brass[b])
        if total < gap:
            s += 1
        elif total > gap:
            b -= 1
        else:
            break
    return best
```

### JavaScript
```javascript
function nearestShims(steel, brass, gap) {
  let s = 0;
  let b = brass.length - 1;
  let best = null;
  while (s < steel.length && b >= 0) {
    const total = steel[s] + brass[b];
    const miss = Math.abs(total - gap);
    if (best === null || miss < best[0]) best = [miss, steel[s], brass[b]];
    if (total < gap) s++;
    else if (total > gap) b--;
    else break;
  }
  return best;
}
```

The function returns the size of the miss and the two shims. It stops early on an exact match, because nothing can be closer.

**Complexity.** Each step finishes a row or a column, and there are $s + b$ of them, so at most $s + b - 1$ steps: $O(s + b)$ time, $O(1)$ space.

**Edge cases.** If either set is empty there is no pair, and the result is `None` or `null`. When two pairs miss by the same amount, one over and one under, the code keeps the one it met first, and that is an accident of the walk. A joiner may well prefer the thinner pair, which at least goes in. Ask, then put the preference in the comparison: compare the pairs `(miss, total)` instead of `miss` alone.

**The grid without the lists.** Nothing here used the fact that the cells are sums. Any grid whose rows rise to the right and whose columns rise downwards can be searched in this way, including one you are simply handed: a price table where cost grows with both distance and weight, say. "Is there a cell with exactly this price?" takes $r + c$ steps in a table of $r$ rows and $c$ columns.

**Four sets.** Suppose the hinge took four shims, one from each of four sets of `n`. Trying all combinations is $O(n^4)$. Form all $n^2$ totals of the first two sets and all $n^2$ of the last two, sort both lists, and run the function above on the two lists of totals. That is $O(n^2 \log n)$ time and $O(n^2)$ space. Splitting a problem into two halves and meeting in the middle is a common way to turn an exponent of four into two.

## Problem 11: Stretching the rests on a music-box roll

A hand-cranked music box plays from a paper strip with a fixed number of slots. Each slot holds a note, a number from 1 up, or 0 for a rest. The arranger finds the tune breathless and wants every rest to last `factor` slots instead of one. Everything after a rest moves to the right, and whatever runs off the end of the strip is lost. Rewrite the strip in place.

With `factor` 2, the strip `[5, 0, 3, 8, 0, 2, 0, 7]` becomes `[5, 0, 0, 3, 8, 0, 0, 2]`. The last rest and the 7 no longer fit.

**The slow way.** Build the longer strip and copy its beginning back: $O(n)$ time and $O(n)$ extra space. Or, for each rest, shift the remainder of the strip by hand, which is $O(n)$ for each rest and $O(n^2)$ in all.

**A plausible wrong answer.** This looks like reader and writer, so read from the front and write from the front, putting down `factor` zeros for each rest. On the example it gives `[5, 0, 0, 0, 0, 0, 0, 0]`. The first rest writes zeros into slots 1 and 2, and slot 2 held the 3, which had not been read. From then on the reader meets only the zeros that the writer left for it, and each of them breeds another.

![Two rows of slots, before and after, with arrows from each old slot to its new place](01-rests.svg)
<p align="center">Figure 10: Every note stays or moves to the right, so the notes must be moved starting from the right</p>

**The insight.** Look at the arrows in Figure 10. They all point straight down or to the right. When items move left, as in Problem 3, the front is the safe end to start from, because the space there has already been read. When items move right, the safe end is the back. So the writer starts at the end of the strip and walks backwards, with the reader ahead of it.

That leaves one question: which item is the last to survive? Here the last two items run off the end. So a first pass from the front counts how many slots the output needs, and stops as soon as the strip is full.

```text
first pass:   5 -> 1 slot in all, 0 -> 3, 3 -> 4, 8 -> 5, 0 -> 7, 2 -> 8   stop: six items read
second pass:  2 goes to slot 7, 0 to 6 and 5, 8 to 4, 3 to 3, 0 to 2 and 1
              now read = 1 and write = 1: the rest is already in place
```

There is one trap. With `factor` 3 and the strip `[1, 2, 0, 4]`, the first pass reads 1, 2 and 0 and finds that it needs five slots, one more than there are. Only part of the last rest fits. If `write` simply started at the end of the strip, the count of slots would be off by one and the 2 would land in the wrong place. Instead, let `write` start at the number of slots *needed*, even if that is beyond the end, and skip the writes that fall outside. The answer is `[1, 2, 0, 0]`.

### Python
```python
def stretch_rests(strip, factor):
    size = len(strip)
    read = needed = 0
    while needed < size:
        needed += factor if strip[read] == 0 else 1
        read += 1
    write = needed
    while write > read:
        read -= 1
        for _ in range(factor if strip[read] == 0 else 1):
            write -= 1
            if write < size:
                strip[write] = strip[read]
    return strip
```

### JavaScript
```javascript
function stretchRests(strip, factor) {
  const size = strip.length;
  let read = 0;
  let needed = 0;
  while (needed < size) {
    needed += strip[read] === 0 ? factor : 1;
    read++;
  }
  let write = needed;
  while (write > read) {
    read--;
    const slots = strip[read] === 0 ? factor : 1;
    for (let copy = 0; copy < slots; copy++) {
      write--;
      if (write < size) strip[write] = strip[read];
    }
  }
  return strip;
}
```

**Why it is safe.** The invariant is that `write` is exactly the number of output slots that the first `read` items need. Every item needs at least one slot, so `write >= read`, and each write lands at or beyond the item being read. When the two are equal, no rest remains in the front part, everything there is already where it belongs, and the loop can stop.

**Complexity.** Two passes, $O(n)$ time in total and $O(1)$ space.

**Edge cases.** With `factor` 1 the first pass finds that all items fit, `write` equals `read`, and nothing is written. An empty strip is left alone. A strip of rests only stays a strip of rests. If `factor` could be 0, meaning "remove the rests", items would move left and the front-to-back loop of Problem 3 would be the right one; the code above cannot do it. Its first pass would look for more items than the strip has, which is an `IndexError` in Python, while JavaScript reads `undefined`, counts it as a note, and returns the strip unchanged. Rule 0 out, or handle it apart.

**The general principle** goes well beyond music boxes. To move a block of memory to an overlapping place, copy from the front if it moves down and from the back if it moves up. The C library has two functions for copying, `memcpy` and `memmove`, and only the second promises the right result when the blocks overlap. Inserting an item into the middle of an array shifts the tail starting from its end, for the same reason. The same thought also solves the first exercise of this chapter, where two sorted lists are merged into the spare room at the end of one of them.

## Problem 12: The largest sheet between two poles

A village green has a row of old poles, of different heights and unevenly spaced. For an open-air film night a sheet is to be hung between two of them, with its lower edge on the grass. It has to be a rectangle, so it can be no taller than the shorter of the two poles. Poles in between can stay where they are, behind the sheet. How large a sheet can be hung?

The poles stand 0, 2, 5, 6, 9, 12 and 14 metres along the green and are 3, 6, 4, 8, 5, 7 and 2 metres tall. The best pair is the 6-metre pole at 2 and the 7-metre pole at 12, for a sheet 10 metres wide and 6 high: 60 square metres.

![Seven poles of different heights with a shaded rectangle hung between the second and the sixth](01-poles.svg)
<p align="center">Figure 11: The best sheet is limited by the 6-metre pole; the 8-metre pole in the middle plays no part</p>

**Every pair** costs $O(n^2)$, as usual. The heights are in no order, and sorting them would scramble the positions that give the width. By the first bullet of "When it fits", two indices should not work here.

They do, and the reason is worth more than the problem. Begin with the widest pair, the first and the last pole. The area is the width times the shorter height. Now ask the fourth question of "Finding the rule": what is the best that each pole could still do?

Take the *shorter* pole of the two. Every other partner still in play is nearer, so the sheet would be narrower. And it cannot be taller, because the shorter pole itself is the cap. Narrower and no taller means smaller. So the shorter pole has met its best partner, whatever the heights in between, and can be dropped.

Take the *taller* pole. A different partner would be nearer, but might be taller than the one it has now, and the sheet might gain more in height than it loses in width. So nothing can be said about it, and it stays.

| Poles at | Heights | Width | Area | Dropped | Best |
| --- | --- | --- | --- | --- | --- |
| 0 and 14 | 3, 2 | 14 | 28 | right, 2 m | 28 |
| 0 and 12 | 3, 7 | 12 | 36 | left, 3 m | 36 |
| 2 and 12 | 6, 7 | 10 | 60 | left, 6 m | 60 |
| 5 and 12 | 4, 7 | 7 | 28 | left, 4 m | 60 |
| 6 and 12 | 8, 7 | 6 | 42 | right, 7 m | 60 |
| 6 and 9 | 8, 5 | 3 | 15 | right, 5 m | 60 |

### Python
```python
def largest_sheet(places, poles):
    left, right = 0, len(poles) - 1
    best = 0
    while left < right:
        width = places[right] - places[left]
        best = max(best, width * min(poles[left], poles[right]))
        if poles[left] <= poles[right]:
            left += 1
        else:
            right -= 1
    return best
```

### JavaScript
```javascript
function largestSheet(places, poles) {
  let left = 0;
  let right = poles.length - 1;
  let best = 0;
  while (left < right) {
    const width = places[right] - places[left];
    best = Math.max(best, width * Math.min(poles[left], poles[right]));
    if (poles[left] <= poles[right]) left++;
    else right--;
  }
  return best;
}
```

**What replaced the sorted list?** Two facts did its work together. The width depends on the positions, and those *are* sorted, so every inward move makes the sheet narrower. The height is a minimum, and a minimum is capped by its smaller member. In general, closing in needs some reason why one of the two items on view has just met its best partner. A sorted list is the most common reason, not the only one.

**Ask the audit.** A common first instinct is to drop the taller pole, since it seems to be wasted. Hand that rule to `first_unsafe_move`, together with the area as the value, and it answers: at positions 0 and 6 the rule dropped the left pole, and the pair (0, 5) was better. The sheet between the first pole and the sixth is 36 square metres, and the rule had just given up on it with a best of 28. The smallest row that breaks the rule has three poles one metre apart, of heights 1, 3 and 3: the loop then reports 2, and the answer is 3. For "drop the shorter", the audit finds nothing to report, on this row or on hundreds of random ones.

**Equal heights.** If both poles have the same height, each is the shorter one, and either may go. In fact both may: neither can do better with a nearer partner. The code drops the left one and leaves the right to the next step, which costs nothing and avoids a third branch.

**Complexity.** One pole goes at each step: $O(n)$ time, $O(1)$ space. A small saving is possible: after dropping a pole of 3 metres, skip every following pole on that side that is 3 metres or less, since it would be both nearer and no taller. That does not change the order of growth, but it avoids multiplications.

**Edge cases.** With one pole or none there is no sheet, and the function returns 0. A pole of height 0 gives an area of 0 and is dropped at once. If the area may not exceed the cloth you own, the problem changes: the best sheet *up to* a limit has no such cap argument, and you are back to checking pairs or to a cleverer structure. It is a good question to raise and a bad one to discover halfway through.

## Problem 13: Resin for the valleys

A model maker has built a strip of landscape from cork: ten columns, each a centimetre wide, with these heights in centimetres.

```text
4 1 3 0 2 6 3 1 5 2
```

She will pour clear resin over it to make lakes. Resin finds its own level and runs off both ends of the strip. How much stays? If the strip is 10 centimetres deep, each unit of height in one column holds 10 millilitres.

Column 1 is 1 centimetre high. To its left the ground rises to 4, and to its right to 6. Resin rises until it can spill over the lower of those two walls, so its surface there is at 4 and its depth is 3. In general,

$$depth_i = \min(\text{highest at or left of } i,\ \text{highest at or right of } i) - ground_i$$

Added over the strip, the depths come to 16, or 160 millilitres.

![Ten columns of ground with the resin that settles between them, and the two walls known so far](01-resin.svg)
<p align="center">Figure 12: Resin depths for each column; the state shown is the fourth step of the loop, with left and right walls of 4 and 5</p>

**Three ways to pay.** Look left and right from every column, and the cost is $O(n^2)$. Or walk once from each side first and store the highest ground so far in two lists; then the formula reads both lists, for $O(n)$ time and $O(n)$ space. The question is whether the lists are necessary.

**The insight.** The formula takes a *minimum*. To know a minimum you do not need both numbers, only the smaller one, and the assurance that the other is at least as large.

Put one index at each end, and keep two walls: the highest ground passed from the left, and the highest passed from the right. Suppose the left wall is 4 and the right wall is 5, as in Figure 12, and look at the column at `left`. Its highest ground on the left is known exactly: 4. Its highest ground on the right is not known, because the middle has not been seen. But it is at least 5, because the right wall is over there. So the minimum is 4, and this column is settled now. Whatever stands in the middle can only raise the number that is already too large to matter.

| Side | Column | Ground | Left wall | Right wall | Resin | Total |
| --- | --- | --- | --- | --- | --- | --- |
| left | 0 | 4 | 4 | 0 | 0 | 0 |
| right | 9 | 2 | 4 | 2 | 0 | 0 |
| right | 8 | 5 | 4 | 5 | 0 | 0 |
| left | 1 | 1 | 4 | 5 | 3 | 3 |
| left | 2 | 3 | 4 | 5 | 1 | 4 |
| left | 3 | 0 | 4 | 5 | 4 | 8 |
| left | 4 | 2 | 4 | 5 | 2 | 10 |
| left | 5 | 6 | 6 | 5 | 0 | 10 |
| right | 7 | 1 | 6 | 5 | 4 | 14 |
| right | 6 | 3 | 6 | 5 | 2 | 16 |

The rule is: work on the side with the lower wall. That wall is the one that decides.

### Python
```python
def resin_needed(ground):
    left, right = 0, len(ground) - 1
    left_wall = right_wall = 0
    total = 0
    while left <= right:
        if left_wall <= right_wall:
            left_wall = max(left_wall, ground[left])
            total += left_wall - ground[left]
            left += 1
        else:
            right_wall = max(right_wall, ground[right])
            total += right_wall - ground[right]
            right -= 1
    return total
```

### JavaScript
```javascript
function resinNeeded(ground) {
  let left = 0;
  let right = ground.length - 1;
  let leftWall = 0;
  let rightWall = 0;
  let total = 0;
  while (left <= right) {
    if (leftWall <= rightWall) {
      leftWall = Math.max(leftWall, ground[left]);
      total += leftWall - ground[left];
      left++;
    } else {
      rightWall = Math.max(rightWall, ground[right]);
      total += rightWall - ground[right];
      right--;
    }
  }
  return total;
}
```

Notice the order inside each branch. The wall is raised *before* the depth is taken, so a column that is itself the new highest contributes 0 and never a negative amount. And the loop runs while `left <= right`, because the last column has to be measured too: this is not a pair problem, and the two indices may stand on the same item.

**Compared with the poles.** Both problems have a row of heights, a `min`, and an index at each end, and it is easy to mix them up in an interview. There, two items were chosen and the rest ignored. Here every column counts, and the two walls are a memory of what has been passed. In Problem 12 the loop compares the two items under the indices. In this one it compares the two *walls*, and an item only matters once it has been absorbed into its wall.

**Complexity.** One column is settled at each step: $O(n)$ time and $O(1)$ space.

**Edge cases.** An empty strip holds nothing. A slope, up or down, holds nothing either, since one of its walls is always the column itself. Heights below 0, for a landscape with a sunken floor, need walls that start at minus infinity or at the first column of each side; starting at 0 would invent a wall at each end of the table.

**Follow-up: a tray instead of a strip.** On a grid of columns, resin can escape in four directions, and the two walls become a whole ring of border cells. The same thought still works: the lowest cell of the border settles its unseen neighbours, because every way out passes over something at least as high. Finding the lowest cell of a growing border again and again is a job for a heap, from Chapter 8, Heaps.

## Problem 14: Planks joined into a mirrored deck

A carpenter has a row of planks laid end to end for a small deck. She wants the lengths to read the same from both ends. She may not cut or move a plank, but she can glue two neighbours together to make one longer plank, as often as she likes. How few joins are enough?

With lengths `[3, 4, 2, 5, 1, 3, 3]`, in decimetres, two joins do it: glue 2 and 5 into 7, and 1 and 3 into 4, giving `[3, 4, 7, 4, 3]`. There is always some answer, since gluing everything into a single plank reads the same both ways, at a cost of $n - 1$ joins.

**The slow way.** Each of the $n - 1$ places where planks meet is either glued or not, so there are $2^{n-1}$ decks to check.

**The insight, first version.** Look at the outermost planks. If they are equal, leave them and move inwards: gluing either of them to its neighbour could only make work. If they differ, the shorter one must grow, because the longer cannot shrink. The only way to grow is to be glued to its inner neighbour. So glue, count one join, and compare again. In the example, 3 equals 3. Then 4 against 3: the right-hand 3 is glued to the 1 beside it, making 4. They match. Then 2 against 5: the 2 is glued, everything meets in the middle, and the count is 2.

### Python
```python
def fewest_joins(planks):
    if not planks:
        return 0
    left, right = 0, len(planks) - 1
    from_left, from_right = planks[left], planks[right]
    joins = 0
    while left < right:
        if from_left < from_right:
            left += 1
            from_left += planks[left]
            joins += 1
        elif from_left > from_right:
            right -= 1
            from_right += planks[right]
            joins += 1
        else:
            left += 1
            right -= 1
            from_left, from_right = planks[left], planks[right]
    return joins
```

### JavaScript
```javascript
function fewestJoins(planks) {
  if (planks.length === 0) return 0;
  let left = 0;
  let right = planks.length - 1;
  let fromLeft = planks[left];
  let fromRight = planks[right];
  let joins = 0;
  while (left < right) {
    if (fromLeft < fromRight) {
      left++;
      fromLeft += planks[left];
      joins++;
    } else if (fromLeft > fromRight) {
      right--;
      fromRight += planks[right];
      joins++;
    } else {
      left++;
      right--;
      fromLeft = planks[left];
      fromRight = planks[right];
    }
  }
  return joins;
}
```

This is a fair argument, but one sentence in it is weak. "Could only make work" is an opinion. When the ends are equal, how do we know that gluing them would never pay off later?

**The insight, second version.** Look at the *joints* and not at the planks. Measure from the left end to each joint: 3, 7, 9, 14, 15 and 18, on a deck 21 long. Now turn the deck round. The joints are at $21 - 18 = 3$, $21 - 15 = 6$, 7, 12, 14 and 18.

![The deck, the same deck turned round, and the deck after gluing, with matching joints aligned](01-plank-joints.svg)
<p align="center">Figure 13: A joint can stay only if the turned deck has a joint at the same place</p>

A deck reads the same from both ends exactly when its joints are in the same places after turning. So a joint at distance `x` may stay only if there is also a joint at distance `21 - x`, and if both exist, both may stay. What happens to one such pair of joints has no effect on the others. The joints that can stay are therefore the numbers that appear in both sorted lists, here 3, 7, 14 and 18, and every other joint must be glued. Six joints less four makes two.

That proves the count is the smallest possible, with no opinion in it. It also shows what the first version really does. `from_left` and `from_right` are positions in the two lists of joints, and "the shorter side grows" is "move the index at the smaller number", which is exercise 5 of this chapter: the members of both branches. A closing-in problem has turned out to be a one-per-list problem seen from the inside.

**Complexity.** Each step moves one index inwards: $O(n)$ time, and $O(1)$ space, because the joint positions are added up as the loop goes and never stored.

**What the proof used.** The two lists of joints are sorted because every plank has a positive length. Suppose the numbers were a ledger with credits and debits, and the task was to merge neighbouring entries until the ledger reads the same both ways. For `[1, -1, 2]` one merge is enough: −1 and 2 make 1, giving `[1, 1]`. The loop compares 1 with 2, merges the 1 into the −1, and ends with two. "The smaller side must grow" is false when adding something can make it smaller. The running totals are no longer sorted, and finding the most joints that may stay becomes a table over ranges, as in Chapter 13.

**Edge cases.** No planks and one plank need no joins. Two different planks need one. When the two indices meet after a join, as in the example, everything between has been glued into the middle plank, and nothing remains to compare.

**Follow-up: gluing costs money.** If each joint has its own price, the second version answers at once: the bill is the sum of the prices of the joints that must go, and there is no choice to make. If gluing cost an amount that depends on the length of the resulting plank, the choice of which joints to glue would still be forced, and only the order of gluing would be open, which is Problem 7 of Chapter 13 in another costume.

## Problem 15: Three rods that close into a frame

A scout group builds tent frames from a box of loose rods. Three rods close into a triangle exactly when the two shorter ones together are longer than the longest. Given the lengths, how many different sets of three rods from the box would close?

With `[4, 6, 7, 10, 12, 15]` there are 20 ways to pick three rods, and 13 of them close. For instance 4, 6 and 10 do not, because 4 + 6 only just reaches along the 10 and leaves a flat line.

**A plausible wrong answer.** It has "three items" in it, so sort, fix the smallest as in Problem 7, and close in on the other two. If the pair closes, count a whole group; if not, move an index.

```text
sort the rods
for i in 0 .. n - 3:
    left = i + 1, right = n - 1
    while left < right:
        if rods[i] + rods[left] > rods[right]:
            count += right - left
            left += 1
        else:
            right -= 1
```

The first branch is right: if `left` closes with the rod at `right`, it closes with every shorter one in between. The second branch is not. It drops the longest rod because it does not close with the *shortest* partner, `rods[left]`, although a longer partner might do. On `[2, 2, 3, 4]` it answers 2, and the right answer is 3: starting from the first 2, it finds that 2 + 2 does not beat 4 and throws the 4 away, and with it the frame 2, 3, 4. For the six rods above it finds 8 of the 13.

**Why the fix belongs at the other end.** With the smallest rod `a` fixed, the condition on the other two is `c - b < a`. That is a *difference*, and Problem 8 showed that differences cannot be searched from the corner. With the longest rod `c` fixed, the condition is `a + b > c`. That is a *sum*, and the corner is just the place to start.

![Two grids of rod pairs; with the longest fixed the closing pairs fill a corner, with the shortest fixed they form a band along the diagonal](01-frame-regions.svg)
<p align="center">Figure 14: The same ten rods, seen with the longest fixed and with the shortest fixed. Only the first region can be measured by walking from the corner</p>

So fix the longest and let the two indices close in on the rods before it. If `rods[left] + rods[right]` is longer than the longest, then so is every pair made of `right` and anything between them, which gives `right - left` frames at once, and `right` is finished. If not, `left` is too short even for the longest partner it has, and goes.

| Longest | `left`, `right` | Sum | Decision | Count |
| --- | --- | --- | --- | --- |
| 15 | 4, 12 | 16 | Closes: 12 goes with 4, 6, 7 and 10 | 4 |
| 15 | 4, 10 | 14 | Too short: drop 4 | 4 |
| 15 | 6, 10 | 16 | Closes: 10 goes with 6 and 7 | 6 |
| 15 | 6, 7 | 13 | Too short | 6 |
| 12 | 4, 10 | 14 | Closes: 3 frames | 9 |
| 12 | 4, 7, then 6, 7 | 11, 13 | Too short, then 1 frame | 10 |
| 10 | 4, 7, then 4, 6 | 11, 10 | 2 frames, then too short | 12 |
| 7 | 4, 6 | 10 | 1 frame | 13 |

### Python
```python
def rod_frames(rods):
    rods = sorted(rods)
    count = 0
    for longest in range(2, len(rods)):
        left, right = 0, longest - 1
        while left < right:
            if rods[left] + rods[right] > rods[longest]:
                count += right - left
                right -= 1
            else:
                left += 1
    return count
```

### JavaScript
```javascript
function rodFrames(rods) {
  const sorted = [...rods].sort((a, b) => a - b);
  let count = 0;
  for (let longest = 2; longest < sorted.length; longest++) {
    let left = 0;
    let right = longest - 1;
    while (left < right) {
      if (sorted[left] + sorted[right] > sorted[longest]) {
        count += right - left;
        right--;
      } else {
        left++;
      }
    }
  }
  return count;
}
```

**The wrong version can be saved,** and it is instructive to see how. For a fixed smallest rod, the condition `c - b < a` is "pairs less than `a` apart", the follow-up of Problem 8. Two indices that both move forwards count it in $O(n)$. So both choices lead to $O(n^2)$, but each needs its own way of walking. The mistake was to combine the fix from one with the walk from the other.

**Complexity.** The longest rod takes $n$ values, and each inner walk is $O(n)$: $O(n^2)$ time against $O(n^3)$ for three loops. Beyond the sorted copy it needs no space.

**Edge cases.** Fewer than three rods give 0. Equal rods are different rods, so three of length 5 make one frame and four of them make four. The comparison is strict: a flat triangle is not a frame. A rod of length 0, if the box could hold one, never closes with anything, and the strict comparison handles that too.

**Which item should you fix?** When a condition on three items is `x + y` against `z`, fix the one that stands alone on its side. The two that remain are joined by a plus sign and can be searched from both ends. For the cakes of Problem 7 all three prices stand on the same side of the equation, so any of them would have done, and the smallest was chosen because it makes duplicates easy to skip.

## Problem 16: The cut-off mark without sorting

A regional choir has `places` free places and gives each singer an audition mark. Two numbers are wanted: the cut-off, the lowest mark that gets in when the places go to the highest marks, and how many singers have that mark or better. The second can exceed the number of places, when several are tied on the cut-off, and then somebody has to think.

With marks 61, 74, 58, 90, 74, 66, 82, 49 and 74 and four places, the cut-off is 74, and five singers reach it.

**The slow way** is to sort in descending order and look at position `places - 1`. That is $O(n \log n)$, and for most purposes it is the right answer. But it orders everybody, including the singers who were never in question. If only one position matters, can we avoid ordering the rest?

**The insight.** Problem 6 split a conveyor into three regions in one pass. It does not need marks of 0, 1 and 2. Pick any singer's mark as a *pivot* and use three regions: higher than the pivot, equal to it, lower. After one pass, `low` singers are higher and `high + 1` are at or above it. Now compare those two numbers with `places`:

- if `places <= low`, the cut-off is among the higher marks, and everyone else can be ignored;
- if `places > high + 1`, everyone looked at so far gets in, and the cut-off is among the lower marks;
- otherwise the place in question falls inside the equal region, and the pivot *is* the cut-off.

![Nine marks after each of three rounds, with the finished region drawn in dashed outline](01-cutoff-rounds.svg)
<p align="center">Figure 15: Three rounds with pivots 66, 82 and 74. Dashed cells are out of the search; shaded cells equal the pivot</p>

In Figure 15 the first pivot is 66. Five marks are higher, so the four places all go to people in that group and the other four singers are out of the picture. With 82 as the next pivot, only two marks are at or above it, so the search moves to the three cells on their right. The third pivot, 74, equals everything in its range. Position 3, the fourth place, is among them, and `high + 1` is 5: the two answers are found together. This is why the equal region is kept apart, and it is more than tidiness, as the debugging clinic will show.

### Python
```python
import random


def cutoff_mark(marks, places):
    if not 1 <= places <= len(marks):
        return None
    left, right = 0, len(marks) - 1
    while True:
        pivot = marks[random.randint(left, right)]
        low, mid, high = left, left, right
        while mid <= high:
            if marks[mid] > pivot:
                marks[low], marks[mid] = marks[mid], marks[low]
                low += 1
                mid += 1
            elif marks[mid] == pivot:
                mid += 1
            else:
                marks[mid], marks[high] = marks[high], marks[mid]
                high -= 1
        if places <= low:
            right = low - 1
        elif places > high + 1:
            left = high + 1
        else:
            return pivot, high + 1
```

### JavaScript
```javascript
function cutoffMark(marks, places) {
  if (places < 1 || places > marks.length) return null;
  let left = 0;
  let right = marks.length - 1;
  while (true) {
    const pivot = marks[left + Math.floor(Math.random() * (right - left + 1))];
    let low = left;
    let mid = left;
    let high = right;
    while (mid <= high) {
      if (marks[mid] > pivot) {
        [marks[low], marks[mid]] = [marks[mid], marks[low]];
        low++;
        mid++;
      } else if (marks[mid] === pivot) {
        mid++;
      } else {
        [marks[mid], marks[high]] = [marks[high], marks[mid]];
        high--;
      }
    }
    if (places <= low) right = low - 1;
    else if (places > high + 1) left = high + 1;
    else return [pivot, high + 1];
  }
}
```

**What does it cost?** Each round looks at every item still in the range once. If the pivot happened to be the middle value every time, the ranges would be $n$, $n/2$, $n/4$ and so on, which add up to less than $2n$. If it were always the highest or lowest, they would be $n$, $n - 1$, $n - 2$, and the total about $n^2/2$.

A random pivot is good enough often enough. Half of the values lie in the middle half of the sorted order. A pivot from there leaves at most three quarters of the range, whichever side is kept. On average, then, it takes at most two rounds to shrink the range by a quarter, so the expected total is at most

$$2n\left(1 + \tfrac{3}{4} + \left(\tfrac{3}{4}\right)^2 + \dots\right) = 8n.$$

The real figure is lower. In 1,000 runs on 10,000 random marks, looking for the middle one took 3.35 looks per mark on average and 6.9 in the unluckiest run. Looking for the top hundredth took 2.1 on average.

Two warnings about that $O(n)$. It is an average over the *random choices*, not over the inputs, so there is no bad list, only bad luck. If you take the first item as pivot instead, there is a bad list, and it is the most likely one of all: marks that are already sorted. And fewer steps is not the same as less time. For a million marks in Python, `sorted` took 0.26 seconds and this function between 0.16 and 0.29. They are nearly level because the sort is written in C and the loop is not. In a compiled language the gap is wider. In Python, sort, unless memory or a purpose-built library says otherwise.

**Edge cases.** Asking for no places, or more places than there are singers, has no cut-off, and the function returns nothing. The input list is rearranged; copy it first if the order matters. A list where every mark is the same finishes in one round.

**Compared with a heap.** Chapter 8, Heaps, finds the `k` largest with a heap of size `k`. The heap reads its input once, keeps only `k` items, and never needs the whole list in memory. This method needs the whole list, and gives no order among the winners. For a stream, use the heap. For a list in memory and a `k` near the middle, use this.

## Problem 17: The tightest stretch that holds the signal

A food bank's freezer writes an event each minute, one letter each: `D` for door opened, `A` for alarm, `R` for reset, and other letters for things that do not matter here. The engineer looks for a *signal*: door, alarm, reset, in that order, with anything in between. She wants the shortest stretch of the log that contains it.

In the log `DAXDQARXDAR`, minutes 0 to 6 contain the signal, and so do 3 to 6, but the shortest stretch is minutes 8 to 10.

**The slow way.** For each starting minute, walk forwards and take each letter of the signal as soon as it turns up. That gives the shortest stretch from that start, and $O(n)$ for each of $n$ starts makes $O(n^2)$.

**Is taking the first match safe?** This is the question of a well-known smaller problem: does one sequence occur inside another, in order but with gaps? One index goes along each. When the letters agree, both move; when they do not, only the log's index moves. Taking the earliest possible `D` can never hurt, because whatever comes after a later `D` also comes after the earlier one. So a walk with two indices, never turning back, decides it in $O(n)$.

That argument is about *whether* the signal occurs. For the *shortest* stretch it has a flaw. The earliest `D` finds the earliest possible end, but not the latest possible start.

**The insight.** Walk forwards to find where the signal is first complete. That fixes an end. Then turn round and walk *backwards* from there, matching the signal from its last letter to its first, taking each letter as soon as it turns up. By the same argument in a mirror, this gives the latest start for that end. The stretch between them is the shortest one with that end.

![A log of eleven events with two forward sweeps and two backward sweeps drawn beneath it](01-signal-sweeps.svg)
<p align="center">Figure 16: Forward to find an end, back to tighten the start, then forward again from just after that start</p>

In Figure 16 the first forward sweep takes `D` at 0, `A` at 1 and `R` at 6. The backward sweep from 6 finds `A` at 5 and `D` at 3, so the stretch is 3 to 6.

**Where to go on from?** It is natural to carry on after the end, at minute 7. On this log that happens to work. On `DAXDRAR` it does not. The first stretch is 0 to 4, five events long. Carrying on from minute 5 finds only `A` and `R`, and the search is over. But minutes 3 to 6, `DRAR`, contain the signal in four, using a `D` that lies *inside* the stretch already found.

The safe place is one step after the *start* that was just found. Every stretch that contains the signal either starts at or before that start, or after it. If it starts at or before, its end cannot be earlier than the one we have, since the forward sweep found the earliest, so it is no shorter. All that is left are the stretches that start after, and the next forward sweep begins exactly there.

### Python
```python
def tightest_signal(log, signal):
    if not signal:
        return None
    best = None
    read = 0
    while True:
        found = 0
        while read < len(log) and found < len(signal):
            if log[read] == signal[found]:
                found += 1
            read += 1
        if found < len(signal):
            return best
        end = read - 1
        start = end
        found -= 1
        while found > 0:
            start -= 1
            if log[start] == signal[found - 1]:
                found -= 1
        if best is None or end - start < best[1] - best[0]:
            best = (start, end)
        read = start + 1
```

### JavaScript
```javascript
function tightestSignal(log, signal) {
  if (signal.length === 0) return null;
  let best = null;
  let read = 0;
  while (true) {
    let found = 0;
    while (read < log.length && found < signal.length) {
      if (log[read] === signal[found]) found++;
      read++;
    }
    if (found < signal.length) return best;
    const end = read - 1;
    let start = end;
    found--;
    while (found > 0) {
      start--;
      if (log[start] === signal[found - 1]) found--;
    }
    if (best === null || end - start < best[1] - best[0]) best = [start, end];
    read = start + 1;
  }
}
```

**Complexity.** Here an index does move back, so "each index moves at most $n$ times" no longer holds, and the cost has to be argued again. Each round reads the events from its beginning to the end it finds, once forwards and at most once backwards. So the question is how many rounds can read the same event. A round that covers event `p` splits the signal in two, the letters matched up to `p` and the letters matched after it. For each way of splitting there is only one tightest stretch around `p`, and a signal of `m` letters can be split in at most $m + 1$ ways. So no event is read in more than about $2m$ sweeps, and the total is $O(nm)$.

That bound is reached. Take a log of 1,000 `D`s and a signal of ten `D`s: there are 991 rounds, each of ten steps forwards and nine back. A signal of three letters in an ordinary log costs little more than one pass.

**Edge cases.** An empty signal has no meaningful stretch, and the function returns nothing. A signal of one letter gives a stretch of one event. If the signal does not occur, the first forward sweep runs off the end and nothing was recorded. Ties go to the earliest stretch, because the comparison is strict.

**Not a sliding window.** Chapter 2, Sliding Windows, has a problem that sounds the same: the shortest stretch that contains everything on a list. There the order does not matter, so a window can keep counts and give up its oldest item when the counts allow. Here `RAD` has all three letters and is worthless. Order is what forces the backward sweep.

## Problem 18: Bins that keep their order

The depot of Problem 6 has a complaint. After the parcels are sorted into express, standard and economy, a customer who came first is served after one who came later, because swapping parcels across the conveyor scrambled each bin. The manager wants the three bins *and* first come, first served within each. There is still no second conveyor.

`[(2, "a"), (0, "b"), (1, "c"), (2, "d"), (1, "e"), (0, "f")]` must become `[(0, "b"), (0, "f"), (1, "c"), (1, "e"), (2, "a"), (2, "d")]`. Compare Problem 6, where `f` came before `b` and `d` before `a`.

**The slow way.** Take each express parcel that has a non-express one before it and carry it forwards past them, shifting everything in between by one place. The order is kept, and each parcel can cost $O(n)$ shifts, for $O(n^2)$ in all.

**A tool: swapping two neighbouring blocks.** Suppose a stretch of the conveyor holds a block X followed by a block Y, and we want Y followed by X, each block in its own order. Reverse X. Reverse Y. Reverse the whole stretch.

```text
X Y          a b c | 1 2
reverse X    c b a | 1 2
reverse Y    c b a | 2 1
reverse all  1 2 | a b c
```

Why does it work? Reversing the whole stretch puts Y before X, but turns each block round. Having turned each block round beforehand, the two reversals of each block cancel. And reversing a stretch in place is two indices closing in and swapping as they go, the simplest loop in this chapter.

**The insight.** Now gather the express parcels at the front of a stretch like this. Cut the stretch in half. Gather the express parcels at the front of each half, by the same method. The stretch then looks like this:

```text
express of left half | others of left half | express of right half | others of right half
```

Only the two middle blocks are in the wrong order. Swap them as blocks, and the stretch is done. Each half keeps its order, the left half's express parcels come before the right half's, and so the order as a whole is kept.

![Sixteen numbered slots at five stages, with the shaded ones gathered in runs of 2, 4, 8 and 16](01-stable-levels.svg)
<p align="center">Figure 17: Shaded parcels are express. Each level doubles the length of the runs in which they are gathered, and their numbers stay in order</p>

One call gathers the express parcels. A second call on what is left gathers the standard ones, and economy is whatever remains.

### Python
```python
def flip_run(items, left, right):
    while left < right:
        items[left], items[right] = items[right], items[left]
        left += 1
        right -= 1


def swap_blocks(items, start, middle, end):
    flip_run(items, start, middle - 1)
    flip_run(items, middle, end - 1)
    flip_run(items, start, end - 1)


def gather_front(items, wanted, start, end):
    if end - start <= 1:
        return end if end > start and wanted(items[start]) else start
    middle = (start + end) // 2
    left_split = gather_front(items, wanted, start, middle)
    right_split = gather_front(items, wanted, middle, end)
    swap_blocks(items, left_split, middle, right_split)
    return left_split + right_split - middle


def stable_bins(parcels):
    split = gather_front(parcels, lambda parcel: parcel[0] == 0, 0, len(parcels))
    gather_front(parcels, lambda parcel: parcel[0] == 1, split, len(parcels))
    return parcels
```

### JavaScript
```javascript
function flipRun(items, left, right) {
  while (left < right) {
    [items[left], items[right]] = [items[right], items[left]];
    left++;
    right--;
  }
}

function swapBlocks(items, start, middle, end) {
  flipRun(items, start, middle - 1);
  flipRun(items, middle, end - 1);
  flipRun(items, start, end - 1);
}

function gatherFront(items, wanted, start, end) {
  if (end - start <= 1) return end > start && wanted(items[start]) ? end : start;
  const middle = Math.floor((start + end) / 2);
  const leftSplit = gatherFront(items, wanted, start, middle);
  const rightSplit = gatherFront(items, wanted, middle, end);
  swapBlocks(items, leftSplit, middle, rightSplit);
  return leftSplit + rightSplit - middle;
}

function stableBins(parcels) {
  const split = gatherFront(parcels, (parcel) => parcel[0] === 0, 0, parcels.length);
  gatherFront(parcels, (parcel) => parcel[0] === 1, split, parcels.length);
  return parcels;
}
```

`gather_front` returns the position where the wanted items end. If the left half has its boundary at `left_split` and the right half at `right_split`, the wanted items of the right half number `right_split - middle`, and after the swap the boundary is `left_split` plus that many.

**Trace.** For the express pass on the six parcels, the left half `2a 0b 1c` becomes `0b 2a 1c`, with its boundary after one item. The right half `2d 1e 0f` becomes `0f 2d 1e`, also with one. The middle blocks are `2a 1c` and `0f`, and swapping them gives `0b 0f 2a 1c 2d 1e`. The second pass works on the last four and gives `1c 1e 2a 2d`.

**Complexity.** Halving gives about $\log_2 n$ levels, and at each level the blocks swapped add up to at most $n$ items, each moved twice. So $O(n \log n)$ time. The space is the depth of the recursion, $O(\log n)$. Counting real exchanges on random parcels gave 4.1 for each parcel with 100 on the belt, 9.6 with 10,000 and 12.4 with 100,000: growing with the logarithm, as it should.

You now have four ways to fill three bins, and a table is a fair way to choose.

| Method | Time | Extra space | Keeps the order |
| --- | --- | --- | --- |
| Three lists, joined at the end | $O(n)$ | $O(n)$ | yes |
| Three regions, Problem 6 | $O(n)$ | $O(1)$ | no |
| Gather by halves, this problem | $O(n \log n)$ | $O(\log n)$ | yes |
| The language's own sort, by mark | $O(n \log n)$, or less on easy inputs | up to $O(n)$ | yes, in both languages |

Fast, small and orderly: with the simple methods you may pick two. In everyday work the first or the last row is the right one. The third earns its place when items are large, memory is short, and order matters, and it is a good answer to "and if you may not allocate?"

**Edge cases.** An empty stretch returns its own start as the boundary, and a single item returns the position after it if it is wanted. A swap in which one block is empty reverses the other block twice and changes nothing, so no special case is needed, though skipping it would save work.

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

**Rules that look at one item.** Reader and writer does not need a sorted list when the rule for keeping an item looks at that item alone, such as "is this slot on the shelf holding a book?". Such a loop is stable: kept items stay in their original order, because the writer only copies forwards. Exercise 3 is one of these.

**Indices that move at different speeds.** In a linked list you cannot jump to the end, so closing in is impossible. Instead, two references start at the head and one moves two steps for each step of the other. That finds the middle and detects loops; Chapter 9, Linked Lists, covers it.

**Closest rather than exact.** If the van problem asked for the total closest to the limit, over or under, the loop is the same, but each step records the distance from the limit before moving. Problem 10 does this for two lists, and exercise 14 for three items.

**Opening out.** The walk can also run the other way: both indices start side by side in the middle and move apart. That suits questions about a centre. How far does the pattern around this tile stay symmetrical? Which readings are nearest to this value? The rule is the mirror image of closing in, and so is the argument: everything *between* the indices has been dealt with. The first mock interview and exercise 11 use it.

**A list that rises and then falls.** Closing in needs the extremes at the ends, and it does not matter which extremes. In a list that climbs to a peak and comes down again, the *smallest* item left is always at one of the two ends, so two indices can read it out in sorted order in one pass. A list that falls and then rises has its largest at an end, and is read out from the largest down. Exercise 2 is a case of the second kind in disguise.

## Counting the steps

The costs in this chapter have been argued so far. Here some of them are counted.

`depot_weights` makes a list of parcel weights that is the same on every machine, so you can repeat the experiment. `pair_looks` counts what three ways of solving Problem 1 have to look at: every pair, a binary search for each parcel's best partner, and closing in. The table uses a limit of 100,000, which is about the weight of the heaviest parcel.

### Python
```python
def depot_weights(count):
    weights, value = [], 1
    for _ in range(count):
        value = (value * 1103 + 7919) % 100_003
        weights.append(value)
    return sorted(weights)


def pair_looks(weights, limit):
    size = len(weights)
    nested = size * (size - 1) // 2
    searching = 0
    for i in range(size):
        low, high = i + 1, size
        while low < high:
            searching += 1
            middle = (low + high) // 2
            if weights[i] + weights[middle] <= limit:
                low = middle + 1
            else:
                high = middle
    closing = 0
    left, right = 0, size - 1
    while left < right:
        closing += 1
        if weights[left] + weights[right] > limit:
            right -= 1
        else:
            left += 1
    return nested, searching, closing
```

### JavaScript
```javascript
function depotWeights(count) {
  const weights = [];
  let value = 1;
  for (let i = 0; i < count; i++) {
    value = (value * 1103 + 7919) % 100003;
    weights.push(value);
  }
  return weights.sort((a, b) => a - b);
}

function pairLooks(weights, limit) {
  const size = weights.length;
  const nested = (size * (size - 1)) / 2;
  let searching = 0;
  for (let i = 0; i < size; i++) {
    let low = i + 1;
    let high = size;
    while (low < high) {
      searching++;
      const middle = Math.floor((low + high) / 2);
      if (weights[i] + weights[middle] <= limit) low = middle + 1;
      else high = middle;
    }
  }
  let closing = 0;
  let left = 0;
  let right = size - 1;
  while (left < right) {
    closing++;
    if (weights[left] + weights[right] > limit) right--;
    else left++;
  }
  return [nested, searching, closing];
}
```

| Parcels | Every pair | Binary search for each | Closing in |
| --- | --- | --- | --- |
| 10 | 45 | 23 | 9 |
| 100 | 4,950 | 558 | 99 |
| 1,000 | 499,500 | 8,792 | 999 |
| 10,000 | 49,995,000 | 121,346 | 9,999 |
| 100,000 | 4,999,950,000 | 1,545,566 | 99,999 |

![Three lines on logarithmic scales for the pairs looked at by three methods, from 10 to 10,000 parcels](01-growth.svg)
<p align="center">Figure 18: On scales where each step is ten times more, the slope is the power of n: two for every pair, one for closing in</p>

The last column is always exactly $n - 1$, since every step drops one parcel and the last one has nobody to be compared with. The middle column divided by the number of parcels is 2.3, 5.6, 8.8, 12.1 and 15.5: it rises by about 3.3 for every tenfold increase, which is $\log_2 10$.

The gap in time is of the same kind. On one laptop with Python 3.14, 8,000 parcels took 1.4 seconds with two nested loops and 0.6 milliseconds with two indices. Doubling the list made the nested loops four times slower at every size tried. That is a quick way to recognise a hidden $n^2$ in a program you did not write: double the input and see whether the time doubles or quadruples.

Do not forget the sort. For a million random weights, sorting took 242 milliseconds and the walk 189. On paper $n \log n$ is much larger than $n$; in practice the sort runs in fast library code and the walk in slow interpreted code, and they cost about the same. If your list arrives sorted, or can be kept sorted as it grows, that half of the bill disappears.

### When one list is much longer than the other

Problem 5 offered a choice for two sorted lists: walk both, or search the long one for every item of the short one. Walking is wasteful when the short list has ten items and the long one a million. Searching is wasteful when both have a million. It would be good not to have to choose.

*Galloping* is a search that starts from where you are. Look 1 place ahead, then 2 further, then 4, then 8, until you have jumped past the target. Then do a binary search inside the last jump. If the target is close, you find it in a few looks. If it is a distance $d$ away, it takes about $2 \log_2 d$ looks, however long the rest of the list is.

### Python
```python
def gallop_to(items, start, target):
    looks, step, low = 0, 1, start
    while low + step <= len(items):
        looks += 1
        if items[low + step - 1] >= target:
            break
        low += step
        step *= 2
    high = min(low + step - 1, len(items))
    while low < high:
        looks += 1
        middle = (low + high) // 2
        if items[middle] < target:
            low = middle + 1
        else:
            high = middle
    return low, looks
```

### JavaScript
```javascript
function gallopTo(items, start, target) {
  let looks = 0;
  let step = 1;
  let low = start;
  while (low + step <= items.length) {
    looks++;
    if (items[low + step - 1] >= target) break;
    low += step;
    step *= 2;
  }
  let high = Math.min(low + step - 1, items.length);
  while (low < high) {
    looks++;
    const middle = Math.floor((low + high) / 2);
    if (items[middle] < target) low = middle + 1;
    else high = middle;
  }
  return [low, looks];
}
```

The function returns the first position at or after `start` whose item is at least `target`, together with the number of looks it took. To use it in Problem 5, replace the inner `while` loop by one call with the target `arrive + change`.

The table shows the looks needed to place a short list, chosen at random, in a long one of a million items.

| Short list | Walk both | Binary search each | Gallop |
| --- | --- | --- | --- |
| 10 | 993,919 | 193 | 321 |
| 100 | 993,845 | 1,888 | 2,482 |
| 1,000 | 1,000,396 | 18,541 | 18,296 |
| 10,000 | 1,009,955 | 185,720 | 118,349 |
| 100,000 | 1,099,992 | 1,863,138 | 607,258 |
| 1,000,000 | 1,999,999 | 18,848,488 | 2,438,245 |

Galloping is never far from the better of the other two. With ten items it pays up to double for its cautious start. With a million it pays a fifth more than the plain walk. In between it beats both. And when the items of the short list are bunched together it does far better: for 1,000 neighbouring values three quarters of the way along the long list, walking took 751,500 looks, binary search 18,001, and galloping 2,036, because only the first jump was long.

Real programs use this. The sort built into Python, and the one in the V8 engine that runs JavaScript in Node, both merge sorted runs, and switch to galloping when one run keeps winning. You are unlikely to be asked to write it in an interview. Being able to say that it exists, and when it pays, answers the question "what if one list is tiny?" completely.

## Debugging clinic

Each program below was written by somebody who understood the pattern. All of them give the right answer for many inputs, and each has a very small one that breaks it. Look for that input before you read the diagnosis. The searching is the useful part, and there is a method in it: take the shortest list the program accepts, use as few different values as you can, and pay attention to repeats, ties and lists that are used up.

### 1. The duplicate that was needed

Problem 7, with a different way of skipping repeated prices.

```text
sort the prices
for i in 0 .. n - 3:
    if prices[i] == prices[i + 1]: continue
    close in on the pair after i, as before
```

The input is `[4, 4, 5]` with a box price of 13. The only box is (4, 4, 5), and the program finds none. At position 0 it sees that the next price is the same and moves on, meaning to handle this price at its last copy. But at its last copy there is no other 4 to the right, so a box with two 4s can never be found. On the prices of Problem 7 it finds three of the four boxes.

The correct test looks back: `prices[i] == prices[i - 1]`. The *first* copy does the work, with all the others still available as partners, and the later copies are skipped. One sign in the index, plus or minus, separates "do it once" from "do it never". When you skip duplicates, ask which copy does the work, and check that it can still see the rest.

### 2. Three boxes counted as one

Count the pairs of parcels that weigh *exactly* the target.

```text
if pair < target:    left += 1
elif pair > target:  right -= 1
else:                count += 1, left += 1, right -= 1
```

The input is `[4, 4, 4]` with a target of 8. There are three pairs of different parcels, and the program counts 1. When all weights are different it is right, because a match finishes both parcels: neither has another partner with the correct weight. With repeats a match says something else. A group of equal light parcels has met a group of equal heavy ones, and every member of one goes with every member of the other.

So measure both groups and multiply. If the two groups are the same group, because left and right hold equal weights, then everything between them is equal too, and the number of pairs is $s(s-1)/2$ for a group of size $s$.

#### Python
```python
def pairs_totalling(weights, total):
    left, right = 0, len(weights) - 1
    count = 0
    while left < right:
        pair = weights[left] + weights[right]
        if pair < total:
            left += 1
        elif pair > total:
            right -= 1
        elif weights[left] == weights[right]:
            size = right - left + 1
            return count + size * (size - 1) // 2
        else:
            lights = heavies = 1
            while weights[left + 1] == weights[left]:
                left += 1
                lights += 1
            while weights[right - 1] == weights[right]:
                right -= 1
                heavies += 1
            count += lights * heavies
            left += 1
            right -= 1
    return count
```

#### JavaScript
```javascript
function pairsTotalling(weights, total) {
  let left = 0;
  let right = weights.length - 1;
  let count = 0;
  while (left < right) {
    const pair = weights[left] + weights[right];
    if (pair < total) left++;
    else if (pair > total) right--;
    else if (weights[left] === weights[right]) {
      const size = right - left + 1;
      return count + (size * (size - 1)) / 2;
    } else {
      let lights = 1;
      let heavies = 1;
      while (weights[left + 1] === weights[left]) {
        left++;
        lights++;
      }
      while (weights[right - 1] === weights[right]) {
        right--;
        heavies++;
      }
      count += lights * heavies;
      left++;
      right--;
    }
  }
  return count;
}
```

This is also the kind of question where a hash map is easier to get right: count the weights, look up partners, take care with a weight that is its own partner. Two indices win when the list is sorted already and memory matters.

### 3. The reader looks at what the writer has written

The variation "up to a fixed number of copies", but compared with the item `copies` places back in the *log*, not in the kept part.

```text
write = 0
for read in 0 .. n - 1:
    if read < copies or log[read] != log[read - copies]:
        log[write] = log[read]
        write += 1
```

With `copies` equal to 2, `[1, 1, 1, 2, 2]` should stay `[1, 1, 2, 2]` and becomes `[1, 1, 2]`. Follow the last step. The reader is at position 4 and compares its 2 with position 2. Position 2 held a 1 at the start, and the comparison would have been correct then. But the writer has been there since: it put the first 2 into position 2. The reader sees an old position with a new value and concludes that there are already two copies.

With `copies` equal to 1 the bug is invisible, on every input. That is what makes it dangerous: the simple version works, the parameter is added later, and nothing fails until three equal readings are followed by two equal ones of another value. In a loop that writes into the list it reads, each access is to one of two regions, *kept* or *not yet read*. `log[read - copies]` may be in either, and you should never have to wonder which.

### 4. Skipping without looking where you are

Problem 4, with the gaps skipped by inner loops, which looks neater than one step at a time.

```text
while left < right:
    while flags[left] == "-":  left += 1
    while flags[right] == "-": right -= 1
    if flags[left] != flags[right]: return False
    left += 1, right -= 1
return True
```

The input is `"--"`, bunting with every flag missing. The first inner loop walks past the end, and Python raises an `IndexError`. Any string with at least one flag in it is handled correctly, which is why no ordinary test finds this.

In JavaScript the same program returns `true`, and is right for the wrong reason: `flags[2]` is `undefined`, which is not a hyphen, so the loop stops; the other loop walks off the front in the same way; and then `undefined` is found to be equal to `undefined`. A program that survives by comparing nothing with nothing will not survive its next change.

Every inner loop that moves an index needs the outer loop's bound as well: `while left < right and flags[left] == "-"`. Or do as Problem 4 does and move one step per turn of the outer loop, so that the bound is checked in one place only.

### 5. The round that removes nothing

Problem 16 with two regions in place of three: marks at or above the pivot in front, lower marks behind.

```text
while left < right:
    pivot = any item of the range
    move the items >= pivot to the front; write = where they end
    if places <= write: right = write - 1
    else:               left = write
return marks[left]
```

The input is `[5, 5]`. Every item is at or above the pivot, so the front region is the whole range, `right` stays where it is, and the next round starts from exactly the same position. It never ends. With distinct marks the program works, since sooner or later the pivot is one that splits the range. With many equal marks it slows down, and when all the marks left in the range are equal it hangs.

Apply the test from "Every branch must make progress". The quantity that should shrink is the length of the range, and here one branch can leave it as it is. The three-region version always removes at least the pivot itself, because the equal region is never searched again. This is why the middle region is kept apart, even when nobody asked how many singers tie.

### 6. The list that ran out first

Exercise 1: merge a second sorted log into the spare room at the end of the first, from the back.

```text
a = last real item of first, b = last item of second, write = last slot of first
while a >= 0 and b >= 0:
    copy the larger of first[a] and second[b] to first[write]
    step that index and write back
```

Take a first log with no items and one empty slot, and a second log `[1]`. The loop does not run at all, and the slot stays empty. More generally, if the first log runs out before the second, whatever is left of the second never gets copied.

What makes this one easy to miss is that the *other* ending needs nothing. If the second log runs out, the rest of the first is already in place. So the loop is right for half of all inputs, and the half you try first may be that one. The condition should be `while b >= 0`, with the comparison made only if `a >= 0`. For every loop over two lists, run it once with each list empty.

### Checks that need no second program

A brute force on small random lists would catch all six. But some tests cost even less, since they only ask the function to agree with itself after a harmless change.

| Do this to the input | The answer should |
| --- | --- |
| Add 5 to every weight and 10 to the limit | Rise by 10, or stay "none" |
| Add a parcel heavier than the limit | Not change |
| Reverse the bunting, the row of poles, the cork landscape or the deck | Not change |
| Swap steel and brass shims | Miss by the same amount |
| Give every singer the same extra marks | Rise by that much, with as many admitted |
| Write the whole troupe down twice, for a gap above 0 | Be four times as many pairs |
| Run an in-place clean-up a second time on its own result | Not change |

The third row is the best value for the effort. A closing-in loop is written with two branches that ought to be mirror images, and one of them is usually typed with less attention than the other. Reversing the input makes the two change places. If the poles give 60 in one direction and 42 in the other, you know there is a fault, and you know that it is in one of two lines.

### Common slips

- Using `left <= right` when a pair needs two different items. With `<=`, the last step pairs an item with itself.
- Sorting first and then returning positions, which no longer match the original list. If the caller wants positions, sort pairs of `(value, original position)`, or use a hash map instead.
- Moving both indices after a match when only one of them has been ruled out. In Problem 1, a fitting pair finishes the left item but says nothing about the right one, which may still pair with a heavier left item.
- In the three-bins problem, moving `mid` after swapping with `high`. The incoming item has not been looked at yet. The smallest list that shows it is 1, 2, 0.
- In JavaScript, sorting numbers without a comparison function.
- Choosing the front as the starting end when items move to the right.
- Reading a value after the index has moved. In a line such as `left += 1` followed by a use of `items[left]`, decide which item you meant.

## Which pattern is it?

Here are twelve requests as they might reach you, before anybody has named a pattern. Five of them are for two indices in some form. The other seven use the same vocabulary, pairs, ends, sorted lists, and belong elsewhere. Decide before reading the answer, and say what decided it.

**The postal tube.** *A bookseller has 40,000 books listed in order of weight. A postal tube takes two books and must weigh exactly 900 grams to get the cheap rate. Is there such a pair?*

Two indices, closing in. The list is sorted by the very quantity that is added up, one pair is enough, and too light or too heavy each point to one move.

**The same tube, another list.** *Now the books are in catalogue order, and the answer must be the two catalogue numbers.*

A hash map, Chapter 3, Hash Lookups. You could sort pairs of weight and number and close in, and that is a respectable answer in $O(n \log n)$. But "exactly" allows a lookup, so one pass with a map does it in $O(n)$. If the question were "at most 900 grams, as heavy as possible", a map could not help, and sorting would be right.

**The roofers.** *A street's houses have different heights. For each house, find the next one along that is taller.*

A stack, Chapter 7, Stacks. It speaks of pairs of positions, but it wants one partner for *every* house, and a house may have to wait for a long time while later ones are settled. A single index cannot remember all the houses that are waiting. A stack can.

**Two guest lists.** *The bride's family and the groom's family each keep a guest list sorted by surname. Who is on one list but not on the other?*

One index per list. If the names match, step past both. If not, the earlier name cannot turn up later in the other list, so report it and step past it. When one list ends, everybody left on the other is reported, and forgetting that is the sixth fault in the clinic.

**The closest readings.** *A lab has 10,000 measurements in no order. What is the smallest difference between any two of them?*

Sort, then compare each value with its neighbour. That is all. The two closest values must be next to each other in sorted order, because anything between them would be closer still. It is a pair problem, but only $n - 1$ pairs can matter, and one index is enough. Look for this simplification before you reach for a second index.

**The museum's quiet spell.** *A museum counts visitors each day, sometimes 0. Find the shortest run of consecutive days with at least 1,000 visitors in total.*

A sliding window, Chapter 2, Sliding Windows. There are two indices in the code, both moving forwards, so the two chapters touch here. What tells them apart is what lies *between* the indices. In a window, everything in between counts. In this chapter's pairs, only the two items under the indices do.

**The log with blank lines.** *A log file of 80 gigabytes is a third blank lines. Remove them, on a machine with little memory and no room for a second copy on the disk.*

Reader and writer, on the file itself. Keep a read position and a write position, copy each line that is not blank to the write position, and cut the file at the end. The rule looks at one line at a time, so order is kept and nothing has to be sorted. The only thing to add in practice is caution: if the machine stops halfway, the file is half old and half new.

**The two teams.** *Thirty people want to split into two teams for a tug of war, with total weights as equal as possible.*

Dynamic programming over totals, Chapter 13. The word "two" is a decoy. It asks for two *groups*, not two items, and there are half a billion ways to form them. Sorting the people and handing them out from both ends in turn gives a decent split, and nothing you can prove.

**The forwarding addresses.** *Each of 5,000 old customer records says "see record number so-and-so" or holds an address. Starting from one record, does the chain ever go round in circles? There is no memory to mark records as visited.*

Two indices at different speeds, Chapter 9, Linked Lists. One takes one step, the other two. If the chain ends, the fast one finds the end; if it loops, the fast one catches the slow one. "No memory to mark" is the giveaway, since with memory a set of visited records is simpler.

**The temperature band.** *Ten million readings are stored in sorted order. How many lie between 20 and 30 degrees?*

Binary search, Chapter 6, Binary Search: find the first reading at or above 20 and the first above 30, and subtract. About 48 looks. Two indices from the ends would also find the band, in up to ten million steps. When the list is sorted and the question asks about *values* and not about combinations of items, search. If the question came with 1,000 bands, sorted, one index per boundary sweeping once through the list would be worth considering, and so would the galloping search of the last section.

**The glaze.** *A potter has 3,000 packets of powder of various weights. Three of them, of any kind, should make up exactly 250 grams. Which three?*

Sort, fix one, close in on the other two, as with the cakes: about $3000^2 / 2 = 4.5$ million steps in place of 4.5 *billion* triples. The size of the list is a hint as well. When a problem about triples allows a few thousand items, $O(n^2)$ is what its author has in mind.

**The dry-stone wall.** *Stones lie in a row. Each day a mason takes one from the left end or the right end. A stone fetches its weight multiplied by the number of the day on which it is taken. In what order should she take them to earn the most?*

A table over ranges, Chapter 13. It speaks of a row and its two ends, and a rule such as "take the lighter end first" comes to mind at once. But try the fourth question from "Finding the rule". Taking the lighter stone uncovers another, perhaps very heavy, which would then be better left for later. For the stones 4, 9, 1, 5, taking the lighter end each time gives 4, 5, 1, 9 and earns $4 + 10 + 3 + 36 = 53$. Beginning with the *heavier* end gives 5, 1, 4, 9 and earns $5 + 2 + 12 + 36 = 55$, because it frees the 1 to be sold on the second day. No comparison of the two ends can know that.

Four questions sort out nearly all of these. Keep them in this order.

| Ask | If the answer is | Then think of |
| --- | --- | --- |
| Do the items between the two positions count? | Yes | A window or running totals, Chapters 2 and 4 |
| Is one answer wanted, or one for every item? | One for every item | A stack, a search, or two trailing indices as in Problem 8 |
| Is the condition an exact match or a threshold? | Exact, list unsorted, positions wanted | A hash map, Chapter 3 |
| Can one comparison finish an item for good? | No | A table, or a search over choices, Chapters 12 and 13 |

If you get through all four without leaving, you have a two-index problem, and the answer to the last question is your rule.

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

**What if parcels keep arriving?** Two indices need the finished list, so each new parcel would mean another walk. If questions and arrivals alternate, keep the parcels in a balanced search tree or a sorted list, and for each new parcel search for its best partner among those already there. That is $O(\log n)$ for the search, and the best pair so far can only be replaced by one that contains the newcomer.

**Can it be done by several machines?** The walk is a chain in which each step depends on the last, so it does not split neatly. The grid of Figure 1 does. Cut the list of left parcels into blocks, find by one binary search where each block's right index should start, and let every machine walk its own part of the staircase.

## Two mock interviews

Both conversations are invented. The remarks in italics are what the interviewer might be thinking.

### The first: the nearest tuning forks

**Interviewer:** A piano tuner has a case of tuning forks, sorted by pitch. Given the pitch of a string, she wants the `k` forks nearest to it. How would you find them?

**Candidate:** What are the pitches, whole numbers or fractions? And in what order should I return the forks?

**Interviewer:** Whole numbers of hertz. Return them in ascending order of pitch.

**Candidate:** If two forks are equally near and only one fits into the `k`, which do I take?

**Interviewer:** What would you suggest?

**Candidate:** The lower one, so that the result is always the same. It is an arbitrary choice, and I'll note it in the function's description.

*A tie rule, settled before any code, and the candidate knows that it is arbitrary. Good.*

**Candidate:** An example. Forks at 400, 410, 424, 436, 440, 452 and 466, a string at 438, and `k = 3`. The distances are 38, 28, 14, 2, 2, 14 and 28. So 436 and 440, and then 424 and 452 tie at 14, and I take the lower: 424, 436, 440.

The simple solution: sort all forks by distance from the string, take the first `k`, sort those by pitch. $O(n \log n)$. It ignores the fact that the case is already sorted.

**Interviewer:** So use that.

**Candidate:** The answer is always a run of neighbouring forks. If I took a fork and left out one that lies between it and the string, I would have passed over a nearer one. So I need to find where the run starts and ends. I could close in from both ends: compare the first and last fork, drop the one that is further away, and stop when `k` are left. That is right, because the furthest of all the forks is always at one of the ends. It takes $n - k$ steps.

**Interviewer:** Is that good?

**Candidate:** If `k` is close to `n`, very good. If the tuner has ten thousand forks and wants three, it is a waste. Then I would go the other way: find the place where 438 would be inserted, by binary search, and open out from there. One index just below, one just above, and at each step take the nearer of the two. That is $O(\log n + k)$.

*Two methods with the direction reversed, and a clear statement of when each is better. The key fact, that the answer is one unbroken run, was proved in one sentence without prompting.*

**Interviewer:** Write the second.

### Python
```python
from bisect import bisect_left


def nearest_forks(forks, pitch, k):
    right = bisect_left(forks, pitch)
    left = right - 1
    for _ in range(min(k, len(forks))):
        if right == len(forks) or (left >= 0 and pitch - forks[left] <= forks[right] - pitch):
            left -= 1
        else:
            right += 1
    return forks[left + 1:right]
```

### JavaScript
```javascript
function nearestForks(forks, pitch, k) {
  let right = 0;
  let end = forks.length;
  while (right < end) {
    const middle = Math.floor((right + end) / 2);
    if (forks[middle] < pitch) right = middle + 1;
    else end = middle;
  }
  let left = right - 1;
  for (let taken = 0; taken < Math.min(k, forks.length); taken++) {
    if (right === forks.length || (left >= 0 && pitch - forks[left] <= forks[right] - pitch)) left--;
    else right++;
  }
  return forks.slice(left + 1, right);
}
```

**Candidate:** `left` and `right` are the next forks to consider on each side, and everything strictly between them has been taken. Let me check the `if`. If there is nothing left on the right, take from the left. Otherwise, if there is something on the left and it is at least as near, take it; the "at least" is the tie rule. Otherwise take from the right. I limit the number of rounds to the number of forks, so I never run out on both sides at once.

Now the example. The insertion place of 438 is position 4, so `right` is 4 and `left` is 3. Distances 2 and 2, a tie, take 436. Now 424 against 440, 14 against 2, take 440. Now 424 against 452, 14 each, take 424. `left` is 1 and `right` is 5, and the slice from 2 to 5 is 424, 436, 440. Good.

*Checked against the example, with the tie included on purpose. The meaning of the two indices was stated before the test.*

**Interviewer:** Now suppose this is not a case of forks but a hundred million sorted readings, and `k` is fifty million.

**Candidate:** Then the `k` in $O(\log n + k)$ is the problem. If I have to return fifty million readings I can't avoid touching them. But if a pair of positions is enough, "from here to there", then all I need is the *start* of the run, and there are only $n - k + 1$ possible starts. Can I search for it?

For a start `s`, compare the fork at `s` with the one at `s + k`, the first one *not* in the run. If the first is further from the string than the second, the run should slide right: give up `s`, gain `s + k`. If not, sliding right by one is no improvement.

**Interviewer:** And is it safe to use that in a binary search?

**Candidate:** It has to change from yes to no only once as `s` grows. `pitch - forks[s]` gets smaller as `s` grows, and `forks[s + k] - pitch` gets larger. So "the first is greater than the second" is true for a while and then false for good. Yes.

*The interviewer's question was the whole point of the follow-up, and it got a real answer: two quantities, one falling, one rising, so they cross once.*

### Python
```python
def fork_window(forks, pitch, k):
    low, high = 0, len(forks) - k
    while low < high:
        middle = (low + high) // 2
        if pitch - forks[middle] > forks[middle + k] - pitch:
            low = middle + 1
        else:
            high = middle
    return low
```

### JavaScript
```javascript
function forkWindow(forks, pitch, k) {
  let low = 0;
  let high = forks.length - k;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (pitch - forks[middle] > forks[middle + k] - pitch) low = middle + 1;
    else high = middle;
  }
  return low;
}
```

**Interviewer:** Why don't you take absolute values? If the string is lower than all the forks, `pitch - forks[middle]` is negative.

**Candidate:** Then `forks[middle + k] - pitch` is positive, and the comparison is false, so we stay at the left, which is right. If the string is above all the forks, the first is positive and the second negative or zero, true, so we go right. With absolute values it would go wrong when there are equal pitches: two distances that are the same on the same side would look like a tie, and the search would stop too early.

**Interviewer:** Give me an example of that.

**Candidate:** Forks 1, 1, 2, 2, 2, 2, 2, 3 and 3, a string at 3, and `k` of 3. The right run is 2, 3, 3, starting at 6. In the middle there are places where both `forks[s]` and `forks[s + 3]` are 2, at a distance of 1. With absolute values that's a tie, "don't slide", and we'd move left for good. With signs it is 1 against −1, and we slide on.

*An excellent finish. The candidate knew not only that the signs matter but which input shows it. Clear hire.*

### The second: two stalls at the street fair

**Interviewer:** A street fair has a row of stalls, one metre apart, each with a rating. A visitor has time for two. The score of a visit is the sum of the two ratings, minus the distance between the stalls. Find the best score.

**Candidate:** So a pair of items with the best total. I close in from both ends. If the left rating is lower, drop the left, otherwise the right.

```text
left = 0, right = n - 1
while left < right:
    best = max(best, r[left] + r[right] - (right - left))
    if r[left] < r[right]: left += 1
    else:                  right -= 1
```

*Quick, and fluent. But "a pair" was the only thing taken from the statement, and no reason was given for either move.*

**Interviewer:** Why is it safe to drop the lower one?

**Candidate:** Because a low rating can't be part of the best pair.

**Interviewer:** Is that so?

**Candidate:** Well, the closer together they are, the smaller the distance, so moving inwards always... hmm. Let me try some numbers. Ratings 5, 9, 1, 5. The ends give 10 − 3 = 7. They are equal, so I drop the right. Then 5 and 1 give 4, drop the 1, then 5 and 9 give 13. The best is 13. That works.

**Interviewer:** Try it from the other side.

**Candidate:** You mean 5, 1, 9, 5. The ends give 7 again. I drop the right 5, and I've lost it. Then 5 and 9 give 12, drop the 5, then 1 and 9 give 9. I return 12. But 9 and 5, next to each other, give 13. So it is wrong. I could drop the left one on a tie, but then the first example would break.

*The interviewer pointed at the mirror image, which is a strong hint. The candidate used it well, and saw at once that changing the tie rule only moves the problem.*

**Interviewer:** What does that tell you?

**Candidate:** That the lower of the two was not finished. Let me ask properly what a stall could still do. Take the left one, rating 5, with the right end. Another partner would be nearer, and might be better rated. Both of those can improve the score. So I can never say that it has met its best partner. With the poles, I mean with a problem where the shorter one caps the height, moving in made one thing worse and couldn't improve the other. Here moving in can improve both. So closing in doesn't apply, for either end.

*This is the turning point. Up to here the candidate was adjusting a loop. Now they have asked what a move would rule out, found that it rules out nothing, and dropped the method. Many people spend the remaining half hour on tie rules.*

**Interviewer:** So, where to?

**Candidate:** The slow way is all pairs, $n^2$. Let me write the score as a formula. For stalls `i` before `j` it is `r[i] + r[j] - (j - i)`. I can group that: `(r[i] + i) + (r[j] - j)`. The first part depends only on `i`, the second only on `j`.

So for a fixed right stall `j`, the best left stall is the one with the largest `r[i] + i` among those before it. I don't have to search for it each time. I can keep the best one seen so far as `j` moves along.

**Interviewer:** Is that still two indices?

**Candidate:** I think so, of the kind where both move forwards. `second` visits every stall. `first` stays at the best partner so far, and jumps forward to `second` when that stall would be a better left partner from then on.

### Python
```python
def best_two_stalls(ratings):
    if len(ratings) < 2:
        return None
    first = 0
    best = float("-inf")
    for second in range(1, len(ratings)):
        best = max(best, ratings[first] + ratings[second] - (second - first))
        if ratings[second] >= ratings[first] - (second - first):
            first = second
    return best
```

### JavaScript
```javascript
function bestTwoStalls(ratings) {
  if (ratings.length < 2) return null;
  let first = 0;
  let best = -Infinity;
  for (let second = 1; second < ratings.length; second++) {
    best = Math.max(best, ratings[first] + ratings[second] - (second - first));
    if (ratings[second] >= ratings[first] - (second - first)) first = second;
  }
  return best;
}
```

The comparison is `r[second] >= r[first] - (second - first)`. That is the same as comparing `r + position` for the two. I read it as: the old favourite loses a point for each metre I walk away from it, and when the stall I'm standing at is as good as what remains, it takes over.

*Rewriting the score so that each half depends on one position is the key idea, and the candidate found it by writing the formula down. The explanation in terms of a favourite that fades is a good sign that the algebra is understood.*

**Interviewer:** Run it on your failing case.

**Candidate:** 5, 1, 9, 5. `first` is 0. Stall 1: 5 + 1 − 1 = 5; the old one is worth 4 now, more than 1, so it stays. Stall 2: 5 + 9 − 2 = 12; the old one is worth 3, and 9 beats it, so `first` is 2. Stall 3: 9 + 5 − 1 = 13. Best is 13. And the other way round, 5, 9, 1, 5: 13 at the first step, `first` moves to 1, then 9 + 1 − 1 = 9, then 9 + 5 − 2 = 12. Best 13.

And I'd like to test it against all pairs on random rows, since my first idea looked right as well.

**Interviewer:** What if the stalls are not one metre apart?

**Candidate:** Then I'm given positions `x`, and the score splits into `r[i] + x[i]` and `r[j] - x[j]`. The same loop. If the penalty were something that doesn't split, like the square of the distance, this trick would be gone.

**Interviewer:** And with fewer than two stalls?

**Candidate:** No pair, so I return nothing. I start the best at minus infinity and not at 0, because with low ratings and long distances the best score can be negative.

*The opening showed a memorised pattern applied to the wrong problem. The rest showed somebody who can discard an idea for a stated reason and derive another. Notes might read: "went straight to code; needed one hint; then precise about why the first approach cannot work; correct linear solution, tested on own counterexample". A yes, with a remark to slow down at the start.*

### What the two have in common

In both conversations the deciding moment was the same question: what does this move rule out? The first candidate answered it before writing. The second answered it after a counterexample. If you take one habit from this chapter into an interview, say that sentence aloud for each branch of the loop, before you write the branch.

## Notes on Python and JavaScript

**Reading outside the list.** This pattern lives at the edges of lists, and the two languages misbehave there in different ways. In Python, `items[-1]` is the last item, so an index that has walked off the front reads from the back and carries on with a believable value. Reading past the end raises an error. In JavaScript both give `undefined`, and `undefined + 3 > 20` is false. In the loop of Problem 1, "false" means "it fits". Check the bound first in every condition, `right >= 0 and items[right] == …`, since both languages stop evaluating at the first false part.

**A missing semicolon.** JavaScript joins a line that starts with `[` to the line before it, unless a semicolon separates them. These two lines swap nothing:

```text
const last = items[right]
[items[left], items[right]] = [items[right], items[left]]
```

The engine reads `items[right][…, …] = …`, and sets a property on a number. In ordinary scripts it is silently ignored, and in modules and strict code it is a `TypeError`. If you leave out semicolons, begin such lines with one.

**Swaps that depend on themselves.** Python evaluates the right side first and then assigns from left to right. In `a[i], a[a[i]] = a[a[i]], a[i]` the first assignment changes `a[i]`, which the second then uses to find its place. For `a = [1, 0]` and `i = 0` the line leaves the list as it was. Put the inner index into a variable before swapping.

**Removing while looping.** `for x in log: if x == 9: log.remove(x)` turns `[9, 9, 9]` into `[9]`: each removal shifts the rest to the left, and the loop steps over the item that moved into the gap. `splice` inside `for…of` does the same in JavaScript. It is also $O(n^2)$. The writer index exists to avoid both faults.

**Changing the caller's list.** `del log[write:]` and `log.length = write` shorten the list that the caller holds. `log = log[:write]` makes a new one and leaves the caller's as it was, with a tail of leftovers. The same goes for sorting: `sorted(x)` and `toSorted()` make a copy, `x.sort()` does not. An in-place function should say so in its name or description, and one that sorts for its own convenience should sort a copy, as those of Problems 7, 9 and 15 do.

**Loops that cannot be steered.** In Python, assigning to `i` inside `for i in range(n)` has no effect on the next turn. When an index has to skip, use `while`.

**Text.** Strings in both languages cannot be changed in place, so "in place" problems on text need a list of characters. And one visible character may be several items. A musical clef is one character in Python and two in JavaScript, so a mirror check by index finds that a single clef differs from itself reversed; `[...text]` splits it correctly. An accented letter may be stored as a letter and a separate accent, and then both languages see two. If the text comes from people, ask what counts as a character.

**`null` in comparisons.** `Math.max(null, -5)` is 0 in JavaScript, because `null` counts as 0. If the best so far starts as `null`, test for it explicitly, as the listings do, or start from `-Infinity`. In Python the same mistake is loud: comparing `None` with a number is a `TypeError`.

## Try it

Seventeen problems, each with a hint and a worked solution. The first seven use the shapes as they stand. From the eighth on, something has to be added: a list that is never stored, a walk from the wrong end, an argument for a greedy step.

**1. Merge two sorted logs.** Two branches of a library each keep a sorted list of returned book numbers. The first list has spare room at its end, exactly as many empty places as the second list is long. Merge the second into the first, in place, so that the first is sorted.

*Hint:* the empty space is at the end, so fill from the end.

*Solution:* put one index on the last real item of each list and a writer on the very last slot. Copy the larger of the two items to the writer, and step that list's index and the writer back. When the second list runs out, stop: the rest of the first list is already in place. The writer is always ahead of the first list's index, so it never overwrites an unread item. It takes $O(m + n)$ time and no extra space.

**2. Sorted squares.** A thermostat logs how far each hour was from the target temperature, sorted, for example `[-7, -3, 0, 2, 5]`. Produce the squares of these numbers in sorted order.

*Hint:* the largest square is at one of the two ends.

*Solution:* close in from both ends and fill a new list from the back. (The squares fall and then rise, the second kind of list in "Variations".) At each step, compare the squares at `left` and `right`, write the larger at the back, and move that index. `[-7, -3, 0, 2, 5]` gives `[0, 4, 9, 25, 49]` in $O(n)$, instead of $O(n \log n)$ for squaring and sorting.

**3. Close the gaps on a shelf.** A library shelf is a list of slots, each holding a book or empty. Slide the books to the left, keeping their order, with the empty slots at the right.

*Hint:* the rule for keeping looks at one slot at a time.

*Solution:* the writer copies each book forwards, then every slot from `write` onwards is set to empty. Order is kept, and the time is $O(n)$.

**4. Boxes under a budget.** Count the triples of cakes whose total is at most the box price.

*Hint:* combine Problem 2 and Problem 7.

*Solution:* sort, fix the cheapest cake `i`, and close in on the rest with a budget of `box_price - prices[i]`, adding `right - left` whenever a pair fits. It runs in $O(n^2)$.

**5. Members of both branches.** Two sorted lists hold the card numbers of members at two library branches. List the numbers that appear in both.

*Hint:* one index per list; move the one pointing at the smaller number.

*Solution:* if the two numbers match, record it and move both indices; if not, the smaller number cannot appear in the other list later, because that list only grows from here, so move its index. The time is $O(m + n)$.

**6. The key that sticks.** A keyboard sometimes repeats a letter when its key sticks. Somebody meant to type one word and another appeared. Could sticking keys explain it? "aannna" can come from "anna". "ana" cannot, because a sticking key only adds letters.

*Hint:* one index per word. When the letters differ, what may the extra letter be?

*Solution:* walk along what was typed. If the letter is the next one meant, step both indices. If not, it is only acceptable as a repeat, which means it equals the letter typed just before it. At the end, all the letters meant must have been used. The order of the two tests matters: in "beet" the second `e` is meant, and must be matched before it is excused as a repeat. The cost is $O(n)$.

### Python
```python
def stuck_key(meant, typed):
    m = 0
    for t, key in enumerate(typed):
        if m < len(meant) and key == meant[m]:
            m += 1
        elif t == 0 or key != typed[t - 1]:
            return False
    return m == len(meant)
```

### JavaScript
```javascript
function stuckKey(meant, typed) {
  let m = 0;
  for (let t = 0; t < typed.length; t++) {
    if (m < meant.length && typed[t] === meant[m]) m++;
    else if (t === 0 || typed[t] !== typed[t - 1]) return false;
  }
  return m === meant.length;
}
```

**7. Totals in a band.** How many pairs of parcels have a total between `low` and `high`, both included?

*Hint:* you have a function that counts pairs up to a limit.

*Solution:* `pairs_that_fit(weights, high) - pairs_that_fit(weights, low - 1)`, for whole-number weights. For the six parcels of Problem 1 and a band from 14 to 20, that is 8 − 2 = 6. A band is the difference of two thresholds, and a threshold is what two indices are good at. Trying to handle both ends of the band in one loop is possible, with two right-hand indices, and much easier to get wrong.

**8. Two square quilts.** A quilter has a number of square patches, all the same size, and wants to use every one of them in exactly two square quilts. Which pairs of sizes are possible? With 65 patches she can make sizes 1 and 8, or 4 and 7. With 325 there are three ways.

*Hint:* the list of squares is sorted, and you never need to write it down.

*Solution:* the smaller side starts at 1 and the larger at the whole-number square root of the number of patches. If the two squares together are too few, the small side grows; if too many, the large side shrinks; if exact, record it and move both. That takes about $\sqrt{n}$ steps and no memory: closing in needs a sorted list only in the sense that item `i` can be worked out when asked for. The loop condition is `<=`, since two quilts of the same size are allowed.

### Python
```python
from math import isqrt


def square_quilts(patches):
    small, large = 1, isqrt(patches)
    found = []
    while small <= large:
        used = small * small + large * large
        if used < patches:
            small += 1
        elif used > patches:
            large -= 1
        else:
            found.append((small, large))
            small += 1
            large -= 1
    return found
```

### JavaScript
```javascript
function squareQuilts(patches) {
  let small = 1;
  let large = Math.floor(Math.sqrt(patches));
  const found = [];
  while (small <= large) {
    const used = small * small + large * large;
    if (used < patches) small++;
    else if (used > patches) large--;
    else {
      found.push([small, large]);
      small++;
      large--;
    }
  }
  return found;
}
```

In JavaScript `Math.sqrt` works in floating point, which is exact for squares up to $2^{53}$. For larger numbers, check the square root by multiplying it out.

**9. Two labels, one delete key.** Two clerks each type a label. `<` stands for the delete key, which removes the letter before it, or does nothing if there is none. Do the two labels end up the same? "SOW<UP" and "SOX<UP" both give SOUP. Use no extra memory.

*Hint:* reading from the left, you cannot know whether a letter will survive. From which side can you?

*Solution:* from the right. A delete key affects only what comes before it, so when you walk backwards you have already seen every key that could remove the letter you are at. Keep a count of deletes still to be used. Meeting `<` raises it, meeting a letter lowers it, and a letter met when the count is 0 survives. Find the last surviving letter of each label, compare, and continue. Both labels must run out together. Building the two results first takes the same $O(n)$ time and is simpler, but needs $O(n)$ memory.

### Python
```python
def same_label(first, second):
    def previous(keys, at):
        deletes = 0
        while at >= 0 and (deletes > 0 or keys[at] == "<"):
            deletes += 1 if keys[at] == "<" else -1
            at -= 1
        return at

    a, b = len(first) - 1, len(second) - 1
    while True:
        a, b = previous(first, a), previous(second, b)
        if a < 0 or b < 0:
            return a < 0 and b < 0
        if first[a] != second[b]:
            return False
        a -= 1
        b -= 1
```

### JavaScript
```javascript
function sameLabel(first, second) {
  function previous(keys, start) {
    let at = start;
    let deletes = 0;
    while (at >= 0 && (deletes > 0 || keys[at] === "<")) {
      deletes += keys[at] === "<" ? 1 : -1;
      at--;
    }
    return at;
  }

  let a = first.length - 1;
  let b = second.length - 1;
  while (true) {
    a = previous(first, a);
    b = previous(second, b);
    if (a < 0 || b < 0) return a < 0 && b < 0;
    if (first[a] !== second[b]) return false;
    a--;
    b--;
  }
}
```

**10. Left hand, right hand.** At a long table with seats numbered from 0, left-handed guests should sit at the even numbers and right-handed ones at the odd, so that no elbows clash. Half the guests are left-handed, or one more than half when the number is odd. Rearrange them in place with as few swaps as possible.

*Hint:* two indices, each of which only ever visits half the seats.

*Solution:* one index walks the even seats until it finds a right-hander, the other walks the odd seats until it finds a left-hander. Those two are each in the other's place, so one swap puts both right. Each swap seats two people for good, and no swap can do more, so the number is the smallest possible. The numbers of misplaced guests on the two sides are always equal, which is why neither index can run out while the other is still holding somebody.

### Python
```python
def alternate_hands(seats):
    left_at, right_at = 0, 1
    while left_at < len(seats) and right_at < len(seats):
        if seats[left_at] == "L":
            left_at += 2
        elif seats[right_at] == "R":
            right_at += 2
        else:
            seats[left_at], seats[right_at] = seats[right_at], seats[left_at]
    return seats
```

### JavaScript
```javascript
function alternateHands(seats) {
  let leftAt = 0;
  let rightAt = 1;
  while (leftAt < seats.length && rightAt < seats.length) {
    if (seats[leftAt] === "L") leftAt += 2;
    else if (seats[rightAt] === "R") rightAt += 2;
    else [seats[leftAt], seats[rightAt]] = [seats[rightAt], seats[leftAt]];
  }
  return seats;
}
```

**11. The longest mirrored stretch.** A frieze of coloured tiles runs along a wall. Find the longest stretch that reads the same in both directions. In `RGBBGYGBBR` it is `BBGYGBB`, seven tiles.

*Hint:* a mirrored stretch has a centre. How many places can a centre be?

*Solution:* a centre is either a tile or the join between two tiles, so there are $2n - 1$ of them. From each, open out for as long as the two sides agree. Counting the centres as 0, 1, 2 and so on, centre `c` starts with `left = c // 2` and `right = (c + 1) // 2`, which gives one tile for even `c` and two neighbours for odd. The worst case is $O(n^2)$, for a frieze of a single colour. On a frieze with some variety most centres stop after a step or two. A cleverer method reuses what the mirror image already found, and does it in $O(n)$; it is worth knowing that it exists.

### Python
```python
def mirrored_stretch(tiles):
    start, length = 0, 0
    for centre in range(2 * len(tiles) - 1):
        left, right = centre // 2, (centre + 1) // 2
        while left >= 0 and right < len(tiles) and tiles[left] == tiles[right]:
            left -= 1
            right += 1
        if right - left - 1 > length:
            start, length = left + 1, right - left - 1
    return start, length
```

### JavaScript
```javascript
function mirroredStretch(tiles) {
  let start = 0;
  let length = 0;
  for (let centre = 0; centre < 2 * tiles.length - 1; centre++) {
    let left = Math.floor(centre / 2);
    let right = Math.floor((centre + 1) / 2);
    while (left >= 0 && right < tiles.length && tiles[left] === tiles[right]) {
      left--;
      right++;
    }
    if (right - left - 1 > length) {
      start = left + 1;
      length = right - left - 1;
    }
  }
  return [start, length];
}
```

**12. The part of the shelf that needs tidying.** The numbers on a shelf should ascend, and somebody has mixed up a stretch in the middle. What is the shortest stretch that, once sorted, puts the whole shelf in order? For `[1, 2, 6, 4, 3, 5, 7, 8]` it is positions 2 to 5.

*Hint:* a book is out of place if something larger stands before it, or something smaller after it.

*Solution:* walk from the left with the highest number so far. Every book lower than that is out of place, and the last such book is where the stretch must end. Walk from the right with the lowest number so far, and the last book higher than that is where it begins. Both walks fit in one loop, with a mirrored index. It is easy to stop too early here: the first place where the order breaks is not the start of the stretch. In the example the order breaks at the 4, but the 6 before it has to move too.

### Python
```python
def untidy_stretch(shelf):
    if not shelf:
        return None
    end, highest = -1, shelf[0]
    start, lowest = 0, shelf[-1]
    for i, number in enumerate(shelf):
        if number < highest:
            end = i
        highest = max(highest, number)
        mirror = len(shelf) - 1 - i
        if shelf[mirror] > lowest:
            start = mirror
        lowest = min(lowest, shelf[mirror])
    return None if end < 0 else (start, end)
```

### JavaScript
```javascript
function untidyStretch(shelf) {
  if (shelf.length === 0) return null;
  let end = -1;
  let highest = shelf[0];
  let start = 0;
  let lowest = shelf[shelf.length - 1];
  for (let i = 0; i < shelf.length; i++) {
    if (shelf[i] < highest) end = i;
    highest = Math.max(highest, shelf[i]);
    const mirror = shelf.length - 1 - i;
    if (shelf[mirror] > lowest) start = mirror;
    lowest = Math.min(lowest, shelf[mirror]);
  }
  return end < 0 ? null : [start, end];
}
```

**13. Beads off both ends.** Beads of several colours are threaded on a string. If the two ends have the same colour, you may slide off any number of beads of that colour from each end, at least one from each. Repeat as long as you like. How few beads can be left? From `RGGBGRR` one bead remains.

*Hint:* is there ever a reason to leave a bead of the end colour behind?

*Solution:* no. A bead of that colour left at an end can only go with the same colour at the other end, which you could have had now. So take both runs completely, as long as the two ends are different beads of one colour. The inner loops need care: the left one may run through everything, when a single colour is left, and then the answer is 0; and a single bead is not two ends, so `R` on its own stays.

### Python
```python
def beads_left(beads):
    left, right = 0, len(beads) - 1
    while left < right and beads[left] == beads[right]:
        colour = beads[left]
        while left <= right and beads[left] == colour:
            left += 1
        while right > left and beads[right] == colour:
            right -= 1
    return right - left + 1
```

### JavaScript
```javascript
function beadsLeft(beads) {
  let left = 0;
  let right = beads.length - 1;
  while (left < right && beads[left] === beads[right]) {
    const colour = beads[left];
    while (left <= right && beads[left] === colour) left++;
    while (right > left && beads[right] === colour) right--;
  }
  return right - left + 1;
}
```

**14. A box near the price.** For the bakery of Problem 7, find the total of three different cakes that comes closest to a price. With cakes at 4, 2, 7, 9 and 15 and a price of 17, the closest is 18.

*Hint:* Problem 7 with the recording of Problem 10.

*Solution:* sort, fix the cheapest cake, and close in on the other two. Record every total looked at if it is closer than the best so far, and move as before: up if the total is too small, down if too large. An exact match ends the search. Skipping equal prices saves time and is no longer needed for correctness, because recording the same total twice does no harm. $O(n^2)$.

### Python
```python
def nearest_box(prices, budget):
    prices = sorted(prices)
    best = None
    for i in range(len(prices) - 2):
        left, right = i + 1, len(prices) - 1
        while left < right:
            total = prices[i] + prices[left] + prices[right]
            if best is None or abs(total - budget) < abs(best - budget):
                best = total
            if total < budget:
                left += 1
            elif total > budget:
                right -= 1
            else:
                return budget
    return best
```

### JavaScript
```javascript
function nearestBox(prices, budget) {
  const sorted = [...prices].sort((a, b) => a - b);
  let best = null;
  for (let i = 0; i < sorted.length - 2; i++) {
    let left = i + 1;
    let right = sorted.length - 1;
    while (left < right) {
      const total = sorted[i] + sorted[left] + sorted[right];
      if (best === null || Math.abs(total - budget) < Math.abs(best - budget)) best = total;
      if (total < budget) left++;
      else if (total > budget) right--;
      else return budget;
    }
  }
  return best;
}
```

**15. The wage bill from two compressed rotas.** A farm notes its staff as runs of days: 3 days with 2 people, then 4 days with 5. The daily wage is noted in the same way: 5 days at £90, then 2 days at £120. What is the total wage bill? The runs may cover thousands of years of days, so do not write the days out.

*Hint:* one index per list. How far can you go before something changes?

*Solution:* the shorter of the two runs in progress decides. For that many days both numbers are constant, so add days × people × rate, use up that many days of both runs, and step past whichever is finished, or both. Here that is $3 \cdot 2 \cdot 90 + 2 \cdot 5 \cdot 90 + 2 \cdot 5 \cdot 120 = 2{,}640$ pounds. The cost depends on the number of runs and not on the number of days.

### Python
```python
def wage_bill(staff, rates):
    s = r = 0
    staff_used = rates_used = 0
    total = 0
    while s < len(staff) and r < len(rates):
        staff_days, people = staff[s]
        rate_days, rate = rates[r]
        days = min(staff_days - staff_used, rate_days - rates_used)
        total += days * people * rate
        staff_used += days
        rates_used += days
        if staff_used == staff_days:
            s, staff_used = s + 1, 0
        if rates_used == rate_days:
            r, rates_used = r + 1, 0
    return total
```

### JavaScript
```javascript
function wageBill(staff, rates) {
  let s = 0;
  let r = 0;
  let staffUsed = 0;
  let ratesUsed = 0;
  let total = 0;
  while (s < staff.length && r < rates.length) {
    const [staffDays, people] = staff[s];
    const [rateDays, rate] = rates[r];
    const days = Math.min(staffDays - staffUsed, rateDays - ratesUsed);
    total += days * people * rate;
    staffUsed += days;
    ratesUsed += days;
    if (staffUsed === staffDays) {
      s++;
      staffUsed = 0;
    }
    if (ratesUsed === rateDays) {
      r++;
      ratesUsed = 0;
    }
  }
  return total;
}
```

This is one index per list with a remainder attached to each. The same loop compares two compressed files, or combines two step-shaped graphs.

**16. The next change.** Bell-ringers have a book with every order in which their bells can be rung, listed like words in a dictionary. Given one order, produce the next one in place, and report whether there was one. After 1 3 5 4 2 comes 1 4 2 3 5.

*Hint:* change as little as possible, as far to the right as possible.

*Solution:* a tail that only falls, such as 5 4 2, is already the last arrangement of its bells, so the change must involve the bell before it, 3. Replace it with the smallest larger bell from the tail. Since the tail falls, that is the first one from the right that is larger, 4. After the swap the tail is 5 3 2, still falling, and it should now be the *first* arrangement of its bells, which is the rising one: reverse it with `flip_run` from Problem 18. If the whole order falls, there is no next one, and the reversal turns it into the first order of the book. With `<=` and `>=` in the comparisons it also handles two bells of the same note. The cost is $O(n)$.

### Python
```python
def next_change(bells):
    drop = len(bells) - 2
    while drop >= 0 and bells[drop] >= bells[drop + 1]:
        drop -= 1
    if drop >= 0:
        swap = len(bells) - 1
        while bells[swap] <= bells[drop]:
            swap -= 1
        bells[drop], bells[swap] = bells[swap], bells[drop]
    flip_run(bells, drop + 1, len(bells) - 1)
    return drop >= 0
```

### JavaScript
```javascript
function nextChange(bells) {
  let drop = bells.length - 2;
  while (drop >= 0 && bells[drop] >= bells[drop + 1]) drop--;
  if (drop >= 0) {
    let swap = bells.length - 1;
    while (bells[swap] <= bells[drop]) swap--;
    [bells[drop], bells[swap]] = [bells[swap], bells[drop]];
  }
  flipRun(bells, drop + 1, bells.length - 1);
  return drop >= 0;
}
```

**17. Rehanging the bunting.** The bunting of Problem 4 has been hung in a jumble. How many swaps of *neighbouring* flags are needed before it reads the same both ways? For `BRGRG` it is three. If it cannot be done, say so.

*Hint:* settle the outermost flags first. Which two flags should end up there?

*Solution:* it can be done only if at most one colour occurs an odd number of times. Then look at the leftmost flag and find the last flag of the same colour. Carry that one to the right end, counting the swaps, and close in. If the leftmost flag has no partner, it is the one that belongs in the middle: swap it one place inwards and look again.

Why is that the fewest? Pair the first flag of each colour with the last, the second with the second to last, and so on, since two flags of one colour never need to change places. Take any two pairs, `a` and `b`. In the end one must sit inside the other. If they start as `a b b a`, nothing between them has to change. If they start as `a b a b`, some `a` must pass some `b` at least once. If they start as `a a b b`, at least two such passes are needed. Each swap of neighbours is one pass between one couple of pairs, so adding these numbers over all couples gives a total that no method can beat. The method above pays exactly that: when the partner of `a` is carried to the end, it passes one flag of every pair of the second kind, two of every pair of the third, and none of the first. A flag without a partner is counted in the same way.

### Python
```python
def fewest_flag_swaps(flags):
    flags = list(flags)
    if sum(flags.count(colour) % 2 for colour in set(flags)) > 1:
        return None
    left, right = 0, len(flags) - 1
    swaps = 0
    while left < right:
        partner = right
        while flags[partner] != flags[left]:
            partner -= 1
        if partner == left:
            flags[left], flags[left + 1] = flags[left + 1], flags[left]
            swaps += 1
            continue
        flags.insert(right, flags.pop(partner))
        swaps += right - partner
        left += 1
        right -= 1
    return swaps
```

### JavaScript
```javascript
function fewestFlagSwaps(text) {
  const flags = [...text];
  const odd = [...new Set(flags)].filter((colour) => flags.filter((flag) => flag === colour).length % 2);
  if (odd.length > 1) return null;
  let left = 0;
  let right = flags.length - 1;
  let swaps = 0;
  while (left < right) {
    let partner = right;
    while (flags[partner] !== flags[left]) partner--;
    if (partner === left) {
      [flags[left], flags[left + 1]] = [flags[left + 1], flags[left]];
      swaps++;
      continue;
    }
    flags.splice(right, 0, ...flags.splice(partner, 1));
    swaps += right - partner;
    left++;
    right--;
  }
  return swaps;
}
```

The carrying makes it $O(n^2)$. To count the swaps without doing them takes a structure that can answer "how many flags still stand to the right of this one?", and brings it to $O(n \log n)$.

## Summary

Two indices replace a nested loop when one comparison can finish an item, or a whole row or column of candidate pairs. That is the entire idea, and it is also the test: for each branch of the loop, say what the move rules out and why nothing in it could have been the answer.

There are three basic shapes. Closing in from both ends finds best pairs, counts pairs and checks mirrors. A reader and a writer clean, compact and partition lists in place. One index per list merges and matches two sorted lists. Fixing one item and closing in on the rest extends the idea to triples.

The later problems changed one assumption each. For a difference, both indices start at the front. For two lists that are added, they start at opposite ends. When items move to the right, the writer starts at the back. A list need not be sorted if something else caps what an item can still do: the shorter pole, or the lower wall. In a condition on three items, fix the one that stands alone. An index may even walk back, if you can show that the extra steps do not add up.

Where an index starts follows from the dials. Stand where one move can only raise the score and the other can only lower it.

Before you trust a loop, name the quantity that shrinks at every step, and try the inputs that break most of them: an empty list, one item, two equal items, a tie, one list that runs out, and the example turned round. The cost is usually $O(n)$ time and $O(1)$ extra space, plus $O(n \log n)$ if you have to sort first.
