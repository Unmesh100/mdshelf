# 04. Running Totals

If you know how much rain had fallen by the end of Monday and by the end of Friday, one subtraction tells you how much fell in between. That is the whole idea behind prefix sums.

A *running total*, also called a *prefix sum*, is the sum of everything up to a point. Store one for every point in a list and any stretch can be added up with one subtraction, however long it is. A weather station with a hundred years of daily readings has 36,500 values. Answer 10,000 questions about stretches that average 5,000 days by adding them up, and you do 50 million additions. Build the running totals first and you do 36,500 additions once, then 10,000 subtractions.

The idea has two more uses that come up more often in interviews. Combined with a hash map, it counts or finds runs whose total meets an exact condition, even when values are negative. Run backwards, it turns many range updates into one pass. The first seven problems below cover all three. Twelve more each add one idea: a total that is not a sum, a total indexed by value instead of position, marks laid on the answers instead of the data, and what to do when the data will not keep still.

## How to read this chapter

You can stop at the end of any section and come back. Everything up to Problem 2 is needed for the rest; after that, a problem that leans on an earlier one names it.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 6, then exercises 1, 2 and 5 | 20 minutes |
| Second | Problem 7, "Why it works", "What can stand in for adding", and Problems 8 to 13 | 30 minutes |
| Third | Problems 14 to 19, "When the values change", the measurements and the longer exercises | 30 minutes |
| The night before an interview | The two tables of "When it fits" and "Build once, ask often", the debugging clinic, "Which pattern is it?", "Explaining it in an interview" and the mock interviews | 25 minutes |

From Problem 8 on, each problem hides one step that is hard to see and easy to follow once seen. Read the statement, work the small example by hand, and write down what you would want to know about the *left-hand end* of a run when you are standing at its right-hand end. That question, asked in different words, solves most of the chapter.

All listings are given in Python and JavaScript, and the solutions were run in both against slow, direct ones on the same small random inputs. Amounts, prices and places are invented.

## When it fits

The signal is a question about the *total of a contiguous run*, where either the questions are many or the values can be negative.

| What the statement says | What it suggests |
| --- | --- |
| "the total between day `a` and day `b`", asked many times | Build the running totals once, subtract per question |
| "how many runs sum to exactly `k`", values may be negative | Running totals with a map of how often each total occurred |
| "the longest run that sums to `k`", "balanced", "equal numbers of" | Running totals with a map of where each total *first* occurred |
| "divisible by `k`", "a whole number of boxes" | Running totals reduced to remainders |
| "every kind an even number of times", "all in pairs" | A running set of the odd ones out |
| "the best run", "at least `k` long", values may be negative | Running totals and the lowest one so far |
| "at most a budget", values may be negative | Running totals plus binary search |
| "how many runs total between `lo` and `hi`" | Running totals kept in sorted order |
| "add `x` to every position from `a` to `b`", then read every position | Difference marks, then one running total |
| "the sum of any rectangle of a grid" | Two-dimensional running totals |
| "how many orders are for at least `v`", for every `v` | Running totals over the values themselves |

Three signals point elsewhere. If the values are never negative and the question is "longest" or "shortest" under a budget, Chapter 2, Sliding Windows, is simpler and uses no extra memory. If the question is about the largest or smallest item in a range rather than its total, running totals do not help, because a maximum cannot be undone by subtraction; "What can stand in for adding" explains why. And if you are asked one question, not many, just add the range up: building the totals costs as much as answering it directly.

## Build once, ask often

Let $P_i$ be the sum of the first $i$ values, with $P_0 = 0$. The sum from position $a$ up to but not including $b$ is:

$$P_b - P_a$$

![Five values above their six running totals](running-totals.svg)
<p align="center">Figure 1: The values at positions 1 to 3 add up to 11 - 2 = 9</p>

Building the totals takes $O(n)$ time, and every question after that takes $O(1)$. The extra zero at the front looks odd, but it removes the special case for ranges that begin at the first item.

The list of totals is one longer than the list of values, and that is where most off-by-one mistakes come from. The invariant to hold on to is: *`P[i]` is the sum of the first `i` values*, so `P[i]` sits on the boundary just *before* position `i`, not on position `i` itself. Read Figure 1 that way: each total is written under the gap between two values. Every formula then follows from one rule, "later boundary minus earlier boundary".

| Question in words | Positions included | Formula |
| --- | --- | --- |
| From `a` up to but not including `b` | `a`, …, `b - 1` | `P[b] - P[a]` |
| From `a` to `b`, both included | `a`, …, `b` | `P[b + 1] - P[a]` |
| The first `k` values | `0`, …, `k - 1` | `P[k]` |
| The last `k` of `n` values | `n - k`, …, `n - 1` | `P[n] - P[n - k]` |
| The single value at `a` | `a` | `P[a + 1] - P[a]` |

People ask questions with both ends included ("from day 3 to day 7"), and code is simpler with the end excluded. Convert once, at the edge of your function, and never mix the two inside it.

## Three tools from one idea

The subtraction $P_b - P_a$ is the whole pattern, but it is used in three directions. *Range sums* store the list of totals and answer each question in $O(1)$: "how much rain fell between these days?" *Totals with a map* store, for each total, a count or a position, and answer a question about every run in one $O(n)$ pass: "how many runs sum to exactly 2?" *Difference marks* store a `+x` where a range starts and a `-x` where it ends, then read every position in one pass: "how many guests on each night?"

The second tool is the least obvious. A run from boundary $a$ to boundary $b$ has total $P_b - P_a$. So a question about runs is really a question about *pairs of running totals*. "The run sums to $k$" becomes "$P_a = P_b - k$". Walking left to right, the current total is $P_b$, and you want to know about earlier totals equal to $P_b - k$. That is the partner lookup from Chapter 3, Hash Lookups, applied to running totals instead of raw values.

The third tool runs the first one backwards. Taking running totals turns a list of changes into a list of levels. So if you want to raise a whole range of levels by `x`, you only need to change two entries in the list of changes: `+x` where the range begins and `-x` just after it ends. The running total carries the `+x` along until the `-x` cancels it.

### Templates and their invariants

Range sums need no template beyond the previous section. The other two do.

**Totals with a map.** The invariant is *before position `i` is processed, `seen` describes every running total at a boundary before `i`, including the empty boundary at the start*.

```text
seen = {0: (one occurrence, or position 0)}
total = 0
for each value, in order:
    total += value
    look up the partner total (total - target, or total's remainder, ...)
    record total in seen
```

Look up *before* you record. Recording first would let the current boundary pair with itself, which means counting an empty run.

**Difference marks.** The invariant is *after the marks are placed, the running total of `change` up to position `i` is the level at `i`*.

```text
change = [0] * (n + 1)
for each update (a, b, x):          # add x to positions a to b - 1
    change[a] += x
    change[b] -= x
level = 0
for i from 0 to n - 1:
    level += change[i]; output level
```

The list of marks has one spare slot at the end, so that an update reaching the last position has somewhere to put its `-x`.

## Problem 1: Rainfall between two days

A weather station records the rainfall each day, in millimetres. Visitors to its website ask questions such as "how much rain fell from day 2 to day 6?", with both days included. Answer each question in constant time. Return nothing for a question whose days are out of order or outside the record.

With two weeks of readings `[0, 4, 12, 3, 0, 0, 7, 9, 1, 0, 0, 15, 6, 2]`, days 2 to 6 had `12 + 3 + 0 + 0 + 7 = 22` mm. Days count from 0, as in the code.

**The slow way.** Add up the days in each question. A question covering $d$ days costs $O(d)$, so $q$ questions over a record of $n$ days cost up to $O(q \cdot n)$. For the hundred-year record in the introduction that was 50 million additions.

**The insight.** Build the totals once. Then each question is two lookups and a subtraction. For this record the totals at boundaries 0 to 14 are `0, 0, 4, 16, 19, 19, 19, 26, 35, 36, 36, 36, 51, 57, 59`.

| Question | Formula | Answer |
| --- | --- | --- |
| Days 2 to 6 | `totals[7] - totals[2]` = 26 − 4 | 22 |
| Days 7 to 10 | `totals[11] - totals[7]` = 36 − 26 | 10 |
| Day 11 alone | `totals[12] - totals[11]` = 51 − 36 | 15 |
| The whole fortnight | `totals[14] - totals[0]` = 59 − 0 | 59 |

### Python
```python
def rain_totals(readings):
    totals = [0]
    for amount in readings:
        totals.append(totals[-1] + amount)
    return totals

def rain_between(totals, first, last):
    if first < 0 or first > last or last >= len(totals) - 1:
        return None
    return totals[last + 1] - totals[first]
```

### JavaScript
```javascript
function rainTotals(readings) {
  const totals = [0];
  for (const amount of readings) totals.push(totals[totals.length - 1] + amount);
  return totals;
}

function rainBetween(totals, first, last) {
  if (first < 0 || first > last || last >= totals.length - 1) return null;
  return totals[last + 1] - totals[first];
}
```

`rain_between` takes the totals, not the readings, so the caller builds them once and reuses them. The guard compares `last` with `len(totals) - 1`, which is the number of days, because the totals list is one longer than the record.

**Complexity.** Building is $O(n)$ time and $O(n)$ space. Each question is $O(1)$. For $q$ questions the total is $O(n + q)$, against $O(q \cdot n)$.

**Edge cases.** A question about a single day works with no special case. An empty record gives totals `[0]`, and every question is out of range. Rainfall is naturally a decimal, and adding thousands of decimals in floating point drifts: in Python, `0.1 + 0.2` is not `0.3`. Store whole tenths of a millimetre instead, so that every total is an exact integer and every subtraction is exact too. The same advice applies to money, which should be stored in pence or cents.

## Problem 2: Days that rose by exactly the target

A reservoir keeper logs the daily change in the water level, in centimetres. Rain raises it; dry days and use lower it. How many runs of consecutive days had a net change of exactly `target`? Changes can be negative, so a sliding window will not work: the windows of Chapter 2 rely on a run's total only growing as the run gets longer, and here a falling day can bring a run that had risen too far back to the target.

With changes `[2, 1, -3, 4, -2, 1, 1, -1]` and a target of 2, there are 6 such runs: day 0 alone, days 0 to 4, days 1 to 3, days 1 to 6, days 3 and 4, and days 5 and 6.

**The slow way.** For each start, walk right, keeping a total, and count the ends where it equals the target. That is $O(n^2)$: 50 million steps for 10,000 days.

**The insight.** A run ending today hits the target if some earlier running total equals today's total minus the target. Keep a count of each total seen so far and look that number up.

The count matters, not just whether the total was seen. If the total 0 has appeared at two earlier boundaries, then two different runs end today with the right net change, one starting after each of those boundaries.

| Day | Change | Total | Look for | Found | Runs so far | Seen afterwards |
| --- | --- | --- | --- | --- | --- | --- |
| (start) | | 0 | | | 0 | 0:1 |
| 0 | +2 | 2 | 0 | 1 | 1 | 0:1, 2:1 |
| 1 | +1 | 3 | 1 | 0 | 1 | 0:1, 2:1, 3:1 |
| 2 | −3 | 0 | −2 | 0 | 1 | 0:2, 2:1, 3:1 |
| 3 | +4 | 4 | 2 | 1 | 2 | 0:2, 2:1, 3:1, 4:1 |
| 4 | −2 | 2 | 0 | 2 | 4 | 0:2, 2:2, 3:1, 4:1 |
| 5 | +1 | 3 | 1 | 0 | 4 | 0:2, 2:2, 3:2, 4:1 |
| 6 | +1 | 4 | 2 | 2 | 6 | 0:2, 2:2, 3:2, 4:2 |
| 7 | −1 | 3 | 1 | 0 | 6 | 0:2, 2:2, 3:3, 4:2 |

On day 4 the total is 2, and the total 0 has been seen twice: at the start, and after day 2. So two runs end on day 4 with a net change of 2: days 0 to 4, and days 3 and 4.

![Nine running totals with arcs joining pairs that differ by two](04-equal-totals.svg)
<p align="center">Figure 2: Each arc joins two running totals that differ by 2, and each arc is one run with a net change of 2</p>

### Python
```python
def count_runs(changes, target):
    seen = {0: 1}
    total = runs = 0
    for change in changes:
        total += change
        runs += seen.get(total - target, 0)
        seen[total] = seen.get(total, 0) + 1
    return runs
```

### JavaScript
```javascript
function countRuns(changes, target) {
  const seen = new Map([[0, 1]]);
  let total = 0;
  let runs = 0;
  for (const change of changes) {
    total += change;
    runs += seen.get(total - target) ?? 0;
    seen.set(total, (seen.get(total) ?? 0) + 1);
  }
  return runs;
}
```

The starting entry `{0: 1}` stands for the empty stretch before day one. Without it, runs that start on the first day are missed. In the trace, day 0 alone and days 0 to 4 both pair with that starting 0.

**Complexity.** One pass with constant work per day on average: $O(n)$ time. The map holds at most $n + 1$ different totals, so $O(n)$ space.

**Edge cases.** A target of 0 counts runs whose changes cancel out. The lookup comes before the update, so the current boundary never pairs with itself; if you swapped the two lines, every day would count an empty run when the target is 0. An empty log gives 0. The answer can be large: a log of $n$ zeros with a target of 0 has $n(n+1)/2$ runs, about 50 million for 10,000 days, which is still a safe integer in JavaScript. The code never lists the runs, which is why it can count more of them than it has time to visit.

## Problem 3: The longest stretch at an exact target

The keeper now wants the *longest* run of days with a net change of exactly `target`. Return its length, or 0 if there is none.

With the same changes `[2, 1, -3, 4, -2, 1, 1, -1]` and a target of 2, the answer is 6: days 1 to 6, `1 - 3 + 4 - 2 + 1 + 1 = 2`.

**The slow way.** Check every run, $O(n^2)$, keeping the longest that hits the target.

**The insight.** A run ending at boundary $b$ is longest when it starts at the *earliest* boundary $a$ with $P_a = P_b - \text{target}$. So the map should store, for each total, the first boundary where it appeared, and never overwrite it. The length of the run is then $b - a$, because boundaries count days.

| Day | Total | Boundary after it | Look for | First seen at | Length | Best |
| --- | --- | --- | --- | --- | --- | --- |
| (start) | 0 | 0 | | | | 0 |
| 0 | 2 | 1 | 0 | 0 | 1 | 1 |
| 1 | 3 | 2 | 1 | | | 1 |
| 2 | 0 | 3 | −2 | | | 1 |
| 3 | 4 | 4 | 2 | 1 | 3 | 3 |
| 4 | 2 | 5 | 0 | 0 | 5 | 5 |
| 5 | 3 | 6 | 1 | | | 5 |
| 6 | 4 | 7 | 2 | 1 | 6 | 6 |
| 7 | 3 | 8 | 1 | | | 6 |

The map ends up as `0 → 0, 2 → 1, 3 → 2, 4 → 4`. When a total comes round again, as 0 does after day 2, its first boundary is kept.

Look at day 4. Its total is 2, so the partner is 0. The total 0 appeared at boundary 0 and again at boundary 3. Using the first gives a run of 5 days; using the second would give 2. Keeping the first appearance is what makes the answer the longest.

### Python
```python
def longest_net_run(changes, target):
    first_seen = {0: 0}
    total = best = 0
    for boundary, change in enumerate(changes, start=1):
        total += change
        start = first_seen.get(total - target)
        if start is not None:
            best = max(best, boundary - start)
        if total not in first_seen:
            first_seen[total] = boundary
    return best
```

### JavaScript
```javascript
function longestNetRun(changes, target) {
  const firstSeen = new Map([[0, 0]]);
  let total = 0;
  let best = 0;
  for (let boundary = 1; boundary <= changes.length; boundary++) {
    total += changes[boundary - 1];
    const start = firstSeen.get(total - target);
    if (start !== undefined) best = Math.max(best, boundary - start);
    if (!firstSeen.has(total)) firstSeen.set(total, boundary);
  }
  return best;
}
```

**Complexity.** $O(n)$ time on average and $O(n)$ space, as in Problem 2.

**Edge cases.** In Python, `start is not None` matters, because the starting boundary is 0 and `if start:` would skip it; the JavaScript test against `undefined` exists for the same reason. A target of 0 asks for the longest balanced run, and the code needs no change for it. If no run hits the target the answer is 0, which here cannot be confused with a real run, because every real run has at least one day. To report *which* days, keep the start boundary alongside `best`: the run covers days `start` to `boundary - 1`.

The three map-based problems differ only in what the map stores. Store counts to count runs, the first position to find the longest, and the latest position to find the shortest. Choosing the wrong one gives an answer that looks reasonable and is wrong, so say out loud which one you are storing and why.

## Problem 4: Runs that fill whole boxes

A farm shop sells eggs in boxes of 6. Each day's net change in its egg stock, eggs laid minus eggs sold, can be positive or negative. The owner wants to know how many runs of consecutive days had a net change that is a whole number of boxes: a multiple of `box`, including 0.

With changes `[-4, 1, 5, -3, -5, 2, 6, -2]` and boxes of 6, there are 9 such runs. Days 1 and 2, for example, changed by `1 + 5 = 6`, and days 0 to 4 by `-4 + 1 + 5 - 3 - 5 = -6`.

**The slow way.** Check every run: $O(n^2)$.

**The insight.** $P_b - P_a$ is a multiple of 6 exactly when $P_a$ and $P_b$ leave the same remainder when divided by 6. So replace each running total by its remainder and count *pairs of equal remainders*. This is Problem 2 again, but the partner of a total is "any earlier total with the same remainder" instead of "total minus target".

| Boundary | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Total | 0 | −4 | −3 | 2 | −1 | −6 | −4 | 2 | 0 |
| Remainder | 0 | 2 | 3 | 2 | 5 | 0 | 2 | 2 | 0 |

Remainder 0 appears at three boundaries, which make $3 \times 2 / 2 = 3$ pairs. Remainder 2 appears at four, which make $4 \times 3 / 2 = 6$ pairs. Remainders 3 and 5 appear once each and make none. The answer is $3 + 6 = 9$.

The negative totals are where it goes wrong in many languages. A total of −4 is −6 plus 2, one whole box below zero plus two eggs, so its remainder is 2. Python's `%` agrees and gives `-4 % 6 == 2`. JavaScript, Java, C and C++ give `-4 % 6 == -4`, which keeps the sign of the left side. With that, −4 and 2 look different even though they differ by exactly one box, and the four pairs that join boundaries 1 or 6 with boundaries 3 or 7 are missed. A plain `%` in JavaScript reports 5 instead of 9. The fix is to shift the remainder into range: `((total % box) + box) % box`.

