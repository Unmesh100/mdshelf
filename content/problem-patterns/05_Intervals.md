# 05. Intervals

Meetings, bookings and outages all have a start and an end. Problems about them become manageable once they are put in order, because then you only have to compare each one with what came just before.

An *interval* is a pair of numbers, a start and an end, standing for everything in between. Without order, checking a list of 2,000 room bookings for clashes means comparing every pair: about two million comparisons. Sorted by start time, the same check is 1,999 comparisons of neighbours, plus the sort, which costs roughly 22,000 steps. Nearly every interval problem has that shape: sort once, then make a single pass that only ever looks back at the most recent result.

There are two kinds of pass. A *scan* walks the intervals in order of start and keeps a running result, such as the merged period so far. A *sweep* forgets which interval is which, breaks each one into a start event and an end event, and walks the events in time order with a counter. This chapter works through both with seven problems, after settling the question that causes most interval bugs: what happens at the edges.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "bookings", "shifts", "outages", "from … to …", pairs of times | Intervals: settle the edges first |
| "do any of these clash?" | Sort by start, compare neighbours |
| "combine", "merge", "total time covered", "periods of downtime" | Scan in order of start, extending the last period |
| "add this booking to the calendar" | One pass in three phases, no re-sort |
| "when are both free?", "the common times" | Two indices over two sorted lists |
| "how many at once?", "rooms needed", "the busiest moment" | Sweep over start and end events |
| "the first gap of at least …" | Merge, then look at the spaces between periods |

Two related questions live elsewhere. "Attend as many talks as possible" or "cancel the fewest to remove every clash" are greedy choices, covered in Chapter 14, Greedy Choices; they sort by *end*, not start. And when the times are small whole numbers, such as nights of a stay, the difference marks of Chapter 4, Running Totals, count how many intervals cover each point without sorting at all.

## Settle the edges first

Does a meeting that ends at 10 clash with one that starts at 10? Decide before writing any code. This chapter treats the end as open, so `[9, 10)` and `[10, 11)` do not overlap.

The notation `[9, 10)` is called *half-open*: the square bracket means 9 is included and the round one means 10 is not. It matches how people book things. A room booked from 9 to 10 is free for a meeting that starts at 10. A hotel stay from the 3rd to the 5th covers two nights, and the length of `[a, b)` is simply `b - a`. Most libraries, and Python's slices and `range`, use the same convention.

| Convention | Written | Covers | Length | `[9, 10]` and `[10, 11]` |
| --- | --- | --- | --- | --- |
| Half-open | `[a, b)` | from `a` up to but not including `b` | `b - a` | Touch, do not overlap |
| Closed | `[a, b]` | from `a` to `b`, both included | `b - a + 1` for whole numbers | Overlap at 10 |

Use closed intervals when the ends are whole units that are each used up: shelf positions 3 to 5 are three positions, and a booking of seats 10 to 12 clashes with one of seats 12 to 14.

Two intervals overlap when each one starts before the other ends:

```text
a.start < b.end  and  b.start < a.end
```

The easiest way to trust this is to think about when they do *not* overlap. Either `a` ends before `b` starts, `a.end <= b.start`, or `b` ends before `a` starts, `b.end <= a.start`. Negate "one or the other" and you get the test above. It covers every case at once: partial overlap on either side, one inside the other, and identical intervals. There is no need for a list of special cases, and writing one is a common way to miss a case.

![An interval A from 4 to 10 compared with seven positions of B, each marked overlap or not](05-relations.svg)
<p align="center">Figure 1: The same two comparisons decide all seven cases; touching at an end is not an overlap</p>

The overlapping part, when there is one, is `[max(a.start, b.start), min(a.end, b.end))`. If that comes out empty or backwards, with start at or after end, there was no overlap. Problem 4 uses this directly.

Merging is a different question from overlapping. Two outages `[6, 8)` and `[8, 10)` do not overlap, but there is no moment between them when the service is up, so a report of downtime should show one period `[6, 10)`. That is why the merge in Problem 2 joins intervals when `start <= last end`, with `<=`, while the clash test uses `<`. Say which one you mean, and why, before you write either.

## Sort, then look back

