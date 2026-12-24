# 06. Binary Search

Binary search is usually taught as finding a number in a sorted list. A more useful view is this: you have a row of answers that go *no, no, no, yes, yes, yes*, and you want the first *yes*.

![Eight cells, the first five marked no and the last three marked yes](first-yes.svg)
<p align="center">Figure 1: The search looks for the point where no turns into yes</p>

Ask about the middle cell. If it says *yes*, the first *yes* is there or to its left; if it says *no*, it is somewhere to the right. Either way half the row is ruled out by one question. A row of a million cells needs at most 20 questions, and a row of a billion needs 30, because $2^{30}$ is just over a billion. No other everyday technique shrinks work that fast.

Seen this way, binary search is not only about sorted lists. It applies to anything where a yes/no question flips once and stays flipped: positions in a sorted list, versions of a document, sizes of a shuttle, gaps between beehives. This chapter gives one loop that handles all of them, then works through seven problems, from finding a book's place on a shelf to finding the seventh-cheapest meal deal among thousands without listing them.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "sorted", "in order of", a list you may assume is ordered | Search positions with a predicate such as `items[i] >= x` |
| "how many between `a` and `b`", "the first at least", "the last at most" | Two searches, or one search plus a step back |
| "the smallest `x` such that…", "the minimum capacity", "the fewest" | Search the answers for the first *yes* |
| "the largest `x` such that…", "the maximum distance", "the most" | Search for the first *no*, and step back one |
| "minimise the largest…", "maximise the smallest…" | Search the answers with a greedy check |
| "the `k`-th smallest" of something too big to list | Search values, counting how many are at most each one |
| Limits like $10^9$ or $10^{18}$ on the answer | Only a logarithmic number of guesses is affordable |

Before you trust it, check three things. The question asks for the smallest or largest value that works. Checking one candidate is much easier than finding the best one. And once a candidate works, all larger ones (or all smaller ones) work as well. If the third point is false, binary search may still return a number. It just will not be the right one.

Two signals point elsewhere. A single membership test on data that is not sorted is a job for a hash set from Chapter 3, Hash Lookups: sorting first costs $O(n \log n)$ to save a scan that only costs $O(n)$. And when two sorted lists must be walked together, Chapter 1, Two Indices, usually beats a binary search per item, because each step reuses what the last one learned.

## One loop to remember

Keep two bounds with a fixed meaning. Everything below `low` is known to be *no*. `high` is either a known *yes* or the end of the range.

### Python
```python
def first_yes(low, high, is_yes):
    while low < high:
        middle = (low + high) // 2
        if is_yes(middle):
            high = middle
        else:
            low = middle + 1
    return low
```

### JavaScript
```javascript
function firstYes(low, high, isYes) {
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (isYes(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}
```

`middle` is always below `high`, so both branches shrink the range and the loop must end. If nothing is a *yes*, the function returns the original `high`.

The function searches the half-open range `[low, high)`. It never calls `is_yes(high)`, which is why `high` can be one past the end of a list. The invariant is the pair of meanings above: *everything below `low` is no, and everything from `high` onwards is yes or outside the range*. Each branch keeps it. A *yes* at `middle` means the first *yes* is at `middle` or before, so `high = middle` is safe. A *no* at `middle` means everything up to `middle` is *no*, because the row only flips once, so `low = middle + 1` is safe. When `low` meets `high`, the invariant says the first *yes* is exactly there.

![Sixteen cells searched in four steps, each row showing the remaining range and the cell asked about](06-halving.svg)
<p align="center">Figure 2: Each question halves the range that could hold the first yes</p>

On the eight cells of Figure 1, where the first *yes* is at position 5, the loop asks about 4 (no, so `low` becomes 5), then 6 (yes, so `high` becomes 6), then 5 (yes, so `high` becomes 5), and stops with `low = high = 5`. Three questions for eight cells, and $\log_2 8 = 3$.

There are three common ways to write the loop, and each is correct if its bounds keep their meanings. Mixing parts of two is where bugs come from.

| Style | Loop | Bounds mean | Moves | Risk |
| --- | --- | --- | --- | --- |
| Half-open, this book | `while low < high` | `[low, high)` is undecided | `high = middle` or `low = middle + 1` | None if you keep to it |
| Closed | `while low <= high` | `[low, high]` is undecided | `high = middle - 1` or `low = middle + 1` | Returning the wrong bound at the end |
| Two sentinels | `while high - low > 1` | `low` is a known no, `high` a known yes | `low = middle` or `high = middle` | Choosing sentinels outside the range |

