# 05. Intervals

Meetings, bookings and outages all have a start and an end. Problems about them become manageable once they are put in order, because then you only have to compare each one with what came just before.

An *interval* is a pair of numbers, a start and an end, standing for everything in between. Without order, checking a list of 2,000 room bookings for clashes means comparing every pair: about two million comparisons. Sorted by start time, the same check is 1,999 comparisons of neighbours, plus the sort, which costs roughly 22,000 steps. Nearly every interval problem has that shape: sort once, then make a single pass that only ever looks back at the most recent result.

There are two kinds of pass. A *scan* walks the intervals in order of start and keeps a running result, such as the merged period so far. A *sweep* forgets which interval is which, breaks each one into a start event and an end event, and walks the events in time order with a counter. This chapter works through both, after settling the question that causes most interval bugs: what happens at the edges.

There are nineteen problems. The first seven are the ones that turn up again and again in some disguise. The other twelve each change one thing: the key you sort by, the thing you count, what the sweep remembers, whether the bookings hold still while you look at them.

## How to read this chapter

You do not have to read it in one sitting, and it is not written for that. After Problem 2 most sections stand alone, and the few that lean on an earlier one name it.

| When | Read | About |
| --- | --- | --- |
| First time | As far as Problem 5, then exercises 1 to 5 | 25 minutes |
| Second time | Problems 6 and 7, the sections on proofs and sort keys, then Problems 8 to 13 | 35 minutes |
| Third time | Problems 14 to 19, the measurements, "Edges in real data", and the longer exercises | 35 minutes |
| The night before an interview | "Settle the edges first", the debugging clinic, "Which pattern is it?", and the mock interviews | 25 minutes |

If you have met intervals before and want to know whether the later part is worth your time, try this. A leisure centre's turnstile records when people come in and when they go out, but not who they are. What was the average length of a visit? If the answer is obvious to you, start at Problem 12. If it is not, Problem 9 has it in one line.

For the problems themselves, stop after the example, draw the intervals as bars on a scrap of paper, and decide two things before you read on: what to sort by, and what to remember as you go from left to right. Those two decisions are nearly the whole of every solution here. The code after them is short, and it is given in Python and JavaScript with the same behaviour unless the text says otherwise.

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
| "inside another", "already covered by" | Sort by start, longest first among equals |
| "the fewest moments that meet every one" | Scan, keeping the *common* part instead of the union |
| "the fewest that cover the whole of …" | Of those that can start now, take the one that lasts longest |
| "the highest, or the strictest, in force at each point" | Sweep with a heap instead of a counter |
| "requests arrive one at a time" | Keep the order, or the step graph, up to date between requests |

The times need not be times. Kilometres along a railway, pages of a book, seats in a row, frequencies in a radio band, addresses in a computer's memory: anything on a line with a beginning and an end will do. Problem 16 works in kilometres and Problem 19 in metres.

Two related questions live elsewhere. "Attend as many talks as possible" or "cancel the fewest to remove every clash" are greedy choices, covered in Chapter 14, Greedy Choices; they sort by *end*, not start. And when the times are small whole numbers, such as nights of a stay, the difference marks of Chapter 4, Running Totals, count how many intervals cover each point without sorting at all.

## Settle the edges first

Does a meeting that ends at 10 clash with one that starts at 10? Decide before writing any code. This chapter treats the end as open, so `[9, 10)` and `[10, 11)` do not overlap.

The notation `[9, 10)` is called *half-open*: the square bracket means 9 is included and the round one means 10 is not. It matches how people book things. A room booked from 9 to 10 is free for a meeting that starts at 10. A hotel stay from the 3rd to the 5th covers two nights, and the length of `[a, b)` is simply `b - a`. Most libraries, and Python's slices and `range`, use the same convention.

| Convention | Written | Covers | Length | `[9, 10]` and `[10, 11]` |
| --- | --- | --- | --- | --- |
| Half-open | `[a, b)` | from `a` up to but not including `b` | `b - a` | Touch, do not overlap |
| Closed | `[a, b]` | from `a` to `b`, both included | `b - a + 1` for whole numbers | Overlap at 10 |

Closed intervals suit whole units that are each used up: shelf positions 3 to 5 are three positions, and a booking of seats 10 to 12 clashes with one of seats 12 to 14. You can work with them directly, by changing comparisons and adding a 1 here and there, or you can turn them into half-open ones at the door: seats 10 to 12 become `[10, 13)`, and every algorithm in this chapter then applies as it stands. The second way puts the 1 in one place instead of six. It works for anything counted in whole units, including days. It does not work for a true closed interval on a continuous line, but those are rare outside geometry.

Two intervals overlap when each one starts before the other ends:

```text
a.start < b.end  and  b.start < a.end
```

The easiest way to trust this is to think about when they do *not* overlap. Either `a` ends before `b` starts, `a.end <= b.start`, or `b` ends before `a` starts, `b.end <= a.start`. Negate "one or the other" and you get the test above. It covers every case at once: partial overlap on either side, one inside the other, and identical intervals. There is no need for a list of special cases, and writing one is a common way to miss a case.

![An interval A from 4 to 10 compared with seven positions of B, each marked overlap or not](05-relations.svg)
<p align="center">Figure 1: The same two comparisons decide all seven cases; touching at an end is not an overlap</p>

The figure shows seven of the ways in which two intervals can stand to each other. If you also distinguish sharing a start, sharing an end, and which of the two comes first, there are thirteen, a list usually credited to James Allen's 1983 paper on reasoning about time. You will almost never need them. Being able to say "overlap is two comparisons, whatever the arrangement" is worth more than knowing their names.

The overlapping part, when there is one, is `[max(a.start, b.start), min(a.end, b.end))`. If that comes out empty or backwards, with start at or after end, there was no overlap. Problem 4 uses this directly.

Merging is a different question from overlapping. Two outages `[6, 8)` and `[8, 10)` do not overlap, but there is no moment between them when the service is up, so a report of downtime should show one period `[6, 10)`. That is why the merge in Problem 2 joins intervals when `start <= last end`, with `<=`, while the clash test uses `<`. Say which one you mean, and why, before you write either.

One question is left: what is an interval of no length, such as `[12, 12)`? By the definition it contains nothing at all, so it can clash with nothing. The two comparisons disagree. Put `[12, 12)` against `[9, 14)` and they say 12 < 14 and 9 < 12, an overlap. Both statements are defensible, since a one-moment event at noon does fall within the other. What matters is to notice that the overlap test assumes both intervals have some length. If empty ones can arrive, refuse them, drop them, or decide in so many words what they mean. In several problems below they are the input that breaks a program which passed every other test.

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

**Edge cases.** Zero or one booking cannot clash. Two identical bookings clash, since each starts before the other ends. A booking of zero length needs a decision, as the last section said: this code reports `[12, 12]` as a clash with `[9, 14]`, although it contains no moment at all. A hall has no use for such a booking, so the honest place to deal with it is where bookings are entered. In JavaScript, `sort()` without a comparison function sorts numbers as text, putting 10 before 9; the comparison function is not optional.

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

**Complexity.** One pass, $O(n)$ time, and $O(n)$ space for the new list. Copying is what costs linear time: finding where the new closure goes could be done with binary search in $O(\log n)$, but building the result still touches every entry. A structure that avoids copying, such as a balanced tree of periods, makes each insertion $O(\log n)$ plus the number of periods absorbed. That is worth having when there are thousands of closures and edits arrive all day, and not before.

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

**Edge cases.** If either list is empty, the result is empty. When both periods end at the same moment, the code moves the second index; the next comparison finds an empty common part and moves the first. That costs one extra step and nothing else. The test `start < end` is strict, so a shared instant like 15 is not reported. If the lists are sorted but not merged, for example if the first contains `[9, 11]` and `[10, 12]`, no common time is lost, but some of it is reported twice, in pieces that overlap. Run `downtime` on each list first.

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

**Other ways to count.** Two sorted lists, one of starts and one of ends, with an index in each, do the same job without building pairs: take the next start if it is strictly before the next end, otherwise the next end. A min-heap of end times, from Chapter 8, Heaps, also works: sort meetings by start, and for each one, pop every end time at or before its start, then push its own end. The heap's largest size is the answer. When you must also say *which* room each meeting gets, the sweep needs only a small addition, and Problem 12 makes it.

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

## Why the passes are right

Every pass in this chapter is fast because it forgets. The merge has seen a thousand outages and remembers one period; the sweep remembers a single number. So a proof has one job, which is to show that what was thrown away can never be needed again. The most convincing way to test such a proof is to remove one of its conditions and find the smallest input that then goes wrong.

### The merge: finished periods stay finished

Let the last period in the result be `[p, q)` and the next outage in order of start be `[s, e)`.

If `s <= q`, the outage touches the period. Since outages come in order of start, `p <= s`, so the two together run without a break from `p` to the later of `q` and `e`. The start of the period does not move and the end can only grow. If `s > q`, there is a real gap, from `q` to `s`. Everything still to come starts at `s` or later, so nothing will ever fill that gap, and `[p, q)` is finished for good.

The sort is used twice in those few lines: once to know that the start need not change, and once to know that a finished period stays finished. Each part of the program earns its place:

| Change to `downtime` | Smallest input that notices | It returns | It should return |
| --- | --- | --- | --- |
| Do not sort | `[3, 4]`, `[1, 2]` | `[3, 4]` | `[1, 2]`, `[3, 4]` |
| Take the new end without `max` | `[1, 4]`, `[2, 3]` | `[1, 3]` | `[1, 4]` |
| Join on `<` and not `<=` | `[1, 2]`, `[2, 3]` | `[1, 2]`, `[2, 3]` | `[1, 3]` |
| Sort by end | `[1, 4]`, `[2, 3]` | `[2, 4]` | `[1, 4]` |

The last row invites a patch: sort by end, and let the start move as well, taking the smaller of the two. That repairs the input in the table. It does not repair `[2, 3]`, `[5, 6]`, `[1, 7]`. In order of end, the first two open two periods with a gap between them, and then `[1, 7]` arrives and swallows both, although the program looks at the last one only. Sorted by end, an interval can reach back over any number of finished periods, so none of them was ever finished.

![Three outages in order of end time; the third one covers both periods that were already closed](05-wrong-order.svg)
<p align="center">Figure 5: In order of end, the third outage reaches back past the last period to one that had been closed; in order of start this cannot happen</p>

There is nothing sacred about starts, though. Hold the picture up to a mirror and read it from right to left: take the outages from the latest end to the earliest, keep the *smallest start*, and everything above is true again with the words exchanged. What matters is that you walk in one direction and sort by the edge you meet first.

### The sweep: two bounds that meet

Problem 5 argued that the highest count is both necessary, because that many meetings really are running together, and sufficient, because whenever a meeting starts there is a room to spare. The second half looks so natural that it is easy to miss how special it is.

Consider five sailors on a small ship. Each stands the same watch every day, and each must have a survival suit during the watch. A suit can be handed over when one watch ends and another begins, but every sailor wants the same suit every day. The watches are 0:00 to 6:00, 5:00 to 11:00, 10:00 to 16:00, 15:00 to 21:00, and 20:00 to 1:00. At no moment are more than two sailors on watch. Are two suits enough?

![Five watches drawn as arcs around a 24-hour clock, each overlapping the next](05-five-watches.svg)
<p align="center">Figure 6: Never more than two on watch, yet two suits cannot serve all five: going round the ring, the suits would have to alternate, and five is an odd number</p>

They are not. Neighbouring watches overlap, so the suits must alternate A, B, A, B round the clock, and the fifth sailor meets a B on one side and an A on the other. Three suits are needed although the highest count is two.

So where does the proof break? "Whenever a meeting starts, a room is free" assumes that every meeting it can clash with is running *at that moment*. On a line that is so, because the pass begins before anything has started. On a ring there is no such place to begin. Wherever you cut it, someone is already on watch, and the last sailor must fit with those at both ends of the day. In the language of Chapter 11, Graphs, draw a dot for each interval and join the dots that clash: for intervals on a line, the number of colours needed equals the size of the largest group that all clash together. For intervals on a ring, and for most other things that clash, it can be larger.

### Ties: counts that no clock ever showed

At 12:00 one guard hands over to another: `[9, 12)` and `[12, 15)`. The sweep takes the events one at a time, so between the two events its counter holds a number that was never true. With ends first it reads 0. With starts first it reads 2. In reality there was one guard at 11:59 and one at 12:00.

Ends first is the right order when you want the *highest* count, since the false reading is too low to matter. Ask for the *lowest* number of guards on duty between 9 and 15 and the same order gives 0, which is wrong, while starts first would be right. There is no order that is safe for every question. What is always safe is Problem 7's method: apply every event at one time, and only then look at the counter. If you take one habit from this chapter into code that other people will change later, take that one.

### Finding the argument yourself

For a new problem, answer three questions in writing. What do I keep as I go? What have I just thrown away? Why can nothing that starts later need it? If the third answer contains the words "because later intervals start later", you have the right sort order and very likely the right algorithm. If you find yourself adding "unless", try the sort key from the next section that removes it.

## Which key to sort by

"Sort by start" is a good first guess, and for about half of the problems in this chapter it is not the whole answer.

| Question | Order | Because |
| --- | --- | --- |
| Merge, find a clash, find a gap | Start | What has ended before this one starts is finished with |
| Which of these lie inside another? | Start; among equal starts, the longest first | Anything that could contain this one has been seen |
| The most bookings that do not clash | End | The one that ends first leaves the most room (Chapter 14) |
| How many at once? | All starts and ends together | Only the changes matter |
| The fewest that cover a stretch | Start, then choose by end | Two jobs, two keys |
| The strictest rule in force at each point | Start, then choose by strictness | Two jobs, two keys |
| The most valuable set that does not clash | End, with a table | What came before is "the first so many" (Chapter 13) |

The rows with two keys deserve a closer look, because they explain a whole family of solutions. One key decides *when an interval enters* the picture, and that is nearly always its start: it cannot matter before then. The other decides *which one you want* among those that have entered: the one that lasts longest, the strictest, the shortest. If nothing that has entered ever stops being available, a single variable holding the best so far is enough, and Problem 11 works that way. If intervals leave again, the best one may leave and you need the next best, so the variable becomes a heap, as in Problem 16. Asking "can the best one leave?" tells you which of the two to write.

Ties need a sentence as well. In a merge, equal starts may come in any order, since `max` sorts out the ends. In a test for containment they may not, as the next problem shows. In a sweep the order of equal times is a decision about edges and not a detail of sorting. When you write the comparison, say which case you are in: "ties in any order, because the end is handled by `max`" takes four seconds and answers a question that the interviewer was about to ask.

## Problem 8: Watering shifts that add nothing

Volunteers water the young trees in a community orchard. Each has signed up for one unbroken shift, and the printed rota has become too long to read. A shift that lies entirely inside somebody else's adds nothing to it. Remove those, and keep one of any that are identical.

With shifts `[[8, 12], [9, 11], [8, 10], [13, 17], [15, 17], [16, 19]]`, three remain: `[[8, 12], [13, 17], [16, 19]]`.

**The slow way.** Check every shift against every other: $O(n^2)$.

**A version that looks right.** Sort the shifts, walk through them, and keep a shift only if it ends later than everything before it. The reasoning is sound: every earlier shift in the order starts no later than this one, so this one lies inside an earlier shift exactly when it also ends no later.

```text
furthest = -infinity
for start, end in sorted(shifts):
    if end > furthest: keep it; furthest = end
```

On the example this keeps four shifts. The first two in sorted order are `[8, 10]` and `[8, 12]`, because Python sorts pairs by their second item when the first items are equal. `[8, 10]` arrives first, is compared with nothing, and is kept, and then the shift that contains it goes by. The smallest failing input has two shifts, `[1, 3]` and `[1, 5]`.