Sorting by start gives one strong guarantee: when you reach an interval, every interval that starts earlier has already been seen. So the only result an interval can affect is the most recent one. Anything earlier has ended before the most recent one began, or it would have been merged into it.

The scan template keeps that invariant: *after processing the first `i` intervals in order of start, `result` describes exactly those `i` intervals, and only its last entry can still change*.

```text
sort intervals by start
result = []
for each interval in order:
    if result is not empty and interval touches the last entry:
        extend the last entry
    else:
        append the interval as a new entry
```

The sweep template keeps a different invariant: *after processing every event up to time `t`, `count` is the number of intervals that contain the moment just after `t`*.

```text
events = [(start, +1) and (end, -1) for every interval]
sort events by time, ends before starts at equal times
count = 0
for each event in order:
    count += its change
    (count now holds the number in progress)
```

The tie rule in the sweep is the half-open convention again. An interval that ends at 10 should be gone before one that starts at 10 arrives. With closed intervals, the rule flips: starts go first.

| Approach | Keeps | Good for | Cost |
| --- | --- | --- | --- |
| Scan by start | The last merged period | Merging, clashes, inserting, gaps | $O(n \log n)$ for the sort, $O(n)$ after |
| Sweep over events | A count | "How many at once?", periods above a level | $O(n \log n)$ for the sort, $O(n)$ after |
| Two indices over two lists | A position in each list | Intersections, comparisons of two calendars | $O(m + n)$ if both are sorted |
| Difference marks | A list of changes | Small whole-number times | $O(n + T)$ for a time range of $T$ |

## Problem 1: Does any booking clash?

A village hall takes bookings as pairs of hours, such as `[14, 16]` for two until four. Before the timetable is printed, the caretaker wants to know whether any two bookings clash, and if so, which.

With bookings `[[14, 16], [9, 11], [11, 13], [15, 17], [18, 20]]`, the answer is the pair `[14, 16]` and `[15, 17]`. The bookings `[9, 11]` and `[11, 13]` only touch, which is allowed.

**The slow way.** Compare every pair with the overlap test: $n(n-1)/2$ comparisons, $O(n^2)$.

**The insight.** Sort by start. If no booking clashes with the one just before it, then none clashes with anything earlier either. The reason is a chain: each booking ends no later than the next one starts, and that one starts no later than every one after it, so each booking ends no later than every later booking starts. So a clash anywhere means a clash between neighbours, and checking neighbours is enough.

| Sorted bookings | Previous ends | This starts | Clash? |
| --- | --- | --- | --- |
| `[9, 11]` | | 9 | |
| `[11, 13]` | 11 | 11 | No: 11 is not before 11 |
| `[14, 16]` | 13 | 14 | No |
| `[15, 17]` | 16 | 15 | Yes: 15 is before 16 |

### Python
```python
def first_clash(bookings):
    ordered = sorted(bookings)
    for earlier, later in zip(ordered, ordered[1:]):
        if later[0] < earlier[1]:
            return earlier, later
    return None
```

### JavaScript
```javascript
function firstClash(bookings) {
  const ordered = [...bookings].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (let i = 1; i < ordered.length; i++) {
    if (ordered[i][0] < ordered[i - 1][1]) return [ordered[i - 1], ordered[i]];
  }
  return null;
}
```

Because both are sorted, only half of the overlap test is needed: `earlier.start <= later.start < later.end` holds already, so the clash comes down to `later.start < earlier.end`.

**Complexity.** $O(n \log n)$ time for the sort and $O(n)$ for the pass. Python's `sorted` and JavaScript's spread both copy the list, so $O(n)$ extra space, and the caller's list is left in its original order.

**Edge cases.** Zero or one booking cannot clash. Two identical bookings clash, since each starts before the other ends. A booking of zero length, such as `[12, 12]`, clashes with nothing under the half-open rule, because it contains no moment at all; if the hall treats it as a real booking, reject it when it is entered. In JavaScript, `sort()` without a comparison function sorts numbers as text, putting 10 before 9; the comparison function is not optional.

## Problem 2: Join what touches

Given planned outages, report the periods when the service is down. Outages that overlap or meet end to end should become one.

