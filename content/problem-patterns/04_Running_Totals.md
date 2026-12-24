# 04. Running Totals

If you know how much rain had fallen by the end of Monday and by the end of Friday, one subtraction tells you how much fell in between. That is the whole idea behind prefix sums.

A *running total*, also called a *prefix sum*, is the sum of everything up to a point. Store one for every point in a list and any stretch can be added up with one subtraction, however long it is. A weather station with a hundred years of daily readings has 36,500 values. Answer 10,000 questions about stretches that average 5,000 days by adding them up, and you do 50 million additions. Build the running totals first and you do 36,500 additions once, then 10,000 subtractions.

The idea has two more uses that come up more often in interviews. Combined with a hash map, it counts or finds runs whose total meets an exact condition, even when values are negative. Run backwards, it turns many range updates into one pass. Seven problems of rising difficulty cover all three.

## When it fits

The signal is a question about the *total of a contiguous run*, where either the questions are many or the values can be negative.

| What the statement says | What it suggests |
| --- | --- |
| "the total between day `a` and day `b`", asked many times | Build the running totals once, subtract per question |
| "how many runs sum to exactly `k`", values may be negative | Running totals with a map of how often each total occurred |
| "the longest run that sums to `k`", "balanced", "equal numbers of" | Running totals with a map of where each total *first* occurred |
| "divisible by `k`", "a whole number of boxes" | Running totals reduced to remainders |
| "add `x` to every position from `a` to `b`", then read every position | Difference marks, then one running total |
| "the sum of any rectangle of a grid" | Two-dimensional running totals |
| "at most a budget", values may be negative | Running totals plus binary search |

Three signals point elsewhere. If the values are never negative and the question is "longest" or "shortest" under a budget, Chapter 2, Sliding Windows, is simpler and uses no extra memory. If the question is about the largest or smallest item in a range rather than its total, running totals do not help, because a maximum cannot be undone by subtraction; the variations section explains why. And if you are asked one question, not many, just add the range up: building the totals costs as much as answering it directly.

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

## Templates and their invariants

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

**Edge cases.** A box size of 0 or less makes no sense and returns 0 rather than dividing by zero. A box of 1 counts every run, $n(n+1)/2$ of them. Days with no change form runs of length one that count, since 0 is a multiple of every box size. If the question asks for runs of *at least two* days, a common twist, add each remainder to the map one step late, so that a boundary can only pair with boundaries at least two before it.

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

## Variations

**Totals from both ends.** If a narrowboat is loaded with a row of crates and the skipper wants the crate whose front and back loads weigh the same, the load behind position `i` is a running total and the load in front is the grand total minus that, minus the crate itself. One pass finds it. The same idea answers "the product of every other item": multiply a running product from the left by one from the right, which avoids dividing and so survives zeros.

**Values that change.** Running totals assume the data is fixed. If a reading is corrected, every total after it changes, and rebuilding costs $O(n)$ per correction. A *Fenwick tree*, also called a binary indexed tree, splits the difference: each slot stores the total of a block of values whose length is the lowest set bit of the slot's number. Slot 12, which is `1100` in binary, holds the 4 values numbered 9 to 12, counting from 1. Both a correction and a running-total question touch $O(\log n)$ slots.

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

`ledger_total(tree, count)` is $P_{\text{count}}$, the sum of the first `count` values, so a range sum is still a subtraction of two of them. To correct a reading from 7 to 4, call `ledger_add` with −3. The expression `i & -i` keeps only the lowest set bit of `i`; Chapter 15, Bits and Numbers, explains why that works.

**Maximum instead of sum.** A running maximum is easy to build, but the maximum of positions `a` to `b` cannot be found from two of them, because there is no way to "subtract" a maximum. Range maximum questions need a different structure: a *sparse table*, which stores the maximum of every block whose length is a power of two and answers by overlapping two blocks, or a segment tree when values change.

**Difference marks in two dimensions.** To add `x` to every cell of a rectangle, put `+x` at its top-left corner, `-x` just right of its top-right corner, `-x` just below its bottom-left corner and `+x` diagonally beyond its bottom-right corner. A two-dimensional running total, as in Problem 6, then rebuilds the grid.