### Python
```python
def whole_box_runs(changes, box):
    if box <= 0:
        return 0
    seen = {0: 1}
    total = runs = 0
    for change in changes:
        total += change
        remainder = total % box
        runs += seen.get(remainder, 0)
        seen[remainder] = seen.get(remainder, 0) + 1
    return runs
```

### JavaScript
```javascript
function wholeBoxRuns(changes, box) {
  if (box <= 0) return 0;
  const seen = new Map([[0, 1]]);
  let total = 0;
  let runs = 0;
  for (const change of changes) {
    total += change;
    const remainder = ((total % box) + box) % box;
    runs += seen.get(remainder) ?? 0;
    seen.set(remainder, (seen.get(remainder) ?? 0) + 1);
  }
  return runs;
}
```

**Complexity.** $O(n)$ time. The map holds at most `box` different remainders, so the space is $O(\min(n, \text{box}))$, which is tiny for boxes of 6 however long the log is.

**Edge cases.** A box size of 0 or less makes no sense and returns 0 rather than dividing by zero. A box of 1 counts every run, $n(n+1)/2$ of them. Days with no change form runs of length one that count, since 0 is a multiple of every box size. If the question asks for runs of *at least two* days, a common twist, add each remainder to the map one step late, so that a boundary can only pair with boundaries at least two before it. Exercise 7 does this, and Problem 10 makes a method of it.

## Problem 5: Guests on every night

Sometimes the updates are ranges and the questions are single points. A guest house has stays, each with an arrival day and a departure day, and wants the number of guests on every night.

A stay `(1, 4)` arrives on day 1 and leaves on the morning of day 4, so it covers nights 1, 2 and 3. This is the half-open convention from Chapter 5, Intervals: the departure day itself is not a night of the stay.

With 7 nights and stays `[(0, 3), (1, 4), (1, 2), (3, 7), (5, 6)]`, the guests per night are `[1, 3, 2, 2, 1, 2, 1]`.

**The slow way.** For each stay, add one to every night it covers. With $s$ stays of up to $n$ nights, that is $O(s \cdot n)$. A season of 200 nights with 3,000 stays averaging a week is about 21,000 updates, which is fine; a hotel chain with a year of data and a million stays is not.

**The insight.** Do not touch each night of each stay. Mark `+1` on arrival and `-1` on departure, then take a running total.

![Five stays drawn as bars over seven nights, with their marks and the running total below](04-difference-marks.svg)
<p align="center">Figure 3: Each stay adds one mark where it begins and one where it ends; the running total of the marks is the number of guests</p>

At index 3 one guest leaves and another arrives, and the marks cancel to 0. The marks are `[1, 2, -1, 0, -1, 1, -1, -1]`, and their running totals are the answer. The last index exists only to hold departures on the final morning, and it is never read as a night.

### Python
```python
def guests_per_night(nights, stays):
    change = [0] * (nights + 1)
    for arrive, depart in stays:
        change[arrive] += 1
        change[depart] -= 1
    guests, present = [], 0
    for night in range(nights):
        present += change[night]
        guests.append(present)
    return guests
```

### JavaScript
```javascript
function guestsPerNight(nights, stays) {
  const change = new Array(nights + 1).fill(0);
  for (const [arrive, depart] of stays) {
    change[arrive]++;
    change[depart]--;
  }
  const guests = [];
  let present = 0;
  for (let night = 0; night < nights; night++) {
    present += change[night];
    guests.push(present);
  }
  return guests;
}
```

With $n$ nights and $s$ stays this takes $O(n + s)$ time, however long the stays are. The marks take $O(n)$ space.

**Edge cases.** A stay that arrives and departs on the same day adds and removes a mark in the same slot, so it has no effect, which is right: it covers no nights. A departure on day `nights` uses the spare slot. A stay that runs past the end of the period must be clipped by the caller; Python raises an error for an index past the end, and JavaScript quietly grows the array, which hides the bug instead. If each stay has a party size, mark `+size` and `-size` instead of 1; nothing else changes.

**When the days are not small numbers.** If stays are timestamps in seconds across a year, a list of marks would have 31 million slots, mostly empty. Then keep only the marks that exist, as pairs of time and change, sort them, and take the running total in time order. That is the sweep of Chapter 5, Intervals, and it costs $O(s \log s)$ whatever the times are.

## Problem 6: Apples in any block of trees

An orchard is planted in a grid of rows and columns, and at harvest each tree's yield is recorded. The manager asks questions such as "how many apples came from rows 1 to 2, columns 1 to 3?", with both ends included. Answer each in constant time.

With this 4 × 5 grid, the block in rows 1 to 2 and columns 1 to 3 holds `4 + 0 + 2 + 2 + 6 + 1 = 15` apples.

```text
        col 0  col 1  col 2  col 3  col 4
row 0     3      0      2      5      1
row 1     1      4      0      2      3
row 2     2      2      6      1      0
row 3     0      3      1      4      2
```

**The slow way.** Add up the block each time: $O(r \cdot c)$ per question for a block of $r$ rows and $c$ columns.

**The insight.** Extend the running total to two dimensions. Let $T_{i,j}$ be the total of the block above and to the left of boundary $(i, j)$: every tree in the first $i$ rows and the first $j$ columns. A border of zeros along the top and left plays the role of $P_0 = 0$.

Each total can be built from three neighbours already computed. The block up to $(i+1, j+1)$ is the tree itself, plus the block above, plus the block to the left; but the corner block is in both of those, so subtract it once:

$$T_{i+1,\,j+1} = \text{grid}_{i,j} + T_{i,\,j+1} + T_{i+1,\,j} - T_{i,\,j}$$

A question uses the same reasoning in reverse. Take the big block up to the bottom-right corner, remove the strip above the question and the strip to its left, and add back the corner, which was removed twice:

$$\text{sum} = T_{b+1,\,r+1} - T_{t,\,r+1} - T_{b+1,\,l} + T_{t,\,l}$$

where $t$, $b$, $l$ and $r$ are the top row, bottom row, left column and right column, all included.

![Four small grids showing the big block, minus the strip above, minus the strip to the left, plus the corner](04-rectangle.svg)
<p align="center">Figure 4: Four lookups answer any block: the big block, minus two strips, plus the corner they share</p>

For the grid above, row 3 of the totals is `0, 6, 12, 20, 28, 32` and row 1 is `0, 3, 3, 5, 10, 11`, so the question for rows 1 to 2 and columns 1 to 3 is `T[3][4] - T[1][4] - T[3][1] + T[1][1] = 28 - 10 - 6 + 3 = 15`.

### Python
```python
def orchard_totals(grid):
    rows = len(grid)
    cols = len(grid[0]) if rows else 0
    totals = [[0] * (cols + 1) for _ in range(rows + 1)]
    for r in range(rows):
        for c in range(cols):
            totals[r + 1][c + 1] = (grid[r][c] + totals[r][c + 1]
                                    + totals[r + 1][c] - totals[r][c])
    return totals

def orchard_count(totals, top, left, bottom, right):
    rows, cols = len(totals) - 1, len(totals[0]) - 1
    if not (0 <= top <= bottom < rows and 0 <= left <= right < cols):
        return None
    return (totals[bottom + 1][right + 1] - totals[top][right + 1]
            - totals[bottom + 1][left] + totals[top][left])
```

### JavaScript
```javascript
function orchardTotals(grid) {
  const rows = grid.length;
  const cols = rows ? grid[0].length : 0;
  const totals = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      totals[r + 1][c + 1] = grid[r][c] + totals[r][c + 1] + totals[r + 1][c] - totals[r][c];
    }
  }
  return totals;
}

function orchardCount(totals, top, left, bottom, right) {
  const rows = totals.length - 1;
  const cols = totals[0].length - 1;
  if (!(0 <= top && top <= bottom && bottom < rows && 0 <= left && left <= right && right < cols)) return null;
  return totals[bottom + 1][right + 1] - totals[top][right + 1] - totals[bottom + 1][left] + totals[top][left];
}
```

In JavaScript, `Array.from` with a function builds a separate row each time. Writing `new Array(rows + 1).fill(new Array(cols + 1).fill(0))` would put the *same* row in every slot, and every write would land in all of them; Python's `[[0] * (cols + 1)] * (rows + 1)` has the same trap, which is why the listing uses a comprehension.

**Complexity.** Building is $O(R \cdot C)$ time and space for a grid of $R$ rows and $C$ columns. Each question is four lookups, $O(1)$.

**Edge cases.** An empty grid gives totals `[[0]]`, and every question is out of range. A one-tree block works with no special case. Mixing up rows and columns in the formula is the usual bug; writing the four terms as "bottom-right, top-right, bottom-left, top-left" in that order, with the signs `+ - - +`, makes it easy to check.

## Problem 7: The longest run within a budget, with refunds

Chapter 2, Sliding Windows, found the longest run of days whose costs stay within a budget, and showed that the window breaks when some costs are negative refunds. This problem finishes the job: find the longest run of consecutive days whose total is at most `budget`, when costs can be negative. Return 0 if no single day fits.

With costs `[5, -2, 4, 6, -7, 3, 2]` and a budget of 4, the answer is 5: days 1 to 5 cost `-2 + 4 + 6 - 7 + 3 = 4`. A sliding window reports 3 here, because it throws away days that a later refund would have made affordable.

**The slow way.** Check every run: $O(n^2)$.

**The insight.** A run from boundary $a$ to boundary $b$ fits when $P_b - P_a \le \text{budget}$, that is, when $P_a \ge P_b - \text{budget}$. For each end $b$ you want the *earliest* boundary $a$ whose total is at least the goal $P_b - \text{budget}$.

The running totals themselves go up and down, so they cannot be searched directly. But consider $H_a$, the highest of the totals $P_0, \ldots, P_a$. It never goes down, so it is sorted, and binary search applies. And the first boundary where $H$ reaches the goal is exactly the first boundary where $P$ reaches it, because $H$ only rises at a boundary where $P$ itself sets a new high. So binary-search $H$ for the first value at least the goal; the position found is the best start. Chapter 6, Binary Search, explains the search itself; here Python's `bisect_left` does it.

| End `b` | Cost | $P_b$ | Goal $P_b - 4$ | $H_0 \ldots H_{b-1}$ | Earliest start | Length | Best |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 | 5 | 1 | 0 | none | | 0 |
| 2 | −2 | 3 | −1 | 0 5 | 0 | 2 | 2 |
| 3 | 4 | 7 | 3 | 0 5 5 | 1 | 2 | 2 |
| 4 | 6 | 13 | 9 | 0 5 5 7 | none | | 2 |
| 5 | −7 | 6 | 2 | 0 5 5 7 13 | 1 | 4 | 4 |
| 6 | 3 | 9 | 5 | 0 5 5 7 13 13 | 1 | 5 | 5 |
| 7 | 2 | 11 | 7 | 0 5 5 7 13 13 13 | 3 | 4 | 5 |

At end 6 the goal is 5. The highest totals are `0, 5, 5, 7, 13, 13`, and the first one that reaches 5 is at boundary 1. So the run starts after day 0 and covers days 1 to 5.

![A line that rises and falls, a staircase above it that only rises, and a dashed goal line meeting both at the same boundary](04-highest-so-far.svg)
<p align="center">Figure 5: The totals (line) cannot be searched, the highest so far (steps) can, and both first reach the goal of 5 at boundary 1</p>

### Python
```python
from bisect import bisect_left

def longest_with_refunds(costs, budget):
    highest = [0]
    total = best = 0
    for end, cost in enumerate(costs, start=1):
        total += cost
        start = bisect_left(highest, total - budget)
        if start < end:
            best = max(best, end - start)
        highest.append(max(highest[-1], total))
    return best
```

### JavaScript
```javascript
function longestWithRefunds(costs, budget) {
  const highest = [0];
  let total = 0;
  let best = 0;
  for (let end = 1; end <= costs.length; end++) {
    total += costs[end - 1];
    const goal = total - budget;
    let low = 0;
    let high = highest.length;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (highest[middle] >= goal) high = middle;
      else low = middle + 1;
    }
    if (low < end) best = Math.max(best, end - low);
    highest.push(Math.max(highest[highest.length - 1], total));
  }
  return best;
}
```

The order inside the loop matters. When the search runs for end $b$, `highest` holds $H_0$ to $H_{b-1}$ only, so the start found is always before the end. Appending $H_b$ first would let a run start at its own end, which is the empty run.

**Complexity.** Each end does one binary search over at most $n + 1$ values: $O(n \log n)$ time and $O(n)$ space. With all costs non-negative, the sliding window of Chapter 2 is $O(n)$ and needs no list, so use it when you can.

**Edge cases.** If every day costs more than the budget, no search succeeds and the answer is 0. A budget below zero is meaningful here, unlike in a window: a run can total −3 if it contains refunds. Ties are handled by `bisect_left`, which finds the first position whose value is at least the goal; `bisect_right` would skip a boundary whose total equals the goal exactly and miss runs that use the whole budget.

## Why it works

"It passes the example" is a weak answer when an interviewer asks whether you are sure. The arguments behind this chapter are short, and each one leans on a condition. Below, each condition is also taken away, to show what breaks.

### A run is a pair of boundaries

A list of $n$ values has $n + 1$ boundaries, one before each value and one at the end. Choose two different boundaries and you have chosen one run, the values between them. Every run arises in this way exactly once, so there are $n(n+1)/2$ of them. The total of the run is

$$v_a + v_{a+1} + \cdots + v_{b-1} = P_b - P_a$$

because $P_b$ contains everything in $P_a$, and the common part cancels. Nothing was said about the signs of the values, and this is why negative numbers do no harm here, while a sliding window cannot live with them.

What was used is that the run has no holes. Drop that, and the pairs no longer describe the choices. Take the values 5, 1, 5 and ask whether some of them add up to 10. They do, the first and the last. The running totals are 0, 5, 6, 11, and no two of them differ by 10. Choosing any days you like, with gaps, is a question for Chapter 13, Dynamic Programming.

### Every run is counted once

`count_runs` claims that when it stands at boundary $b$, the map holds the totals $P_0$ to $P_{b-1}$ and nothing else. So the number it looks up is the number of runs that *end* at $b$ with the right total. Each run has one end, so adding these numbers over all $b$ counts each run once.

The claim depends on looking up before recording. Swap the two lines, and the map also holds $P_b$ itself while you look. Does it matter? With the reservoir's changes and a target of 2 it does not: both versions report 6, because $P_b$ can never differ from itself by 2. With a target of 0 the right answer is 6 and the swapped version says 14, one extra for each of the eight days. A test with a non-zero target will never find this mistake.

It also matters that the partner can be found from its total *alone*. "Runs with an average of exactly 4" fails that at first sight, since the average depends on the length too. Subtract 4 from every value, and the question becomes "runs with a total of exactly 0", which passes. Whenever a condition mixes total and length, look for a change to the values that removes the length.

### One position is enough

`longest_net_run` keeps only the first boundary for each total and forgets the rest. Why is it safe to forget? Suppose boundaries $a$ and $a'$ have the same total and $a \lt a'$. Any later end that could use $a'$ could use $a$ instead, with the same net change and a longer run. So $a'$ can never be needed.

That sentence contains the condition: longer is always welcome. Add the words "but at most 3 days" to the question and it fails. The changes 1, 2, −1, −2, 5, −5 have the totals 0, 1, 3, 2, 0, 5, 0. With a target of 0 and a limit of 3 days, the last boundary has two partners, boundary 0 and boundary 4. The first is 6 days back and too far. The second gives the 2-day run 5, −5, which is the answer. A map of first positions has forgotten it and reports nothing. The repair is to keep, for each total, a queue of all its boundaries, and to drop the front one while it is out of reach.

### The highest so far

Problem 7 rests on the same thought with "equal" replaced by "at least". Call a start *beaten* if some earlier start has a total at least as high. Whatever goal the beaten start reaches, the earlier one reaches as well, and it gives the longer run. The unbeaten starts are the ones that set a new high, so their totals rise from left to right, and a rising list can be searched by halving.

The condition is again that longer is better. Ask for the *shortest* run and the preference turns round: a start is now beaten by a *later* start with a total at least as high, and which starts survive changes with every day that passes. Chapter 2, Sliding Windows, works through that case in "The shortest climb", with a queue that shrinks from both ends.

### Marks do not care about order

Take a single update, `+x` on positions $a$ to $b - 1$. Its marks are `+x` at $a$ and `-x` at $b$, and their running total is 0 before $a$, then `x`, then 0 again from $b$ on. That is the update itself. Now take many updates. Adding their marks together and then taking the running total gives the same list as taking the running total of each and adding those, because sums can be rearranged freely. So each position ends with the sum of all updates that cover it, in whatever order they came.

Two conditions hide in that argument. The first is that every update *adds*. A tank that holds at most 10 units receives +8, then +8, and then gives up 8. The real levels are 8, 10, 2. The marks know nothing about the brim and say 8. "Set positions 0 to 4 to the value 3" is no better, because then the last word wins and the order is everything. For that kind of update, go through the list backwards: each position keeps the first value it is given, and positions already filled are skipped.

The second condition is that nobody looks until all the updates are in. If questions and updates arrive mixed together, each question would need a fresh pass. "When the values change" has the structure for that.

## What can stand in for adding

The pattern never used that the values are *numbers*, only three facts about adding them. It does not matter how a long sum is bracketed. There is a neutral starting value, 0. And a part at the front can be taken off again: there is an *undo*. Anything else with these three properties can be stored as running totals and asked about in constant time.

| What is combined | Start with | Undo | A question it answers |
| --- | --- | --- | --- |
| Numbers, by adding | 0 | Subtract | How much fell between two days |
| Several counters side by side | All 0 | Subtract each one | How many of each letter in a stretch |
| The set of kinds seen an odd number of times | Empty set | Flip the same kinds again | Which socks in a stretch lack a partner |
| Growth factors, by multiplying | 1 | Divide | By how much the starter grew between two feeds |
| Rearrangements of a row of dancers | Nobody moves | The reverse rearrangement | What figures 4 to 9 do as a whole |
| Largest, smallest | | None | |
| Greatest common divisor | 0 | None | |
| "Every one of them", "any of them" | True, false | None | |

**The dancers need care,** because the order of two rearrangements matters. The effect of figures 4 to 9 is "undo the first three figures, *then* do the first nine". Do the first nine and then undo three, and you have usually described some other dance. For numbers the two agree, so nobody notices which one they wrote.

**A zero spoils a product,** since nothing can be divided by it. Keep two lists: the running product of the non-zero factors, and a running count of the zeros. For the factors 2, 0, 5, 3 the products are 1, 2, 2, 10, 30 and the counts are 0, 0, 1, 1, 1. The last two factors multiply to 30 / 2 = 15 with no zero among them. The first three contain one zero, so their product is 0, whatever the division says.