With outages `[[3, 5], [12, 15], [1, 4], [6, 8], [8, 10], [13, 14]]`, the periods of downtime are `[[1, 5], [6, 10], [12, 15]]`.

**The slow way.** Repeatedly look for any two outages that overlap or touch and replace them with their union, until no pair is left. Each round is a scan over all pairs, and there can be up to $n$ rounds: $O(n^3)$ in the worst case.

**The insight.** Sort by start time. Each outage then either extends the latest period or begins a new one.

| Outage | Latest period before | Touches it? | Latest period after |
| --- | --- | --- | --- |
| `[1, 4]` | none | | `[1, 4]` |
| `[3, 5]` | `[1, 4]` | Yes, 3 ≤ 4 | `[1, 5]` |
| `[6, 8]` | `[1, 5]` | No, 6 > 5 | `[6, 8]`, new |
| `[8, 10]` | `[6, 8]` | Yes, 8 ≤ 8 | `[6, 10]` |
| `[12, 15]` | `[6, 10]` | No | `[12, 15]`, new |
| `[13, 14]` | `[12, 15]` | Yes | `[12, 15]`, unchanged |

![Six outages drawn as bars above the three merged periods of downtime](05-merge.svg)
<p align="center">Figure 2: Sorted by start, each outage either stretches the latest period or begins a new one</p>

### Python
```python
def downtime(outages):
    periods = []
    for start, end in sorted(outages):
        if periods and start <= periods[-1][1]:
            periods[-1][1] = max(periods[-1][1], end)
        else:
            periods.append([start, end])
    return periods
```

### JavaScript
```javascript
function downtime(outages) {
  const periods = [];
  for (const [start, end] of [...outages].sort((a, b) => a[0] - b[0])) {
    const last = periods[periods.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else periods.push([start, end]);
  }
  return periods;
}
```

The `max` is easy to forget. A short outage can sit entirely inside a long one, and it must not pull the end back. In the trace, `[13, 14]` arrives while the latest period is `[12, 15]`; without `max`, the period would shrink to end at 14.

**Complexity.** $O(n \log n)$ time for the sort and $O(n)$ for the pass. The output can have $n$ periods, so $O(n)$ space.

**Edge cases.** An empty list gives no periods. Outages in any order are fine, because the function sorts a copy. The periods it returns are new lists, so changing them does not change the caller's outages; in Python, writing `periods.append(outage)` instead and then setting `periods[-1][1]` would quietly edit the caller's data. To total the downtime, add up `end - start` over the periods: adding it over the raw outages would count overlapping minutes twice.

## Problem 3: Add a closure to a sorted list

A council keeps the closures of a bridge as a sorted list of periods that neither overlap nor touch, in hours from the start of the week. A new closure arrives. Return the updated list, still sorted and merged.

With closures `[[2, 4], [6, 9], [11, 13], [15, 18]]` and a new closure `[8, 12]`, the result is `[[2, 4], [6, 13], [15, 18]]`.

**The slow way.** Append the new closure and call `downtime` again: $O(n \log n)$, which ignores the fact that the list was already sorted.

**The insight.** Because the list is sorted and merged, it falls into three parts with respect to the new closure. First come the periods that end before it starts; copy them. Then come the periods that touch it; fold each one into it, widening its start and end. Then come the periods that start after it ends; copy those too. Each part is a contiguous run, so one pass does it.

| Closure | Phase | Test | New closure afterwards |
| --- | --- | --- | --- |
| `[2, 4]` | before | 4 < 8, ends before | `[8, 12]` |
| `[6, 9]` | touching | 6 ≤ 12 | `[6, 12]` |
| `[11, 13]` | touching | 11 ≤ 12 | `[6, 13]` |
| `[15, 18]` | after | 15 > 13 | `[6, 13]`, then copy the rest |

The phase-two test only checks `start <= end` of the new closure. That is enough, because phase one has already removed everything that ends before the new closure starts.

### Python
```python
def add_closure(closures, new):
    start, end = new
    result = []
    i = 0
    while i < len(closures) and closures[i][1] < start:
        result.append(list(closures[i]))
        i += 1
    while i < len(closures) and closures[i][0] <= end:
        start = min(start, closures[i][0])
        end = max(end, closures[i][1])
        i += 1
    result.append([start, end])
    result.extend(list(closure) for closure in closures[i:])
    return result
```

