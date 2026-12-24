# 08. Heaps

A heap keeps one promise: the smallest item is always at hand. It does not keep the rest sorted, and that is what makes it cheap. Adding an item or removing the smallest takes $O(\log n)$ time, and looking at the smallest takes $O(1)$.

A *priority queue* is any collection where you can add items in any order and always take out the most urgent one next. A *heap*, more fully a binary min-heap, is the usual way to build one. With a million items, $\log_2 n$ is about 20, so an add or a removal costs at most about 20 swaps, against a million steps to find the smallest in an unsorted list.

This chapter first shows how a heap works inside, because that explains its costs. Six problems follow: keeping the best few, putting a nearly sorted stream in order, merging sorted streams, exploring a grid of choices in order, a running median and a simulation with two heaps.

## How the array hides a tree

A heap is drawn as a tree but stored as a plain list. The children of the item at position $i$ are at $2i + 1$ and $2i + 2$. Each parent is no larger than its children, so the smallest item has to be at position 0.

The tree is *complete*: every level is full except perhaps the last, which fills from the left. That is why a list can hold it with no gaps, level by level, and why the arithmetic works. Going the other way, the parent of position $i$ is at $\lfloor (i - 1) / 2 \rfloor$. A complete tree of $n$ items has about $\log_2 n$ levels, so any path from the root to a leaf is short.

![A heap of nine numbers drawn as a tree, with the same numbers stored in a list below](08-array-tree.svg)
<p align="center">Figure 1: The heap 2, 5, 3, 9, 6, 8, 4, 12, 10 as a tree and as a list. Lines join parents to children</p>

The rule only compares parents with children. Siblings can be in either order, and the list as a whole is not sorted: the 4 at position 6 comes after the 8 at position 5. That looseness is the point. Keeping a list fully sorted costs $O(n)$ per insertion, because items must shift. A heap only promises that the top is the smallest, and that promise can be repaired in $O(\log n)$.

## Adding and removing: sifting up and down

**Adding.** Put the new item in the next free place at the end of the list, which is the next leaf of the tree. It may be smaller than its parent. If so, swap them, and repeat from the new position until the parent is no larger or the item reaches the root. This is called *sifting up*. Adding 1 to the heap in Figure 1 puts it at position 9, under the 6; it swaps with the 6, then the 5, then the 2, and ends at the root after three swaps.

**Removing the smallest.** The root is the answer, but taking it leaves a hole at the top. Move the last item into the root, which keeps the tree complete, and then *sift it down*: while it is larger than either child, swap it with the *smaller* child.

Why the smaller child? After the swap, that child becomes the parent of its old sibling. If you swapped with the larger child instead, it would sit above a smaller sibling and break the rule.

![Three snapshots of removing the smallest item and sifting the last item down](08-sift-down.svg)
<p align="center">Figure 2: Removing the 2. The 10 moves to the root, then swaps with its smaller child twice: first the 3, then the 4</p>

As a list, the heap goes from `2, 5, 3, 9, 6, 8, 4, 12, 10` to `3, 5, 4, 9, 6, 8, 10, 12`. Both operations walk one path between the root and a leaf, so each costs $O(\log n)$.

**Building a heap from a whole list.** Pushing $n$ items one at a time costs $O(n \log n)$. There is a faster way, called *heapify*: sift down every item that has children, starting from the last such item and working back to the root. It is $O(n)$, which surprises most people. Half the items are leaves and do no work at all; a quarter can sink at most one level; an eighth at most two; and so on. The total is at most $n/4 \cdot 1 + n/8 \cdot 2 + n/16 \cdot 3 + \dots$, which never exceeds $n$.

| Operation | Cost | Why |
| --- | --- | --- |
| Look at the smallest | $O(1)$ | It is at position 0 |
| Add | $O(\log n)$ | One path upwards |
| Remove the smallest | $O(\log n)$ | One path downwards |
| Build from $n$ items | $O(n)$ | Most items are near the bottom |
| Find or remove an arbitrary item | $O(n)$ | The heap has no order to search by |

## Heaps in each language

Python ships with `heapq`, a set of functions that treat an ordinary list as a min-heap.

| Function | What it does |
| --- | --- |
| `heappush(h, x)` | Add `x` |
| `heappop(h)` | Remove and return the smallest |
| `h[0]` | Look at the smallest without removing it |
| `heapify(h)` | Turn a list into a heap in place, in $O(n)$ |
| `heapreplace(h, x)` | Pop the smallest, then push `x`, in one sift; faster than the two calls |
| `heappushpop(h, x)` | Push `x`, then pop the smallest; returns `x` itself if `x` is smallest |
| `nsmallest(k, items)`, `nlargest(k, items)` | The `k` best, using a heap of size `k` |