The dangerous mix is `low = middle` inside `while low < high`. When `high = low + 1`, `middle` rounds down to `low`, a *no* sets `low = middle`, nothing changes, and the loop runs forever.

**Middle without overflow.** In Java, C or C++, `(low + high) / 2` can overflow when both bounds are above about a billion, giving a negative middle. Write `low + (high - low) / 2` there. Python integers do not overflow. JavaScript numbers are exact up to $2^{53}$, so `Math.floor((low + high) / 2)` is safe, but the shortcut `(low + high) >> 1` converts to a 32-bit integer and breaks above about two billion.

## Turning questions into predicates

Most of the skill is choosing `is_yes`. Here are the usual questions about a sorted list of `n` items and a value `x`.

| Question | `is_yes(i)` | Answer |
| --- | --- | --- |
| Where would `x` go, before any equal items? | `items[i] >= x` | `first_yes(0, n, ...)` |
| Where would `x` go, after any equal items? | `items[i] > x` | `first_yes(0, n, ...)` |
| Is `x` present? | `items[i] >= x` | the position `p` found, if `p < n` and `items[p] == x` |
| How many items equal `x`? | both of the above | after-position minus before-position |
| The last item at most `x`? | `items[i] > x` | the position found, minus 1; none if that is −1 |

The first two are often called *lower bound* and *upper bound*. Python provides them as `bisect_left` and `bisect_right` in the `bisect` module. JavaScript has no built-in, which is one reason to know `first_yes` by heart.

For searches over answers rather than positions, the same two shapes appear. "The smallest value that works" is `first_yes` with `is_yes = works`. "The largest value that works", when small values work and large ones do not, is the first value that does *not* work, minus one. Write it that way rather than inventing a second loop.

## Problem 1: Where a new book goes

A library shelves its books in order of catalogue number. A new book arrives, and the librarian wants the position where it belongs: before any copies with the same number, so that the oldest copy stays first.

With the shelf `[105, 118, 118, 130, 142, 157, 163, 171, 188, 194]`, a book numbered 150 goes at position 5, just before 157. A new copy of 118 goes at position 1, before the existing copies.

**The slow way.** Walk along the shelf until an item at least as large as the new number appears: $O(n)$. That is fine for one shelf of 40 books, but not for a catalogue of two million entries searched thousands of times a minute.

**The insight.** "Is the item at position `i` at least 150?" is *no* for every position before the right place and *yes* from there on, because the shelf is sorted. So the place is the first *yes*.

| Step | `low` | `high` | `middle` | Item | At least 150? |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 10 | 5 | 157 | yes, `high = 5` |
| 2 | 0 | 5 | 2 | 118 | no, `low = 3` |
| 3 | 3 | 5 | 4 | 142 | no, `low = 5` |
| end | 5 | 5 | | | answer 5 |

### Python
```python
def shelf_position(shelf, code):
    return first_yes(0, len(shelf), lambda i: shelf[i] >= code)
```

### JavaScript
```javascript
function shelfPosition(shelf, code) {
  return firstYes(0, shelf.length, (i) => shelf[i] >= code);
}
```

To ask whether the book is already there, check the position found: `p < len(shelf) and shelf[p] == code`. The first test matters, because a number larger than everything returns `len(shelf)`, which is not a valid position.

**Complexity.** $O(\log n)$ comparisons and $O(1)$ extra space. Inserting the book into a Python list or JavaScript array still costs $O(n)$, because everything after it shifts along; the search only finds the place.

**Edge cases.** An empty shelf returns 0. A number smaller than everything returns 0; larger than everything returns `len(shelf)`. Duplicates are handled by the choice of `>=`: using `>` instead would put the new copy after the existing ones. The shelf must be sorted by the same rule the predicate uses; a shelf sorted as text, where "1000" comes before "999", breaks the promise that *no* turns into *yes* only once.

## Problem 2: Tickets in a price band

A theatre's booking system holds the prices of its unsold seats in a sorted list, in pounds. Customers filter by a band, such as "between £20 and £35", both ends included, and want to see how many seats match. The list changes rarely and the filter is used constantly.

With prices `[12, 15, 15, 18, 20, 20, 20, 24, 27, 30, 35, 35, 40, 48, 55]` and a band of 20 to 35, there are 8 seats: three at £20, then 24, 27, 30, and two at £35.