### JavaScript
```javascript
function addClosure(closures, added) {
  let [start, end] = added;
  const result = [];
  let i = 0;
  while (i < closures.length && closures[i][1] < start) result.push([...closures[i++]]);
  while (i < closures.length && closures[i][0] <= end) {
    start = Math.min(start, closures[i][0]);
    end = Math.max(end, closures[i][1]);
    i++;
  }
  result.push([start, end]);
  while (i < closures.length) result.push([...closures[i++]]);
  return result;
}
```

The JavaScript parameter is called `added` because `new` is a reserved word there.

**Complexity.** One pass, $O(n)$ time, and $O(n)$ space for the new list. Copying is what costs linear time: finding where the new closure goes could be done with binary search in $O(\log n)$, but building the result still touches every entry. A structure that avoids copying, such as a balanced tree of periods, makes each insertion $O(\log n)$ plus the number of periods absorbed; that is how calendar software handles thousands of edits.

**Edge cases.** A new closure before everything, after everything, or swallowing every period all work, because each phase may be empty. A closure that only touches a neighbour, such as `[4, 6]` with periods `[2, 4]` and `[6, 9]`, joins both into `[2, 9]`: phase one stops at `[2, 4]`, since its end 4 is not less than the start 4. The function returns the same answer as appending and calling `downtime`, which is the check used to test it.

## Problem 4: When both are free

Two volunteers at a repair café have sent their free periods for Saturday, each as a sorted list that neither overlaps nor touches itself. Find every period when both are free.

With first `[[9, 11], [13, 15], [16, 18]]` and second `[[10, 14], [15, 17]]`, both are free during `[[10, 11], [13, 14], [16, 17]]`. Note that `[13, 15]` and `[15, 17]` share only the instant 15, which is not a period.

**The slow way.** Compare every period of the first list with every period of the second: $O(m \cdot n)$.

**The insight.** This is two indices from Chapter 1, Two Indices, walking two sorted lists. Look at the current period from each list. Their common part, if any, is from the later start to the earlier end. Then move past whichever period ends first. It cannot overlap anything later in the other list: every later period there starts after the other list's current period ends, and that is no earlier than the end of the period you drop.

| First | Second | Common part | Ends first | Move |
| --- | --- | --- | --- | --- |
| `[9, 11]` | `[10, 14]` | `[10, 11]` | first | first |
| `[13, 15]` | `[10, 14]` | `[13, 14]` | second | second |
| `[13, 15]` | `[15, 17]` | empty | first | first |
| `[16, 18]` | `[15, 17]` | `[16, 17]` | second | second |

![Two lanes of free periods and a third lane showing the times both are free](05-both-free.svg)
<p align="center">Figure 3: Each common period runs from the later start to the earlier end</p>

### Python
```python
def both_free(first, second):
    shared = []
    i = j = 0
    while i < len(first) and j < len(second):
        start = max(first[i][0], second[j][0])
        end = min(first[i][1], second[j][1])
        if start < end:
            shared.append([start, end])
        if first[i][1] < second[j][1]:
            i += 1
        else:
            j += 1
    return shared
```

### JavaScript
```javascript
function bothFree(first, second) {
  const shared = [];
  let i = 0;
  let j = 0;
  while (i < first.length && j < second.length) {
    const start = Math.max(first[i][0], second[j][0]);
    const end = Math.min(first[i][1], second[j][1]);
    if (start < end) shared.push([start, end]);
    if (first[i][1] < second[j][1]) i++;
    else j++;
  }
  return shared;
}
```

**Complexity.** Each step moves one index forwards, so there are at most $m + n$ steps: $O(m + n)$ time. The output has at most $m + n - 1$ periods.

**Edge cases.** If either list is empty, the result is empty. When both periods end at the same moment, the code moves the second index; the next comparison finds an empty common part and moves the first. That costs one extra step and nothing else. The test `start < end` is strict, so a shared instant like 15 is not reported. If the lists are not merged, for example if the first contains `[9, 11]` and `[10, 12]`, the result can contain overlapping pieces; run `downtime` on each list first.