Two habits make `heapq` easy to use. For a *max-heap*, push negated numbers and negate again when you pop; Python 3.14 added `heappush_max` and its friends, but negation works on every version. And push tuples to order by several things at once: `(finish_time, oven)` orders by time and breaks ties by oven number. If a tie reaches an item that cannot be compared, such as a dictionary, Python raises a `TypeError`, so put a unique number, such as a position, before any such payload.

JavaScript has no built-in heap, so this chapter uses a small one. It takes an optional *comparator*, `before(a, b)`, which says whether `a` belongs nearer the root than `b`. The default, `<`, is right for numbers but wrong for arrays, which JavaScript compares as text: `[10] < [9]` is `true`, because `"10"` sorts before `"9"`. So the listing also has `tupleBefore`, which compares arrays item by item, as Python compares tuples.

```javascript
class MinHeap {
  constructor(before = (a, b) => a < b) {
    this.items = [];
    this.before = before;
  }
  get size() {
    return this.items.length;
  }
  peek() {
    return this.items[0];
  }
  push(value) {
    const a = this.items;
    let i = a.push(value) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.before(a[i], a[parent])) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      while (true) {
        let least = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < a.length && this.before(a[child], a[least])) least = child;
        }
        if (least === i) break;
        [a[least], a[i]] = [a[i], a[least]];
        i = least;
      }
    }
    return top;
  }
}

function tupleBefore(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}
```

`push` is sift-up and `pop` is sift-down, line for line as described above; `(i - 1) >> 1` halves and rounds down, giving the parent. Popping an empty heap returns `undefined`, as `Array.prototype.pop` does. A JavaScript interview that needs a heap will expect you to write this, so practise it.

## When it fits

| What the statement says | What the heap holds |
| --- | --- |
| "top `k`", "`k` largest", "`k` closest", "`k` most frequent" | A board of `k` places, weakest on top |
| "merge `k` sorted lists", "combine sorted feeds" | One entry per source: its next unread item |
| "always take the cheapest", "combine the two smallest" | Every choice still open |
| "schedule", "next free", "earliest deadline", "simulate" | Events by time, or resources by when they become free |
| "median", "middle value as items arrive" | Two heaps, one for each half |
| "`k`-th smallest sum", "next best combination" | A frontier of candidates, grown lazily |

Signals that point elsewhere matter as much.

| You need | Reach for |
| --- | --- |
| Only the smallest or largest item | One pass, no extra structure |
| The best `k` from many items | A heap of size `k` |
| The next smallest, again and again, while items arrive | A heap |
| Everything in order, once | A sort |
| The `k`-th smallest once, with all items in memory | Quickselect, $O(n)$ on average |
| To find, delete or range over arbitrary items | A sorted structure or balanced tree, Chapter 10 |
| Priorities that are small whole numbers | An array of buckets, one per priority |

## Four templates and their invariants

**The board.** To keep the `k` largest items of a stream, keep a min-heap of at most `k` items. Invariant: *after each item, the heap holds the `k` largest items seen so far, and its root is the smallest of them, the `k`-th largest overall*. A new item only has to beat the root.

**The merge front.** To merge sorted sources, keep one entry per source in a min-heap. Invariant: *the heap holds exactly the earliest unread item of every source that still has one*. So its root is the earliest unread item anywhere.

**Greedy next.** To repeatedly act on the cheapest open choice, keep every open choice in a min-heap. Invariant: *the heap holds every choice not yet taken*. Pop, act, and push whatever new choices the action creates. Chapter 14, Greedy Choices, uses this to bind stacks of pages in the cheapest order, and the last exercise below needs it.

**Two halves.** To track a median, keep the smaller half in a max-heap and the larger half in a min-heap. Invariant: *every item in the lower half is no larger than every item in the upper half, and the halves differ in size by at most one*. The median sits at one or both tops.

## Problem 1: The longest calls

A phone system wants the `k` longest calls from a stream that is too long to store. Return them longest first. Oddly, the right tool is a heap that exposes the *shortest* call.

With durations in seconds `12, 3, 45, 7, 30, 45, 2, 19` and `k = 3`, the answer is `[45, 45, 30]`.

**The slow way.** Store every call and sort: $O(n \log n)$ time and $O(n)$ memory. For a year of calls on a busy exchange, the memory is the real problem.

**The insight.** Think of the heap as a leaderboard with `k` places. A new call only has to beat the weakest entry on the board, and the smallest item is exactly that entry. If it wins, the weakest entry leaves and the newcomer takes its place.