## Common slips

- Forgetting the leading zero, so that ranges starting at position 0 need a special case or are missed altogether.
- Mixing inclusive and exclusive ends. Decide that `P[i]` sits before position `i`, and convert questions at the edge of the function.
- Recording the current total in the map before looking up its partner, which pairs a boundary with itself.
- Storing the latest position when the question asks for the longest run, or the first position when it asks for the shortest.
- Using `%` on negative totals in JavaScript, Java or C, which gives negative remainders.
- Using a running total for a range maximum, which cannot be subtracted.

## Explaining it in an interview

Start from the brute force: "Checking every run is $n^2$ pairs of start and end." Then name the change of view: "The total of a run is the difference of two running totals, so a question about runs becomes a question about pairs of totals." That sentence is the pattern, and saying it early shows you know why the trick works.

Next, say what the map stores and why: "I want to count runs, so I store how many times each total has appeared", or "I want the longest, so I store where each total first appeared." Mention the starting entry for the empty prefix before the interviewer asks. Point out that you look up before you record.

Finally, trace a short example aloud, using a table with columns for the change, the total, the partner you look for and what the map holds. Say why a sliding window does not work if the values can be negative; interviewers often ask.

### Follow-up questions

**Why does a sliding window fail when values can be negative?** A window throws away items from the left once it is invalid, on the promise that they can never be useful again. A negative value later can make a longer run valid, so that promise is broken. Running totals never throw anything away: every earlier boundary stays in the map.

**What if the values are updated between questions?** Plain running totals need $O(n)$ per update. A Fenwick tree gives $O(\log n)$ per update and per question, as in the variations. If updates are rare and questions frequent, rebuilding may still be simpler.

**How large can the totals get?** A million readings of up to a million each give totals up to $10^{12}$. That fits in a 64-bit integer, and in a JavaScript number, which is exact up to about $9 \times 10^{15}$. In Java or C, a 32-bit `int` overflows at about $2.1 \times 10^9$, so use `long`.

## Try it

1. **Wins and losses.** A football team's results are a list of wins and losses. Find the longest run of matches with equal numbers of wins and losses.

   *Hint:* score a win as +1 and a loss as −1.

   *Solution:* the run is balanced when its total is 0, so this is Problem 3 with a target of 0. With results `W L L W W W L` the scores are `1 -1 -1 1 1 1 -1` and the totals are `0 1 0 -1 0 1 2 1`. Total 0 appears first at boundary 0 and last at boundary 4, which gives the first 4 matches. Total 1 appears first at boundary 1 and last at boundary 7, which gives matches 1 to 6, three wins and three losses. The answer is 6.

2. **The shortest run at a target.** Find the shortest run of consecutive days with a net change of exactly `target`.

   *Hint:* which position should the map keep for each total?

   *Solution:* keep the *latest* boundary for each total, overwriting it every time, and record `boundary - latest[total - target]` when the partner exists. The latest earlier partner gives the shortest run ending here.

3. **The fairest split.** Split a list of weights into a left part and a right part, both non-empty, so that the difference between their totals is as small as possible.

   *Hint:* the left part's total is a running total.

   *Solution:* for each split point `i` from 1 to `n - 1`, the left total is `P[i]` and the right is `P[n] - P[i]`. Keep the smallest `abs(P[n] - 2 * P[i])`. One pass, $O(n)$.

## Summary

A running total turns the sum of any run into a subtraction of two numbers. Store the totals with a zero in front, and remember that `P[i]` sits on the boundary before position `i`; the rest is "later boundary minus earlier boundary".

The pattern has three directions. Range sums answer many questions about a fixed list in constant time each. Running totals with a map count or find runs that meet an exact condition, even with negative values: store counts to count, the first position for the longest, the latest for the shortest, and remainders for divisibility, starting with an entry for the empty prefix. Difference marks turn many range updates into two marks each and one pass. Two-dimensional totals answer any rectangle with four lookups. When the condition is "at most" and values can be negative, the highest running total so far is sorted, and binary search finds the best start.

When the data changes between questions, a Fenwick tree keeps the same subtraction at $O(\log n)$ per update.
