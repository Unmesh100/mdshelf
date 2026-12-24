# 08. Heaps

A heap keeps one promise: the smallest item is always at hand. It does not keep the rest sorted, and that is what makes it cheap. Adding an item or removing the smallest takes $O(\log n)$ time, and looking at the smallest takes $O(1)$.

A *priority queue* is any collection where you can add items in any order and always take out the most urgent one next. A *heap*, more fully a binary min-heap, is the usual way to build one. With a million items, $\log_2 n$ is about 20, so an add or a removal costs at most about 20 swaps, against a million steps to find the smallest in an unsorted list.

This chapter first shows how a heap works inside, because that explains its costs. Then come eighteen problems. The first six cover the uses met most often: keeping the best few, putting a nearly sorted stream in order, merging sorted streams, exploring a grid of choices in order, a running median, and a simulation with two heaps. The other twelve each add one idea, such as taking back a choice you regret, inventing the next candidates yourself, or changing the priority of something that is already in the heap.

## How to read this chapter

The chapter is long and is meant to be read in pieces. Everything after Problem 6 assumes the first half; within the second half, each problem says which earlier ones it leans on.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 3, then Problems 5 and 6, then exercises 1, 3, 4 and 5 | 30 minutes |
| Second | Problem 4, "Why the top is enough", Problems 7 to 13 | 35 minutes |
| Third | Problems 14 to 18, "Counting the steps", the harder exercises | 35 minutes |
| The night before an interview | The four templates, the debugging clinic, "Which pattern is it?", and the two mock interviews | 25 minutes |

For each problem, stop after the example and try to finish one sentence: "the heap holds ..., with the ... on top". Nearly every design decision in this chapter is contained in those two gaps, and most of the bugs come from filling them carelessly. If the sentence comes easily, write the loop; if not, read on to the paragraph called "The insight" and try again from there.

If you write JavaScript, do not skip the listing of `MinHeap`. The language has no heap of its own, and later listings use this one.

## How the array hides a tree

A heap is drawn as a tree but stored as a plain list. The children of the item at position $i$ are at $2i + 1$ and $2i + 2$. Each parent is no larger than its children, so the smallest item has to be at position 0.

The tree is *complete*: every level is full except perhaps the last, which fills from the left. That is why a list can hold it with no gaps, level by level, and why the arithmetic works. Going the other way, the parent of position $i$ is at $\lfloor (i - 1) / 2 \rfloor$. A complete tree of $n$ items has about $\log_2 n$ levels, so any path from the root to a leaf is short.

![A heap of nine numbers drawn as a tree, with the same numbers stored in a list below](08-array-tree.svg)
<p align="center">Figure 1: The heap 2, 5, 3, 9, 6, 8, 4, 12, 10 as a tree and as a list. Lines join parents to children</p>

The rule only compares parents with children. Siblings can be in either order, and the list as a whole is not sorted: the 4 at position 6 comes after the 8 at position 5. That looseness is the point. Keeping a list fully sorted costs $O(n)$ per insertion, because items must shift. A heap only promises that the top is the smallest, and that promise can be repaired in $O(\log n)$.

The rule does say a little more about where things are. The second smallest item must be a child of the root, since every other item has a parent between it and the top that is no larger. The third smallest is a child of one of the first two. The largest item can only be a leaf (or equal to one), which narrows it to half the list and no further. So a min-heap is good for the small end, weak for the large end, and no help at all in finding a particular value.

## Adding and removing: sifting up and down

**Adding.** Put the new item in the next free place at the end of the list, which is the next leaf of the tree. It may be smaller than its parent. If so, swap them, and repeat from the new position until the parent is no larger or the item reaches the root. This is called *sifting up*. Adding 1 to the heap in Figure 1 puts it at position 9, under the 6; it swaps with the 6, then the 5, then the 2, and ends at the root after three swaps.

**Removing the smallest.** The root is the answer, but taking it leaves a hole at the top. Move the last item into the root, which keeps the tree complete, and then *sift it down*: while it is larger than either child, swap it with the *smaller* child.

Why the smaller child? After the swap, that child becomes the parent of its old sibling. If you swapped with the larger child instead, it would sit above a smaller sibling and break the rule.

![Three snapshots of removing the smallest item and sifting the last item down](08-sift-down.svg)
<p align="center">Figure 2: Removing the 2. The 10 moves to the root, then swaps with its smaller child twice: first the 3, then the 4</p>

As a list, the heap goes from `2, 5, 3, 9, 6, 8, 4, 12, 10` to `3, 5, 4, 9, 6, 8, 10, 12`. Both operations walk one path between the root and a leaf, so each costs $O(\log n)$.

**Building a heap from a whole list.** Pushing $n$ items one at a time costs $O(n \log n)$ if the items arrive in an unlucky order. There is a way that never costs more than $O(n)$, called *heapify*: sift down every item that has children, starting from the last such item and working back to the root. By the time an item is reached, everything below it is already in order, so one sift settles it.

That this is linear surprises most people. The reason is where the items are. In a full tree of 31 items, 16 are leaves and only one is the root. Sifting *down*, the crowd at the bottom has nowhere to go. Sifting *up*, the crowd at the bottom has the furthest to go.

![Two sets of bars by level of the tree: the furthest total sinking for heapify, and the furthest total rising for pushes](08-heapify-levels.svg)
<p align="center">Figure 3: The most swaps each level of a 31-item heap can cost. Heapify needs at most 26 in all; pushing one at a time can need 98</p>

In general, half the items do no work, a quarter can sink at most one level, an eighth at most two, and so on. The total is at most $n/4 \cdot 1 + n/8 \cdot 2 + n/16 \cdot 3 + \dots$, which never exceeds $n$.

| Operation | Cost | Why |
| --- | --- | --- |
| Look at the smallest | $O(1)$ | It is at position 0 |
| Add | $O(\log n)$ | One path upwards |
| Remove the smallest | $O(\log n)$ | One path downwards |
| Build from $n$ items | $O(n)$ | Most items are near the bottom |
| Find or remove an arbitrary item | $O(n)$ | The heap has no order to search by |

**Sorting for free.** Build a heap and pop it until it is empty, and the items come out in order. That is *heapsort*, which J. W. J. Williams published in 1964 together with the heap itself; Robert Floyd added the linear way of building later the same year. It takes $O(n \log n)$ whatever the input. Done with a max-heap, it needs no second list: swap the root with the last item, shorten the heap by one, sift down, and the sorted items collect at the end of the same array. It is seldom the fastest sort in practice, for a reason that the measurements near the end of the chapter show.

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

The Python class beside it does the same job. You will not need it for the problems, because `heapq` is there and is much faster, but an interviewer may ask how a heap works, and the measurements later in the chapter need a heap whose comparisons can be counted.

### Python
```python
class MinHeap:
    def __init__(self, before=lambda a, b: a < b):
        self.items = []
        self.before = before

    def __len__(self):
        return len(self.items)

    def peek(self):
        return self.items[0]

    def push(self, value):
        a = self.items
        a.append(value)
        i = len(a) - 1
        while i > 0:
            parent = (i - 1) // 2
            if not self.before(a[i], a[parent]):
                break
            a[parent], a[i] = a[i], a[parent]
            i = parent

    def pop(self):
        a = self.items
        top, last = a[0], a.pop()
        if a:
            a[0] = last
            self.sink(0)
        return top

    def sink(self, i):
        a = self.items
        while True:
            least = i
            for child in (2 * i + 1, 2 * i + 2):
                if child < len(a) and self.before(a[child], a[least]):
                    least = child
            if least == i:
                return
            a[least], a[i] = a[i], a[least]
            i = least
```

### JavaScript
```javascript
function MinHeap(before = (a, b) => a < b) {
  this.items = [];
  this.before = before;
}

MinHeap.prototype = {
  get size() {
    return this.items.length;
  },
  peek() {
    return this.items[0];
  },
  push(value) {
    const a = this.items;
    let i = a.push(value) - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (!this.before(a[i], a[parent])) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  },
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      this.sink(0);
    }
    return top;
  },
  sink(i) {
    const a = this.items;
    while (true) {
      let least = i;
      for (const child of [2 * i + 1, 2 * i + 2]) {
        if (child < a.length && this.before(a[child], a[least])) least = child;
      }
      if (least === i) return;
      [a[least], a[i]] = [a[i], a[least]];
      i = least;
    }
  },
};

function tupleBefore(a, b) {
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}
```

`push` is sift-up. `pop` moves the last item to the root and calls `sink`, which is sift-down; it is a separate method because heapify needs it too. In JavaScript `(i - 1) >> 1` halves and rounds down, giving the parent. The methods sit on `MinHeap.prototype`, which is what a `class` declaration arranges for you, so `class MinHeap { ... }` with the same methods works just as well.

The two languages differ on an empty heap: `pop` in Python raises an `IndexError`, while JavaScript returns `undefined`, as `Array.prototype.pop` does. A JavaScript interview that needs a heap will expect you to write this, so practise it until it takes five minutes.

Heapify is then three lines. The last item with a child is at position `n // 2 - 1`, since position `i` has a child only if `2 * i + 1 < n`.

### Python
```python
def heap_of(items, before=lambda a, b: a < b):
    heap = MinHeap(before)
    heap.items = list(items)
    for i in range(len(heap) // 2 - 1, -1, -1):
        heap.sink(i)
    return heap
```

### JavaScript
```javascript
function heapOf(items, before) {
  const heap = new MinHeap(before);
  heap.items = [...items];
  for (let i = (heap.size >> 1) - 1; i >= 0; i--) heap.sink(i);
  return heap;
}
```

`heap_of` copies its input first. Python's own `heapq.heapify` rearranges the list you give it, which is quicker, and a surprise to any other part of the program that was still using that list.

## When it fits

| What the statement says | What the heap holds |
| --- | --- |
| "top `k`", "`k` largest", "`k` closest", "`k` most frequent" | A board of `k` places, weakest on top |
| "merge `k` sorted lists", "combine sorted feeds" | One entry per source: its next unread item |
| "always take the cheapest", "combine the two smallest" | Every choice still open |
| "schedule", "next free", "earliest deadline", "simulate" | Events by time, or resources by when they become free |
| "median", "middle value as items arrive" | Two heaps, one for each half |
| "`k`-th smallest sum", "next best combination" | A frontier of candidates, grown lazily |
| "at most `k` of them", with a total and a minimum | A board with a running sum, after sorting by the other quantity |
| "you may change your mind", "as many as possible by their deadlines" | The choices already made, worst on top |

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

The phrase to listen for is "again and again, while things change". One question about a list that stands still is a job for a sort or a single pass. A heap earns its place when taking one item leads to new ones.

## Four templates and their invariants

**The board.** To keep the `k` largest items of a stream, keep a min-heap of at most `k` items. Invariant: *after each item, the heap holds the `k` largest items seen so far, and its root is the smallest of them, the `k`-th largest overall*. A new item only has to beat the root.

**The merge front.** To merge sorted sources, keep one entry per source in a min-heap. Invariant: *the heap holds exactly the earliest unread item of every source that still has one*. So its root is the earliest unread item anywhere.

**Greedy next.** To repeatedly act on the cheapest open choice, keep every open choice in a min-heap. Invariant: *the heap holds every choice not yet taken*. Pop, act, and push whatever new choices the action creates. Chapter 14, Greedy Choices, uses this to bind stacks of pages in the cheapest order, and exercise 3 below needs it.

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

**Complexity.** For $n$ calls the time is $O(n \log k)$, and memory stays at $O(k)$ however long the stream runs. In practice it is faster: once the board holds long calls, most newcomers lose after one comparison. "Counting the steps" puts a number on that.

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
<p align="center">Figure 4: The grid of totals. The five cheapest are taken in the numbered order; the outlined cells are still waiting in the heap, and the last cell is never looked at</p>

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

A more general version starts with only `(0, 0)` and, after taking `(i, j)`, pushes both `(i + 1, j)` and `(i, j + 1)`, with a set to stop a cell being pushed twice. It works for any grid sorted along rows and columns, and it is the same best-first idea as the shortest-path search of Chapter 11, Graphs. Leave out the set and the answer is wrong; program 5 of the debugging clinic shows how badly.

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
<p align="center">Figure 5: After six runners. The faster half keeps its slowest time on top; the slower half keeps its fastest time on top; the median is the average of the two tops</p>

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

## Why the top is enough

A heap shows you one item and hides the rest. Every algorithm in this chapter therefore rests on a claim that the one visible item is all you need. Each claim has conditions, and it is worth knowing what happens when one of them is missing.

### One broken link at a time

First the heap itself. Call the pair "parent and child, in the right order" a *link*. A push puts a new item `x` under some parent `p`. Every old link still holds, so at most one link is broken, the one between `x` and `p`. If `x < p`, swap them. Now `p` sits where `x` was. Its new children, if it has any, were below it before, so those links are sound. The other child of the old place of `p` was no smaller than `p`, so it is larger than `x`. The only link left in doubt is the one above `x`. The fault has moved up one level, and there are only $\log_2 n$ levels.

Sifting down is the mirror image: at most the links *below* one item are broken, and swapping with the smaller child moves the fault down.

**Drop "only one fault", and one direction is not enough.** Suppose you want to remove an item from the middle, and you fill the hole with the last item, as `pop` does at the root. In the heap `1, 10, 2, 11, 12, 3, 4`, remove the 11 at position 3. The last item, 4, takes its place under the 10. It is smaller than its new *parent*, so it has to rise, although `pop` only ever sinks. The 4 came from another branch of the tree, and nothing relates it to the 10. At the root the question never comes up, because a root has no parent. A removal from the middle must be ready to go either way, which Problem 17 takes care of.

### The board forgets for good

Claim: after each item, a board of size `k` holds the `k` largest seen so far.

By induction. Suppose it is true, and a new item `x` arrives. The `k` largest of the longer stream are found among the old `k` largest and `x`, because anything already outside the old top `k` has `k` items at least as large in front of it, and those are still there. So the only decision is which of `k + 1` items to leave out, and it is the smallest. If `x` is no larger than the root, that is `x`; otherwise it is the root.

The argument used one fact quietly: *those are still there*. Items join and never leave.

**Drop that, and the board has thrown away what it needs.** Keep the best 2 of 9, 8 and 7. The board holds 9 and 8. Now the 9 is withdrawn because of a mistake. The best two are 8 and 7, and the 7 was turned away when it came. No clever repair is possible, because the information is gone. If items can be withdrawn or corrected, keep them all and accept $O(n)$ memory, in the manner of Problems 16 and 17. It is a good question to ask before you write a board: "can a value change after I have seen it?"

### Nothing comes before the one that made it

The merge of Problem 3, the grid of Problem 4 and the shortest paths of Chapter 11 look different and work for the same reason. Each has a set of candidates that is too large to put in the heap at once. The heap holds a few, and taking one adds the next ones, its *successors*. Two conditions make the output come out in order:

1. *A successor is never smaller than the item that produced it.*
2. *Every candidate is produced by some chain of successors from the starting items.*

Claim: when an item is popped, no smaller item is still to come. Take any candidate `y` that has not been popped. Follow its chain back towards the start until you reach an item `z` that is in the heap now; there must be one, because the chain begins with an item that was in the heap at the start, and each popped item has put the next one in. By condition 1, applied along the chain, `z` is no larger than `y`. And the popped item was no larger than `z`, because it was on top. So it is no larger than `y`.

**Drop condition 1, and results come out in the wrong order.** Merge the lists `5, 1` and `3`, where the first is not sorted. The heap offers 3 before it has seen the 1, and the output is 3, 5, 1. For shortest paths the same condition reads "no street has a negative length", which is why Dijkstra's method needs it. A simulation has its own version, and Problem 18 depends on it: *no event may cause another event in the past*.

**Drop condition 2, and results go missing.** If the merge forgets to add the next entry of a gate whose entry was just taken, that gate falls silent. If the grid only ever moves right along a row, and only the first row was put in at the start, the other rows are never seen. Nothing crashes, and the output is in order, just too short. Counting the outputs is a cheap test.

Ask for a third thing if you want each result once:

3. *Each candidate is produced by only one item.* Otherwise you need a set of what has been seen.