**"Any of them" can be rescued by counting.** "Was there a frost between day `a` and day `b`?" combines days by "or", which has no undo: knowing that some day up to `b` had frost, and that some day up to `a` had it, says nothing about the days between. Count the frosty days instead. Counts can be subtracted, and there was a frost if the difference is above 0. The same change turns "were they all dry?" into "is the number of wet days 0?".

**A maximum cannot be rescued.** Suppose the highest of the first 3 readings is 9, and the highest of the first 6 is 9 as well. Readings 4 to 6 may be anything up to 9. The information is gone, and no clever formula will bring it back. Range maximum questions use a different idea, a *sparse table*: store the maximum of every block whose length is a power of two, and cover the range you want with two blocks that overlap. The overlap does no harm, because counting a value twice does not change which is largest. The two families are mirror images. Sums have an undo but do not forgive an overlap; maxima, common divisors, "all" and "any" forgive an overlap but have no undo. Problem 11 meets a case with no undo, where running totals are still the answer.

**An undo survives going round the clock.** The electricity meter in the cupboard is a running total that somebody else keeps for you. One with five digits goes from 99,999 back to 00,000. If it read 99,870 in March and reads 00,310 in June, you used 440 units: $(310 - 99{,}870) \bmod 100{,}000 = 440$. Subtraction works on the dial as long as fewer than 100,000 units pass between two readings. The same holds for a computer's unsigned 32-bit counters: the running total may overflow a hundred times, and the total of a range still comes out right, provided the range itself stays below $2^{32}$.

## Problem 8: More dry days than wet

A thatcher keeps a diary with one letter a day, `D` for dry and `W` for wet. She can work around the odd wet day, so what she looks for is the longest run of consecutive days with more dry days than wet ones. For `WWDWDDDWWDWWWD` the answer is 9: days 1 to 9 hold five dry days and four wet ones.

**A rule that sounds right.** Walk through the diary and keep a lead, up one for a dry day and down one for a wet day. When the lead drops to 0, the run so far is no use to anybody, so start again after it.

Try `WDD`. The rule throws the first day away and reports 2, but all three days form a run with two dry days and one wet. On the fourteen days above it reports 7. A wet day at the front can be paid for by dry days that have not come yet, and the rule never lets a run begin in debt.

**The insight.** With +1 for dry and −1 for wet, a run from boundary $a$ to boundary $b$ is good when $P_b - P_a \ge 1$. The best start for $b$ is the *earliest* boundary whose total is at most $P_b - 1$. Problem 7 found such boundaries by binary search. Here there is a shortcut, because these totals never jump. They move by exactly 1 each day. To get from 0 down to −3, the total must stop at −1 and at −2 on the way. So the first boundary with a total of *at most* $-3$ is the first with a total of *exactly* $-3$, and each new depth is reached for the first time only after all the shallower ones.

That means no map and no search. Keep a list `lows`, where `lows[k]` is the first boundary at which the total was $-k$. New depths arrive in order, so each is appended at the end.

![The running total drawn as a path over fourteen days, with the first visit to each new depth marked and the best run drawn as a level bar](04-dry-walk.svg)
<p align="center">Figure 6: The path rises on dry days and falls on wet ones; the hollow circles are the first visits to −1, −2 and −3, and the best run climbs from −1 at boundary 1 to 0 at boundary 10</p>

At boundary 10 the total is 0, so the start must be at −1 or lower. `lows[1]` is boundary 1, and the run has 10 − 1 = 9 days. At boundary 7 the total is 1, which is above zero, so the whole diary up to that point is a good run and nothing needs looking up. At boundary 13 the total reaches −3 for the first time: no earlier boundary is lower, so no good run ends there.

### Python
```python
def longest_mostly_dry(days):
    lows = [0]
    total = best = 0
    for boundary, day in enumerate(days, start=1):
        total += 1 if day == "D" else -1
        if total > 0:
            best = boundary
        elif -total == len(lows):
            lows.append(boundary)
        elif 1 - total < len(lows):
            best = max(best, boundary - lows[1 - total])
    return best
```

### JavaScript
```javascript
function longestMostlyDry(days) {
  const lows = [0];
  let total = 0;
  let best = 0;
  for (let boundary = 1; boundary <= days.length; boundary++) {
    total += days[boundary - 1] === "D" ? 1 : -1;
    if (total > 0) best = boundary;
    else if (-total === lows.length) lows.push(boundary);
    else if (1 - total < lows.length) best = Math.max(best, boundary - lows[1 - total]);
  }
  return best;
}
```

The three branches are the three cases: the total is above zero, it is a new low, or some earlier boundary was one step lower. On a boundary at the lowest depth reached so far but not for the first time, none of them applies, and nothing should happen.

**A second way to see it.** Suppose a good run has a lead of 2 or more and is not the whole diary. Then it has a neighbouring day, and taking that day in, dry or wet, leaves a lead of at least 1. So it was not the longest. The longest good run is therefore either the whole diary or a run with a lead of *exactly* 1. Check the first case on its own, and `longest_net_run` from Problem 3 with a target of 1 does the rest. The two solutions look different and rest on the same fact, that one day changes the lead by one.

**Complexity.** $O(n)$ time. The list grows by at most one entry a day, so $O(n)$ space, and in a mixed diary far less.

**Edge cases.** An empty diary, or one with only wet days, gives 0. If "at least as many dry days as wet" is enough, a start with the *same* total will do, and `lows[1 - total]` becomes `lows[-total]`. Small change, different answer: the diary `DW` has a longest run of 1 under the first wording and 2 under the second.

**Follow-up: hours of sun and hours of rain.** Now the total can move by any amount in a day. It can jump from −1 to −6, the list no longer has an entry for every depth, and "first at most" is no longer "first exactly". Keep the new lows as pairs of total and boundary and search them, as in Problem 7 turned upside down. The second mock interview finds a way that needs no search.

## Problem 9: Socks off the line

At a launderette, socks come off the line one at a time and drop into a basket. Take any run of consecutive socks. It is *tidy* if the socks can be folded into matching pairs with at most one left over. How many runs are tidy?

Write each kind of sock as a letter. For `rggbr` there are 15 runs and 9 of them are tidy. `gg` is a pair, `rgg` leaves only the red one, and every single sock is tidy. The whole line is tidy too: two red, two green and one blue. `gbr` is not.

**The slow way.** For each start, walk right and keep a count per kind, plus the number of kinds whose count is odd. That is $O(n^2)$.

**The insight.** The counts themselves do not matter, only whether each is odd. So the running "total" is a set: the kinds seen an odd number of times so far. Each sock flips its own kind in or out of the set. Call the set at boundary $b$ $S_b$.

What about the run from $a$ to $b$? A kind has an odd count in the run exactly when it is in one of $S_a$ and $S_b$ and not in the other, because whatever happened before $a$ is in both and cancels. A run is tidy, then, when $S_a$ and $S_b$ differ in at most one kind.

In Problem 2 each boundary had one kind of partner. Now it has several: the same set, and every set that differs from it in one kind. With $k$ kinds that is $k + 1$ lookups.

| Boundary | Sock | Odd kinds | Same set | Red flipped | Green flipped | Blue flipped | Runs ending here |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | | none | | | | | |
| 1 | r | r | 0 | 1 | 0 | 0 | 1 |
| 2 | g | r g | 0 | 0 | 1 | 0 | 1 |
| 3 | g | r | 1 | 1 | 1 | 0 | 3 |
| 4 | b | r b | 0 | 0 | 0 | 2 | 2 |
| 5 | r | b | 0 | 1 | 0 | 1 | 2 |

![Six columns of three squares, one square per kind, filled when the count so far is odd, with the last column joined to two earlier ones](04-sock-sets.svg)
<p align="center">Figure 7: Each column is the set of odd kinds at a boundary; boundary 5 pairs with boundaries 0 and 4, the columns that differ from it in one square</p>

Store the set as the bits of one number, with one bit for each kind. Flipping a kind is then the exclusive-or of Chapter 15, Bits and Numbers, and the number itself is the key in the map.

### Python
```python
def pairable_runs(socks):
    kinds = {}
    seen = {0: 1}
    odd = runs = 0
    for sock in socks:
        odd ^= 1 << kinds.setdefault(sock, len(kinds))
        runs += seen.get(odd, 0)
        for place in range(len(kinds)):
            runs += seen.get(odd ^ (1 << place), 0)
        seen[odd] = seen.get(odd, 0) + 1
    return runs
```

### JavaScript
```javascript
function pairableRuns(socks) {
  const kinds = new Map();
  const seen = new Map([[0, 1]]);
  let odd = 0;
  let runs = 0;
  for (const sock of socks) {
    if (!kinds.has(sock)) kinds.set(sock, kinds.size);
    odd ^= 1 << kinds.get(sock);
    runs += seen.get(odd) ?? 0;
    for (let place = 0; place < kinds.size; place++) {
      runs += seen.get(odd ^ (1 << place)) ?? 0;
    }
    seen.set(odd, (seen.get(odd) ?? 0) + 1);
  }
  return runs;
}
```

Kinds get their bit when they first appear. The inner loop tries only the kinds met so far, and that is enough: an earlier set cannot contain a kind that had not yet come off the line.

**Complexity.** $O(nk)$ time for $k$ kinds. The map holds at most $\min(n + 1, 2^k)$ sets.

**Edge cases.** An empty line has no runs. If all $n$ socks are alike, every run is tidy, $n(n+1)/2$ of them. In JavaScript the bit operators work on 32 bits, so this listing is good for up to 32 kinds. Python has no such limit.

**Follow-ups.** For "every sock paired, none left over", drop the inner loop and look only for the same set. For the *longest* tidy run, store the first boundary of each set and take the earliest of the $k + 1$ partners. With hundreds of kinds the numbers in the map become long. A common trick is to give every kind a random 64-bit label and combine the labels by exclusive-or: two different sets then collide only by a remote chance, and the key stays small.

## Problem 10: The late-opening season

A museum may open late for one unbroken stretch of evenings. For each evening there is a forecast of the gain, ticket sales less wages, and some are negative. The staff agreement says that a season must last *at least five evenings*. Which season earns the most?

The forecasts, in hundreds of pounds, are `[5, -8, 4, 3, -6, 7, -3, 2, -9, 6]`. The best season is evenings 2 to 7, for `4 + 3 - 6 + 7 - 3 + 2 = 7`.

**First without the agreement.** For a season ending at boundary $b$, the gain is $P_b - P_a$, and $P_b$ is fixed. So the best start is the boundary with the *lowest* total so far. Remember that lowest total while walking, and the best season of any length falls out in one pass. Here it is evenings 2 to 5, for 8.

You may know this in another form: add up the values, and whenever the sum drops below zero, start again from zero. It is the same method. The sum drops below zero at exactly the moment when the running total falls below its lowest value so far.

**Now the agreement.** Evenings 2 to 5 are only four. Could the winner be stretched to five? Adding evening 1 gives 0, and adding evening 6 gives 5. The real answer is 7, a season of six evenings, so patching the unlimited winner does not work.

**The insight.** At boundary $b$ the allowed starts are the boundaries 0 to $b - 5$. When $b$ moves on by one, exactly one new boundary becomes allowed. So make every boundary wait: it may enter the contest for "lowest so far" only when it is five evenings old.

| End `b` | $P_b$ | Let in | Lowest let in so far | Gain |
| --- | --- | --- | --- | --- |
| 5 | −2 | boundary 0, total 0 | 0 at 0 | −2 |
| 6 | 5 | boundary 1, total 5 | 0 at 0 | 5 |
| 7 | 2 | boundary 2, total −3 | −3 at 2 | 5 |
| 8 | 4 | boundary 3, total 1 | −3 at 2 | 7 |
| 9 | −5 | boundary 4, total 4 | −3 at 2 | −2 |
| 10 | 1 | boundary 5, total −2 | −3 at 2 | 4 |

![The running totals as a line, with the end at boundary 8, four recent boundaries greyed out as too young, and the lowest allowed one marked](04-late-openings.svg)
<p align="center">Figure 8: Standing at boundary 8, the four grey boundaries are too recent to start a season; the lowest of the others is boundary 2</p>

### Python
```python
def best_late_openings(gains, shortest):
    totals = rain_totals(gains)
    best = None
    lowest_at = 0
    for end in range(shortest, len(totals)):
        if totals[end - shortest] < totals[lowest_at]:
            lowest_at = end - shortest
        gain = totals[end] - totals[lowest_at]
        if best is None or gain > best[0]:
            best = (gain, lowest_at, end - 1)
    return best
```

### JavaScript
```javascript
function bestLateOpenings(gains, shortest) {
  const totals = rainTotals(gains);
  let best = null;
  let lowestAt = 0;
  for (let end = shortest; end < totals.length; end++) {
    if (totals[end - shortest] < totals[lowestAt]) lowestAt = end - shortest;
    const gain = totals[end] - totals[lowestAt];
    if (best === null || gain > best[0]) best = [gain, lowestAt, end - 1];
  }
  return best;
}
```

The function uses `rain_totals` from Problem 1, and returns the gain with the first and last evening.

**Complexity.** $O(n)$ time. The totals take $O(n)$ space. If the forecasts arrive as a stream, only the last `shortest` totals have to be kept.

**Edge cases.** With fewer evenings than the agreement demands there is no season, and the function returns nothing. If every evening loses money it returns the season that loses least; if the museum is also free not to open at all, compare the result with 0. With `shortest` equal to 1 this is the plain "best run" question.

**Follow-up: at most five evenings.** Now old boundaries must *leave* as well as new ones enter, and a single remembered minimum cannot forget. Chapter 2 solves it with a queue of candidates, in "What a window can remember". Compare the two: a lower limit on the length delays the entrance, an upper limit adds an exit, and only the exit needs a new structure.

**Follow-up: the season may run over New Year.** The evenings form a ring. Without a minimum length there is a neat way. A season that crosses the year's end leaves out an ordinary unbroken stretch in the middle, so its gain is the grand total minus the total of what is left out. Find the *worst* ordinary run, subtract it, and compare with the best ordinary run. Watch for the case where every value is negative: the worst run is then the whole year, and leaving it out describes a season with no evenings.

## Problem 11: The coil to send back

A marina has five coils of rope, 84, 126, 90, 210 and 168 metres long. All of it is to be cut into mooring lines of one and the same length, in whole metres, with nothing wasted. With all five coils the longest possible line is 6 metres. The supplier will take one coil back. Which one should go, so that the lines can be as long as possible?

Send back the 90-metre coil and the lines can be 42 metres long.

**The slow way.** The longest line for a set of coils is their greatest common divisor, the largest number that divides them all. For each coil, compute it over the others. With $n$ coils that is about $n^2$ divisor computations.

**Why the obvious shortcut fails.** With sums you would take the total of everything and subtract one coil. A common divisor cannot be subtracted. All five coils share 6, and the coil in question is 90. The divisor of the other four might be 6, 12 or 42: each of them, combined with 90, gives 6.

**The insight.** Take one coil out of a row, and what remains is two stretches. One starts at the beginning and the other stops at the end. Each of them is a running result, one built from the left and one from the right. No undo is needed, because nothing is ever taken off. The two parts are only put together.

| Coil | 84 | 126 | 90 | 210 | 168 |
| --- | --- | --- | --- | --- | --- |
| Divisor of the coils to its left | 0 | 84 | 42 | 6 | 6 |
| Divisor of the coils to its right | 6 | 6 | 42 | 168 | 0 |
| Both together | 6 | 6 | **42** | 6 | 6 |

The 0 at each end is the neutral value. Every number divides 0, so the common divisor of 0 and $x$ is $x$. It stands for "no coils yet", as the leading 0 of the totals does.

![Five coils in a row; brackets from the left and from the right show the running divisors that meet around the coil left out](04-rope-ends.svg)
<p align="center">Figure 9: Leaving out the third coil joins the running divisor of the first two, 42, with the running divisor of the last two, 42</p>

### Python
```python
from math import gcd


def rope_without_one(coils):
    after = [0] * (len(coils) + 1)
    for i in range(len(coils) - 1, -1, -1):
        after[i] = gcd(coils[i], after[i + 1])
    before = 0
    longest, left_out = 0, None
    for i, coil in enumerate(coils):
        piece = gcd(before, after[i + 1])
        if piece > longest:
            longest, left_out = piece, i
        before = gcd(before, coil)
    return longest, left_out
```

### JavaScript
```javascript
function sharedLength(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

function ropeWithoutOne(coils) {
  const after = new Array(coils.length + 1).fill(0);
  for (let i = coils.length - 1; i >= 0; i--) after[i] = sharedLength(coils[i], after[i + 1]);
  let before = 0;
  let longest = 0;
  let leftOut = null;
  coils.forEach((coil, i) => {
    const piece = sharedLength(before, after[i + 1]);
    if (piece > longest) [longest, leftOut] = [piece, i];
    before = sharedLength(before, coil);
  });
  return [longest, leftOut];
}
```

The divisors from the right need a list, because they are used in the opposite order from the one they are made in. The one from the left is needed only at the moment it is made, so a single variable will do.

**Complexity.** Three divisor computations for each coil, so $3n$ in place of $n^2$. For 10,000 coils that is 30,000 against 100 million. Memory is $O(n)$ for the one list.

**Edge cases.** With a single coil, nothing remains after sending it back, and the function returns 0 and no coil. If all coils are the same length, any of them may go, and the first is reported. If the best result is no better than keeping everything, the marina should of course keep everything. The caller can see that by comparing with the divisor of all coils.

**Where else this fits.** The method needs only that the operation can be bracketed freely. "The product of all the other items" is a well-known case, and it works even when some items are 0, where dividing the grand product by the item would fail. "The tallest of all the other buildings" is another. So is leaving out a *stretch* of `k` neighbours instead of one item: join the result before the stretch with the result after it. A gap in the row is always two pieces that touch the ends. An island in the middle, with something missing on both sides, is not, and for that you do need an undo, or the overlapping blocks of a sparse table.

## Problem 12: One crate size for every order

A tile maker wants to buy crates of a single size. Each order is packed on its own: as many full crates as it fills, and the tiles left over are wrapped one by one. Strapping a crate costs 12 pence and wrapping a loose tile 4 pence. Today's orders are for 14, 9, 20, 14 and 6 tiles, 63 in all. Which size is cheapest?

If $T(s)$ is the number of full crates of size $s$, the cost is $12\,T(s) + 4\,(63 - s\,T(s))$. So everything depends on knowing $T(s)$ for every size.

**The slow way.** For each size, divide each order by it, throw away the remainder, and add up. With 50,000 orders of up to 10,000 tiles, that is 500 million divisions.

**The insight, first half.** Turn the question round. An order of $q$ tiles fills $\lfloor q/s \rfloor$ crates, and that is the number of multiples of $s$ that are not larger than $q$. An order of 20 with crates of 7 reaches the marks 7 and 14, so it fills two. Now add up mark by mark instead of order by order. How many orders reach the first mark, how many the second, and so on?