The sentence "every shift that could contain this one has already been seen" is false when two shifts start together and the longer one comes second. So among equal starts, put the longest first. Then it is true, and the walk is right as it stands.

| Shift, in order | Furthest end so far | Ends later? | Kept |
| --- | --- | --- | --- |
| `[8, 12]` | none | Yes | `[8, 12]` |
| `[8, 10]` | 12 | No | |
| `[9, 11]` | 12 | No | |
| `[13, 17]` | 12 | Yes | `[13, 17]` |
| `[15, 17]` | 17 | No: equal is not later | |
| `[16, 19]` | 17 | Yes | `[16, 19]` |

### Python
```python
def needed_shifts(shifts):
    kept = []
    furthest = float("-inf")
    for start, end in sorted(shifts, key=lambda shift: (shift[0], -shift[1])):
        if end > furthest:
            kept.append([start, end])
            furthest = end
    return kept
```

### JavaScript
```javascript
function neededShifts(shifts) {
  const kept = [];
  let furthest = -Infinity;
  for (const [start, end] of [...shifts].sort((a, b) => a[0] - b[0] || b[1] - a[1])) {
    if (end > furthest) {
      kept.push([start, end]);
      furthest = end;
    }
  }
  return kept;
}
```

In JavaScript the same mistake hides better. A comparison on starts alone, `(a, b) => a[0] - b[0]`, leaves shifts with equal starts in the order in which they were given, since the sort is stable. So the program is right or wrong depending on who signed up first, and a test with one fixed list may never notice.

**Complexity.** $O(n \log n)$ for the sort and one comparison for each shift after it.

**Edge cases.** Of two identical shifts the second does not end later, so one is kept. Touching shifts are never inside each other. An empty list stays empty.

**What the result is good for.** Look at the three that remain: the starts rise, and so do the ends. That is always so. If a later start came with an earlier end, the shift would lie inside its predecessor and would have been removed. A list that is sorted in both ways at once is a pleasant thing to own, because you can use binary search on either edge. Dropping contained intervals is a common first step for that reason.

**What it does not do.** A shift from 9 to 15 lies inside `[8, 12]` and `[11, 17]` taken *together*, but in neither of them alone, so it stays. Whether it is needed is a different question, about covering, and Problem 11 answers it.

## Problem 9: How many skaters on the ice?

The turnstile of an ice rink writes one list of the minutes at which someone came in and another of the minutes at which someone went out. It does not know who anybody is. The rink's insurer sends a list of moments and wants to know how many people were on the ice at each.

In: 0, 5, 5, 12, 20, 31. Out: 9, 14, 26, 30, 40, 44. For the moments 5, 9, 13, 30 and 50 the answers are 3, 2, 3, 1 and 0. A person who comes in at minute 5 is on the ice at minute 5, and one who leaves at minute 9 is not there at minute 9.

At first this seems to lack the very thing the chapter is about. Where are the intervals? Someone came in at 0, but did they leave at 9 or at 44?

It does not matter. At minute 30, everyone who had come in by then is either still there or has left, so the number present is *how many had come in* minus *how many had gone out*. Nobody needs to be matched with anybody.

| Moment | In by then | Out by then | On the ice |
| --- | --- | --- | --- |
| 5 | 3 | 0 | 3 |
| 9 | 3 | 1 | 2 |
| 13 | 4 | 1 | 3 |
| 30 | 5 | 4 | 1 |
| 50 | 6 | 6 | 0 |

"By then" includes the moment itself, on both sides, and that is the half-open rule once more. Both counts come from binary search in a sorted list, Chapter 6: the position after the last value that is not larger than the moment.

![Two staircases rising with time, one for people coming in and one for people going out; the gap between them is the number on the ice](05-two-counts.svg)
<p align="center">Figure 7: The height between the staircases is the number of people present; the area between them is the total time everyone spent on the ice</p>

### Python
```python
import bisect


def on_the_ice(entries, exits, moments):
    came, left = sorted(entries), sorted(exits)
    return [
        bisect.bisect_right(came, moment) - bisect.bisect_right(left, moment)
        for moment in moments
    ]
```

### JavaScript
```javascript
function countAtMost(ordered, limit) {
  let low = 0;
  let high = ordered.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (ordered[middle] <= limit) low = middle + 1;
    else high = middle;
  }
  return low;
}

function onTheIce(entries, exits, moments) {
  const came = [...entries].sort((a, b) => a - b);
  const left = [...exits].sort((a, b) => a - b);
  return moments.map((moment) => countAtMost(came, moment) - countAtMost(left, moment));
}
```

**Complexity.** Sorting $n$ entries and exits costs $O(n \log n)$, and each of the $q$ moments costs two binary searches: $O((n + q) \log n)$ in all. The sweep of Problem 5 would answer the same questions if you mixed the moments in among the events. Binary search is better when the moments arrive later, one at a time.

**The average visit, for nothing.** Look at the area between the two staircases. One person on the ice for one minute adds one unit to it, so the area is the total skating time. Adding up everybody's end minus everybody's start is the same as adding all the ends and subtracting all the starts, in any pairing whatever:

$$(9 + 14 + 26 + 30 + 40 + 44) - (0 + 5 + 5 + 12 + 20 + 31) = 163 - 73 = 90$$

Ninety minutes for six visits is 15 minutes each, and the turnstile never knew a name. That is the answer to the question at the start of the chapter.

The *longest* visit is another matter. Depending on who is matched with whom, it is anything from 21 to 44 minutes. It pays to know which facts survive the loss of the pairing. Counts and totals do. Anything about one particular person does not.

**Edge cases.** With no records, every answer is 0. If the rink was not empty when the log began, all the answers are too low by the same amount, and at some moment the count may go below zero. That makes a cheap check on the data: at every moment, at least as many must have come in as have gone out. If the check fails, either the log is missing entries or the two clocks disagree.

**Follow-up: during a stretch of time.** How many people were on the ice for at least part of the time from `a` up to `b`? Everyone, except those who had left by `a` and those who came in at `b` or later. That is the number who came in *before* `b`, minus the number who had gone out *by* `a`. One comparison is strict and the other is not, for the same reason as in the overlap test. From 10 to 20 it gives 4 − 1 = 3.

## Problem 10: The fewest announcements

A bird observatory holds an open day. Every visitor must hear the safety announcement at least once while on the site. The announcement takes no time worth counting, and the person who makes it would like to do so as seldom as possible. Given each visitor's stay, how few announcements are enough, and when?

With stays `[[1, 5], [2, 4], [3, 8], [6, 9], [7, 10], [9, 12]]` three are enough: one at some moment from 3 up to 4, one from 7 up to 9, and one from 9 up to 12.

**A tempting rule.** Make an announcement when the site is fullest, forget everybody who heard it, and repeat. For the stays `[0, 2]`, `[1, 3]`, `[1, 3]`, `[2, 4]`, `[2, 5]` and `[3, 5]` the site is fullest at 2, when four people are there. That leaves the visitor who left at 2 and the one who arrives at 3, who need an announcement each. Three in all. But announcements at 1 and at 3 reach everyone. The busiest moment is a fine thing for whoever is selling tea, and has nothing to do with this question.

**The insight.** Think of the first visitor to leave. Somebody has to make an announcement before then. Which moment is best? As late as possible, since nobody has left yet and later moments reach more arrivals.

You could code that directly, sorting by end, in the manner of the most-talks problem of Chapter 14. There is another way to see it, which needs almost no new code. Take the merge from Problem 2 and turn it inside out. A merge keeps the *union* of the intervals in the current group. Keep the part they all have *in common* instead. While the next stay begins before that common part closes, one announcement can serve the whole group, and the common part shrinks. When a stay begins too late, the group is complete and a new one starts.

| | Merge, Problem 2 | Common part, this problem |
| --- | --- | --- |
| Question it answers | Is *anybody* there? | Is *everybody* there? |
| Start of the group | The first start | The latest start |
| End of the group | The latest end, `max` | The earliest end, `min` |
| The next one joins if | It starts by the latest end | It starts before the earliest end |

| Stay | Common part before | Begins in time? | Common part after |
| --- | --- | --- | --- |
| `[1, 5]` | none | | `[1, 5]` |
| `[2, 4]` | `[1, 5]` | 2 < 5 | `[2, 4]` |
| `[3, 8]` | `[2, 4]` | 3 < 4 | `[3, 4]` |
| `[6, 9]` | `[3, 4]` | No | `[6, 9]`, new |
| `[7, 10]` | `[6, 9]` | 7 < 9 | `[7, 9]` |
| `[9, 12]` | `[7, 9]` | No: 9 is not before 9 | `[9, 12]`, new |

![Six stays as bars, with three shaded windows, each crossing every bar of its group](05-announcements.svg)
<p align="center">Figure 8: Each shaded window lies inside every stay of its group; the three outlined stays share no moment, so fewer than three announcements cannot work</p>

### Python
```python
def fewest_announcements(stays):
    windows = []
    for start, end in sorted(stays):
        if windows and start < windows[-1][1]:
            windows[-1] = [start, min(windows[-1][1], end)]
        else:
            windows.append([start, end])
    return windows
```

### JavaScript
```javascript
function fewestAnnouncements(stays) {
  const windows = [];
  for (const [start, end] of [...stays].sort((a, b) => a[0] - b[0])) {
    const last = windows[windows.length - 1];
    if (last && start < last[1]) windows[windows.length - 1] = [start, Math.min(last[1], end)];
    else windows.push([start, end]);
  }
  return windows;
}
```

**Why no smaller number will do.** For each group, take the visitor who set its closing time: here `[2, 4]`, `[6, 9]` and `[9, 12]`. A new group is opened only by a stay that begins at or after the closing time of the last one, and everyone in the new group begins at least as late as that. So these visitors were never on the site at the same moment, two by two, and one announcement can reach at most one of them. Three such visitors need three announcements, and three is what we have. A solution and an obstacle of the same size prove each other right.

This makes a neat pair with Problem 5. There, the largest group of meetings that all overlap equals the smallest number of rooms. Here, the largest set of stays that never overlap equals the smallest number of moments. And the largest set that never overlaps is what the most-talks problem of Chapter 14 computes, so the two programs, written for different questions, must always return the same number. That is a test worth keeping.

**Complexity.** $O(n \log n)$ time for the sort, $O(n)$ for the pass and the output.

**Edge cases.** No visitors, no announcements. Two visitors with identical stays share a window. A visitor who arrives as another leaves needs a second announcement, because `[2, 4)` and `[4, 6)` have no moment in common. If your setting says otherwise, change `<` to `<=` and say so.

**Follow-up: the announcement takes `L` minutes,** and must be heard from beginning to end. Now a group needs a common part at least `L` long, so the next stay joins only if its start plus `L` is no later than the group's earliest end. A visitor who stays for less than `L` can never be served and should be reported before you begin.

## Problem 11: The night watch on the museum ship

An old sailing ship, now a museum, must have someone aboard from eight in the evening until eight in the morning. Volunteers have offered the hours they could do. The coordinator wants to ask as few of them as possible. One may take over from another at the moment the first leaves.

Count hours past midnight as 25, 26 and so on, so the watch runs from 20 to 32. The offers are `[19, 23]`, `[20, 25]`, `[22, 26]`, `[23, 28]`, `[24, 27]`, `[25, 30]`, `[29, 33]` and `[27, 31]`. Three volunteers are enough: `[20, 25]`, `[25, 30]` and `[29, 33]`.

And if the offers leave a hole, the coordinator does not want to hear "impossible". She wants to know which hours to telephone about.

**The slow way.** Try every subset of the offers: $2^n$, which is 256 here and hopeless at 40.

**The insight.** Someone must be aboard at 20. Only offers that start by 20 can help with that, and one of them must be chosen. Which? They all do the same job at 20, and they differ in one respect that matters, which is how long they last. Take the one that ends latest. If a plan uses another, swap this one in: the ship is guarded for at least as long and with no more people.

Now the ship is guarded up to 25, and the problem is the same again with 25 in place of 20.

| Guarded until | Offers that can now be used | The latest end | Chosen |
| --- | --- | --- | --- |
| 20 | `[19, 23]`, `[20, 25]` | 25 | `[20, 25]` |
| 25 | also `[22, 26]`, `[23, 28]`, `[24, 27]`, `[25, 30]` | 30 | `[25, 30]` |
| 30 | also `[27, 31]`, `[29, 33]` | 33 | `[29, 33]` |

This is the first problem here with two keys. The start decides when an offer can be used, and the end decides which one you want. An offer that was usable at 20 is still usable at 25 in the sense that it starts early enough, so nothing ever has to be removed from the candidates. One variable, `best`, is enough. If even the best of them ends no later than the ship is already guarded, no offer reaches past this moment, and there is the hole.

![Eight offers as bars against the hours of the night, with the three chosen ones joined end to end](05-night-watch.svg)
<p align="center">Figure 9: At each handover, of all the offers that have begun, the one that lasts longest is taken; the dashed lines are the moments at which a choice was made</p>

### Python
```python
def fewest_watches(offers, begin, finish):
    ordered = sorted(offers)
    chosen = []
    covered = begin
    i = 0
    best = None
    while covered < finish:
        while i < len(ordered) and ordered[i][0] <= covered:
            if best is None or ordered[i][1] > best[1]:
                best = ordered[i]
            i += 1
        if best is None or best[1] <= covered:
            next_start = ordered[i][0] if i < len(ordered) else finish
            return chosen, [covered, min(next_start, finish)]
        chosen.append(list(best))
        covered = best[1]
    return chosen, None
```

### JavaScript
```javascript
function fewestWatches(offers, begin, finish) {
  const ordered = [...offers].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const chosen = [];
  let covered = begin;
  let i = 0;
  let best = null;
  while (covered < finish) {
    while (i < ordered.length && ordered[i][0] <= covered) {
      if (best === null || ordered[i][1] > best[1]) best = ordered[i];
      i++;
    }
    if (best === null || best[1] <= covered) {
      const nextStart = i < ordered.length ? ordered[i][0] : finish;
      return [chosen, [covered, Math.min(nextStart, finish)]];
    }
    chosen.push([...best]);
    covered = best[1];
  }
  return [chosen, null];
}
```

The function returns two things: the offers chosen, and the first gap, or nothing in its place if the night is covered. If the volunteers for `[25, 30]` and `[27, 31]` drop out, it returns `[20, 25]`, `[23, 28]` and the gap `[28, 29]`, and one telephone call about one hour will do.

**A rule that sounds the same and is not.** "Take the longest offer that can start now" fails for a watch from 20 to 30 with offers `[10, 22]`, `[19, 27]` and `[27, 32]`. The first is the longest by far, and most of it is over before the watch begins. It leads to three people where two will do. Hours before the point you have reached are worth nothing.

**Complexity.** $O(n \log n)$ for the sort. The two loops look nested, but `i` only moves forward, so the walk is $O(n)$.

**Edge cases.** With no offers, the gap is the whole watch, `[20, 32]`. An offer that spans the whole night is chosen alone. A watch of no length needs nobody. Offers that end exactly where the ship is already guarded do not help, which is why the test for a hole is `<=` and not `<`; with `<` the loop would choose such an offer for ever and never move.

**Follow-ups.** *Handovers must overlap by a quarter of an hour.* Then after the first choice, an offer can be used only if it starts at least 15 minutes before the guarded time runs out. Nothing else changes. *The volunteers are paid, and all ask for different amounts.* Now the one that lasts longest may be too dear, and the swap argument is lost. Draw a dot for each hour, an arrow for each offer from its start to its end with its price, and a free arrow from each hour back to the one before. The cheapest route from 20 to 32 is the answer, by the methods of Chapter 11, Graphs. The free arrows backwards say that an offer may start earlier than you need it.