In Problem 4 a cell is reached only from its left neighbour, so all three hold without a set. In Problem 14 there is no obvious choice of successors at all, and finding one that satisfies all three is the whole problem.

### Two halves, two promises

For the median there are two promises: every item in `low` is no larger than every item in `high`, and the sizes differ by at most one. The first makes the tops the two middle neighbours; the second puts the middle at the tops. The procedure repairs them one after the other. Pushing the newcomer through `low` and moving the largest across restores the first promise, whatever the newcomer is: everything left in `low` is no larger than the item that crossed, and everything in `high` was already no smaller than anything in the old `low`. If the item that crossed is the newcomer itself, it was at least as large as all of `low`, so it belongs in `high`. Moving one item from top to top then restores the second promise without touching the first, because a top is the one item that may cross the boundary safely.

Putting the newcomer straight into whichever half is smaller keeps the sizes right and breaks the first promise. That fault survives an alarming number of tests, and it is program 3 of the clinic.

### What you can say in half a minute

"The heap holds the front of every source. Whatever is not in the heap has something in front of it that is, and that is no larger. So the top is the smallest of everything, not only of what I can see." Replace "front of every source" by your own invariant, and check that the middle sentence is still true.

## Problem 7: More guides for the school groups

Three school groups are in a museum, each with some guides already. `extra` more guides are free. The museum measures the crowding of a group as children per guide, and wants the total crowding over all groups to be as small as possible. Every group has at least one guide to begin with. How many guides should each group end up with?

| Group | Children | Guides | Crowding |
| --- | --- | --- | --- |
| Owls | 30 | 3 | 10 |
| Foxes | 9 | 1 | 9 |
| Hares | 20 | 2 | 10 |

The total is 29. With four extra guides the best is 4, 2 and 4, for a total of 17.

**A plausible rule.** Send each guide to the most crowded group. The first goes to the Owls, whose crowding falls from 10 to 7.5, and the total is 26.5. But had that guide gone to the Foxes, the *least* crowded group, their crowding would have fallen from 9 to 4.5, and the total would be 24.5.

The rule asks the wrong question. A heap hands you the largest of something, and you choose the something. What matters here is how much a guide would *change*, and a second guide halves a group's crowding whereas a fourth takes away only a quarter.

**The insight.** Order the groups by their gain from one more guide. For `c` children and `g` guides that is

$$\frac{c}{g} - \frac{c}{g+1} = \frac{c}{g(g+1)}$$

After a group receives a guide, its gain is worked out afresh and goes back into the heap.

| Guide | Owls | Foxes | Hares | Goes to | Total crowding |
| --- | --- | --- | --- | --- | --- |
| 1st | 2.5 | **4.5** | 3.33 | Foxes | 24.5 |
| 2nd | 2.5 | 1.5 | **3.33** | Hares | 21.17 |
| 3rd | **2.5** | 1.5 | 1.67 | Owls | 18.67 |
| 4th | 1.5 | 1.5 | **1.67** | Hares | 17 |

**Is it safe to be greedy?** Write down, for each group, the gains of its first, second and third extra guide. For the Foxes that is 4.5, 1.5, 0.75; for the Owls 2.5, 1.5, 1. A plan that gives the Foxes two guides collects the first two numbers of the Foxes' list, so any plan collects some numbers from the *front* of each list. No plan with four guides can collect more than the four largest numbers on the page. Because each list only falls, those four largest are found at the fronts, so they are a real plan. The heap is merging the lists, largest first, exactly as Problem 3 merged the gate logs.

That argument needs falling gains. Suppose a stall is worth 1 with one helper and 11 with two, because the job takes two, and another gains 2 from its first helper and 2 from its second. The greedy rule spends two helpers on the second stall and collects 4, when 11 was there to be had. With gains that can rise, it is a budget problem for Chapter 13, Dynamic Programming.

### Python
```python
def share_guides(groups, extra):
    guides = [have for _, have in groups]
    gains = [(-children / (have * (have + 1)), i)
             for i, (children, have) in enumerate(groups)]
    heapq.heapify(gains)
    for _ in range(extra if groups else 0):
        i = gains[0][1]
        guides[i] += 1
        gain = groups[i][0] / (guides[i] * (guides[i] + 1))
        heapq.heapreplace(gains, (-gain, i))
    return guides
```

### JavaScript
```javascript
function shareGuides(groups, extra) {
  const guides = groups.map(([, have]) => have);
  const gain = (i) => groups[i][0] / (guides[i] * (guides[i] + 1));
  const gains = heapOf(groups.map((_, i) => [-gain(i), i]), tupleBefore);
  for (let n = groups.length ? extra : 0; n > 0; n--) {
    const [, i] = gains.pop();
    guides[i]++;
    gains.push([-gain(i), i]);
  }
  return guides;
}
```

The Python replaces the top in one sift. The JavaScript pops and pushes, which is two sifts and the same result.

**Complexity.** Building the heap is $O(m)$ for `m` groups, and each extra guide costs $O(\log m)$. If there were millions of guides for a few groups, handing them out one by one would be wasteful, and you could search for the smallest gain worth taking by halving, as in Chapter 6.

**Edge cases.** With no groups there is nobody to send guides to. A group that starts with no guides would divide by zero: its crowding is infinite, so give every such group one guide first. The gains are fractions held as floating-point numbers, so two gains that are equal on paper may differ in the last digit and a tie may fall either way. The total is the same whichever way it falls.

**Follow-up: be fair instead.** Now the museum wants the *most* crowded group to be as comfortable as possible. The first rule, the one that was wrong, is now right: only a guide for the most crowded group can lower the maximum. With two extra guides it gives 4, 1 and 3, and nobody is above 9 children per guide. The rule by gain gives the two guides to the Foxes and the Hares, and leaves the Owls at 10. One word in the goal, "total" or "largest", changes the key of the heap and nothing else.

## Problem 8: Fireworks that must cool

A firework barge has one launch tube for each colour. It fires one shell every second, without a pause. After a tube has fired, it must cool while at least `gap` other shells go up before it can be used again. Given the number of shells of each colour, find an order that fires them all, or report that there is none.

With 3 red, 2 blue, 2 gold and 1 white, and `gap = 2`, one answer is red, blue, gold, red, blue, gold, red, white.

**A plausible rule.** Each second, fire any colour whose tube is cool. In alphabetical order that gives blue, gold, red, blue, gold, red, white. One red shell is left, and the red tube needs another second. The barge goes dark, although an order existed.

**The insight.** The white shell can go anywhere. The three reds cannot: they need to be spread out, and they are the ones left over at the end. So fire the cool colour with the *most shells left*. A max-heap of colours keyed by shells left answers that.

A colour that has just been fired must not be offered again until it has cooled, so it stays out of the heap and waits in a second place. Does the waiting room need to be a heap as well, ordered by the time each tube is ready? Here it does not. All tubes cool for the same time, so they are ready in the order in which they were fired, and a plain queue does the job. If each tube had its own cooling time, it would be a heap.

| Second | In the heap, with shells left | Fired | Cooling, with the second it is ready |
| --- | --- | --- | --- |
| 0 | red 3, blue 2, gold 2, white 1 | red | red 3 |
| 1 | blue 2, gold 2, white 1 | blue | red 3, blue 4 |
| 2 | gold 2, white 1 | gold | red 3, blue 4, gold 5 |
| 3 | red 2, white 1 | red | blue 4, gold 5, red 6 |
| 4 | blue 1, white 1 | blue | gold 5, red 6 |
| 5 | gold 1, white 1 | gold | red 6 |
| 6 | red 1, white 1 | red | |
| 7 | white 1 | white | |

![Four lanes, one per colour, over eight seconds, with fired shells as solid cells and cooling as hatched cells](08-fireworks.svg)
<p align="center">Figure 6: Each tube is busy cooling for two seconds after a shot. A colour with no shells left has no need to cool</p>

### Python
```python
from collections import deque


def firing_order(shells, gap):
    ready = [(-count, colour) for colour, count in shells.items() if count > 0]
    heapq.heapify(ready)
    cooling = deque()                      # (first second allowed, -left, colour)
    order = []
    for second in range(sum(shells.values())):
        if cooling and cooling[0][0] == second:
            heapq.heappush(ready, cooling.popleft()[1:])
        if not ready:
            return None
        minus_left, colour = heapq.heappop(ready)
        order.append(colour)
        if minus_left < -1:
            cooling.append((second + gap + 1, minus_left + 1, colour))
    return order
```

### JavaScript
```javascript
function firingOrder(shells, gap) {
  const colours = Object.entries(shells).filter(([, count]) => count > 0);
  const ready = heapOf(colours.map(([colour, count]) => [-count, colour]), tupleBefore);
  const total = colours.reduce((sum, [, count]) => sum + count, 0);
  const cooling = []; // [first second allowed, -left, colour]
  let front = 0;
  const order = [];
  for (let second = 0; second < total; second++) {
    if (front < cooling.length && cooling[front][0] === second) {
      ready.push(cooling[front++].slice(1));
    }
    if (!ready.size) return null;
    const [minusLeft, colour] = ready.pop();
    order.push(colour);
    if (minusLeft < -1) cooling.push([second + gap + 1, minusLeft + 1, colour]);
  }
  return order;
}
```

At the start of each second at most one tube can come back, because only one shell was fired `gap + 1` seconds ago. That is why an `if` is enough where you might expect a loop.

**Why the fullest colour is safe.** Suppose some complete plan fires gold now, although red is also cool and has at least as many shells left. Read along the plan from here, counting golds and reds, until equally many of each have gone by and the next of the two is a red, or no more of either follow. There must be such a moment, since the reds are at least as many as the golds. Now exchange the two colours in everything read so far. Inside that stretch the spacing is unchanged, because every gold became a red and every red a gold. At its end, the next to be fired is a red, and it was already far enough from the last red in the stretch. That red came after the last gold of the stretch, so the next red is far enough from both. Any gold after the stretch comes later still. The plan still works, and it fires red first.

**When is there no answer?** You can say so before you start. Let `m` be the largest number of shells of any colour, and let `c` colours have that many. The `m` shells of such a colour span at least $(m-1)(gap+1) + 1$ seconds, and the last shells of the `c` colours need `c` different seconds. So you need

$$(m-1)(gap+1) + c \le total$$

Here that is $2 \cdot 3 + 1 = 7 \le 8$. With 4 red, 2 gold and 2 blue it would be $3 \cdot 3 + 1 = 10 > 8$, and the function returns nothing. The condition turns out to be sufficient too. The heap is needed to find the order, and a single pass over the counts tells you whether there is one.

**Complexity.** Each shell costs a pop and at most one push: $O(n \log c)$ for `n` shells of `c` colours.

**Edge cases.** With `gap = 0` any order will do. With no shells the show is over at once, and the answer is an empty list rather than "impossible". One colour with one shell is fine whatever the gap.

**Follow-up: pauses are allowed.** If the barge may go dark, everything can always be fired, and the question is how long it takes. The same count gives the answer without any heap: the larger of `total` and $(m-1)(gap+1) + c$.

## Problem 9: As many repairs as possible

A violin maker has six instruments to repair before their owners' concerts. She works on one at a time. An instrument that cannot be ready on time is not worth starting, because its owner will borrow another. How many can she finish, and which?

| Job | Instrument | Hours of work | Needed by hour |
| --- | --- | --- | --- |
| 0 | violin | 7 | 8 |
| 1 | viola | 3 | 10 |
| 2 | cello | 5 | 12 |
| 3 | lute | 6 | 16 |
| 4 | zither | 2 | 17 |
| 5 | harp | 8 | 20 |

If she has chosen which to repair, the order is easy: earliest deadline first. If two neighbours are in the other order, swapping them cannot make either late that was not late before, which is the swap argument of Chapter 14. So only the choice is hard.

**A plausible rule.** Go through the jobs by deadline and accept each one that can still be finished in time. Violin, done at 7. Viola, done at 10. The cello would be done at 15, too late, so refuse it. Lute, done at 16. The zither would be done at 18, refuse. The harp, refuse. Three repairs.

The mistake was made in the first line. The violin takes seven hours and is a reasonable thing to accept while it is the only job you have seen. It is a poor thing to have accepted once the cello comes along. For the smallest example, take jobs of 2, 1 and 1 hours, all due at hour 2: the rule accepts the first and has no time for the other two.

**The insight.** Accept every job, and be prepared to give one back. When the plan becomes too long, the last job is late and something must go. Whatever goes, the count falls by one, so give up the job that frees the most time: the *longest* one accepted so far. Keep the accepted jobs in a max-heap by hours.

| Job arrives | Hours booked | Needed by | Dropped | Kept | Hours booked now |
| --- | --- | --- | --- | --- | --- |
| violin, 7 | 7 | 8 | | violin | 7 |
| viola, 3 | 10 | 10 | | violin, viola | 10 |
| cello, 5 | 15 | 12 | violin, 7 | viola, cello | 8 |
| lute, 6 | 14 | 16 | | viola, cello, lute | 14 |
| zither, 2 | 16 | 17 | | viola, cello, lute, zither | 16 |
| harp, 8 | 24 | 20 | harp, 8 | viola, cello, lute, zither | 16 |

![The bench as a line of hours, before and after the violin is given up, and at the end](08-repairs.svg)
<p align="center">Figure 7: Accepting the cello makes it three hours late. Giving up the violin moves everything after it forward by seven hours, which leaves room for two more jobs</p>

After a drop, no kept job is late. Jobs after the gap move forward, jobs before it stay, and the newcomer now ends in time: the job dropped is at least as long as the newcomer, so the total is no more than it was before the newcomer came, when the previous deadline was met, and the newcomer's deadline is no earlier than that. One removal is always enough, which is why the code says `if` and not `while`.

### Python
```python
def repairs_on_time(jobs):
    kept, busy = [], 0                     # kept holds (-hours, job)
    for i in sorted(range(len(jobs)), key=lambda i: jobs[i][1]):
        hours, due = jobs[i]
        heapq.heappush(kept, (-hours, i))
        busy += hours
        if busy > due:
            busy += heapq.heappop(kept)[0]
    return sorted(i for _, i in kept)
```

### JavaScript
```javascript
function repairsOnTime(jobs) {
  const kept = new MinHeap(tupleBefore); // [-hours, job]
  let busy = 0;
  const byDue = jobs.map((_, i) => i).sort((a, b) => jobs[a][1] - jobs[b][1]);
  for (const i of byDue) {
    const [hours, due] = jobs[i];
    kept.push([-hours, i]);
    busy += hours;
    if (busy > due) busy += kept.pop()[0];
  }
  return kept.items.map(([, i]) => i).sort((a, b) => a - b);
}
```

`kept.pop()` returns the hours as a negative number, so adding it to `busy` subtracts them.

**Why it is right.** The invariant has two parts: *after the jobs seen so far, the heap holds as many on-time jobs as possible, and of all such choices, one that takes the fewest hours*. The second part is what earns the first its future. If the newcomer fits, the count goes up by one, and it can never go up by more than one for one new job. If it does not fit, then no choice of that larger size can fit either, because the rest of such a choice would need at least as many hours as ours. So the count stays, and dropping the longest keeps the hours down. A complete proof must show that the hours are the fewest possible for smaller counts as well. The method is known as the Moore–Hodgson algorithm, after J. M. Moore's paper of 1968, and several short proofs have been published since.

**Complexity.** $O(n \log n)$ for the sort, and one push and at most one pop for each job.

**Edge cases.** A job longer than its own deadline is accepted and dropped at once, because every job kept so far met an earlier deadline and so must be shorter. Equal deadlines may come in any order. An empty list gives an empty plan.

**Follow-up: some owners pay more.** With a fee for each job, the count is no longer the goal, and "drop the longest" has no reason behind it. Dropping the cheapest does not work either. It becomes a budget over hours, a table from Chapter 13. The heap could be used here because every job counted the same.

## Problem 10: Money that unlocks money

A village wants a new roof for its hall and has `fund` pounds in hand. It can hold one event each weekend. An event needs some cash up front, for hiring and food. That cash comes back on the night, together with a profit. Each event can be held once, and there are `rounds` weekends. How large can the fund be at the end?

