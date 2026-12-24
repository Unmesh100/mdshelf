# 06. Binary Search

Binary search is usually taught as finding a number in a sorted list. A more useful view is this: you have a row of answers that go *no, no, no, yes, yes, yes*, and you want the first *yes*.

![Eight cells, the first five marked no and the last three marked yes](first-yes.svg)
<p align="center">Figure 1: The search looks for the point where no turns into yes</p>

Ask about the middle cell. If it says *yes*, the first *yes* is there or to its left; if it says *no*, it is somewhere to the right. Either way half the row is ruled out by one question. A row of a million cells needs at most 20 questions, and a row of a billion needs 30, because $2^{30}$ is just over a billion.

Seen this way, binary search is not only about sorted lists. It applies to anything where a yes/no question flips once and stays flipped: positions in a sorted list, versions of a document, sizes of a shuttle, gaps between beehives. This chapter gives one loop that handles all of them and uses it, unchanged, in fifteen of its nineteen problems. The other four bend it, and you will see why they must.

## How to read this chapter

The loop takes ten minutes to learn. The rest of the chapter is about the part that takes longer: finding a yes/no question that flips once, proving that it does, and answering it cheaply.

| Sitting | Read | About |
| --- | --- | --- |
| First | As far as Problem 4, then exercises 1 to 4 | 25 minutes |
| Second | Problems 5 to 7, "Can you trust the row?", and Problems 8 to 12 | 30 minutes |
| Third | Problems 13 to 19, bisecting a history, and the measurements | 35 minutes |
| The evening before an interview | The table of predicates, the debugging clinic, "Which pattern is it?" and the two mock interviews | 20 minutes |

Problems 1 to 7 give the basic shapes: positions, counts, answers, a rotated list, the largest smallest, and values found by counting. Problems 8 to 10 look for a row in places that do not seem to have one. In 11 to 14 the loop is easy and the check is the work. Problems 15 to 19 are hard, and any of them could fill an interview.

When you meet a problem, write down two lines before you read past its example: *I am searching over …* and *the question I ask is …*. If those two lines are right, the code follows almost by itself. If they are wrong, no amount of care with the loop will help.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "sorted", "in order of", a list you may assume is ordered | Search positions with a predicate such as `items[i] >= x` |
| "how many between `a` and `b`", "the first at least", "the last at most" | Two searches, or one search plus a step back |
| "the smallest `x` such that…", "the minimum capacity", "the fewest" | Search the answers for the first *yes* |
| "the largest `x` such that…", "the maximum distance", "the most" | Search for the first *no*, and step back one |
| "minimise the largest…", "maximise the smallest…" | Search the answers with a greedy check |
| "the `k`-th smallest" of something too big to list | Search values, counting how many are at most each one |
| "each test is slow", "each measurement costs money" | Halve the candidates to spend few questions |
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

The function searches the half-open range `[low, high)`. It never calls `is_yes(high)`, which is why `high` can be one past the end of a list. The invariant is the pair of meanings above: *everything below `low` is no, and everything from `high` onwards is yes or outside the range*.

![Sixteen cells searched in four steps, each row showing the remaining range and the cell asked about](06-halving.svg)
<p align="center">Figure 2: Each question halves the range that could hold the first yes</p>

On the eight cells of Figure 1, where the first *yes* is at position 5, the loop asks about 4 (no, so `low` becomes 5), then 6 (yes, so `high` becomes 6), then 5 (yes, so `high` becomes 5), and stops with `low = high = 5`.

There are three common ways to write the loop, and each is correct if its bounds keep their meanings. Mixing parts of two is where bugs come from.

| Style | Loop | Bounds mean | Moves | Risk |
| --- | --- | --- | --- | --- |
| Half-open, this book | `while low < high` | `[low, high)` is undecided | `high = middle` or `low = middle + 1` | None if you keep to it |
| Closed | `while low <= high` | `[low, high]` is undecided | `high = middle - 1` or `low = middle + 1` | Returning the wrong bound at the end |
| Two sentinels | `while high - low > 1` | `low` is a known no, `high` a known yes | `low = middle` or `high = middle` | Choosing sentinels outside the range |

The dangerous mix is `low = middle` inside `while low < high`. When `high = low + 1`, `middle` rounds down to `low`, a *no* sets `low = middle`, nothing changes, and the loop runs forever.

**Middle without overflow.** In Java, C or C++, `(low + high) / 2` can overflow when both bounds are above about a billion, giving a negative middle. Write `low + (high - low) / 2` there. Python integers do not overflow. JavaScript numbers are exact up to $2^{53}$, so `Math.floor((low + high) / 2)` is safe, but the shortcut `(low + high) >> 1` converts to a 32-bit integer and breaks above about two billion.

## Turning questions into predicates

A *predicate* is a function that answers yes or no, and most of the skill is in choosing `is_yes`. Here are the usual questions about a sorted list of `n` items and a value `x`.

| Question | `is_yes(i)` | Answer |
| --- | --- | --- |
| Where would `x` go, before any equal items? | `items[i] >= x` | `first_yes(0, n, ...)` |
| Where would `x` go, after any equal items? | `items[i] > x` | `first_yes(0, n, ...)` |
| Is `x` present? | `items[i] >= x` | the position `p` found, if `p < n` and `items[p] == x` |
| How many items equal `x`? | both of the above | after-position minus before-position |
| The last item at most `x`? | `items[i] > x` | the position found, minus 1; none if that is −1 |

The first two are often called *lower bound* and *upper bound*. Python provides them as `bisect_left` and `bisect_right` in the `bisect` module. JavaScript has no built-in, which is one reason to know `first_yes` by heart.

For searches over answers rather than positions, the same two shapes appear. "The smallest value that works" is `first_yes` with `is_yes = works`. "The largest value that works", when small values work and large ones do not, is the first value that does *not* work, minus one. Write it that way rather than inventing a second loop.

## Why the loop is right

Three claims are worth being able to prove aloud: the loop ends, its answer is right, and no other method asks fewer questions.

**It ends.** While `low < high`, rounding down gives `low <= middle < high`. A *yes* moves `high` down to `middle`, which is smaller than it was. A *no* moves `low` up past `middle`, which is larger than it was. The length of the range is a whole number that falls at every step, so it reaches 0.

**The answer is right.** The invariant holds at the start, because there is nothing below `low` and nothing at or beyond `high` in the range. A *yes* at `middle` means that everything after it is *yes* too, because the row flips once, so `high = middle` keeps the second half of the invariant. A *no* at `middle` means that everything before it is *no* too, so `low = middle + 1` keeps the first half. At the end `low` equals `high`: all cells below that point are *no* and all from it onwards are *yes*. There is one such point.

**How many questions.** Suppose `m` cells are undecided. A *yes* leaves $\lfloor m/2 \rfloor$ of them, and a *no* leaves $m - \lfloor m/2 \rfloor - 1$, which is never more. So the worst case takes one question and then the worst case for $\lfloor m/2 \rfloor$ cells, down to none. Halving a number and dropping the remainder removes its last binary digit, which gives a rule you can use at a whiteboard:

> The most questions the loop can ask is the number of binary digits of the length of the range.

A million is `11110100001001000000` in binary, 20 digits, so 20 questions. The number 8 is `1000`, so eight cells can need four questions, though the example above needed three. That surprises people who remember $\log_2 8 = 3$. The reason is that a row of eight cells has nine possible answers, since the first *yes* may be at any of the eight positions or nowhere.

**Nothing asks fewer.** Any method that learns only from yes/no questions can be drawn as a tree, with a question at each fork and an answer at each tip. Figure 3 is the tree of our loop for five cells. A tree in which no path has more than $q$ questions has at most $2^q$ tips. A row of $m$ cells needs $m + 1$ tips, so $2^q \ge m + 1$, and the smallest such $q$ is again the number of binary digits of $m$. The loop meets the limit exactly.

![A tree of questions about five cells, with cell 2 at the top and the six possible answers at the tips](06-question-tree.svg)
<p align="center">Figure 3: Every way the loop can run on five cells; the six possible answers need three levels of questions</p>

The argument also shows how to beat the limit: learn more than one bit from each question, or know in advance that some answers are likelier than others. "Counting the steps" does the first, by looking at how large an item is and not merely at which side it falls. A hash table does it too.

### What is still true when the row flips twice

Suppose the promise is broken, and the row goes back and forth. The loop does not notice. It ends as before and returns some position `p`. Look at what the code guarantees by itself: `high` is only ever moved to a cell that said *yes*, and `low` only ever to the cell after one that said *no*. So whatever the row looks like,

- `p` is a *yes*, or it is the original `high`; and
- the cell before `p` is a *no*, or `p` is the original `low`.

In other words the loop always finds *a* place where *no* turns into *yes*, or runs into an end of the range. It has no way of knowing whether that place is the first one. Usually this is a trap. In Problem 10 it is precisely what we want.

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

**Edge cases.** With 0 slabs, the range is `[0, 1)`; side 0 is not too big, so the first too-big side is 1 and the answer is 0. With 1 slab the answer is 1. In Python, integers have no limit, so 10<sup>18</sup> works exactly. In JavaScript the function is right for any count below $2^{53}$, about $9 \times 10^{15}$: a square beyond that may be rounded, but never down to anything as small as `slabs`. Above it, rewrite the function with `BigInt`. The same "first too big, minus one" shape finds the largest number of anything that fits within a budget whenever the cost grows with the number.

## Search the answers, not the data

Groups of visitors queue for a shuttle and must board in order, without splitting a group. The shuttle can make at most `trips` journeys. What is the smallest number of seats that works?

Nothing here is sorted, but the answers are ordered. If 12 seats are enough, 13 are enough too. So the question "do this many seats work?" gives a row of *no* followed by *yes*.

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
<p align="center">Figure 4: The search runs over possible answers; five checks find the first number of seats that works</p>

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

**Edge cases.** One group gives its own size. With trips at least the number of groups, the answer is the largest group. The function assumes at least one group and at least one trip; `max` of an empty list fails in Python, and in JavaScript `Math.max()` of nothing is `-Infinity`. A queue of 100,000 groups with a total of a billion visitors needs at most 30 checks of 100,000 steps each: three million steps.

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
<p align="center">Figure 5: Every slot before the drop is newer than the last slot, and every slot from the drop onwards is not</p>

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
<p align="center">Figure 6: The combinations within a price form a staircase in the sorted grid, so they can be counted by walking its edge</p>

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

## Can you trust the row?

When you search a sorted list, the order is given. When you search answers, you have made the row up yourself, and nobody has checked it. Three things have to be true, and each can fail in its own way.

**The ends of the range must be sound.** `first_yes` never asks about `high`. If nothing below it is a *yes*, it returns `high`, and that is a statement you made and not one that was tested. Search the shuttle of Problem 4 with the range `[7, 10)` and the answer is 10 seats, which need four trips. So either prove that `high` works, as "one trip for everybody" does, or test the result once before you believe it.

**The row must flip once.** The argument to look for is short: *whatever plan worked before still works now*. If three trips carry everyone with 12 seats, the same three trips carry everyone with 13. If four hives fit 9 metres apart, the same four are also 8 metres apart. You take the old plan, change nothing, and check that it is still allowed. For a count, the matching argument is that raising the limit can only let more things in.

When you cannot find such an argument, look for a counterexample. "Exactly" is a warning, and so is anything about remainders. Can 24 singers stand in equal rows of `x`? They can for 4, not for 5, again for 6, not for 7, and so on, and a halving that lands on 5 would throw away the right half or the wrong one by luck.

**The check must answer the question you asked.** This is the subtle one. Suppose the shuttle's groups may now board in any order, and a planner uses a sensible rule: take the groups as they come and put each into the first trip that still has room for it. This is called *first fit*. The next listing counts its trips, together with a small tool that walks along a row and reports every place where the answer changes.

### Python
```python
def first_fit_trips(groups, seats):
    free = []
    for size in groups:
        for trip, room in enumerate(free):
            if room >= size:
                free[trip] -= size
                break
        else:
            free.append(seats - size)
    return len(free)


def flip_points(low, high, is_yes):
    flips, before = [], None
    for i in range(low, high):
        now = is_yes(i)
        if before is not None and now != before:
            flips.append((i, now))
        before = now
    return flips
```

### JavaScript
```javascript
function firstFitTrips(groups, seats) {
  const free = [];
  for (const size of groups) {
    const trip = free.findIndex((room) => room >= size);
    if (trip >= 0) free[trip] -= size;
    else free.push(seats - size);
  }
  return free.length;
}

function flipPoints(low, high, isYes) {
  const flips = [];
  let before = null;
  for (let i = low; i < high; i++) {
    const now = isYes(i);
    if (before !== null && now !== before) flips.push([i, now]);
    before = now;
  }
  return flips;
}
```

With groups of 6, 8, 8, 2, 5, 5 and 5 there are 39 visitors, so three trips need at least 13 seats each. First fit with 13 seats does it perfectly: 6 + 2 + 5, 8 + 5, 8 + 5. Now give it a larger shuttle. With 14 seats the first 8 joins the 6, and after that nothing pairs well. First fit needs *four* trips.

![First fit with 13 seats fills three trips exactly; with 14 seats it leaves gaps and needs a fourth](06-first-fit.svg)
<p align="center">Figure 7: A bigger shuttle that needs more trips; below, the row of answers has a gap at 14</p>

`flip_points` reports the damage: the answer turns to *yes* at 13, back to *no* at 14, and to *yes* again at 15. The result of the search now depends on something that should not matter, the ends of the range. Searching `[8, 39)` returns 13. Searching `[8, 20)` asks about 14 first, hears *no*, throws away everything below it, and returns 15.

What went wrong? The argument "the old plan still works" is about plans, and it is still true: the three trips that suit 13 seats suit 14 as well. But the check does not ask whether a plan exists. It asks whether first fit *finds* one, and first fit may be led astray by the extra seat. A row built on a rule of thumb inherits none of the order of the real question.

The remedy depends on what you need. If the check is exact, as the queue-order greedy of Problem 4 is, there is nothing to repair. If no exact check is affordable, you may still search, but say what you have: a size for which the rule finds a plan, and perhaps not the smallest. And whenever you are unsure, run `flip_points` over a few thousand small random inputs. A row with more than one entry in its list settles the matter in a second, and it takes three lines to try.

### Finding the question in the first place

The hardest step is often the first one, from a request in plain words to a yes/no question. It helps to imagine that somebody hands you the answer and asks you only to confirm it. Four requests, all invented, and what confirming would take:

| Request | Search over | Question for one guess | Work for one guess |
| --- | --- | --- | --- |
| "Split this week's 300 letters, in order, among 7 clerks so that nobody is overworked." | The most minutes any clerk may work | Do 7 clerks get through the pile within that limit? | One pass, filling each clerk up |
| "How far out can the ferry anchor and still be reached by enough of these swimmers?" | Distance | Can at least 20 of them swim that far? | A count, or a look at a sorted list |
| "Trim the hedge to one height so that the clippings fill the trailer." | Height of the cut | Does cutting at this height give at least a trailer full? | One sum |
| "Print the poster as large as the paper allows, with its 40 words in order." | Size of the letters | Do the words fit on the page at this size? | One pass, laying out lines |

Look at what the guess does in each case. Before it is made, every part of the problem depends on every other: how much one clerk gets depends on what the others get. Once a limit is fixed, the parts can be dealt with one at a time. The first clerk works until the limit and stops, and the second starts where the first stopped. A good quantity to search over is one that *separates* the rest when it is held still.