## Problem 12: A bay for every coach

A coach station knows when each of the day's coaches arrives and leaves. Problem 5 says how many bays are needed. The drivers would like to know *which* bay to drive to.

The coaches, in minutes from the opening, stand at the station during `[0, 50]`, `[10, 25]`, `[20, 60]`, `[25, 45]`, `[45, 70]` and `[50, 80]`. Three bays are enough, and one way to use them is 0, 1, 2, 1, 1, 0.

The usual answer keeps a heap of the times at which the bays become free. It works, and Chapter 8 has a problem about ovens that needs one. Here there is a shorter way. The sweep already visits every arrival and every departure in time order, so it does not have to ask "which bay is free first?" It is told, at the moment it happens. Keep a pile of empty bays. On a departure, put the coach's bay on the pile. On an arrival, take one from the pile, or open a new one if the pile is empty.

For that the events must carry a name as well as a time, so that a departure knows which bay it is giving back.

| Time | Event | Pile before | What happens |
| --- | --- | --- | --- |
| 0 | coach 0 arrives | | opens bay 0 |
| 10 | coach 1 arrives | | opens bay 1 |
| 20 | coach 2 arrives | | opens bay 2 |
| 25 | coach 1 leaves | | bay 1 goes on the pile |
| 25 | coach 3 arrives | 1 | takes bay 1 |
| 45 | coach 3 leaves | | bay 1 goes on the pile |
| 45 | coach 4 arrives | 1 | takes bay 1 |
| 50 | coach 0 leaves | | bay 0 goes on the pile |
| 50 | coach 5 arrives | 0 | takes bay 0 |

The remaining departures only add to the pile.

![Three lanes, one for each bay, with the coaches laid out along a time axis](05-bays.svg)
<p align="center">Figure 10: The same six coaches in their bays; a new lane is opened only when every open one is occupied</p>

### Python
```python
def coach_bays(stays):
    events = []
    for coach, (arrive, leave) in enumerate(stays):
        if arrive < leave:
            events.append((arrive, 1, coach))
            events.append((leave, 0, coach))
    events.sort()
    bays = [None] * len(stays)
    empty = []
    opened = 0
    for _, arriving, coach in events:
        if not arriving:
            empty.append(bays[coach])
        elif empty:
            bays[coach] = empty.pop()
        else:
            bays[coach] = opened
            opened += 1
    return bays
```

### JavaScript
```javascript
function coachBays(stays) {
  const events = [];
  stays.forEach(([arrive, leave], coach) => {
    if (arrive < leave) events.push([arrive, 1, coach], [leave, 0, coach]);
  });
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  const bays = new Array(stays.length).fill(null);
  const empty = [];
  let opened = 0;
  for (const [, arriving, coach] of events) {
    if (!arriving) empty.push(bays[coach]);
    else bays[coach] = empty.length ? empty.pop() : opened++;
  }
  return bays;
}
```

A new bay is opened only when the pile is empty, that is, when every bay opened so far has a coach in it. So the last bay to be opened was opened at a moment when all the others were full, and that many coaches really were there together. No plan can do with fewer.

**The trap.** Why does the code test `arrive < leave`? Suppose a coach is listed as `[30, 30]`, a mistake in the timetable or a stop that was cancelled. Departures come before arrivals at equal times, so its departure is handled *first*, and it gives back a bay it was never given: `None` goes on the pile, or `null` in JavaScript. Usually its own arrival takes the `None` back a moment later and nobody notices. But with `[30, 40]` and `[30, 30]`, in that order, the real coach arrives first and is told to go to bay `None`, while the cancelled one takes bay 0 and keeps it for the rest of the day. Neither language raises an error. The count in Problem 5 survived such an interval, since −1 and then +1 leave no trace in a maximum. A pile of names does not survive it. When you extend a sweep from numbers to names, ask again what every edge case does.

**Complexity.** $O(n \log n)$ for the sort, and $O(1)$ for each event.

**Follow-ups.** *A bay must stay empty for five minutes between coaches.* Add 5 to every departure before you start; the times in the output are unaffected, because the function returns only bays. In the example this raises the number of bays to four. *Use the lowest free number.* Then the pile becomes a heap ordered by number, and each event costs $O(\log n)$. *There are only two bays, and some coaches must be sent elsewhere.* That is a choice about whom to turn away. To turn away as few as possible, take the coaches in order of arrival, and whenever there is one too many, send away the one that would stay longest. The reason is the one from the night watch, seen from the other side: whoever leaves soonest is in the way least.

## Problem 13: One sweep for any rule

The parish archive can be opened only by its keyholders, who come and go as they please. Ana is there during `[9, 12]` and `[14, 17]`, Bo during `[10, 15]`, and Cy during `[8, 11]` and `[16, 18]`. The archive's day runs from 8 to 18, and people keep asking different questions about it.

- The oldest registers may be handled only while Ana and Bo are both present. When is that?
- When is Ana there without Bo?
- Moving the large map takes two people. When are at least two of the three present?
- When is nobody there?

You could write a function for each. The first is Problem 4. The second is a subtraction, with pieces that split in two. The third needs a sweep with a level, as in Problem 7. The fourth is a hunt for gaps with special care at both ends of the day. That makes four functions, each with its own way of being wrong at the edges.

**The insight.** Between two neighbouring events nothing changes. So cut the day at every start and every end. Within one piece each person is either present throughout or absent throughout, and any question about who is present has one answer for the whole piece. A question of this kind is a function from "who is here" to true or false, and the sweep does not need to know what it says.

| Piece | Ana | Bo | Cy | Both Ana and Bo | Ana without Bo | At least two |
| --- | --- | --- | --- | --- | --- | --- |
| 8 to 9 | | | here | | | |
| 9 to 10 | here | | here | | yes | yes |
| 10 to 11 | here | here | here | yes | | yes |
| 11 to 12 | here | here | | yes | | yes |
| 12 to 14 | | here | | | | |
| 14 to 15 | here | here | | yes | | yes |
| 15 to 16 | here | | | | yes | |
| 16 to 17 | here | | here | | yes | yes |
| 17 to 18 | | | here | | | |

Joining neighbouring pieces with a "yes" gives the answers: both during `[10, 12]` and `[14, 15]`, Ana without Bo during `[9, 10]` and `[15, 17]`, two or more during `[9, 12]`, `[14, 15]` and `[16, 17]`, and nobody never.

![Three lanes of presence above four lanes of answers, all cut by the same vertical lines](05-rules.svg)
<p align="center">Figure 11: The dotted lines are the only moments at which any answer can change; each rule reads one column at a time</p>

### Python
```python
def when_rule_holds(calendars, rule, begin, finish):
    events = []
    for who, periods in enumerate(calendars):
        for start, end in periods:
            events.append((start, who, 1))
            events.append((end, who, -1))
    events.sort()
    moments = sorted({begin, finish, *(time for time, _, _ in events if begin < time < finish)})
    open_periods = [0] * len(calendars)
    found = []
    since = None
    i = 0
    for moment in moments:
        while i < len(events) and events[i][0] <= moment:
            open_periods[events[i][1]] += events[i][2]
            i += 1
        holds = moment < finish and rule([count > 0 for count in open_periods])
        if holds and since is None:
            since = moment
        elif not holds and since is not None:
            found.append([since, moment])
            since = None
    return found
```

### JavaScript
```javascript
function whenRuleHolds(calendars, rule, begin, finish) {
  const events = calendars.flatMap((periods, who) =>
    periods.flatMap(([start, end]) => [[start, who, 1], [end, who, -1]]));
  events.sort((a, b) => a[0] - b[0]);
  const inside = events.map((event) => event[0]).filter((time) => begin < time && time < finish);
  const moments = [...new Set([begin, ...inside, finish])];
  const openPeriods = new Array(calendars.length).fill(0);
  const found = [];
  let since = null;
  let i = 0;
  for (const moment of moments) {
    while (i < events.length && events[i][0] <= moment) {
      openPeriods[events[i][1]] += events[i][2];
      i++;
    }
    const holds = moment < finish && rule(openPeriods.map((count) => count > 0));
    if (holds && since === null) since = moment;
    else if (!holds && since !== null) {
      found.push([since, moment]);
      since = null;
    }
  }
  return found;
}
```

The three questions are then `lambda p: p[0] and p[1]`, `lambda p: p[0] and not p[1]` and `lambda p: sum(p) >= 2`, and the fourth is `lambda p: not any(p)`. The function passed in sees a list of true and false, one for each person, and may do with it whatever it likes. "Ana or Cy, but only when Bo is away" costs one more line.

Several details are worth a look. `begin` and `finish` are put among the moments, so a rule that holds when the day opens starts there, and one that still holds at the end is closed there. Without them, "nobody" would run from the beginning of time. All the events up to and including a moment are applied before the rule is asked, which is Problem 7's grouping. And each person's presence is a *count*, tested with `> 0`, so that one person's periods may overlap one another without being merged first.

**Complexity.** With $n$ periods and $k$ people the sort costs $O(n \log n)$, and the rule is asked at most $2n + 1$ times about $k$ people, so $O(nk)$ more. If $k$ is large and the rule needs only the number present, pass on a running count and drop the list.

**Edge cases.** A person with no periods is always absent. Periods that begin before the day or end after it are cut to fit, because the moments outside are never visited. An empty day gives an empty answer.

**When not to use it.** For a plain intersection of two sorted lists, Problem 4 is faster, needs no sort, and is what an interviewer expects. This function earns its place on the second question, when somebody says "and now the times when exactly one of them is there".

## Problem 14: The shifts behind the numbers

So far we have been given intervals and asked for counts. Turn it round. A swimming pool's manager knows how many lifeguards must be at the poolside in each hour of the day: 2, 3, 3, 1, 0, 2, 4, 2. Every lifeguard works one shift without a break, of any length. How few shifts are enough to give exactly these numbers, and what are they?

**First guess.** The largest number is 4, so four lifeguards will do. But hour 4 needs nobody, and a shift has no breaks, so whoever works before it cannot be among those who work after it. For needs of 2, 0, 2 the answer is four shifts, not two.

**The insight.** Look at the change from each hour to the next. When the need goes up by 2, at least two people must begin at that moment, whatever else happens. No two of these beginnings belong to the same shift, since a shift begins once. So the number of shifts is at least the sum of all the rises, and before the day opens the need is 0:

$$2 + 1 + 0 + 0 + 0 + 2 + 2 + 0 = 7$$

And seven is enough. Begin exactly as many as the rise asks for, and when the need falls, send that many home.

This is the sweep of Problem 5 run backwards. There, the starts and ends were known and the counts came out. Here the counts are known, and their rises and falls *are* the starts and ends. One thing is not determined: when somebody must go home, who goes? As at the ice rink, the counts do not care. The people do. Send home the one who has been there longest and nobody's shift grows out of proportion; send home the latest arrival and those who began in the morning stay all day.

| Rule | The seven shifts | Longest |
| --- | --- | --- |
| First in, first out | `[0, 3]` `[0, 3]` `[1, 4]` `[5, 7]` `[5, 7]` `[6, 8]` `[6, 8]` | 3 hours |
| Last in, first out | `[1, 3]` `[0, 3]` `[0, 4]` `[6, 7]` `[6, 7]` `[5, 8]` `[5, 8]` | 4 hours |

![Two sets of seven shifts drawn as bars above the hours, with their lengths written on them](05-rota.svg)
<p align="center">Figure 12: Both sets put the same number of people at the poolside in every hour; the first rule keeps the shifts alike, and the second has one of four hours and two of one</p>

### Python
```python
from collections import deque


def shifts_behind(needed):
    shifts = []
    at_work = deque()                      # the hours at which present shifts began
    for hour, people in enumerate([*needed, 0]):
        while len(at_work) > people:
            shifts.append([at_work.popleft(), hour])
        while len(at_work) < people:
            at_work.append(hour)
    return shifts
```

### JavaScript
```javascript
function shiftsBehind(needed) {
  const shifts = [];
  const began = []; // the hour at which each shift began, in order
  let gone = 0; // how many of them have ended
  [...needed, 0].forEach((people, hour) => {
    while (began.length - gone > people) shifts.push([began[gone++], hour]);
    while (began.length - gone < people) began.push(hour);
  });
  return shifts;
}
```

The listing appends a final 0, so that everybody still at work after the last hour is sent home by the same line of code. Without it you would need a second loop after the first, and forgetting that loop is a classic slip.

**Why first in, first out gives the fairest shifts.** With the fewest shifts, the starts are fixed by the rises and the ends by the falls, and only the matching is free. Suppose an earlier starter leaves later than a later starter. Exchange their ends. The longer of the two shifts was the one that began first and ended last, and both new shifts are shorter than that. Keep exchanging until nobody overtakes, and the longest shift has never grown. What you are left with is first in, first out.

**Complexity.** One step for each hour and one for each shift: $O(h + s)$. The slow way peels off the needs layer by layer, one row of blocks at a time, and costs $O(h)$ for every layer.

**Edge cases.** No hours, or all zeros, need no shifts. A constant need of 3 all day is three shifts of full length. If only the *number* is wanted, one line does it: the sum of `max(0, now - before)`.

**Follow-up: nobody may work more than `m` hours.** Exact numbers may then need many short shifts, so managers usually accept too many at the poolside rather than too few. With that allowed, go through the hours in order, and whenever some hour is short, begin as many shifts as are missing, each lasting the full `m` hours. Starting one earlier would waste its first hour, and the argument is the night watch's: at the first hour that is short, something must begin by then, and what begins latest lasts longest. For the needs above and `m = 2` that takes 9 shifts.

## Problem 15: The driest hour for a walk

A walking guide has a radar forecast: the periods, in minutes after eight o'clock, when it will rain at the start of the path. They come from several models, overlap, and are in no order: `[[30, 50], [40, 70], [100, 110], [150, 200], [160, 180]]`. Two questions come in all day.

1. If a walk runs from minute `a` to minute `b`, how many minutes of rain will it get?
2. A walk takes 60 minutes and must fit between 0 and 240. When should it start to get the least rain?

**The first question** needs the length of the overlap between one window and many periods. Merge the forecast first, or rain that two models agree on will be counted twice: `[30, 70]`, `[100, 110]`, `[150, 200]`. Then one pass over the periods adds up `min(end, b) - max(start, a)` where that is positive. That costs $O(n)$ for each question.

Chapter 4 does better with a list that does not change. Let `rain_before(t)` be the minutes of rain from the beginning up to the moment `t`. Then the rain in any window is a subtraction, `rain_before(b) - rain_before(a)`. To find `rain_before(t)`, count the periods that have begun by `t`, look up their total length in a table of running totals, and take off the part of the last one that lies after `t`. Only the last one can be unfinished, because the periods are merged. This is a running total over a continuous line instead of a list, and it costs one binary search.

For a walk from 60 to 160: by 160 three periods have begun, with a total of 100 minutes, and 40 minutes of the last one are still to come, so 60. By 60 one has begun, 40 minutes long, with 10 to come, so 30. The walk gets 60 − 30 = 30 minutes of rain.

**The second question** has infinitely many answers to choose from, if you allow fractions of a minute. How many starts need checking?

**The insight.** Slide the walk slowly to the right and watch the rain. Two things happen at once. New minutes come in at the walk's end, and old ones go out at its start. So the total rises while it is raining at the end and dry at the start, falls while it is dry at the end and raining at the start, and otherwise stays level. A lowest point is a place where a fall is over, or a rise begins. Exactly two things can bring that about: the *start* of the walk reaches the end of a shower, so that no more rain is being left behind, or the *end* of the walk reaches the beginning of a shower. Add the two ends of the day, and there are at most $2n + 2$ starts to check, however fine the clock.