$$T(s) = \text{atLeast}(s) + \text{atLeast}(2s) + \text{atLeast}(3s) + \cdots$$

**The insight, second half.** `atLeast(v)`, the number of orders for `v` tiles or more, is a running total. But the list it runs over is indexed by *value*, not by position. Put a mark at 14, at 9, at 20, at 14 and at 6, then add up from the right.

![Five bars for the orders, with dashed lines at 7 and 14 tiles crossing four and three of them](04-crate-layers.svg)
<p align="center">Figure 10: With crates of 7, four orders reach the first line and three reach the second, so seven crates are filled</p>

### Python
```python
def full_crates(orders):
    largest = max(orders, default=0)
    at_least = [0] * (largest + 2)
    for tiles in orders:
        at_least[tiles] += 1
    for size in range(largest, -1, -1):
        at_least[size] += at_least[size + 1]
    crates = [0] * (largest + 1)
    for size in range(1, largest + 1):
        for filled in range(size, largest + 1, size):
            crates[size] += at_least[filled]
    return crates
```

### JavaScript
```javascript
function fullCrates(orders) {
  let largest = 0;
  for (const tiles of orders) largest = Math.max(largest, tiles);
  const atLeast = new Array(largest + 2).fill(0);
  for (const tiles of orders) atLeast[tiles]++;
  for (let size = largest; size >= 0; size--) atLeast[size] += atLeast[size + 1];
  const crates = new Array(largest + 1).fill(0);
  for (let size = 1; size <= largest; size++) {
    for (let filled = size; filled <= largest; filled += size) crates[size] += atLeast[filled];
  }
  return crates;
}
```

For today's orders, `crates[7]` is 4 + 3 = 7. A few sizes with their costs:

| Size | Full crates | Loose tiles | Cost in pence |
| --- | --- | --- | --- |
| 6 | 9 | 9 | 144 |
| 7 | 7 | 14 | 140 |
| 9 | 5 | 18 | 132 |
| 13 | 3 | 24 | 132 |
| 14 | 3 | 21 | **120** |
| 20 | 1 | 43 | 184 |

The best size is 14, and the costs around it go up and down with no pattern that would let you search for it. You have to look at every size, which is why it matters that each one is cheap.

**Complexity.** Size $s$ needs $M/s$ lookups, where $M$ is the largest order. Size 1 needs $M$ of them, size 2 needs $M/2$, and so on. The sum $M(1 + \tfrac12 + \tfrac13 + \cdots)$ grows like $M \ln M$, not like $M^2$. For $M = 10{,}000$ it is 93,668 lookups. Together with one pass over the 50,000 orders, this replaces the 500 million divisions.

**Edge cases.** A size above the largest order fills no crates, so the list stops at the largest order. An order for 0 tiles does no harm. With no orders the result is `[0]`. If a single order were for a billion tiles, a list indexed by value would be out of the question. Then sort the orders, and find each `atLeast(v)` by binary search.

**When to think of it.** Totals over values answer "how many are at least this", "how many lie between these two" and "what rank would this one have" for a fixed collection, in constant time each. They want values that are whole numbers in a modest range: ages, marks out of 100, minutes in a day, tiles. The loop over multiples is worth remembering on its own. Visiting every multiple of every number up to $M$ looks like $M^2$ steps and costs only about $M \ln M$.

## Problem 13: Where to put the milk stand

Seven farms lie along a valley road. The dairy's lorry will stop at one stand for each group of neighbouring farms, and the stand must be at one of the group's farms. Every churn is carried by hand from its farm to the stand. The dairy wants to try out many groupings, so the question comes again and again: *for farms `i` to `j`, where should the stand be, and how much carrying does it cost?* Cost is churns times kilometres.

| Farm | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Kilometre | 2 | 5 | 6 | 11 | 15 | 21 | 24 |
| Churns a day | 3 | 1 | 4 | 2 | 2 | 6 | 1 |

For all seven farms the best stand is at farm 3, kilometre 11, with a cost of 134. For farms 3 to 6 it is at farm 5, with a cost of 35.

**A plausible guess.** Put the stand at the farm nearest to the average position of the churns. That minimises the *squares* of the distances, which is a different question. Take three churns at kilometre 0, one at 10 and one at 20. The average is 6, and the nearest farm is the one at 10, for a cost of 30 + 0 + 10 = 40. A stand at 0 costs 0 + 10 + 20 = 30.

**Where.** Imagine the stand somewhere on the road and move it one kilometre to the right. Every churn that comes from the left, or from right here, is carried one kilometre further. Every churn from the right is carried one kilometre less. So the move pays as long as more churns lie to the right than do not. The best place is the farm at which, coming from the left, you have passed half of all churns. This is called the *weighted median*. The distances play no part in finding it.

With running totals of the churns, that is a search in a rising list: find the first boundary where the total has grown by half of the group's churns, rounded up.

**How much.** The distance $|x - t|$ between a farm at $x$ and the stand at $t$ is awkward in a sum. Split it at the stand and it goes away. With $w$ churns at each farm:

$$\sum_{\text{left}} w\,(t - x) = t \sum w - \sum w x \qquad\qquad \sum_{\text{right}} w\,(x - t) = \sum w x - t \sum w$$

Both sides need the same two sums over a stretch of farms, $\sum w$ and $\sum w x$. So keep *two* lists of running totals, one of the churns and one of churns times kilometre.

| Boundary | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Churns so far | 0 | 3 | 4 | 8 | 10 | 12 | 18 | 19 |
| Churns × kilometre so far | 0 | 6 | 11 | 35 | 57 | 87 | 213 | 237 |

For all seven farms, half of 19, rounded up, is 10. The churns reach 10 at boundary 4, so farm 3 is the one. On its left are 8 churns with a second sum of 35, and they cost $11 \times 8 - 35 = 53$. From farm 3 to the end there are 11 churns with a second sum of $237 - 35 = 202$, and they cost $202 - 11 \times 11 = 81$. Together that is 134.

![The cost of a stand at each kilometre, a line with corners at the farms and its lowest point at kilometre 11](04-milk-stand.svg)
<p align="center">Figure 11: The cost for all seven farms against the place of the stand; the slope changes only at farms, by twice the farm's churns, and the lowest corner is the weighted median</p>

### Python
```python
def churn_totals(places, churns):
    weights = rain_totals(churns)
    moments = rain_totals([place * count for place, count in zip(places, churns)])
    return weights, moments


def best_stand(places, weights, moments, first, last):
    total = weights[last + 1] - weights[first]
    half = weights[first] + (total + 1) // 2
    stand = bisect_left(weights, half, first + 1, last + 1) - 1
    place = places[stand]
    from_left = place * (weights[stand] - weights[first]) - (moments[stand] - moments[first])
    from_right = (moments[last + 1] - moments[stand]) - place * (weights[last + 1] - weights[stand])
    return stand, from_left + from_right
```

### JavaScript
```javascript
function churnTotals(places, churns) {
  return [rainTotals(churns), rainTotals(churns.map((count, i) => count * places[i]))];
}

function bestStand(places, weights, moments, first, last) {
  const total = weights[last + 1] - weights[first];
  const half = weights[first] + Math.ceil(total / 2);
  let low = first;
  let high = last;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (weights[middle + 1] >= half) high = middle;
    else low = middle + 1;
  }
  const place = places[low];
  const fromLeft = place * (weights[low] - weights[first]) - (moments[low] - moments[first]);
  const fromRight = moments[last + 1] - moments[low] - place * (weights[last + 1] - weights[low]);
  return [low, fromLeft + fromRight];
}
```

**Complexity.** Building is $O(n)$. Each question is one binary search and a few subtractions, $O(\log n)$, where the direct way tries every farm in the group against every other, $O(m^2)$ for a group of $m$.

**Edge cases.** For a group of one farm the stand is there and costs nothing. When exactly half of the churns are reached at a farm, the next farm with any churns is just as good, and the code takes the one on the left. A farm with no churns is harmless. The farms must be given in the order of the road, or "left" means nothing. In JavaScript keep an eye on the second sum: it grows with churns times position, and positions measured in millimetres reach $2^{53}$ sooner than you would think.

**Follow-up: two stands for the whole valley.** Try every place to split the farms into a left and a right group, and add the two costs: $n$ splits with two questions each, so $O(n \log n)$. For $k$ stands, the choice of splits is dynamic programming over "the best cost for the first `i` farms with `k` stands", and this problem's constant supply of cheap answers for "farms `i` to `j`" is what makes that table affordable. Range costs are one of the commonest helpers inside the tables of Chapter 13.

## Problem 14: The fewest courses for a stepped wall

A dry-stone wall is planned by its height at each metre, counted in stones: `[1, 3, 2, 4, 4, 1, 2]`. The builder works in *courses*. A course is one unbroken layer, one stone high, over as many neighbouring metres as she likes. How few courses build the wall?

Six are enough: one over the whole length, one over metres 1 to 4, two over metres 3 and 4, one at metre 1 and one at metre 6. Could five do it?

**The slow way.** Lay full-length courses until the lowest point of the plan is reached. The lowest metres are then finished and split the wall into separate pieces; treat each piece in the same way. This gives the right number, but it looks for a minimum again and again, up to $O(n^2)$ steps for a plan like a staircase.

**The insight.** Problem 5 went from updates to marks, and from marks to levels. Walk that road backwards. The levels are given, and each mark is the difference between a level and the one before it, with a level of 0 outside the wall:

```text
height      1   3   2   4   4   1   2  (0)
mark       +1  +2  -1  +2   0  -3  +1  -2
```

A course over metres $a$ to $b - 1$ makes exactly two marks, a $+1$ at $a$ and a $-1$ at $b$. So each course contributes one unit of rise. The plan needs 1 + 2 + 2 + 1 = 6 units of rise, so *at least* six courses are needed, whatever the builder does.

Six also suffice. Go from left to right. At each unit of rise, open a course. At each unit of fall, close one that is open. There is always one to close, because the number of open courses is the height of the wall, and that is never negative. The answer is the sum of the rises.

![A stepped wall drawn stone by stone, with six numbered courses and the rises and falls written below](04-wall-courses.svg)
<p align="center">Figure 12: Each course starts at a rise and ends at a fall, so the six units of rise need six courses and no fewer</p>

This argument is worth a second look, because it proves an optimum without comparing any plans. It finds a quantity that every solution must use up, and shows that one solution uses no more. Chapter 14, Greedy Choices, calls that a bound.

**When a wall is already there.** Now the wall stands at `[2, 2, 3, 3, 1, 1, 2]` and should become `[3, 4, 4, 2, 1, 3, 3]`. One pass of work adds a layer to an unbroken stretch or takes a layer off one. The heights that are missing are 1, 2, 1, −1, 0, 2, 1, and their marks are +1, +1, −1, −2, +1, +2, −1, −1.

A pass now makes a $+1$ and a $-1$ in *either* order. The marks add up to 0, since the list begins and ends at 0, so there is as much rise as fall. Each pass can remove at most one unit of rise, and pairing any rise with any fall removes one of each. The answer is again the sum of the rises, 1 + 1 + 1 + 2 = 5. Building from the ground is the case where the present wall is all zeros.

### Python
```python
def fewest_courses(now, wanted):
    courses = missing_before = 0
    for have, want in zip(now, wanted):
        missing = want - have
        courses += max(0, missing - missing_before)
        missing_before = missing
    return courses + max(0, -missing_before)
```

### JavaScript
```javascript
function fewestCourses(now, wanted) {
  let courses = 0;
  let missingBefore = 0;
  wanted.forEach((want, i) => {
    const missing = want - now[i];
    courses += Math.max(0, missing - missingBefore);
    missingBefore = missing;
  });
  return courses + Math.max(0, -missingBefore);
}
```

The last term is the closing mark. A stretch that ends below 0, layers still to be taken off at the last metre, needs a rise back to 0 after the end of the wall.

**Complexity.** One pass, $O(n)$ time and $O(1)$ space.

**Edge cases.** A wall that is right already needs 0 passes. A single metre needs the difference in its height. A plan with heights in the millions costs nothing extra, because the courses are counted and never laid.

**Follow-up: list the courses.** Keep a stack of the metres where courses were opened. At a fall, pop as many as the size of the fall, and write down each popped start with the metre before the fall as its end. That is the bracket matching of Chapter 7, Stacks, and the number of courses written is the number counted here.

## Problem 15: Sand for the beach

After the winter a town tips lorry loads of sand on its beach, which is measured in metres along the shore. A load tipped at one spot makes a heap: `peak` high at its centre, and one lower for every metre away from it, down to nothing. Where heaps overlap, their heights add up. (Real sand slumps. This is a drawing-board model.) Give the height at every metre.

With loads of peak 3 at metre 3, peak 4 at metre 6 and peak 5 at metre 12, on a beach of 16 metres, the heights are `[0, 1, 2, 4, 4, 4, 4, 3, 3, 3, 3, 4, 5, 4, 3, 2]`.

**The slow way.** For each load, add its height to every metre it touches. A heap of peak $p$ touches $2p - 1$ metres, so 100,000 loads with peaks of up to 1,000 can take 200 million additions.

**The insight.** The marks of Problem 5 are cheap because a flat stretch changes level in only two places. A heap changes at every metre, and marking all its changes would save nothing. But look at the changes themselves:

```text
metre       0   1   2   3   4   5   6   7
height      0   1   2   3   2   1   0   0
change      0  +1  +1  +1  -1  -1  -1   0
bend        0  +1   0   0  -2   0   0  +1
```

The row of changes is made of two flat stretches, a run of +1 and a run of −1. Flat stretches are what marks are good at. So mark the changes of the changes, called *bends* here. A heap has only three: +1 where it begins, −2 just after the peak, where rising turns into falling, and +1 just after it ends. Take the running total of the bends and you have the changes, the slope at each metre. Take the running total of the slopes and you have the heights.

![Three graphs one below the other: the heights of the beach, the slope at each metre, and the few bends that produce them](04-sand-bends.svg)
<p align="center">Figure 13: The bends (bottom) give the slopes (middle) by one running total and the heights (top) by a second; two marks share metre 7, and one lies beyond the right edge</p>

Bends of different heaps can be added together, for the reason given in "Marks do not care about order". Taking a running total twice is still only adding.

### Python
```python
def sand_heights(metres, heaps):
    spare = max((peak for _, peak in heaps), default=0)
    bend = [0] * (metres + 2 * spare + 2)
    for centre, peak in heaps:
        bend[spare + centre - peak + 1] += 1
        bend[spare + centre + 1] -= 2
        bend[spare + centre + peak + 1] += 1
    heights = []
    slope = height = 0
    for change in bend[:spare + metres]:
        slope += change
        height += slope
        heights.append(height)
    return heights[spare:]
```

### JavaScript
```javascript
function sandHeights(metres, heaps) {
  let spare = 0;
  for (const [, peak] of heaps) spare = Math.max(spare, peak);
  const bend = new Array(metres + 2 * spare + 2).fill(0);
  for (const [centre, peak] of heaps) {
    bend[spare + centre - peak + 1] += 1;
    bend[spare + centre + 1] -= 2;
    bend[spare + centre + peak + 1] += 1;
  }
  const heights = [];
  let slope = 0;
  let height = 0;
  for (let i = 0; i < spare + metres; i++) {
    slope += bend[i];
    height += slope;
    heights.push(height);
  }
  return heights.slice(spare);
}
```

**Off the left end.** A heap near metre 0 begins at a negative position. The marks there must not be lost, or the slope would be wrong for the rest of the beach. The code shifts everything to the right by the largest peak, so that no heap can begin before the list does, and cuts the extra metres off at the end.

**Complexity.** Three marks for each load and two running totals in one pass: $O(\text{loads} + \text{metres} + \text{largest peak})$. The 200 million additions become a few hundred thousand.

**Edge cases.** With no loads the beach is flat. A load with peak 0 puts +1, −2 and +1 into the same cell, and they cancel. A heap that reaches past the right end is taken care of by the spare cells, whose heights are never computed.

**Other shapes.** The same trick covers a small family of updates. The rule is to take differences until only a few non-zero marks remain.

| Update | Marks | Running totals |
| --- | --- | --- |
| Raise `a` to `b - 1` by `x` | `+x` at `a`, `-x` at `b` | 1 |
| Add 1, 2, 3, … from `a` to the end | `+1` at `a` | 2 |
| Add 1, 2, …, `k` from `a`, then nothing | `+1` at `a`, `-(k + 1)` at `a + k`, `+k` at `a + k + 1` | 2 |
| Add 1, 4, 9, 16, … from `a` to the end | `+1` at `a`, `+1` at `a + 1` | 3 |

You need not remember the marks. Write the update as a short row of numbers, take differences until the row is nearly all zeros, and read them off.

## Problem 16: Which float should lead?

Carnival floats are parked around a ring road, numbered in the direction of travel. The procession may start with any of them. From then on one float leaves every minute, in the order of the ring. Float `i` needs `ready[i]` more minutes of work before it can go. Which float should lead, so that as many as possible are ready when their turn comes?

With `ready = [2, 0, 3, 1, 4, 1]`, starting at float 4 is best. The order is 4, 5, 0, 1, 2, 3, and only float 4 itself, called in minute 0 with four minutes of work left, is not ready.

**The slow way.** For every possible start, go round the ring and count. That is $n^2$ checks.

**The insight.** Stop asking each start which floats it suits. Ask each *float* which starts suit it. If the procession starts at $s$, float $i$ leaves in minute $(i - s) \bmod n$. It would like to be called late. The kindest start is $i + 1$, which leaves float $i$ until last, in minute $n - 1$. The next start round the ring, $i + 2$, calls it one minute earlier, and so on. The last start that still suits it is $i - \text{ready}_i$, which calls it in exactly the minute when it is done.

So the starts that suit a float are an unbroken stretch of the ring, from $i + 1$ to $i - \text{ready}_i$. "This stretch of starts each get one more float" is a range update, but the list being updated is the list of *answers*.

![A grid with a row for each float and a column for each start, the suitable starts drawn as bars, some wrapping round, and the count under each column](04-float-starts.svg)
<p align="center">Figure 14: Each float votes for a stretch of starts; three of the stretches run off the right edge and come back on the left, and start 4 collects five votes</p>

**Going round the corner.** A stretch from `first` to `last` with `first > last` covers the end of the list and the beginning. Its marks are `+1` at `first` and `-1` just after `last`, as always, and an extra `+1` at 0, because the stretch is already under way when the list begins.