The hedge shows a second point. A lower cut gives more clippings, so the row over heights reads *yes, yes, no, no*. Do not turn the loop round. Ask "does cutting at this height give *too little*?", take the first *yes*, and step back one. And the poster shows a trap. Larger letters never let more words into a line, so the lines only grow in number and in height, and the row flips once. But allow the program to choose between two fonts, or to break words with hyphens where it likes the look of them, and the argument "whatever fitted before still fits" has to be made again from the beginning.

## Problem 8: A prize draw with uneven odds

A village hall thanks its volunteers with a prize draw. Each household gets one chance for every hour it gave. The organiser draws a whole number, every number equally likely, and needs to know which household it belongs to. There will be many draws from the same list.

| Household | Ames | Boyd | Cole | Dunn | Esk |
| --- | --- | --- | --- | --- | --- |
| Hours | 5 | 0 | 3 | 1 | 6 |

There are 15 chances, so the organiser draws from 0 to 14.

**The slow way.** Write each household's name once per hour on a long list and pick a line. Drawing is then one step, but the list is as long as the total: with a million households and an average of 100 hours, 100 million lines. The other obvious way is to subtract each household's hours from the number until it goes below zero, which is $O(n)$ for every draw.

**The insight.** Nothing in the list is sorted, and it must not be, since the order of households means nothing. But the *running totals* are sorted whatever the hours are, because hours are never negative. They come out as 5, 5, 8, 9 and 15. Household `i` owns the numbers from the total before it up to, but not including, its own total. So the winner is the first household whose running total is *greater than* the number drawn.