![A curve of the rain during a walk against its starting minute, made of straight pieces, with the candidate starts marked](05-rain-curve.svg)
<p align="center">Figure 13: Above, the showers; below, the rain on a 60-minute walk for every possible start. The marked starts are the only ones the program tries, and every lowest point is among them</p>

| Start | Why it is a candidate | Rain |
| --- | --- | --- |
| 0 | The day opens | 30 |
| 40 | Ends as the shower at 100 begins | 30 |
| 70 | Starts as the first shower ends | 10 |
| 90 | Ends as the shower at 150 begins | 10 |
| 110 | Starts as the second shower ends | 20 |
| 180 | The latest possible start | 20 |

The starts from 70 to 90 are all equally good, at 10 minutes, and the earliest is reported.

### Python
```python
def shower_index(showers):
    starts, ends, before = [], [], [0]
    for start, end in downtime(showers):
        starts.append(start)
        ends.append(end)
        before.append(before[-1] + end - start)
    return starts, ends, before


def rain_before(index, time):
    starts, ends, before = index
    begun = bisect.bisect_right(starts, time)
    return before[begun] - (max(0, ends[begun - 1] - time) if begun else 0)


def driest_start(showers, day_open, day_close, length):
    index = shower_index(showers)
    starts, ends, _ = index
    latest = day_close - length
    options = [day_open, latest, *ends, *(start - length for start in starts)]
    walks = [
        [rain_before(index, start + length) - rain_before(index, start), start]
        for start in options
        if day_open <= start <= latest
    ]
    return min(walks, default=None)
```

### JavaScript
```javascript
function showerIndex(showers) {
  const periods = downtime(showers);
  const before = [0];
  for (const [start, end] of periods) before.push(before[before.length - 1] + end - start);
  return { starts: periods.map((p) => p[0]), ends: periods.map((p) => p[1]), before };
}

function rainBefore(index, time) {
  const begun = countAtMost(index.starts, time);
  return index.before[begun] - (begun ? Math.max(0, index.ends[begun - 1] - time) : 0);
}

function driestStart(showers, dayOpen, dayClose, length) {
  const index = showerIndex(showers);
  const latest = dayClose - length;
  const options = [dayOpen, latest, ...index.ends, ...index.starts.map((s) => s - length)];
  let best = null;
  for (const start of options) {
    if (start < dayOpen || start > latest) continue;
    const rain = rainBefore(index, start + length) - rainBefore(index, start);
    if (!best || rain < best[0] || (rain === best[0] && start < best[1])) best = [rain, start];
  }
  return best;
}
```

**Complexity.** Building the index costs $O(n \log n)$. Each question of the first kind is $O(\log n)$. The second takes $2n + 2$ candidates with two binary searches each, $O(n \log n)$. Two indices moving to the right would make that last step linear, which is not worth the extra code after a sort.

**Edge cases.** With no rain, every start is as good, and the opening of the day is returned. If the walk is longer than the day there are no candidates, and the result is `None` or `null`. A walk that starts in a shower and ends in the same shower is on a level stretch of the curve: 60 minutes of rain wherever you slide it.

**The idea to keep.** When you must place a window of fixed length over fixed intervals, the best position can always be pushed until one of its edges meets one of theirs. It turns a continuous question into a short list. The same step solves "where should the photographer stand to see the most of the parade?" and "which two hours of the week should the engineer pick for the least disruption?"

## Problem 16: The strictest limit on the line

A heritage railway is 40 kilometres long, and trains may run at 60 km/h. This summer four stretches have temporary limits, given as (from, to, limit):

- 5 to 20: 30 km/h, soft ground
- 10 to 15: 15 km/h, bridge repairs
- 12 to 25: 40 km/h, new sleepers
- 30 to 34: 20 km/h, a crossing without its barrier

Where limits overlap, the lowest applies. The driver wants a list of the points at which the limit changes, and the new limit at each.

The answer is 60 from 0, 30 from 5, 15 from 10, 30 from 15, 40 from 20, 60 from 25, 20 from 30, and 60 from 34.

**A sweep that remembers too little.** The counter of Problem 5 becomes a variable `lowest`: at the beginning of a restriction, take the smaller of the two; at the end of the one in force, go back to 60. It is right as far as kilometre 15. There the bridge repairs end, and the limit does not go back to 60 but to 30, because the soft ground has another five kilometres to run. The variable has forgotten that. A sum can be undone by subtracting. A minimum cannot be undone: once the smallest has gone you must know the next smallest, and after that the next.

**The insight.** So keep all the restrictions in force, with the strictest on top, which is what a heap is for. One difficulty remains: when a restriction ends, it may be somewhere in the middle of the heap, and heaps are bad at finding things in the middle. Leave it there. A restriction that is over does no harm as long as something stricter lies above it, because only the top is ever read. When it comes to the top, look at where it ends, and if that point has been passed, throw it away then. This is called *lazy deletion*.

| Km | Begins | Thrown away from the top | On top | Limit |
| --- | --- | --- | --- | --- |
| 0 | | | | 60 |
| 5 | 30 until 20 | | 30 until 20 | 30 |
| 10 | 15 until 15 | | 15 until 15 | 15 |
| 12 | 40 until 25 | | 15 until 15 | 15, no change |
| 15 | | 15 | 30 until 20 | 30 |
| 20 | | 30 | 40 until 25 | 40 |
| 25 | | 40 | | 60 |
| 30 | 20 until 34 | | 20 until 34 | 20 |
| 34 | | 20 | | 60 |

![Four restrictions as bars at the height of their limits, with the resulting limit drawn as a stepped line beneath them](05-limits.svg)
<p align="center">Figure 14: The limit in force is the lower edge of everything that is active; where the lowest bar ends, the line climbs to the next lowest, not to the top</p>

### Python
```python
import heapq


def line_limits(length, usual, restrictions):
    ordered = sorted(restrictions)
    marks = {0, *(mark for start, end, _ in ordered for mark in (start, end))}
    profile = []
    active = []                            # (limit, end), strictest on top
    i = 0
    for mark in sorted(mark for mark in marks if mark < length):
        while i < len(ordered) and ordered[i][0] <= mark:
            heapq.heappush(active, (ordered[i][2], ordered[i][1]))
            i += 1
        while active and active[0][1] <= mark:
            heapq.heappop(active)
        limit = min(usual, active[0][0]) if active else usual
        if not profile or profile[-1][1] != limit:
            profile.append([mark, limit])
    return profile
```

### JavaScript
```javascript
function heapAdd(heap, entry) {
  let i = heap.push(entry) - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent][0] <= heap[i][0]) break;
    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}

function heapTake(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    while (true) {
      let least = i;
      for (const child of [2 * i + 1, 2 * i + 2]) {
        if (child < heap.length && heap[child][0] < heap[least][0]) least = child;
      }
      if (least === i) break;
      [heap[least], heap[i]] = [heap[i], heap[least]];
      i = least;
    }
  }
  return top;
}

function lineLimits(length, usual, restrictions) {
  const ordered = [...restrictions].sort((a, b) => a[0] - b[0]);
  const marks = new Set([0, ...ordered.flatMap(([start, end]) => [start, end])]);
  const profile = [];
  const active = []; // [limit, end], strictest on top
  let i = 0;
  for (const mark of [...marks].filter((m) => m < length).sort((a, b) => a - b)) {
    while (i < ordered.length && ordered[i][0] <= mark) {
      heapAdd(active, [ordered[i][2], ordered[i][1]]);
      i++;
    }
    while (active.length && active[0][1] <= mark) heapTake(active);
    const limit = active.length ? Math.min(usual, active[0][0]) : usual;
    if (!profile.length || profile[profile.length - 1][1] !== limit) profile.push([mark, limit]);
  }
  return profile;
}
```

JavaScript has no heap in its library, so the listing brings two small functions, `heapAdd` and `heapTake`, which compare entries by their first item. Chapter 8 explains how they work.

**Complexity.** There are at most $2n + 1$ marks. Each restriction enters the heap once and leaves it at most once: $O(n \log n)$.

**Edge cases.** Two neighbouring stretches with the same limit give one entry, because the code writes a line only when the limit *changes*. A restriction above 60 has no effect, thanks to the `min` with the usual speed. A stretch that runs past the end of the line is cut there.

**What the list is good for.** Each piece of the line takes its length divided by its limit. With the four restrictions the journey takes 75.5 minutes where it used to take 40, and nearly two thirds of the loss comes from nine of the kilometres: 15 minutes at the bridge and 8 before the crossing. An operator could now ask which repair to finish first, by leaving out one restriction at a time and running the function again.

**Follow-ups.** *A train has length.* If the last carriage must have left a restricted stretch before the driver speeds up, add the length of the train to the end of every restriction. *The highest instead of the lowest:* negate the values, or turn the comparison round. The outline of a row of tall buildings against the evening sky is this problem with the highest roof in place of the lowest limit. *No heap at hand:* sort the restrictions by strictness and paint them on the line, strictest first, never painting over what is already painted. If each painted piece remembers where the next unpainted one begins, painted stretches are jumped over in one step, and the work after the sorts is nearly linear.

## Problem 17: Canoes, one request at a time

A boating lake rents out canoes from a fleet of three. Requests come in by telephone: so many canoes, from this hour to that. Each must be answered yes or no before the caller hangs up, and a yes is binding. You cannot collect the day's requests and sort them.

Start with a simpler lake that has *one* boat. Keep the accepted bookings in a list sorted by start. They never overlap one another, so the list is sorted by end as well. When a request arrives, binary search finds the place where it would go. Only two bookings can be in its way: the one just before that place, if it ends after the request starts, and the one just after, if it starts before the request ends. Anything further off is shielded by those two. Two comparisons after a search, and the answer is there.

With three canoes that shield is gone, because accepted bookings may overlap. So people try this: add up the canoes in all the bookings that overlap the request, and refuse if the sum with the new party exceeds the fleet. It is wrong, and wrong in the direction that costs money. Let two canoes be out from 10 to 12 and two from 12 to 14, and let someone ask for one canoe from 11 to 13. Both bookings overlap the request, so the sum is 2 + 2 + 1 = 5, and the caller is turned away. But the first party is back before the second sets off, and there is never a moment with more than three canoes out. *Overlapping the same request* does not mean *overlapping each other*.

**The insight.** What decides is the number of canoes out at each moment, which is the step graph of Problem 5. Sorting a day's events draws that graph once. Here it must be kept and changed. Store it as two lists: the times at which it steps, and how many canoes are out from each of those times until the next. To answer a request, look at every step within its hours. If none is too high, raise each of them by the size of the party.

The only delicate point is that a request may start or end in the middle of a step. Then the step is cut in two at that time, both parts with the same height, before anything is raised.

| Request | Highest within its hours | Answer | The graph afterwards, as time: canoes out |
| --- | --- | --- | --- |
| 2 canoes, 10 to 12 | 0 | yes | 10: 2, 12: 0 |
| 1 canoe, 11 to 13 | 2 | yes | 10: 2, 11: 3, 12: 1, 13: 0 |
| 1 canoe, 11 to 12 | 3 | no | unchanged |
| 2 canoes, 12 to 14 | 1 | yes | 10: 2, 11: 3, 12: 3, 13: 2, 14: 0 |
| 1 canoe, 9 to 11 | 2 | yes | 9: 1, 10: 3, 11: 3, 12: 3, 13: 2, 14: 0 |

![The step graph of canoes out before and after the fourth request, with the new cut and the raised part shaded](05-canoes.svg)
<p align="center">Figure 15: A request from 12 to 14 finds a step at 12, cuts a new one at 14, and lifts what lies between by two</p>

### Python
```python
def new_canoe_ledger():
    return [float("-inf")], [0]            # times, and canoes out from each time on


def canoe_step(ledger, time):
    times, out = ledger
    i = bisect.bisect_left(times, time)
    if i == len(times) or times[i] != time:
        times.insert(i, time)
        out.insert(i, out[i - 1])
    return i


def reserve_canoes(ledger, fleet, party, start, end):
    times, out = ledger
    i = bisect.bisect_right(times, start) - 1
    while i < len(times) and times[i] < end:
        if out[i] + party > fleet:
            return False
        i += 1
    first = canoe_step(ledger, start)
    last = canoe_step(ledger, end)
    for i in range(first, last):
        out[i] += party
    return True
```

### JavaScript
```javascript
function newCanoeLedger() {
  return { times: [-Infinity], out: [0] }; // canoes out from each time on
}

function canoeStep(ledger, time) {
  const i = countAtMost(ledger.times, time);
  if (ledger.times[i - 1] === time) return i - 1;
  ledger.times.splice(i, 0, time);
  ledger.out.splice(i, 0, ledger.out[i - 1]);
  return i;
}

function reserveCanoes(ledger, fleet, party, start, end) {
  const { times, out } = ledger;
  for (let i = countAtMost(times, start) - 1; i < times.length && times[i] < end; i++) {
    if (out[i] + party > fleet) return false;
  }
  const first = canoeStep(ledger, start);
  const last = canoeStep(ledger, end);
  for (let i = first; i < last; i++) out[i] += party;
  return true;
}
```

The first entry of the ledger is at minus infinity, with no canoes out. It means that every time has a step to its left, so nothing needs a special case for "before the first booking".

The checking is finished before the first change is made. If you raise the steps as you check them and then meet one that is too high, you must take back what you did, and that is where mistakes breed. Check everything, then change everything.

**Complexity.** Finding the first step is $O(\log n)$, and looking at the $k$ steps inside the request is $O(k)$. Cutting a step inserts into a list, which moves what lies behind it: $O(n)$, but in one fast block move. For a boating lake this is far more than enough. If there were a million bookings, or requests that span thousands of steps, a segment tree over the times would do both the check and the raise in $O(\log n)$. The word to drop in an interview is *lazy propagation*, and the thing to say is why you would not begin with it.

**Edge cases.** A request that starts just as others end finds a step at that very time and looks at the height from there on. A party larger than the fleet is always refused. A request of no length should be turned away before it gets here, for the usual reason.

**Follow-ups.** *Cancelling.* Call the same function with a negative party for a booking that was accepted. The graph comes back to what it was, although cuts that are no longer needed stay in the lists. *Two telephones.* If two people take bookings at once, both may check, both see room for one more, and both say yes. Checking and raising must happen as one step that nobody else can interrupt. The chapter "Selling the Last Seat" of the book Systems at Scale is about nothing else.

## Problem 18: Who was on the island during the storm?

A nature reserve on an island keeps its visitors' book for years. After a storm the warden wants the names of everyone who was there on certain nights, to ask whether they are all right and whether they saw what became of the hide. There are tens of thousands of stays and many such questions, about storms, about a sick seal, about a missing telescope.

A stay is a pair of days. Someone who arrived on the 3rd and left on the 26th was there for the nights of the 3rd to the 25th, `[3, 26]`. The storm lasted for the nights of the 24th and 25th, `[24, 26]`.

**The slow way.** Test every stay for overlap: $O(n)$ for each question.

**Sorting gets half of it.** Sort the stays by arrival. Everyone who arrived on the 26th or later was not there, and binary search cuts them off in one step. What is left, those who arrived before the storm ended, is most of the book, and among them the departures are in no order at all. A botanist who came on the 3rd may still be there, between hundreds who came and went.

**The insight.** Attach to every stretch of the sorted list the *latest departure* within it. If the latest departure in a stretch is no later than the first night of the storm, nobody in that stretch was there, and the whole of it can be skipped without opening it.

The stretches come from repeated halving. The middle stay of the list stands for the whole list, the middle of the left half stands for that half, and so on, just as in a binary search. This makes a balanced tree with no pointers: the tree is in the positions. Beside each stay, `latest` holds the latest departure in the stretch that it stands for.