| Call | Action | Board afterwards, as a heap list | Weakest |
| --- | --- | --- | --- |
| 12 | room left: push | 12 | 12 |
| 3 | room left: push | 3, 12 | 3 |
| 45 | room left: push | 3, 12, 45 | 3 |
| 7 | 7 beats 3: replace | 7, 12, 45 | 7 |
| 30 | 30 beats 7: replace | 12, 30, 45 | 12 |
| 45 | 45 beats 12: replace | 30, 45, 45 | 30 |
| 2 | loses to 30 | unchanged | 30 |
| 19 | loses to 30 | unchanged | 30 |

### Python
```python
import heapq

def longest_calls(durations, k):
    board = []
    for duration in durations:
        if len(board) < k:
            heapq.heappush(board, duration)
        elif board and duration > board[0]:
            heapq.heapreplace(board, duration)
    return sorted(board, reverse=True)
```

### JavaScript
```javascript
function longestCalls(durations, k) {
  const board = new MinHeap();
  for (const duration of durations) {
    if (board.size < k) {
      board.push(duration);
    } else if (board.size && duration > board.peek()) {
      board.pop();
      board.push(duration);
    }
  }
  return board.items.sort((a, b) => b - a);
}
```

`heapreplace` pops the smallest and pushes the newcomer in a single sift. The check `duration > board[0]` must come first: `heapreplace` always removes the root, even when the newcomer is smaller, so without the check a 2-second call would push a 30-second one off the board. The `board and` guard handles `k = 0`, when `board[0]` does not exist. The final sort costs $O(k \log k)$; JavaScript may sort the heap's own list, as the board is finished.

**Complexity.** For $n$ calls the time is $O(n \log k)$, and memory stays at $O(k)$ however long the stream runs. In practice it is faster: once the board holds long calls, most newcomers lose after one comparison.

**Edge cases.** `k = 0` gives an empty list. `k` larger than the number of calls gives them all, sorted. Ties are kept by value; if the board held call records instead of numbers, the strict `>` would keep the earliest of equally long calls.

| Approach | Time | Memory | When it wins |
| --- | --- | --- | --- |
| Sort everything | $O(n \log n)$ | $O(n)$ | Everything fits in memory and you need it sorted anyway |
| Board of size `k` | $O(n \log k)$ | $O(k)$ | A stream, or memory is tight |
| Quickselect | $O(n)$ on average | $O(n)$ | All in memory, order of the `k` not needed |
| Count per second | $O(n + \text{range})$ | $O(\text{range})$ | Whole seconds with a known cap |

## Problem 2: Readings that arrive a little late

A hilltop weather station sends readings over a radio link, each stamped with the second it was taken. Delays on the link mean the readings arrive slightly out of order, but never badly: each one arrives at most `k` places away from where it belongs in time order. Put them back in order while holding no more than `k + 1` readings at once. If a reading turns out to be later than promised, report an error rather than a wrong order.

With stamps `3, 1, 2, 6, 4, 5, 9, 7, 8` and `k = 2`, the answer is `1, 2, …, 9`. The 3 arrives first but belongs third, two places away.

**The slow way.** Collect everything and sort: $O(n \log n)$ time, $O(n)$ memory and no output until the stream ends. Insertion sort manages $O(n \cdot k)$ on nearly sorted data, but it also needs the whole list.

**The insight.** Which reading belongs first? It is at most `k` places from position 0, so it is among the first `k + 1` arrivals. So read `k + 1` readings into a min-heap and pop the smallest: that is the first in order. Each new arrival then lets exactly one more reading out. The invariant is: *after reading arrival `i`, the heap holds every reading so far that has not been sent out, and its smallest is the reading that belongs at position `i − k`*. That reading arrived at most `k` places after its own position, so by now it has arrived, and everything that belongs before it has already gone.

| Arrives | Heap afterwards, sorted | Sent out |
| --- | --- | --- |
| 3 | 3 | |
| 1 | 1, 3 | |
| 2 | 2, 3 | 1 |
| 6 | 3, 6 | 2 |
| 4 | 4, 6 | 3 |
| 5 | 5, 6 | 4 |
| 9 | 6, 9 | 5 |
| 7 | 7, 9 | 6 |
| 8 | 8, 9 | 7 |
| end | | 8, 9 |

### Python
```python
def restore_order(readings, k):
    held, ordered = [], []
    for reading in readings:
        heapq.heappush(held, reading)
        if len(held) > k:
            ordered.append(heapq.heappop(held))
            if len(ordered) > 1 and ordered[-2] > ordered[-1]:
                raise ValueError("a reading arrived more than k places late")
    while held:
        ordered.append(heapq.heappop(held))
    return ordered
```