**Three or more people.** Intersect the first two lists, then intersect the result with the third, and so on. Each step is linear in the sizes involved. The other way round also works: merge everyone's *busy* periods and look at the gaps, which is the idea behind Problem 6.

## Problem 5: Rooms needed for a day of meetings

How many rooms does a day of meetings need? Forget which meeting is which. Treat each start as someone taking a room and each end as someone giving one back, then walk through the events in time order.

With meetings `[[9, 11], [10, 12], [11, 13], [10, 11], [12, 14]]`, three rooms are needed: between 10 and 11, the meetings `[9, 11]`, `[10, 12]` and `[10, 11]` are all running.

**The slow way.** For each meeting's start, count the meetings running at that moment: $O(n^2)$. Checking every minute of the day instead costs $O(n \cdot T)$ for a day of $T$ minutes, and fails completely if times are in milliseconds.

**The insight.** The number of rooms in use only changes at a start or an end. So sort the starts and ends together and keep a count. The largest the count ever reaches is the answer, because at that moment that many meetings are running and each needs its own room. And that many rooms is enough: whenever a meeting starts, the count, including it, is at most the maximum, so a room is free.

| Time | Event | In use | Most so far |
| --- | --- | --- | --- |
| 9 | start | 1 | 1 |
| 10 | start | 2 | 2 |
| 10 | start | 3 | 3 |
| 11 | end | 2 | 3 |
| 11 | end | 1 | 3 |
| 11 | start | 2 | 3 |
| 12 | end | 1 | 3 |
| 12 | start | 2 | 3 |
| 13 | end | 1 | 3 |
| 14 | end | 0 | 3 |

At 11, two meetings end and one starts. Because ends are processed first, the count dips to 1 and then rises to 2. If starts went first, it would rise to 4 for an instant, and the answer would be 4 rooms when 3 are enough.

![A step graph of rooms in use from 9 to 14, peaking at three between 10 and 11](05-sweep.svg)
<p align="center">Figure 4: The count changes only at starts and ends; its highest level is the number of rooms</p>

### Python
```python
def rooms_needed(meetings):
    events = []
    for start, end in meetings:
        events.append((start, 1))
        events.append((end, -1))
    events.sort()
    in_use = most = 0
    for _, change in events:
        in_use += change
        most = max(most, in_use)
    return most
```

### JavaScript
```javascript
function roomsNeeded(meetings) {
  const events = meetings.flatMap(([start, end]) => [[start, 1], [end, -1]]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let inUse = 0;
  let most = 0;
  for (const [, change] of events) {
    inUse += change;
    most = Math.max(most, inUse);
  }
  return most;
}
```

At equal times, `-1` sorts before `+1`, so a room is freed before the next meeting takes it. That is the open end from the first section, expressed in the sort order. Python gets it for free, because tuples compare by their second item when the first items are equal; JavaScript needs the `|| a[1] - b[1]` in the comparison.

**Complexity.** $2n$ events sorted: $O(n \log n)$ time, $O(n)$ space.

**Edge cases.** No meetings need no rooms. A meeting of zero length, `[12, 12]`, produces `-1` and `+1` at the same time; the `-1` sorts first and briefly takes the count down before the `+1` restores it, so it never raises the maximum, which is right for a meeting that occupies no time. Meetings given in any order work, since only the events are sorted.

**Other ways to count.** Two sorted lists, one of starts and one of ends, with an index in each, do the same job without building pairs: take the next start if it is strictly before the next end, otherwise the next end. A min-heap of end times, from Chapter 8, Heaps, also works: sort meetings by start, and for each one, pop every end time at or before its start, then push its own end. The heap's largest size is the answer. The heap version is the one to use when you must also say *which* room each meeting gets, because the heap can store the room number with each end time.

## Problem 6: The first free slot for everyone

Four members of a band want to book a 45-minute rehearsal between 9:00 and 17:00. Each sends a list of busy periods, in minutes since midnight. Find the earliest slot when nobody is busy, or report that there is none.