### Python
```python
def best_lead_float(ready):
    n = len(ready)
    change = [0] * (n + 1)
    for i, minutes in enumerate(ready):
        if minutes >= n:
            continue
        first, last = (i + 1) % n, (i - minutes) % n
        change[first] += 1
        change[last + 1] -= 1
        if first > last:
            change[0] += 1
    best = (0, 0)
    on_time = 0
    for start in range(n):
        on_time += change[start]
        if on_time > best[1]:
            best = (start, on_time)
    return best
```

### JavaScript
```javascript
function bestLeadFloat(ready) {
  const n = ready.length;
  const change = new Array(n + 1).fill(0);
  ready.forEach((minutes, i) => {
    if (minutes >= n) return;
    const first = (i + 1) % n;
    const last = (i - minutes + n) % n;
    change[first]++;
    change[last + 1]--;
    if (first > last) change[0]++;
  });
  let best = [0, 0];
  let onTime = 0;
  for (let start = 0; start < n; start++) {
    onTime += change[start];
    if (onTime > best[1]) best = [start, onTime];
  }
  return best;
}
```

**Complexity.** Three marks at most for each float, then one pass: $O(n)$ time and space.

**Edge cases.** A float that needs $n$ minutes or more is ready for no start, so it does not vote. Without that test its stretch would have a length of zero or less, and the marks would describe nonsense. If no float can ever be ready, the function returns start 0 with a count of 0. In JavaScript the remainder of a negative number is negative, as in Problem 4, so the listing adds `n` before taking it.

**The general move.** Look for it when you must choose one number, such as a start, a time, a temperature or a price, and each item is content with an unbroken range of choices. Let each item mark its range on the axis of choices. For opening hours or thermostat settings this is easy to see. Here the axis was hidden, because the ranges had first to be worked out by turning the condition round. If floats have different values to the crowd, a float marks its value instead of 1. If a late float costs the crowd one minute of waiting for each minute it is late, its cost over the starts is a ramp, and the marks of Problem 15 apply.

## Problem 17: Balanced panels in a mosaic

A mosaic is laid in dark (`#`) and light (`.`) tiles. A panel is any rectangle of whole tiles. How many panels hold as many dark tiles as light ones?

```text
##..#
#..##
...##
```

There are 90 rectangles in this grid, and 22 of them are balanced.

**The slow way.** Build the two-dimensional totals of Problem 6 and test every rectangle with four lookups. Each test is cheap, but there are too many of them. A mosaic of 200 by 200 has 20,100 pairs of rows and as many pairs of columns, which makes 404 million rectangles.

**The insight.** Fix the top row and the bottom row of the panel, and only its left and right sides are open. Now press all the rows between top and bottom into a single row. In each column write the lead, dark tiles minus light tiles. A panel between these two rows is then simply a *run* of that single row, and it is balanced when the run adds up to 0. That is Problem 2 with a target of 0, and `count_runs` does it as it stands.

| Top | Bottom | Pressed row | Runs with total 0 |
| --- | --- | --- | --- |
| 0 | 0 | 1, 1, −1, −1, 1 | 4 |
| 0 | 1 | 2, 0, −2, 0, 2 | 6 |
| 0 | 2 | 1, −1, −3, 1, 3 | 2 |
| 1 | 1 | 1, −1, −1, 1, 1 | 4 |
| 1 | 2 | 0, −2, −2, 2, 2 | 4 |
| 2 | 2 | −1, −1, −1, 1, 1 | 2 |

![The mosaic on the left with its first two rows outlined, and those rows pressed into one row of leads on the right, with a run adding to zero marked](04-mosaic-rows.svg)
<p align="center">Figure 15: Rows 0 and 1 become one row of leads; the marked run 2, 0, −2 is the balanced panel of two rows and three columns on the left</p>

There is no need to press the rows afresh for each pair. Keep the top row fixed and move the bottom row down by one: the pressed row changes by one row of tiles.

### Python
```python
def balanced_panels(rows):
    panels = 0
    for top in range(len(rows)):
        lead = [0] * len(rows[0])
        for bottom in range(top, len(rows)):
            for c, tile in enumerate(rows[bottom]):
                lead[c] += 1 if tile == "#" else -1
            panels += count_runs(lead, 0)
    return panels
```

### JavaScript
```javascript
function balancedPanels(rows) {
  let panels = 0;
  for (let top = 0; top < rows.length; top++) {
    const lead = new Array(rows[0].length).fill(0);
    for (let bottom = top; bottom < rows.length; bottom++) {
      for (let c = 0; c < lead.length; c++) lead[c] += rows[bottom][c] === "#" ? 1 : -1;
      panels += countRuns(lead, 0);
    }
  }
  return panels;
}
```

**Complexity.** With $R$ rows and $C$ columns there are $R(R+1)/2$ pairs of rows, and each costs one pass over the columns: $O(R^2 C)$. For 200 by 200 that is 4 million columns visited twice, once to press and once to count, in place of 404 million rectangles.

The two sides do not play the same part, so choose which to square. For a frieze of 1,000 rows and 20 columns, pairs of rows mean 500,500 passes of length 20, about 10 million steps. Turn the grid on its side, and it is 210 passes of length 1,000, a fiftieth of that.

**Edge cases.** An empty mosaic has no panels, and the outer loop does not run. A single tile is never balanced. A panel with an odd number of tiles cannot be balanced either, and the code finds that out by itself.

**One idea, many problems.** Pressing pairs of rows turns any question about runs into the same question about rectangles, at the price of a factor of about $R^2/2$. The most valuable rectangle is the best run of Problem 10 with a minimum length of 1. The largest balanced panel is the longest run of Problem 3, with the height known for each pair of rows. "How many rectangles add up to at most `k`" is Problem 19.

## Problem 18: Groundsheets between the stones

A scout troop camps on a field marked out in squares. Some squares hold a stone (`o`). Groundsheets are 2 squares high and 3 squares wide and are always laid that way round. They must lie flat, so no sheet may cover a stone, but sheets may overlap. Which clear squares can *no* sheet reach?

```text
......o.
..o.....
........
.o...o..
........
....o...
```

Eleven squares stay bare here, among them the square in the top right corner, which is cut off by the stone beside it.

The answer needs two questions, one after the other, and each is a pattern of its own.

**Can a sheet lie here?** For every possible position of the sheet, ask how many stones there are in a rectangle. That is Problem 6 with a grid of ones and zeros, four lookups for each position.

**Is this square under any sheet?** Every allowed position adds one layer to a rectangle of squares, and afterwards each square is read once. Many range updates, then many readings: these are the difference marks of Problem 5, in two dimensions.

What are the marks for a rectangle? Think of the two-dimensional running total as a tide that runs down and to the right. A single +1 in one cell raises every square below and to the right of it, itself included. To raise only a rectangle, put `+1` at its top left corner. The tide runs too far to the right, so put `-1` in the column just after the rectangle, in its top row. It also runs too far down, so put `-1` in the row just below, in its left column. The squares beyond both are now one too low, so put `+1` there. These are the four corners and the four signs of the lookup in Problem 6, used for writing instead of reading.

![The field with its stones; every other square shows how many sheets can reach it, and the squares with none are shaded](04-groundsheets.svg)
<p align="center">Figure 16: The number of allowed sheet positions covering each square; the shaded squares are the eleven that no sheet can reach</p>

### Python
```python
def bare_squares(field, high, wide):
    rows, cols = len(field), len(field[0])
    stones = orchard_totals([[square == "o" for square in row] for row in field])
    marks = [[0] * (cols + 1) for _ in range(rows + 1)]
    for r in range(rows - high + 1):
        for c in range(cols - wide + 1):
            if orchard_count(stones, r, c, r + high - 1, c + wide - 1) == 0:
                marks[r][c] += 1
                marks[r][c + wide] -= 1
                marks[r + high][c] -= 1
                marks[r + high][c + wide] += 1
    sheets = orchard_totals(marks)
    return [(r, c) for r in range(rows) for c in range(cols)
            if field[r][c] != "o" and sheets[r + 1][c + 1] == 0]
```

### JavaScript
```javascript
function bareSquares(field, high, wide) {
  const rows = field.length;
  const cols = field[0].length;
  const stones = orchardTotals(field.map((row) => [...row].map((square) => (square === "o" ? 1 : 0))));
  const marks = Array.from({ length: rows + 1 }, () => new Array(cols + 1).fill(0));
  for (let r = 0; r + high <= rows; r++) {
    for (let c = 0; c + wide <= cols; c++) {
      if (orchardCount(stones, r, c, r + high - 1, c + wide - 1) === 0) {
        marks[r][c]++;
        marks[r][c + wide]--;
        marks[r + high][c]--;
        marks[r + high][c + wide]++;
      }
    }
  }
  const sheets = orchardTotals(marks);
  const bare = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (field[r][c] !== "o" && sheets[r + 1][c + 1] === 0) bare.push([r, c]);
    }
  }
  return bare;
}
```

One function, `orchard_totals`, does both jobs. The first time it turns stones into block sums, so that a rectangle can be read. The second time it turns marks into layers. The answer for square `(r, c)` is in `sheets[r + 1][c + 1]`, because the totals carry a border of zeros in front.

**Complexity.** For a field of $R \times C$ squares there are at most $R \cdot C$ positions, each with four lookups and four marks, and the two passes of totals visit each square once: $O(R \cdot C)$, whatever the size of the sheet. Testing and covering square by square would multiply that by the area of the sheet, twice.

**Edge cases.** If the sheet is larger than the field there are no positions, and every clear square is bare. If sheets may also be turned, run the function twice with the sides swapped. A square is bare only if it appears in both lists. A field without stones, at least as large as the sheet, has no bare squares.

**A question to refuse.** "What is the smallest number of sheets that covers all the reachable squares?" sounds like the next step, and it is a different kind of problem altogether. Each sheet would have to be chosen in the light of the others. No fast method is known for problems of this kind in general. If an interviewer asks it, say so, and offer a good approximation instead of a formula: lay the sheet that covers the most squares still bare, and repeat.

## When the values change

Everything so far assumed that the list stays as it is. Suppose a rainfall reading is corrected. Every total after it is now wrong, and repairing them costs $O(n)$. If corrections are rare that is fine. If a correction comes for every question, the running totals have lost their point: the work has only moved from the questions to the corrections.

A plain list is the other extreme. A correction touches one cell, and a question adds up the whole range. The structure in between is a *Fenwick tree*, also called a binary indexed tree. Each slot stores the total of a block of values, and the blocks have different lengths, chosen so that few of them are needed for any prefix and few of them contain any one value.

Number the slots from 1. The length of a slot's block is the lowest set bit of its number, and the block ends at the slot. Slot 12, which is `1100` in binary, has 4 as its lowest set bit, and holds the values numbered 9 to 12, counting from 1.

![Sixteen slots drawn as bars above the values they add up, with the path of a question for thirteen values and of a correction to value five](04-ledger-blocks.svg)
<p align="center">Figure 17: Each bar is a slot and the values it adds up; the first 13 values are slots 8, 12 and 13, and a change to value 5 touches slots 5, 6, 8 and 16</p>

**A question** for the first 13 values takes slot 13, which holds one value, then goes to where that block begins, slot 12, which holds four, then slot 8, which holds eight. Each step removes the lowest set bit: 1101, 1100, 1000, 0. A number below $n$ has at most about $\log_2 n$ set bits, so that many steps are enough.

**A correction** to value 5 must reach every block that contains it. Those are slots 5, 6, 8 and 16. Each step adds the lowest set bit, which moves to the next larger block that covers this one. The bit doubles at least each time, so again there are at most about $\log_2 n$ steps.

### Python
```python
def ledger_new(size):
    return [0] * (size + 1)


def ledger_add(tree, position, amount):
    i = position + 1
    while i < len(tree):
        tree[i] += amount
        i += i & -i


def ledger_total(tree, count):
    total = 0
    i = count
    while i > 0:
        total += tree[i]
        i -= i & -i
    return total
```

### JavaScript
```javascript
function ledgerNew(size) {
  return new Array(size + 1).fill(0);
}

function ledgerAdd(tree, position, amount) {
  for (let i = position + 1; i < tree.length; i += i & -i) tree[i] += amount;
}

function ledgerTotal(tree, count) {
  let total = 0;
  for (let i = count; i > 0; i -= i & -i) total += tree[i];
  return total;
}
```

`ledger_total(tree, count)` is $P_{\text{count}}$, the sum of the first `count` values, so a range is still a subtraction of two of them. To correct a reading from 7 to 4, call `ledger_add` with −3. Positions count from 0 as everywhere else, and the shift to slots happens inside. The expression `i & -i` keeps only the lowest set bit of `i`; Chapter 15, Bits and Numbers, explains why that works. Filling an empty tree with $n$ calls costs $O(n \log n)$, which is seldom worth improving.

The tree needs an undo, because a range is one prefix taken from another. For a maximum over any range with changing values, use a segment tree, which keeps its blocks in a full binary tree and never subtracts.

### Raise a whole stretch, then ask for a sum

A theatre company pays its staff by a list, one weekly wage for each person. Two things happen all day, mixed together: "raise everybody from `a` to `b` by `x` pounds" and "what do we pay persons `a` to `b` in all?" Difference marks make the first cheap and running totals make the second cheap. Can both be?

Let $d_j$ be the marks. The wage of person $i$ is $d_0 + \cdots + d_i$. Add up the wages of the first $k$ people, and count how often each mark occurs. The mark $d_j$ is part of the wage of person $j$ and of everyone after, up to person $k - 1$, so it occurs $k - j$ times:

$$P_k = \sum_{j \lt k} (k - j)\, d_j = k \sum_{j \lt k} d_j - \sum_{j \lt k} j\, d_j$$

Both sums on the right are sums over the first $k$ entries of a list that changes in two places per raise. So two Fenwick trees are enough, one for the marks and one for each mark times its position. It is the trick of the milk stand again: multiply out, and two simple totals replace one awkward sum.

#### Python
```python
def payroll_new(size):
    return ledger_new(size + 1), ledger_new(size + 1)


def payroll_raise(payroll, first, last, amount):
    rises, weighted = payroll
    ledger_add(rises, first, amount)
    ledger_add(weighted, first, amount * first)
    ledger_add(rises, last + 1, -amount)
    ledger_add(weighted, last + 1, -amount * (last + 1))


def payroll_upto(payroll, count):
    rises, weighted = payroll
    return count * ledger_total(rises, count) - ledger_total(weighted, count)
```

#### JavaScript
```javascript
function payrollNew(size) {
  return [ledgerNew(size + 1), ledgerNew(size + 1)];
}

function payrollRaise([rises, weighted], first, last, amount) {
  ledgerAdd(rises, first, amount);
  ledgerAdd(weighted, first, amount * first);
  ledgerAdd(rises, last + 1, -amount);
  ledgerAdd(weighted, last + 1, -amount * (last + 1));
}

function payrollUpto([rises, weighted], count) {
  return count * ledgerTotal(rises, count) - ledgerTotal(weighted, count);
}
```

With wages starting at 0, raise persons 2 to 5 by 10 and persons 4 to 7 by 3. The first five people then earn 0, 0, 10, 10 and 13. `payroll_upto` with a count of 5 computes $5 \times (10 + 3) - (2 \times 10 + 4 \times 3) = 65 - 32 = 33$. Every raise and every question costs $O(\log n)$. Starting wages that are not 0 need no extra work. Keep their fixed running totals in a plain list and add the two answers.

## Problem 19: Runs between two limits

The reservoir keeper of Problem 2 calls a run of days *steady* if the water rose by at least `low` and at most `high` over the run. How many runs are steady?

For the changes `[2, 1, -3, 4, -2, 1, 1, -1]` and limits of 1 and 3, the answer is 19. Counting them by exact target gives 8 runs with a net change of 1, 6 with 2 and 5 with 3.

**The slow way.** Call `count_runs` once for every target from `low` to `high`. With limits of 1 and 3 that is a good solution. With limits in the millions, or with changes that are not whole numbers, it is useless.

**A trap.** If no change were negative, "at most 3" minus "at most 0" would do, each counted with a sliding window as in Chapter 2. Here changes are negative, and a window cannot count them.

**The insight.** Stand at boundary $b$. A start $a$ is right when $low \le P_b - P_a \le high$, that is, when

$$P_b - high \;\le\; P_a \;\le\; P_b - low$$

Problem 2 asked how many earlier totals are *equal* to a number. This asks how many lie in a *range*. A hash map cannot tell, because it keeps no order. What is needed is a collection of the totals so far, to which one more can be added and which can be asked "how many of you are at most $v$?"

That is Problem 12's idea, counting over values, in a list that changes. A Fenwick tree does it, with one slot for each possible total. The totals may be huge or negative, but there are only $n + 1$ of them, and they are all known in advance. Sort them, and use each total's *rank* in the sorted list as its position. This is called *coordinate compression*, and it works here because only the order of the totals matters.

At boundary 5, for example, the total is 2, and the earlier totals are 0, 2, 3, 0 and 4. The limits ask for totals from $2 - 3 = -1$ to $2 - 1 = 1$. Two of the earlier totals qualify, both of them 0, so two steady runs end there: days 0 to 4 and days 3 and 4.

### Python
```python
from bisect import bisect_right


def runs_between(changes, low, high):
    if low > high:
        return 0
    totals = rain_totals(changes)
    ranks = sorted(set(totals))
    tree = ledger_new(len(ranks))
    runs = 0
    for total in totals:
        up_to_high = ledger_total(tree, bisect_right(ranks, total - low))
        below_low = ledger_total(tree, bisect_left(ranks, total - high))
        runs += up_to_high - below_low
        ledger_add(tree, bisect_left(ranks, total), 1)
    return runs
```

### JavaScript
```javascript
function countBelow(sorted, value, included) {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < value || (included && sorted[middle] === value)) low = middle + 1;
    else high = middle;
  }
  return low;
}

function runsBetween(changes, low, high) {
  if (low > high) return 0;
  const totals = rainTotals(changes);
  const ranks = [...new Set(totals)].sort((a, b) => a - b);
  const tree = ledgerNew(ranks.length);
  let runs = 0;
  for (const total of totals) {
    const upToHigh = ledgerTotal(tree, countBelow(ranks, total - low, true));
    const belowLow = ledgerTotal(tree, countBelow(ranks, total - high, false));
    runs += upToHigh - belowLow;
    ledgerAdd(tree, countBelow(ranks, total, false), 1);
  }
  return runs;
}
```

For each total the function asks two questions and then adds the total itself, in that order, so that no boundary pairs with itself. The bounds of the range, $P_b - high$ and $P_b - low$, need not be totals themselves. Binary search finds how many of the sorted totals lie below them. `bisect_right` includes the totals equal to the upper bound, and `bisect_left` leaves out those equal to the lower one.

**Complexity.** Sorting, and then a constant number of $O(\log n)$ steps for each boundary: $O(n \log n)$ time and $O(n)$ space, whatever the size of the numbers.