### JavaScript
```javascript
function restoreOrder(readings, k) {
  const held = new MinHeap();
  const ordered = [];
  for (const reading of readings) {
    held.push(reading);
    if (held.size > k) {
      ordered.push(held.pop());
      const n = ordered.length;
      if (n > 1 && ordered[n - 2] > ordered[n - 1]) {
        throw new Error("a reading arrived more than k places late");
      }
    }
  }
  while (held.size) ordered.push(held.pop());
  return ordered;
}
```

Why does the check catch a broken promise? A reading more than `k` places late is still missing when its turn comes, so something larger goes out first, and when the late one is finally sent the output steps backwards. A reading that arrives *early* does no harm: it waits in the heap until its turn.

**Complexity.** Each reading is pushed and popped once in a heap of at most `k + 1`: $O(n \log k)$ time and $O(k)$ memory besides the output. In Python, `heappushpop` would combine the push and pop into one sift.

**Edge cases.** With `k = 0` the readings are already in order and pass straight through. With `k` at least the number of readings, this becomes a full heap sort. Equal stamps are fine. Problem 3 is the same idea turned around: instead of one stream that is nearly sorted, many streams that are each fully sorted.

## Problem 3: Merging the gate logs

A stadium has several ticket gates. Each gate writes a log of `(second, ticket)` entries in time order. Produce one log in time order. When two entries have the same second, the one from the lower-numbered gate comes first, and entries from one gate keep their order.

| Gate | Log |
| --- | --- |
| 0 | (5, A17), (9, A02), (14, A40) |
| 1 | (3, B11), (9, B05) |
| 2 | (7, C30), (8, C31), (20, C02) |

The merged log is `(3, B11), (5, A17), (7, C30), (8, C31), (9, A02), (9, B05), (14, A40), (20, C02)`.

**The slow way.** Join the logs and sort: $O(N \log N)$ for $N$ entries, with everything in memory. Or scan the fronts of all $k$ logs on every step: $O(N \cdot k)$, fine for 3 gates but not for 300.

**The insight.** At any moment, the next entry of the merged log must be at the front of one of the gate logs. Every other entry has an earlier one in front of it. So only $k$ entries are ever candidates. Keep them in a heap ordered by `(second, gate)`. Pop the smallest, write it out, and push the next entry from the same gate.

The heap entries are `(second, gate, position)`. The gate number breaks ties as the statement asks, and since a gate never has two entries in the heap at once, the position is never needed for ordering and the ticket text is never compared.

| Popped | Written out | Pushed from the same gate | Heap afterwards |
| --- | --- | --- | --- |
| (3, gate 1) | (3, B11) | (9, gate 1) | (5, 0) (7, 2) (9, 1) |
| (5, gate 0) | (5, A17) | (9, gate 0) | (7, 2) (9, 0) (9, 1) |
| (7, gate 2) | (7, C30) | (8, gate 2) | (8, 2) (9, 0) (9, 1) |
| (8, gate 2) | (8, C31) | (20, gate 2) | (9, 0) (9, 1) (20, 2) |
| (9, gate 0) | (9, A02) | (14, gate 0) | (9, 1) (14, 0) (20, 2) |
| (9, gate 1) | (9, B05) | gate 1 is finished | (14, 0) (20, 2) |
| (14, gate 0) | (14, A40) | gate 0 is finished | (20, 2) |
| (20, gate 2) | (20, C02) | gate 2 is finished | empty |

### Python
```python
def merge_gate_logs(logs):
    front = [(log[0][0], gate, 0) for gate, log in enumerate(logs) if log]
    heapq.heapify(front)
    merged = []
    while front:
        _, gate, pos = heapq.heappop(front)
        merged.append(logs[gate][pos])
        if pos + 1 < len(logs[gate]):
            heapq.heappush(front, (logs[gate][pos + 1][0], gate, pos + 1))
    return merged
```

### JavaScript
```javascript
function mergeGateLogs(logs) {
  const front = new MinHeap(tupleBefore);
  logs.forEach((log, gate) => {
    if (log.length) front.push([log[0][0], gate, 0]);
  });
  const merged = [];
  while (front.size) {
    const [, gate, pos] = front.pop();
    merged.push(logs[gate][pos]);
    if (pos + 1 < logs[gate].length) front.push([logs[gate][pos + 1][0], gate, pos + 1]);
  }
  return merged;
}
```

The result is what a *stable* sort of the joined logs by second would give, stable meaning that equal keys keep their original order, which makes it easy to test.