**The slow way.** Count the matching prices one by one: $O(n)$ per filter. A theatre with 2,000 seats and 50 filters a second does 100,000 comparisons a second, which is fine, but a ticket site with half a million seats is not.

**The insight.** The matching seats form one contiguous block of the sorted list. It starts at the first price at least 20 and ends just before the first price greater than 35. Two searches find the two ends, and the count is their difference.

| Search | Predicate | Questions asked (position: price) | Result |
| --- | --- | --- | --- |
| Start of the band | `price >= 20` | 7: 24 yes, 3: 18 no, 5: 20 yes, 4: 20 yes | 4 |
| Just after the band | `price > 35` | 7: 24 no, 11: 35 no, 13: 48 yes, 12: 40 yes | 12 |

The count is `12 - 4 = 8`.

### Python
```python
def count_in_band(prices, low, high):
    start = first_yes(0, len(prices), lambda i: prices[i] >= low)
    after = first_yes(0, len(prices), lambda i: prices[i] > high)
    return max(0, after - start)
```

### JavaScript
```javascript
function countInBand(prices, low, high) {
  const start = firstYes(0, prices.length, (i) => prices[i] >= low);
  const after = firstYes(0, prices.length, (i) => prices[i] > high);
  return Math.max(0, after - start);
}
```

The `max` handles a band given backwards, such as 35 to 20. Then the first price above 20 comes before the first price at least 35, the difference is negative, and the honest count is 0.

**Complexity.** Two searches, $O(\log n)$ per filter, against $O(n)$.

**Edge cases.** A band that contains no prices, such as 41 to 47, gives two equal positions and a count of 0. A band below or above every price also gives 0. A band with equal ends counts the seats at exactly that price, which is the classic "how many times does `x` appear in a sorted list" question. If the band's ends are excluded rather than included, swap the predicates: `price > low` for the start and `price >= high` for the end.

## Problem 3: The largest square patio

A garden centre sells paving slabs, and a customer has `slabs` of them. What is the side of the largest square patio, in slabs, that they can lay without buying more? In other words, the largest whole number `s` with `s * s <= slabs`.

With 40 slabs the answer is 6, which uses 36 slabs; a side of 7 would need 49. With 10<sup>18</sup> slabs the answer is 10<sup>9</sup>.

**The slow way.** Try `s = 1, 2, 3, ...` until `s * s` is too big: $O(\sqrt{n})$. For 10<sup>18</sup> slabs that is a billion steps. Calling a floating-point square root is fast but can be wrong for very large numbers, since a double holds only 53 bits; the result needs checking and adjusting.

**The insight.** "Is a side of `s` too big?" is *no* for small sides and *yes* from some point on. The first *yes* is one more than the answer. So search for the first side that is too big, and step back one. The range is 0 to `slabs + 1`, because a side of `slabs + 1` is certainly too big.

| Step | `low` | `high` | `middle` | `middle²` | Too big for 40? |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 41 | 20 | 400 | yes |
| 2 | 0 | 20 | 10 | 100 | yes |
| 3 | 0 | 10 | 5 | 25 | no |
| 4 | 6 | 10 | 8 | 64 | yes |
| 5 | 6 | 8 | 7 | 49 | yes |
| 6 | 6 | 7 | 6 | 36 | no |
| end | 7 | 7 | | | first too big is 7, answer 6 |

### Python
```python
def largest_square_side(slabs):
    return first_yes(0, slabs + 1, lambda side: side * side > slabs) - 1
```

### JavaScript
```javascript
function largestSquareSide(slabs) {
  return firstYes(0, slabs + 1, (side) => side * side > slabs) - 1;
}
```

**Complexity.** $O(\log n)$ steps: about 60 for 10<sup>18</sup>. Each step is one multiplication.

**Edge cases.** With 0 slabs, the range is `[0, 1)`; side 0 is not too big, so the first too-big side is 1 and the answer is 0. With 1 slab the answer is 1. In Python, integers have no limit, so 10<sup>18</sup> works exactly. JavaScript numbers are exact only up to $2^{53}$, about $9 \times 10^{15}$, and a square near that limit can round the wrong way; for counts above about $10^{15}$, rewrite the function with `BigInt`. The same "first too big, minus one" shape finds the largest number of anything that fits within a budget whenever the cost grows with the number.

## Search the answers, not the data

Groups of visitors queue for a shuttle and must board in order, without splitting a group. The shuttle can make at most `trips` journeys. What is the smallest number of seats that works?

Nothing here is sorted, but the answers are. If 12 seats are enough, 13 are enough too. So the question "do this many seats work?" gives a row of *no* followed by *yes*.