| Event | Cash needed | Profit |
| --- | --- | --- |
| Raffle | 0 | 20 |
| Cake stall | 60 | 50 |
| Quiz night | 60 | 90 |
| Plant sale | 100 | 30 |
| Barn dance | 150 | 120 |
| Midsummer fair | 300 | 400 |

With 50 pounds and three weekends the answer is 280.

**Two questions, two orders.** "Which events can we afford?" sorts the events by cash needed. "Which of those is best?" sorts them by profit. Problem 6 had the same difficulty with its ovens, and one heap could not answer both questions there either. This time the first order never needs a heap, because the list of events is known from the start and the fund only grows. An event that is affordable once is affordable for good. So sort the events by cash needed, keep a finger on the first one that is still out of reach, and move it forward as the fund grows. Each event the finger passes is poured into a max-heap by profit.

| Weekend | Fund before | Newly within reach | Heap of profits | Event held | Fund after |
| --- | --- | --- | --- | --- | --- |
| 1 | 50 | raffle | 20 | raffle | 70 |
| 2 | 70 | cake stall, quiz night | 90, 50 | quiz night | 160 |
| 3 | 160 | plant sale, barn dance | 120, 50, 30 | barn dance | 280 |
| 4 | 280 | none | 50, 30 | cake stall | 330 |
| 5 | 330 | midsummer fair | 400, 30 | fair | 730 |

### Python
```python
def fund_after(fund, events, rounds):
    by_need = sorted(events)
    within_reach, looked_at = [], 0        # profits, negated
    for _ in range(rounds):
        while looked_at < len(by_need) and by_need[looked_at][0] <= fund:
            heapq.heappush(within_reach, -by_need[looked_at][1])
            looked_at += 1
        if not within_reach:
            break
        fund -= heapq.heappop(within_reach)
    return fund
```

### JavaScript
```javascript
function fundAfter(fund, events, rounds) {
  const byNeed = [...events].sort((a, b) => a[0] - b[0]);
  const withinReach = new MinHeap((a, b) => a > b); // the largest profit on top
  let lookedAt = 0;
  for (let round = 0; round < rounds; round++) {
    while (lookedAt < byNeed.length && byNeed[lookedAt][0] <= fund) {
      withinReach.push(byNeed[lookedAt++][1]);
    }
    if (!withinReach.size) break;
    fund += withinReach.pop();
  }
  return fund;
}
```

The JavaScript gives its heap a comparator that puts the largest on top; the Python stores negated profits, so subtracting what it pops adds the profit. Pick either way of making a max-heap and stay with it: mixing negated numbers with a reversed comparator gives you a min-heap again, and no error.

**Why taking the best one now is safe.** Take any other plan and look at its first weekend. It holds event `e` where the greedy plan holds `g`, with a profit at least as large. If the other plan holds `g` on a later weekend, exchange the two: `g` is affordable now, `e` was affordable now and still is later, and in between the fund is at least as large as before. If it never holds `g`, put `g` in place of `e`, and the fund is at least as large from then on. Either way nothing gets out of reach, and the plan now agrees with the greedy one on the first weekend. Repeat for the second.

The argument leans on "nothing gets out of reach", and so on the cash coming back. If some events took two weekends, or if the fair could only be held in June, a large profit now might block something better, and you would be back at a table of possibilities.

**Complexity.** Sorting is $O(n \log n)$. The finger passes each event once, and each weekend pops once, so the rest is $O((n + rounds) \log n)$ at most. Looking through all the events every weekend would cost $O(n \cdot rounds)$, which for a village is perfectly fine.

**Edge cases.** If nothing is within reach the loop stops early, because a fund that does not grow will never reach anything later. More weekends than events is the same case. A profit of 0 is harmless.

**The pattern.** "Pour what qualifies into a heap, then take the best of it" is worth recognising on its own. The first condition must be one that, once met, stays met: a fund that has grown, a time that has passed, a distance that has been covered. The springs of exercise 3 are the same thing with kilometres instead of pounds.

## Problem 11: A convoy moves at the speed of its slowest

A river authority sends barges upstream in convoy. Each barge has a load in tonnes and a top speed. A convoy travels at the speed of its slowest member, and may have at most `most` barges. Choose the convoy that moves the most cargo per hour: total tonnes times convoy speed.

| Barge | A | B | C | D | E | F |
| --- | --- | --- | --- | --- | --- | --- |
| Tonnes | 50 | 40 | 90 | 80 | 60 | 70 |
| Speed, km/h | 18 | 17 | 15 | 13 | 11 | 8 |

For at most three barges the best is A, C and D: 220 tonnes at 13 km/h is 2,860 tonne-kilometres an hour. The three fastest manage 180 tonnes at 15, which is 2,700. The three heaviest carry 240 tonnes at 8, only 1,920.

**The slow way.** Try every convoy. Ten barges out of a hundred can be chosen in about 17 million million ways.

**The insight.** The trouble is that every new barge changes two things at once: it adds load, and it may slow everyone down. So hold one of the two still. Suppose you *decide* that barge D is the slowest in the convoy. The speed is then 13, and barges E and F are out. Among the remaining ones you simply want the heaviest, and speed no longer matters. That is the board of Problem 1.

Do this for every barge in turn, from the fastest to the slowest. Moving to the next barge only adds one candidate and takes none away, so a single board serves for all of them. Keep a running total of the loads on the board and there is nothing to add up.

| Slowest allowed | Joins | Leaves | On the board | Tonnes | Tonnes × speed |
| --- | --- | --- | --- | --- | --- |
| A, 18 | 50 | | 50 | 50 | 900 |
| B, 17 | 40 | | 40, 50 | 90 | 1,530 |
| C, 15 | 90 | | 40, 50, 90 | 180 | 2,700 |
| D, 13 | 80 | 40 | 50, 80, 90 | 220 | **2,860** |
| E, 11 | 60 | 50 | 60, 80, 90 | 230 | 2,530 |
| F, 8 | 70 | 60 | 70, 80, 90 | 240 | 1,920 |

### Python
```python
def best_convoy(boats, most):
    best = load = 0
    convoy = []                            # loads, the lightest on top
    for tonnes, speed in sorted(boats, key=lambda boat: -boat[1]):
        heapq.heappush(convoy, tonnes)
        load += tonnes
        if len(convoy) > most:
            load -= heapq.heappop(convoy)
        best = max(best, load * speed)
    return best
```

### JavaScript
```javascript
function bestConvoy(boats, most) {
  let best = 0;
  let load = 0;
  const convoy = new MinHeap(); // loads, the lightest on top
  for (const [tonnes, speed] of [...boats].sort((a, b) => b[1] - a[1])) {
    convoy.push(tonnes);
    load += tonnes;
    if (convoy.size > most) load -= convoy.pop();
    best = Math.max(best, load * speed);
  }
  return best;
}
```

**A number that is wrong and does no harm.** Suppose the newcomer is the lightest of all. It joins and leaves in the same step, and the code still multiplies by *its* speed, although it is not in the convoy. Take barges of 50 tonnes at 10 km/h and 10 tonnes at 5, with room for one. The second step works out 50 × 5 = 250, for a convoy that really moves 500. The value is too low. It can never be too high, because the barges on the board are all at least as fast as the newcomer. A number that is sometimes too low and never too high cannot spoil a maximum, as long as the true value is also looked at, and it was, one step earlier. Say this aloud if you write the code this way; it is exactly the kind of line an interviewer will point at.

**Complexity.** $O(n \log n)$ for sorting and $O(n \log most)$ for the board.

**Edge cases.** With no barges, or room for none, the rate is 0. Barges of equal speed can come in any order: the last of them sees all the others on the board or beaten off it.

**The same shape elsewhere.** A team of `k` in which everyone is paid at the rate of the most demanding member; a set of `k` pumps that must all run at the pressure the weakest can stand; a walking party that carries what it can at the pace of its slowest member. In each, the result is a sum combined with a minimum or a maximum. Sort by the quantity under the minimum, and let a board look after the sum.

## Problem 12: One evening to change the programme

A string ensemble will play an old programme `k` times and then a new one `k` times. Once it has changed over, it does not go back. For each evening of the season it has two offers: a fee for playing the old programme and a fee for playing the new one. Which evenings should it accept, for the highest total?

Fees in pounds, for nine evenings and `k = 3`:

| Evening | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Old programme | 80 | 15 | 65 | 75 | 20 | 90 | 40 | 50 | 50 |
| New programme | 40 | 70 | 60 | 85 | 70 | 25 | 80 | 10 | 75 |

The three best evenings for the old programme are 0, 3 and 5, for 245. The three best for the new one are 3, 6 and 8, for 240. Together they would bring 485, but both want evening 3, and evening 5 would mean going back to the old programme after the new one has been played. The best that can be done is 445.

**The insight.** Suppose somebody tells you the date of the changeover: the old programme is played somewhere in the first `i` evenings and the new one somewhere in the rest. Now the two halves have nothing to do with each other. Each is a plain "best `k`", one of a front part of the season, the other of a back part.

There are `n + 1` possible dates, and sorting both parts for each would cost $O(n^2 \log n)$. But a board does not only give an answer at the end of its stream. It has the right answer *after every item*. One pass from left to right gives the best three of the first `i` evenings for every `i`. One pass from right to left over the other row gives the best three of the evenings from `i` onwards, for every `i`. Then add the two lists and take the largest sum.

![Two stepped lines, one rising and one falling, and their sum with a single highest point](08-changeover.svg)
<p align="center">Figure 8: The best three old evenings before each date, the best three new evenings from each date on, and the sum, which is highest for a changeover after four evenings</p>

### Python
```python
def best_k_totals(fees, k):
    board, total = [], 0
    totals = [0 if k == 0 else float("-inf")]
    for fee in fees:
        heapq.heappush(board, fee)
        total += fee
        if len(board) > k:
            total -= heapq.heappop(board)
        totals.append(total if len(board) == k else float("-inf"))
    return totals


def best_changeover(old_fees, new_fees, k):
    before = best_k_totals(old_fees, k)
    after = best_k_totals(new_fees[::-1], k)[::-1]
    best = max(a + b for a, b in zip(before, after))
    return None if best == float("-inf") else best
```

### JavaScript
```javascript
function bestKTotals(fees, k) {
  const board = new MinHeap();
  let total = 0;
  const totals = [k === 0 ? 0 : -Infinity];
  for (const fee of fees) {
    board.push(fee);
    total += fee;
    if (board.size > k) total -= board.pop();
    totals.push(board.size === k ? total : -Infinity);
  }
  return totals;
}

function bestChangeover(oldFees, newFees, k) {
  const before = bestKTotals(oldFees, k);
  const after = bestKTotals([...newFees].reverse(), k).reverse();
  let best = -Infinity;
  before.forEach((total, i) => {
    best = Math.max(best, total + after[i]);
  });
  return best === -Infinity ? null : best;
}
```

At a changeover after four evenings, the first list holds 220, for 80 + 65 + 75, and the second 225, for 70 + 80 + 75. Neither half gets its favourite three.

Where fewer than `k` evenings are available the lists hold minus infinity, which can never win against a real total. Using 0 there would be a mistake, since it would say that an impossible half costs nothing.

**Complexity.** Two passes of $O(n \log k)$ and one of $O(n)$, with $O(n)$ memory for the two lists.

**Edge cases.** With fewer than `2 * k` evenings there is no plan, and the function returns nothing. With `k = 0` the total is 0. If some fees were negative, "exactly `k`" would force the ensemble to accept them, and the code does so correctly, because the board fills up before it starts to choose.

**Follow-up: three programmes.** The trick does not stretch. The middle programme would live between two dates, both of them moving, and no single pass ends in all of those places. Chapter 13's table does it: for each evening and each number of concerts played so far, the best total. The heap version is a shortcut for the case where one cut separates everything.

## Problem 13: Every fountain in one exposure

A square has several fountains. Each sends up a single jet at known seconds and is quiet in between. A photographer wants one long exposure, as short as possible, that catches every fountain at least once.

| Fountain | Jets, in seconds |
| --- | --- |
| A | 4, 15, 26 |
| B | 1, 10, 20, 31 |
| C | 7, 13, 24 |

The best exposure runs from second 10 to second 15: B at 10, C at 13 and A at 15.

**The slow way.** Choose one jet from every fountain in every possible way and keep the choice with the smallest spread. Five fountains with a hundred jets each make ten thousand million choices.

**The insight.** Choose one jet from each fountain and hold those choices as a front, as in the merge of the gate logs. The exposure must run from the earliest to the latest of them. To make it shorter you must find an earlier jet to stand in for the latest, or a later jet to stand in for the earliest. If each fountain shows its *first* jet that has not been ruled out, there is no earlier jet to be had, so only the second is possible. So take the earliest jet, replace it with the next jet of the same fountain, and look at the spread again.

The heap knows the earliest at any moment. Who knows the latest? You might reach for a second heap with the largest on top, and then have to delete from its middle. There is no need. A jet is only ever replaced by a later one of the same fountain, so the latest of the front never goes down, and one variable keeps it.

| Front, sorted | Earliest | Latest | Spread | Best so far | Next jet of the earliest |
| --- | --- | --- | --- | --- | --- |
| B 1, A 4, C 7 | 1 | 7 | 6 | 1 to 7 | B 10 |
| A 4, C 7, B 10 | 4 | 10 | 6 | 1 to 7 | A 15 |
| C 7, B 10, A 15 | 7 | 15 | 8 | 1 to 7 | C 13 |
| B 10, C 13, A 15 | 10 | 15 | 5 | **10 to 15** | B 20 |
| C 13, A 15, B 20 | 13 | 20 | 7 | 10 to 15 | C 24 |
| A 15, B 20, C 24 | 15 | 24 | 9 | 10 to 15 | A 26 |
| B 20, C 24, A 26 | 20 | 26 | 6 | 10 to 15 | B 31 |
| C 24, A 26, B 31 | 24 | 31 | 7 | 10 to 15 | none |

![Three rows of ticks along a line of seconds, with the best exposure shaded](08-exposure.svg)
<p align="center">Figure 9: The jets of the three fountains. The shaded strip is the shortest that touches a tick in every row</p>

### Python
```python
def shortest_exposure(jets):
    if not jets or not all(jets):
        return None
    front = [(times[0], fountain, 0) for fountain, times in enumerate(jets)]
    heapq.heapify(front)
    latest = max(times[0] for times in jets)
    best = (front[0][0], latest)
    while True:
        earliest, fountain, pos = front[0]
        if latest - earliest < best[1] - best[0]:
            best = (earliest, latest)
        if pos + 1 == len(jets[fountain]):
            return best
        following = jets[fountain][pos + 1]
        latest = max(latest, following)
        heapq.heapreplace(front, (following, fountain, pos + 1))
```

### JavaScript
```javascript
function shortestExposure(jets) {
  if (!jets.length || jets.some((times) => !times.length)) return null;
  const front = heapOf(jets.map((times, fountain) => [times[0], fountain, 0]), tupleBefore);
  let latest = jets.reduce((most, times) => Math.max(most, times[0]), -Infinity);
  let best = [front.peek()[0], latest];
  while (true) {
    const [earliest, fountain, pos] = front.pop();
    if (latest - earliest < best[1] - best[0]) best = [earliest, latest];
    if (pos + 1 === jets[fountain].length) return best;
    const following = jets[fountain][pos + 1];
    latest = Math.max(latest, following);
    front.push([following, fountain, pos + 1]);
  }
}
```

**When to stop.** When the fountain with the earliest jet has no more, the search is over. Any exposure not yet looked at would have to begin after that jet, and would miss that fountain altogether. The other fountains may have hundreds of jets left, and none of them matters.

**Why no exposure is missed.** A shortest exposure begins with a jet, or it could be trimmed. Take the moment when that jet reached the top of the heap. Every other fountain was then showing its first jet at or after that second: anything earlier had been taken off before, and nothing later has been passed over. So the spread worked out at that moment was the best possible for that beginning.

**Complexity.** Each of the $N$ jets enters the heap once, and the heap holds one entry for each of the `m` fountains: $O(N \log m)$ time and $O(m)$ space.

**Edge cases.** One fountain needs an exposure of no length at all. A fountain with no jets makes the picture impossible, and so does a square with no fountains, for which the function returns nothing by choice. Jets at the same second are fine. If two exposures are equally short, the strict `<` keeps the earlier.