**Complexity.** Each of the $N$ entries is pushed and popped once, in a heap of at most $k$ entries: $O(N \log k)$ time and $O(k)$ extra space besides the output. With 300 gates, $\log_2 300$ is about 8, against 300 for scanning the fronts.

**Edge cases.** No logs, or only empty logs, give an empty result. One log comes back unchanged. Python's `heapq.merge` does the same lazily, so it works on files far bigger than memory; mention it, then write your own if asked.

## Problem 4: The cheapest return journeys

A rail booking site pairs an outbound train with a return train. Outbound fares and return fares, in pence, are each sorted cheapest first. List the `k` cheapest pairings, cheapest first, as `(total, outbound, back)`. When two cost the same, the lower outbound number comes first, then the lower return number.

With outbound fares `[2150, 2400, 2900]`, return fares `[1800, 1950, 2600]` and `k = 5`, the answer is `(3950, 0, 0), (4100, 0, 1), (4200, 1, 0), (4350, 1, 1), (4700, 2, 0)`.

Chapter 6, Binary Search, finds the *price* of the `k`-th cheapest pairing without listing any. Here the site needs the pairings themselves, in order.

**The slow way.** Work out every pairing and sort. With 1,000 trains each way that is a million pairings to find five.

**The insight.** Lay the pairings out as a grid, with a row per outbound train and a column per return train. Every row is sorted, because return fares are sorted. So each row is a sorted list, and the problem is Problem 3 again: merge the rows and stop after `k` items. The only difference is that the rows are never written out. Each next entry is worked out when it is needed.

Two refinements keep it small. Only the first `k` rows matter, because the `k` pairings `(0, 0), (1, 0), …, (k − 1, 0)` already cost no more than any pairing with a later outbound train. And each row enters the heap at its first column, so the heap never holds more than `min(k, outbound trains)` entries.

![A three-by-three grid of journey totals with five cells taken and three waiting in the heap](08-journey-grid.svg)
<p align="center">Figure 3: The grid of totals. The five cheapest are taken in the numbered order; the outlined cells are still waiting in the heap, and the last cell is never looked at</p>

| Popped | Pushed: the next return train for the same outbound | Heap afterwards |
| --- | --- | --- |
| | start: first column of each row | 3950, 4200, 4700 |
| 3950 (0, 0) | 4100 (0, 1) | 4100, 4200, 4700 |
| 4100 (0, 1) | 4750 (0, 2) | 4200, 4700, 4750 |
| 4200 (1, 0) | 4350 (1, 1) | 4350, 4700, 4750 |
| 4350 (1, 1) | 5000 (1, 2) | 4700, 4750, 5000 |
| 4700 (2, 0) | 4850 (2, 1) | 4750, 4850, 5000 |

### Python
```python
def cheapest_round_trips(out_fares, back_fares, k):
    if not out_fares or not back_fares or k <= 0:
        return []
    rows = min(k, len(out_fares))
    front = [(out_fares[i] + back_fares[0], i, 0) for i in range(rows)]
    heapq.heapify(front)
    trips = []
    while front and len(trips) < k:
        total, i, j = heapq.heappop(front)
        trips.append((total, i, j))
        if j + 1 < len(back_fares):
            heapq.heappush(front, (out_fares[i] + back_fares[j + 1], i, j + 1))
    return trips
```

### JavaScript
```javascript
function cheapestRoundTrips(outFares, backFares, k) {
  if (!outFares.length || !backFares.length || k <= 0) return [];
  const front = new MinHeap(tupleBefore);
  const rows = Math.min(k, outFares.length);
  for (let i = 0; i < rows; i++) front.push([outFares[i] + backFares[0], i, 0]);
  const trips = [];
  while (front.size && trips.length < k) {
    const [total, i, j] = front.pop();
    trips.push([total, i, j]);
    if (j + 1 < backFares.length) front.push([outFares[i] + backFares[j + 1], i, j + 1]);
  }
  return trips;
}
```

The heap key `(total, outbound, back)` gives the tie order the statement asks for, with no extra code.

**Complexity.** Seeding is $O(r)$ for $r = \min(k, \text{outbound trains})$ rows. Then there are $k$ pops and at most $k$ pushes on a heap of at most $r$ entries: $O(k \log r)$ in all. Space is $O(r)$ for the heap plus the answer.

**Edge cases.** An empty fare list, or `k` of 0, gives an empty list. If `k` is more than the number of pairings, every pairing is returned, in order. Equal totals are fine, since the tuple breaks ties.

A more general version starts with only `(0, 0)` and, after taking `(i, j)`, pushes both `(i + 1, j)` and `(i, j + 1)`, with a set to stop a cell being pushed twice. It works for any grid sorted along rows and columns, and it is the same best-first idea as the shortest-path search of Chapter 11, Graphs.