![A tree of fifteen stays, each with the latest departure in its part of the tree; the parts skipped for one question are dashed](05-stay-tree.svg)
<p align="center">Figure 16: Under each stay is the latest departure in its part of the tree. For the nights [24, 26) the parts drawn with dashes are dismissed because everyone in them had left by the 24th, and the faint ones are never reached</p>

To answer a question, begin at the top. If the latest departure of this part is too early, leave. Otherwise look into the left half, then at the middle stay, and then, only if the middle stay arrived before the storm ended, into the right half. If it arrived later, so did everyone to its right.

### Python
```python
def stay_tree(stays):
    ordered = sorted(stays)
    latest = [0] * len(ordered)

    def build(low, high):
        if low == high:
            return float("-inf")
        middle = (low + high) // 2
        latest[middle] = max(ordered[middle][1], build(low, middle), build(middle + 1, high))
        return latest[middle]

    build(0, len(ordered))
    return ordered, latest


def stays_during(tree, begin, finish):
    ordered, latest = tree
    found = []

    def look(low, high):
        if low == high:
            return
        middle = (low + high) // 2
        if latest[middle] <= begin:
            return
        look(low, middle)
        start, end = ordered[middle]
        if start < finish:
            if end > begin:
                found.append([start, end])
            look(middle + 1, high)

    look(0, len(ordered))
    return found
```

### JavaScript
```javascript
function stayTree(stays) {
  const ordered = [...stays].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const latest = new Array(ordered.length).fill(0);
  function build(low, high) {
    if (low === high) return -Infinity;
    const middle = (low + high) >> 1;
    latest[middle] = Math.max(ordered[middle][1], build(low, middle), build(middle + 1, high));
    return latest[middle];
  }
  build(0, ordered.length);
  return { ordered, latest };
}

function staysDuring(tree, begin, finish) {
  const { ordered, latest } = tree;
  const found = [];
  function look(low, high) {
    if (low === high) return;
    const middle = (low + high) >> 1;
    if (latest[middle] <= begin) return;
    look(low, middle);
    const [start, end] = ordered[middle];
    if (start < finish) {
      if (end > begin) found.push([start, end]);
      look(middle + 1, high);
    }
  }
  look(0, ordered.length);
  return found;
}
```

**Complexity.** Building takes the sort and then one visit to each stay. For a question that finds $k$ stays, look at which parts are opened. In the region of early enough arrivals, a part is opened only if its latest departure is late enough, which means that at least one stay inside it *is an answer*. So every part opened there lies on a path down to an answer, and each path is as long as the tree is high. That bounds the work by $O((k + 1) \log n)$. In a test with 10,000 made-up stays, a question with 10 answers looked at 26 stays. Over 5,000 had arrived early enough to be possible.

**Edge cases.** Someone who left on the 24th was not there for the night of the 24th, which is why the comparison with `begin` is `<=`. An empty book answers every question with an empty list. The results come out in order of arrival, because the left half is always looked at before the right.

**A cheaper trick that is often enough.** If the reserve allows nobody to stay longer than 14 nights, then everyone who was there on the 24th arrived after the 10th. Two binary searches in the sorted list give the only arrivals worth testing, from the 11th to the 25th. One rule about the data replaces the whole tree. It fails as soon as one exception is allowed, and the botanist is exactly such an exception. Databases with a table of bookings suffer from the same thing: an index on the start alone does little for "what was running at noon?" unless the length is limited.

**When stays are added later.** The version here is for a book that does not change. A tree that rebalances itself can carry the same extra value, since the latest departure of a part is the maximum of three things found at its top: its own stay and its two halves. That structure is called an *interval tree*.

## Problem 19: Netting over the strawberry beds

To keep birds off the strawberries, a gardener has thrown rectangular sheets of netting over the beds. They are laid square to the walls, and they overlap. How much ground is covered?

Each sheet is given by its west, south, east and north edges in metres. With `[0, 0, 4, 3]`, `[2, 1, 7, 5]`, `[6, 0, 9, 2]` and `[3, 4, 5, 6]` the sheets have an area of 42 square metres between them, and they cover 35.

**The slow ways.** Draw a grid of one-metre squares and mark them. That works for small whole numbers, and not for a sheet that is 3.75 metres wide. Or add the areas, subtract the overlaps of all the pairs, add back those of all the threes, and so on: right, and $2^n$ terms.

**The insight.** Walk across the garden from west to east. The set of sheets above you changes only when you pass a western or an eastern edge. Between two neighbouring edges, everything is constant, so in that strip the covered ground is a set of rectangles that are all equally wide, and the question becomes: how long is the union of these intervals from south to north? That is Problem 2.

| Strip, west to east | Sheets there, south to north | Covered length | Area |
| --- | --- | --- | --- |
| 0 to 2 | `[0, 3]` | 3 | 6 |
| 2 to 3 | `[0, 3]`, `[1, 5]` | 5 | 5 |
| 3 to 4 | `[0, 3]`, `[1, 5]`, `[4, 6]` | 6 | 6 |
| 4 to 5 | `[1, 5]`, `[4, 6]` | 5 | 5 |
| 5 to 6 | `[1, 5]` | 4 | 4 |
| 6 to 7 | `[1, 5]`, `[0, 2]` | 5 | 5 |
| 7 to 9 | `[0, 2]` | 2 | 4 |

![Four overlapping rectangles cut by dotted vertical lines into seven strips, with the covered part shaded](05-netting.svg)
<p align="center">Figure 17: Between two dotted lines the picture is the same from west to east, so each strip is a one-dimensional merge</p>

### Python
```python
def netted_area(sheets):
    edges = sorted({edge for left, _, right, _ in sheets for edge in (left, right)})
    area = 0
    for west, east in zip(edges, edges[1:]):
        lying = [[bottom, top] for left, bottom, right, top in sheets
                 if left <= west and east <= right]
        area += (east - west) * sum(top - bottom for bottom, top in downtime(lying))
    return area
```

### JavaScript
```javascript
function nettedArea(sheets) {
  const edges = [...new Set(sheets.flatMap(([left, , right]) => [left, right]))];
  edges.sort((a, b) => a - b);
  let area = 0;
  for (let i = 1; i < edges.length; i++) {
    const [west, east] = [edges[i - 1], edges[i]];
    const lying = sheets
      .filter(([left, , right]) => left <= west && east <= right)
      .map(([, bottom, , top]) => [bottom, top]);
    for (const [bottom, top] of downtime(lying)) area += (east - west) * (top - bottom);
  }
  return area;
}
```

It is a sweep whose state is neither a number nor a heap, but another interval problem. The two-dimensional question has been cut into slices, and each slice is one that you can already solve.

**What that buys you.** The line that calls `downtime` can call anything that works on intervals. How much ground lies under at least two sheets, where the netting is wasted? Replace `downtime(lying)` by `all_bikes_out(lying, 2)`, from Problem 7. It gives 7 square metres here. How many layers are there at the worst place? `rooms_needed(lying)`, and take the largest over all strips.

**Complexity.** There are up to $2n - 1$ strips. As written, each looks at all $n$ sheets and sorts the ones that lie there: $O(n^2 \log n)$. Keep the sheets of the current strip in a list sorted by their southern edge, inserting and removing as you go, and the sorting disappears: $O(n^2)$. A segment tree that stores the covered length brings it down to $O(n \log n)$, since each edge changes one interval. For a garden, the first version answers before you have put down the pencil.

**Edge cases.** No sheets cover nothing. Two identical sheets count once. Sheets that share an edge do not overlap, and the merge joins them without a seam. Because the strips come from the edges themselves and not from a grid, the coordinates may be fractions.

**One more dimension.** The volume covered by overlapping boxes is the same step again: sweep upwards, and in each layer compute an area with this function.

## Counting the steps

The opening promised two million comparisons against about 24,000. Here is the count, made by the programs themselves. `sample_bookings` makes a list of bookings that never clash, in shuffled order; its little random-number generator is written out so that Python and JavaScript shuffle alike. `all_pairs_work` counts the comparisons of the slow way, and `sort_work` counts how often the built-in sort asks which of two bookings comes first.

### Python
```python
import functools


def sample_bookings(count, seed=7):
    order = list(range(count))
    for i in range(count - 1, 0, -1):      # a shuffle that both languages repeat
        seed = seed * 48271 % 2147483647
        j = seed % (i + 1)
        order[i], order[j] = order[j], order[i]
    return [[10 * k, 10 * k + 10 - k % 4] for k in order]


def sort_work(bookings):
    looks = 0

    def compare(a, b):
        nonlocal looks
        looks += 1
        return a[0] - b[0]

    return sorted(bookings, key=functools.cmp_to_key(compare)), looks


def all_pairs_work(bookings):
    looks = 0
    for i, one in enumerate(bookings):
        for other in bookings[i + 1:]:
            looks += 1
            if one[0] < other[1] and other[0] < one[1]:
                return looks
    return looks
```

### JavaScript
```javascript
function sampleBookings(count, seed = 7) {
  const order = Array.from({ length: count }, (_, k) => k);
  for (let i = count - 1; i > 0; i--) { // a shuffle that both languages repeat
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order.map((k) => [10 * k, 10 * k + 10 - (k % 4)]);
}

function sortWork(bookings) {
  let looks = 0;
  const ordered = [...bookings].sort((a, b) => {
    looks++;
    return a[0] - b[0];
  });
  return [ordered, looks];
}

function allPairsWork(bookings) {
  let looks = 0;
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      looks++;
      if (bookings[i][0] < bookings[j][1] && bookings[j][0] < bookings[i][1]) return looks;
    }
  }
  return looks;
}
```

| Bookings | Every pair | Sort, shuffled | Sort, one out of place | The pass |
| --- | --- | --- | --- | --- |
| 10 | 45 | 23 | 13 | 9 |
| 100 | 4,950 | 540 | 113 | 99 |
| 1,000 | 499,500 | 8,645 | 1,019 | 999 |
| 10,000 | 49,995,000 | 120,232 | 10,025 | 9,999 |
| 100,000 | 4,999,950,000 | 1,531,693 | 100,033 | 99,999 |

The sort columns are from Python 3.14; Node 22 needs a few comparisons fewer. The last two entries for every pair are $n(n-1)/2$ and were not run.

![Three curves on scales where each step is ten times more: every pair, sort and pass, and sort and pass on a nearly sorted list](05-growth.svg)
<p align="center">Figure 18: Comparisons needed to show that no two bookings clash; both scales grow by a factor of ten at each step</p>

The table has three things to say beyond the expected one.

*The pass is almost free.* For 100,000 shuffled bookings, 94 comparisons in every 100 belong to the sort. If you want to make an interval program faster, there is seldom any point in polishing the loop.

*Nearly sorted is nearly free.* Take a sorted list, move one booking to the end, and sort again: 1,019 comparisons for 1,000 bookings, where 999 is the least with which anyone could check that a list is in order. Both languages use sorts that look for stretches already in order and merge them. Real calendars arrive in such a state. So the advice to "keep the list sorted to save the sort" is often not worth the trouble it causes: append, and sort when you need to.

*The slow way is slow only when the answer is no.* The bookings above never clash, so every pair must be looked at. Lengthen 20 of 1,000 bookings so that each runs into the next, and the slow search stops after about 23,000 comparisons, the average of 40 shuffles and a twentieth of the full number. With 333 clashes it takes about 900, fewer than the sort alone. If your tests are made of random busy calendars, the slow way will look perfectly good, and then a tidy calendar comes along. When you compare two methods, include the input on which they must do all their work.

In time, on one laptop, 5,000 clean bookings took the slow way 580 milliseconds in Python and 34 in JavaScript, and the sorted way 2 and 1. And at the other end of the scale, the sorted way asks fewer questions than the slow one from 7 bookings upwards. For six or fewer it hardly matters what you do.

The tree of Problem 18 deserves a count too. For stays of up to 70 nights spread evenly, and a question about 30 nights in the middle:

| Stays in the book | Arrived early enough | Stays looked at | Found |
| --- | --- | --- | --- |
| 100 | 60 | 14 | 9 |
| 1,000 | 483 | 22 | 9 |
| 10,000 | 5,022 | 26 | 10 |
| 100,000 | 49,971 | 33 | 7 |

Ten times as many stays cost a handful more looks, and the second column is what binary search on the start alone would leave you to read.

## Edges in real data

The programs so far were given tidy pairs of numbers. Real intervals come from somewhere, and each source has its own idea of where an interval ends.

| Source | What an end means there |
| --- | --- |
| Python's slices and `range` | Not included |
| Calendar files in the iCalendar format | The start is included and the end is not. An all-day event on the 3rd ends on the 4th |
| PostgreSQL's range types | End not included, unless you ask for something else |
| The `OVERLAPS` operator in PostgreSQL | End not included, but a period of no length counts as a single moment |
| Byte ranges in HTTP requests | Included: `bytes=0-499` asks for 500 bytes |
| A form filled in by a person, "from the 3rd to the 5th" | Included, nearly always |

The remedy is the one from the beginning of the chapter: convert at the door, once, and let everything inside use one convention. For whole days that means adding one day to the end when it comes in and taking it off when it is shown to somebody.

### The day that ended at 23:59

This story is invented, but its parts are common. A sports club stored a full-day booking as 00:00 to 23:59. Its report on court use, a merge like Problem 2, showed a week-long tournament as seven periods with a gap of one minute between them. Somebody changed the merge to join periods up to a minute apart, and the report looked right.

A year later the club bought a door system that wrote its records to the second, with days ending at 23:59:59. Those gaps were one second, well inside the tolerance. But the door system also recorded people who left and came back, and now anyone who stepped outside for up to a minute counted as having stayed. Attendance figures rose, and nobody connected them with a line about tournaments.

The tolerance had repaired the wrong thing. A day does not end at 23:59. It ends when the next one begins, and `[Monday 00:00, Tuesday 00:00)` needs no patch, at any resolution. A tolerance is right when the *question* contains one, as in "treat outages less than five minutes apart as one incident". It is never the right cure for a gap that is not there.

### Ends that nobody knows yet

A visitor has arrived and not left. An outage is still going on. The record has a start and no end. In Python, comparing `None` with a number raises a `TypeError`, which is unpleasant and safe. In JavaScript, `null` quietly becomes 0 in a comparison, so `[[1, null], [5, 6]]` passes the clash test of Problem 1: 5 is not less than 0. The booking that never ends is taken for one that ended at the dawn of time.

Decide what an open end means and write it down as a number. For clashes it is infinity: `float("inf")` or `Infinity` behaves correctly in every comparison in this chapter. For "how long has it lasted?" it is the present moment, taken *once* before the loop and not anew for each record. PostgreSQL's ranges allow a missing bound with the first meaning.

### Days that do not have 24 hours

In the United Kingdom the clocks go forward on 28 March 2027 and back on 31 October. A night shift from 22:00 to 06:00 lasts eight hours on most nights, seven on the first of those and nine on the second. Which answer does your program give?

Python gives eight every time, if you subtract two `datetime` values that carry the same time zone. The documentation says so: with the same `tzinfo` on both sides, no adjustment is made. That is what you want for "the same time tomorrow" and wrong for wages. Convert both to UTC before subtracting. In JavaScript the difference of two `Date` values is always the time that really passed. On the October night there is worse to come. The hour from 1:00 to 2:00 happens twice, so a job that begins at 1:45 and ends half an hour later ends at 1:15, and an interval written in local time runs backwards.

So sort, compare and subtract *moments*, counted in UTC, and turn them into local time only for display. One exception: for a booking in the future, keep the local time and the name of the zone as well. If a government changes the rules, the appointment is still at ten in the morning, and it is the moment that moves.