**Edge cases.** Limits that cross, with `low > high`, describe nothing and give 0. With `low` equal to `high` the answer agrees with `count_runs`, which makes a good test. If both limits include 0, no empty run is counted, because the current total is added last.

**Another road.** The same count falls out of a merge sort of the totals. When two sorted halves are about to be merged, every total in the left half comes from an earlier boundary than every total in the right half, and two indices that only move forwards count the pairs within the limits. It has the same cost and needs no tree. In an interview, name both and write the one you are sure of.

**Follow-up: a live feed.** If the changes arrive one by one, the totals are not known in advance and cannot be ranked. Use a balanced search tree that stores the size of each branch, or collect a day's changes and process them together.

## Counting the steps

Three questions about cost are worth settling with a counter instead of a formula: when does building the totals pay, what happens when changes are mixed in, and how large does the map become?

**When building pays.** Take 1,024 values and questions about random ranges. A range picked at random covers about a third of the list, 344 values on average in the run below, so a direct answer costs 344 additions. Building the totals costs 1,024. After three questions the totals are ahead, and that holds for a list of any length: building costs $n$, a random question about $n/3$. If your questions are about short ranges, say the last seven days, the totals may never pay for themselves.

**A mix of changes and questions.** `mix_work` plays through a random day of work on a list of `size` values. Some operations change one value and the rest ask for the total of a random range. It counts the cells that each of three designs would touch: a plain list, a list of running totals that is repaired after each change, and a Fenwick tree. The random numbers come from a small generator written out in the listing, so that both languages play the same day.

### Python
```python
def mix_work(size, operations, changes_in_100):
    seed = 2025

    def pick(limit):
        nonlocal seed
        seed = seed * 16807 % 2147483647
        return seed % limit

    def slots_read(count):
        read = 0
        while count > 0:
            read += 1
            count -= count & -count
        return read

    plain = totals = ledger = 0
    for _ in range(operations):
        if pick(100) < changes_in_100:
            position = pick(size)
            plain += 1
            totals += size - position
            slot = position + 1
            while slot <= size:
                ledger += 1
                slot += slot & -slot
        else:
            first, last = sorted((pick(size), pick(size)))
            plain += last - first + 1
            totals += 2
            ledger += slots_read(first) + slots_read(last + 1)
    return plain, totals, ledger
```

### JavaScript
```javascript
function mixWork(size, operations, changesIn100) {
  let seed = 2025;
  function pick(limit) {
    seed = (seed * 16807) % 2147483647;
    return seed % limit;
  }
  function slotsRead(count) {
    let read = 0;
    for (; count > 0; count -= count & -count) read++;
    return read;
  }
  let plain = 0;
  let totals = 0;
  let ledger = 0;
  for (let i = 0; i < operations; i++) {
    if (pick(100) < changesIn100) {
      const position = pick(size);
      plain += 1;
      totals += size - position;
      for (let slot = position + 1; slot <= size; slot += slot & -slot) ledger++;
    } else {
      const [first, last] = [pick(size), pick(size)].sort((a, b) => a - b);
      plain += last - first + 1;
      totals += 2;
      ledger += slotsRead(first) + slotsRead(last + 1);
    }
  }
  return [plain, totals, ledger];
}
```

Average cells touched for each operation, with 1,024 values and 10,000 operations:

| Changes in every 100 operations | Plain list | Running totals | Fenwick tree |
| --- | --- | --- | --- |
| 0 | 344.4 | 2.0 | 10.0 |
| 1 | 342.0 | 6.9 | 9.9 |
| 2 | 338.1 | 12.2 | 9.9 |
| 10 | 310.8 | 52.1 | 9.6 |
| 50 | 169.6 | 260.1 | 8.0 |
| 90 | 34.4 | 464.6 | 6.4 |
| 98 | 7.6 | 501.1 | 6.1 |
| 99 | 4.5 | 506.4 | 6.0 |
| 100 | 1.0 | 511.2 | 6.0 |

![Three curves on a logarithmic scale against the share of changes; the tree stays nearly flat while the other two cross it near the two ends](04-mix-work.svg)
<p align="center">Figure 18: Cells touched per operation; running totals win only when changes are very rare, and a plain list only when questions are</p>

Running totals beat the tree only while fewer than about 2 operations in 100 are changes. The plain list beats it only when 99 in 100 are. Everywhere between, the tree wins, and with 65,536 values the gap is far wider: at an even mix it touches 12 cells where the others touch more than 10,000. But look at the first row again. When nothing changes, the simplest design is also the fastest, by a factor of five.

A count of cells is not a time. Adding up neighbouring cells is the kindest work a processor knows, while a tree jumps about in memory and a hash map does arithmetic for each lookup. For Problem 2, on one laptop, Python took these times:

| Days | Every run, two loops | One pass with a map |
| --- | --- | --- |
| 8 | 1.5 millionths of a second | 1.2 |
| 32 | 16 | 3.7 |
| 1,000 | 14,800 | 120 |
| 3,000 | 136,000 | 280 |

The map is not slower even for eight days, but there the difference is not worth a thought. At 3,000 days it is a factor of about 500, and it grows with every day added.

**How large the map becomes.** The map holds one entry for each *different* total, so its size depends on the changes and not only on their number. In one experiment with 100,000 random changes each time:

| Each change is a whole number from | Entries in the map |
| --- | --- |
| −1 to 1 | 268 |
| −10 to 10 | 2,932 |
| −1,000 to 1,000 | 68,770 |

Totals that wander in small steps come back to the same values again and again. If memory matters and the changes are small, an array indexed by total, shifted by its lowest possible value, is smaller than a map and faster. If the changes are large, reckon with one entry a day.

## Debugging clinic

Six broken programs. Three of them give the right answer on the example that their problem was introduced with, which is the reason to look for smaller inputs. Find the input before you read the diagnosis.

### 1. One day short

The longest run of Problem 3, by someone who prefers to number days from 0.

```text
first_seen = {0: 0}
total = best = 0
for day, change in enumerate(changes):
    total += change
    if total - target in first_seen:
        best = max(best, day - first_seen[total - target])
    if total not in first_seen:
        first_seen[total] = day
return best
```

One day with a change of 0 and a target of 0 gives 0, and the answer is 1. On the reservoir example the program gives 6, which is right.

The map stores two different things. For an ordinary total it stores the *last day included*, so a run that starts on the next day has `day - first_seen` days, correctly. For the empty stretch it stores 0, which says that day 0 is included, when nothing is. Runs that begin on the very first day come out one short, and only those. In the reservoir example the longest run begins on day 1.

Either store −1 for the empty stretch, since the last day included is the one before day 0, or number the boundaries, as Problem 3 does. Both work. What does not work is starting in one numbering and going on in the other.

### 2. The boundary that counts as nothing

```text
first_seen = {0: 0}
total = best = 0
for boundary, change in enumerate(changes, start=1):
    total += change
    start = first_seen.get(total - target)
    if start is not None:
        best = max(best, boundary - start)
    if not first_seen.get(total):
        first_seen[total] = boundary
return best
```

Two days without change, and a target of 0: the program says 1, and the whole stretch of 2 is right.

The author was careful on the reading side and compared with `None`. The writing side asks `not first_seen.get(total)`, which is true when the total has never been seen and *also* when it was first seen at boundary 0, because 0 counts as false. So the one entry that was put there before the loop is overwritten the first time the total returns to 0. Again the reservoir example hides it: the total does return to 0 there, but the longest run does not need boundary 0.

The cure is `if total not in first_seen`, or `setdefault`. In JavaScript the same slip is `if (!firstSeen.get(total))`, and the cure is `has`.

### 3. The guest from last season

The guest house of Problem 5 opens its books on night 0, and one guest came two nights before that.

```text
change = [0] * (nights + 1)
for arrive, depart in stays:
    change[arrive] += 1
    change[depart] -= 1
```

Three nights, and one stay of `(-1, 2)`: the result is `[0, 0, -1]` where it should be `[1, 1, 0]`. A count of minus one guest gives the game away here, but with other guests in the house it would only look like a slightly quieter week.

In Python, `change[-1]` is the *last* cell. The mark goes into the spare slot, which is never read. In JavaScript `change[-1]++` creates a stray property named "-1" and complains just as little. Clip every stay to the period first, `max(arrive, 0)` and `min(depart, nights)`, and skip it if nothing is left. Problem 15 had the same trouble with heaps that begin before metre 0, and solved it with spare cells on the left.

### 4. Pennies in the map

`count_runs`, unchanged and correct, is called with changes of 0.1 and 0.2 and a target of 0.3. It returns 0.

The total is 0.30000000000000004, and that minus 0.3 is not 0 but about $5.6 \times 10^{-17}$, which is not in the map. Range sums forgive an error of this size, since nobody notices the seventeenth digit. A hash map does not. It asks whether two numbers are *equal*, and nearly equal is not equal.

Rounding each total before the lookup helps until a total lies on the edge between two rounded values. The real cure is to leave decimals at the door: count tenths, pence or grams, in whole numbers. If the data truly are measurements with noise in them, then "exactly" was the wrong question, and Problem 19 with a narrow band is the right one.

### 5. Searching in the wrong list

Problem 7, without the list of highest totals.

```text
totals = [0]
best = 0
for end from 1 to n:
    totals.append(totals[-1] + costs[end - 1])
    start = bisect_left(totals, totals[end] - budget, 0, end)
    if start < end:
        best = max(best, end - start)
return best
```

With costs −1 and 1 and a budget of 0 the program says 1. Both days together cost 0, so it should say 2. On the seven costs of Problem 7 it says 5, as it should.

Binary search throws away half the list after one look, and may do so only if the list is sorted. Here the totals are 0, −1, 0. Looking for the first total of at least 0, the search happens to look at the −1, concludes that everything before it is smaller still, and never sees the 0 at the front. A search in an unsorted list does not fail loudly. It returns some position, and often a right one.

Whenever you write a binary search, say what is sorted and why. "The totals" is no answer when values can be negative. "The highest total so far, because a maximum never goes down" is.

### 6. The program that does not come back

```text
ledger_add(tree, position, amount):
    i = position
    while i < len(tree):
        tree[i] += amount
        i += i & -i
```

Any call with position 0 runs for ever. The lowest set bit of 0 is 0, so `i` never moves. Slot 0 of a Fenwick tree has no block, which is why the slots are numbered from 1 and positions must be shifted by one on the way in. If a program works for every position but the first, and then stops responding, look here.

A test that adds at every position, the first and the last above all, finds this at once. A program that hangs is among the easier faults to find, because it stops at the place where it is wrong. The first five of this section returned a number.

### Let the machine find the smallest input

Nobody needs to be clever to find these inputs. The program below tries *every* list of small values, the shortest lists first, and stops at the first one on which a fast solution and a slow one disagree. `every_run` is the slow side for the whole chapter. Give it a rule for a single run, and it returns the lengths of all runs that obey. How many there are, the longest and the shortest are then one more step.

#### Python
```python
def every_run(changes, good):
    n = len(changes)
    return [b - a for a in range(n) for b in range(a + 1, n + 1) if good(changes[a:b])]


def smallest_break(fast, slow, values, longest):
    row = [[]]
    for _ in range(longest + 1):
        for changes in row:
            if fast(changes) != slow(changes):
                return changes
        row = [changes + [value] for changes in row for value in values]
    return None
```

#### JavaScript
```javascript
function everyRun(changes, good) {
  const lengths = [];
  for (let a = 0; a < changes.length; a++) {
    for (let b = a + 1; b <= changes.length; b++) {
      if (good(changes.slice(a, b))) lengths.push(b - a);
    }
  }
  return lengths;
}

function smallestBreak(fast, slow, values, longest) {
  let row = [[]];
  for (let length = 0; length <= longest; length++) {
    for (const changes of row) if (fast(changes) !== slow(changes)) return changes;
    row = row.flatMap((changes) => values.map((value) => [...changes, value]));
  }
  return null;
}
```

With the values 0, 1 and −1 there are only 364 lists of up to five days, so the search is done before you have reached for a pencil. Against "the longest run with a sum of 0", program 1 is caught by `[0]` and program 2 by `[0, 0]`. Program 5 with a budget of 0 is caught by `[-1, 1]`.

Small values are the point. Zeros and values that cancel produce the ties, the repeats and the empty stretches on which running totals go wrong, and a list of random numbers up to a million hardly ever contains one. An input of two days also tells you *why* the program is wrong, while a failure on two hundred days only tells you that it is.

### Checks that need no second program

Sometimes there is no slow twin to compare with, or the lists are too long for one. These checks compare a program with itself, and they work at any size.

| Do this | And this should hold |
| --- | --- |
| Reverse the list | Counts and longest lengths stay the same |
| Change the sign of every value and of the target | The same |
| Add up `count_runs` over every target that can occur | $n(n+1)/2$, the number of runs |
| Add up the guests over all nights | The sum of the lengths of the stays |
| Shuffle the stays or the loads of sand | Nothing changes |
| Turn the mosaic on its side | The same number of panels |
| Move every float on by one place in the ring | The best start moves on by one, and its count stays |
| Ask for the whole list | The answer is the plain sum of the values |

The first check catches program 1: with changes 0 and 5 and a target of 0 it gives 0, and with 5 and 0 it gives 1.

### The short list

- Forgetting the leading zero, so that ranges starting at position 0 need a special case or are missed altogether.
- Mixing inclusive and exclusive ends. Decide that `P[i]` sits before position `i`, and convert questions at the edge of the function.
- Storing the latest position when the question asks for the longest run, or the first position when it asks for the shortest.
- Using `%` on negative totals in JavaScript, Java or C, which gives negative remainders.
- Letting a boundary into the contest too early when the run has a minimum length.
- Reading levels from the marks before the last update is in.
- Using a running total for a range maximum, which cannot be subtracted.

## Which pattern is it?

Twelve invented descriptions. Decide which pattern fits before you read the paragraph below each one, and say what gave it away.

**1.** *A swimming pool notes, for every five minutes, how many people came in minus how many left. When was it fullest?*

A running total and the highest value it reached. One pass, two variables, and no list or map. Not every running total has to be stored: here only its maximum is asked for.

**2.** *A cyclist has the height of the road at every hundred metres. From which point to which later point is the climb greatest, if only the two heights count?*

The lowest value so far, as in Problem 10. The heights already *are* running totals, of the ups and downs, so no adding is needed. Statements often hand you the totals and hide the changes, or the other way round. Ask which of the two you have been given.

**3.** *A pizzeria uses some flour every day. What is the longest run of days that one 50-kilo sack covers?*

A sliding window, Chapter 2. The amounts are never negative and a longer run only uses more. Running totals with binary search would be correct as well, with more memory and an extra logarithm.

**4.** *Two parcels from a pile together weigh exactly 20 kilos. Which two?*

A hash lookup, Chapter 3. It resembles Problem 2, a partner found by subtraction, but the two parcels need not be neighbours in anything, and there is no run. The word to miss is "consecutive".

**5.** *The rows of a theatre have different numbers of seats, and seats are numbered through from the front row to the back. In which row is seat 612?*

Running totals of the row lengths, then binary search for the first total that reaches 612. The totals rise because every row has at least one seat. Totals of positive lengths are always sorted, and that turns "which block contains this number" into a search.

**6.** *A tide gauge gives a level every minute. For thousands of pairs of times, what was the highest level between them?*

A sparse table. "Between two times" and "thousands of pairs" sound like this chapter, but the question is for a maximum, which has no undo.

**7.** *A sleeper train runs through twelve stations. Bookings arrive one at a time, each from one station to a later one, and a booking must be refused if any part of its journey is already full.*

Not difference marks, although the bookings are ranges. Marks give the levels once all the updates are in, and here every booking needs an answer before the next one arrives. With twelve stations, simply keep the number of passengers on each stretch and look. With a hundred thousand stretches, use a segment tree that can raise a range and report its maximum.

**8.** *In a row of knitting, how many stretches have exactly twice as many plain stitches as purl?*

Running totals with a map. Score a plain stitch as +1 and a purl as −2, and a stretch qualifies when its total is 0. Any fixed ratio between two kinds can be turned into weights like this. "Exactly as many" is the case where the weights are +1 and −1.

**9.** *From a shelf of jars, choose some that weigh exactly two kilos together.*

Dynamic programming, Chapter 13, or backtracking if every selection must be listed. "Exactly" and "together" suggest a target, but the jars may be picked from anywhere on the shelf.

**10.** *A water butt holds 200 litres. Given each day's rain and use, how full is it after each day? Water above the brim is lost, and it cannot be less than empty.*

Neither pattern, just a simulation: add, then cut the level off at 0 and at 200. The brim breaks the subtraction, because after an overflow the level no longer remembers what came before. If someone asks many questions about this butt, store the daily levels and read them.

**11.** *Two thousand beekeepers each name the first and last day of the month on which they could come to a meeting, and are free on every day between. Which day suits the most people?*

Difference marks over the days of the month, as in Problem 16. If the times were given to the second over a whole year, you would sort the starts and ends instead and sweep over them, as in Chapter 5, Intervals.

**12.** *Count the pairs of days on which the later day was warmer than the earlier one.*

A Fenwick tree over the temperatures, or a merge sort. For each day, ask how many earlier days had a lower temperature, then add this day to the tree. It is Problem 19 without the running totals: there the ordered things were the totals, and here they are the values themselves.

Three questions sort nearly all of these. Must the items be neighbours? Can a longer run undo what a shorter one did, because values may be negative? And is the answer needed after every change, or once at the end?

## Explaining it in an interview

Start from the brute force: "Checking every run is $n^2$ pairs of start and end." Then name the change of view: "The total of a run is the difference of two running totals, so a question about runs becomes a question about pairs of totals." That sentence is the pattern, and saying it early shows you know why the trick works.

Next, say what the map stores and why: "I want to count runs, so I store how many times each total has appeared", or "I want the longest, so I store where each total first appeared." Mention the starting entry for the empty prefix before the interviewer asks. Point out that you look up before you record.

Finally, trace a short example aloud, using a table with columns for the change, the total, the partner you look for and what the map holds. Say why a sliding window does not work if the values can be negative; interviewers often ask.

### The question behind the questions

Nearly every problem about runs in this chapter comes down to one decision. You stand at the right-hand end of a run and the running total here is known. *Which earlier boundary do you want?* If you can say that in a sentence, the structure follows from it.