## Problem 5: A live median at the finish line

At a fun run, finishing times in seconds arrive as runners cross the line. After each runner, the big screen shows the median time so far: the middle time, or the average of the two middle times when the count is even.

With times `1802, 1655, 2210, 1930, 1700, 2045`, the screen shows `1802, 1728.5, 1802, 1866, 1802, 1866`.

**The slow way.** Keep the times in a sorted list and insert each new one in its place. Binary search finds the place in $O(\log n)$, but shifting the later items takes $O(n)$, so $n$ runners cost $O(n^2)$: about 100 million shifts for 20,000 runners. Python's `bisect.insort` shifts with a fast memory copy, so for a few thousand runners it is fine and simpler; the heap version is the one that scales.

**The insight.** The median depends only on the boundary between the faster half and the slower half. Keep the faster half in a max-heap called `low` and the slower half in a min-heap called `high`, so the two times at the boundary sit at the two tops. Keep two rules: every time in `low` is no larger than every time in `high`, and `low` has as many times as `high` or one more. The median is then the top of `low` when the count is odd, and the average of both tops when it is even.

Adding a time takes three steps, each $O(\log n)$:

1. Push the new time into `low`, and at once move the largest time in `low` across to `high`. Whatever the new time was, the ordering rule now holds, because only `low`'s largest crossed over.
2. If `high` now has more times than `low`, move its smallest back to `low`.
3. Read the median from the tops.

Python has no max-heap in older versions, so `low` holds negated times. `heappushpop` does step 1's push and pop in one operation.

![Two heaps on either side of a boundary, with the median between their tops](08-two-halves.svg)
<p align="center">Figure 4: After six runners. The faster half keeps its slowest time on top; the slower half keeps its fastest time on top; the median is the average of the two tops</p>

| Time | `low`, faster half | `high`, slower half | Median |
| --- | --- | --- | --- |
| 1802 | 1802 | | 1802 |
| 1655 | 1655 | 1802 | 1728.5 |
| 2210 | 1655, 1802 | 2210 | 1802 |
| 1930 | 1655, 1802 | 1930, 2210 | 1866 |
| 1700 | 1655, 1700, 1802 | 1930, 2210 | 1802 |
| 2045 | 1655, 1700, 1802 | 1930, 2045, 2210 | 1866 |

Look at the 1700. Step 1 pushes it into `low` and moves `low`'s largest, the 1802, to `high`. Now `high` has three times to `low`'s two, so step 2 moves the 1802 straight back, and it stays the median.

### Python
```python
def median_finish_times(times):
    low, high = [], []                     # low holds negated times
    medians = []
    for t in times:
        heapq.heappush(high, -heapq.heappushpop(low, -t))
        if len(high) > len(low):
            heapq.heappush(low, -heapq.heappop(high))
        if len(low) > len(high):
            medians.append(-low[0])
        else:
            medians.append((-low[0] + high[0]) / 2)
    return medians
```

### JavaScript
```javascript
function medianFinishTimes(times) {
  const low = new MinHeap((a, b) => a > b); // the largest on top
  const high = new MinHeap();
  const medians = [];
  for (const t of times) {
    low.push(t);
    high.push(low.pop());
    if (high.size > low.size) low.push(high.pop());
    medians.push(low.size > high.size ? low.peek() : (low.peek() + high.peek()) / 2);
  }
  return medians;
}
```

**Complexity.** $O(\log n)$ per runner and $O(n \log n)$ in total. Memory is $O(n)$, since every time is kept; the median can depend on any of them.

**Edge cases.** With one runner, the median is that runner's time. Equal times are fine, since the rules use "no larger". With an even count the answer may not be a whole number, so Python returns a float such as `1728.5`; if the screen shows whole seconds, decide how to round and say so.

## Problem 6: Ovens in a bakery

A bakery has `m` ovens, numbered from 0. Trays of dough become ready at known minutes, listed in order with how long each must bake. Trays go into ovens in the order listed. A ready tray goes into the *lowest-numbered* idle oven. If every oven is busy, it waits for the first oven to finish, taking the lowest number if several finish together. A tray never jumps ahead of an earlier tray. For each tray, report the oven it uses and the minute it comes out.

With 3 ovens and trays (ready, bake) of `(0, 40), (0, 30), (0, 25), (35, 10), (36, 10), (38, 5), (39, 5)`, the answer is `(0, 40), (1, 30), (2, 25), (1, 45), (2, 46), (0, 45), (0, 50)`.