![A line from 0 to 15 divided into stretches of 5, 0, 3, 1 and 6, with number 8 falling in Dunn's stretch](06-draw-line.svg)
<p align="center">Figure 8: Each household owns a stretch of the line as long as its hours; running totals are the right-hand ends</p>

For the number 8 the loop asks about Cole (total 8, greater than 8? no), then Esk (15, yes), then Dunn (9, yes), and stops at Dunn.

### Python
```python
def draw_totals(hours):
    totals, total = [], 0
    for given in hours:
        total += given
        totals.append(total)
    return totals


def draw_winner(totals, number):
    if not totals or not 0 <= number < totals[-1]:
        return None
    return first_yes(0, len(totals), lambda i: totals[i] > number)
```

### JavaScript
```javascript
function drawTotals(hours) {
  let total = 0;
  return hours.map((given) => (total += given));
}

function drawWinner(totals, number) {
  if (totals.length === 0 || !(number >= 0 && number < totals[totals.length - 1])) return null;
  return firstYes(0, totals.length, (i) => totals[i] > number);
}
```

**One character decides who wins.** Write `>=` in place of `>` and every example you try by hand still looks reasonable. But now 5 belongs to Ames, who has six numbers out of 15 instead of five, and Esk has five instead of six. Worse, if the first household on the list gave no hours, its total is 0, and the number 0 makes it the winner. On average one draw in fifteen gives the prize to somebody with no chances. No crash and no odd-looking output will ever tell you. The test that catches it draws every number from 0 to 14 once and counts the wins: each household must win exactly as often as its hours.

**Complexity.** Building the totals is $O(n)$, once. Each draw is $O(\log n)$: 20 questions for a million households.

**Edge cases.** If nobody gave any hours there is no number to draw and the function returns nothing. Households with 0 hours share a total with the one before, and since the first total *greater* than the number is wanted, they can never be first.

**Follow-up: hours in fractions.** With weights such as 2.5, draw a real number from 0 up to the total and use the same predicate. Python's `random.choices` does this: it accepts running totals as `cum_weights` and finds each choice by binary search. It also caps the search at the last item, because a random fraction multiplied by the total may round up to the total itself, and then no item would qualify.

**Follow-up: the winner's chances are removed before the next draw.** Every total after the winner changes, so the next draw would cost $O(n)$ to prepare. Problem 18 builds a structure in which both steps are $O(\log n)$.

## Problem 9: One reading out of the ring

The weather buoy of Problem 5 is asked a second question. Its ring buffer holds readings in slots, rising from the oldest slot to the end and then on from slot 0. An engineer has a timestamp from another instrument and wants the slot that holds that exact reading, or nothing.

With `[1310, 1370, 1430, 1490, 1070, 1130, 1190, 1250]`, the reading taken at 1190 is in slot 6, and there is none for 1200.

**The usual way.** Look at the middle slot. At least one of the two halves is in plain rising order. Work out which, see whether the timestamp lies between its ends, and go to that half or to the other. That is correct, and it is a well-known source of errors: four branches, and equality to get right in each.

**A simpler way.** Problem 5 finds the oldest slot. Counting from there, the buffer is an ordinary sorted list, whose item number `i` is in slot `(oldest + i) % n`. One search finds the start and another finds the reading.

**One search is enough.** The buffer is not in order of time, but it *is* in order of something. Give each slot a pair: first, whether its reading is from the later stretch of slots, that is, at most the last slot's timestamp; second, the timestamp. Compare pairs as words are compared in a dictionary, first part first.

| Slot | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Timestamp | 1310 | 1370 | 1430 | 1490 | 1070 | 1130 | 1190 | 1250 |
| At most 1250? | no | no | no | no | yes | yes | yes | yes |

With *no* counting as smaller than *yes*, the pairs rise from left to right: the drop between slots 3 and 4 is hidden by the change in the first part. The timestamp being looked for gets a pair by the same rule. Then the question "is this slot's pair at least the wanted pair?" flips once, and the loop needs no new branches.

The last slot always answers *yes*, whatever time is wanted, so as in Problem 5 it can serve as `high`. For 1190, whose pair is (yes, 1190), the loop asks slot 3 (no, 1490: too small), slot 5 (yes, 1130: too small) and slot 6 (yes, 1190: far enough), and stops there. For 1500, whose pair is (no, 1500), it asks slot 3, which is too small, and then slots 5 and 4, whose first part settles the matter at once. It stops at slot 4, finds 1070 and not 1500, and reports that there is no such reading.

### Python
```python
def slot_of_time(stamps, when):
    if not stamps:
        return None
    last = stamps[-1]
    wanted = (when <= last, when)
    slot = first_yes(0, len(stamps) - 1, lambda i: (stamps[i] <= last, stamps[i]) >= wanted)
    return slot if stamps[slot] == when else None
```

### JavaScript
```javascript
function slotOfTime(stamps, when) {
  if (stamps.length === 0) return null;
  const last = stamps[stamps.length - 1];
  const wantedLate = when <= last;
  const reached = (i) => {
    const late = stamps[i] <= last;
    return late === wantedLate ? stamps[i] >= when : late;
  };
  const slot = firstYes(0, stamps.length - 1, reached);
  return stamps[slot] === when ? slot : null;
}
```

Python compares pairs item by item, and `False` is less than `True`. JavaScript has no such comparison for arrays (it would turn them into strings), so the code spells it out: if both parts agree, compare the times; otherwise the slot has been reached exactly when it is in the late stretch.

**Complexity.** One search, $O(\log n)$. For the day-long buffer of 86,400 slots that is at most 17 looks, against 34 for two searches. The saving is small. The gain that matters is that there is one case to get right.

**Edge cases.** In an unwrapped buffer every slot is in the late stretch, and the search is the ordinary one. A buffer of one slot asks nothing and goes straight to the final test, which is also what turns every missing time into nothing. As in Problem 5, repeated timestamps break the method.

**What to take away.** When a list is nearly in order, look for a key that puts it in order before you write a cleverer loop. The same trick searches a list sorted by falling values (use the negative), a list where all the even numbers come first and then the odd (use the remainder as the first part), and text sorted without regard to capitals (use the lower-case form).

## Problem 10: A hollow in the lake bed

A survey boat is looking for places to sink a small observatory. A suitable spot is a *hollow*: a point at least as deep as the points on either side of it. Points lie along a line across the lake, and the shore counts as depth 0. Every sounding takes twenty minutes, so the crew wants to find *any* hollow with as few soundings as possible.

Depths, in metres, though the crew does not know them yet:

| Point | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Depth | 4 | 12 | 21 | 17 | 9 | 5 | 8 | 11 | 14 | 13 | 10 | 12 | 16 | 12 | 9 | 3 |

There are three hollows: points 2, 8 and 12.

**What seems to rule out a search.** Nothing here is sorted. Ask at each point "is the next point no deeper than this one?" and the row reads no, no, yes, yes, yes, no, no, no, yes, yes, no, no, yes, yes, yes. It flips five times. Everything said so far says to walk away.

**The insight.** Go back to what the loop promises on any row at all. It returns a position that says *yes*, or the original `high`, just after a cell that says *no*, or at the original `low`. Now read that in terms of depth. A *yes* at `p` means the point after `p` is no deeper. A *no* just before `p` means that `p` is deeper than the point before it. Both together are the definition of a hollow. And at the ends the shore helps: point 0 is certainly deeper than the shore before it, and the last point is certainly deeper than the shore after it. We do not need the *first* flip. Any will do, and the loop always lands on one.

![A lake bed in profile with the soundings taken; four shrinking ranges end at a hollow 16 metres deep](06-lake-bed.svg)
<p align="center">Figure 9: Filled points were sounded; the search ends in the hollow at point 12 and never learns of the deeper one at point 2</p>

| Step | Range | Compare | Next point no deeper? |
| --- | --- | --- | --- |
| 1 | `[0, 15)` | point 7 is 11, point 8 is 14 | no |
| 2 | `[8, 15)` | point 11 is 12, point 12 is 16 | no |
| 3 | `[12, 15)` | point 13 is 12, point 14 is 9 | yes |
| 4 | `[12, 13)` | point 12 is 16, point 13 is 12 | yes |

Six different points were sounded out of sixteen. In the crew's words: if the bed is still going down at the middle, there must be a hollow further on, since it has to come up to the shore again.

### Python
```python
def any_hollow(depths):
    if not depths:
        return None
    return first_yes(0, len(depths) - 1, lambda i: depths[i] >= depths[i + 1])
```

### JavaScript
```javascript
function anyHollow(depths) {
  if (depths.length === 0) return null;
  return firstYes(0, depths.length - 1, (i) => depths[i] >= depths[i + 1]);
}
```

**Complexity.** Two soundings for each question, so at most $2 \log_2 n$ or so: 20 or fewer for a thousand points. Remembering the soundings already taken saves a few, as in step 4 above.

**Can it find the deepest point?** No, and no method can without looking everywhere. Suppose a method stops having skipped one point. The skipped point might be the deepest of all, and nothing sounded elsewhere rules that out. This is worth saying in an interview, because "find a hollow" and "find the deepest point" sound alike, and one costs 20 soundings where the other costs a thousand.

**Edge cases.** One point is a hollow. A flat bed gives *yes* everywhere and returns point 0, which is as deep as its neighbours. If the question demanded a point *strictly* deeper than both neighbours, a flat stretch would hide which way to go, and there might be no answer at all.

**Follow-up: a whole lake, measured on a grid.** Take the middle column of the grid and sound all of it, so that you have its deepest point. If the neighbour to the east is deeper, search the eastern half; otherwise keep the western half, including this column. Exercise 14 asks you to prove that this works and to code it. The cost is a column of soundings for each halving, and not a sounding for every cell.

The idea has a name in mathematics. A continuous curve that is below zero at one end and above it at the other must cross zero in between, and halving will find a crossing, though not necessarily the only one. Many programs that solve equations numerically begin in this way.

## Problem 11: Which booth will serve you?

A ferry terminal has several check-in booths. Booth `i` takes a fixed number of minutes for every traveller. All booths open at minute 0. Whenever one or more booths are free, the next traveller in the single queue goes to the lowest-numbered free booth. You are at place `place` in the queue, counting from 1. Which booth will you go to?

With booths that take 4, 7 and 3 minutes, and you in place 10, the answer is booth 1, at minute 12.

**The slow way.** Play the queue forward. Keep the booths in a heap by the time each becomes free, as in Chapter 8, Heaps, and send one traveller at a time. For ten travellers that is the right thing to do. It costs $O(p \log b)$ for place $p$ and $b$ booths. If the "travellers" are messages and you want to know which of 50 machines handles message number 10<sup>12</sup>, it is hopeless.

**The insight.** You do not need to know who went where. By minute `t`, a booth that takes `m` minutes has started serving at minutes 0, `m`, `2m` and so on, which is `t // m + 1` travellers. Add this over the booths and you know how many people have been called by minute `t`, without playing anything. The total never falls as `t` grows. So the first minute at which at least `place` people have been called is the minute at which you are called.

That gives *when*, and the question was *which*. The answer to a search is a number, and it is common to need one more step to turn it into the thing asked for. Here, count how many people had been called one minute earlier. The booths that come free at exactly your minute are those whose time divides it. They call the next people in order of booth number. Walk along them until your turn comes.

| Step | Range | Minute | Called by then | At least 10? |
| --- | --- | --- | --- | --- |
| 1 | `[0, 27)` | 13 | 4 + 2 + 5 = 11 | yes |
| 2 | `[0, 13)` | 6 | 2 + 1 + 3 = 6 | no |
| 3 | `[7, 13)` | 10 | 3 + 2 + 4 = 9 | no |
| 4 | `[11, 13)` | 12 | 4 + 2 + 5 = 11 | yes |
| 5 | `[11, 12)` | 11 | 3 + 2 + 4 = 9 | no |

![Three booths with their travellers as blocks along a time line; travellers 10 and 11 start at minute 12](06-booths.svg)
<p align="center">Figure 10: Nine travellers have been called before minute 12; at minute 12 booth 1 takes the tenth and booth 3 the eleventh</p>

By minute 11, nine people have been called. At minute 12, booth 1 is free (12 is a multiple of 4), booth 2 is not, and booth 3 is. So booth 1 calls person 10.

### Python
```python
def booth_for(minutes, place):
    if place < 1 or not minutes:
        return None

    def called_by(moment):
        return sum(moment // each + 1 for each in minutes)

    moment = first_yes(0, (place - 1) * min(minutes), lambda t: called_by(t) >= place)
    called = called_by(moment - 1) if moment > 0 else 0
    for number, each in enumerate(minutes, 1):
        if moment % each == 0:
            called += 1
            if called == place:
                return number
```

### JavaScript
```javascript
function boothFor(minutes, place) {
  if (place < 1 || minutes.length === 0) return null;
  const calledBy = (moment) => minutes.reduce((sum, each) => sum + Math.floor(moment / each) + 1, 0);
  const moment = firstYes(0, (place - 1) * Math.min(...minutes), (t) => calledBy(t) >= place);
  let called = moment > 0 ? calledBy(moment - 1) : 0;
  for (let i = 0; i < minutes.length; i++) {
    if (moment % minutes[i] === 0) {
      called++;
      if (called === place) return i + 1;
    }
  }
  return null;
}
```

**The upper end.** The quickest booth alone would call person `place` at minute `(place - 1) * min(minutes)`, and the other booths can only help. So that minute is a certain *yes*, as `high` must be.

**Complexity.** Each count costs $O(b)$, and there are $O(\log(p \cdot m))$ of them, where $m$ is the quickest booth's time. For message 10<sup>12</sup> on 50 machines, that is about 45 counts of 50 divisions.

**Edge cases.** If your place is no more than the number of booths, the moment is 0 and you go to the booth with your own number. In JavaScript the product must stay below $2^{53}$. Two booths that come free together are taken in order of number, because the loop walks them in that order.

**Follow-ups.** If booth `i` opens at minute `opens[i]`, its count is 0 before that and `(t - opens[i]) // m + 1` afterwards; the range must stretch to match. If service times vary from one traveller to the next, there is no formula for the count, and you are back to playing the queue forward.

## Problem 12: The widest crate that gets through

A museum is moving a sculpture in a cubic crate. The rooms are joined by doors of different widths. What is the widest crate that can be carried from the loading bay to the gallery? The porters add a condition: every door means putting the crate down and measuring, so the route may pass through at most `most_doors` doors.

| Door | Width, cm | Door | Width, cm |
| --- | --- | --- | --- |
| Loading bay – workshop | 180 | Workshop – annexe | 110 |
| Workshop – store | 150 | Annexe – gallery | 170 |
| Store – hall | 160 | Loading bay – annexe | 90 |
| Hall – gallery | 140 | Hall – annexe | 100 |
| Loading bay – store | 120 | | |

Without the condition the answer is 140 cm, by way of the workshop, the store and the hall. With at most three doors it is 120 cm, and with at most two it is 90 cm.

![Six rooms joined by doors with their widths; the best route follows doors of 180, 150, 160 and 140](06-museum-doors.svg)
<p align="center">Figure 11: With 140 cm, only the solid doors can be used, and they still join the loading bay to the gallery</p>

**The slow way.** Try every route and take the best of their narrowest doors. The number of routes grows exponentially with the number of rooms.

**The insight.** Fix the width of the crate, and the widths stop mattering. Every door is now open or shut, and "can we get from here to there through at most so many open doors?" is a breadth-first search, from Chapter 11, Graphs. A narrower crate can use every door that a wider one can, so the row of widths goes *gets through, gets through, stuck, stuck*. The answer is the last width that gets through.

**Which widths to try?** You could search every whole number from 1 to 180. But the answer is always the width of some door: if a crate of 135 cm gets through, all the doors on its route are at least 135, and since the narrowest of them has one of the listed widths, a crate of exactly that width gets through too. So search the *list of door widths*, sorted, and let the loop run over positions in it. This has two advantages. The number of guesses depends on how many different widths there are and not on how large they are. And the answer is exact even if the widths are fractions.

The nine widths are 90, 100, 110, 120, 140, 150, 160, 170 and 180. Without a limit on doors:

| Step | Range | Width tried | Rooms reached from the loading bay | Stuck? |
| --- | --- | --- | --- | --- |
| 1 | `[0, 9)` | 140 | all of them | no |
| 2 | `[5, 9)` | 170 | workshop | yes |
| 3 | `[5, 7)` | 160 | workshop | yes |
| 4 | `[5, 6)` | 150 | workshop, store, hall | yes |

The first width that is stuck is at position 5, so the answer is at position 4: 140.

### Python
```python
def widest_crate(rooms, doors, start, goal, most_doors=None):
    limit = rooms if most_doors is None else most_doors
    beside = [[] for _ in range(rooms)]
    for a, b, width in doors:
        beside[a].append((b, width))
        beside[b].append((a, width))
    widths = sorted({width for _, _, width in doors})

    def stuck(crate):
        seen, edge = {start}, [start]
        for _ in range(limit):
            beyond = []
            for room in edge:
                for other, width in beside[room]:
                    if width >= crate and other not in seen:
                        seen.add(other)
                        beyond.append(other)
            edge = beyond
        return goal not in seen

    place = first_yes(0, len(widths), lambda i: stuck(widths[i]))
    return widths[place - 1] if place > 0 else None
```

### JavaScript
```javascript
function widestCrate(rooms, doors, start, goal, mostDoors = rooms) {
  const beside = Array.from({ length: rooms }, () => []);
  for (const [a, b, width] of doors) {
    beside[a].push([b, width]);
    beside[b].push([a, width]);
  }
  const widths = [...new Set(doors.map((door) => door[2]))].sort((a, b) => a - b);
  const stuck = (crate) => {
    const seen = new Set([start]);
    let edge = [start];
    for (let round = 0; round < mostDoors && edge.length > 0; round++) {
      const beyond = [];
      for (const room of edge) {
        for (const [other, width] of beside[room]) {
          if (width >= crate && !seen.has(other)) {
            seen.add(other);
            beyond.push(other);
          }
        }
      }
      edge = beyond;
    }
    return !seen.has(goal);
  };
  const place = firstYes(0, widths.length, (i) => stuck(widths[i]));
  return place > 0 ? widths[place - 1] : null;
}
```

**Complexity.** With $V$ rooms, $E$ doors and $W$ different widths, each search of the building is $O(V + E)$, and there are $O(\log W)$ of them. Sorting the widths adds $O(E \log E)$.

**Is binary search needed at all?** Without the porters' condition, no. Add the doors one at a time, widest first, joining rooms with the union-find structure of Chapter 11, and stop when the loading bay and the gallery fall into one group. The door just added is the answer. That needs one pass. But union-find only knows that two rooms are joined, not by how many doors, so the condition defeats it. The binary search does not care: all that changed is one line of the check. This is the great convenience of the pattern. When an interviewer adds a rule, ask first whether the rule leaves the row in order. If it does, only the check has to change.

**Edge cases.** If even the narrowest width gets nowhere, there is no route and the function returns nothing. The two rooms are assumed to be different. Several doors between the same two rooms cause no trouble.

## Problem 13: The lowest point of the flood wall

A river town has a wall of sandbags in sections, and its strength is that of its lowest section. A lorry brings `pallets` pallets of bags. One pallet raises any `reach` neighbouring sections by one course each. How high can the lowest section be made?

Sections of `[12, 7, 9, 5, 14, 6, 8, 3]` courses, a reach of 3 and 10 pallets give an answer of 9.

**The slow way.** Put down one pallet at a time, starting it at the lowest section, or at the leftmost of them if there are several. Tested against every possible arrangement on thousands of small walls, this rule never fell short. But each pallet needs a pass along the wall to find the lowest point. With 100,000 sections and a hundred million pallets that is 10<sup>13</sup> steps, and the rule is not easy to prove correct either.

**A tempting shortcut.** Centre each pallet *on* the lowest section, since that is where help is needed. Take sections of 2, 1 and 1 courses, a reach of 2 and one pallet. If the pallet is placed over sections 0 and 1, the last section is still at 1. Placed over sections 1 and 2 it lifts both low sections, and the answer is 2. A low section says that a pallet must cover it, but not which of its neighbours should share the benefit.

**The insight.** Fix the level first. "Can every section be brought to at least `level` with these pallets?" can be answered from left to right without any choice at all. Look at the leftmost section that is too low. Some pallets must cover it, exactly as many as it lacks. Everything to its left is already high enough, so there is no reason for those pallets to reach in that direction: start them *at* this section, and they help as many later sections as they can. Then move on to the next section, counting the courses it has already been given.

| Section | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Courses now | 12 | 7 | 9 | 5 | 14 | 6 | 8 | 3 |
| Given by earlier pallets | 0 | 0 | 2 | 2 | 2 | 2 | 1 | 1 |
| Lacking for level 9 | 0 | 2 | 0 | 2 | 0 | 1 | 0 | 5 |

The pallets needed are 2 + 2 + 1 + 5 = 10, exactly what the lorry brings.

A pallet that starts at section 7 would hang over the end of the wall. Slide it back until it fits: it still covers section 7, and the extra height it gives sections 5 and 6 does no harm. That is why the check may ignore the end of the wall, and why the figure shows six pallets on the last three sections.

![Eight sections with their courses and the courses added, all reaching at least level 9](06-flood-wall.svg)
<p align="center">Figure 12: Ten pallets bring every section to level 9; the brackets show which three sections each group of pallets covers</p>

**Keeping count cheaply.** Adding to `reach` sections for every pallet would make the check $O(n \cdot reach)$. The difference marks of Chapter 4, Running Totals, avoid that. When `lack` pallets start at section `i`, add `lack` to a running `lift` and write it down against section `i + reach`, where it stops. On reaching that section, subtract it.

The search is for the first level that *fails*. The lowest section can always be kept as it is, and it cannot be raised by more than one course per pallet, so the range starts one above the lowest section and ends just after the lowest plus the pallets.

| Step | Range | Level | Pallets needed | More than 10? |
| --- | --- | --- | --- | --- |
| 1 | `[4, 14)` | 9 | 10 | no |
| 2 | `[10, 14)` | 12 | 16 | yes |
| 3 | `[10, 12)` | 11 | 14 | yes |
| 4 | `[10, 11)` | 10 | 12 | yes |

### Python
```python
def raise_lowest(courses, reach, pallets):
    size = len(courses)

    def too_high(level):
        stops = [0] * (size + 1)
        lift = used = 0
        for i, height in enumerate(courses):
            lift -= stops[i]
            lack = level - height - lift
            if lack > 0:
                used += lack
                lift += lack
                stops[min(size, i + reach)] += lack
        return used > pallets

    lowest = min(courses)
    return first_yes(lowest + 1, lowest + pallets + 1, too_high) - 1
```

### JavaScript
```javascript
function raiseLowest(courses, reach, pallets) {
  const size = courses.length;
  const tooHigh = (level) => {
    const stops = new Array(size + 1).fill(0);
    let lift = 0;
    let used = 0;
    for (let i = 0; i < size; i++) {
      lift -= stops[i];
      const lack = level - courses[i] - lift;
      if (lack > 0) {
        used += lack;
        lift += lack;
        stops[Math.min(size, i + reach)] += lack;
      }
    }
    return used > pallets;
  };
  const lowest = Math.min(...courses);
  return firstYes(lowest + 1, lowest + pallets + 1, tooHigh) - 1;
}
```

**Complexity.** Each check is one pass, $O(n)$, and there are $O(\log P)$ of them for $P$ pallets. A hundred million pallets on 100,000 sections take 27 passes, or 2.7 million steps.

**Edge cases.** With no pallets the range is empty and the lowest section comes back unchanged. If `reach` is longer than the wall, every pallet covers everything and the answer is the lowest plus the pallets. A reach of 1 is the case of independent sections. The wall must have at least one section.

**Where the pattern earns its keep.** The direct question, "where should the pallets go?", has a vast number of arrangements. The fixed-level question has one forced move after another. Turning "how good can it be?" into "can it be this good?" takes away the freedom that made the problem hard, and the price is a factor of about 27.

## Problem 14: The best average over a long enough stretch

A sawmill dries timber in a solar kiln. A batch must stay in for at least `least` days in a row, and may stay longer. Given the hours of sun recorded each day, which stretch would have had the highest average? Return that average.

With sun of `[3, 8, 2, 9, 7, 1, 9, 8, 2, 4]` hours and at least 4 days, the best is 6.8 hours a day, over the five days numbered 3 to 7: 9, 7, 1, 9 and 8.

**A plausible wrong answer.** "The shortest stretch allowed must be the best, because more days dilute it." So slide a window of exactly 4 days. The best that any four days reach is 26 hours, for instance 9 + 7 + 1 + 9, which is 6.5 a day. The day after those four had 8 hours, and taking it in raises the average instead of diluting it.

There is a true statement near the false one. A stretch of `2 * least` days or more can be cut into two parts that are each long enough, and one of the two has an average at least as high as the whole. So only lengths from `least` to `2 * least - 1` need trying, and with running totals that is $O(n \cdot least)$. It is a good answer for a batch of 4 days. For a minimum of 5,000 in a record of a million it is slow.

**The insight.** "Is there a stretch with an average of at least `a`?" becomes easy once `a` is subtracted from every day. The average of a stretch is at least `a` exactly when the sum of its *shifted* values is at least 0. The division has gone, and what is left is a question about running totals: are there two totals, at least `least` days apart, of which the later is no smaller than the earlier? One pass answers that, carrying the lowest total seen so far among those far enough back.

![Running totals after subtracting 6 and after subtracting 7, with days 3 and 8 marked on both](06-shifted-sun.svg)
<p align="center">Figure 13: With guess 6 the total rises from −5 after three days to −1 after eight, so some average is at least 6; with guess 7 no total is as high as one four or more days before it</p>

If some stretch averages at least 6.5, the same stretch averages at least 6, so the row flips once. But the guesses are now real numbers. There is no "next" guess after 6.8, and `low < high` may stay true for ever, so the loop needs a change. Halve a fixed number of times instead. Each halving gains one binary digit, and 60 of them use up all the precision that a number of this size has.

### Python
```python
def best_average(sun, least):
    if least < 1 or least > len(sun):
        return None

    def reachable(guess):
        total = behind = lowest = 0
        for i, hours in enumerate(sun):
            total += hours - guess
            if i >= least:
                behind += sun[i - least] - guess
                lowest = min(lowest, behind)
            if i >= least - 1 and total >= lowest:
                return True
        return False

    low, high = min(sun), max(sun)
    for _ in range(60):
        middle = (low + high) / 2
        if reachable(middle):
            low = middle
        else:
            high = middle
    return low
```

### JavaScript
```javascript
function bestAverage(sun, least) {
  if (!(least >= 1 && least <= sun.length)) return null;
  const reachable = (guess) => {
    let total = 0;
    let behind = 0;
    let lowest = 0;
    for (let i = 0; i < sun.length; i++) {
      total += sun[i] - guess;
      if (i >= least) {
        behind += sun[i - least] - guess;
        lowest = Math.min(lowest, behind);
      }
      if (i >= least - 1 && total >= lowest) return true;
    }
    return false;
  };
  let low = Math.min(...sun);
  let high = Math.max(...sun);
  for (let round = 0; round < 60; round++) {
    const middle = (low + high) / 2;
    if (reachable(middle)) low = middle;
    else high = middle;
  }
  return low;
}
```

`total` is the sum of the shifted values up to today, and `behind` is the same sum up to `least` days ago. `low = middle` is safe here because this loop counts its rounds and cannot get stuck.

**Which end to return.** `low` starts at the smallest day, which every stretch reaches, and is only ever moved to a guess that was reached. So there is always a stretch that averages at least `low`. Nobody promises that for `high`. Return the end whose meaning you can state.

**Complexity.** 60 passes of $O(n)$, whatever `least` is.

**Edge cases.** If every day is the same, `low` equals `high` from the start and the answer is that value. With `least` equal to the whole record there is one stretch, and with `least = 1` the answer is the sunniest day. Expect the result to be off in the last digit or two: compare with a tolerance, never with `==`.

**Follow-up: the exact answer, and in fewer rounds.** The check knows more than it says. When it finds the pair of totals furthest apart, it has found a real stretch, and that stretch has a real average, which is usually well above the guess. So do not halve: move the guess to that average, and repeat until no stretch does better. In a test over 2,000 made-up records of 200 days, this took 7 rounds at most and between 3 and 4 on average, against 60 halvings, and it ends on an exact fraction together with the stretch that gives it. The method is known as Dinkelbach's algorithm and works for many problems of the form "the best ratio". It asks more of the check, which must find the *best* stretch for a guess, where halving needs only a yes or a no.

## Problem 15: Kayaks over the portage

A paddling club has reached a waterfall, and the kayaks must be carried round it in one trip. Each kayak has a weight. Each paddler can carry one kayak, up to a personal limit. The club also has a few carrying harnesses; a paddler who wears one can carry `boost` kilograms more. At most how many kayaks can go in this trip?

| Kayaks, kg | 16 | 18 | 21 | 24 | 27 | 33 | 35 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Paddlers' limits, kg | 14 | 17 | 19 | 22 | 26 | 28 | 30 |

With one harness that adds 6 kg, the answer is 6.

**A plausible rule.** Take the kayaks from lightest to heaviest. Give each to the weakest paddler who can manage it unaided, and use a harness only when nobody can. It sounds economical, and it fails on two kayaks of 20 and 26 kg, two paddlers with limits of 15 and 21, and two harnesses of 6. The rule gives the 20 to the stronger paddler, unaided. Then the 26 is out of reach, since 15 + 6 is 21. But the stronger paddler could have carried the 26 with a harness, and the weaker one the 20 with the other. Saving a harness on a light kayak cost a heavy one.

**The insight.** There are two decisions here, *how many* and *who carries what*, and they get in each other's way. Search over the first, and the second becomes easier. If exactly `count` kayaks are to go, they may as well be the `count` lightest, and the carriers may as well be the `count` strongest paddlers. And if some number of kayaks can go, so can one fewer. So the row of counts is *yes, yes, yes, no, no*, and all that is needed is a check for given kayaks and given paddlers.

**The check.** Start with the *heaviest* kayak, because it has the fewest possible carriers.

- If the strongest free paddler can carry it unaided, let that paddler take it. Somebody must carry this kayak. If a good plan gives it to someone weaker, swap the loads of the two paddlers: the strongest manages this one without a harness, and the other gets a kayak that is no heavier than the one put down.
- Otherwise whoever takes it needs a harness. Give it to the *weakest* free paddler who can carry it with one. Again a swap shows that this is safe: any stronger paddler can take over whatever the weakest would have carried.
- If nobody can, even with a harness, or no harness is left, this count fails.

![Seven kayaks above seven paddlers, joined by lines; the 33 kg kayak goes to the paddler with limit 28 and a harness](06-kayaks.svg)
<p align="center">Figure 14: Six kayaks with one harness; the harness goes to the paddler with limit 28, which leaves the strongest free for the 27 kg kayak</p>

The check for 6 kayaks begins with the 33 kg kayak. The strongest paddler manages only 30, so a harness is needed. With 6 kg more, the paddlers with limits of 28 and 30 could both do it, and the weaker of the two gets it. The remaining kayaks of 27, 24, 21, 18 and 16 go to 30, 26, 22, 19 and 17, all unaided. For 7 kayaks, the 35 takes the only harness, and then nobody can lift the 33.

**Making it quick.** The paddlers who could carry the present kayak with a harness form a group. As the kayaks get lighter, the group only gains members, always weaker than those already in it. So keep it in a double-ended queue: new members join at the back, the strongest is at the front and the weakest at the back. Both choices above are then a single step.

### Python
```python
from collections import deque


def most_kayaks(kayaks, limits, harnesses, boost):
    boats = sorted(kayaks)
    crew = sorted(limits, reverse=True)

    def fails(count):
        spare, joined, able = harnesses, 0, deque()
        for weight in reversed(boats[:count]):
            while joined < count and crew[joined] + boost >= weight:
                able.append(crew[joined])
                joined += 1
            if able and able[0] >= weight:
                able.popleft()
            elif able and spare > 0:
                able.pop()
                spare -= 1
            else:
                return True
        return False

    return first_yes(1, min(len(boats), len(crew)) + 1, fails) - 1
```

### JavaScript
```javascript
function mostKayaks(kayaks, limits, harnesses, boost) {
  const boats = [...kayaks].sort((a, b) => a - b);
  const crew = [...limits].sort((a, b) => b - a);
  const fails = (count) => {
    const able = [];
    let front = 0;
    let joined = 0;
    let spare = harnesses;
    for (let i = count - 1; i >= 0; i--) {
      const weight = boats[i];
      while (joined < count && crew[joined] + boost >= weight) able.push(crew[joined++]);
      if (front < able.length && able[front] >= weight) front++;
      else if (front < able.length && spare > 0) {
        able.pop();
        spare--;
      } else return true;
    }
    return false;
  };
  return firstYes(1, Math.min(boats.length, crew.length) + 1, fails) - 1;
}
```

**Complexity.** Each paddler enters the queue once and leaves at most once, so a check is $O(n)$ after sorting. With $O(\log n)$ checks the search costs no more than the sort: $O(n \log n)$ in all.

**Edge cases.** No kayaks, or no paddlers, gives an empty range and the answer 0. With no harnesses the method is the plain one: heaviest to strongest. A boost of 0 makes the harnesses useless and must give the same answer as having none, which is a good test.

**What to take from it.** The searched quantity need not be a weight, a time or a distance. "How many can we do?" can be searched whenever doing fewer is never harder. The gain is that the check knows exactly which items take part.

## Problem 16: The middle time of two heats

A swimming race was held in two heats. Each has a list of finishing times in seconds, already in order. What was the middle time over both heats together? With 17 swimmers, that is the 9th smallest. In general, find the `k`-th smallest of two sorted lists.

| Heat | Times |
| --- | --- |
| 1 | 612, 640, 655, 671, 702, 718, 745, 790 |
| 2 | 598, 633, 648, 660, 664, 690, 699, 731, 760 |

The 9th smallest is 671.

**The slow way.** Merge the lists as in Chapter 1 and stop at the `k`-th item: $O(k)$. For two heats nobody would do more. But let each list be a hundred million sorted records on a different machine. Merging moves half of the data over the network, to find one number.

**The insight.** Think of the `k` smallest times as already chosen. Some number `i` of them came from heat 1, and they must be the *first* `i` of heat 1. The other `k - i` are the first `k - i` of heat 2. So the whole question is one number: how many of the first `k` came from heat 1?

Is `i` large enough? Look at the first time in heat 1 that would be left out, `first[i]`, and the last time in heat 2 that would be taken, `second[k - i - 1]`. If the one left out is smaller than the one taken, the choice is wrong, and more of heat 1 is needed. If it is at least as large, `i` is enough. As `i` grows, `first[i]` rises and `second[k - i - 1]` falls, so the row flips once.

![Two rows of finishing times, slid so that one vertical line cuts four from the first and five from the second](06-two-races.svg)
<p align="center">Figure 15: The line takes 4 times from heat 1 and 5 from heat 2; every time on its left is at most every time on its right</p>

| Step | Range for `i` | `i` | Left out of heat 1 | Taken last from heat 2 | Enough? |
| --- | --- | --- | --- | --- | --- |
| 1 | `[0, 8)` | 4 | 702 | 664 (5 taken) | yes |
| 2 | `[0, 4)` | 2 | 655 | 699 (7 taken) | no |
| 3 | `[3, 4)` | 3 | 671 | 690 (6 taken) | no |
| end | `[4, 4)` | 4 | | | |

Four come from heat 1 and five from heat 2. The `k`-th smallest is the larger of the two last times taken, 671 and 664.

### Python
```python
def kth_finish(first, second, k):
    if not 1 <= k <= len(first) + len(second):
        return None
    low, high = max(0, k - len(second)), min(k, len(first))
    taken = first_yes(low, high, lambda i: first[i] >= second[k - i - 1])
    lasts = []
    if taken > 0:
        lasts.append(first[taken - 1])
    if taken < k:
        lasts.append(second[k - taken - 1])
    return max(lasts)
```

### JavaScript
```javascript
function kthFinish(first, second, k) {
  if (!(k >= 1 && k <= first.length + second.length)) return null;
  const low = Math.max(0, k - second.length);
  const high = Math.min(k, first.length);
  const taken = firstYes(low, high, (i) => first[i] >= second[k - i - 1]);
  const lasts = [];
  if (taken > 0) lasts.push(first[taken - 1]);
  if (taken < k) lasts.push(second[k - taken - 1]);
  return Math.max(...lasts);
}
```

**The range is what makes it safe.** Heat 2 has only so many times, so at least `k - len(second)` must come from heat 1; and no more than `k`, or the whole of heat 1, can. Inside that range both reads always exist: `i` is less than `len(first)`, and `k - i - 1` is between 0 and `len(second) - 1`. Many published versions of this method pad the lists with infinities to avoid running off the ends. Choosing the range correctly makes the padding unnecessary.

**Complexity.** $O(\log \min(k, m))$ for a first list of length $m$. Pass the shorter list first and the search is over the shorter one. For the two machines with a hundred million records each, about 27 questions, and each needs one record from each side.

**Edge cases.** One heat may be empty: then the range is a single point and the answer comes from the other. Equal times in both heats are no problem, because `>=` accepts a tie, and either choice gives the same value. For an even number of swimmers, the usual middle is the average of two calls, with `k` equal to half and to half plus one.

**Follow-up: ten heats.** "How many came from heat 1" no longer fixes the rest. Search the *times* instead, as Problem 7 searched prices: count how many finishes were at most `t`, with one binary search in each list, and find the first `t` with a count of at least `k`. That takes a search inside each step of a search, $O(h \log n)$ for a guess with $h$ heats, and about 20 to 30 guesses. Exercise 11 does it for school classes.

## Problem 17: Two camera housings and a deep lake

A maker of underwater cameras has a new housing and wants to know how deep it can go. The lake is 100 metres deep. A housing lowered to a depth it can stand comes up as good as new. Lowered too deep, it floods and is ruined. All housings are alike. There are two samples. In the worst case, how many lowerings are needed to find the greatest safe depth to the metre?

**Halving goes wrong.** Lower the first to 50 metres. If it floods, one housing is left, and it must not be lost before the answer is known. So it goes to 1 metre, 2 metres, 3 metres, up to 49: fifty lowerings in all. Halving assumes that both answers leave you equally well placed. Here a *yes, it floods* costs a housing and a *no* costs nothing.

**The insight.** Turn the question round, as so often in this chapter. Do not ask how many lowerings a depth needs. Ask how many metres can be told apart with a given number of lowerings and housings; call it `reach(t, h)`. Consider the first lowering. If the housing floods, the depths above that point must be settled with one lowering and one housing fewer, so there may be `reach(t - 1, h - 1)` of them. If it survives, the depths below are settled with one lowering fewer and all the housings, so there may be `reach(t - 1, h)` of those. The depth just tested adds one:

$$reach(t, h) = reach(t-1, h-1) + 1 + reach(t-1, h)$$

With no lowerings or no housings the reach is 0. This is a small table of the kind in Chapter 13, Dynamic Programming.

| Lowerings | 1 | 2 | 3 | 4 | 5 | … | 13 | 14 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Reach with one housing | 1 | 2 | 3 | 4 | 5 | … | 13 | 14 |
| Reach with two | 1 | 3 | 6 | 10 | 15 | … | 91 | 105 |

Thirteen lowerings settle 91 metres and fourteen settle 105, so the lake needs 14. The table also says where to go first: with 14 lowerings in hand, the first depth can be `reach(13, 1) + 1 = 14` metres, because 13 lowerings are just enough to step through the 13 metres above it with the other housing. If the housing survives, 13 lowerings are left, so go 13 metres further, then 12, and so on.

![Depths of successive lowerings: 14, 27, 39, 50, a flood at 60, then 51 to 56 one metre at a time](06-housings.svg)
<p align="center">Figure 16: A housing that is safe to 55 metres; the first floods at 60 on the fifth lowering, the second steps down from 51 and floods at 56; the dashed line is the path if nothing floods</p>

### Python
```python
def deepest_safe(depth, housings, survives):
    if housings < 1:
        return None
    reach = [[0] * (housings + 1)]
    while reach[-1][housings] < depth:
        row = reach[-1]
        reach.append([0] + [row[h - 1] + 1 + row[h] for h in range(1, housings + 1)])
    left = len(reach) - 1
    safe, deepest = 0, depth
    while safe < deepest:
        left -= 1
        trial = min(deepest, safe + reach[left][housings - 1] + 1)
        if survives(trial):
            safe = trial
        else:
            deepest = trial - 1
            housings -= 1
    return safe
```

### JavaScript
```javascript
function deepestSafe(depth, housings, survives) {
  if (housings < 1) return null;
  const reach = [new Array(housings + 1).fill(0)];
  while (reach[reach.length - 1][housings] < depth) {
    const row = reach[reach.length - 1];
    reach.push(row.map((_, h) => (h === 0 ? 0 : row[h - 1] + 1 + row[h])));
  }
  let left = reach.length - 1;
  let safe = 0;
  let deepest = depth;
  while (safe < deepest) {
    left--;
    const trial = Math.min(deepest, safe + reach[left][housings - 1] + 1);
    if (survives(trial)) safe = trial;
    else {
      deepest = trial - 1;
      housings--;
    }
  }
  return safe;
}
```

The loop is a relation of `first_yes`. It keeps a range that must hold the answer and shrinks it at every step. Only the place where it asks has moved.

| Housings | 1 | 2 | 3 | 4 | 5 | 7 | 10 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Lowerings for 100 m | 100 | 14 | 9 | 8 | 7 | 7 | 7 |
| Lowerings for 1,000 m | 1,000 | 45 | 19 | 13 | 11 | 11 | 10 |

The second housing is worth a great deal, the third something, and beyond that there is little to gain: 7 is the number of binary digits of 100, and 10 that of 1,000. With as many housings as binary digits you can afford every *yes*, and the method becomes ordinary halving.

**Complexity.** With $h$ housings and $t$ lowerings the table costs $O(t \cdot h)$, and $t$ is at most the depth.

**Edge cases.** A lake of depth 0 needs no lowerings. If the housing survives at the bottom, the answer is the whole depth, and the plan is cut short there by `min`. A housing that floods at 1 metre gives 0.

**The general rule.** Halving is right when both answers cost the same and leave the same kind of problem behind. When they do not, split so that the *remaining cost* is equal on both sides, not the remaining size. If a failed test of a web server means an hour of repairs and a passed test costs a minute, no engineer should start in the middle. Start low and take careful steps up.

## Problem 18: The k-th free berth

A marina has berths numbered from the harbour mouth. Boats come and go all day. The harbour master often says "send this one to the 5th free berth from the mouth", or the 40th, or the last. The list of free berths changes with every arrival and departure.

There are 12 berths, and 2, 3, 6, 7 and 11 are taken. The free ones are 1, 4, 5, 8, 9, 10 and 12, so the 5th free berth is number 9.

**Two slow ways.** Keep a sorted list of free berths. The `k`-th is found in one step, but removing a berth from the list moves everything after it: $O(n)$ for each arrival. Or keep one mark for each berth. An arrival is then one step, and finding the `k`-th free berth means counting from the start. Each way makes one operation cheap by making the other expensive.

As in Problem 8, running totals of the free berths would let us search. "Are there at least `k` free berths up to here?" is a row that flips once. But a single arrival changes every total after it.

**The insight.** Store the counts in blocks. Slot `i` holds the number of free berths in a block that ends at berth `i`, and the length of the block is the largest power of two that divides `i`. This is the Fenwick tree that Chapter 4, Running Totals, uses for totals that change. An arrival touches only the blocks that contain the berth: at most one of each length, so $O(\log n)$ of them.

![Blocks of lengths 8, 4, 2 and 1 above a row of twelve berths, four of them numbered in the order they are examined](06-berth-blocks.svg)
<p align="center">Figure 17: Looking for the 5th free berth; the circles give the order in which slots 8, 12, 10 and 9 are read</p>

Chapter 4 finds a total by adding blocks together, so a binary search over totals would take $O(\log n)$ questions of $O(\log n)$ steps each. The blocks allow something better. Start at the mouth of the harbour with `k = 5`, and try steps of 8, 4, 2 and 1.

| Step length | Block that would be passed | Free berths in it | Still needed | Decision |
| --- | --- | --- | --- | --- |
| 8 | 1 to 8 | 4 | 5 | fewer than needed: pass it, 1 still needed |
| 4 | 9 to 12 | 3 | 1 | enough here: do not pass |
| 2 | 9 to 10 | 2 | 1 | enough here: do not pass |
| 1 | 9 | 1 | 1 | enough here: do not pass |

We have passed 8 berths, and the one we want is the next, number 9. Each question reads one stored number. A *no, not enough yet* moves on by the whole step, and a *yes* stays where it is and halves the step. This form of binary search builds the answer one binary digit at a time, from the largest digit down.

### Python
```python
class BerthBoard:
    def __init__(self, berths):
        self.berths = berths
        self.free = berths
        self.blocks = [i & -i for i in range(berths + 1)]
        self.taken = set()

    def _change(self, berth, by):
        self.free += by
        while berth <= self.berths:
            self.blocks[berth] += by
            berth += berth & -berth

    def take(self, berth):
        if berth not in self.taken:
            self.taken.add(berth)
            self._change(berth, -1)

    def release(self, berth):
        if berth in self.taken:
            self.taken.remove(berth)
            self._change(berth, 1)

    def kth_free(self, k):
        if not 1 <= k <= self.free:
            return None
        passed = 0
        step = (1 << self.berths.bit_length()) // 2
        while step > 0:
            block = passed + step
            if block <= self.berths and self.blocks[block] < k:
                passed = block
                k -= self.blocks[block]
            step //= 2
        return passed + 1
```

### JavaScript
```javascript
function BerthBoard(berths) {
  const blocks = Array.from({ length: berths + 1 }, (_, i) => i & -i);
  const taken = new Set();
  let free = berths;
  const change = (berth, by) => {
    free += by;
    for (let i = berth; i <= berths; i += i & -i) blocks[i] += by;
  };
  this.take = (berth) => {
    if (taken.has(berth)) return;
    taken.add(berth);
    change(berth, -1);
  };
  this.release = (berth) => {
    if (taken.delete(berth)) change(berth, 1);
  };
  this.kthFree = (k) => {
    if (!(k >= 1 && k <= free)) return null;
    let passed = 0;
    let need = k;
    let step = 1;
    while (step * 2 <= berths) step *= 2;
    for (; step >= 1; step /= 2) {
      const block = passed + step;
      if (block <= berths && blocks[block] < need) {
        passed = block;
        need -= blocks[block];
      }
    }
    return passed + 1;
  };
}
```

`i & -i` is the largest power of two that divides `i`, which is both the length of block `i` and, while all berths are free, the number of free berths in it. So the starting table is written down at once.

**Why reading one block is enough.** When a step of length `step` is tried, `passed` is a multiple of `2 * step`. So the block that ends at `passed + step` begins just after `passed` and has length `step`: exactly the berths that would be passed. Steps must be tried from long to short for this to hold.

**Complexity.** $O(\log n)$ for an arrival, a departure or a question; $O(n)$ to set up. For a million berths each takes about 20 steps.

**Edge cases.** Asking for more berths than are free returns nothing. Taking a berth twice, or releasing one that is free, changes nothing. A marina of size 0 answers nothing to everything.

**Back to the prize draw.** Put each household's hours in the blocks instead of ones, and `kth_free` becomes the draw of Problem 8 with changing weights. To remove a winner, subtract the hours from the blocks that contain the household. Both steps are $O(\log n)$, which settles the follow-up that was left open there.

## Problem 19: When was each pair first connected?

A telephone company lays one cable a day, each between two villages. Afterwards it is asked, for thousands of pairs of villages, on which day the two could first call each other, directly or by way of others.

| Day | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- |
| Cable between | 0 and 1 | 2 and 3 | 1 and 2 | 4 and 5 | 3 and 0 | 3 and 4 |

Villages 0 and 3 were connected on day 3, villages 0 and 5 on day 6, villages 4 and 5 on day 4, and villages 2 and 3 on day 2.

**One pair is easy.** Once connected, two villages stay connected, so the row of days flips once. To check a day, start with no cables, lay the first ones up to that day with the union-find of Chapter 11, Graphs, and see whether the two villages have the same representative. For `m` cables that is $O(\log m)$ replays of up to `m` cables.

**Many pairs are not.** With 100,000 cables and 100,000 pairs, every pair needs up to 17 replays: 1.7 million replays, each of tens of thousands of cables. Yet the replays are all alike. They lay the same cables in the same order, and differ only in where they stop.

**The insight.** Let all the searches take their first step together. Work out the middle day for every pair, and sort the pairs into the days on which they want to look. Then replay the cables *once*. At the end of each day, stop and answer the pairs that asked for that day. Every pair now has a range half as long, and the next round begins. The number of rounds is the number of questions a single search needs. This is known as *parallel binary search*, though nothing runs in parallel; it is the checks that are shared.

| Round | 0 and 3 | 0 and 5 | 4 and 5 | 2 and 3 |
| --- | --- | --- | --- | --- |
| 1 | day 3: yes | day 3: no | day 3: no | day 3: yes |
| 2 | day 1: no | day 5: no | day 5: yes | day 1: no |
| 3 | day 2: no | day 6: yes | day 4: yes | day 2: yes |
| Result | 3 | 6 | 4 | 2 |

Three replays answer four pairs, and three replays would have answered four thousand.

### Python
```python
def days_connected(villages, cables, pairs):
    days = len(cables)
    low, high = [0] * len(pairs), [days + 1] * len(pairs)
    while any(a < b for a, b in zip(low, high)):
        asking = [[] for _ in range(days + 1)]
        for p in range(len(pairs)):
            if low[p] < high[p]:
                asking[(low[p] + high[p]) // 2].append(p)
        leader = list(range(villages))

        def leader_of(village):
            while leader[village] != village:
                leader[village] = leader[leader[village]]
                village = leader[village]
            return village

        for day in range(days + 1):
            if day > 0:
                a, b = cables[day - 1]
                leader[leader_of(a)] = leader_of(b)
            for p in asking[day]:
                a, b = pairs[p]
                if leader_of(a) == leader_of(b):
                    high[p] = day
                else:
                    low[p] = day + 1
    return [day if day <= days else None for day in low]
```

### JavaScript
```javascript
function daysConnected(villages, cables, pairs) {
  const days = cables.length;
  const low = pairs.map(() => 0);
  const high = pairs.map(() => days + 1);
  while (low.some((value, p) => value < high[p])) {
    const asking = Array.from({ length: days + 1 }, () => []);
    pairs.forEach((_, p) => {
      if (low[p] < high[p]) asking[Math.floor((low[p] + high[p]) / 2)].push(p);
    });
    const leader = Array.from({ length: villages }, (_, v) => v);
    const leaderOf = (start) => {
      let village = start;
      while (leader[village] !== village) {
        leader[village] = leader[leader[village]];
        village = leader[village];
      }
      return village;
    };
    for (let day = 0; day <= days; day++) {
      if (day > 0) {
        const [a, b] = cables[day - 1];
        leader[leaderOf(a)] = leaderOf(b);
      }
      for (const p of asking[day]) {
        const [a, b] = pairs[p];
        if (leaderOf(a) === leaderOf(b)) high[p] = day;
        else low[p] = day + 1;
      }
    }
  }
  return low.map((day) => (day <= days ? day : null));
}
```

Each pair keeps its own `low` and `high` with the same meaning as ever, and the last `if` is the body of `first_yes`. Only the order in which the questions are asked has changed.

**Complexity.** There are $O(\log m)$ rounds, and each lays `m` cables and answers `q` pairs. That is $O((m + q) \log m)$ operations on the union-find, about 3.4 million for the sizes above.

**Edge cases.** Day 0, before any cable, is part of the range, so a village and itself are connected on day 0. A pair that is never connected ends at one past the last day, and gets nothing. With no pairs the loop does not start.

**When to use it.** For this particular question there are neater ways: join the smaller network to the larger, leave out the path halving, store on each link the day it was made, and walk up from both villages. The batch method is worth knowing because it needs nothing special from the check. Whenever the check is "replay the events up to some moment, then look", as with rain filling reservoirs or a ledger reaching a balance, thousands of searches can share each replay.

## Bisecting a history

The binary search that working programmers use most often is done by hand, on a Tuesday afternoon, over versions of their own program.

Suppose a theatre's ticket printer worked in version 0 and prints the wrong seat in version 1,000. Checking one version means building it and printing a ticket, which takes five minutes. Checking them all would take 83 hours. But the row "does version `v` print the wrong seat?" starts with a known *no* and ends with a known *yes*, and `first_yes(1, 1000, broken)` finds the change that broke it in ten checks, under an hour. Notice what is not needed: any idea of where the fault is, or any understanding of the 1,000 changes.

Git has this built in as `git bisect`. You mark one version as good and one as bad, and it checks out the middle one for you to test. `git bisect run` does the testing too, given a script that exits with 0 for good, 125 for "cannot be tested", and any other code up to 127 for bad.

Three things in real histories are less tidy than a row of cells.

**The row may flip more than once.** The fault may have been introduced, repaired and introduced again. Since both ends are known, Problem 10 applies: the search still lands on *a* change that turned a working program into a broken one. It may not be the most recent such change. If undoing it does not repair today's version, search again between there and today.

**Some versions cannot be tested.** They do not build, or the printer driver of that week was broken. Then ask a neighbour instead. The one thing you may lose is precision: if the versions beside the culprit cannot be tested, the answer is a small group of versions and not a single one.

**The test may be unreliable.** Suppose that a broken version prints the right seat some of the time, because the fault depends on timing. Then the two answers are not equally good evidence. One wrong ticket proves that the version is broken. A right ticket proves nothing; it only makes "good" more likely. So test each version several times, stop at the first failure, and call it good only if every run passes.

How many times is several? The next function works it out. `miss` is the chance that a broken version passes one run. For every possible culprit it follows the search along the correct path and multiplies together the chances that each broken version on that path is found out.

### Python
```python
def chance_right(versions, miss, repeats):
    slip = miss ** repeats
    total = 0.0
    for culprit in range(versions):
        low, high, chance = 0, versions - 1, 1.0
        while low < high:
            middle = (low + high) // 2
            if middle >= culprit:
                high = middle
                chance *= 1 - slip
            else:
                low = middle + 1
        total += chance
    return total / versions
```

### JavaScript
```javascript
function chanceRight(versions, miss, repeats) {
  const slip = miss ** repeats;
  let total = 0;
  for (let culprit = 0; culprit < versions; culprit++) {
    let low = 0;
    let high = versions - 1;
    let chance = 1;
    while (low < high) {
      const middle = Math.floor((low + high) / 2);
      if (middle >= culprit) {
        high = middle;
        chance *= 1 - slip;
      } else {
        low = middle + 1;
      }
    }
    total += chance;
  }
  return total / versions;
}
```

| Runs of each version | 1 | 2 | 3 | 5 | 8 |
| --- | --- | --- | --- | --- | --- |
| Right culprit, if a broken version passes 30% of runs | 19% | 63% | 87% | 99% | 99.97% |
| Right culprit, if it passes 50% of runs | 5% | 26% | 52% | 85% | 98% |

The first column deserves attention. A test that catches the fault seven times in ten sounds usable. Used once for each version, it names the wrong change four times out of five, because about five of the ten questions are asked of broken versions and *all* of them must be answered correctly. One slip sends the search into the half where the culprit is not, and nothing afterwards can bring it back.

You can choose the number of runs without the program. With $q$ questions, the chance of any slip is at most $q \cdot miss^{\,r}$ for $r$ runs each. For 10 questions, a miss rate of a half and an error of at most 1%, you need $0.5^r \le 0.001$, which is 10 runs. The price is lower than it looks, because broken versions usually fail early: in 20,000 simulated hunts at a miss rate of 30%, five runs a version needed about 32 runs in all, not 50.

Finish by testing the answer. Run the version *before* the named culprit many times. If it fails even once, the culprit is earlier, and you have saved a colleague from being blamed for somebody else's change.

### When there is no history

Two computers should behave alike. One prints correctly and the other does not, and their settings differ in 64 places. There is no sequence of versions, but you can make one. List the differences in any order, and let version `i` be the working computer with the first `i` differences copied over. Version 0 works. Version 64 is the broken computer. So somewhere between them there is a version that works and whose successor does not, and at most six tests find it.

What you have found is one setting that breaks the printer *given the ones copied before it*. If the fault needs two settings together, the search names the later of the pair in your list. Reverse the list and search once more, and it names the other.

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

**Real numbers.** Problem 14 halved a fixed number of times. The same goes for a break-even interest rate or the moment when two trains meet. Do not loop until the two ends are equal, or closer than some tiny amount: program 4 of the debugging clinic shows how that can hang.

**Library functions.** Python's `bisect_left(items, x)` and `bisect_right(items, x)` are the first two rows of the predicate table, and `bisect.insort` inserts while keeping order. C++ has `lower_bound` and `upper_bound`. Java's `Arrays.binarySearch` returns the position if the value is found, and otherwise `-(insertion point) - 1`, a negative number that callers often mistake for "not found and nothing more". If the value occurs several times, it does not promise which of them you get.

**Sorted rows and columns.** A grid whose rows and columns are both sorted, like the meal grid of Figure 6, can be searched for a value by starting at the top-right corner and stepping left or down, in $O(m + n)$; one binary search per row costs $O(m \log n)$. Counting cells at most `x` with the staircase walk is what made Problem 7 fast.

**When a large guess costs more than a small one.** Halving assumes that every check costs the same. Suppose the check for a guess of `g` takes `g` steps, as when you ask whether the first `g` frames of a film fit on a card and must encode them all, with settings that depend on `g`, to find out. The film has a million frames and the card has room for 50. Halving still opens by encoding 500,000 frames, then 250,000, and spends about a million steps in all. Doubling from 1 spends 127 steps on guesses up to 64, and then a few hundred on the halving below 64. So a guess that is cheap when small is a reason to approach from below, even when you know the upper bound.

**Many searches at once.** If you have a sorted list of questions as well as a sorted list of items, do not start each search from the full range. The answer to the middle question splits both lists: earlier questions have their answers to the left of it, later ones to the right. For `q` questions this costs about $q \log(n/q)$ and not $q \log n$, and it never does worse than either merging or searching one by one.

## Counting the steps

A buoy's log holds readings with rising timestamps. The functions below build such a log, the same on every machine, and count how many entries have to be looked at to find a given one. There are four ways: scan from the start, halve, guess, and take turns between guessing and halving. The guess is the one you make with a paper dictionary: for a word beginning with *t* you do not open it in the middle. If the time wanted is a tenth of the way from the first timestamp to the last, look a tenth of the way along the list.

### Python
```python
def field_log(count, faulty=False):
    state, stamp, log = 2027, 0, []
    for _ in range(count):
        state = state * 48271 % 2147483647
        stamp += 1 + state % 99
        log.append(stamp)
    if faulty and log:
        log[-1] = 10 ** 12
    return log


def looks_needed(log, wanted, way):
    if way == "scan":
        return log.index(wanted) + 1
    low, high, looks = 0, len(log) - 1, 0
    while low <= high:
        first, last = log[low], log[high]
        guessing = way == "guess" or (way == "turns" and looks % 2 == 0)
        if guessing and last > first:
            spot = low + int((wanted - first) / (last - first) * (high - low))
        else:
            spot = (low + high) // 2
        looks += 1
        if log[spot] == wanted:
            break
        if log[spot] < wanted:
            low = spot + 1
        else:
            high = spot - 1
    return looks
```

### JavaScript
```javascript
function fieldLog(count, faulty = false) {
  let state = 2027;
  let stamp = 0;
  const log = [];
  for (let i = 0; i < count; i++) {
    state = (state * 48271) % 2147483647;
    stamp += 1 + (state % 99);
    log.push(stamp);
  }
  if (faulty && count > 0) log[count - 1] = 10 ** 12;
  return log;
}

function looksNeeded(log, wanted, way) {
  if (way === "scan") return log.indexOf(wanted) + 1;
  let low = 0;
  let high = log.length - 1;
  let looks = 0;
  while (low <= high) {
    const first = log[low];
    const last = log[high];
    const guessing = way === "guess" || (way === "turns" && looks % 2 === 0);
    const spot =
      guessing && last > first
        ? low + Math.trunc(((wanted - first) / (last - first)) * (high - low))
        : Math.floor((low + high) / 2);
    looks++;
    if (log[spot] === wanted) break;
    if (log[spot] < wanted) low = spot + 1;
    else high = spot - 1;
  }
  return looks;
}
```

`looks_needed` is meant for times that are in the log. The averages below are over 99 of them, spread evenly from the beginning to the end.

| Readings | Scan | Halve | Guess | Turns | Guess, last reading bad | Turns, last reading bad |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 50 | 5.8 | 2.3 | 3.6 | 50 | 6.1 |
| 1,000 | 500 | 9.0 | 2.8 | 4.5 | 500 | 7.3 |
| 10,000 | 5,000 | 12.1 | 3.2 | 5.4 | 5,000 | 8.4 |
| 100,000 | 50,000 | 15.0 | 3.5 | 5.9 | 50,000 | 9.0 |
| 1,000,000 | 500,000 | 18.4 | 3.5 | 6.0 | not run | 9.5 |

![Four curves on a logarithmic scale: a scan rises steeply, halving slowly, and guessing hardly at all unless one reading is bad](06-looks.svg)
<p align="center">Figure 18: Average looks to find a reading; both scales go up by factors of ten</p>

Each tenfold growth multiplies the scan by ten. It adds about three looks to the halving, since ten is a little over three doublings. And it hardly moves the guess, which needed 3.5 looks on average for a hundred thousand readings and for a million. Guessing, usually called *interpolation search*, learns more than one bit from a look, which is how it gets below the limit of "Why the loop is right".

Now the same log with a single fault. The last timestamp is garbage, in the longest log about 20,000 times too large. Every guess is now far too low: the wanted time is a tiny fraction of the way to the end, so the search looks at the first entry, then at the second, and so on. The best method has become the worst, through one bad value at the far end of the list. Halving does not notice, because it never asks *how far* a value is, only on which side.

Taking turns between the two is a way to have most of both. On the clean log it costs one to three looks more than guessing, and on the faulty one it stays below 10. At most every second look is wasted, so it can never take more than about twice as many looks as halving. Before you put a clever method in place of a plain one, ask what its worst day looks like, and whether the plain one can be kept at its side.

### When a look is a journey

Looks do not all cost the same. Take a thousand million records of 100 bytes, sorted, in a file. A disk hands over a block at a time, and a block of 4 kilobytes holds 40 records. Halving asks about 30 questions. Only the last few fall into one block, so in a simulation the average search read 24.5 blocks.

Next to the file, keep an *index*: the first key of each block, in order, with the block's address. The file has 25 million blocks. At 16 bytes for an entry, 256 entries fit in a block, so the index has about 98,000 blocks. It is itself a sorted file, so give it an index too: 382 blocks. That one needs 2, and those need 1. A search now reads one block at each of four levels and then the block of records: five reads. The three smaller levels together are 385 blocks, about one and a half megabytes, and stay in memory. That leaves two reads out of 24.5.

Nothing has changed in the number of comparisons, which is still about 30. What changed is that each journey now brings back 256 keys that are all useful, in place of 40 records of which one is. This structure, with room left in the blocks for insertions, is the B-tree that most databases use for their indexes.

### Short lists

On one laptop, with Python 3.14, finding a place in a sorted list took this long on average:

| Items | `bisect_left` | `first_yes` | A plain scan |
| --- | --- | --- | --- |
| 8 | 0.1 µs | 0.5 µs | 0.2 µs |
| 64 | 0.1 µs | 0.7 µs | 0.7 µs |
| 1,000 | 0.1 µs | 1.2 µs | 10 µs |
| 1,000,000 | 0.3 µs | 2.4 µs | not run |

The library function is written in C, and it wins from the shortest list measured. Between the two written in Python, the scan is quicker up to somewhere near 64 items, since it does one simple thing at a time and calls no function for each question. If you have twenty items and no library, scan them.

## Debugging clinic

Six broken programs. Each gives right answers for some inputs. Look for the smallest input that breaks it, or for what is wrong if no input does, before you read the diagnosis.

### 1. Found it, then went for a walk

Problem 1, written with an early exit.

```text
first_position(items, x):
    low, high = 0, len(items) - 1
    while low <= high:
        middle = (low + high) // 2
        if items[middle] == x:
            while middle > 0 and items[middle - 1] == x:
                middle -= 1
            return middle
        if items[middle] < x: low = middle + 1
        else:                 high = middle - 1
    return None
```

The answers are right. The fault is the inner loop. When a million items are all equal to `x`, the first look finds one at position 499,999 and the walk back takes 499,999 steps. A program that is fast on every test with distinct values becomes a scan on the customer who has ordered the same thing a million times.

The early exit is the real mistake. It saves about one question on average, and it throws away the property that made duplicates easy. `first_yes` with `items[i] >= x` never needs to know whether it has "found" anything.

### 2. The count that was never equal

Problem 7, with a small change in the check.

```text
enough_within(price):
    count the combinations that cost at most price
    return count == k
```

One sandwich at 1 pound, drinks at 1, 1 and 2 pounds, and `k = 1`. The combinations cost 2, 2 and 3, and the cheapest is 2. The program answers 3. Within a price of 2 there are already two combinations, so the count jumps from 0 to 2 and is never 1. Every answer is *no*, and `first_yes` returns the end of its range.

With `==`, the row is *no, yes, no* at best: too few, exactly enough, too many. Only `>=` flips once. Ties are not even needed. On menus of three sandwiches and three drinks with random prices and no two sums alike, the program was wrong more than half the time: a guess that is too high and a guess that is too low both say *no*, and the search always moves up. When a check contains `==`, ask what the row looks like on either side of the match.

### 3. The trip nobody counted

Problem 4, with a natural-looking start.

```text
enough(seats):
    used, free = 0, seats
    for size in groups:
        if size > free:
            used += 1
            free = seats
        free -= size
    return used <= trips
```

Two groups of 1, and one trip. The program says that one seat is enough. `used` counts the times a *new* trip is begun after the first, so the first trip is missing, and every shuttle appears to need one journey fewer than it does. On the example of Problem 4 the result is 9 in place of 11, which looks quite believable.

A wrong check does not make the search fail; it makes the search answer a different question perfectly. So test the check on its own, before you put it in a loop. Call `enough` by hand for a size where you know the number of trips.

### 4. Closer than the numbers can get

Halving over real numbers, stopping when the ends are close.

```text
while high - low > 0.000000001:
    middle = (low + high) / 2
    if works(middle): low = middle
    else:             high = middle
return low
```

This is fine for hours of sun. Give it readings around ten million and it never ends. A double carries about 16 significant digits, and near ten million neighbouring doubles are almost 2 thousand-millionths apart. Once `low` and `high` are neighbours, their difference is larger than the tolerance and no number lies between them. `middle` is rounded to one of the two, and the loop goes round for ever.

Use a fixed number of rounds, as in Problem 14. Sixty halvings shrink a range by a factor of about 10<sup>18</sup>, which reaches the spacing of doubles unless the range began hundreds of times wider than the answer. A hundred cost little more and leave nothing to think about.

### 5. The search that froze

A cold store looks for the lowest whole temperature at which a sauce still pours, somewhere from −10 to 5 degrees. The code is translated from the loop in this chapter into a language where dividing whole numbers rounds towards zero, as in Java, C and Go. In JavaScript, `Math.trunc` and `| 0` do the same.

```text
while low < high:
    middle = (low + high) / 2        (rounds towards zero)
    if pours(middle): high = middle
    else:             low = middle + 1
return low
```

For a sauce that pours from 3 degrees upwards the program works. For one that pours from 0 upwards, there comes a moment when `low` is −1 and `high` is 0. The sum is −1, half of it is −0.5, and rounding towards zero gives 0. That is `high` itself. The answer is *yes*, `high` is set to 0 again, and nothing changes any more.

The proof that the loop ends used `middle < high`, which comes from rounding *down*. Python's `//` rounds down, and so does `Math.floor`. Writing `low + (high - low) / 2` is right everywhere, because `high - low` is never negative.

### 6. The answer that ignored the question

Python only. The function is `fewest_seats` from Problem 4, exactly as printed. The caller has the bookings in a file and passes them on as they are read:

```text
sizes = (int(line) for line in open("groups.txt"))
print(fewest_seats(sizes, trips))
```

For the groups of the example it prints 7, whatever `trips` is. The call to `first_yes` first works out `max(groups)`, which reads the generator to its end and finds 7. Then `sum(groups)` reads what is left, which is nothing, and gives 0. The range is from 7 to 0, the loop does not run, and `low` comes back.

There is no error message anywhere. Any function that goes over its input more than once, as a binary search over answers always does, should begin with `groups = list(groups)` or say plainly that it needs a list. And a range whose `low` is above its `high` is never what you meant: an `assert low <= high` in `first_yes` would have caught this one, and most mistakes with ranges.

### Common slips

- Writing `low = middle` inside `while low < high`, which loops forever once the range has two items.
- Mixing styles: a closed range `[low, high]` with the moves of the half-open one.
- A predicate that is not monotone, such as `items[i] == x`, which is *yes* only in the middle.
- Starting the answer range too low, so that the check says *yes* to something impossible, as with fewer seats than the largest group.
- Forgetting that `first_yes` returns `high` when nothing is a *yes*, and then reading `items[high]`.
- Sorting numbers as text in JavaScript before searching them.
- Computing the middle as `(low + high) >> 1` in JavaScript, or `(low + high) / 2` with 32-bit integers in Java or C, which overflows for large bounds.

### Tests that need no answers

The most useful test of a binary search is also the shortest. Take the answer `p` and ask the check twice more: `p` must be a *yes* and `p - 1` a *no*. That catches wrong bounds, wrong rounding and an answer that is out by one. It cannot catch a wrong check, so add a few tests that compare the function with itself.

| Change the input like this | The answer should |
| --- | --- |
| Reverse the queue for the shuttle | Stay the same |
| Multiply every group by 3 | Be multiplied by 3 |
| Allow one more trip, one more hive spot, one more pallet | Never get worse |
| Swap the two heats of Problem 16 | Stay the same |
| Ask for `k = 1, 2, 3, ...` in turn | Never fall, and end at the largest value |
| Draw every number of the prize draw once | Give each household as many wins as it has hours |
| Add 1,000 to every spot on the hedge | Stay the same |

Program 3 passes the test of `p` and `p - 1`, and every line of the table that applies to a shuttle, which shows the limit of such tests. For the check itself there is no substitute for a second, slower way of working out small cases.

## Which pattern is it?

Twelve invented situations. Some are binary search, some look like it and are not, and some can be done in two ways. Decide before you read on.

**1.** *A radio archive holds ten million recordings, sorted by the moment each began. Which one was on air at 14:03 on a certain day?*

Binary search on positions. The recording on air is the last one that began at or before that moment, so find the first that began *after* it and step back one. "Sorted" gives it away, and "the last at or before" tells you which predicate. Check at the end that the recording had not already finished.

**2.** *For each of a million log lines, say whether its reference number has occurred earlier in the log.*

A hash set, Chapter 3. The question is membership, not order. Keeping the numbers seen so far in a sorted list and searching it would work, but every insertion would shift half the list.

**3.** *A baker has 14 cakes with different baking times and two ovens that take one cake at a time. In what order should they go in, so that the last is ready as early as possible?*

"The last as early as possible" is a minimised maximum, and it is tempting to guess a finishing time and check it. But the check, "can these 14 be split into two ovens by time `t`?", is as hard as the problem itself, because the cakes may go in any order. With 14 cakes try the splits, as in Chapter 12, Backtracking, or keep a table of reachable sums, as in Chapter 13.

**4.** *Forty tubs of flowers stand along a street, each needing a known amount of water. Six helpers each take a stretch of neighbouring tubs. How should the street be divided so that the most loaded helper carries as little as possible?*

Binary search on the answer, with the greedy check of Problem 4. The one word that separates it from the baker is "neighbouring". Since the stretches must be contiguous, filling each helper up to the limit is exact.

**5.** *Find the longest run of consecutive days with at most three wet ones.*

A sliding window, Chapter 2, in one pass. Binary search on the length works as well, because any shorter part of a valid run is valid too, and each length can be checked in one pass. It is slower by a logarithm and no easier to write. Mention it and use the window.

**6.** *A reservoir gains water on some days and loses it on others. Find the longest run of days over which it did not lose water overall.*

It looks like the last one, and searching on the length fails. A run of ten days may end level while no run of nine does, so the row of lengths goes back and forth. Use running totals, Chapter 4. The words to notice are "gains on some days and loses on others": values of both signs nearly always destroy the order of lengths.

**7.** *A greenhouse pump has 500 settings. The yield is best at one of them and falls away steadily on both sides. Trying a setting takes a day. Find the best one.*

Binary search on the slope: is the next setting worse than this one? Each question takes two trials, so about 18 days. The promise to check is "falls away *steadily*". If neighbouring settings can give the same yield on the way up, a level stretch says nothing about which side the top is on.

**8.** *Three foundries make bells at different speeds, one bell at a time each. How soon can 500 bells be ready?*

Search over the time, counting the bells finished by then, as with the booths of Problem 11. "How soon can so many be done, at fixed speeds" is one of the clearest signals there is.

**9.** *How many whole numbers up to 10<sup>18</sup> are multiples of 6 or of 10?*

No search at all. The limit is huge, but the count is a formula: the multiples of 6, plus those of 10, minus those of 30. Turn the question round, "what is the 500 millionth such number?", and it becomes a binary search that uses the formula as its check. Exercise 10 is that problem.

**10.** *A mast is to be put on each of 2,000 hills, and radio links between masts must join them all into one network. The equipment must be good enough for the longest link used. How short can the longest link be?*

Two ways. Guess a length, keep only the links up to that length, and check with one walk over the graph whether all hills are joined. Or add links from the shortest up until everything is joined, as in Chapter 11; the last link added is the answer. The second is one sort and one pass. The first survives more changes to the rules, as Problem 12 showed.

**11.** *Requests for a rowing boat arrive one at a time, each with a start and an end. Accept a request if it overlaps nothing accepted before. There will be 100,000 requests.*

Keep the accepted bookings sorted by start, find the neighbour on each side of the new one by binary search, and compare. The searching is fast, and in a plain list the inserting is not: it moves up to 100,000 entries. In Python and JavaScript that is a quick block move and good enough at this size. At ten million you would want a balanced tree or something like it.

**12.** *From a stream of sensor readings that never ends, report at any moment the 50 largest so far.*

A heap, Chapter 8. "The `k`-th largest" can suggest Problem 7 or Problem 16, but those need all the values up front, sorted or at least countable. A stream can be read once.

Behind these stands one test. State the question as "is `x` enough?" and ask two things: does *enough* stay enough as `x` grows, and can I check one `x` much faster than I can solve the whole? If either answer is no, look elsewhere. If both are yes, you can stop thinking about the search and spend your time on the check.

## Explaining it in an interview

Begin by naming the predicate: "For a given number of seats I can check in one pass whether the trips suffice, and more seats never hurt, so the answers form a row of no followed by yes." That sentence shows that you know what makes binary search valid, which matters more than the loop.

Then state the range and why each end is right: "The answer is at least the largest group, which must fit, and at most the total, which always works." Write the loop with the invariant in words: "Everything below `low` is no; `high` is yes or the end." Interviewers often ask why the loop terminates, so say it: "`middle` is strictly below `high`, so each step shrinks the range."

Finally, give the cost as two parts, the number of guesses times the cost of a check: "About 30 guesses for a billion visitors, each a pass over the groups, so $O(n \log S)$."

### Follow-up questions

**How do you know the greedy check is right for the shuttle?** Filling each trip as far as possible, in queue order, never uses more trips than any other plan: whatever another plan carries on its first trip, the greedy first trip carries at least as many groups, so it is never behind. A short exchange argument like this is the kind Chapter 14, Greedy Choices, explains.

**What if the shuttle could carry groups in any order?** Then the check becomes a bin-packing question, which has no known fast exact solution. Binary search still works over the answers if each check is exact, but the checks would be expensive. With a rule of thumb for a check, the row may not even be in order, as Figure 7 shows.

**Can binary search find a value in an unsorted list?** No. Without sorting, a *no* at the middle says nothing about either half. Sorting first costs $O(n \log n)$, which only pays off if you will search many times.

**Why not use a floating-point square root for Problem 3?** For numbers above $2^{53}$, a double cannot represent every integer, so the root can be off by one. You would need to correct it by checking neighbours. The integer search is exact by construction.

**What is the cost of Problem 7 with three lists, such as a starter, a main and a dessert?** Counting triples within a price is harder: for each starter, count pairs of main and dessert within the remaining budget with the staircase walk, which is $O(s(m + d))$ per guess. Still far less than listing $s \cdot m \cdot d$ combinations.

**The search gives a number. How do I get the plan?** Run the check once more with the answer, and this time write down where each trip begins. For 11 seats, the second trip begins with the group of 2 and the third with the group of 6. Do not try to keep the plan from the last guess of the search, because that guess is often one that failed: in Problem 4 it was 10 seats. The same extra run gives the spots for the hives, the route for the crate and the places for the pallets.

**Can a check be quicker than one pass over the data?** Sometimes. If there are many groups and few trips, work out the running totals of the groups once. A trip that starts after a total of `t` visitors ends just before the first total greater than `t + seats`, and a binary search finds that place. A check then costs one search for each trip. With 100,000 groups and 20 trips that is at most 20 × 17 = 340 looks in place of 100,000 steps. You still pay for one pass to make the totals, so this helps when there are many guesses, or many questions about the same queue.

**Would splitting into three parts be faster than halving?** It takes fewer rounds, $\log_3 n$ instead of $\log_2 n$, but each round asks two questions, and $2 \log_3 n$ is about $1.26 \log_2 n$. It is slower if you ask one question at a time. If two questions can be asked *at once*, on two machines or in two laboratories, it wins, and with nine testers working side by side each round leaves a tenth.

**Can several threads share the search?** One search is a chain of steps in which each depends on the last, and it is short already. Share out the *checks* instead: a pass over a hundred million items can be split among processors, and that is where the time goes.

## Two mock interviews

Both are invented. The remarks in italics are what the interviewer might write down.

### The first: life rings along the harbour

**Interviewer:** A harbour wall has life rings at certain whole-metre marks. The council will pay for `extra` more, also at whole-metre marks. Place them so that the longest stretch between neighbouring rings is as short as possible. What is that length?

**Candidate:** Are the marks sorted, and all different? And is there a ring at each end of the wall?

**Interviewer:** Yes to all of that.

**Candidate:** Can the new rings go anywhere, or only at listed marks?

**Interviewer:** At any whole metre between the first ring and the last.

**Candidate:** How large can this get? The length and the number of rings.

**Interviewer:** The same program is used for signal repeaters on a sea cable. Say up to a hundred thousand of them now, distances up to a thousand million, and up to a thousand million extra.

*Three questions, and each closes off a different misreading. The last one decides which solutions are allowed, and the candidate asked it before proposing any.*

**Candidate:** Let me take rings at 0, 7, 30, 42 and 48, with 3 extra. The stretches are 7, 23, 12 and 6. My first instinct is to put each new ring in the middle of the longest stretch. 23 becomes 12 and 11. Then there are two stretches of 12; I halve one, then the other, and the longest is 11. But I could do better: two rings in the 23 give 8, 8 and 7, and one in the 12 gives 6 and 6. Then the longest is 8. So halving the longest is wrong. Once a stretch has been halved, it cannot be cut into thirds.

*An obvious rule, tested at once on the candidate's own example, and discarded with a reason. Many people write the code first.*

**Candidate:** A better greedy would remember how many pieces each original stretch is cut into, and always add a ring to the stretch whose pieces are longest. With a heap that is $O(e \log n)$ for `e` extra rings. I believe that is right, but `e` can be a thousand million.

So I turn it round. Suppose someone tells me the longest stretch may be `g`. Then each stretch can be dealt with separately. A stretch of length `d` needs to be cut into $\lceil d/g \rceil$ pieces, so it needs one ring fewer than that. In whole numbers that is `(d - 1) // g`. I add this up and compare it with `extra`. If a limit of `g` can be met, `g + 1` can be met with the same rings. So it is *no, no, yes, yes* over `g`, and I want the first yes.

**Interviewer:** What range?

**Candidate:** The lowest is 1, since rings are at different whole metres. At 0 I would divide by zero, so 1 matters. The highest is the longest stretch as it is now, because that needs no rings at all.

### Python
```python
def shortest_worst_stretch(rings, extra):
    stretches = [after - before for before, after in zip(rings, rings[1:])]
    if not stretches:
        return 0

    def enough(limit):
        return sum((length - 1) // limit for length in stretches) <= extra

    return first_yes(1, max(stretches), enough)
```

### JavaScript
```javascript
function shortestWorstStretch(rings, extra) {
  let longest = 0;
  for (let i = 1; i < rings.length; i++) longest = Math.max(longest, rings[i] - rings[i - 1]);
  if (longest === 0) return 0;
  const enough = (limit) => {
    let needed = 0;
    for (let i = 1; i < rings.length; i++) {
      needed += Math.floor((rings[i] - rings[i - 1] - 1) / limit);
    }
    return needed <= extra;
  };
  return firstYes(1, longest, enough);
}
```

**Candidate:** On my example the range is 1 to 23. At 12: the stretch of 23 needs one ring, the others none, so 1, yes. At 6: 1, 3, 1 and 0, which is 5, no. At 9: 0, 2, 1 and 0, so 3, yes. At 8: also 3, yes. At 7: 0, 3, 1 and 0, so 4, no. The answer is 8, as I found by hand.

The cost is one pass for each guess and at most 30 guesses for a thousand million, so three million divisions. It does not depend on `extra` at all.

*Tested on the case worked out earlier, with the numbers spoken aloud. The remark about `extra` shows that the candidate has gone back to the limits given at the start.*

**Interviewer:** Now the cable engineers can place a repeater anywhere, not only at whole metres.

**Candidate:** Then the answer may be a fraction. I would halve a fixed number of times, and the check uses $\lceil d/g \rceil - 1$ with real division, where rounding can bite when `d` is an exact multiple of `g`. If they want the exact value: the best longest stretch is always some original stretch divided by a whole number of pieces. So after the search I could take the pieces each stretch was cut into and compute the largest `d / pieces` exactly.

**Interviewer:** And if I gave you a limit of 10 metres and asked for the fewest rings?

**Candidate:** That is the check without the search. One pass.

*The last answer took five seconds, because the candidate knows which half of the solution does what. A clear yes.*

### The second: a wall of pendulums

**Interviewer:** A clockmaker has `n` pendulums and knows their lengths, in whole tenths of a millimetre. She compares every pair and notes the difference between the two lengths. What is the `k`-th smallest difference?

**Candidate:** I sort the lengths. The smallest differences are between neighbours. So I compute the `n - 1` differences between neighbours, sort those, and take the `k`-th. That is $O(n \log n)$.

*A confident start with no example and no question about the size of `k`. The claim that the smallest differences are between neighbours is true of the very smallest and of nothing after it. A small case is kinder than an objection.*

**Interviewer:** Try lengths 1, 2, 3 and 100, with `k = 3`.

**Candidate:** The neighbour differences are 1, 1 and 97. The third is 97. And the real list is 1, 1, … from 1 to 3 there is a 2. So 1, 1, 2, 97, 98, 99, and the third is 2. I was wrong. Two pendulums that are not neighbours can be closer than two others that are.

Let me take back the plan and keep the sorting. The smallest differences do *start* from neighbours. I could put all neighbouring pairs in a heap, and whenever I take out the pair `(i, j)`, put in `(i, j + 1)`. Each step gives the next smallest difference, so after `k` steps I have it. That is $O((n + k) \log n)$.

*This is the turning point. The candidate worked out what was false, said it in one sentence, and kept what was still true. The new method is correct.*

**Interviewer:** There are a hundred thousand pendulums, and `k` may be anything up to the number of pairs.

**Candidate:** That is nearly five thousand million pairs. So the heap is too slow, and I cannot list the pairs at all.

**Interviewer:** What can you find out about them without listing them?

**Candidate:** I could count them. For a given difference `d`, how many pairs differ by at most `d`? With the lengths sorted, for each pendulum as the longer of the pair, the partners within `d` are a block just before it. And the start of the block only moves forward, so it is two indices, one pass. And more pairs come in as `d` grows, so I can search for `d`. The range is from 0 to the longest minus the shortest.

*The hint was one question long, and the candidate made the rest of the way alone: from listing to counting, and from counting to searching.*

**Candidate:** So I search for the `d` where the count equals `k`.

```text
exactly(d):
    count = 0, start = 0
    for end in range(n):
        while lengths[end] - lengths[start] > d: start += 1
        count += end - start
    return count == k
```

**Interviewer:** Suppose the lengths are 5, 5, 5 and 9, and `k` is 2.

**Candidate:** The differences are 0, 0, 0, 4, 4, 4, and the second is 0. My check at `d = 0` counts 3, which is not 2, so it says no. At 1, 2 and 3 it also counts 3. At 4 it is 6. It never says yes, and I would return 4. I need "at least `k`", not "equal". With at least, the row is yes from 0 on. The first `d` with at least `k` pairs is the answer, because one less would have fewer than `k`, so some pair has exactly that difference.

I should have asked myself what the row looks like. With "equal" it is not even a row that flips once.

### Python
```python
def kth_closest_gap(lengths, k):
    size = len(lengths)
    if not 1 <= k <= size * (size - 1) // 2:
        return None
    hung = sorted(lengths)

    def enough(gap):
        count = start = 0
        for end in range(size):
            while hung[end] - hung[start] > gap:
                start += 1
            count += end - start
        return count >= k

    return first_yes(0, hung[-1] - hung[0], enough)
```

### JavaScript
```javascript
function kthClosestGap(lengths, k) {
  const size = lengths.length;
  if (!(k >= 1 && k <= (size * (size - 1)) / 2)) return null;
  const hung = [...lengths].sort((a, b) => a - b);
  const enough = (gap) => {
    let count = 0;
    let start = 0;
    for (let end = 0; end < size; end++) {
      while (hung[end] - hung[start] > gap) start++;
      count += end - start;
    }
    return count >= k;
  };
  return firstYes(0, hung[size - 1] - hung[0], enough);
}
```

**Candidate:** Let me run both of your cases. For 1, 2, 3, 100 and `k = 3`: at a gap of 1 the count is 2, not enough; at 2 it is 3, enough. So 2. For 5, 5, 5, 9 and `k = 2`: at 0 the count is 3, enough, and 0 is the lowest. So 0.

Sorting is $O(n \log n)$, and each guess is one pass. If the lengths span a million tenths of a millimetre, that is 20 guesses, so about two million steps for a hundred thousand pendulums, whatever `k` is.

**Interviewer:** You changed your mind twice. How would you have caught those two mistakes without me?

**Candidate:** The first by listing all the pairs for four numbers before I spoke. The second by asking what happens with equal values, which I should always try when I write `==`. In real work I would compare with the slow version on random small lists. Both mistakes would show up at once.

*Slower than the first candidate and needing two nudges, but each nudge was a small example and not an explanation. The corrections were quick and precise, the final code is right, and the answer to the last question is the right one. This is a pass, and a better one than a candidate who recites the solution and cannot say why the check uses "at least".*

## Notes on Python and JavaScript

**Python has the loop built in, if you ask nicely.** Since version 3.10 the functions in `bisect` accept a `key`, and a `range` is a sequence. So `bisect_left(range(low, high), True, key=works) + low` finds the first value for which `works` is true. Python counts `False` as less than `True`, so the row of answers is a sorted list. For the shuttle, `bisect_left(range(7, 27), True, key=enough) + 7` gives 11. It fails with an `OverflowError` if the range has more than about $9 \times 10^{18}$ members. In an interview, write the loop, and mention this afterwards.

**The key is not applied to the value you look for.** With a list of recordings sorted by start, write `bisect_right(recordings, moment, key=start_of)`, giving a bare moment and not a recording. The `insort` functions are different: there you hand over a whole recording, and the key *is* applied to it.

**`math.isqrt` answers Problem 3** exactly, for whole numbers of any size.

**JavaScript sorts as text by default.** `[105, 1000, 999].sort()` gives 1000, 105, 999, and a binary search over that list is wrong for some values and right for others. Pass `(a, b) => a - b`. Typed arrays such as `Float64Array` do sort by value.

**Spreading a large array into `Math.max` can fail.** `Math.max(...groups)` hands every item over as a separate argument, and the space for arguments is limited. In Node 22 on one machine it worked for 100,000 items and threw a `RangeError` for 120,000. The listings here use it for brevity. For large inputs take the maximum in a loop, as the harbour listing does.

**Whole numbers beyond $2^{53}$** need `BigInt`: `(low + high) / 2n` rounds towards zero, which is what you want as long as the bounds are not negative. A `BigInt` and an ordinary number cannot be mixed in one sum, so the range, the data and the 1 in `middle + 1n` must all be of the same kind.

## Try it

Sixteen problems. The first six need one line each; the last six each contain a decision that is easy to get wrong.

**1. The first dry day.** A reservoir's level falls every day in a drought. Given the falling list of levels, find the first day on which the level is below a warning mark.

*Hint:* the list is sorted the other way, but the predicate still flips once.

*Solution:* `first_yes(0, n, lambda d: levels[d] < mark)`. Falling levels mean *no* then *yes*, exactly as required. A result of `n` means that the level never fell below the mark.

**2. Pages a day.** A reading group has `days` days to finish a list of books in order, and may not split a book across days. What is the smallest number of pages a day that works?

*Hint:* you have solved this one already.

*Solution:* books are groups, days are trips, pages a day are seats. Call `fewest_seats(pages, days)`.

**3. The summit.** Given altitudes along a route that rise strictly to one summit and then fall strictly, return the position of the summit.

*Hint:* compare each point with the next one.

*Solution:* `first_yes(0, n - 1, lambda i: alt[i] > alt[i + 1])`. On the way up the answer is *no*, on the way down *yes*, and the first *yes* is the summit. If the route never falls, the result is `n - 1`, the last point. This is Problem 10 with a promise that there is only one hollow, turned upside down.

**4. Last at most.** Given sorted delivery times and a moment `t`, return the latest delivery at or before `t`, or nothing.

*Hint:* the last *no* of `items[i] > t`.

*Solution:* `p = first_yes(0, n, lambda i: times[i] > t) - 1`; return `times[p]` if `p >= 0`.

**5. The nearest stop.** Given sorted positions of bus stops and a point `x`, find the stop closest to `x`.

*Hint:* the closest stop is either the first at or after `x`, or the one before it.

*Solution:* find `p = shelf_position(stops, x)`. Compare `stops[p]` (if `p < n`) and `stops[p - 1]` (if `p > 0`), and return the nearer. Two candidates are enough because every stop before `p - 1` is further left and every stop after `p` is further right.

**6. Equal packets.** A seed library has jars with 30, 18, 47 and 25 seeds of four varieties. It wants to make up 9 packets, all with the same number of seeds and each with a single variety. How many seeds can a packet hold?

*Hint:* how many packets of size `s` does one jar give?

*Solution:* a jar with `j` seeds gives `j // s` packets, and larger packets never give more of them. Search for the first size that gives fewer than 9 packets and step back: `first_yes(1, max(jars) + 1, lambda s: sum(j // s for j in jars) < packets) - 1`. Size 11 gives 2 + 1 + 4 + 2 = 9 and size 12 gives 8, so the answer is 11. If there are fewer seeds than packets even size 1 fails, and the result is 0.

**7. The band that was never handed back.** A swimming pool logs each numbered wrist band when it is given out and again when it is returned. At closing time the log is sorted by band number, so every band appears twice in a row, except for one that was given out and not returned. Find it in $O(\log n)$.

*Hint:* no value to look for, so look at positions. In which places do the pairs start before the odd one, and in which after it?

*Solution:* before the missing band, the pairs occupy positions 0 and 1, 2 and 3, and so on. After it everything has moved by one place, so positions `2i` and `2i + 1` hold different bands. "Are items `2i` and `2i + 1` different?" is *no* before the single band and *yes* from it on.

### Python
```python
def unreturned_band(log):
    pair = first_yes(0, len(log) // 2, lambda i: log[2 * i] != log[2 * i + 1])
    return log[2 * pair]
```

### JavaScript
```javascript
function unreturnedBand(log) {
  const pair = firstYes(0, Math.floor(log.length / 2), (i) => log[2 * i] !== log[2 * i + 1]);
  return log[2 * pair];
}
```

If the single band is the last item, no pair differs, the search returns the number of pairs, and twice that is the last position.

**8. The rambler's number.** A rambler records the length of every walk in miles, and wants the largest `n` such that at least `n` walks were at least `n` miles long.

*Hint:* sort the walks from long to short, and compare each length with its place in the list.

*Solution:* in falling order, `n` works exactly when the `n`-th walk is at least `n` miles. Places rise and lengths fall, so once a walk is shorter than its place, all later ones are. The answer is `first_yes(0, len(walks), lambda i: walks[i] < i + 1)` on the sorted list, with no step back, because position `i` holds walk number `i + 1`. Walks of 12, 9, 8, 6, 5, 5, 4, 3 and 2 miles give 5. Here the quantity being tested appears on both sides of the comparison, which looks strange and is perfectly sound.

**9. The `k` nearest stops.** Given sorted stop positions, a point `x` and a number `k`, return the `k` stops nearest to `x`, in order. On equal distance, prefer the stop on the left.

*Hint:* the answer is a block of `k` neighbours in the list. Search for where the block starts.

*Solution:* compare a block starting at `i` with the one starting at `i + 1`. They differ in two stops: the first has stop `i`, the second has stop `i + k`. Moving right is better exactly when stop `i` is further from `x` than stop `i + k`. Once it is not better, it is not better further right either.

### Python
```python
def nearest_stops(stops, x, k):
    start = first_yes(0, len(stops) - k, lambda i: x - stops[i] <= stops[i + k] - x)
    return stops[start:start + k]
```

### JavaScript
```javascript
function nearestStops(stops, x, k) {
  const start = firstYes(0, stops.length - k, (i) => x - stops[i] <= stops[i + k] - x);
  return stops.slice(start, start + k);
}
```

With stops at 2, 5, 9, 14, 15, 21 and 30, the three nearest to 13 are 9, 14 and 15. The distances are written without absolute values on purpose. If two stops share a position to the left of `x`, both are equally far away, and with absolute values the comparison would be a tie and stop the search too soon. As written, `x - stops[i]` is positive and `stops[i + k] - x` is negative, so the block keeps moving right, towards `x`.

**10. Two lighthouses.** One lighthouse flashes every `a` seconds and another every `b` seconds, both counted from the same moment. An observer notes every second at which at least one of them flashes. What is the `k`-th entry in the notes? `k` may be as large as a thousand million.

*Hint:* how many entries are there up to second `t`? Beware of counting the joint flashes twice.

*Solution:* up to second `t` there are `t // a + t // b - t // m` entries, where `m` is the smallest number that both `a` and `b` divide.

### Python
```python
from math import gcd


def kth_flash(a, b, k):
    both = a * b // gcd(a, b)
    return first_yes(1, k * min(a, b), lambda t: t // a + t // b - t // both >= k)
```

### JavaScript
```javascript
function kthFlash(a, b, k) {
  let [x, y] = [a, b];
  while (y > 0) [x, y] = [y, x % y];
  const both = (a / x) * b;
  const seen = (t) => Math.floor(t / a) + Math.floor(t / b) - Math.floor(t / both);
  return firstYes(1, k * Math.min(a, b), (t) => seen(t) >= k);
}
```

With periods of 6 and 10 the notes read 6, 10, 12, 18, 20, 24, 30, 36, and entry number 1,000,000,000 is at second 4,285,714,284. The pattern repeats every 30 seconds with 7 entries, so a formula exists as well. The search does not need you to find it, and with three lighthouses the formula becomes unpleasant while the count gains only a few terms.

**11. The middle mark.** Several classes sat the same test, and each has its marks in a sorted list of whole numbers. The total number of marks is odd. Find the middle mark without merging the lists.

*Hint:* count the marks that are at most `m`, one binary search for each class.

*Solution:* the middle mark is the smallest `m` such that more than half of all marks are at most `m`.

### Python
```python
def middle_mark(classes):
    sat = [marks for marks in classes if marks]
    half = sum(map(len, sat)) // 2

    def past_half(mark):
        return sum(first_yes(0, len(marks), lambda i: marks[i] > mark) for marks in sat) > half

    return first_yes(min(marks[0] for marks in sat), max(marks[-1] for marks in sat), past_half)
```

### JavaScript
```javascript
function middleMark(classes) {
  const sat = classes.filter((marks) => marks.length > 0);
  const half = Math.floor(sat.reduce((sum, marks) => sum + marks.length, 0) / 2);
  const pastHalf = (mark) =>
    sat.reduce((sum, marks) => sum + firstYes(0, marks.length, (i) => marks[i] > mark), 0) > half;
  const lowest = Math.min(...sat.map((marks) => marks[0]));
  const highest = Math.max(...sat.map((marks) => marks[marks.length - 1]));
  return firstYes(lowest, highest, pastHalf);
}
```

For classes with 41, 55, 72; with 38, 60, 61, 90; and with 47 and 58, the middle of the nine marks is 58. One search runs inside another here, and both use the same loop. With `c` classes of up to `n` marks out of 100, that is 7 guesses of $c \log n$ looks.

**12. One level for the stage.** A stage is built from blocks of different heights. All are to be brought to one whole-number level. Raising a block costs `add` pounds for each centimetre and trimming it costs `trim` pounds for each centimetre. What is the cheapest level, and its cost?

*Hint:* the cost falls and then rises as the level goes up. Ask a question about the slope.

*Solution:* going one centimetre higher adds `add` for every block that is not above the level now and saves `trim` for every block that is still too high. As the level rises there are more of the first and fewer of the second, so the change in cost only ever grows. "Is the next level no cheaper than this one?" therefore flips once.

### Python
```python
def cheapest_level(heights, add, trim):
    def cost(level):
        return sum(add * (level - h) if h < level else trim * (h - level) for h in heights)

    level = first_yes(min(heights), max(heights), lambda at: cost(at + 1) >= cost(at))
    return level, cost(level)
```

### JavaScript
```javascript
function cheapestLevel(heights, add, trim) {
  const cost = (level) =>
    heights.reduce((sum, h) => sum + (h < level ? add * (level - h) : trim * (h - level)), 0);
  const level = firstYes(Math.min(...heights), Math.max(...heights), (at) => cost(at + 1) >= cost(at));
  return [level, cost(level)];
}
```

Heights of 3, 9, 4, 12 and 7, with raising at 2 pounds and trimming at 5, are cheapest at level 9, for 41 pounds. A flat stretch is harmless here, though it was dangerous for the greenhouse pump, because a cost whose slope only grows can be flat only at the bottom.

**13. The request that overfills the hut.** A mountain hut has `beds` beds. Requests arrive one after another, each with a first night, a last night and a number of people, and the warden accepts them all without checking. Which is the first request that makes some night too full? Return its position in the list, counting from 0, or nothing if no night is ever too full.

*Hint:* once the hut is overfull it stays overfull, however many more requests are accepted.

*Solution:* search over *how many requests have been accepted*. For a given number, add up the nights with the difference marks of Chapter 4 and look for a night above the limit.

### Python
```python
def first_overfull(requests, beds):
    nights = max((last for _, last, _ in requests), default=-1) + 1

    def overfull(accepted):
        change = [0] * (nights + 1)
        for first, last, people in requests[:accepted]:
            change[first] += people
            change[last + 1] -= people
        sleeping = 0
        for difference in change:
            sleeping += difference
            if sleeping > beds:
                return True
        return False

    accepted = first_yes(0, len(requests) + 1, overfull)
    return accepted - 1 if accepted <= len(requests) else None
```

### JavaScript
```javascript
function firstOverfull(requests, beds) {
  const nights = requests.reduce((most, [, last]) => Math.max(most, last + 1), 0);
  const overfull = (accepted) => {
    const change = new Array(nights + 1).fill(0);
    for (const [first, last, people] of requests.slice(0, accepted)) {
      change[first] += people;
      change[last + 1] -= people;
    }
    let sleeping = 0;
    return change.some((difference) => (sleeping += difference) > beds);
  };
  const accepted = firstYes(0, requests.length + 1, overfull);
  return accepted <= requests.length ? accepted - 1 : null;
}
```

With `r` requests over `d` nights this costs $O((r + d) \log r)$. Adding the requests one at a time and looking at every night each time would cost $O(r \cdot d)$. Notice what made it possible: the search is over *time*, that is, over beginnings of the list of events. Whenever something breaks and stays broken, the moment it broke can be found in this way, as in "Bisecting a history".

**14. A hollow in the whole lake.** Depths are given on a grid. Find a point that is at least as deep as its neighbours to the north, south, east and west, without reading the whole grid.

*Hint:* use the deepest point of a column. What do you know if its eastern neighbour is deeper?

*Solution:* search over the columns, and ask of column `c`: "is the deepest point of this column at least as deep as the point just east of it?"

### Python
```python
def lake_hollow(grid):
    def deepest(column):
        return max(range(len(grid)), key=lambda row: grid[row][column])

    def no_deeper_east(column):
        row = deepest(column)
        return grid[row][column] >= grid[row][column + 1]

    column = first_yes(0, len(grid[0]) - 1, no_deeper_east)
    return deepest(column), column
```

### JavaScript
```javascript
function lakeHollow(grid) {
  const deepest = (column) => {
    let best = 0;
    for (let row = 1; row < grid.length; row++) {
      if (grid[row][column] > grid[best][column]) best = row;
    }
    return best;
  };
  const noDeeperEast = (column) => {
    const row = deepest(column);
    return grid[row][column] >= grid[row][column + 1];
  };
  const column = firstYes(0, grid[0].length - 1, noDeeperEast);
  return [deepest(column), column];
}
```

The row of answers may flip many times, and as in Problem 10 that does not matter. The loop ends at a column that says *yes*, or at the last one, so its deepest point is not beaten from the east. The column just before it said *no*: its deepest point was beaten by its eastern neighbour, which lies in our column. So the deepest point of our column is deeper than *everything* in the column to the west. And in its own column nothing beats it. For `m` rows and `n` columns that is $O(m \log n)$ soundings instead of $mn$.

**15. Cards one place out.** A sorted card index was handled carelessly, and some neighbouring cards were swapped, so that every card is at most one place from where it belongs. All numbers are different. Find a card in $O(\log n)$.

*Hint:* the cards are not in order. What simple function of a position *is* in order?

*Solution:* the larger of the cards at `i - 1` and `i`. Because no card has moved more than one place, that is the largest of all cards up to position `i`, and a running maximum never falls. The first position where it reaches `x` is where `x` is, or one place before it.

### Python
```python
def find_card(cards, x):
    size = len(cards)
    place = first_yes(0, size, lambda i: max(cards[max(0, i - 1)], cards[i]) >= x)
    for spot in (place, place + 1):
        if spot < size and cards[spot] == x:
            return spot
    return None
```

### JavaScript
```javascript
function findCard(cards, x) {
  const place = firstYes(0, cards.length, (i) => Math.max(cards[Math.max(0, i - 1)], cards[i]) >= x);
  for (const spot of [place, place + 1]) {
    if (spot < cards.length && cards[spot] === x) return spot;
  }
  return null;
}
```

This is the idea of Problem 9 again: mend the order and leave the loop alone.

**16. Counting out.** `n` children stand in a circle for a turn on the toboggan. They count round, starting with child 1, and every `step`-th child leaves the circle and gets the next turn; the count goes on from the next child. In what order do they leave? The circle may have 100,000 children, and `step` may be larger than that.

*Hint:* each child who leaves is "the so-many-th still standing". Problem 18 finds that child quickly.

*Solution:* number the children still standing from 0. If the count now begins at number `at`, the child who leaves is number `(at + step - 1) % left`, where `left` children remain. After that child has gone, the next one has the same number, so the count goes on from there.

### Python
```python
def counting_out(children, step):
    circle, order, at = BerthBoard(children), [], 0
    for left in range(children, 0, -1):
        at = (at + step - 1) % left
        child = circle.kth_free(at + 1)
        circle.take(child)
        order.append(child)
    return order
```

### JavaScript
```javascript
function countingOut(children, step) {
  const circle = new BerthBoard(children);
  const order = [];
  let at = 0;
  for (let left = children; left > 0; left--) {
    at = (at + step - 1) % left;
    const child = circle.kthFree(at + 1);
    circle.take(child);
    order.push(child);
  }
  return order;
}
```

With 7 children and a step of 3 the order is 3, 6, 2, 7, 5, 1, 4. Playing it out with a plain list costs up to $n$ moves for each child who leaves; with the blocks each turn costs $O(\log n)$, whatever the step.

## Summary

Binary search finds where a *no, no, yes, yes* row flips. Keep one loop, `first_yes`, with one invariant: everything below `low` is *no*, and `high` is *yes* or the end. Both moves shrink the range, so it always stops. The most questions it can ask is the number of binary digits in the length of the range, and no method that learns only from yes and no can do better.

The skill is in the predicate. On a sorted list, `items[i] >= x` and `items[i] > x` give the two ends of any block of equal values. "The largest that works" is the first that fails, minus one. When a list is not quite in order, look for something that is: running totals, a pair as a key, a running maximum.

The most useful form searches answers and not data: seats, gaps, prices, moments, how many to take. It rests on three promises, and you should be able to defend each. The ends of the range are sound. Whatever worked before still works a step further on, so the row flips once. And the check decides exactly the question you asked, not merely whether a rule of thumb succeeds. The check may be a greedy pass, a count, a walk through a graph or another search, and its cost times the number of guesses is the cost of the whole.

Know also where the shape changes. If the row flips several times, the loop still finds *a* flip, which is enough for a hollow or a change that broke a program. If the answers are real numbers, halve a fixed number of times. If one answer costs more than the other, split the cost and not the range. If the data changes, search a tree of blocks. If the answers cannot be trusted, ask again.

Before you say you have finished, take the answer `p` and check two things: `p` is a *yes*, and `p - 1` is a *no*.