### Let the store refuse the clash

If bookings live in a database, two programs may each find a room free and each book it. A check in your code cannot prevent that, however well it is written. Some databases can. PostgreSQL has a constraint that says exactly what Problem 1 says: no two rows with the same room and overlapping periods.

```text
CREATE EXTENSION btree_gist;
CREATE TABLE booking (
    room   integer,
    during tsrange,
    EXCLUDE USING GIST (room WITH =, during WITH &&)
);
```

The operator `&&` is the two-comparison test from Figure 1. The second of two clashing inserts fails with an error, whichever program sent it, and the index that enforces the rule also speeds up questions like the warden's. The code in this chapter is still needed for merging, counting and planning. The last word on whether a slot is taken belongs in one place.

## Debugging clinic

Here are six programs that are wrong and look right. Each gives the correct answer on at least one ordinary example. Before you read the diagnosis, look for the smallest list of intervals that breaks it. Two or three intervals are always enough, and one of them is usually inside another, or touching, or alone.

### 1. The overlap test with four cases

```text
overlaps(a, b):
    return (b.start <= a.start and a.start < b.end)
        or (b.start < a.end    and a.end  <= b.end)
```

"They overlap if one end of `a` lies inside `b`." Take `a = [1, 4]` and `b = [2, 3]`. Neither end of `a` lies inside `b`, because all of `b` lies inside `a`. The function says no.

Swap the two arguments and it says yes. A question like "do these overlap?" cannot depend on the order in which you name them, so a test that calls the function both ways finds this at once, without anybody having to work out an answer. The cure is not a fifth case. It is the two comparisons from the beginning of the chapter, which come from asking when intervals do *not* overlap.

### 2. How many clashes?

The caretaker of Problem 1 now wants to know how many pairs of bookings clash.

```text
ordered = bookings sorted by start
clashes = 0
for each booking and the next one in order:
    if next.start < booking.end: clashes += 1
return clashes
```

For `[1, 10]`, `[2, 3]`, `[4, 5]` it returns 1. The long booking clashes with both of the others, but its second victim is not its neighbour. The theorem behind Problem 1 says that if there is any clash, then *some* neighbours clash. It says nothing about how many.

The mistake is to take a proof about "whether" as a proof about "how many". To count pairs, ask for each booking how many earlier ones are still running when it starts: those that have started, minus those that have ended. That is the ice rink again, and exercise 9 has the code.

### 3. The index that moved too soon

Problem 4, with a different idea of which index to move.

```text
while i < len(first) and j < len(second):
    report the common part of first[i] and second[j], if any
    if first[i].start < second[j].start: i += 1
    else:                                j += 1
```

"Move on from whichever began first." On the volunteers of Problem 4 it finds all three common periods, so the example gives no warning. The small case is `[1, 6]` against `[2, 3]` and `[4, 5]`. The first list has one long period. After reporting `[2, 3]` the program moves past it, because it began first, and `[4, 5]` is never compared with anything.

A period may be dropped when nothing later can meet it. That depends on when it *ends*. When it began is history.

### 4. Gaps that are not free

```text
ordered = busy periods sorted by start
for each period and the next one in order:
    if next.start > period.end: report the gap [period.end, next.start]
```

With `[1, 9]`, `[2, 3]`, `[5, 6]` it reports that 3 to 5 is free, in the middle of a period that runs until 9. The gap is real between those two neighbours and means nothing for the day. The line needs the latest end seen *so far*, not the end of the last period. That is the forgotten `max` of Problem 2 in another place, and it is easier to miss here, because there is no merging in sight to remind you.

### 5. The heap that was emptied too well

Rooms again, by the heap of end times.

```text
sort meetings by start
heap = []
for start, end in meetings:
    while heap is not empty and heap[0] <= start:
        pop the heap
    push end onto the heap
return size of the heap
```

For `[1, 3]`, `[2, 4]`, `[5, 6]` it returns 1. Two rooms are needed between 2 and 3. When the last meeting starts, both rooms have been given back, and the size at the end is only the number in use at that moment.

There are two ways to put it right, and a well-known trap between them. Either keep `while` and remember the *largest* size, or replace `while` by `if` and return the size at the end. With `if`, a meeting takes over at most one finished room, so the heap never shrinks. Its size then counts rooms ever opened, and not rooms in use. Both versions are correct, and half of each is this bug. If you copy such a program from memory, say what the size of the heap *means* before you decide what to return.

### 6. The last period is missing

```text
sort outages by start
current = the first outage
for each of the others:
    if it starts by current.end: current.end = max(current.end, its end)
    else: report current; current = it
return everything reported
```

One outage, `[1, 2]`, gives an empty report. The program reports a period when the *next* one begins, and after the last there is no next one. Every period is reported except the final one, which in a list of 500 is easy to overlook. And with no outages at all it fails on its second line.

Report `current` once more after the loop, or do as Problem 2 does: put the period into the result when it opens, and change it there. An unfinished thing in the result cannot be forgotten. Problem 14 used a third way, an extra value at the end of the input that forces everything to close.

### A slow version that is obviously right

Chapter 14 recommends comparing a clever program with a stupid one on small random inputs. For intervals there is a stupid one that serves for almost everything. With whole-number times, the half-open interval `[3, 6)` is the *set* of hours 3, 4 and 5. Once intervals are sets, the questions of this chapter are operations that both languages already have or that take a line, and none of them has any edges to get wrong.

#### Python
```python
def hours_covered(periods):
    return {hour for start, end in periods for hour in range(start, end)}


def periods_from(hours):
    periods = []
    for hour in sorted(hours):
        if periods and periods[-1][1] == hour:
            periods[-1][1] = hour + 1
        else:
            periods.append([hour, hour + 1])
    return periods
```

#### JavaScript
```javascript
function hoursCovered(periods) {
  const hours = new Set();
  for (const [start, end] of periods) {
    for (let hour = start; hour < end; hour++) hours.add(hour);
  }
  return hours;
}

function periodsFrom(hours) {
  const periods = [];
  for (const hour of [...hours].sort((a, b) => a - b)) {
    const last = periods[periods.length - 1];
    if (last && last[1] === hour) last[1] = hour + 1;
    else periods.push([hour, hour + 1]);
  }
  return periods;
}
```

The merge of a list is then `periods_from(hours_covered(outages))`. The times when both are free come from the intersection of two sets, `&` in Python. A closure is removed with a difference, `-`. The number of rooms is the largest count of any hour over all the meetings. This is hopeless for times in milliseconds and perfect for a test, and most functions in this chapter were checked against something of the kind.

How the random lists are made decides whether the test is worth anything. Here is how often a random list of four intervals exposes each of the slips in the table about `downtime`, with starts from 0 to 8 and lengths up to 4, and with starts from 0 to 1,000 and lengths up to 400.

| Slip | Small times | Large times |
| --- | --- | --- |
| Not sorted | 83% | 92% |
| No `max` | 16% | 46% |
| Sorted by end | 28% | 47% |
| Joined on `<` | 43% | 0.5% |

With large times almost everything is caught sooner, and the slip about touching ends almost never, because two random ends out of a thousand hardly ever meet. That is the slip people really make. Ends that coincide, intervals that are identical and gaps of exactly one hour are common in real calendars and must be made common in tests. Run some lists of each kind.

### Checks that need no second program

The checks below are weaker than a slow version, but they need no other program and work on lists of any size, because each compares a function with itself. The listings here for merging, counting, covering and area pass every one that applies to them.

| Do this to the input | The answer should |
| --- | --- |
| Shuffle it | Stay the same |
| Add 100 to every time | Move by 100; counts stay the same |
| Run time backwards, `[a, b)` becoming `[-b, -a)` | Be the same periods, mirrored; the same number of rooms, watches, announcements |
| Cut one interval into two that touch | Stay the same for merged periods, for rooms, and for covered area |
| Repeat one interval | Stay the same for merged periods; rise by at most one for rooms |
| Add up the time with at least 1 bike out, at least 2, at least 3, and so on | Equal the total length of all the hires |
| Compare `rooms_needed` with the number of different bays from `coach_bays` | Be equal |

Running time backwards is the one to remember. It turns every start into an end and every `max` into a `min`, so a program with a one-sided mistake has nowhere to hide. Program 3 above, for example, gives different answers forwards and backwards. The last but one is a small surprise: it holds because an hour with three bikes out is counted once at each of the levels 1, 2 and 3.

### Common slips

- Not deciding whether touching intervals overlap, then using `<` in one place and `<=` in another.
- Sorting numbers in JavaScript without a comparison function, which sorts them as text.
- Sorting events with starts before ends at equal times, which over-counts rooms.
- Applying events one at a time in a sweep that reports periods, which splits a period at a moment where one hire hands over to another.
- Changing the caller's intervals while merging, by appending their lists and then editing them.
- Adding up lengths before merging, which counts overlaps twice.
- Writing the loop for one list and forgetting that the other may be empty.

## Which pattern is it?

Twelve invented descriptions. Decide for yourself before you read what follows each one: which pattern, and which words gave it away?

**1.** *A hospital lift writes down when each journey begins and ends. For how many minutes of the day was it moving?*

Add up the lengths. There is only one lift, and it cannot make two journeys at once, so nothing overlaps and there is nothing to merge or sort. If the log covered four lifts and the question were how long at least one of them was moving, that would be Problem 2. Check whether overlap is possible before you deal with it.

**2.** *A theatre has the times of all 900 lighting cues in a show. Which ten minutes contain the most?*

A sliding window over sorted moments, Chapter 2. The cues have no length, and the thing with a length, ten minutes, is the same everywhere and yours to place. Compare Problem 15, where the window is yours as well but the data has lengths of its own.

**3.** *A campsite has two million bookings for the nights of one year. How many people are there on each night?*

Difference marks, Chapter 4. The nights are whole numbers from 1 to 365, so 366 slots replace the sort of four million events. The giveaways are a small range of times and an answer wanted for *every* one of them.

**4.** *Groups ask to hire a pottery kiln, each for fixed hours and each at its own price. Which requests bring in the most?*

A table over requests sorted by end, Chapter 13. "Each at its own price" is what rules out a greedy rule. With equal prices it would be the most-talks problem of Chapter 14.

**5.** *Twelve proof-readers send in page ranges they have checked, such as "pages 40 to 57". Which pages has nobody checked?*

Merge, then report the gaps. Two traps: page ranges include both ends, so turn 40 to 57 into `[40, 58)`, and the first and last gap lie outside every range, before the first page checked and after the last.

**6.** *Trains cross a single-track bridge in both directions. Given when each enters and leaves, was there ever a moment with two trains on it going opposite ways?*

A sweep with two counters, one for each direction, or Problem 13 with the rule "both present". Ordinary overlap is allowed here, since trains may follow each other, so the clash test of Problem 1 would raise false alarms. The word "opposite" is what counts.

**7.** *How deeply are the brackets nested in a long formula?*

A counter: up at each opening bracket, down at each closing one, and the largest value is the answer. It is Problem 5 with the events already in order, so there is no sort. If the question were whether the brackets *match* and there were several kinds, a counter would not do, and you would need the stack of Chapter 7.

**8.** *A joiner has 40 repairs, each with a length in hours and a promised date. In what order should they be done to be late by as little as possible?*

Greedy, Chapter 14: earliest promise first. These look like intervals and are not. A repair has a length and a limit but no fixed start; choosing the start is the whole problem. Interval methods need both edges to be given.

**9.** *Five thousand microphones along a motorway each cover a stretch of it. When a noise is heard at some kilometre, which microphones should have recorded it?*

The tree of Problem 18, since many questions will be asked of data that stays put, and the stretches have different lengths. If every microphone covered exactly two kilometres either way, sorting them by position and two binary searches would be enough, and a good answer mentions that first.

**10.** *Thirty kinds of seedling will share one greenhouse. Each has a range of temperatures it can bear. Is there a temperature that suits all?*

The common part of all the ranges: the largest of the lower limits and the smallest of the upper ones. One pass, no sort. If there is no such temperature, "how few greenhouses would do?" is Problem 10, where each group of seedlings needs a common part of its own.

**11.** *Two surgeons have calendars that are already sorted, with thousands of entries each. Find the first half hour when both are free.*

Two indices, Chapter 1, walking the two lists of busy periods and stopping at the first gap that is long enough. Joining the lists and sorting would be correct and would throw away the one gift in the statement: "already sorted". The word "first" says you may stop early.

**12.** *A sea wall is watched by cameras with known fields of view. Some may be switched off to save power. How few can stay on without leaving a blind spot?*

Problem 11. "How few", and "without leaving a gap" over a stretch: at each point reached, take the camera that sees furthest. If instead every *ship*, at a known position, had to be seen by some camera, the stretches between the ships would not matter, and the rule would change to: for the first ship not yet seen, take the camera covering it that reaches furthest.

Three questions sort most of these. Are both edges given, or is one of them for me to choose? Does it ask *whether*, *how many*, *how long*, or *which*? And does the answer depend on the intervals one at a time, on the pairs that meet, or on the crowd at one moment?

## Explaining it in an interview

Begin with the edges: "I'll treat intervals as half-open, so a meeting ending at 10 doesn't clash with one starting at 10. Is that right for this problem?" Interviewers often leave this unstated on purpose to see whether you ask.

Then say why you sort: "Sorted by start, an interval can only interact with the most recent merged period, because everything earlier ended before that period began." For a counting question, describe the sweep in one sentence: "A start is +1 and an end is −1; the answer is the highest running count, with ends before starts at equal times."

State the cost plainly: "Sorting dominates, so $O(n \log n)$; the pass itself is linear." Then trace a five-interval example, making sure it includes one interval inside another and one pair that only touches; those are the two cases where code goes wrong.

### Follow-up questions

**The intervals arrive in a stream that is too big to sort. What now?** If they arrive in order of start, the scan works as they come, with $O(1)$ memory for merging. If not, and the times are whole numbers in a known range, difference marks from Chapter 4 avoid sorting. Otherwise, sort in chunks that fit in memory and merge the sorted chunks.

**Can it be done faster than sorting?** Not by comparisons alone. Suppose every booking lasts one minute and starts on a whole minute. Then "is there a clash?" is the question "are these numbers all different?", which is known to need about $n \log n$ comparisons in the worst case. With whole numbers in a small range, or with a hash set in this special case, you are no longer only comparing, and linear time is possible.

**What if the question is the busiest moment, not the number of rooms?** Record the time whenever the count sets a new maximum during the sweep. The busiest period runs from that time to the next event.

**There are a billion records on fifty machines.** Divide the *time line* and not the records: give each machine some days, and cut every interval that crosses a boundary into pieces. Cutting is safe because half-open pieces that touch change neither a count nor a union. Each machine finds its own busiest moment, and the largest of the fifty wins. For merged periods, one more step joins the periods that touch at the boundaries. Divide the records instead, and each machine has some of the meetings from ten o'clock. Then no single machine can say how many there were.

**Which tests would you write first?** An empty list, one interval, two that touch, one inside another, two that are identical, and the same list shuffled. Then a random comparison with the slow way. If empty intervals can occur, one of those.

**Do you need the intervals, or only their edges?** A useful question to ask yourself aloud. Counting needs only the edges. Naming, matching and choosing need the intervals.

## Two mock interviews

Both conversations are made up, and both are shorter than the real thing. What the interviewer is thinking stands in italics.

### The first: the harbour recordings

**Interviewer:** An archive holds sound recordings of a harbour, made over many years by different people. Each covers the time from its start to its end, and they overlap freely. A researcher has a list of moments, say when a ship's horn was reported, and for each she wants the shortest recording that was running then, because that is the least to listen through. For each moment, give me the length of that recording, or nothing if there isn't one.