This is the most important shape in the chapter, because it hides. The problem statement asks for an optimum, not for a search, and the data is in no particular order. The binary search is over the *possible answers*: a range of numbers that you define, from the smallest that could possibly work to one that certainly works. For each guess you need a check that is cheaper than solving the problem, usually a greedy pass over the data.

| Search over | Range | Check for one guess | Total cost |
| --- | --- | --- | --- |
| Positions in a list | 0 to `n` | Compare one item | $O(\log n)$ |
| Possible answers | `lowest` to `highest` | A pass over the data, $O(n)$ | $O(n \log(\text{highest} - \text{lowest}))$ |
| Values, by counting | smallest to largest value | Count items at most the guess | $O(\text{count cost} \times \log(\text{value range}))$ |

## Problem 4: Seats on the shuttle

With groups `[4, 7, 2, 5, 3, 6]` and at most 3 trips, the smallest shuttle that works has 11 seats: the trips carry `4 + 7 = 11`, `2 + 5 + 3 = 10` and `6`.

**The slow way.** Try every seat count from the largest group upwards and check each one: $O(n \cdot S)$, where $S$ is the total number of visitors. Or try every way of cutting the queue into at most `trips` parts: the number of ways grows like $n^{\text{trips}}$.

**The insight.** For a given number of seats, the fewest trips is found greedily: fill the shuttle in queue order, and start a new trip only when the next group does not fit. Leaving a seat empty that a waiting group could fill never helps, because the groups must board in order anyway. More seats never need more trips. So "enough seats?" is a monotone row, and binary search finds the first *yes*.

| Step | Range | Seats tried | Trips needed | Enough for 3 trips? |
| --- | --- | --- | --- | --- |
| 1 | `[7, 27)` | 17 | 2 | yes |
| 2 | `[7, 17)` | 12 | 3 | yes |
| 3 | `[7, 12)` | 9 | 4 | no |
| 4 | `[10, 12)` | 11 | 3 | yes |
| 5 | `[10, 11)` | 10 | 4 | no |
| end | `[11, 11)` | | | answer 11 |

![A row of seat counts from 7 to 27, with 7 to 10 marked no and 11 onwards marked yes, and the five guesses numbered](06-answer-row.svg)
<p align="center">Figure 3: The search runs over possible answers; five checks find the first number of seats that works</p>

### Python
```python
def fewest_seats(groups, trips):
    def enough(seats):
        used, free = 1, seats
        for size in groups:
            if size > free:
                used += 1
                free = seats
            free -= size
        return used <= trips

    return first_yes(max(groups), sum(groups), enough)
```

### JavaScript
```javascript
function fewestSeats(groups, trips) {
  const enough = (seats) => {
    let used = 1;
    let free = seats;
    for (const size of groups) {
      if (size > free) {
        used++;
        free = seats;
      }
      free -= size;
    }
    return used <= trips;
  };
  const sum = groups.reduce((a, b) => a + b, 0);
  return firstYes(Math.max(...groups), sum, enough);
}
```

The range starts at the largest group, which has to fit, and ends at everyone together, which always works. If $S$ is the total number of visitors, the cost is $O(n \log S)$.

**Why the range matters.** Starting below the largest group would break the check: with 6 seats, a group of 7 would "fit" by driving `free` negative, and `enough` could say *yes* to an impossible size. The lower bound is part of the correctness, not just a speed-up. The upper bound, the total, is never checked by `first_yes`, which is fine, because one trip carrying everyone certainly works.

**Edge cases.** One group gives its own size. With trips at least the number of groups, the answer is the largest group. The function assumes at least one group and at least one trip; `max` of an empty list fails in Python, and in JavaScript `Math.max()` of nothing is `-Infinity`. A queue of 100,000 groups with a total of a billion visitors needs about 30 checks of 100,000 steps each: three million steps.

## Problem 5: The oldest reading in a ring buffer

A weather buoy stores its last eight readings in a *ring buffer*: a fixed block of memory where each new reading overwrites the oldest, and writing wraps from the last slot back to the first. Each reading has a timestamp. After a restart, the software must find the slot holding the oldest reading, so that it can replay them in order.

With timestamps `[1310, 1370, 1430, 1490, 1070, 1130, 1190, 1250]`, the oldest reading is in slot 4. The list is sorted, but rotated: it rises from slot 4 to the end, then continues from slot 0.