The busy periods, gathered from all four, are 9:00 to 10:00, 9:30 to 11:00, 11:00 to 11:30, 11:30 to 12:30, 12:00 to 13:00, 13:30 to 15:00, and 16:00 to 17:00. Merged, they are 9:00 to 13:00, 13:30 to 15:00 and 16:00 to 17:00. The gap from 13:00 to 13:30 is too short, so the answer is 15:00 to 15:45.

**The slow way.** Try every minute of the day as a start and check it against every busy period: $O(T \cdot n)$ for a day of $T$ minutes. That is fine for 480 minutes and 30 periods, but it breaks if the times are in seconds across a month.

**The insight.** Whose busy period it is does not matter; only the union of all of them does. So merge everything with `downtime` from Problem 2, then walk the merged periods, keeping `free_from`, the moment from which everyone is free. Each merged period either leaves a big enough gap before it, in which case the answer starts at `free_from`, or pushes `free_from` to its end.

| Merged period | `free_from` before | Gap | Enough for 45? | `free_from` after |
| --- | --- | --- | --- | --- |
| 9:00 – 13:00 | 9:00 | 0 | No | 13:00 |
| 13:30 – 15:00 | 13:00 | 30 | No | 15:00 |
| 16:00 – 17:00 | 15:00 | 60 | Yes, stop | 15:00 |

The answer is 15:00 to 15:45, which is `[900, 945]` in minutes.

### Python
```python
def first_free_slot(busy, day_start, day_end, length):
    free_from = day_start
    for start, end in downtime(busy):
        if start - free_from >= length:
            break
        free_from = max(free_from, end)
    if free_from + length <= day_end:
        return [free_from, free_from + length]
    return None
```

### JavaScript
```javascript
function firstFreeSlot(busy, dayStart, dayEnd, length) {
  let freeFrom = dayStart;
  for (const [start, end] of downtime(busy)) {
    if (start - freeFrom >= length) break;
    freeFrom = Math.max(freeFrom, end);
  }
  return freeFrom + length <= dayEnd ? [freeFrom, freeFrom + length] : null;
}
```

The `max` matters for busy periods that end before the day starts, such as a member's early shift from 6:00 to 8:00. Its gap is negative, so it never stops the loop, and `max` keeps `free_from` at 9:00 instead of moving it back to 8:00. A busy period that begins before 9:00 and ends at 10:00 moves `free_from` to 10:00, as it should.

**Complexity.** The merge dominates: $O(n \log n)$ for $n$ busy periods in total, then $O(n)$ for the walk.

**Edge cases.** With no busy periods at all, the slot starts at `day_start` if the day is long enough. If the last busy period ends at 16:30, the space from 16:30 to 17:00 is checked by the final test, which also rejects a slot that would spill past `day_end`. A busy period that starts after the day ends still counts as a gap before it, and the final test then decides correctly whether the slot fits in the day. The length must be positive: a length of 0 would return an empty slot at the first moment no one is busy, which is rarely what anyone wants.

## Problem 7: When every bike is out

A community bike-share dock owns `bikes` bikes. Each hire is a half-open period `[start, end)`. The organisers want every period during which all the bikes were out at once, so that they can judge whether to buy another. Return the periods as a sorted list.

With 2 bikes and hires `[[1, 4], [2, 6], [5, 8], [6, 9], [9, 10]]`, all the bikes were out during `[[2, 4], [5, 8]]`.

**The slow way.** Check every moment between the earliest start and the latest end, and collect the runs where the count is at least `bikes`. With whole-hour times that is fine; with times in seconds over a year it is 31 million checks per year of data.

**The insight.** This is the sweep from Problem 5, but instead of the largest count it reports the moments when the count crosses the line. A period opens when the count rises from below `bikes` to at least `bikes`, and closes when it falls back below.

There is one trap. At 6, the hire `[2, 6]` ends and `[6, 9]` starts. Processing the events one at a time, ends first, the count goes 2, then 1, then 2 again, which closes a period at 6 and opens another at 6. That reports `[5, 6]` and `[6, 8]`, even though there was no moment when a bike was available. The fix is to apply *every* event at the same time before checking for a crossing.