**Candidate:** Is the end included? If a recording stops at 5 and the horn was at 5, did it catch the horn?

**Interviewer:** What would you like?

**Candidate:** I'd say no: from the start up to but not including the end. Then the length is end minus start, and there's no doubt when one tape follows another. Do I have all the moments at the beginning, or do they come one by one? And how many are there?

**Interviewer:** All at once, in any order, possibly with repeats. A hundred thousand recordings and as many moments.

*Two of these questions decide the design. Asking whether the moments are all known is the important one, and few candidates do.*

**Candidate:** A small example, then. Recordings `[1, 10]`, `[2, 6]`, `[4, 5]`, `[8, 12]`, and moments 3, 4, 5, 9 and 20. At 3, the first two are running, with lengths 9 and 4, so 4. At 4 there's also the one of length 1, so 1. At 5 that one is over, so 4 again. At 9 it's 9 against 4, so 4, but from a different recording. At 20, nothing.

**Interviewer:** Good. How would you do it?

**Candidate:** Checking each moment against every recording is ten thousand million steps, so not that. Let me think about what enters and leaves. A recording can matter only from its start, and stops mattering at its end. Among those that are running I want the shortest. So there are two orders here, by start for coming in and by length for choosing. If nothing ever left, I could just remember the shortest so far. But they do leave, and the shortest tends to leave soonest, so I need the next shortest, and that's a heap.

Since I know all the moments, I'm free to answer them in my own order. I'll sort them, and go through time once.

*The candidate has said why it must be a heap and not a variable. That sentence is worth more than the heap.*

**Interviewer:** When a recording ends, how do you get it out of the heap?

**Candidate:** I don't, at least not then. I only look at the top. An ended recording further down can't mislead me, because I never read it. When one comes to the top, I check its end, and if it's over I throw it away and look again. It can't come back, because the moments only go forward.

**Interviewer:** Go ahead and write it.

#### Python
```python
def shortest_recordings(recordings, moments):
    ordered = sorted(recordings)
    answers = [None] * len(moments)
    playing = []                           # (length, end), shortest on top
    i = 0
    for m in sorted(range(len(moments)), key=lambda m: moments[m]):
        moment = moments[m]
        while i < len(ordered) and ordered[i][0] <= moment:
            start, end = ordered[i]
            heapq.heappush(playing, (end - start, end))
            i += 1
        while playing and playing[0][1] <= moment:
            heapq.heappop(playing)
        if playing:
            answers[m] = playing[0][0]
    return answers
```

#### JavaScript
```javascript
function shortestRecordings(recordings, moments) {
  const ordered = [...recordings].sort((a, b) => a[0] - b[0]);
  const answers = new Array(moments.length).fill(null);
  const playing = []; // [length, end], shortest on top
  let i = 0;
  for (const m of moments.map((_, k) => k).sort((a, b) => moments[a] - moments[b])) {
    while (i < ordered.length && ordered[i][0] <= moments[m]) {
      const [start, end] = ordered[i++];
      heapAdd(playing, [end - start, end]);
    }
    while (playing.length && playing[0][1] <= moments[m]) heapTake(playing);
    if (playing.length) answers[m] = playing[0][0];
  }
  return answers;
}
```

**Candidate:** I sort the positions of the moments and not the moments themselves, so that each answer goes back to where the question stood. Let me run the example. At 3, the recordings from 1 and 2 have come in, as (9, ends 10) and (4, ends 6). The top is 4. At 4, (1, ends 5) comes in and is on top: 1. At 5, the top ended at 5, and 5 is not later than 5, so it goes. The top is 4 again. At 9, (4, ends 12) comes in. The old one with end 6 is thrown away, and the top is 4, from the harbour's last tape. At 20 everything is thrown away: nothing.

*Tested on the example without being asked, and on the edge that was discussed at the start.*

**Interviewer:** Cost?

**Candidate:** Each recording goes in once and out at most once, so $O(n \log n)$, plus $O(q \log q)$ to sort the moments. The heap may hold all the recordings, so $O(n)$ memory.

**Interviewer:** Is there a way without a heap?

**Candidate:** Yes, I think, the other way round. Take the recordings from shortest to longest. For each, find the moments inside it that have no answer yet, and give them this length. Since we go from short to long, the first answer a moment gets is the best. To skip the moments that are already answered, each one points to the next that isn't, as in union-find. It's about as long to write. I prefer the heap because it would also work if the moments came in as a live stream in time order.

**Interviewer:** And if they came one at a time, in no order?

**Candidate:** Then I'd prepare. The answer can only change at a start or an end, so there are at most $2n + 1$ pieces of time with one answer each. I run the same sweep over those edges in place of the moments, store the answer for each piece, and answer a question with one binary search.

*A full solution, a second one with an honest comparison, and a third for changed conditions. The candidate moved freely because the idea was clear: who is in, who is out, whom do I want. Strong yes.*

### The second: an empty pool for the tiler

**Interviewer:** A swimming pool has some classes during the day. They don't overlap, and you have them in order of time. A tiler needs the pool empty for as long as possible in one stretch. You're allowed to move one class to another time on the same day. It keeps its length. How long can the empty stretch be? Take a day from 0 to 20, with classes `[3, 5]`, `[6, 10]`, `[13, 15]` and `[16, 19]`.

**Candidate:** The gaps are 3, 1, 3, 1 and 1. If I take a class out, the gap before it, its own time and the gap after it become one stretch. So for each class I add those three and take the largest. For `[6, 10]` that's 1 + 4 + 3, so 8. It's one pass, I'll write it.

*Quick, and confident. The interviewer could say that it's wrong. It is better to ask for something the candidate cannot produce.*

**Interviewer:** Show me the timetable with the 8 in it.

**Candidate:** The pool is empty from 5 to 13. And the class that was there goes to... it needs four hours. The free places are 0 to 3, 15 to 16 and 19 to 20. It doesn't fit anywhere. I've cancelled the class instead of moving it.

**Interviewer:** So?

**Candidate:** So there are two cases. If the class fits into a gap somewhere else, I win its time as well. If not, I can still push it up against one of its neighbours, and then I get the two gaps together, without its own time. For the test I need the largest gap. If the class is no longer than that, it fits. So `[6, 10]` gives 1 + 3, which is 4, and `[3, 5]` gives 3 + 1 + 2, which is 6, because its two hours fit into 10 to 13. I make the answer 6.

*A good recovery, and the case of sliding was found without help. But there is a hole, and the example does not show it. The interviewer waits.*

**Candidate:** I was too quick a moment ago, so let me try something tiny before I write. One class, `[0, 3]`, in a day from 0 to 10. The gaps are 0 and 7. The largest gap is 7, the class fits, so I get 0 + 3 + 7, which is 10. An empty pool all day, and again the class is gone.

**Interviewer:** What happened?

**Candidate:** The gap I put it in is one of the two that I'm joining. It has to be a gap *somewhere else*. So for class `i` I need the largest gap except numbers `i` and `i + 1`. Here there's no other gap, so it can only slide, and the answer is 7. That's right: the class stays where it is.

*This is the turn. After one mistake the candidate changed the way of working and looked for the smallest case unasked. The second bug was found by the candidate and not by the interviewer, and that will be in the notes.*

**Interviewer:** How do you find that largest other gap? Say there are a hundred thousand classes.

**Candidate:** Looking through all gaps for each class would be quadratic. I could build two lists, the largest gap up to each position from the left and from the right, and combine them. But there's something shorter. I exclude only two gaps. So among the three widest gaps of the day, at least one is left over, and the widest one left over is the widest there is. I find the three once.

#### Python
```python
def pool_free_after_move(classes, opens, closes):
    gaps = []
    free_from = opens
    for start, end in classes:
        gaps.append(start - free_from)
        free_from = end
    gaps.append(closes - free_from)
    widest = sorted(range(len(gaps)), key=lambda g: -gaps[g])[:3]
    best = gaps[widest[0]]
    for i, (start, end) in enumerate(classes):
        length = end - start
        fits = any(gaps[g] >= length for g in widest if g not in (i, i + 1))
        best = max(best, gaps[i] + gaps[i + 1] + (length if fits else 0))
    return best
```

#### JavaScript
```javascript
function poolFreeAfterMove(classes, opens, closes) {
  const gaps = [];
  let freeFrom = opens;
  for (const [start, end] of classes) {
    gaps.push(start - freeFrom);
    freeFrom = end;
  }
  gaps.push(closes - freeFrom);
  const widest = gaps.map((_, g) => g).sort((a, b) => gaps[b] - gaps[a]).slice(0, 3);
  let best = gaps[widest[0]];
  classes.forEach(([start, end], i) => {
    const length = end - start;
    const fits = widest.some((g) => g !== i && g !== i + 1 && gaps[g] >= length);
    best = Math.max(best, gaps[i] + gaps[i + 1] + (fits ? length : 0));
  });
  return best;
}
```

**Candidate:** On your example the three widest are the first gap and the third, each 3, and then one of the 1s. For `[3, 5]` the third gap is allowed and holds 2, so 6. For `[6, 10]` only the first is allowed, 3 is less than 4, so 4. For `[13, 15]` the first gap is allowed: 3 + 1 + 2, so 6. For `[16, 19]`, 1 + 1 + 3, so 5. The answer is 6. And my tiny case gives 7.

**Interviewer:** No classes at all?

**Candidate:** Then there's one gap, the whole day, and `best` starts with it. The loop does nothing.

**Interviewer:** You sort the gaps to find three of them.

**Candidate:** True, that's $O(n \log n)$ where one pass would do. It's the shortest way to write it. If it mattered, I'd keep the three best in a single loop, and then everything is linear, since the classes are already in order.

**Interviewer:** Last question. Now you may move any number of classes up to `k`, but they must stay in their order.

**Candidate:** If they keep their order they can only slide. If I clear `k` neighbouring classes out of the way, some to the left and some to the right, the `k + 1` gaps around them become one. So it's the largest sum of `k + 1` neighbouring gaps. A window of fixed size, sliding over the gaps.

*The start would have failed. A change of habit in the middle saved it: tiny cases before code. The interviewer's note might read "wrong twice, corrected both, the second time alone; explains well; would work with". That is usually enough.*

### What to take from them

The first candidate asked whether the moments were all known, and that one answer allowed the sort. The second did not ask what "move" meant, and lost five minutes. In both conversations the turning point was an example small enough to do by hand. For intervals it is worth having three ready: one inside another, two that touch, and a day with a single booking in it.

## Notes on Python and JavaScript

**A comparison must return a number.** `(a, b) => a[0] > b[0]` looks like a sort by start. It returns `true` or `false`, which count as 1 and 0, so it never says "the first one is smaller". In Node 22, `[[3], [1], [2]].sort((a, b) => a[0] > b[0])` returns the list unchanged, with no complaint. Write a subtraction. And with no comparison function at all, `[540, 1020, 90].sort()` gives 1020, 540, 90, the order of the *texts*.

**Two keys.** In Python, a pair such as `(start, -end)` as the key gives "earliest start, then latest end". The minus sign works for numbers only. For dates or texts, sort twice, by the second key first: `shifts.sort(key=end, reverse=True)`, then `shifts.sort(key=start)`. The second sort leaves equal starts in the order that the first one made, because both languages promise a stable sort. In JavaScript, `a[0] - b[0] || b[1] - a[1]` does it in one line: a difference of 0 is falsy, so the second part decides.

**The third item in the tuple.** Events in Python are often written `(time, kind, record)`. When two events agree in time and kind, Python goes on to compare the records, and if they are dictionaries it raises a `TypeError`. That happens on the first day when two things coincide, which may be long after the tests passed. Put the record's position in the list there, as Problem 12 does, or sort with a key that takes only the first two.

**Dates that are equal and not equal.** Two `Date` objects for the same moment answer `true` to `<=` and to `>=`, and `false` to `===`, because `===` asks whether they are the same object. So the inner loop of Problem 7, which gathers the events with the same time, gathers one at a time and brings back the very bug it was written to cure. `new Set` has the same blind spot, with dates and with pairs: two copies of `[1, 2]` stay two. Turn dates into numbers with `getTime()` before anything else. In Python, dates compare by value and all of this works, but a date with a time zone cannot be compared with one that has none: that raises a `TypeError`.

**Fractions of an hour.** `0.1 + 0.2 <= 0.3` is false in both languages. An outage that ends at 0.3 and another that begins at 0.1 + 0.2 will be reported with a gap between them, 0.00000000000000006 of an hour long. Count in whole minutes, seconds or milliseconds, and divide when you display.

**Copies.** `sorted` and the spread `[...list]` make a new outer list and share the inner pairs. Setting `last[1]` on a pair that came from the caller changes the caller's data, in both languages. The merges here build new pairs for that reason. Newer versions of JavaScript also have `toSorted`, which saves the spread and shares the pairs just the same.

**Lists and tuples.** In Python `[9, 11] == (9, 11)` is false. If a test fails and the two printed values differ only in their brackets, that is why. Choose one of the two for intervals and convert at the edges: tuples if you want to put them in a set, lists if you must change them.

## Try it

Seventeen problems. The first five go with the first half of the chapter, and from the ninth on there is something new in each.

**1. Total time booked.** Given the hall's bookings, find the total number of hours during which the hall is in use.

*Hint:* overlapping bookings must not be counted twice.

*Solution:* merge with `downtime` and add up `end - start`. With `[[9, 12], [10, 11], [14, 16]]` the merged periods are `[9, 12]` and `[14, 16]`, so 5 hours, not 6. On the outages of Problem 2 the same sum gives 4 + 4 + 3 = 11 hours, though the raw outages add up to 13.

**2. Gaps in the timetable.** Return every free period between the first booking's start and the last booking's end.

*Hint:* merge first; the gaps lie between neighbours.

*Solution:* for each pair of neighbouring merged periods, the gap is `[previous end, next start]`. Merged periods never touch, so every gap has a positive length.

**3. Can one person attend everything?** Given a list of meetings, decide whether a single person can attend all of them.

*Hint:* that is the clash question.

*Solution:* yes exactly when `first_clash` returns nothing. $O(n \log n)$. If the meetings are in different buildings and it takes 10 minutes to walk between any two, add 10 to every end first.

**4. Remove a closure.** The council lifts a closure `[a, b)`. Remove that time from the sorted list of closures, splitting any closure that straddles it.

*Hint:* Problem 3's three phases, with a subtraction instead of a union.

*Solution:* copy closures that end at or before `a` or start at or after `b`. For each one that overlaps, keep `[start, a)` if `start < a` and `[b, end)` if `end > b`. A single closure can become two pieces. Problem 13 does the same with the rule `p[0] and not p[1]`, which makes a good test for your version.

**5. The busiest hour of the café.** Given each customer's arrival and departure, report the time when the most customers were present, and how many.

*Hint:* the sweep, with a note of when the maximum is set.

*Solution:* in `rooms_needed`, store the event's time whenever `in_use` exceeds `most`. Because ends come first at equal times, the time recorded is one at which that many customers really were present together.

**6. One incident or two?** A status page should show outages less than five minutes apart as one incident. For outages `[0, 10]`, `[13, 20]` and `[26, 30]`, in minutes, it should show `[0, 20]` and `[26, 30]`.

*Hint:* which comparison in the merge decides whether two periods belong together?

*Solution:* join when `start - last end < 5` and change nothing else. Note that the incidents now contain time when the service was up, so do not add up their lengths and call the sum downtime. Merge twice, once with the tolerance for the display and once without it for the figure.

**7. The light on the stairs.** Pressing a button lights a staircase for 4 minutes from that moment. Pressing it again starts the 4 minutes anew. Given the sorted times of the presses, for how long was the light on? For presses at 0, 2, 5 and 12 it is 13 minutes.