**The slow way.** Scan for the smallest timestamp: $O(n)$. For eight slots that is nothing, but the same structure holds a day of readings at one a second, 86,400 slots, and the restart has a time limit.

**The insight.** Compare each timestamp with the one in the last slot. Every slot before the wrap point holds a reading newer than the last slot, because those were written after it, around the ring. Every slot from the wrap point on holds a reading no newer than the last slot. So "is slot `i` at most the last slot?" is *no* then *yes*, and the first *yes* is the oldest reading. The last slot itself is always a *yes*, so it can serve as `high`.

| Step | `low` | `high` | `middle` | Timestamp | At most 1250? |
| --- | --- | --- | --- | --- | --- |
| 1 | 0 | 7 | 3 | 1490 | no, `low = 4` |
| 2 | 4 | 7 | 5 | 1130 | yes, `high = 5` |
| 3 | 4 | 5 | 4 | 1070 | yes, `high = 4` |
| end | 4 | 4 | | | slot 4 |

![Eight timestamps drawn as bars, rising from slot 0 to 3, dropping at slot 4, then rising again](06-rotated.svg)
<p align="center">Figure 4: Every slot before the drop is newer than the last slot, and every slot from the drop onwards is not</p>

### Python
```python
def oldest_slot(stamps):
    if not stamps:
        return None
    last = stamps[-1]
    return first_yes(0, len(stamps) - 1, lambda i: stamps[i] <= last)
```

### JavaScript
```javascript
function oldestSlot(stamps) {
  if (stamps.length === 0) return null;
  const last = stamps[stamps.length - 1];
  return firstYes(0, stamps.length - 1, (i) => stamps[i] <= last);
}
```

Comparing with the last slot, not the first, is the detail that keeps every case inside one predicate. Asking "is slot `i` older than slot 0?" works for a wrapped buffer, but fails when the buffer has not wrapped at all: then every answer is *no*, and the search returns the end of the range instead of slot 0. Compared with the last slot, an unwrapped buffer answers *yes* everywhere, and the first *yes* is slot 0.

**Complexity.** $O(\log n)$ time, $O(1)$ space.

**Edge cases.** A buffer that has not wrapped, such as `[3, 5, 8]`, answers slot 0, since every slot is at most the last. A single slot answers 0. An empty buffer answers nothing. Repeated timestamps break the method: with `[7, 7, 3, 7, 7]`, the middle slot equals the last one and says nothing about which side the drop is on, and in the worst case every slot must be checked. Timestamps that are strictly increasing, as clocks should guarantee, avoid that.

## Problem 6: Beehives as far apart as possible

A beekeeper may place hives only at certain spots along a hedge, given as distances in metres from the gate. Bees from hives too close together fight, so the beekeeper wants to place `hives` hives so that the *smallest* distance between any two of them is as large as possible. Return that distance.

With spots `[3, 9, 15, 17, 24, 30, 38]` and 4 hives, the answer is 9: hives at 3, 15, 24 and 38 are 12, 9 and 14 metres apart, and no choice does better.

**The slow way.** Try every choice of `hives` spots: $\binom{n}{h}$ choices, which for 30 spots and 10 hives is 30 million.

**The insight.** Turn the question round. For a given gap, "can 4 hives be placed at least this far apart?" is easy to answer greedily: put a hive at the first spot, then at each spot that is at least the gap beyond the last hive. Taking the earliest possible spot each time can only leave more room for the rest. If a gap of 9 is possible, so is any smaller gap. So the row is *yes, yes, …, yes, no, no*: the answer is the *last yes*, which is the first *no* minus one.

| Step | Range | Gap tried | Hives placed greedily | Placed | Fails? |
| --- | --- | --- | --- | --- | --- |
| 1 | `[1, 36)` | 18 | 3, 24 | 2 | yes |
| 2 | `[1, 18)` | 9 | 3, 15, 24, 38 | 4 | no |
| 3 | `[10, 18)` | 14 | 3, 17, 38 | 3 | yes |
| 4 | `[10, 14)` | 12 | 3, 15, 30 | 3 | yes |
| 5 | `[10, 12)` | 11 | 3, 15, 30 | 3 | yes |
| 6 | `[10, 11)` | 10 | 3, 15, 30 | 3 | yes |
| end | `[10, 10)` | | first failing gap is 10 | | answer 9 |

The upper end of the range is the distance from the first spot to the last, plus one; no two hives can be further apart than that, so with two or more hives, that gap always fails.