**Another way.** Merge all jets into one row, each labelled with its fountain, and find the shortest stretch that contains every label, which is Problem 7 of Chapter 2, Sliding Windows. Merging needs the same heap, or a sort, so the cost is the same. The version here holds only `m` entries at a time, and so it can follow the fountains live.

## Problem 14: The cheapest hampers

A delicatessen makes up hampers from `n` products, with at most one of each in a hamper and at least one product in it. List the prices of the `k` cheapest different hampers, cheapest first.

With products at 3, 4, 6 and 9 pounds there are 15 possible hampers, and the first eight cost 3, 4, 6, 7, 9, 9, 10 and 12. The two at 9 are different hampers: 3 with 6, and the 9 alone.

**The slow way.** Work out every hamper and sort. Four products give 15, and forty give a million million.

**The insight, in three attempts.** "The `k` cheapest, cheapest first" calls for a frontier, as in Problem 4. There, the grid told us what comes after a cell. Here nothing does, and we have to invent the successors. "Why the top is enough" gave three conditions: a successor never costs less than the hamper that made it, every hamper is reached, and each is made only once.

*First attempt: add any product that is not in the hamper yet.* Adding never makes it cheaper, and everything can be reached. But the hamper of 3, 4 and 6 is made three times, from each of its pairs. That needs a set of the hampers seen, with whole hampers as keys.

*Second attempt: add any product dearer than the dearest one in it.* Now each hamper is made once, by the hamper that lacks its dearest product. All three conditions hold. But one pop may push `n` successors. With 5,000 products and `k` of 100, that is up to 500,000 entries in the heap to print a hundred lines.

*Third attempt.* Sort the products by price, and look only at the dearest product in the hamper, at position `d`. Offer two successors:

- **add** the next product, `d + 1`;
- **swap** product `d` for the next product, `d + 1`.

Both cost at least as much as before, the first because prices are not negative, the second because they are sorted. In both, the dearest position goes up by exactly one. That makes the maker easy to find. Take any hamper whose dearest product is at `d`. If it also holds product `d - 1`, it was made by adding, and its maker is the same hamper without `d`. If it does not, it was made by swapping, and its maker has `d - 1` in place of `d`. There is one maker in each case, never two, and following the makers back always ends at the hamper that holds only product 0.

![A tree of hampers: each has at most two children, one made by adding the next product and one by swapping](08-hamper-tree.svg)
<p align="center">Figure 10: All 15 hampers, each made once. Solid lines add the next product, dashed lines swap the dearest for it. The shaded ones are the first six taken</p>

| Taken | Made by adding | Made by swapping | Prices waiting afterwards |
| --- | --- | --- | --- |
| 3: {3} | 7: {3, 4} | 4: {4} | 4, 7 |
| 4: {4} | 10: {4, 6} | 6: {6} | 6, 7, 10 |
| 6: {6} | 15: {6, 9} | 9: {9} | 7, 9, 10, 15 |
| 7: {3, 4} | 13: {3, 4, 6} | 9: {3, 6} | 9, 9, 10, 13, 15 |
| 9: {3, 6} | 18: {3, 6, 9} | 12: {3, 9} | 9, 10, 12, 13, 15, 18 |
| 9: {9} | | | 10, 12, 13, 15, 18 |

Notice how little an entry needs to carry. To make the two successors you need the price and the position of the dearest product, and nothing else about what is in the hamper.

### Python
```python
def cheapest_hampers(prices, k):
    prices = sorted(prices)
    totals = []
    waiting = [(prices[0], 0)] if prices else []       # (total, dearest item)
    while waiting and len(totals) < k:
        total, dearest = heapq.heappop(waiting)
        totals.append(total)
        if dearest + 1 < len(prices):
            added = total + prices[dearest + 1]
            heapq.heappush(waiting, (added, dearest + 1))
            heapq.heappush(waiting, (added - prices[dearest], dearest + 1))
    return totals
```

### JavaScript
```javascript
function cheapestHampers(prices, k) {
  const sorted = [...prices].sort((a, b) => a - b);
  const totals = [];
  const waiting = new MinHeap(tupleBefore); // [total, dearest item]
  if (sorted.length) waiting.push([sorted[0], 0]);
  while (waiting.size && totals.length < k) {
    const [total, dearest] = waiting.pop();
    totals.push(total);
    if (dearest + 1 < sorted.length) {
      const added = total + sorted[dearest + 1];
      waiting.push([added, dearest + 1]);
      waiting.push([added - sorted[dearest], dearest + 1]);
    }
  }
  return totals;
}
```

**Complexity.** Sorting costs $O(n \log n)$. Then each of the `k` hampers costs one pop and at most two pushes, on a heap that never holds more than `k + 1` entries: $O(k \log k)$. The number of products no longer matters, except for the sort.

**Edge cases.** With no products there are no hampers. If `k` is more than $2^n - 1$, all are listed. Products with equal prices make different hampers with equal totals, and both appear, as the statement asks.

**Drop the condition on prices.** Put in two vouchers, worth −3 and −2. The code takes the −3 first and then finds −5 behind it: the output is −3, −5, −2, out of order, because adding made a hamper cheaper. The repair is neat. Begin with the hamper that holds *every* negative item, which is the cheapest possible, −5. From there, leaving out the −2 costs 2, and leaving out the −3 costs 3. So sort the items by their size without the sign, and let "choosing" an item mean "change your mind about it". All changes now cost something, and the same loop runs. (The empty hamper, at 0, then turns up in the list and must be skipped.)

**Follow-up: what is in them?** Store with each entry the number of its maker in the output list, and whether it added or swapped. Walking back along the makers rebuilds the contents. Copying a list of products into every entry is simpler and costs up to $O(n)$ a time.

**Follow-up: the dearest hampers.** The dearest of all holds everything. The next dearest leaves out the cheapest product. In general the `k` dearest hampers are the `k` cheapest things to *leave out*, starting with leaving out nothing, so the same code answers it from the other end.

## Problem 15: Rain on a stepped terrace

An architect's model of a terrace is a grid of square columns of whole-number heights. Heavy rain falls on it. Water runs from a square to any of the four squares beside it that is lower, and off the edge of the model. How much water stays behind, in unit cubes?

```text
7  4  5  7  6  7
4  1  6  2  5  5
6  4  1  6  3  7
5  4  3  6  1  3
3  4  4  4  6  5
```

The answer is 12, in three pools.

Chapter 1 solves the flat version with resin poured over a strip of land seen from the side: over each column it rises to the lower of the highest ground on the left and the highest on the right.

**A plausible rule.** Do the same in four directions. For each square take the highest column to the north, south, east and west, and fill to the lowest of the four. On this terrace that gives 15. The error is at the square of height 3 in the third row. Looking along its row and column, there are walls of at least 6 on all sides, so the rule fills it to 6. But water does not travel in straight lines. It steps down to the 1 below, turns right, and leaves over the 3 at the edge. The smallest grid that shows the fault has three rows of four: `3 1 3 2`, `2 1 1 2`, `1 3 3 3` holds nothing, and the rule finds 1.

A way out may twist through the whole grid, so no fixed set of directions will do.

**The insight.** Turn the question round. Instead of asking of each square how the water gets out, stand at the edge and ask where it comes over. Look at the whole border, and take its lowest square. Suppose its height is `b`, and its neighbour on the inside has height `h`. Then the water above that neighbour stands at exactly the larger of `h` and `b`:

- it cannot be higher, because it would run out over the border square;
- if `h` is lower than `b`, it fills up to `b`, because every way out crosses the border somewhere, and no border square is lower than `b`.

So one inside square is settled for good. Now treat it as part of the border, with the water level as its height, and the border square it was reached from as dealt with. You have a new, smaller closed border, and the same argument applies to *its* lowest square. The border creeps inwards, always at its lowest point, until everything is settled. The lowest square of a changing border is a job for a heap.

| Lowest of the border | Neighbours settled | Water added | Total |
| --- | --- | --- | --- |
| 3, right edge | 1 beside it, filled to 3 | 2 | 2 |
| 3, that same square | 3 above it, dry; 6 on its left | 0 | 2 |
| 3, the dry square | 5 above it, 6 on its left | 0 | 2 |
| 4, top edge | 1 below it, filled to 4 | 3 | 5 |
| 4, that same square | 4 below it, dry; 6 on its right | 0 | 5 |
| 4, the dry square | 4 below it, dry; 1 on its right, filled to 4 | 3 | 8 |
| 4, that last square | 3 below it, filled to 4 | 1 | 9 |
| 5, in the second row | 2 on its left, filled to 5 | 3 | 12 |

![Two copies of the terrace: the heights with three pools shaded, and the order in which the inner squares are settled](08-terrace.svg)
<p align="center">Figure 11: Left, the heights, with the depth of water in blue. Right, the order in which the inside squares are settled; the border works inwards from its lowest places</p>

Rows that settle nothing are left out of the table: most border squares have no unsettled neighbours by the time they are taken.

### Python
```python
def terrace_water(heights):
    if not heights or not heights[0]:
        return 0
    rows, cols = len(heights), len(heights[0])
    border = [(heights[r][c], r, c) for r in range(rows) for c in range(cols)
              if r in (0, rows - 1) or c in (0, cols - 1)]
    settled = {(r, c) for _, r, c in border}
    heapq.heapify(border)
    water = 0
    while border:
        level, r, c = heapq.heappop(border)
        for square in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
            nr, nc = square
            if 0 <= nr < rows and 0 <= nc < cols and square not in settled:
                settled.add(square)
                water += max(0, level - heights[nr][nc])
                heapq.heappush(border, (max(level, heights[nr][nc]), nr, nc))
    return water
```

### JavaScript
```javascript
function terraceWater(heights) {
  if (!heights.length || !heights[0].length) return 0;
  const [rows, cols] = [heights.length, heights[0].length];
  const settled = heights.map((row) => row.map(() => false));
  const border = new MinHeap(tupleBefore);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r > 0 && r < rows - 1 && c > 0 && c < cols - 1) continue;
      border.push([heights[r][c], r, c]);
      settled[r][c] = true;
    }
  }
  let water = 0;
  while (border.size) {
    const [level, r, c] = border.pop();
    for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || settled[nr][nc]) continue;
      settled[nr][nc] = true;
      water += Math.max(0, level - heights[nr][nc]);
      border.push([Math.max(level, heights[nr][nc]), nr, nc]);
    }
  }
  return water;
}
```

What goes into the heap is `max(level, height)`, the *water level* of the newly settled square, and never its bare height. Pushing the bare height is the usual mistake, and this terrace would not give it away: the total comes out as 11 instead of 12. A plainer case is a wall of 3 round two squares of height 1. The first is filled and pushed as 1. The second then seems to drain into it and stays dry, so the answer is 2 and should be 4.

**The connection with shortest paths.** In Chapter 11, Dijkstra's method takes the unsettled place with the smallest distance, where a distance is the sum of the streets along the way. Here the "length" of a way out is the highest point along it, and the heap takes the place with the lowest such height. A sum has become a maximum. The method survives, because its one condition is still met: going further along a route never makes the maximum smaller. Exercise 9 uses the same replacement on a footpath.

**Complexity.** Every square enters the heap once and leaves once: $O(rc \log(rc))$ for `r` rows and `c` columns, and $O(rc)$ memory. If heights are small whole numbers, an array of buckets, one for each height, replaces the heap and removes the logarithm.

**Edge cases.** With fewer than three rows or three columns every square is on the border, and nothing stays. An empty grid holds nothing. A completely flat terrace holds nothing. A deep hole behind an unbroken wall fills to the lowest point of the wall.

## Problem 16: Hay for sale, unless it has been withdrawn

Farms post offers of hay on a board: a price for a bale. A farm has at most one offer standing, so a new offer replaces its old one. It can also withdraw its offer. Now and then a buyer comes and takes the cheapest offer standing, or, among equal prices, the one posted first. For each buyer, report the farm and the price.

| Event | What it does |
| --- | --- |
| Hill offers at 420 | |
| Mill offers at 350 | |
| Croft offers at 380 | |
| Mill offers at 450 | Replaces Mill's 350 |
| A buyer comes | Takes Croft, 380 |
| Hill withdraws | |
| A buyer comes | Takes Mill, 450 |

**What is new.** Until now, items left a heap only from the top. Here an offer may have to go while it is somewhere in the middle. To take it out you would first have to find it, and a heap cannot help you look.

**The insight.** Leave it where it is. An offer that no longer counts does no harm in the middle of the heap, because nobody looks there. It matters only when it reaches the top, and then you can throw it away. So keep two things: the heap, which may contain dead offers, and a map from each farm to its one live offer, which is always right. The heap proposes and the map decides.

| Event | Heap, sorted, with event numbers | Live offers |
| --- | --- | --- |
| 0: Hill 420 | (420, 0) | Hill 0 |
| 1: Mill 350 | (350, 1) (420, 0) | Hill 0, Mill 1 |
| 2: Croft 380 | (350, 1) (380, 2) (420, 0) | Hill 0, Mill 1, Croft 2 |
| 3: Mill 450 | (350, 1) (380, 2) (420, 0) (450, 3) | Hill 0, Mill 3, Croft 2 |
| 4: buyer | throws away (350, 1), sells (380, 2) | Hill 0, Mill 3 |
| 5: Hill withdraws | (420, 0) (450, 3) | Mill 3 |
| 6: buyer | throws away (420, 0), sells (450, 3) | none |

**How do you know an entry is dead?** By its event number. Comparing prices is tempting, and nearly right. Suppose Mill offers 350 and withdraws, Croft offers 350, and then Mill offers 350 again. Croft's offer has been standing longer, so Croft should sell first. But Mill's first entry, dead since the withdrawal, has the price that Mill is asking now, looks alive, and carries the oldest number. Give every entry an identity of its own, and there is nothing to confuse.

**Clearing out.** Dead entries that never reach the top stay for ever. If prices change often and buyers are rare, the heap grows without limit. So whenever more than half of the heap is dead, build a fresh one from the live entries.

### Python
```python
def hay_sales(events):
    board, standing, sales = [], {}, []    # standing: seller -> number of the live offer
    live = lambda offer: standing.get(offer[2]) == offer[1]
    for number, (what, *details) in enumerate(events):
        if what == "offer":
            seller, price = details
            standing[seller] = number
            heapq.heappush(board, (price, number, seller))
        elif what == "withdraw":
            standing.pop(details[0], None)
        else:
            while board and not live(board[0]):
                heapq.heappop(board)
            if board:
                price, _, seller = heapq.heappop(board)
                del standing[seller]
                sales.append((seller, price))
            else:
                sales.append(None)
        if len(board) > 2 * len(standing):
            board = [offer for offer in board if live(offer)]
            heapq.heapify(board)
    return sales
```

### JavaScript
```javascript
function haySales(events) {
  let board = new MinHeap(tupleBefore); // [price, number, seller]
  const standing = new Map(); // seller -> number of the live offer
  const live = (offer) => standing.get(offer[2]) === offer[1];
  const sales = [];
  events.forEach(([what, seller, price], number) => {
    if (what === "offer") {
      standing.set(seller, number);
      board.push([price, number, seller]);
    } else if (what === "withdraw") {
      standing.delete(seller);
    } else {
      while (board.size && !live(board.peek())) board.pop();
      if (board.size) {
        const [paid, , from] = board.pop();
        standing.delete(from);
        sales.push([from, paid]);
      } else {
        sales.push(null);
      }
    }
    if (board.size > 2 * standing.size) board = heapOf(board.items.filter(live), tupleBefore);
  });
  return sales;
}
```

![Two lines over 2,000 price changes: one climbs steadily, the other is a saw that never passes 400](08-stale-entries.svg)
<p align="center">Figure 12: Entries in the heap while 200 farms change their prices at random and nobody buys. Without rebuilding the heap holds every price ever posted; with it, never more than twice the number of farms</p>

Does the rebuilding cost too much? A rebuild copies at most as many entries as it throws away, and an entry is thrown away once. So over any long run there is at most about one entry kept for each entry thrown away. Counted over 100,000 price changes by 200 farms, the rebuilds looked at 198,734 entries in all, two for each change. The heap stayed at 400 or below, against 100,000 without them.