| Time | Events | Count before | Count after | Crossing |
| --- | --- | --- | --- | --- |
| 1 | start | 0 | 1 | |
| 2 | start | 1 | 2 | Opens at 2 |
| 4 | end | 2 | 1 | Closes at 4 |
| 5 | start | 1 | 2 | Opens at 5 |
| 6 | end, start | 2 | 2 | None |
| 8 | end | 2 | 1 | Closes at 8 |
| 9 | end, start | 1 | 1 | |
| 10 | end | 1 | 0 | |

### Python
```python
def all_bikes_out(hires, bikes):
    events = sorted([(start, 1) for start, _ in hires] + [(end, -1) for _, end in hires])
    periods = []
    out = i = 0
    while i < len(events):
        time, before = events[i][0], out
        while i < len(events) and events[i][0] == time:
            out += events[i][1]
            i += 1
        if before < bikes <= out:
            periods.append([time, None])
        elif out < bikes <= before:
            periods[-1][1] = time
    return periods
```

### JavaScript
```javascript
function allBikesOut(hires, bikes) {
  const events = hires.flatMap(([start, end]) => [[start, 1], [end, -1]]);
  events.sort((a, b) => a[0] - b[0]);
  const periods = [];
  let out = 0;
  let i = 0;
  while (i < events.length) {
    const time = events[i][0];
    const before = out;
    while (i < events.length && events[i][0] === time) out += events[i++][1];
    if (before < bikes && bikes <= out) periods.push([time, null]);
    else if (out < bikes && bikes <= before) periods[periods.length - 1][1] = time;
  }
  return periods;
}
```

The inner loop applies a whole group of events that share a time. Within the group the order no longer matters, so the JavaScript comparison only needs the time. Every period that opens is closed later, because when the last hire ends the count is back to 0, which is below `bikes`.

**Complexity.** $O(n \log n)$ for the sort and $O(n)$ for the walk, since each event is applied once.

**Edge cases.** With no hires, the answer is empty. A hire of zero length adds and removes a bike within one group, so it has no effect. With `bikes` set to 1, the answer is the merged busy periods, the same as `downtime` gives for the hires; that is a useful check. `bikes` must be at least 1: with 0 bikes the question has no sensible answer.

The same code answers "when were at least `k` ambulances on call-outs?" or "when was the car park full?" Grouping events by time is also the cure for touching pieces in any sweep that reports periods rather than a single number.

## Variations

**Closed intervals.** If the end is included, change the overlap test to `a.start <= b.end and b.start <= a.end`, and in a sweep put starts before ends at equal times. Merging closed integer intervals that are merely adjacent, such as seats 1 to 3 and seats 4 to 6, needs `start <= last end + 1`.

**Periods that cross midnight.** A night shift from 22:00 to 06:00 has an end smaller than its start. Either split it into `[22:00, 24:00)` and `[00:00, 06:00)`, or add 24 hours to the end and work on a timeline that runs past midnight. Splitting is simpler to get right for daily patterns; extending is better when shifts chain across days.

**Bookings that arrive one at a time.** If a booking system must answer "is this slot free?" as each request arrives, keep the bookings sorted by start and use binary search, from Chapter 6, Binary Search, to find the booking just before the new start and the one just after; only those two can clash. With a balanced tree or a sorted container, both the check and the insertion cost $O(\log n)$.

**The most bookings that fit.** Choosing the largest set of meetings that do not clash is a greedy problem, solved by sorting on end time; see Chapter 14, Greedy Choices. If each meeting has a value and you want the most valuable set, greed fails and dynamic programming over the meetings sorted by end time, from Chapter 13, Dynamic Programming, takes over.

**Total length covered.** Merge, then add `end - start` over the merged periods. On the outages from Problem 2, that is `4 + 4 + 3 = 11` hours of downtime, though the raw outages add up to 13.

## Common slips

- Not deciding whether touching intervals overlap, then using `<` in one place and `<=` in another.
- Sorting numbers in JavaScript without a comparison function, which sorts them as text.
- Forgetting `max` when extending a period, so a short interval inside a long one shrinks it.
- Sorting events with starts before ends at equal times, which over-counts rooms.
- Applying events one at a time in a sweep that reports periods, which splits a period at a moment where one hire hands over to another.
- Changing the caller's intervals while merging, by appending their lists and then editing them.
- Adding up lengths before merging, which counts overlaps twice.

## Explaining it in an interview