### Python
```python
def widest_hive_gap(spots, hives):
    if hives < 2 or hives > len(spots):
        return None
    spots = sorted(spots)

    def fails(gap):
        placed, last = 1, spots[0]
        for spot in spots[1:]:
            if spot - last >= gap:
                placed += 1
                last = spot
        return placed < hives

    return first_yes(1, spots[-1] - spots[0] + 1, fails) - 1
```

### JavaScript
```javascript
function widestHiveGap(spots, hives) {
  if (hives < 2 || hives > spots.length) return null;
  const sorted = [...spots].sort((a, b) => a - b);
  const fails = (gap) => {
    let placed = 1;
    let last = sorted[0];
    for (const spot of sorted.slice(1)) {
      if (spot - last >= gap) {
        placed++;
        last = spot;
      }
    }
    return placed < hives;
  };
  return firstYes(1, sorted[sorted.length - 1] - sorted[0] + 1, fails) - 1;
}
```

**Complexity.** Sorting is $O(n \log n)$. Each check is $O(n)$, and there are $O(\log D)$ checks for a hedge of length $D$: $O(n \log n + n \log D)$ overall.

**Edge cases.** Fewer than 2 hives have no gap to measure, and more hives than spots cannot be placed, so both return nothing. If two spots are at the same distance, a gap of 0 is the best possible when they must both be used; the search starts at 1, finds that a gap of 1 already fails, and returns 0, which is right. With exactly 2 hives, the answer is the distance between the first and last spots.

This shape is called "maximise the minimum". Its twin, "minimise the maximum", is the shuttle problem. Both search the answers, and both need a greedy check that you can justify in one sentence.

## Problem 7: The seventh-cheapest meal deal

A café's meal deal is one sandwich and one drink. The owner wants to know the price of the `k`-th cheapest combination, counting every pairing separately, to set a promotion threshold. Prices are in pence.

With sandwiches `[250, 320, 395, 450]` and drinks `[90, 120, 180, 210]`, the 16 combinations in order are 340, 370, 410, 430, 440, 460, 485, 500, 515, 530, 540, 570, 575, 605, 630 and 660. The 7th cheapest is 485: the 395 sandwich with the 90 drink.

**The slow way.** List every combination and sort: $O(mn \log(mn))$ time and $O(mn)$ memory. A chain with 1,000 sandwiches and 1,000 drinks has a million combinations; with 100,000 of each, ten billion, which does not fit in memory.

**The insight.** Search the *price*, not the list. "Are at least `k` combinations priced at most `x`?" is *no* for low prices and *yes* from the answer upwards, because raising `x` can only include more combinations. And counting the combinations within a price does not need listing them. With both lists sorted, walk the sandwiches from cheapest to dearest while a pointer walks the drinks from dearest to cheapest: for each sandwich, move the pointer down until the pairing fits, and every drink up to the pointer fits too. As the sandwiches get dearer, the pointer only moves down, so the count is $O(m + n)$. This is the two-index walk from Chapter 1, Two Indices.

| Step | Range | Price `x` | Combinations at most `x` | At least 7? |
| --- | --- | --- | --- | --- |
| 1 | `[340, 660)` | 500 | 8 | yes |
| 2 | `[340, 500)` | 420 | 3 | no |
| 3 | `[421, 500)` | 460 | 6 | no |
| 4 | `[461, 500)` | 480 | 6 | no |
| 5 | `[481, 500)` | 490 | 7 | yes |
| 6 | `[481, 490)` | 485 | 7 | yes |
| 7 | `[481, 485)` | 483 | 6 | no |
| 8 | `[484, 485)` | 484 | 6 | no |
| end | `[485, 485)` | | | answer 485 |

The answer is always a real price. The first `x` with at least `k` combinations has more than the price just below it, so some combination costs exactly `x`.

![A four by four grid of combination prices with the cells at most 485 shaded, forming a staircase](06-meal-grid.svg)
<p align="center">Figure 5: The combinations within a price form a staircase in the sorted grid, so they can be counted by walking its edge</p>

### Python
```python
def kth_cheapest_meal(sandwiches, drinks, k):
    if not 1 <= k <= len(sandwiches) * len(drinks):
        return None
    mains, sides = sorted(sandwiches), sorted(drinks)

    def enough_within(price):
        count, j = 0, len(sides) - 1
        for main in mains:
            while j >= 0 and main + sides[j] > price:
                j -= 1
            count += j + 1
        return count >= k

    return first_yes(mains[0] + sides[0], mains[-1] + sides[-1], enough_within)
```