**The slow way.** For each tray, scan all `m` ovens: $O(n \cdot m)$. For six ovens that is perfectly good; the heap version matters when the "ovens" are 5,000 machines in a data centre and the "trays" are millions of jobs.

**The insight.** The statement asks two different questions. "Which idle oven has the lowest number?" orders ovens by number. "Which busy oven finishes first?" orders them by finishing time. One heap cannot answer both, so keep two:

- `idle`: the numbers of idle ovens, smallest on top;
- `busy`: `(finish minute, oven)` pairs, earliest on top, ties broken by number.

For each tray, first move every busy oven that has finished by the tray's ready minute into `idle`. Then, if `idle` is not empty, take its lowest number and start now. Otherwise take the top of `busy` and start when it finishes. Either way, push the oven back into `busy` with its new finishing minute.

Why can a single heap of finishing times not work? At minute 35 in the example, oven 2 has been idle since 25 and oven 1 since 30. Both are free, and the rule says oven 1. A heap ordered by finishing time would offer oven 2.

| Tray (ready, bake) | Moved from busy to idle | Oven chosen | Starts | Out at | Busy afterwards |
| --- | --- | --- | --- | --- | --- |
| (0, 40) | | 0, idle | 0 | 40 | (40, 0) |
| (0, 30) | | 1, idle | 0 | 30 | (30, 1) (40, 0) |
| (0, 25) | | 2, idle | 0 | 25 | (25, 2) (30, 1) (40, 0) |
| (35, 10) | ovens 2 and 1 | 1, lowest idle | 35 | 45 | (40, 0) (45, 1) |
| (36, 10) | | 2, idle | 36 | 46 | (40, 0) (45, 1) (46, 2) |
| (38, 5) | none free | 0, first to finish | 40 | 45 | (45, 0) (45, 1) (46, 2) |
| (39, 5) | none free | 0, wins the tie at 45 | 45 | 50 | (45, 1) (46, 2) (50, 0) |

The last two rows show waiting: the tray ready at 38 waits for oven 0 at 40, and the tray ready at 39 finds ovens 0 and 1 both finishing at 45 and takes oven 0.

### Python
```python
def oven_schedule(ovens, trays):
    if ovens < 1:
        raise ValueError("need at least one oven")
    idle = list(range(ovens))              # sorted, so already a heap
    busy = []                              # (finish minute, oven)
    plan = []
    for ready, bake in trays:
        while busy and busy[0][0] <= ready:
            heapq.heappush(idle, heapq.heappop(busy)[1])
        if idle:
            oven, start = heapq.heappop(idle), ready
        else:
            start, oven = heapq.heappop(busy)
        heapq.heappush(busy, (start + bake, oven))
        plan.append((oven, start + bake))
    return plan
```

### JavaScript
```javascript
function ovenSchedule(ovens, trays) {
  if (ovens < 1) throw new Error("need at least one oven");
  const idle = new MinHeap();
  for (let oven = 0; oven < ovens; oven++) idle.push(oven);
  const busy = new MinHeap(tupleBefore); // [finish minute, oven]
  const plan = [];
  for (const [ready, bake] of trays) {
    while (busy.size && busy.peek()[0] <= ready) idle.push(busy.pop()[1]);
    let oven;
    let start;
    if (idle.size) {
      oven = idle.pop();
      start = ready;
    } else {
      [start, oven] = busy.pop();
    }
    busy.push([start + bake, oven]);
    plan.push([oven, start + bake]);
  }
  return plan;
}
```

Why does a waiting tray never overtake an earlier one? When a tray waits, every oven stays busy until at least the minute it starts, so the next tray can only start at that minute or later. Start times never go backwards, and the order holds without an extra queue.

**Complexity.** Each tray causes one push and at most one pop on `busy`, and each move from `busy` to `idle` matches an earlier push. So $n$ trays cost $O((n + m) \log m)$, and memory is $O(m)$ besides the plan.

**Edge cases.** With more ovens than trays, no tray waits. A bake time of 0 frees the oven at once. Zero ovens is an error rather than an endless wait.

## Variations

**Top `k` by frequency.** Count each item with a hash map, as in Chapter 3, then keep a board of size `k` ordered by count. With ties broken alphabetically, `heapq.nsmallest(k, counts.items(), key=lambda kv: (-kv[1], kv[0]))` does it in one line. Since no count exceeds $n$, an array of buckets indexed by count also works, in $O(n)$.

**Lazy deletion.** Heaps cannot remove an arbitrary item cheaply. When an item is cancelled, note it in a set or a counter, and when it reaches the top later, discard it and pop again. This keeps every operation $O(\log n)$ at the cost of some dead entries. The same trick replaces "decrease the priority of an item", which `heapq` lacks: push the item again with its new priority and skip the stale copy when it surfaces. Chapter 11 uses this in shortest paths.