| The question asks for | The earlier boundary you want | Keep |
| --- | --- | --- |
| How many runs at exactly `k` | Every one with total $P_b - k$ | A map of counts |
| The longest at exactly `k` | The first with that total | A map of first positions |
| The shortest at exactly `k` | The latest with that total | A map of latest positions |
| A multiple of `k` | One with the same remainder | A map or an array of `k` cells |
| All in pairs, one left over | One whose set of odd kinds differs in at most one | A map keyed by sets |
| The largest total | The one with the lowest total | One number |
| The longest total of at most `k` | The first with a total of at least $P_b - k$ | The record highs, searched by halving |
| The longest total of at least `k` | The first with a total of at most $P_b - k$ | The record lows |
| How many between `lo` and `hi` | Every one in a range of totals | A Fenwick tree over ranks |

If a run must have at least `m` days, the same boundary is wanted, only `m` days back or more: let boundaries in late. If it may have at most `m` days, boundaries must also be thrown out again.

### Follow-up questions

**Why does a sliding window fail when values can be negative?** A window throws away items from the left once it is invalid, on the promise that they can never be useful again. A negative value later can make a longer run valid, so that promise is broken. Running totals never throw anything away: every earlier boundary stays in the map.

**What if the values are updated between questions?** Plain running totals need $O(n)$ per update. A Fenwick tree gives $O(\log n)$ per update and per question. If updates are rare and questions frequent, rebuilding may still be simpler; the measurements above put the limit at about two changes in a hundred operations for a list of a thousand values.

**How large can the totals get?** A million readings of up to a million each give totals up to $10^{12}$. That fits in a 64-bit integer, and in a JavaScript number, which is exact up to about $9 \times 10^{15}$. In Java or C, a 32-bit `int` overflows at about $2.1 \times 10^9$, so use `long`.

**Can you do it with constant memory?** For range sums, nearly: if all the questions are known beforehand, walk the list once and note the total only at the boundaries they mention, so the memory follows the number of questions and not the length of the list. For the longest or the shortest run at an exact target with negative values, no simple method avoids storing the totals, since any one of them may be needed later. When no value is negative and the target is above 0, a sliding window does it in constant memory.

**The log is spread over four machines. Can they work at the same time?** Yes. Each machine builds the totals of its own part as if it started from 0. The sums of the parts are then added up from left to right, which is only four numbers, and each machine shifts its totals by the sum of everything before it. For counting runs, each machine counts the runs inside its part and sends the counts of its totals. A run that crosses from one part into another is a pair of totals from two maps, and shifting the keys by the part's starting sum makes them comparable.

**Could the values be something other than numbers?** Anything that can be combined in steps and undone, such as sets of odd kinds, remainders or rearrangements. Naming the property, "I need an undo", is a better answer than a list of examples.

## Two mock interviews

Both are invented and shorter than the real thing. The comments in italics say what the interviewer is weighing.

### The first: honey for a visitor

**Interviewer:** A honey co-operative has a row of buckets, each holding a whole number of ladles. Filling a jar takes `jar` ladles. A visitor wants to buy one unbroken stretch of the buckets. Everything that remains is then poured together and filled into jars, and nothing may be left over. What is the smallest number of buckets the visitor can take?

**Candidate:** Poured together means that only the total of the remaining buckets counts, and it must be a multiple of `jar`?

**Interviewer:** Yes.

**Candidate:** Can the answer be zero, if the honey already fits? And may the visitor take the whole row?

**Interviewer:** Zero is fine. The whole row is not. The co-operative keeps at least one bucket.

**Candidate:** Good, I would have got that wrong. Can a bucket be empty? And how many buckets are there?

**Interviewer:** Empty is possible, negative is not. Say a hundred thousand.

*The second question found a case that the statement had left open, and the size rules out checking every stretch before a line has been written.*

**Candidate:** An example. Buckets 7, 4, 9, 3, 8, 6, 5 and jars of 10. The total is 42, so 2 ladles are too many. The visitor must take a stretch whose total leaves remainder 2 when divided by 10. A single bucket would have to hold 2, or 12, and none does. 9 and 3 make 12. So the answer is 2.

*The problem has just been turned round, from "what remains is a multiple" to "what is sold has a known remainder". The candidate did it in passing. Saying it out loud would have earned more.*

**Candidate:** The direct way tries every start and end with a growing sum. That is five billion stretches, too many. With running totals, the stretch from boundary `a` to boundary `b` holds `P[b] - P[a]`. I need that to leave remainder `spare`, where `spare` is the total modulo `jar`. So `P[a]` must have the same remainder as `P[b] - spare`. I walk along, keep a map from remainder to boundary, and look up one key at each step.

**Interviewer:** Which boundary do you keep, if a remainder comes up twice?

**Candidate:** The latest. I want the shortest stretch, and for a given end the latest start is the shortest.

**Interviewer:** None of the values is negative. Why not a sliding window?

**Candidate:** A window needs a condition that only gets better or only gets worse as I add buckets. A remainder goes round like the hand of a clock. A stretch can be right, then wrong with one more bucket, then right again with the next. So neither end knows when to move.

*This is the question that tells a remembered solution from an understood one. The answer names the property that a window needs and shows that it is missing.*

### Python
```python
def shortest_to_sell(buckets, jar):
    spare = sum(buckets) % jar
    if spare == 0:
        return 0
    latest = {0: 0}
    total = 0
    best = len(buckets)
    for boundary, honey in enumerate(buckets, start=1):
        total = (total + honey) % jar
        start = latest.get((total - spare) % jar)
        if start is not None:
            best = min(best, boundary - start)
        latest[total] = boundary
    return best if best < len(buckets) else None
```

### JavaScript
```javascript
function shortestToSell(buckets, jar) {
  const spare = buckets.reduce((sum, honey) => (sum + honey) % jar, 0);
  if (spare === 0) return 0;
  const latest = new Map([[0, 0]]);
  let total = 0;
  let best = buckets.length;
  for (let boundary = 1; boundary <= buckets.length; boundary++) {
    total = (total + buckets[boundary - 1]) % jar;
    const start = latest.get((total - spare + jar) % jar);
    if (start !== undefined) best = Math.min(best, boundary - start);
    latest.set(total, boundary);
  }
  return best < buckets.length ? best : null;
}
```

**Candidate:** Let me run it on the example. The remainders of the totals are 0, 7, 1, 0, 3, 1, 7, 2, and `spare` is 2. At boundary 1 I look for 7 − 2 = 5: not there. At 2, for 9. At 3, the remainder is 0, so I look for −2, that is 8. Not there, and now 0 is stored again, at boundary 3. At 4, the remainder is 3, I look for 1, and that was at boundary 2. Two buckets, the third and the fourth. At the last boundary the remainder is 2, I look for 0, and the latest is boundary 3, four buckets. The best stays 2.

**Interviewer:** You said "−2, that is 8".

**Candidate:** Python's `%` gives 8 for −2 modulo 10. In JavaScript I would get −2, which would never be found, so there I add `jar` before taking the remainder. Both numbers are below `jar`, so adding it once is enough.

**Interviewer:** Why does `best` start at the number of buckets, and why the test at the end?

**Candidate:** The whole row always has the right remainder, because its total *is* the total. So the loop always finds something, at worst the whole row, and that is forbidden. If nothing shorter turned up, there is no answer. For one bucket of 4 ladles and jars of 5 it returns nothing, which is right.

*The guard comes from the clarifying question at the start, and the candidate can say why the forbidden case is always found. Many write the test without noticing that it is certain to be needed.*

**Interviewer:** What does it cost?

**Candidate:** One pass, constant work at each step, so $O(n)$ time. The map has at most `jar` entries, or $n + 1$ if that is fewer. With small jars I would use a plain list of length `jar` in place of the map.

**Interviewer:** One more. The visitor changes her mind. She will take buckets from the two *ends* of the row, any number from each, and still as few as possible.

**Candidate:** Then what is *kept* is one unbroken stretch, and it must have a total that is a multiple of `jar`. Fewest sold means longest kept. So I look for the longest stretch with remainder 0: same remainder at both ends, and now I store the *first* boundary for each remainder and never overwrite it. In the example, remainder 7 comes at boundaries 1 and 6, so buckets 1 to 5 are kept. They hold 30 ladles, and she takes two, one from each end.

*A twist answered by turning the problem inside out, with the change from latest to first made on purpose and explained. A clear yes.*

### The second: clear nights

**Interviewer:** An observatory writes down, for each night, how much of the sky was clear, as a percentage. Find the longest run of consecutive nights whose *average* is at least `wanted`.

**Candidate:** Longest run with a condition, that is a sliding window. I add nights on the right, and while the average is too low, I drop nights on the left.

```text
start = total = best = 0
for end from 0 to n - 1:
    total += clear[end]
    while start <= end and total < wanted * (end - start + 1):
        total -= clear[start]; start += 1
    best = max(best, end - start + 1)
return best
```

*Fast and tidy, and it avoids dividing. But the candidate did not ask whether a window is allowed here. "Longest" and "consecutive" were enough to set it off.*

**Interviewer:** Try 40, 90, 70, 20, 60, 80, 30, 75, with 60 wanted.

**Candidate:** 40 is too low, so I drop it. 90. Then 90 and 70, average 80. With 20, exactly 60. With 60, still 60. With 80, 64: five nights. With 30, the average is 58.3, so I drop 90, and that makes it worse. I keep dropping, and the window empties. Then 75 alone. Best is 5.

**Interviewer:** What is the average of the last seven nights?

**Candidate:** 90, 70, 20, 60, 80, 30, 75. That is 425, and divided by 7 it is 60.7. So 7 is possible, and I missed it.

*A neutral question, and it told the candidate everything. What happens in the next two minutes decides the interview.*

**Candidate:** The window shrank too eagerly. There is a version that never gets smaller: when it is invalid, both ends move together. Let me check that before I write it. The best so far is nights 1 to 5. Night 6 makes it invalid, so I slide to 2 to 6, and that averages 52. Night 7: slide to 3 to 7. I never get back to night 1, and the best run starts at night 1. So that fails too, and for the same reason. The night I drop is one that I need later.

*A patch again, but tested on the known case first, and abandoned with a reason. "The night I drop is one that I need later" is the sentence the interviewer has been waiting for.*

**Candidate:** So I may not drop anything for good. Let me go back a step. An average mixes the sum and the length. `total >= wanted * length` is the same as: subtract `wanted` from every night, and the sum must be at least 0. The nights become −20, 30, 10, −40, 0, 20, −30, 15. Now it is the longest run with a sum of at least 0, with negative values. That is running totals.

The totals are 0, −20, 10, 20, −20, −20, 0, −30, −15. For an end `b`, I want the earliest `a` with `P[a] <= P[b]`.

**Interviewer:** How do you find it?

**Candidate:** Only starts that set a new low are useful. If an earlier start is at least as low, it is better for every end. The new lows are 0 at boundary 0, −20 at boundary 1 and −30 at boundary 7. They fall from left to right, so I can binary-search them. For the last boundary, −15, the first low that is not above it is −20 at boundary 1. That gives 8 − 1 = 7 nights. So $O(n \log n)$ in all.

**Interviewer:** Good. Could you do without the logarithm?

**Candidate:** Let me think about what is wasted. Every end does its own search. If I look at it from the side of a start: its best end is the *last* one that is high enough. So go through the ends from the right. The first end that suits a start is the best for it, and then I am finished with that start.

And which start do I try? The lowest, which is the last in my list. If the lowest one does not suit this end, no other start does, because they are all higher. If it does suit, I record the length, remove that start, and try the next one with the same end.

*The two sides have changed places: from "best start for each end" to "best end for each start". That is a real idea, and the reasons for both the order and the removal came with it.*

### Python
```python
def longest_clear_spell(clear, wanted):
    totals = rain_totals([night - wanted for night in clear])
    starts = []
    for boundary, total in enumerate(totals):
        if not starts or total < totals[starts[-1]]:
            starts.append(boundary)
    best = 0
    for end in range(len(totals) - 1, -1, -1):
        while starts and totals[starts[-1]] <= totals[end]:
            best = max(best, end - starts.pop())
    return best
```

### JavaScript
```javascript
function longestClearSpell(clear, wanted) {
  const totals = rainTotals(clear.map((night) => night - wanted));
  const starts = [];
  totals.forEach((total, boundary) => {
    if (starts.length === 0 || total < totals[starts[starts.length - 1]]) starts.push(boundary);
  });
  let best = 0;
  for (let end = totals.length - 1; end >= 0; end--) {
    while (starts.length > 0 && totals[starts[starts.length - 1]] <= totals[end]) {
      best = Math.max(best, end - starts.pop());
    }
  }
  return best;
}
```

**Candidate:** On the example: starts 0, 1, 7. End 8 has −15. Start 7 has −30, that suits, length 1. Start 1 has −20, that suits too, length 7. Start 0 has 0, no. End 7 has −30, no. End 6 has 0: start 0 suits, length 6. No starts left. The best is 7.

Building the list is one pass, and in the second pass every start is removed at most once. So $O(n)$, with $O(n)$ memory.

**Interviewer:** Can `end - starts.pop()` be negative?

**Candidate:** Yes, if the only end that is high enough lies to the left of the start. That does no harm, because `best` is at least 0. And it is right to remove that start, since every end still to come is even further to the left.

**Interviewer:** And if `wanted` is 62.5?

**Candidate:** The running totals would then be fractions. A half is exact in binary, but 62.1 is not, and then a comparison of two totals that should be equal could go either way. I would multiply everything by ten, or by whatever makes it whole, and compare whole numbers.

**Interviewer:** Last one. Opening the dome is only worth it for a run of at least seven nights. How does your code change?

**Candidate:** For the *longest* run, not at all. If the longest one has seven nights or more, it is the answer, and if not, there is none. I compare once at the end. It would matter if you asked for something else, say the run with the highest average among those of at least seven nights. Then a start may only be used by ends that are seven or more boundaries later.

*A trap for people who add code whenever a condition is added. The candidate asked first whether the condition changes anything.*

*An uneven start and a strong finish. The first five minutes cost something: the pattern was picked by its keywords. Then came one failed patch, tested instead of defended, and after that a change of the values, a proof of which starts matter, and an improvement that was derived on the spot. Most panels would say yes. The note to take home is to ask, before writing any window, "if this run is no good, can a longer one be good?" Here it could, and that takes one minute to find out.*

## Notes on Python, JavaScript and SQL

**Ready-made totals.** Python's `itertools.accumulate` makes running totals, and since version 3.8 `accumulate(values, initial=0)` gives the leading zero as well. It takes a function as its second argument: `accumulate(coils, gcd)` is the row of divisors from the left in Problem 11. Without `initial` the result has no zero in front, and everything in this chapter is off by one. JavaScript has no counterpart, so write the loop.

**Slices.** `sum(values[a:b])` first copies the slice and then adds it up. That is fine once. Inside a loop over ends it is the slow way in disguise.

**Keys in a map.** A JavaScript `Map` treats 0 and −0 as the same key. That is lucky, because `-6 % 6` is −0 there, and Problem 4 would otherwise lose a remainder. With a pair as the key, as in exercise 10, build a text key, because two arrays with the same content are different keys. A Python tuple works as it is.

**Bits in JavaScript.** `<<`, `&` and `^` work on 32 bits, and the distance of a shift wraps round: `1 << 32` is 1. In Problem 9 the thirty-third kind of sock would silently share a bit with the first.

**Totals that overflow.** An `Int32Array` wraps without a word: 2,147,483,647 plus 1 is stored as −2,147,483,648. A `Float64Array` is exact up to $2^{53}$ and is the safer choice for totals. Python's whole numbers have no limit.

**One huge value.** With floating-point numbers, a running total never recovers from a very large value. The totals of `[1e16, 1.0, 1.0]` are 0, then $10^{16}$ three times, since adding 1 to $10^{16}$ does not change it. The last two values then add up to 0 instead of 2. Adding them directly would have been right. A single faulty reading can spoil every question about the days after it, even days that have nothing to do with it. Whole numbers do not have the problem, and neither does a check that refuses absurd readings.

**Running totals in a database.** SQL makes them with a window function, `SUM(amount) OVER (ORDER BY day)`. There is a trap in the default. The sum runs up to the current row *and all rows that tie with it* in the ordering. If two rows have the same day, both show the total that includes both. For amounts 5, 3, 4 and 1 on days 1, 2, 2 and 3 the result is 5, 12, 12, 13. Writing `ROWS UNBOUNDED PRECEDING` after the ordering gives 5, 8, 12, 13. Better still, order by something that has no ties, or it is left to chance which of the two rows comes first. PostgreSQL's documentation describes this default, and SQLite does the same when you try it.

## Try it

Eighteen problems, easier ones first. Spend a few minutes with paper on each before you read the hint, and as long again before the solution. The last ones combine this chapter with others.

**1. Wins and losses.** A football team's results are a list of wins and losses. Find the longest run of matches with equal numbers of wins and losses.

*Hint:* score a win as +1 and a loss as −1.

*Solution:* the run is balanced when its total is 0, so this is Problem 3 with a target of 0. With results `W L L W W W L` the scores are `1 -1 -1 1 1 1 -1` and the totals are `0 1 0 -1 0 1 2 1`. Total 0 appears first at boundary 0 and last at boundary 4, which gives the first 4 matches. Total 1 appears first at boundary 1 and last at boundary 7, which gives matches 1 to 6, three wins and three losses. The answer is 6.

**2. The shortest run at a target.** Find the shortest run of consecutive days with a net change of exactly `target`.

*Hint:* which position should the map keep for each total?

*Solution:* keep the *latest* boundary for each total, overwriting it every time, and record `boundary - latest[total - target]` when the partner exists. The latest earlier partner gives the shortest run ending here.

**3. The fairest split.** Split a list of weights into a left part and a right part, both non-empty, so that the difference between their totals is as small as possible.

*Hint:* the left part's total is a running total.

*Solution:* for each split point `i` from 1 to `n - 1`, the left total is `P[i]` and the right is `P[n] - P[i]`. Keep the smallest `abs(P[n] - 2 * P[i])`. One pass, $O(n)$.

**4. The crate in the middle.** A narrowboat carries a row of crates. Find a crate for which the load in front of it weighs exactly as much as the load behind it.

*Hint:* you need the total of everything and one running total.

*Solution:* the load before crate `i` is `P[i]`, and the load after it is `P[n] - P[i] - weight[i]`. They are equal when `2 * P[i] + weight[i] == P[n]`. For crates of 3, 8, 2, 5 and 6 the total is 24. At crate 2 the load before is 11, and 2 × 11 + 2 = 24, so that is the one, with 11 on either side. No list is needed: one pass for the grand total and one with a running variable. Look at the ends as well. The first crate qualifies if everything after it weighs nothing.

**5. The cable car.** A cable car climbs past stations 0, 1, 2, … without turning back. Each party is given as (from, to, people). Is the cabin, with room for `seats`, ever too full?

*Hint:* when a party leaves at the station where another gets on, are both ever in the cabin together?