### JavaScript
```javascript
function kthCheapestMeal(sandwiches, drinks, k) {
  if (!(k >= 1 && k <= sandwiches.length * drinks.length)) return null;
  const mains = [...sandwiches].sort((a, b) => a - b);
  const sides = [...drinks].sort((a, b) => a - b);
  const enoughWithin = (price) => {
    let count = 0;
    let j = sides.length - 1;
    for (const main of mains) {
      while (j >= 0 && main + sides[j] > price) j--;
      count += j + 1;
    }
    return count >= k;
  };
  return firstYes(mains[0] + sides[0], mains[mains.length - 1] + sides[sides.length - 1], enoughWithin);
}
```

The range runs from the cheapest pairing to the dearest. `first_yes` never checks the dearest, which is fine, since all $mn$ combinations cost at most that and $k \le mn$.

**Complexity.** Sorting costs $O(m \log m + n \log n)$. Each count is $O(m + n)$, and there are $O(\log P)$ counts for a price range of $P$ pence: with prices under £100, $P$ is below 10,000 and about 14 counts suffice. For 100,000 sandwiches and drinks, that is under three million steps instead of ten billion combinations.

**Edge cases.** `k` outside 1 to $mn$ returns nothing, which also covers empty lists. Ties are handled naturally: if several combinations share a price, any `k` among them gets that price. Prices must be whole numbers for the search to land exactly; with decimal prices, convert to pence first.

## Variations

**An unknown upper bound.** Sometimes you cannot name a `high`. A digitised newspaper archive has pages numbered from 1, and the only way to learn its size is to ask whether page `p` exists. Double a guess until it fails, then binary-search the last stretch. This is called *exponential search*, or galloping.

### Python
```python
def count_pages(page_exists):
    if not page_exists(1):
        return 0
    high = 2
    while page_exists(high):
        high *= 2
    return first_yes(high // 2 + 1, high, lambda page: not page_exists(page)) - 1
```

### JavaScript
```javascript
function countPages(pageExists) {
  if (!pageExists(1)) return 0;
  let high = 2;
  while (pageExists(high)) high *= 2;
  return firstYes(high / 2 + 1, high, (page) => !pageExists(page)) - 1;
}
```

When the doubling stops, page `high / 2` exists and page `high` does not, so the first missing page is in between. An archive of 5,000 pages needs 13 doublings and about 12 more questions: 26 in all, against 5,000 for checking page by page.

**Real numbers.** To find a break-even interest rate or the time two trains meet, the answers are not whole numbers, and `low < high` may never become false because of rounding. Run a fixed number of halvings instead: 100 halvings shrink any range to far below the precision of a double. Return `high`, the end known to satisfy the condition.

**The top of a hill.** A walking route's altitudes rise to a single summit and then fall. "Is the next point lower than this one?" is *no* on the way up and *yes* on the way down, so `first_yes` over positions 0 to `n - 1` finds the summit. The list is not sorted, but the predicate is still monotone, which is all binary search needs.

**Library functions.** Python's `bisect_left(items, x)` and `bisect_right(items, x)` are the first two rows of the predicate table, and `bisect.insort` inserts while keeping order. C++ has `lower_bound` and `upper_bound`. Java's `Arrays.binarySearch` returns the position if the value is found, and otherwise `-(insertion point) - 1`, a negative number that callers often mistake for "not found and nothing more".

**Sorted rows and columns.** A grid whose rows and columns are both sorted, like the meal grid of Figure 5, can be searched for a value by starting at the top-right corner and stepping left or down, in $O(m + n)$; one binary search per row costs $O(m \log n)$. Counting cells at most `x` with the staircase walk is what made Problem 7 fast.

## Common slips

- Writing `low = middle` inside `while low < high`, which loops forever once the range has two items.
- Mixing styles: a closed range `[low, high]` with the moves of the half-open one.
- A predicate that is not monotone, such as `items[i] == x`, which is *yes* only in the middle.
- Starting the answer range too low, so that the check says *yes* to something impossible, as with fewer seats than the largest group.
- Forgetting that `first_yes` returns `high` when nothing is a *yes*, and then reading `items[high]`.
- Sorting numbers as text in JavaScript before searching them.
- Computing the middle as `(low + high) >> 1` in JavaScript, or `(low + high) / 2` with 32-bit integers in Java or C, which overflows for large bounds.

## Explaining it in an interview