## Common slips

- **Using the wrong kind of heap for the board.** For the `k` *largest*, the board needs the *smallest* on top, because that is the entry a newcomer must beat. A max-heap would need all $n$ items.
- **Comparing arrays with `<` in JavaScript.** It compares them as text. Always pass a comparator for arrays.
- **Assuming the heap list is sorted.** Only position 0 is certain. Iterating over a heap does not give sorted order; pop, or sort a copy.
- **Calling `heapreplace` without checking.** It always removes the root, even when the newcomer is smaller.

## Explaining it in an interview

Start from what is repeatedly needed: "I need the cheapest open choice, again and again, while new choices appear, so a heap fits." Then say what the heap holds and state its invariant: "The heap holds the earliest unread entry of every gate, so the top is the earliest unread entry anywhere."

Give the costs with their reason: "Each entry is pushed and popped once, and the heap never holds more than $k$ entries, so it's $O(N \log k)$." In JavaScript, say early that you will write a small heap class; in Python, say how ties are broken and whether you negate for a max-heap. Then trace a few steps, writing the heap's contents in sorted order for readability, and mention empty input, `k` of 0 and ties.

### Follow-up questions

**Why is heapify $O(n)$ when $n$ pushes are $O(n \log n)$?** Pushing sifts each new item *up* from the bottom, and most items live near the bottom, so many travel far. Heapify sifts items *down*, and most items are already near the bottom, so most travel a short way. The sum of the distances is less than $n$.

**Can you find the `k` largest faster than $O(n \log k)$?** Quickselect partitions the list around a pivot, as quicksort does, but only recurses into the side that holds the `k`-th item. It is $O(n)$ on average and $O(n^2)$ in the worst case, needs all items in memory, and rearranges them. For a stream, the board is the right answer.

**How would you merge 1,000 sorted files of 1 GB each with 1 GB of memory?** Problem 3 with buffers: read each file in blocks of about 1 MB, keep a heap of the 1,000 front entries, and write the output in large blocks. The heap is tiny; the memory goes on buffers.

**For the late readings, why not just use insertion sort?** It is $O(n \cdot k)$ and works in place, so for `k` of 5 or 10 it is often faster in practice than a heap. For `k` of 1,000 the heap's $O(n \log k)$ wins by about a hundred times, and only the heap works on a stream without holding everything.

## Try it

1. **Nearest charging points.** Given the positions of charging points and a depot, return the `k` nearest.

   *Hint:* the board's weakest entry is the farthest.

   *Solution:* keep a max-heap of size `k` keyed by squared distance; in Python, push `(-d2, index)`. A new point replaces the root when it is nearer. $O(n \log k)$ time, $O(k)$ space.

2. **A rota with no back-to-back shifts.** Given how many shifts each volunteer must take, list the shifts so that nobody works two in a row, or report that it cannot be done.

   *Hint:* give the next shift to whoever has the most left, but not to whoever had the last one.

   *Solution:* keep a max-heap of `(remaining, name)`. Pop the top; if it is the person who worked last, pop the next one instead and push the first back. If nobody else is available, it is impossible. It can be done exactly when the largest count is at most one more than all the others added together.

3. **The fewest stops at springs.** A hiker sets out on a trail `D` kilometres long, carrying water for `c` kilometres, and can carry as much as she likes. Springs along the trail, sorted by distance, each give water for a different number of kilometres. What is the fewest springs she must stop at?

   *Hint:* walk as far as the water lasts, and only "decide" to have stopped at a spring once it runs out.

   *Solution:* as you pass each reachable spring, push its kilometres into a max-heap. When the water cannot reach the next spring or the end, pop the best spring passed, count a stop, and add its kilometres. If the heap is empty when you need it, the walk is impossible. Unlike the charging stops in Chapter 14, each stop gives a different amount, which is why the choice needs a heap. $O(n \log n)$.

## Summary

A heap keeps the smallest item at the top of a list-shaped tree and repairs itself in $O(\log n)$ after each change. Use it when you need the most urgent item again and again while items keep arriving. Four templates cover most problems: a board of size `k` with the weakest on top, a merge front with one entry per source, a greedy loop that always takes the cheapest open choice, and two heaps that hold the halves of the data.

Decide what goes in the heap and how ties break before writing code; in Python, tuples do the tie-breaking, and in JavaScript a comparator does. Remember that only the top is in order, that a max-heap is a min-heap with the order reversed, and that when a problem asks two questions with different orders, as the bakery does, it may need two heaps.