*Solution:* they are not, so each party covers the stretches from `from` up to but not including `to`: difference marks, `+people` at `from` and `-people` at `to`. The cabin is too full if the running total ever exceeds `seats`. With parties (0, 3, 4), (1, 2, 3), (2, 4, 5) and (3, 4, 2) the loads on the four stretches are 4, 7, 9 and 7, so 8 seats are not enough and 9 are. The largest running total is also the answer to "how many seats does the cabin need?"

**6. Turning the dials.** A safe has a row of dials, each showing a digit from 0 to 9, all at 0. An instruction `(a, b, x)` turns every dial from `a` to `b`, both included, by `x` notches, backwards if `x` is negative. After a long list of instructions, what do the dials show?

*Hint:* a dial forgets full turns, but do the marks have to know that?

*Solution:* mark `+x` at `a` and `-x` at `b + 1`, take the running total, and reduce each result modulo 10 at the end. Reducing earlier gives the same digits, since adding and taking remainders can be done in either order. For six dials and the instructions (0, 3, 7), (2, 5, 5) and (1, 1, −3) the running totals are 7, 4, 12, 12, 5, 5, and the dials show 7 4 2 2 5 5. In JavaScript a negative total needs the double remainder of Problem 4.

**7. At least two days.** In the egg shop of Problem 4, count only the runs of *at least two* days whose net change is a whole number of boxes.

*Hint:* which boundary must not be available yet when you stand at boundary `b`?

*Solution:* boundary `b - 1`. So record each remainder one step late. Keep the remainder of the previous boundary in a variable, do the lookup for the current one, and only then put the previous one into the map. Start with an empty map and with the previous remainder set to 0. For the example of Problem 4 this gives 8 in place of 9, because one run there, the single day with a change of 6, is too short. There is a shortcut for this case: count all runs, count the single days that qualify, and subtract. For "at least five days" the shortcut becomes clumsy, and the delay stays as simple as before.

**8. Stitch number 80.** An embroidery machine's pattern is stored as blocks, each a colour and a number of stitches: 40 red, 15 white, 25 red, 60 blue. There may be millions of stitches and thousands of questions. What colour is stitch number `k`, counting from 1?

*Hint:* turn the block lengths into something sorted.

*Solution:* the running totals of the lengths are 0, 40, 55, 80, 140. Stitch `k` lies in the block that ends at the first total of at least `k`. Stitch 80 is the last red one, and stitch 81 is blue.

### Python
```python
def stitch_colour(blocks, number):
    ends = rain_totals([length for _, length in blocks])
    if not 1 <= number <= ends[-1]:
        return None
    return blocks[bisect_left(ends, number) - 1][0]
```

### JavaScript
```javascript
function stitchColour(blocks, number) {
  const ends = rainTotals(blocks.map(([, length]) => length));
  if (number < 1 || number > ends[ends.length - 1]) return null;
  return blocks[countBelow(ends, number, false) - 1][0];
}
```

The first total that reaches 80 is the 80 at boundary 3, so the stitch is in block 2, one less than the boundary. An empty block repeats a total, and the search passes over it without a special case, since it takes the first of equal totals. For "how many red stitches are there among the first `k`?", keep a second list of totals that counts red stitches only, and add the part of the current block: among the first 80 there are 65.

**9. Along the diagonals.** A quilt is a grid of squares, each with some number of beads. Many questions ask for the beads on `k` squares in a diagonal line, starting at `(r, c)` and going down and to the right.

*Hint:* a diagonal is a list like any other. Where would its running total be stored?

*Solution:* build a grid `D` with a border of zeros and `D[r + 1][c + 1] = D[r][c] + grid[r][c]`. Each cell continues the total of the cell before it on the same diagonal. The answer is `D[r + k][c + k] - D[r][c]`. For the orchard grid of Problem 6, three squares from (1, 1) hold 4 + 6 + 4 = 14. Only one neighbour is used, and nothing is counted twice, so there is no corner to put back. The other diagonal needs a second grid built from the upper right neighbour.

**10. Three dyes.** A dyer hangs up skeins of wool in red, white and blue, in any order. Find the longest stretch with equally many of each.

*Hint:* a single score is not enough. With red +1, white 0 and blue −1, three whites look balanced.

*Solution:* count all three, and look at what must be equal at both ends of a good stretch. The three counts themselves are not. Their *differences* are: red minus white, and white minus blue. Use the pair of differences as the key, and store the first boundary for each pair.

### Python
```python
def longest_equal_dyes(skeins):
    red = white = blue = best = 0
    first_seen = {(0, 0): 0}
    for boundary, dye in enumerate(skeins, start=1):
        red += dye == "R"
        white += dye == "W"
        blue += dye == "B"
        key = (red - white, white - blue)
        best = max(best, boundary - first_seen.setdefault(key, boundary))
    return best
```

### JavaScript
```javascript
function longestEqualDyes(skeins) {
  const count = { R: 0, W: 0, B: 0 };
  const firstSeen = new Map([["0,0", 0]]);
  let best = 0;
  for (let boundary = 1; boundary <= skeins.length; boundary++) {
    count[skeins[boundary - 1]]++;
    const key = `${count.R - count.W},${count.W - count.B}`;
    if (!firstSeen.has(key)) firstSeen.set(key, boundary);
    best = Math.max(best, boundary - firstSeen.get(key));
  }
  return best;
}
```

For `RRWBWBBRWRR` the answer is 9. After two skeins the differences are (2, 0), and after eleven they are (2, 0) again, so skeins 2 to 10 hold three of each. With `k` colours the key is a row of `k - 1` differences.

**11. When does the feed run out?** A goat farm starts with `stock` sacks of feed. The change on each day of the week is known, deliveries less use, and every week is the same: `[-6, -7, -6, -7, 32, -5, -5]`. After how many days does the stock first fall below 0? The answer may be billions of days away.

*Hint:* what does one whole week change, and how deep does the stock dip within a week?

*Solution:* the running totals of the week are 0, −6, −13, −19, −26, 6, 1, −4. A week changes the stock by −4 and dips to −26 on the way. With 40 sacks the first week is safe, because 40 − 26 is not negative. Each week starts 4 lower, so work out how many weeks can begin without the dip going below 0, jump over them, and look through one last week.

### Python
```python
def day_stock_runs_out(stock, weekly):
    totals = rain_totals(weekly)
    drift, deepest = totals[-1], min(totals)
    if stock + deepest >= 0 and drift >= 0:
        return None
    weeks = 0
    if stock + deepest >= 0:
        weeks = (stock + deepest) // -drift + 1
    level = stock + weeks * drift
    return weeks * len(weekly) + next(i for i, t in enumerate(totals) if level + t < 0)
```

### JavaScript
```javascript
function dayStockRunsOut(stock, weekly) {
  const totals = rainTotals(weekly);
  const drift = totals[totals.length - 1];
  const deepest = Math.min(...totals);
  if (stock + deepest >= 0 && drift >= 0) return null;
  const weeks = stock + deepest >= 0 ? Math.floor((stock + deepest) / -drift) + 1 : 0;
  const level = stock + weeks * drift;
  return weeks * weekly.length + totals.findIndex((total) => level + total < 0);
}
```

Here $\lfloor (40 - 26)/4 \rfloor + 1 = 4$ weeks are safe, and the fifth starts with 24 sacks and falls below 0 after its fourth day: day 32. If a week does not lose anything overall and the first dip is survived, the feed never runs out, and the function returns nothing. The cost is one pass over the week, however far away the day is.

**12. The total of all totals.** A list of `n` values has $n(n+1)/2$ runs. What do the totals of *all* runs add up to? For 3, 1, 4 they are 3, 1, 4, 4, 5 and 8, together 25.

*Hint:* do not add up run by run. How many runs contain the value at position `i`?

*Solution:* a run contains position `i` if it starts at one of the `i + 1` boundaries before it and ends at one of the `n - i` after it. So the value counts $(i + 1)(n - i)$ times: $3 \times 3 + 1 \times 4 + 4 \times 3 = 25$. Turning "for every run, add its values" into "for every value, count its runs" is worth trying whenever a question asks for a sum over all runs. The result grows like $n^3$ times the size of the values, so in JavaScript check it against $2^{53}$, or use `BigInt`.

**13. All the distances.** The farms of a valley stand at known kilometres along one road, in order. Add up the distances between all pairs of farms.

*Hint:* go from left to right. What does a new farm add?

*Solution:* the farm at position `i`, at kilometre $x_i$, has `i` farms to its left, and its distances to them add up to $i \cdot x_i - P_i$, where $P_i$ is the running total of the kilometres. Add this over all farms. For farms at 2, 5, 6 and 11 the parts are 0, 5 − 2 = 3, 12 − 7 = 5 and 33 − 13 = 20, together 28. If the farms are not in order, sort them first. The sum of all absolute differences in any list is found in the same way.

**14. As near to level as possible.** For the reservoir of Problem 2, find the run of days whose net change is closest to 0, up or down.

*Hint:* two totals should be as close to each other as possible. Which totals are worth comparing?

*Solution:* a run's net change is the difference between two running totals, and its sign does not matter here. So look for the two totals that are closest together. Sort them, and the closest pair must be neighbours. Carry the boundaries along to find the days.

### Python
```python
def nearest_to_level(changes):
    order = sorted((total, boundary) for boundary, total in enumerate(rain_totals(changes)))
    gap, a, b = min((high[0] - low[0], low[1], high[1]) for low, high in zip(order, order[1:]))
    return gap, min(a, b), max(a, b) - 1
```

### JavaScript
```javascript
function nearestToLevel(changes) {
  const order = rainTotals(changes).map((total, boundary) => [total, boundary]);
  order.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  let best = [Infinity, 0, 0];
  for (let i = 1; i < order.length; i++) {
    const [gap, a, b] = [order[i][0] - order[i - 1][0], order[i - 1][1], order[i][1]];
    if (gap < best[0]) best = [gap, Math.min(a, b), Math.max(a, b) - 1];
  }
  return best;
}
```

For changes 14, −9, 5, −17, 6, −4, 11 the totals are 0, 14, 5, 10, −7, −1, −5, 6. Sorted, the closest neighbours are 5 and 6, from boundaries 2 and 7, so days 2 to 6 have a net change of 1. The sorted order mixes earlier and later boundaries freely, which is allowed only because up and down count the same. The cost is $O(n \log n)$. For the run closest to some *other* target the sign matters, and you need the ordered collection of Problem 19.

**15. As many separate runs as possible.** Choose as many runs as you can with a net change of exactly `target`, with no two sharing a day. How many can there be?

*Hint:* among the runs you could take first, which leaves the most room?

*Solution:* the one that ends first, as in Chapter 14, Greedy Choices. Any other first choice ends no earlier, so swapping it for this one never spoils the rest. Walk along with the *set* of totals seen since the last chosen run. As soon as the partner is in the set, a run ends here: count it, and start afresh with an empty set and a total of 0.

### Python
```python
def most_separate_runs(changes, target):
    seen = {0}
    total = runs = 0
    for change in changes:
        total += change
        if total - target in seen:
            runs += 1
            seen = {0}
            total = 0
        else:
            seen.add(total)
    return runs
```

### JavaScript
```javascript
function mostSeparateRuns(changes, target) {
  let seen = new Set([0]);
  let total = 0;
  let runs = 0;
  for (const change of changes) {
    total += change;
    if (seen.has(total - target)) {
      runs++;
      seen = new Set([0]);
      total = 0;
    } else {
      seen.add(total);
    }
  }
  return runs;
}
```

For the reservoir's changes and a target of 2 the answer is 3: day 0, days 1 to 3, and days 5 and 6. Starting afresh is what forbids overlaps, because a later run can no longer reach back over the chosen one. A set is enough here, since where the run began does not matter.

**16. Two rehearsals.** A choir has its pieces in a fixed order, each with a length in minutes. The conductor wants two rehearsals of exactly `session` minutes. Each rehearsal is an unbroken stretch of the list, and the two must not share a piece. What is the smallest number of pieces needed for both together?

*Hint:* let the second rehearsal end here. What do you want to know about everything before it starts?

*Solution:* the fewest pieces in any good stretch that lies wholly before a boundary. Call it `fewest[b]`, the best for the first `b` pieces, and carry it along: it is the previous value, or the stretch ending here if that is shorter. For the stretch itself, use the latest boundary with the right total, as in exercise 2.

### Python
```python
def two_rehearsals(minutes, session):
    latest = {0: 0}
    fewest = [float("inf")]
    total = 0
    best = float("inf")
    for boundary, length in enumerate(minutes, start=1):
        total += length
        fewest.append(fewest[-1])
        start = latest.get(total - session)
        if start is not None:
            best = min(best, boundary - start + fewest[start])
            fewest[boundary] = min(fewest[boundary], boundary - start)
        latest[total] = boundary
    return None if best == float("inf") else best
```

### JavaScript
```javascript
function twoRehearsals(minutes, session) {
  const latest = new Map([[0, 0]]);
  const fewest = [Infinity];
  let total = 0;
  let best = Infinity;
  for (let boundary = 1; boundary <= minutes.length; boundary++) {
    total += minutes[boundary - 1];
    fewest.push(fewest[boundary - 1]);
    const start = latest.get(total - session);
    if (start !== undefined) {
      best = Math.min(best, boundary - start + fewest[start]);
      fewest[boundary] = Math.min(fewest[boundary], boundary - start);
    }
    latest.set(total, boundary);
  }
  return best === Infinity ? null : best;
}
```

With pieces of 45, 40, 30, 20, 40, 20, 60, 30 and 15 minutes and sessions of 90, three stretches fit: pieces 1 to 3, 2 to 4, and 6 and 7. The best pair takes 3 + 2 = 5 pieces. The line that updates `best` reads `fewest[start]`, which was final long before, because it speaks only of pieces before the second rehearsal. This is running totals and a small table from Chapter 13 in one loop.

**17. The third free berth.** A marina's berths are numbered along the quay, and boats come and go all day. A newcomer is given the `wanted`-th free berth from the harbour mouth. Find it quickly.

*Hint:* keep a Fenwick tree with a 1 for every free berth. Then look at what its slots hold.

*Solution:* binary search over `ledger_total` works and costs $O(\log^2 n)$. But the tree can be searched directly. Start before the first slot and take steps of falling powers of two. A step to `slot + step` jumps over the block that this slot adds up. If the block holds fewer free berths than are still wanted, take the step and subtract what it held. Otherwise stay, and halve the step.

### Python
```python
def free_berth(tree, wanted):
    slot = 0
    step = 1 << len(tree).bit_length()
    while step:
        if slot + step < len(tree) and tree[slot + step] < wanted:
            slot += step
            wanted -= tree[slot]
        step >>= 1
    return slot if slot < len(tree) - 1 else None
```

### JavaScript
```javascript
function freeBerth(tree, wanted) {
  let slot = 0;
  let step = 1;
  while (step * 2 < tree.length) step *= 2;
  for (; step >= 1; step = Math.floor(step / 2)) {
    if (slot + step < tree.length && tree[slot + step] < wanted) {
      slot += step;
      wanted -= tree[slot];
    }
  }
  return slot < tree.length - 1 ? slot : null;
}
```

With eight berths and boats in 0, 2, 3 and 6, the free ones are 1, 4, 5 and 7. For the third, the step of 8 would jump over all four, too many. The step of 4 passes one free berth, leaving 2 wanted. The step of 2 to slot 6 would pass berths 4 and 5, which is not fewer than 2, so stay. The step of 1 to slot 5 passes berth 4 and leaves 1 wanted. The walk ends at slot 5, so berth 5 is the answer. One pass down the powers of two costs $O(\log n)$. When a boat arrives or leaves, call `ledger_add` with −1 or +1.

**18. The best average.** The museum of Problem 10 changes its mind. It wants the season of at least `shortest` evenings with the highest *average* gain per evening, not the highest total. With gains `[6, -4, 5, 4, 3, -1, 4, 2, -5, 3]` and at least 4 evenings, the highest total is 19, over evenings 0 to 7. The highest average is 3, over evenings 2 to 6.

*Hint:* no single earlier boundary is best, because the average depends on the length. But suppose somebody claims that an average of `g` can be beaten. How would you check?

*Solution:* subtract `g` from every gain and ask Problem 10 for the best total. If it is above 0, that season beats `g`. If not, none does. One could now close in on the answer by halving. There is a neater way: take the average of the season just found as the next guess. It is higher than the last one, every guess is the average of a real season, and when nothing beats the guess, it is the best.

### Python
```python
def best_average_run(gains, shortest):
    if len(gains) < shortest:
        return None
    first, last = 0, len(gains) - 1
    while True:
        length = last - first + 1
        total = sum(gains[first:last + 1])
        surplus, a, b = best_late_openings([gain * length - total for gain in gains], shortest)
        if surplus <= 0:
            return first, last
        first, last = a, b
```

### JavaScript
```javascript
function bestAverageRun(gains, shortest) {
  if (gains.length < shortest) return null;
  let first = 0;
  let last = gains.length - 1;
  while (true) {
    const length = last - first + 1;
    let total = 0;
    for (let i = first; i <= last; i++) total += gains[i];
    const [surplus, a, b] = bestLateOpenings(gains.map((gain) => gain * length - total), shortest);
    if (surplus <= 0) return [first, last];
    [first, last] = [a, b];
  }
}
```

To stay in whole numbers, the code does not subtract the average, `total / length`, but multiplies every gain by `length` and subtracts `total`. In the example the first guess is the whole list, with 17 / 10. It is beaten by evenings 2 to 7 with 17 / 6, and that by evenings 2 to 6 with 15 / 5, which nothing beats. Each round is one pass. On five random lists of 10,000 evenings, seven or eight rounds were enough.

## Summary

A running total turns the sum of any run into a subtraction of two numbers. Store the totals with a zero in front, and remember that `P[i]` sits on the boundary before position `i`; the rest is "later boundary minus earlier boundary".

The pattern has three directions. Range sums answer many questions about a fixed list in constant time each. Running totals with a map count or find runs that meet an exact condition, even with negative values: store counts to count, the first position for the longest, the latest for the shortest, and remainders or sets of odd kinds when the condition is about divisibility or pairs. Difference marks turn many range updates into two marks each and one pass, and marks of marks do the same for ramps.

When the condition is not exact, the question becomes which earlier total to keep: the lowest so far for the best run, let in late if the run has a minimum length; the record highs or lows, searched by halving, for "at most" and "at least"; all of them in order, in a Fenwick tree, to count between two limits.

What makes it work is an undo. Sums, counts and remainders have one, and a maximum does not. Where there is none, build from both ends, or cover the range with overlapping blocks. When the data changes between questions, a Fenwick tree keeps the same subtraction at $O(\log n)$ per update.

And before any of it, look at the axis. The list you take totals over may be the days, the values themselves, a grid pressed into one row, or the possible answers.