*Hint:* every press makes an interval, and all have the same length. Do you need to merge them?

*Solution:* no. Each press adds light until it runs out or until the next press takes over, whichever comes first: the sum of `min(next - press, 4)`, and 4 for the last. Here 2 + 3 + 4 + 4 = 13. When all the lengths are equal, starts and ends come in the same order, and the merge shrinks to one `min`.

**8. Numbers into ranges.** A raffle seller has a heap of sold tickets: 7, 3, 4, 12, 5, 11, 3. Print them as ranges: 3 to 5, 7, 11 to 12.

*Hint:* these are closed ranges of whole numbers. What does "touching" mean for them?

*Solution:* two closed ranges touch when the next number is the last one plus 1. Remove the repeats and sort, then extend or open. Written half-open, as `[3, 6)` and `[7, 8)`, the tickets 3 to 5 and 7 have a visible gap between them, and the plus 1 disappears into the way the ranges are made.

#### Python
```python
def ticket_ranges(numbers):
    ranges = []
    for number in sorted(set(numbers)):
        if ranges and number == ranges[-1][1] + 1:
            ranges[-1][1] = number
        else:
            ranges.append([number, number])
    return ranges
```

#### JavaScript
```javascript
function ticketRanges(numbers) {
  const ranges = [];
  for (const number of [...new Set(numbers)].sort((a, b) => a - b)) {
    const last = ranges[ranges.length - 1];
    if (last && number === last[1] + 1) last[1] = number;
    else ranges.push([number, number]);
  }
  return ranges;
}
```

**9. How many pairs clash?** Program 2 of the debugging clinic tried to count the clashing pairs and got it wrong. For `[1, 10]`, `[2, 3]`, `[4, 5]` and `[5, 8]` the right number is 3.

*Hint:* count each pair once, at the moment when the later of the two begins.

*Solution:* when a booking starts, it clashes with every earlier one that is still running: those that have started, minus those that have ended. As on the ice rink, no pairing of starts with ends is needed, so sort them separately and let one index follow the other. Two bookings with the same start are counted once, because one of them comes second in the sorted order. This assumes that every booking has some length.

#### Python
```python
def clashing_pairs(bookings):
    starts = sorted(start for start, _ in bookings)
    ends = sorted(end for _, end in bookings)
    pairs = over = 0
    for begun, start in enumerate(starts):
        while ends[over] <= start:
            over += 1
        pairs += begun - over
    return pairs
```

#### JavaScript
```javascript
function clashingPairs(bookings) {
  const starts = bookings.map(([start]) => start).sort((a, b) => a - b);
  const ends = bookings.map(([, end]) => end).sort((a, b) => a - b);
  let pairs = 0;
  let over = 0;
  starts.forEach((start, begun) => {
    while (ends[over] <= start) over++;
    pairs += begun - over;
  });
  return pairs;
}
```

**10. Everything a little late.** A repairer has one bench. The jobs are planned as `[0, 30]`, `[20, 40]`, `[45, 60]` and `[50, 70]`, which do not fit. Jobs may be pushed back but not shortened, and keep their order of planned start. How much delay does each get?

*Hint:* what is the one thing you need to know about all the jobs before this one?

*Solution:* the moment when the bench becomes free. Each job starts at `max(planned start, free)` and `free` becomes its new end. The jobs run at 0 to 30, 30 to 50, 50 to 65 and 65 to 85, with delays of 0, 10, 5 and 15. The merge of Problem 2 keeps the *furthest end* and this keeps the *sum of what has been pushed*, so do not mix them up: here overlapping jobs add their lengths.

**11. The two who shared the most time.** Among the visitors to a mountain hut, which two were there together for longest? For the stays `[1, 6]`, `[3, 14]`, `[5, 9]`, `[8, 13]` and `[12, 16]` it is the second and the fourth, with 5 nights.

*Hint:* go through the stays in order of start. Of all the earlier visitors, which one shares the most time with the newcomer?

*Solution:* the time shared with an earlier visitor runs from the newcomer's start to the earlier of the two ends. The start is fixed, so the best partner is simply the one who stays *longest from here*, the latest end so far. One variable replaces the comparison with everybody. It is $O(n \log n)$, and the answer is 0 with no pair if nobody ever met.

#### Python
```python
def longest_shared(stays):
    ordered = sorted(stays)
    best = (0, None)
    longest = None
    for stay in ordered:
        if longest is not None:
            shared = min(longest[1], stay[1]) - stay[0]
            if shared > best[0]:
                best = (shared, [longest, stay])
        if longest is None or stay[1] > longest[1]:
            longest = stay
    return best
```

#### JavaScript
```javascript
function longestShared(stays) {
  let best = [0, null];
  let longest = null;
  for (const stay of [...stays].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    if (longest) {
      const shared = Math.min(longest[1], stay[1]) - stay[0];
      if (shared > best[0]) best = [shared, [longest, stay]];
    }
    if (!longest || stay[1] > longest[1]) longest = stay;
  }
  return best;
}
```

**12. Pay for the night hours.** Work between 22:00 and 6:00 earns a supplement. A shift is given in minutes from midnight of some first day, and may last for several days. How many of its minutes are night minutes? From 17:00 to 23:30 there are 90. From 20:00 on one day to 8:00 two days later there are 960.

*Hint:* you could intersect the shift with one night after another. Look at Problem 15 for something better.

*Solution:* let `before(t)` be the number of night minutes from the beginning up to `t`. Each full day has 480. In the last, unfinished day there are the minutes before 6:00, at most 360, and those after 22:00. The shift gets `before(end) - before(start)`. No loop over the days, and no special case for midnight. This works for any pattern that repeats.

#### Python
```python
def night_minutes(start, end):
    def before(minute):                    # night minutes from midnight of day 0
        days, rest = divmod(minute, 1440)
        return days * 480 + min(rest, 360) + max(0, rest - 1320)

    return before(end) - before(start)
```

#### JavaScript
```javascript
function nightMinutes(start, end) {
  function before(minute) { // night minutes from midnight of day 0
    const days = Math.floor(minute / 1440);
    const rest = minute - days * 1440;
    return days * 480 + Math.min(rest, 360) + Math.max(0, rest - 1320);
  }
  return before(end) - before(start);
}
```

**13. Quiet, please.** The pumps in a waterworks run at the same times every day, some of them past midnight. A sound recordist wants the longest stretch of the day in which no pump runs. For pumps that run 20 to 23, 6 to 9, 8 to 12 and 15 to 18, the quiet lasts from 23:00 for 7 hours.

*Hint:* cut the circle at midnight, and then do not forget that you cut it.

![A ring of 24 hours with four pump runs as arcs and the longest quiet stretch across midnight picked out](05-day-ring.svg)
<p align="center">Figure 19: On a ring there is one gap more than on a line: the one that contains the cut</p>

*Solution:* a run whose end is not after its start crosses midnight, so split it in two at the cut. Merge. The gaps lie between neighbours, and there is one more, from the last end of the day round to the first start of the next, which is that start plus 24 hours. If a pump runs through midnight, this last gap comes out as 0 and does no harm. With no pumps, the whole day is quiet. The listing expects minutes; for times in hours, as in the example, pass 24 as the length of the day.

#### Python
```python
def longest_daily_quiet(runs, day=1440):
    laid_out = []
    for start, end in runs:
        if start < end:
            laid_out.append([start, end])
        else:
            laid_out += [[start, day], [0, end]]
    noisy = downtime(laid_out)
    if not noisy:
        return [0, day]
    quiet = [[a[1], b[0]] for a, b in zip(noisy, noisy[1:])]
    quiet.append([noisy[-1][1], noisy[0][0] + day])
    begin, finish = max(quiet, key=lambda gap: gap[1] - gap[0])
    return [begin % day, finish - begin]
```

#### JavaScript
```javascript
function longestDailyQuiet(runs, day = 1440) {
  const laidOut = runs.flatMap(([start, end]) =>
    start < end ? [[start, end]] : [[start, day], [0, end]]);
  const noisy = downtime(laidOut);
  if (!noisy.length) return [0, day];
  let best = [0, -1];
  noisy.forEach(([, end], i) => {
    const next = i + 1 < noisy.length ? noisy[i + 1][0] : noisy[0][0] + day;
    if (next - end > best[1]) best = [end % day, next - end];
  });
  return best;
}
```

When shifts chain across several days and do not repeat, do not split them. Add 24 hours to an end that is smaller than its start and let the line run on, as the ship's night watch did.

**14. Rooms on a ring.** Problem 5 for runs that repeat every day: how do you find the highest number at once, and is that number of rooms enough?

*Hint:* the sweep begins with a counter of 0. Is that true at midnight? For the second part, think of the five sailors.

*Solution:* start the counter at the number of runs that cross midnight, those whose end is smaller than their start, and sweep one day. The result is a lower bound and may not be enough, as the sailors showed. But a good upper bound comes cheaply. Cut the ring at a moment when few runs are active, say `c` of them, and give each of these a room of its own. The rest form a line, where the highest count is enough. So the highest count plus `c` rooms always do. For the sailors, cut at 3:00, when only the first is on watch: 1 + 2 = 3 suits, which is also the least possible.

**15. One cancellation.** The hall is one room short. Which single meetings, if cancelled, would reduce the number of rooms needed? For the meetings of Problem 5 they are `[9, 11]`, `[10, 12]` and `[10, 11]`.

*Hint:* where must a meeting be running for its removal to help?

*Solution:* at *every* moment when the highest count is reached. A meeting is one unbroken interval, so it covers all of these periods exactly when it covers everything from the beginning of the first to the end of the last. Problem 7 gives the periods. If the busiest hours are 10 to 11 in the morning and 3 to 4 in the afternoon, only a meeting that runs through both will do, and often there is none.

#### Python
```python
def room_savers(meetings):
    peaks = all_bikes_out(meetings, max(1, rooms_needed(meetings)))
    if not peaks:
        return []
    first, last = peaks[0][0], peaks[-1][1]
    return [m for m, (start, end) in enumerate(meetings) if start <= first and last <= end]
```

#### JavaScript
```javascript
function roomSavers(meetings) {
  const peaks = allBikesOut(meetings, Math.max(1, roomsNeeded(meetings)));
  if (!peaks.length) return [];
  const [first, last] = [peaks[0][0], peaks[peaks.length - 1][1]];
  return meetings.flatMap(([start, end], m) => (start <= first && last <= end ? [m] : []));
}
```

**16. The towpath, stretch by stretch.** Volunteers clear a canal towpath and report each stretch as they finish it, often going over ground that others have done. After each report, say how many *new* metres have been cleared. For `[10, 20]`, `[30, 40]`, `[15, 35]` and `[0, 50]` the answers are 10, 10, 10 and 20.

*Hint:* keep the cleared stretches sorted and merged. A new report is Problem 3, and the old stretches it absorbs are ground already covered.

*Solution:* find the run of old stretches that meet the new one, by binary search. The new metres are the length of the joined stretch, less the lengths of the absorbed ones. One report may absorb hundreds of stretches, but each can be absorbed only once and then it is gone, so $n$ reports absorb at most $n$ stretches altogether. The Python cuts the run out with a slice; the JavaScript walks to it, which is simpler and does the same.

#### Python
```python
def widen_cleared(cleared, start, end):
    first = bisect.bisect_left(cleared, start, key=lambda stretch: stretch[1])
    last = bisect.bisect_right(cleared, end, key=lambda stretch: stretch[0])
    already = cleared[first:last]
    wide = [min([start, *(s for s, _ in already)]), max([end, *(e for _, e in already)])]
    cleared[first:last] = [wide]
    return wide[1] - wide[0] - sum(e - s for s, e in already)
```

#### JavaScript
```javascript
function widenCleared(cleared, start, end) {
  let first = 0;
  while (first < cleared.length && cleared[first][1] < start) first++;
  let last = first;
  let known = 0;
  let [from, to] = [start, end];
  while (last < cleared.length && cleared[last][0] <= end) {
    known += cleared[last][1] - cleared[last][0];
    from = Math.min(from, cleared[last][0]);
    to = Math.max(to, cleared[last][1]);
    last++;
  }
  cleared.splice(first, last - first, [from, to]);
  return to - from - known;
}
```

**17. Two aboard at all times.** On stormy nights the museum ship of Problem 11 needs two people aboard at every moment. With the same offers, and a watch from 20 to 31, how few volunteers are enough?

*Hint:* running Problem 11 twice, the second time with the offers that are left, is tempting. Try the offers `[0, 2]`, `[0, 4]`, `[2, 8]`, `[3, 8]` and a watch from 1 to 8.

*Solution:* the first run takes `[0, 4]` and `[2, 8]`, and the two that are left do not meet, so the second run fails although all four together would do. The first run is wasteful: it takes the best offers without thinking of the second person. Think of two places to be filled, both free at the start. Always look at the place that becomes empty *sooner*, and fill it with the offer that has begun and lasts longest. Here offers do leave the picture, since each can be used only once, so the single variable of Problem 11 becomes a heap with the latest end on top. For the night to 31, six volunteers are enough. Up to 32 it cannot be done, because after 31 only one person has offered.

#### Python
```python
def double_watch(offers, begin, finish):
    ordered = sorted(offers)
    waiting = []                           # (-end, start), latest end on top
    aboard = [begin, begin]                # when the two chosen people leave
    count = i = 0
    while min(aboard) < finish:
        soonest = min(aboard)
        while i < len(ordered) and ordered[i][0] <= soonest:
            heapq.heappush(waiting, (-ordered[i][1], ordered[i][0]))
            i += 1
        if not waiting or -waiting[0][0] <= soonest:
            return None
        aboard.remove(soonest)
        aboard.append(-heapq.heappop(waiting)[0])
        count += 1
    return count
```

#### JavaScript
```javascript
function doubleWatch(offers, begin, finish) {
  const ordered = [...offers].sort((a, b) => a[0] - b[0]);
  const waiting = []; // [-end], latest end on top
  const aboard = [begin, begin]; // when the two chosen people leave
  let count = 0;
  let i = 0;
  while (Math.min(...aboard) < finish) {
    const soonest = Math.min(...aboard);
    while (i < ordered.length && ordered[i][0] <= soonest) heapAdd(waiting, [-ordered[i++][1]]);
    if (!waiting.length || -waiting[0][0] <= soonest) return null;
    aboard[aboard.indexOf(soonest)] = -heapTake(waiting)[0];
    count++;
  }
  return count;
}
```

## Summary

Intervals become simple once you settle the edges and sort. Decide whether the end is included; this book uses half-open `[start, end)`, so touching intervals do not overlap but do merge into one period of activity. Two intervals overlap exactly when each starts before the other ends, and their common part runs from the later start to the earlier end. Convert whatever arrives in another form at the door.

Sorted by start, a scan only ever compares an interval with the most recent result: neighbours for clashes, the last merged period for unions, the common part for the fewest moments that meet everyone, three phases for an insertion. If one interval may lie inside another, break ties with the longest first. When you must choose among the intervals that have begun, one variable will do if none can leave, and a heap if they can.

A sweep breaks intervals into start and end events and carries a state from one to the next. The state may be a count, a pile of free bays, a set of people, a heap of limits, or a whole interval problem of its own. Events at the same time belong together: apply them all, then look. Counting does not need to know which end belongs to which start. Naming does, and an interval of no length can upset it.

If requests come one at a time, keep the order or the step graph up to date. If questions come one at a time, prepare: running totals over merged periods answer "how much?", and a tree with the latest end in each part answers "which ones?".

The proofs all have one shape. Say what you keep, what you throw away, and why nothing that starts later can need it. On a line that argument holds, and on a ring it may not.

Sorting dominates almost every interval problem, so $O(n \log n)$ is the usual answer, and the pass after it is linear.