**Complexity.** Each event costs one push at most, and each entry is removed once, by a pop or by a rebuild: $O(\log n)$ an event on average over the run. A single event can be slow, when it triggers a rebuild or meets a long line of dead entries at the top. The memory is $O(s)$ for `s` standing offers.

**Edge cases.** A buyer who finds nothing gets nothing, and the code records that. Withdrawing an offer that is not there does nothing. A farm that has sold may post again.

The same trick is what Chapter 11 uses for shortest paths, where a better route to a place makes the older entry stale, and what Chapter 5 uses to drop restrictions that have ended. In both, the test for "dead" is different: a time that is worse than the best known, or an end that has passed. Find the cheapest test that is never wrong.

## Problem 17: Four hundred leaning trees

After a storm, 400 trees in a city have been fitted with tilt sensors. Every tree reports once a minute how far it leans, in degrees. When the crew is free it asks for the tree that leans most, goes there and fells it. Some trees are felled by other people and must then leave the list. Ties go to the name that comes first in the alphabet.

You could solve this like the hay. But look at the traffic: 400 readings a minute make 576,000 a day, and the crew asks perhaps twenty times. Under the last method every reading puts a new entry in the heap, and nearly all of them are dead a minute later. Most readings, moreover, change hardly anything: a tree at 7.2 degrees now reports 7.3. It ought to be possible to alter the entry on the spot.

**The insight.** What stops you is only that you do not know where the entry is. So write it down. Keep a map from each tree to its present position in the list, and update the map every time an entry moves. Then a reading costs one look in the map, a change of the number, and a repair from that position: up if the entry has become more urgent, down if less.