Begin with the edges: "I'll treat intervals as half-open, so a meeting ending at 10 doesn't clash with one starting at 10. Is that right for this problem?" Interviewers often leave this unstated on purpose to see whether you ask.

Then say why you sort: "Sorted by start, an interval can only interact with the most recent merged period, because everything earlier ended before that period began." For a counting question, describe the sweep in one sentence: "A start is +1 and an end is −1; the answer is the highest running count, with ends before starts at equal times."

State the cost plainly: "Sorting dominates, so $O(n \log n)$; the pass itself is linear." Then trace a five-interval example, making sure it includes one interval inside another and one pair that only touches; those are the two cases where code goes wrong.

### Follow-up questions

**Why is comparing neighbours enough to find a clash?** Sorted by start, if each interval ends no later than its successor starts, then by a chain of these inequalities it ends no later than every later interval starts. So any clash implies a clash between neighbours.

**The intervals arrive in a stream that is too big to sort. What now?** If they arrive in order of start, the scan works as they come, with $O(1)$ memory for merging. If not, and the times are whole numbers in a known range, difference marks from Chapter 4 avoid sorting. Otherwise, sort in chunks that fit in memory and merge the sorted chunks.

**How do you say which room each meeting gets?** Sort meetings by start and keep a min-heap of `(end time, room)` for rooms in use, plus a list of free rooms. Before each meeting, move every room whose end time has passed back to the free list, then give the meeting any free room, or a new one. That is $O(n \log n)$.

**What if the question is the busiest moment, not the number of rooms?** Record the time whenever the count sets a new maximum during the sweep. The busiest period runs from that time to the next event.

**How would you find the total time when at least two people are free, out of five?** A sweep over everyone's free periods, reporting periods where the count is at least 2, as in Problem 7, then add up their lengths.

## Try it

1. **Total time booked.** Given the hall's bookings, find the total number of hours during which the hall is in use.

   *Hint:* overlapping bookings must not be counted twice.

   *Solution:* merge with `downtime` and add up `end - start`. With `[[9, 12], [10, 11], [14, 16]]` the merged periods are `[9, 12]` and `[14, 16]`, so 5 hours, not 6.

2. **Gaps in the timetable.** Return every free period between the first booking's start and the last booking's end.

   *Hint:* merge first; the gaps lie between neighbours.

   *Solution:* for each pair of neighbouring merged periods, the gap is `[previous end, next start]`. Merged periods never touch, so every gap has a positive length.

3. **Can one person attend everything?** Given a list of meetings, decide whether a single person can attend all of them.

   *Hint:* that is the clash question.

   *Solution:* yes exactly when `first_clash` returns nothing. $O(n \log n)$.

4. **Remove a closure.** The council lifts a closure `[a, b)`. Remove that time from the sorted list of closures, splitting any closure that straddles it.

   *Hint:* Problem 3's three phases, with a subtraction instead of a union.

   *Solution:* copy closures that end at or before `a` or start at or after `b`. For each one that overlaps, keep `[start, a)` if `start < a` and `[b, end)` if `end > b`. A single closure can become two pieces.

5. **The busiest hour of the café.** Given each customer's arrival and departure, report the time when the most customers were present, and how many.

   *Hint:* the sweep, with a note of when the maximum is set.

   *Solution:* in `rooms_needed`, store the event's time whenever `in_use` exceeds `most`. Because ends come first at equal times, the time recorded is one at which that many customers really were present together.

## Summary

Intervals become simple once you settle the edges and sort. Decide whether the end is included; this book uses half-open `[start, end)`, so touching intervals do not overlap but do merge into one period of activity. Two intervals overlap exactly when each starts before the other ends, and their common part runs from the later start to the earlier end.

Sorted by start, a scan only ever compares an interval with the most recent result: neighbours for clashes, the last merged period for unions, three phases for an insertion. A sweep breaks intervals into start and end events, orders ends before starts at equal times, and keeps a count; its highest value is the number of rooms, and its crossings of a level are the periods when every bike is out, provided events at the same time are applied together. Two sorted lists are intersected with two indices in linear time.

Sorting dominates almost every interval problem, so $O(n \log n)$ is the usual answer, and the pass after it is linear.