Begin by naming the predicate: "For a given number of seats I can check in one pass whether the trips suffice, and more seats never hurt, so the answers form a row of no followed by yes." That sentence shows that you know what makes binary search valid, which matters more than the loop.

Then state the range and why each end is right: "The answer is at least the largest group, which must fit, and at most the total, which always works." Write the loop with the invariant in words: "Everything below `low` is no; `high` is yes or the end." Interviewers often ask why the loop terminates, so say it: "`middle` is strictly below `high`, so each step shrinks the range."

Finally, give the cost as two parts, the number of guesses times the cost of a check: "About 30 guesses for a billion visitors, each a pass over the groups, so $O(n \log S)$."

### Follow-up questions

**How do you know the greedy check is right for the shuttle?** Filling each trip as far as possible, in queue order, never uses more trips than any other plan: whatever another plan carries on its first trip, the greedy first trip carries at least as many groups, so it is never behind. A short exchange argument like this is the kind Chapter 14, Greedy Choices, explains.

**What if the shuttle could carry groups in any order?** Then the check becomes a bin-packing question, which has no known fast exact solution. Binary search still works over the answers, but each check would be expensive. The ordering requirement is what makes the greedy check exact.

**Can binary search find a value in an unsorted list?** No. Without sorting, a *no* at the middle says nothing about either half. Sorting first costs $O(n \log n)$, which only pays off if you will search many times.

**Why not use a floating-point square root for Problem 3?** For numbers above $2^{53}$, a double cannot represent every integer, so the root can be off by one. You would need to correct it by checking neighbours. The integer search is exact by construction.

**What is the cost of Problem 7 with three lists, such as a starter, a main and a dessert?** Counting triples within a price is harder: for each starter, count pairs of main and dessert within the remaining budget with the staircase walk, which is $O(s(m + d))$ per guess. Still far less than listing $s \cdot m \cdot d$ combinations.

## Try it

1. **The first dry day.** A reservoir's level falls every day in a drought. Given the sorted, falling list of levels, find the first day the level is below a warning mark.

   *Hint:* the list is sorted the other way, but the predicate is still monotone.

   *Solution:* `first_yes(0, n, lambda d: levels[d] < mark)`. Falling levels mean *no* then *yes*, exactly as required. A result of `n` means the level never fell below the mark.

2. **Pages a day.** A reading group has `days` days to finish a list of books in order, and may not split a book across days. What is the smallest number of pages a day that works?

   *Hint:* this is Problem 4 in disguise.

   *Solution:* books are groups, days are trips, pages a day are seats. Call `fewest_seats(pages, days)`.

3. **The summit.** Given altitudes along a route that rise strictly to one summit and then fall strictly, return the position of the summit.

   *Hint:* compare each point with the next one.

   *Solution:* `first_yes(0, n - 1, lambda i: alt[i] > alt[i + 1])`. On the way up the answer is *no*, on the way down *yes*, and the first *yes* is the summit. If the route never falls, the result is `n - 1`, the last point.

4. **Last at most.** Given sorted delivery times and a moment `t`, return the latest delivery at or before `t`, or nothing.

   *Hint:* the last *no* of `items[i] > t`.

   *Solution:* `p = first_yes(0, n, lambda i: times[i] > t) - 1`; return `times[p]` if `p >= 0`.

5. **The nearest stop.** Given sorted positions of bus stops and a point `x`, find the stop closest to `x`.

   *Hint:* the closest stop is either the first at or after `x`, or the one before it.

   *Solution:* find `p = shelf_position(stops, x)`. Compare `stops[p]` (if `p < n`) and `stops[p - 1]` (if `p > 0`), and return the nearer. Two candidates are enough because every stop before `p - 1` is further left and every stop after `p` is further right.

## Summary

Binary search finds where a *no, no, yes, yes* row flips, in $O(\log n)$ questions. Keep one loop, `first_yes`, with one invariant: everything below `low` is *no*, and `high` is *yes* or the end. Both moves shrink the range, so it always stops, and it returns `high` if nothing is a *yes*.

The skill is in the predicate. On a sorted list, `items[i] >= x` and `items[i] > x` give the two ends of any block of equal values, so counts and ranges cost two searches. "The largest that works" is the first that fails, minus one. A rotated list is searched by comparing with its last item.

The most useful form searches answers, not data: the fewest seats, the widest gap, the `k`-th cheapest price. Define a range from an answer that cannot be beaten to one that certainly works, write a cheap check, usually greedy or a two-index count, and make sure it is monotone. The cost is the number of guesses, about the logarithm of the range, times the cost of one check.