![A heap of seven trees with the map of positions, before and after one tree's reading changes](08-placed-heap.svg)
<p align="center">Figure 13: The larch goes from 4 to 10 degrees. The map finds it at position 5, and one swap with its parent puts it right. Two lines of the map change with it</p>

There are now two structures that must agree at every moment. The way to make that easy is to let one small method do all the writing. `put` stores an entry and records its position, and nothing else in the class assigns to `items[i]`.

`settle` repairs in both directions, for the reason given in "Why the top is enough": after a change, or after filling a hole, the entry may be too small for its place or too large. Only one of the two loops can do any work, so trying both costs a comparison or two. Instead of swapping at every step, it holds the entry aside, slides the others along, and puts the entry down once at the end.

### Python
```python
class PlacedHeap:
    def __init__(self):
        self.items = []                    # (priority, key), smallest on top
        self.place = {}                    # key -> position in items

    def put(self, i, item):
        self.items[i] = item
        self.place[item[1]] = i

    def settle(self, i):
        a, item = self.items, self.items[i]
        while i > 0 and item < a[(i - 1) // 2]:
            self.put(i, a[(i - 1) // 2])
            i = (i - 1) // 2
        while 2 * i + 1 < len(a):
            child = 2 * i + 1
            if child + 1 < len(a) and a[child + 1] < a[child]:
                child += 1
            if not a[child] < item:
                break
            self.put(i, a[child])
            i = child
        self.put(i, item)

    def set(self, key, priority):
        i = self.place.get(key, len(self.items))
        if i == len(self.items):
            self.items.append(None)
        self.put(i, (priority, key))
        self.settle(i)

    def remove(self, key):
        i, last = self.place.pop(key), self.items.pop()
        if i < len(self.items):
            self.put(i, last)
            self.settle(i)

    def pop(self):
        top = self.items[0]
        self.remove(top[1])
        return top


def lean_rounds(events):
    trees, visits = PlacedHeap(), []
    for what, *details in events:
        if what == "reading":
            tree, lean = details
            trees.set(tree, -lean)
        elif what == "felled":
            if details[0] in trees.place:
                trees.remove(details[0])
        else:
            visits.append(trees.pop()[1] if trees.items else None)
    return visits
```

### JavaScript
```javascript
function PlacedHeap() {
  this.items = []; // [priority, key], smallest on top
  this.place = new Map(); // key -> position in items
}

PlacedHeap.prototype = {
  put(i, item) {
    this.items[i] = item;
    this.place.set(item[1], i);
  },
  settle(i) {
    const a = this.items;
    const item = a[i];
    while (i > 0 && tupleBefore(item, a[(i - 1) >> 1])) {
      this.put(i, a[(i - 1) >> 1]);
      i = (i - 1) >> 1;
    }
    while (2 * i + 1 < a.length) {
      let child = 2 * i + 1;
      if (child + 1 < a.length && tupleBefore(a[child + 1], a[child])) child++;
      if (!tupleBefore(a[child], item)) break;
      this.put(i, a[child]);
      i = child;
    }
    this.put(i, item);
  },
  set(key, priority) {
    const i = this.place.get(key) ?? this.items.length;
    this.put(i, [priority, key]);
    this.settle(i);
  },
  remove(key) {
    if (!this.place.has(key)) throw new Error("no such key");
    const i = this.place.get(key);
    const last = this.items.pop();
    this.place.delete(key);
    if (i < this.items.length) {
      this.put(i, last);
      this.settle(i);
    }
  },
  pop() {
    const top = this.items[0];
    this.remove(top[1]);
    return top;
  },
};

function leanRounds(events) {
  const trees = new PlacedHeap();
  const visits = [];
  for (const [what, tree, lean] of events) {
    if (what === "reading") trees.set(tree, -lean);
    else if (what === "felled") {
      if (trees.place.has(tree)) trees.remove(tree);
    } else {
      visits.push(trees.items.length ? trees.pop()[1] : null);
    }
  }
  return visits;
}
```

`remove` works for any key. It takes the last entry off the list and, unless that was the very entry to be removed, drops it into the hole. `pop` is then only "remove whatever is on top".

The lean is stored as a negative number so that the largest is on top. The key comes second in each entry, so ties go to the first name.

**How much work is it?** In a run of 100,000 readings, each differing from the last by at most a tenth of a degree, an entry moved 0.012 places on average: nearly every reading was one look in the map and at most three comparisons. When every reading was a fresh random number, the average was 1.2 places. The $O(\log n)$ is a ceiling that is rarely touched.

**Which of the two?** Both are right, and the choice is about traffic and about code.

| | Stale entries, Problem 16 | Known places, Problem 17 |
| --- | --- | --- |
| A change costs | A push, every time | A map look-up, and as many moves as the change deserves |
| Entries held | Up to twice the live ones | Exactly the live ones |
| Looking at the top | May have to clear dead entries first | Immediate |
| Heap | The library's | Your own, about 40 lines |
| Suits | Few changes for each removal | Many changes for each removal |

In an interview, start with stale entries, because it is less to write and less to get wrong. Offer the second if you are asked for changes in place, for a strict limit on memory, or for a look at the top that never has to wait.

**Edge cases.** Setting the same lean again moves nothing. Asking for a tree when the list is empty gives nothing. In Python the keys are compared when two priorities tie, so they must be of one type. Removing a key that is not there, or popping an empty heap, is an error in this class, which is why `lean_rounds` asks first.

## Problem 18: A day in the pottery

A pottery has one wheel, one kiln and one glazing table. Each piece that comes in has its own route: a list of stations with the minutes it needs at each. The kiln can appear twice, since a glazed pot is fired again. A station works on one piece at a time, in the order in which the pieces reach it; if two reach it in the same minute, the lower piece number goes first. When will each piece be finished?

| Piece | Comes in at | Route |
| --- | --- | --- |
| 0, vase | 0 | wheel 20, kiln 60, glazing 10, kiln 40 |
| 1, bowl | 5 | wheel 15, kiln 60 |
| 2, tile | 10 | glazing 15, kiln 50 |

The vase is finished at minute 230, the bowl at 190 and the tile at 130.

**A plausible program.** Note for each station the minute at which it will be free. Take the pieces one after another and walk each along its route, starting every step as soon as both the piece and the station are free. That works for the single row of ovens in Problem 6, and it gives 130, 190 and 240 here. The bowl's time is right by luck and the other two are wrong. The program books the vase's *second* firing, at minute 90, before it has looked at the tile, which reached the kiln at minute 25. It also makes the tile wait for the glazing table until 90, although the table stands empty until 80.

Taking the stations one after another fails too. The kiln needs to know what comes from the glazing table, and the table needs to know what comes from the kiln.

**The insight.** Neither the pieces nor the stations are the right order. *Time* is. Suppose you always deal with whatever happens next in the whole pottery. When a piece reaches the kiln at minute 25, everything that reached the kiln earlier has already been dealt with and has its booking. So the piece takes its place behind them, and its start is known at once: now, or when the kiln is free, whichever is later.

So keep a heap of *events*, each saying "at this minute, this piece reaches this step of its route". Take the earliest. Book the station. The piece will reach its next step when this one ends, and that is a new event for the heap.

| Minute | Piece reaches | Station free from | Works | New event |
| --- | --- | --- | --- | --- |
| 0 | vase, wheel | | 0–20 | vase at kiln, 20 |
| 5 | bowl, wheel | 20 | 20–35 | bowl at kiln, 35 |
| 10 | tile, glazing | | 10–25 | tile at kiln, 25 |
| 20 | vase, kiln | | 20–80 | vase at glazing, 80 |
| 25 | tile, kiln | 80 | 80–130 | tile done, 130 |
| 35 | bowl, kiln | 130 | 130–190 | bowl done, 190 |
| 80 | vase, glazing | 25 | 80–90 | vase at kiln, 90 |
| 90 | vase, kiln | 190 | 190–230 | vase done, 230 |

![A chart with a row for each station and a bar for each piece of work along a line of minutes](08-pottery.svg)
<p align="center">Figure 14: The day by station. The vase came first and leaves last, because it needs the kiln twice and the second time it stands behind the tile and the bowl</p>

### Python
```python
def pottery_day(pieces):
    events = [(arrives, i, 0) for i, (arrives, _) in enumerate(pieces)]
    heapq.heapify(events)
    free_at = {}
    finished = [None] * len(pieces)
    while events:
        now, i, step = heapq.heappop(events)
        route = pieces[i][1]
        if step == len(route):
            finished[i] = now
            continue
        station, minutes = route[step]
        start = max(now, free_at.get(station, now))
        free_at[station] = start + minutes
        heapq.heappush(events, (start + minutes, i, step + 1))
    return finished
```

### JavaScript
```javascript
function potteryDay(pieces) {
  const events = heapOf(pieces.map(([arrives], i) => [arrives, i, 0]), tupleBefore);
  const freeAt = new Map();
  const finished = pieces.map(() => null);
  while (events.size) {
    const [now, i, step] = events.pop();
    const route = pieces[i][1];
    if (step === route.length) {
      finished[i] = now;
      continue;
    }
    const [station, minutes] = route[step];
    const start = Math.max(now, freeAt.get(station) ?? now);
    freeAt.set(station, start + minutes);
    events.push([start + minutes, i, step + 1]);
  }
  return finished;
}
```

There is no list of waiting pieces anywhere. The queue in front of each station is hidden in one number, `free_at`: each arrival is booked behind everything that arrived before it, and only the end of the line matters.

**Why the order can be trusted.** This is "nothing comes before the one that made it" again. An event at minute `t` only creates events at `t` or later, because no job takes a negative time. So once the clock shows `t`, no event before `t` can turn up, and a booking made now will never have to be changed. If the statement said "a finished pot is relabelled as having arrived ten minutes earlier", the method would fail.

**Complexity.** A piece with `s` steps makes `s + 1` events. With `E` events altogether and `p` pieces the time is $O(E \log p)$, since each piece has at most one event in the heap at any moment. The day above has 11 events. A program that ticked through it minute by minute would take 230 steps and do nothing in most of them; events let the clock jump.

**Edge cases.** A piece with an empty route is finished when it arrives. A step of 0 minutes is harmless: it makes an event for the same minute and the same piece, and that still comes before any higher-numbered piece. With no pieces the answer is an empty list.

**Follow-up: a second kiln.** `free_at` for the kilns becomes a small heap of two numbers, and each firing takes the smaller. That is the `busy` heap of the bakery.

**Follow-up: the shortest job first.** Suppose the kiln always takes the waiting pot with the shortest firing. Now you cannot book a pot when it arrives, because a shorter one may arrive while the kiln is still busy. The decision has to be put off until the kiln becomes free. That needs a second kind of event, "this station is free", and a heap of waiting pieces for each station. When both kinds fall in the same minute, let the arrivals go first, so that the choice is made with everybody present. Most simulations grow in just this way: more kinds of event, and the same loop around them.

## Counting the steps

Three claims from the first half of the chapter deserve to be counted: that heapify beats pushing, that a board is cheap on a long stream, and that heapsort is seldom the fastest sort. The unit is one comparison between two items. Because `MinHeap` takes its comparator from outside, a comparator that counts is all the equipment needed.

### Python
```python
def build_comparisons(items):
    count = 0

    def before(a, b):
        nonlocal count
        count += 1
        return a < b

    heap = MinHeap(before)
    for item in items:
        heap.push(item)
    by_pushing, count = count, 0
    heap_of(items, before)
    return by_pushing, count


def board_changes(values, k):
    board, changes = [], 0
    for value in values:
        if len(board) < k:
            heapq.heappush(board, value)
            changes += 1
        elif board and value > board[0]:
            heapq.heapreplace(board, value)
            changes += 1
    return changes
```

### JavaScript
```javascript
function buildComparisons(items) {
  let count = 0;
  const before = (a, b) => {
    count++;
    return a < b;
  };
  const heap = new MinHeap(before);
  for (const item of items) heap.push(item);
  const byPushing = count;
  count = 0;
  heapOf(items, before);
  return [byPushing, count];
}

function boardChanges(values, k) {
  const board = new MinHeap();
  let changes = 0;
  for (const value of values) {
    if (board.size < k) {
      board.push(value);
      changes++;
    } else if (board.size && value > board.peek()) {
      board.pop();
      board.push(value);
      changes++;
    }
  }
  return changes;
}
```

**Pushing against heapify.** Two kinds of input, random numbers and numbers in falling order:

| Items | Pushes, random | Pushes, falling | Heapify, random | Heapify, falling |
| --- | --- | --- | --- | --- |
| 100 | 208 | 480 | 171 | 190 |
| 1,000 | 2,229 | 7,987 | 1,875 | 1,982 |
| 10,000 | 22,674 | 113,631 | 18,802 | 19,982 |
| 100,000 | 227,285 | 1,468,946 | 188,033 | 199,978 |

![Comparisons per item for four cases as the number of items grows; only pushing in falling order climbs](08-build-cost.svg)
<p align="center">Figure 15: Comparisons for each item. Three of the four lines are flat; pushing numbers that keep getting smaller grows with the depth of the tree</p>

The right-hand columns are as promised: just under two comparisons for each item, whatever the order. The surprise is the first column. Pushing *random* numbers is linear too, at about 2.3 comparisons each. The reason is in the shape of the tree. Half of all places are leaves, so a random newcomer usually belongs near the bottom, where it arrives, and stops after a step or two. The famous $O(n \log n)$ needs each newcomer to be smaller than nearly everything before it.

That happens more often than it sounds. Times counted down, prices in a falling market, distances to something you are approaching: all of these arrive in falling order. If the items are all there at the start, call `heapify` and do not think about it. If they arrive one by one, you have no choice, and you will probably be lucky.

**The board on a long stream.** Problem 1 said that most newcomers lose after one comparison. How many win? `board_changes` counts them, here for a board of ten and random values:

| Stream length | Changes to the board | Expected |
| --- | --- | --- |
| 100 | 27 | 32.6 |
| 1,000 | 59 | 55.6 |
| 10,000 | 79 | 78.6 |
| 100,000 | 90 | 101.6 |
| 1,000,000 | 118 | 124.6 |

![The number of changes to a board of ten against the length of the stream, close to a straight line on a logarithmic axis](08-board-changes.svg)
<p align="center">Figure 16: Each time the stream becomes ten times longer, the board of ten changes about 23 more times. Dots are one run, the line is the expected number</p>

A million values, and the heap was touched 118 times. The other 999,882 values cost one comparison each. The expected column comes from a short argument. If the values are in random order, the `i`-th one is among the ten largest so far with chance $10/i$, because each of the first `i` is equally likely to hold any rank. So the expected number of changes is $10 + 10/11 + 10/12 + \dots + 10/n$, which grows like $10 \ln n$. In general it is about $k + k \ln(n/k)$. The cost $O(n \log k)$ is true and far too gloomy: it is really $n$ comparisons plus a small number of sifts.

The gloomy case exists. If the values rise steadily, every single one gets onto the board, and all the sifting is paid for. Someone who asks for the ten *latest* entries of a log in time order has met it. They need the last ten lines and no heap at all.

**Sorting with a heap.** For 100,000 random numbers, Python's `heapq` needed 164,950 comparisons for `heapify` and 1,534,602 for popping everything, 1.70 million in all. The built-in sort needed 1.53 million. That is only 11% apart, yet on one laptop, with a million numbers, building and popping took between five and nine times as long as `sorted`. The comparisons are not the difference. A sift jumps from position `i` to position `2i + 1`, so after a few levels each step lands in a distant part of memory, while a merge sort walks along its lists from end to end. And each pop is a separate call. Use a heap when you do not need everything, or when things keep arriving; if you want the whole list in order, sort it.

One more number, for the curious. This chapter's own `MinHeap` used 2.83 million comparisons for the same pops, nearly twice as many as `heapq`. At each level `sink` compares the two children with the sinking item, two comparisons a level. `heapq` moves the smaller child up without asking whether the item could stop there, at one comparison a level, until it reaches a leaf, and then lets the item climb back. As the item came from the bottom of the heap, it usually belongs near the bottom, and the climb is short.

## Debugging clinic

Six broken programs follow. Each one gives the right answer on some reasonable examples. Look for the smallest input that breaks it before you read the diagnosis. Heaps are awkward to debug because a damaged heap still answers, and often answers correctly for a while.

### 1. The sift that stops at the first smaller child

```text
sink(a):
    i = 0
    loop:
        for child in 2*i + 1, 2*i + 2:
            if child < len(a) and a[child] < a[i]:
                swap a[child], a[i]
                i = child
                continue the outer loop
        return
```

With up to three items it works. Take the heap `1, 3, 2, 4` and pop twice. The first pop returns 1 and puts the 4 at the root, giving `4, 3, 2`. The left child is smaller, so the 4 swaps with the 3, and the list is `3, 4, 2`. The second pop returns 3, and the 2 is still inside.

The code swaps with *a* smaller child, where the rule says the *smaller* child. The new parent must be no larger than its other child as well. Compare the two children with each other first, and then the winner with the item. A test that pops everything and checks the order finds this at once. A test that pops only one item never will.

### 2. The booking that was cancelled

The bakery of Problem 6 cancels a tray, and its oven must leave the `busy` heap.

```text
busy.remove((finish, oven))     # Python's list.remove
```

`list.remove` finds the entry and closes the gap by moving every later item one place to the left. In a heap a position is an address: the children of position 3 are at 7 and 8. Shift the list and every later item has a new parent.

What makes this one unpleasant is how long it can stay hidden. With up to five items, and as long as the entry removed is not the top one, no removal leads to a wrong order of popping, although the list may already have stopped being a heap. With six, take `1, 2, 4, 5, 3, 6` and remove the 2. The list becomes `1, 4, 5, 3, 6`, where the 3 sits under the 4. The pops then give 1, 4, 3, 5, 6.

Three honest repairs: call `heapify` after the removal, which costs $O(n)$, as does the search; mark the entry as dead and leave it, as in Problem 16; or know its place, as in Problem 17. The same fault appears without any removal when a program changes an entry in place, for example `entry[0] = new_time` on a list stored in the heap. The heap has no way to notice.

### 3. The halves that were only counted

A running median, written from memory.

```text
for t in times:
    if len(low) == len(high): push t into low
    else:                     push t into high
    median = top of low, or the average of both tops
```

The sizes are always right. For the times 1, 2 the answers are 1 and 1.5, both correct. For 2, 1 they are 2 and 1.5, correct again: with two items the average is the same whichever side each is on. The third item breaks it. After 1, 2, 3 the lower half holds 1 and 3, its top is 3, and the program reports 3 as the median.

Newcomers were sent to the half that had room, whether or not they belonged there. The cure is the detour of Problem 5: push into one half, and let that half's extreme item cross over. When a structure has two promises, write a test for each. Here, `top of low <= top of high` after every step would have found the fault for 2, 1 already, where the medians themselves look fine.

### 4. The cancellation that cancelled too much

Lazy deletion, with a set of what has been cancelled.

```text
add(price):     push price
cancel(price):  add price to gone
cheapest():     while top is in gone: pop
                return top
```

Two sellers each offer at 5, and one of them cancels. Now `cheapest` throws away both. Or one seller offers 5, cancels, and offers 5 again: the new offer is refused for ever, because 5 is still in the set.

The set holds *values*, and what was cancelled was one *entry*. Give each entry a number of its own, as in Problem 16, and put that in the set. If only values are available, use a count for each value instead of a set, and lower the count by one each time a dead copy is thrown away. That is right whenever equal entries are truly interchangeable.

### 5. A cell that is reached twice

The grid of Problem 4, in its general form, starting from one corner.

```text
heap = [(total(0, 0), 0, 0)]
while heap and more are wanted:
    take (t, i, j) and report it
    if i + 1 is a row:      push (total(i + 1, j), i + 1, j)
    if j + 1 is a column:   push (total(i, j + 1), i, j + 1)
```

Cell (1, 1) can be reached from the cell above it and from the cell on its left. Both push it. For the fares of Problem 4 the fifth answer comes out as `(4350, 1, 1)` a second time, and `(4700, 2, 0)` never appears. On a grid of two by two, asking for all four gives the right four, and only a request for a fifth shows the repeat.

It is also far slower than it looks. A cell is pushed once for every *path* that leads to it, and the number of paths explodes. Emptying a grid of 10 by 10, which has 100 cells, makes 184,755 pops. Keep a set of the cells that have been pushed, and check it when you *push*. If you check when you pop, the answers are right and the heap still holds copies. Better, give every cell a single maker, as Problem 4 does with its rows and Problem 14 with its two moves.

### 6. The comparator from the other library

This one is JavaScript, and one line long.

```text
const heap = new MinHeap((a, b) => a - b);
```

Push 1 and then 2, and `peek` returns 2. Six numbers come out in no order at all: 5, 3, 8, 1, 9, 2 are popped as 2, 9, 3, 8, 1, 5.

`Array.prototype.sort` wants a function that returns a negative number, zero or a positive number. `MinHeap` wants a function that says yes or no. The expression `a - b` is negative when `a` belongs first and positive when it does not, and in JavaScript both count as "yes". The only "no" is zero. So the heap believes that everything belongs before everything else.

Nobody is protected from this by experience, because both conventions are common. Heap libraries often want the numeric kind, and this chapter's class wants the other. Before using any heap you did not write, push 2 and 1 and look at what is on top. It takes five seconds.

### Checks that need no second program

A slow program that sorts after every change is the best test for all the above, on random lists of up to about eight small numbers. These checks need no second program, and can stay in the code while you work:

| After every change | Because |
| --- | --- |
| No item is smaller than its parent | It is the definition; exercise 5 writes it |
| The items are the same ones as before, plus or minus one | A sift that overwrites instead of swapping loses items |
| Popping everything gives a list that never falls | It would have caught programs 1, 2 and 6 |
| `top of low <= top of high`, and the sizes differ by at most one | The two promises of the median |
| Shuffling the input does not change a board's result | The best `k` do not depend on the order of arrival |
| Adding 100 to every number adds 100 to every median or board entry | Catches a forgotten minus sign in a max-heap |

### Common slips

- **Using the wrong kind of heap for the board.** For the `k` *largest*, the board needs the *smallest* on top, because that is the entry a newcomer must beat. A max-heap would need all $n$ items.
- **Comparing arrays with `<` in JavaScript.** It compares them as text. Always pass a comparator for arrays.
- **Assuming the heap list is sorted.** Only position 0 is certain. Iterating over a heap does not give sorted order; pop, or sort a copy.
- **Calling `heapreplace` without checking.** It always removes the root, even when the newcomer is smaller.
- **Looking for the smallest with `min(heap)`.** The answer is right and costs $O(n)$, when `heap[0]` would do. The same goes for `heapify` after each push: right, and slower than having no heap.
- **Reading the top of an empty heap.** In a loop such as `while busy[0][0] <= ready`, the check for emptiness has to come first.

## Which pattern is it?

Twelve invented descriptions. After each comes the pattern that fits and the detail that decides it. Several look like heap problems and are not. Cover the answer and commit yourself first.

**1.** *An archive has forty card drawers. Each is in alphabetical order. They are to be copied into one alphabetical catalogue.*

A merge front with forty entries, Problem 3. The giveaway is "each is in order". Joining the drawers and sorting would also work, and it would throw away what the drawers already know: with a heap of forty, each card costs a handful of comparisons, however many cards there are.

**2.** *A gardener has measured 300 sunflowers and wants to know the middle height.*

Sort, or quickselect if there were many more. The word "median" suggests two heaps, but there is one question about a list that has stopped changing. Two heaps earn their keep only when the median is wanted after every new flower.

**3.** *A town pharmacy has given every request one of four urgency levels. The most urgent is served first, and within a level the earliest.*

Four plain queues, one for each level. Look for the first that is not empty. A heap of `(level, arrival number)` is correct and does a little more work than necessary. When there are few possible priorities, sort the *requests* into boxes and leave the heap alone.

**4.** *A cheese shop sells its oldest cheese first. Cheeses arrive every morning.*

If "oldest" means longest in the shop, a queue: they leave in the order in which they came. If it means the earliest best-before date, and dates vary by cheese, a heap by date. Ask which. A queue is a priority queue whose priority is the time of arrival, and then it needs no heap.

**5.** *After each vote in a talent show, display the five acts with the most votes.*

A map of counts, and then care. A board of five does not work directly, because the counts change after an act has been looked at, and an act already on the board may be counted again. If the display is refreshed once a second, picking five out of 80 counts with one pass each time is entirely adequate. If it must follow every vote among a million acts, use a heap that knows its places, Problem 17, and read its first five as in exercise 7. The giveaway is that values change after they are seen.

**6.** *Two people are to carry a set of boxes of known weights in one trip. Split the boxes so that the loads are as equal as possible.*

Dynamic programming, Chapter 13. The tempting heap solution gives each box, heaviest first, to whoever carries less at the moment. For 3, 3, 2, 2 and 2 it ends with 7 against 5, though 6 against 6 was possible. It is a decent quick estimate and not an answer.

**7.** *A printer always prints the shortest waiting document next, while new documents keep arriving.*

A heap by number of pages, with arrivals sorted by time and poured in as the clock passes them, like the events of Problem 10. Notice that it prints whatever is shortest *now*, and a long document may wait all day. If the statement goes on to complain about that, the priority must change with waiting time.

**8.** *Given a number of seat reservations with a start and an end, what is the largest number of seats taken at once?*

A sweep over sorted times, Chapter 5, Intervals. A heap of end times gives the same count. It becomes the better choice when the question is *which* seat each person gets, because then the freed seats have to be handed out again.

**9.** *Lamp posts are numbered along a road. Some are broken. Again and again: which working lamp is the first at or after number `x`? Lamps break and are repaired all the time.*

A sorted structure, Chapters 6 and 10. A heap can tell you the lowest working lamp on the whole road and nothing about "at or after `x`". A question that starts at an arbitrary point in the order is the clearest sign that a heap will not do.

**10.** *A climber crosses an ice field marked out in squares, each with a danger from 1 to 100. Find the route whose most dangerous square is as safe as possible.*

Best-first search with a heap whose key is the largest danger so far, as on the terrace of Problem 15. The giveaway is a route judged by its worst step. Alternatively guess a limit, check with a plain search whether the field can be crossed below it, and halve, as in Chapter 6: with only a hundred levels that takes seven searches.

**11.** *A radio telescope records a billion signals a night. Afterwards the astronomers want the hundred strongest.*

A board of a hundred. "Afterwards" sounds as if everything could be sorted, but a billion records may well not fit in memory, and the board needs one pass and room for a hundred. By the argument in "Counting the steps", if the signals come in no particular order it changes only about 1,700 times.

**12.** *Several villages are to be joined by water pipes, given the price of each possible pipe. Which pipes should be laid?*

A minimum spanning tree, which is a problem about graphs, the subject of Chapter 11. One method for it sorts all pipes once; another grows a network from one village and keeps the pipes that lead out of it in a heap. So a heap may be part of the solution, and it is not the idea of the solution. Naming the pattern "heap" here would leave out the reason why it works.

If there is one question that sorts these out, it is this: *do I need the best again and again, from a collection that changes in between?* Numbers 2, 6 and 9 fail it in three different ways. In 2 nothing changes. In 6 the best next step is not part of the best result. In 9 the question is not about the best at all.

## Explaining it in an interview

Start from what is repeatedly needed: "I need the cheapest open choice, again and again, while new choices appear, so a heap fits." Then say what the heap holds and state its invariant: "The heap holds the earliest unread entry of every gate, so the top is the earliest unread entry anywhere."

Give the costs with their reason: "Each entry is pushed and popped once, and the heap never holds more than $k$ entries, so it's $O(N \log k)$." In JavaScript, say early that you will write a small heap class; in Python, say how ties are broken and whether you negate for a max-heap. Then trace a few steps, writing the heap's contents in sorted order for readability, and mention empty input, `k` of 0 and ties.

If the time is short and the language has no heap, ask whether you may assume one with `push`, `pop` and `peek`. Most interviewers say yes and prefer to spend the time on the idea. Offer to write it at the end.

### Follow-up questions

**Why is heapify $O(n)$ when $n$ pushes are $O(n \log n)$?** Pushing sifts each new item *up* from the bottom, and most items live near the bottom, so in a bad order many travel far. Heapify sifts items *down*, and most items are already near the bottom, so most travel a short way. The sum of the distances is less than $n$.

**Can you find the `k` largest faster than $O(n \log k)$?** Quickselect partitions the list around a pivot, as quicksort does, but only recurses into the side that holds the `k`-th item. It is $O(n)$ on average and $O(n^2)$ in the worst case, needs all items in memory, and rearranges them. For a stream, the board is the right answer.

**How would you merge 1,000 sorted files of 1 GB each with 1 GB of memory?** Problem 3 with buffers: read each file in blocks of about half a megabyte, keep a heap of the 1,000 front entries, and write the output in large blocks. The heap is tiny; the memory goes on buffers.

**For the late readings, why not just use insertion sort?** It is $O(n \cdot k)$ and works in place, so for `k` of 5 or 10 it is often faster in practice than a heap. For `k` of 1,000 the heap's $O(n \log k)$ wins by about a hundred times, and only the heap works on a stream without holding everything.

**Is a heap stable?** No. Two items with equal keys may come out in either order, because a sift compares items only with parents and children and never asks who came first. Add an arrival number as the second part of the key, and equal items leave in the order in which they came.

**Can a heap give both the smallest and the largest?** Not one ordinary heap. Keep two, one in each direction, with entry numbers and lazy deletion so that an item taken from one is ignored in the other. Or keep a sorted structure. If items only ever leave from the small end, one variable for the largest is enough, as with the fountains, provided you reset it when the heap runs empty.

**Several threads use the queue. What changes?** Every push and pop may touch the root, so they cannot simply run side by side, and a single lock round the heap is the usual start. If that becomes the bottleneck, give each thread its own heap and accept that the item taken is only *nearly* the most urgent, if the problem allows it. Say that this is a change to the promise and not only to the code.

**What if the top item never gets its turn?** The opposite is the real danger: something of low priority waits for ever while more urgent work keeps arriving. Let the priority improve with waiting time. If everyone's priority improves at the same rate, the *order* of two waiting items never changes, so you can use `arrival time - bonus for urgency` as a fixed key and never have to update the heap.

## Two mock interviews

Both are invented, and cut down from what forty minutes would hold. The comments in italics say what the interviewer is weighing.

### The first: marks for a brass band

**Interviewer:** At a brass band contest, marks arrive one at a time. After each mark a screen shows the average, but with the `drop` highest marks and the `drop` lowest marks left out. Give me the list of averages.

**Candidate:** A few questions. What should the screen show while there are too few marks, say two marks with `drop` of 1?

**Interviewer:** Nothing. Use null, or `None`.

**Candidate:** Are the marks whole numbers? And can a mark be corrected or withdrawn later?

**Interviewer:** Whole numbers from 0 to 100. Never corrected. But the audience votes too, by telephone, so there may be millions.

*Two of these questions matter a great deal. Whether marks can be withdrawn decides which solutions are possible, and the number of them decides whether memory counts. The candidate has not said "heap" yet, which is fine.*

**Candidate:** Let me do an example. Marks 80, 95, 62, 85, 90, 70 with `drop` of 1. After three, I leave out 95 and 62 and show 80. After four: 80 and 85, so 82.5. After five: 80, 85, 90, so 85. After six, I drop 62 and 95, and the rest are 70, 80, 85 and 90, which is 325 over 4, 81.25.

The slow way is to keep a sorted list and add up the middle each time. Inserting is $O(n)$, and adding up is $O(n)$.

My first idea is something like a running median. That has one boundary, between two halves. Here there are two boundaries, so three groups: the lowest `drop`, the middle, and the highest `drop`. The lowest group needs its largest on top and the highest group its smallest. And the middle...

**Interviewer:** Yes, the middle?

**Candidate:** I was going to say it needs both, since it borders on both groups. That would be awkward, because a heap has only one top. But let me think about what moves. A new mark comes in. If it is higher than the smallest of the highest group, it goes in there and pushes that one out, into the middle. Does anything ever go from the middle back to an outer group? The outer groups have a fixed size, and marks never leave them except by being pushed out. So no. Once a mark is in the middle it stays there for good.

Then I never need to *find* anything in the middle. I only need its sum and how many there are.

*This is the point of the problem, and the candidate got there by asking what moves, instead of settling for the first structure that came to mind. Notice the pause at "awkward". Saying the obstacle aloud gave the next thought somewhere to start.*

**Interviewer:** So what do you store?

**Candidate:** Two boards of size `drop`. The highest marks, with the smallest on top. The lowest marks, with the largest on top. The sum of each board, and the sum of everything. The middle is the total less the two boards. Memory is $O(drop)$, whatever the number of votes.

**Interviewer:** At the start there are fewer than `drop` marks. Would the same mark not be in both boards?

**Candidate:** It would. With one mark and `drop` of 1 it is the highest and the lowest. With fewer than `2 * drop` marks the boards overlap, and with exactly that many nothing is left between them. In both cases the screen shows nothing. As soon as there are more, the `drop` highest and the `drop` lowest are different marks. If some are equal in value, it does not matter which copy is where, because I only subtract values.

*A good answer to a question that was meant to unsettle. It could have been "I'll add an `if`".*

### Python
```python
def trimmed_averages(marks, drop):
    highest, lowest = [], []               # lowest holds negated marks
    total = high_sum = low_sum = 0
    averages = []
    for count, mark in enumerate(marks, 1):
        total += mark
        heapq.heappush(highest, mark)
        heapq.heappush(lowest, -mark)
        high_sum += mark
        low_sum += mark
        if count > drop:
            high_sum -= heapq.heappop(highest)
            low_sum += heapq.heappop(lowest)
        middle = count - 2 * drop
        averages.append((total - high_sum - low_sum) / middle if middle > 0 else None)
    return averages
```

### JavaScript
```javascript
function trimmedAverages(marks, drop) {
  const highest = new MinHeap();
  const lowest = new MinHeap((a, b) => a > b);
  let total = 0;
  let highSum = 0;
  let lowSum = 0;
  return marks.map((mark, i) => {
    total += mark;
    highest.push(mark);
    lowest.push(mark);
    highSum += mark;
    lowSum += mark;
    if (i + 1 > drop) {
      highSum -= highest.pop();
      lowSum -= lowest.pop();
    }
    const middle = i + 1 - 2 * drop;
    return middle > 0 ? (total - highSum - lowSum) / middle : null;
  });
}
```

**Candidate:** I push onto both boards first and then take one off if there are more than `drop`. That way `drop` of 0 needs no special case: the mark goes in and comes straight out. Let me run the example. After 80 both boards hold 80. The count is 1, and 1 less 2 is negative, so nothing. After 95: the highest board takes 95 and gives up the 80; the lowest takes 95 and gives it up again. Count 2, middle 0, still nothing. After 62: the highest keeps 95, the lowest swaps 80 for 62. Total 237, less 95, less 62, is 80, over 1. Right.

**Interviewer:** What does it cost?

**Candidate:** $O(\log drop)$ for each mark at worst. In practice less, if I test against the top before pushing, because most of a million votes will beat neither board.

**Interviewer:** Suppose the marks have one decimal, like 8.1.

**Candidate:** Then I would be careful. I add and subtract thousands of times, and 8.1 has no exact binary form, so the error grows slowly. I would store tenths as whole numbers and divide at the end.

**Interviewer:** Last one. The organisers now want to leave out the highest and lowest *ten per cent*.

**Candidate:** Then the boards grow with the number of marks. When there are ten more marks, each board must take in one more, and that one comes from the middle: its largest, or its smallest. So my argument fails. Marks do go back, and I would have to be able to find things in the middle. Now I do need the middle in a structure with two ends. Two heaps with lazy deletion would do it, or a sorted list for moderate sizes. And the memory becomes $O(n)$, since any mark may be needed again.

*The candidate names the step of the argument that no longer holds, and builds the new answer from there. That is worth more than knowing the follow-up by heart. A strong yes.*

### The second: fresh flowers in the lobby

**Interviewer:** A hotel shows one vase of flowers in its lobby each day, and throws it away in the evening. Growers deliver in the mornings. `deliveries[d]` is a pair: how many vases come on day `d`, and for how many days they last, counting day `d` itself. On how many days can the hotel show fresh flowers?

**Candidate:** So I pick a vase each day. I want to use up as many as I can, so I should always take from the biggest delivery that is left, or it will go to waste. A max-heap by number of vases. I'll write that.

```text
for each day, while deliveries or vases remain:
    push today's (vases, first day wilted)       # most vases on top
    pop deliveries from the top while they have wilted
    take one vase from the top, count the day
```

*Under a minute from the question to the code, with no example and no reason beyond "I should". The interviewer has seen this plan before and has a small case ready.*

**Interviewer:** Try two days. On day 0, two vases that last two days. On day 1, two vases that last three.

**Candidate:** Day 0: take one from the first delivery, one left, good through day 1. Day 1: the new delivery has two, which is more than one, so take from that. Day 2: the first delivery has wilted. The second has one left. Take it. Day 3: nothing. That makes three days.

And the best would be... day 0 and day 1 from the first delivery, days 2 and 3 from the second. Four. So mine is wrong.

**Interviewer:** What would you change?

**Candidate:** The small delivery got left behind. So perhaps the *smallest* first, to finish it off?

**Interviewer:** Is that better?

**Candidate:** I should check before I say so. I want a small delivery that lasts long, and a big one that doesn't. Day 0: three vases that last three days. Day 1: one vase that lasts five. Smallest first: day 0 from the first, day 1 the single one, day 2 from the first, and on day 3 its last vase has wilted. Three days. Using up the first delivery would give days 0, 1 and 2, and then the single one on day 3. Four. So that is wrong as well.

*Now the interview turns. The second guess was no better founded than the first, but this time the candidate went looking for the case that would break it, and found it alone.*

**Candidate:** Both times I was ordering by *how many*, and both counterexamples were about *how long*. Let me start again from what I need each morning. I need one vase. Which one? The one I can least afford to keep: the one that wilts first. The others will still be there tomorrow.

**Interviewer:** That sounds reasonable. So did the other two.

**Candidate:** Fair. Let me argue it. Take a best plan, and suppose that today it shows vase X, although there is a vase Y here that wilts sooner. If the plan shows Y on some later day, swap them. Y is fresh today. X is fresh on that later day, because Y was and X lasts longer. If the plan never shows Y, show Y today instead of X. Either way the number of days is the same, so there is a best plan that shows the first to wilt.

*That is a complete exchange argument in five sentences. The interviewer's push was fair, and the answer to it is the difference between a guess and a solution.*

**Candidate:** So a min-heap keyed by the first day on which a delivery has wilted, with the number of vases as a passenger. Each morning: push today's delivery, throw away what has wilted, and take one from the top. Wilted deliveries are always at the top, because that is the order of the heap, so I never have to search for them.

**Interviewer:** Good. When does your loop end?

**Candidate:** When there are no more deliveries and the heap is empty.

**Interviewer:** The last delivery is a thousand million silk flowers. They last a thousand million days.

**Candidate:** Then I would go round a thousand million times. But after the last delivery nothing new can happen. I can deal with a whole delivery at a time: it gives as many days as it has vases, or as many as are left before it wilts, whichever is smaller. Then the clock jumps.

### Python
```python
def days_with_flowers(deliveries):
    waiting, shown = [], 0                 # (first day wilted, vases)
    for day, (vases, lasts) in enumerate(deliveries):
        if vases > 0:
            heapq.heappush(waiting, (day + lasts, vases))
        while waiting and waiting[0][0] <= day:
            heapq.heappop(waiting)
        if waiting:
            wilts, left = heapq.heappop(waiting)
            shown += 1
            if left > 1:
                heapq.heappush(waiting, (wilts, left - 1))
    day = len(deliveries)
    while waiting:
        wilts, left = heapq.heappop(waiting)
        run = max(0, min(left, wilts - day))
        shown += run
        day += run
    return shown
```

### JavaScript
```javascript
function daysWithFlowers(deliveries) {
  const waiting = new MinHeap(tupleBefore); // [first day wilted, vases]
  let shown = 0;
  deliveries.forEach(([vases, lasts], day) => {
    if (vases > 0) waiting.push([day + lasts, vases]);
    while (waiting.size && waiting.peek()[0] <= day) waiting.pop();
    if (!waiting.size) return;
    const [wilts, left] = waiting.pop();
    shown++;
    if (left > 1) waiting.push([wilts, left - 1]);
  });
  let day = deliveries.length;
  while (waiting.size) {
    const [wilts, left] = waiting.pop();
    const run = Math.max(0, Math.min(left, wilts - day));
    shown += run;
    day += run;
  }
  return shown;
}
```

**Candidate:** The first example. Day 0: push (2, 2), show one, put back (2, 1). Day 1: push (4, 2); the top is (2, 1), not wilted, show it, nothing left of it. The deliveries are over and `day` is 2. The heap holds (4, 2): the smaller of 2 vases and 4 − 2 days is 2, so two more days. Four in all.

My own example: day 0 leaves (3, 2). Day 1 pushes (6, 1), shows from the first, leaves (3, 1). Then `day` is 2: one from the first, day 3; one from the second. Four.

**Interviewer:** What does the `max` with 0 do?

**Candidate:** A delivery may have wilted before its turn in the second loop. Then `wilts - day` is zero or negative and it must count for nothing. Without the `max`, the clock would run backwards.

**Interviewer:** And the cost?

**Candidate:** Each delivery is pushed once. In the first loop I pop and push again once a day, which I could avoid by lowering the count in place, since that does not change the key. So $O(n \log n)$ for `n` days of deliveries, however many vases there are.

**Interviewer:** One thing you would do differently?

**Candidate:** Say what the heap is ordered by, and *why*, before I write it. I took the first number in the input that looked like a size.

*A slow start and an honest recovery. The notes might read: "Jumped to a key without a reason, twice. Broke the second one without help. Then a clean argument, correct code, good handling of the tail." At many companies that is a yes, with a remark about slowing down. If the candidate had defended the first plan, or needed to be told the right key, it would have been a no.*

## Notes on Python and JavaScript

**What Python compares.** `heapq` uses only `<`. Tuples are compared item by item, and later items matter as soon as the earlier ones tie, so everything that could be reached must be comparable. The usual form is `(priority, number, payload)`, with a number that never repeats. For your own classes, define `__lt__`.

**Reversing the order.** Negation works for numbers, and not for text or dates. To have the largest *text* on top, use the `_max` functions of Python 3.14, or a small class whose `__lt__` is reversed. The `_max` functions expect a list that was built as a max-heap. Call `heappop` on such a list, or `heappop_max` on an ordinary one, and there is no error, only nonsense.

**`heapify` returns nothing.** `heap = heapq.heapify(items)` leaves `heap` as `None`. It works in place, like `list.sort`. A sorted list, by the way, already is a heap, which is why `oven_schedule` could start from `range(ovens)`.

**The ready-made `k` best.** `heapq.nlargest(k, items, key=...)` is the board of Problem 1 and accepts any stream. The documentation recommends it for small `k`, suggests `max` when `k` is 1, and `sorted` when `k` is a large part of the whole. `heapq.merge` is Problem 3, and hands out one item at a time without loading the sources.

**Not a number.** Every `<` with `NaN` on either side is false, so a sift stops when it meets one, and items beyond it are out of reach. Push 2, `NaN`, 3 and 1 in Python, and the first pop returns 2. Filter such values out before they enter.

**Empty heaps in JavaScript.** `pop` on an empty `MinHeap` gives `undefined`, so it is tempting to write `while ((item = heap.pop()))`. A 0 in the heap ends that loop early, because 0 counts as false. Test `heap.size`.

**Mixed types in JavaScript.** `"10" < 9` is false, because the text is turned into a number, and `"10" < "9"` is true, because both are text. Numbers read from a file or a form are text until you convert them. Convert before pushing.

**Capitals.** In both languages `<` puts the capitals A to Z before all small letters, so "Zoe" comes before "adam". If ties are broken by name and people will read the result, compare names in one case.

**Speed in JavaScript.** Each array entry such as `[minute, oven]` is an object of its own, and `tupleBefore` runs a loop for every comparison. If a heap becomes the slow part of a program, pack two small whole numbers into one: `minute * 1048576 + oven` orders by minute and then by oven, stays exact while the result is below $2^{53}$, and needs only the default comparator. The oven number must be smaller than the factor, here 1,048,576.

**No heap to hand.** For a few hundred items, keeping an array sorted, or scanning for the smallest, is quick enough and leaves less to go wrong. Say so in an interview, with the size at which you would change your mind.

## Try it

Sixteen problems, roughly in order of difficulty.

**1. Nearest charging points.** Given the positions of charging points and a depot, return the `k` nearest.

*Hint:* the board's weakest entry is the farthest.

*Solution:* keep a max-heap of size `k` keyed by squared distance; in Python, push `(-d2, index)`. A new point replaces the root when it is nearer. There is no need for square roots, since the squares are in the same order. $O(n \log k)$ time, $O(k)$ space.

**2. A rota with no back-to-back shifts.** Given how many shifts each volunteer must take, list the shifts so that nobody works two in a row, or report that it cannot be done.

*Hint:* which problem is this, with which gap?

*Solution:* Problem 8 with volunteers for colours and `gap = 1`: always give the next shift to whoever has the most left among those who did not have the last one. The count from that problem says it can be done exactly when $2(m-1) + c \le total$. If one person has the most, that is the same as saying that the largest count is at most one more than all the others added together. If several share the largest count, it can always be done.

**3. The fewest stops at springs.** A hiker sets out on a trail `D` kilometres long, carrying water for `c` kilometres, and can carry as much as she likes. Springs along the trail, sorted by distance, each give water for a different number of kilometres. What is the fewest springs she must stop at?

*Hint:* walk as far as the water lasts, and only "decide" to have stopped at a spring once it runs out.

*Solution:* as you pass each reachable spring, push its kilometres into a max-heap. When the water cannot reach the next spring or the end, pop the best spring passed, count a stop, and add its kilometres. If the heap is empty when you need it, the walk is impossible. Unlike the charging stops in Chapter 14, each stop gives a different amount, which is why the choice needs a heap. $O(n \log n)$.

**4. The lowest free peg.** A cloakroom has pegs numbered 1, 2, 3 and so on, more than will ever be needed. Each coat gets the lowest free peg, and pegs become free again when coats are collected. Handle a long list of arrivals and collections.

*Hint:* you cannot put all the pegs in a heap at the start. Which of them deserve to be there?

*Solution:* only the pegs that have been used and given back. Keep those in a min-heap, and one number, `next_new`, for the lowest peg that was never used. An arrival takes the top of the heap if there is one, and otherwise `next_new`, which then goes up by one. The heap always wins when it is not empty, because every returned peg is lower than every unused one. The memory follows the largest number of coats ever present, and not the number of pegs.

**5. Is it a heap?** Given a list, find the first position whose item is smaller than its parent, or report that the list is a valid min-heap.

*Hint:* every item but one has exactly one parent.

*Solution:* check each item from position 1 against its parent, for $n - 1$ comparisons. Looking from the parents' side needs care with the last one, which may have a single child. Keep this function: it is the first check in the table of the clinic.

### Python
```python
def first_heap_fault(items):
    for i in range(1, len(items)):
        if items[i] < items[(i - 1) // 2]:
            return i
    return None
```

### JavaScript
```javascript
function firstHeapFault(items) {
  for (let i = 1; i < items.length; i++) {
    if (items[i] < items[(i - 1) >> 1]) return i;
  }
  return null;
}
```

**6. Vouchers.** A shop gives you `v` vouchers. Each one halves the present price of any one item, and several may be used on the same item. What is the least you can pay in all? For prices of 40, 25 and 10 with three vouchers it is 32.50.

*Hint:* is the right key the price or the saving?

*Solution:* the saving is half the price, so here both give the same order, unlike the guides of Problem 7. Keep the prices in a max-heap and `v` times replace the top by half of it: 40 becomes 20, 25 becomes 12.50, 20 becomes 10, and 10 + 12.50 + 10 = 32.50. The savings of one item fall each time, which is what makes the greedy choice safe. If each voucher took 5 pounds off instead, the order would not matter at all as long as no price fell below 5.

**7. A look inside.** You are given a valid min-heap of a million items as a list, and want its `k` smallest in order without changing it.

*Hint:* the second smallest is one of two items.

*Solution:* popping `k` times costs $O(k \log n)$ and damages the heap. Instead, treat the heap as a set of candidates with successors: each item's children are no smaller, and each item has one parent. All three conditions of "Why the top is enough" hold, so a second, small heap finds them in order. It never holds more than `k + 1` entries, for $O(k \log k)$, however large the first heap is.

### Python
```python
def smallest_in_heap(heap, k):
    waiting = [(heap[0], 0)] if heap else []
    smallest = []
    while waiting and len(smallest) < k:
        item, i = heapq.heappop(waiting)
        smallest.append(item)
        for child in (2 * i + 1, 2 * i + 2):
            if child < len(heap):
                heapq.heappush(waiting, (heap[child], child))
    return smallest
```

### JavaScript
```javascript
function smallestInHeap(heap, k) {
  const waiting = new MinHeap(tupleBefore);
  if (heap.length) waiting.push([heap[0], 0]);
  const smallest = [];
  while (waiting.size && smallest.length < k) {
    const [item, i] = waiting.pop();
    smallest.push(item);
    for (const child of [2 * i + 1, 2 * i + 2]) {
      if (child < heap.length) waiting.push([heap[child], child]);
    }
  }
  return smallest;
}
```

**8. The slowest tenth.** A clinic watches its waiting times. After each patient, report the 90th percentile so far: the smallest waiting time such that at least 90% of all waits are no longer than it. For waits of 12, 5, 30, 8, 22, 41, 3, 17, 9 and 26 minutes, the last report is 30.

*Hint:* a median is the 50th percentile.

*Solution:* keep two halves of unequal size. After `count` patients the lower part must hold `percent * count / 100` waits, rounded up, and its top is the answer. The first promise, that nothing in `low` is larger than anything in `high`, is repaired exactly as for the median. The second has a new target size, which goes up by one or stays, so at most one item has to come back. The rounding up is done in whole numbers in Python, to stay clear of fractions.

### Python
```python
def running_percentile(waits, percent):
    low, high, marks = [], [], []          # low holds negated waits
    for count, wait in enumerate(waits, 1):
        rank = max(1, (percent * count + 99) // 100)
        heapq.heappush(high, -heapq.heappushpop(low, -wait))
        while len(low) < rank:
            heapq.heappush(low, -heapq.heappop(high))
        marks.append(-low[0])
    return marks
```

### JavaScript
```javascript
function runningPercentile(waits, percent) {
  const low = new MinHeap((a, b) => a > b);
  const high = new MinHeap();
  return waits.map((wait, i) => {
    const rank = Math.max(1, Math.ceil((percent * (i + 1)) / 100));
    low.push(wait);
    high.push(low.pop());
    while (low.size < rank) low.push(high.pop());
    return low.peek();
  });
}
```

**9. A path for a pushchair.** A park is mapped as a grid of heights. Walk from the north-west corner to the south-east corner, stepping north, south, east or west, so that the highest square on the way is as low as possible. How high is it?

*Hint:* Problem 15, with the border shrunk to a single square.

*Solution:* best-first search in which each entry carries the highest square on the way to it. For the rows `2 8 3 2`, `3 9 4 6` and `1 5 7 3` the answer is 7: down the left side, along the bottom, over the 7. The first time the far corner is popped, its number is final. The grid must have at least one square.

### Python
```python
def lowest_high_point(heights):
    rows, cols = len(heights), len(heights[0])
    frontier, seen = [(heights[0][0], 0, 0)], {(0, 0)}
    while True:
        highest, r, c = heapq.heappop(frontier)
        if (r, c) == (rows - 1, cols - 1):
            return highest
        for square in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)):
            nr, nc = square
            if 0 <= nr < rows and 0 <= nc < cols and square not in seen:
                seen.add(square)
                heapq.heappush(frontier, (max(highest, heights[nr][nc]), nr, nc))
```

### JavaScript
```javascript
function lowestHighPoint(heights) {
  const [rows, cols] = [heights.length, heights[0].length];
  const seen = heights.map((row) => row.map(() => false));
  const frontier = new MinHeap(tupleBefore);
  frontier.push([heights[0][0], 0, 0]);
  seen[0][0] = true;
  while (true) {
    const [highest, r, c] = frontier.pop();
    if (r === rows - 1 && c === cols - 1) return highest;
    for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || seen[nr][nc]) continue;
      seen[nr][nc] = true;
      frontier.push([Math.max(highest, heights[nr][nc]), nr, nc]);
    }
  }
}
```

**10. The clockmaker's ratios.** A clockmaker has wheels that multiply a speed by 2, by 3 and by 5, as many of each as she likes. List the first `count` speeds she can reach from 1, in order: 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 15 and so on.

*Hint:* every number breeds others. How many makers does 6 have?

*Solution:* popping a number and pushing its products with every wheel reaches everything, and makes 6 twice, as 2 × 3 and as 3 × 2. Give each number a single maker: only multiply by wheels at least as large as the largest already used. So 2 makes 4, 6 and 10; 3 makes 9 and 15 but not 6. This needs the wheels to be different prime numbers in rising order, so that a number tells you which wheels made it. In JavaScript the numbers stay exact up to $2^{53}$.

### Python
```python
def gear_numbers(primes, count):
    waiting, numbers = [(1, 0)], []        # (number, position of its largest prime)
    while waiting and len(numbers) < count:
        number, largest = heapq.heappop(waiting)
        numbers.append(number)
        for i in range(largest, len(primes)):
            heapq.heappush(waiting, (number * primes[i], i))
    return numbers
```

### JavaScript
```javascript
function gearNumbers(primes, count) {
  const waiting = new MinHeap(tupleBefore); // [number, position of its largest prime]
  waiting.push([1, 0]);
  const numbers = [];
  while (waiting.size && numbers.length < count) {
    const [number, largest] = waiting.pop();
    numbers.push(number);
    for (let i = largest; i < primes.length; i++) waiting.push([number * primes[i], i]);
  }
  return numbers;
}
```

**11. The middle of the last `k`.** A sensor sometimes gives an absurd reading, so the display shows the median of the last `k` readings. For 31, 28, 95, 30, 29, 33, 27 and `k = 3` it shows 31, 30, 30, 30, 29.

*Hint:* the two halves of Problem 5, but now readings also have to leave.

*Solution:* a reading that leaves may be anywhere in either half, so use two of Problem 17's heaps, with positions as keys and readings as priorities. Remove the oldest from whichever half holds it, then add the new one by the usual detour and rebalance. That is $O(\log k)$ a reading. With small whole-number readings, the counting method in Chapter 2's exercises is quicker. Here `k` must be at least 1.

### Python
```python
def window_medians(readings, k):
    low, high, medians = PlacedHeap(), PlacedHeap(), []
    for i, reading in enumerate(readings):
        if i >= k:
            (low if i - k in low.place else high).remove(i - k)
        low.set(i, -reading)
        value, key = low.pop()
        high.set(key, -value)
        if len(high.items) > len(low.items):
            value, key = high.pop()
            low.set(key, -value)
        if i >= k - 1:
            below = -low.items[0][0]
            medians.append(below if k % 2 else (below + high.items[0][0]) / 2)
    return medians
```

### JavaScript
```javascript
function windowMedians(readings, k) {
  const low = new PlacedHeap();
  const high = new PlacedHeap();
  const medians = [];
  readings.forEach((reading, i) => {
    if (i >= k) (low.place.has(i - k) ? low : high).remove(i - k);
    low.set(i, -reading);
    let [value, key] = low.pop();
    high.set(key, -value);
    if (high.items.length > low.items.length) {
      [value, key] = high.pop();
      low.set(key, -value);
    }
    if (i < k - 1) return;
    const below = -low.items[0][0];
    medians.push(k % 2 ? below : (below + high.items[0][0]) / 2);
  });
  return medians;
}
```

**12. Longer runs from a small desk.** A library sorts returned books onto trolleys, each trolley in shelf order. The desk holds only `room` books. Filling the desk, sorting it and loading a trolley gives trolleys of `room` books. Can you do better without a larger desk?

*Hint:* when you put the smallest book on the trolley, a place becomes free on the desk. When can the next book still go on the same trolley?

*Solution:* when it does not come before the book just loaded. If it does, it stays on the desk and waits for the next trolley. The key is the pair (trolley, shelf number), so that waiting books sort behind all the others. With a desk for 3 and books 5, 2, 8, 1, 9, 3, 7, 4, 6, the trolleys are 2, 5, 8, 9 and 1, 3, 4, 6, 7. The method is called *replacement selection*, and was used for sorting files on tape. For random input the runs are about twice as long as the desk: with room for 100 and 20,000 random numbers, the runs between the first and the last averaged 202. Sorted input makes one run, and input in falling order makes runs of exactly `room`.

### Python
```python
def sorted_runs(items, room):
    if room < 1:
        raise ValueError("need room for at least one item")
    desk, runs = [], []                    # desk holds (run, item)
    for item in items:
        if len(desk) < room:
            heapq.heappush(desk, (0, item))
            continue
        run, smallest = desk[0]
        if run == len(runs):
            runs.append([])
        runs[run].append(smallest)
        heapq.heapreplace(desk, (run if item >= smallest else run + 1, item))
    while desk:
        run, smallest = heapq.heappop(desk)
        if run == len(runs):
            runs.append([])
        runs[run].append(smallest)
    return runs
```

### JavaScript
```javascript
function sortedRuns(items, room) {
  if (room < 1) throw new Error("need room for at least one item");
  const desk = new MinHeap(tupleBefore); // [run, item]
  const runs = [];
  const sendOut = () => {
    const [run, smallest] = desk.pop();
    if (run === runs.length) runs.push([]);
    runs[run].push(smallest);
    return [run, smallest];
  };
  for (const item of items) {
    if (desk.size < room) {
      desk.push([0, item]);
    } else {
      const [run, smallest] = sendOut();
      desk.push([item >= smallest ? run : run + 1, item]);
    }
  }
  while (desk.size) sendOut();
  return runs;
}
```

**13. Four children instead of two.** Suppose each item had four children. What gets cheaper, and what dearer?

*Hint:* count the levels and the comparisons at each level, once going up and once going down.

*Solution:* the tree has half as many levels, $\log_4 n$. Sifting up compares with one parent at each level, so in the worst case a push costs half as much. Sifting down must find the smallest of four children and compare it with the item, four comparisons a level instead of two, on half as many levels: about the same. Counted for 65,535 items: pushing in falling order took 917,506 comparisons with two children and 495,156 with four; popping everything, from pushes in random order, took 1,771,351 and 1,857,970. So it suits programs with many more pushes than pops, such as shortest paths with many improved routes. The children of position `i` are at `4i + 1` to `4i + 4`, near each other in memory, which helps too.

**14. The two lightest.** You have `n` parcels and a balance that compares two at a time. Finding the lightest takes `n - 1` weighings. Finding the second lightest with another pass takes `n - 2` more. Do it with far fewer.

*Hint:* who can have beaten the second lightest?

*Solution:* only the lightest. Run a knockout: parcels meet in pairs, and the lighter goes on to the next round. After $n - 1$ weighings there is a winner, which has met at most $\lceil \log_2 n \rceil$ others. The second lightest is among those it met, so another $\lceil \log_2 n \rceil - 1$ weighings are enough. For 1,000 parcels that is 999 + 9 = 1,008 in place of 1,997. The table of results is a tree with the winner at the top, and replaying one path of it is a sift.

**15. No free lunch.** A colleague claims to have a priority queue, built on comparisons, that adds an item and removes the smallest, each in constant time, for any items in any order. Show that it cannot exist.

*Hint:* what could you do with it?

*Solution:* sort. Add `n` items and remove them all, and they come out in order after $O(n)$ steps. But there are $n!$ possible orders, and each comparison has two outcomes, so telling them apart takes at least $\log_2 n!$ comparisons in the worst case. That is about $n \log_2 n - 1.44\,n$, which grows faster than any constant times $n$. So at least one of the two operations must cost about $\log n$. A sorted list puts the cost into adding, an unsorted one into removing, and a heap shares it. Priorities that are small whole numbers escape the argument, because buckets do not compare.

**16. A fairer queue at the pottery.** In Problem 18 the kiln takes pieces in the order in which they reach it. Change the rule: whenever the kiln becomes free, it takes the waiting piece with the *shortest* firing. How do the events change, and in what order must events of the same minute be handled?

*Hint:* at which moment is the choice made?

*Solution:* a piece that reaches the kiln goes into the kiln's own heap, keyed by (minutes, piece). The choice is made when the kiln is idle and something is waiting, so there are two kinds of event: "piece arrives" and "kiln free". After *all* events of a minute have been handled, look at each idle kiln with a waiting piece, start the shortest, and push an event for the minute it ends. In the example the tile arrives at 25 and the bowl at 35, while the vase's first firing runs until 80. At 80 the tile's 50 minutes beat the bowl's 60. At 130 the vase has long been back, and its 40 minutes beat the bowl's 60. So the tile is done at 130, the vase at 170 and the bowl at 230. Handling an arrival at minute 80 *after* the choice for minute 80 would let a short job miss its turn by the accident of the order in the heap.

## Summary

A heap keeps the smallest item at the top of a list-shaped tree and repairs itself in $O(\log n)$ after each change. Use it when you need the most urgent item again and again while the collection keeps changing. If nothing changes, sort. If the question starts at an arbitrary point in the order, use a sorted structure.

Four templates cover most problems: a board of size `k` with the weakest on top, a merge front with one entry per source, a greedy loop that always takes the cheapest open choice, and two heaps that hold the halves of the data. The later problems bend them. The key may be a gain, a maximum along a route, or a time. An item may leave and come back after cooling, or be given up because it was the worst of the choices made. A list sorted by one quantity can pour into a heap ordered by another. When nothing tells you which candidates come next, you can design the successors yourself.

Three conditions make a frontier safe: nothing comes before the item that made it, everything is made by something, and each candidate has one maker or a set to catch the repeats. A board is safe only while items join and never leave. If they can leave, either let the dead ones wait for the top and check them there, or keep a map of places and repair on the spot.

Decide what goes in the heap, what is on top and how ties break before writing code; in Python, tuples do the tie-breaking, and in JavaScript a comparator does. Then say in one sentence why the top is enough. If you cannot, look for the input that proves you wrong. It is usually very small.
