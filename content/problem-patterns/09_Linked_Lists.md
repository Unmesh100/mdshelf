# 09. Linked Lists

In a linked list each item knows only where the next one is. Inserting in the middle is cheap, but there is no way to jump to an item or step backwards. Most linked list problems test whether you can work within those limits without losing your place.

Each item lives in a *node*, which holds a value and a reference to the next node, called `next`. The last node's `next` is empty: `None` in Python, `null` in JavaScript. The list is known by its first node, the *head*. Nothing else ties the nodes together, so if you lose the reference to a node, everything after it is lost too.

The code in this chapter is short, and almost none of it is clever in the way a table or a search is clever. What goes wrong is bookkeeping: one arrow changed a line too early, one node that still points where it used to. So the chapter spends as much time on methods for getting arrows right, and for proving that you did, as on the eighteen problems themselves.

## How to read this chapter

Problems 1 to 6 are the ones everybody should be able to write without notes: reversing, removing, merging, finding a place, finding a loop, and a cache that forgets its oldest entry. The twelve that follow each add one idea.

| Problems | The idea they share |
| --- | --- |
| 7 to 9 | Taking a chain apart and putting it back: half of it, a stretch of it, the parts that cancel out |
| 10 and 11 | Two walkers again, on a chain nobody told you was one, and on two chains at once |
| 12 to 14 | More arrows for each node, and a sort that uses only relinking |
| 15 and 16 | Links stored in arrays, where the "reference" is a number |
| 17 and 18 | Lists as parts of a machine: a list of lists, and a list with express lanes |

For a first reading, take everything up to Problem 6, then the section called "Rewiring without losing anything", then exercises 1 to 4. That is about 25 minutes. A second reading adds the proofs and Problems 7 to 14, about half an hour. The third covers Problems 15 to 18, the measurements and the harder exercises. If your interview is tomorrow, write Problems 1, 2 and 5 on paper from memory, then read the clinic, the twelve short descriptions and the two interviews near the end.

Paper matters here more than in other chapters. Each problem opens with a setting and an example. Stop there, draw the boxes and arrows as they are and as they should become, and mark the arrows that differ. Only then read on. A person who has drawn the picture usually finds the code; a person who starts with the code usually ends up drawing the picture anyway, later and in a worse mood.

The Python and JavaScript listings do the same thing, line for line where the languages allow it.

## What a linked list costs

An array keeps its items side by side in one block of memory, so item `i` is found by arithmetic. A linked list's nodes sit wherever there was room when each was made, joined only by their references.

![An array as one block of cells, and a linked list as nodes scattered in memory joined by arrows](09-memory-layout.svg)
<p align="center">Figure 1: An array is one block, so item i is found by arithmetic. A linked list is found by following references, one node at a time</p>

| Operation | Array | Singly linked list | Doubly linked list |
| --- | --- | --- | --- |
| Read item `i` | $O(1)$ | $O(i)$ | $O(i)$ |
| Insert or remove at the front | $O(n)$ | $O(1)$ | $O(1)$ |
| Insert at the end | $O(1)$ amortised | $O(1)$ with a tail reference | $O(1)$ |
| Insert after a node you hold | $O(n)$ | $O(1)$ | $O(1)$ |
| Remove a node you hold | $O(n)$ | $O(n)$: you need the node before it | $O(1)$ |
| Join two lists end to end | $O(m)$: copy the second | $O(1)$ with a tail reference | $O(1)$ |
| Search by value | $O(n)$ | $O(n)$ | $O(n)$ |
| Extra memory per item | none | one reference | two references |

A *doubly linked list* gives each node a `prev` reference as well, so it can step backwards and unlink itself. Problem 6 needs one.

In Python and JavaScript, linked lists are mostly an interview device. Arrays are faster in practice, because their items sit together in memory and the processor reads neighbouring items cheaply. They are also smaller. Leaving the values themselves aside, a slot in a Python list takes 8 bytes and one of this chapter's Python nodes takes 88; in Node.js the figures are 8 and 40. Those were measured on one laptop, and the section "Counting the steps" looks at what they do to the running time.

Linked lists earn their place where something must be spliced in or out in $O(1)$ given a reference to it: caches, schedulers that move tasks between queues, and memory allocators that keep free blocks in a chain. The words to notice are "given a reference to it". If you first have to walk to the place, the walk costs as much as the shifting you saved.

This chapter's code uses one node type in each language, plus two helpers that build a list from an array and read one back, for examples and tests.

### Python
```python
class Node:
    def __init__(self, value, next=None):
        self.value = value
        self.next = next


def chain_from(values):
    head = None
    for value in reversed(values):
        head = Node(value, head)
    return head


def chain_values(head):
    values = []
    while head:
        values.append(head.value)
        head = head.next
    return values
```

### JavaScript
```javascript
function Node(value, next = null) {
  this.value = value;
  this.next = next;
}

function chainFrom(values) {
  let head = null;
  for (let i = values.length - 1; i >= 0; i--) head = new Node(values[i], head);
  return head;
}

function chainValues(head) {
  const values = [];
  for (let node = head; node; node = node.next) values.push(node.value);
  return values;
}
```

`chain_from` builds from the back, so each new node can point at the list built so far. `chain_values` walks until it falls off the end; on a list with a loop it would never stop, which Problem 5 is about.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "given the head of a linked list" | You must work with `next` references |
| "in place", "constant extra space" | Rewire references instead of copying values out |
| "the `k`-th from the end", "the middle", "a cycle", "where two lists meet" | Two walkers at different speeds or with a gap |
| "merge", "split", "reorder", "partition", "remove all" | Build the result by relinking, from a stand-in head |
| "most recently used", "move to the front", "remove in $O(1)$" | A hash map plus a doubly linked list |
| "every item leads to exactly one other", "apply the rule again and again" | A chain in disguise, even if the input is an array or a function |
| "items are only ever taken away", with questions about what is next to what | A doubly linked list over the positions, never searched |

If extra memory is allowed, copying the values into an array is often simpler, and it is worth saying so in an interview. The interviewer usually then asks for the in-place version, which is the point of the question.

## Four tools

**Walking.** `node = node.next` moves one step. The loop condition decides where you stop: `while node:` visits every node and ends on `None`; `while node.next:` stops *on* the last node, which is what you need to append. Before touching `node.next.next`, make sure `node.next` exists.

**Saving before rewiring.** Changing `node.next` destroys your only route to the rest of the list. If you still need the rest, save `node.next` in a variable first. Problem 1 is built on this.

**A stand-in for the head.** Removing the first node is awkward because nothing points to it. Put a temporary node in front of the list, work as usual, and return whatever follows the temporary node. The special case disappears. The temporary node is often called a *dummy* or *sentinel*. It also helps when building a new list: keep a `tail` reference, starting at the stand-in, and append by setting `tail.next` and moving `tail` on.

```text
stand_in = Node(anything, head)
tail = stand_in
... work, always looking at tail.next ...
return stand_in.next
```

**Two walkers.** Send two references along the list at different speeds, or with a fixed gap. The fast one finds the end, a loop or a midpoint while the slow one marks a place. Problems 4 and 5 use this.

Whichever tool you use, the invariant is a sentence about what each variable points to. If you can say it before and after each step, the order of the statements follows.

## Problem 1: Reversing a list

At a terminus, a train's carriages are listed from the front: 1, 2, 3, 4. For the journey back, the list must run 4, 3, 2, 1. Reverse a linked list in place and return the new head.

**The slow way.** Copy the values into an array and build a new list backwards: $O(n)$ time but $O(n)$ extra memory and new nodes. Repeatedly walking to the end to detach the last node is worse, $O(n^2)$.

**The insight.** To reverse a list, visit each node and point it at the one before it. Changing the arrow destroys your only route forward, so save that first.

At every moment there are two lists: a finished one that starts at `before` and an untouched one that starts at `head`. If you can say what each variable points to, the order of the four steps follows.

| Step | `head` | `after` (saved) | Finished list, from `before` | Untouched list, from `head` afterwards |
| --- | --- | --- | --- | --- |
| start | 1 | | empty | 1 → 2 → 3 → 4 |
| 1 | 1 | 2 | 1 | 2 → 3 → 4 |
| 2 | 2 | 3 | 2 → 1 | 3 → 4 |
| 3 | 3 | 4 | 3 → 2 → 1 | 4 |
| 4 | 4 | none | 4 → 3 → 2 → 1 | empty |

![Three snapshots of reversing a list, with the finished part growing on the left](09-reverse-steps.svg)
<p align="center">Figure 2: Each step moves one node from the untouched list to the front of the finished list. The saved reference keeps the untouched list reachable</p>

### Python
```python
def reverse(head):
    before = None
    while head:
        after = head.next
        head.next = before
        before, head = head, after
    return before
```

### JavaScript
```javascript
function reverse(head) {
  let before = null;
  while (head) {
    const after = head.next;
    head.next = before;
    before = head;
    head = after;
  }
  return before;
}
```

Read the four statements as one move: save the rest of the untouched list, turn the current node round to point at the finished list, make it the new front of the finished list, and step on to the saved rest. Swap any two of them and something is lost. If `head.next = before` came first, the rest of the list would be gone.

**Complexity.** $O(n)$ time, one visit per node, and $O(1)$ extra space: three references, whatever the length.

**Edge cases.** An empty list returns `None`. A single node returns itself, with `next` still empty. The old head ends with `next` set to `None`, because `before` starts as `None`; forgetting that leaves a two-node loop at the end.

A recursive version is shorter: reverse everything after the head, then hook the head on at the end. But it uses one call per node, and Python's limit of about 1,000 nested calls means a 5,000-node list fails. In an interview, write the loop, and mention the recursive version if asked.

**What the slow way costs in steps.** Detaching the last node over and over sounds harmless, and for ten carriages it is. For `n` nodes it follows about $n^2/2$ arrows: 4,950 for 100 nodes and just under 50 million for 10,000, where the loop follows 10,000.

## Problem 2: Taking withdrawn entries off a waiting list

An allotment society keeps its waiting list as a linked list of member numbers, one node per plot applied for, so a member can appear several times. When a member withdraws, every node with their number must go. Return the new head.

With the list 7 → 3 → 7 → 7 → 5 → 7 and member 7 withdrawing, the result is 3 → 5.

**The slow way.** Copy the members you keep into a new list: $O(n)$ time but $O(n)$ new nodes. The in-place version without a stand-in needs two loops: one to skip matching nodes at the front, then another for the rest. Two loops for one job is where bugs hide.

**The insight.** Put a stand-in in front, and walk a reference `prev` that always sits on a node you are keeping. Look at `prev.next`. If it must go, unlink it by pointing `prev` past it, and *do not move*: the new `prev.next` has not been checked yet. If it stays, move `prev` on. The invariant is: *every node from the stand-in up to `prev` is kept, and all of them have been checked*.

| `prev` | `prev.next` | Action | List afterwards |
| --- | --- | --- | --- |
| stand-in | 7 | unlink | 3 → 7 → 7 → 5 → 7 |
| stand-in | 3 | keep; move on | 3 → 7 → 7 → 5 → 7 |
| 3 | 7 | unlink | 3 → 7 → 5 → 7 |
| 3 | 7 | unlink | 3 → 5 → 7 |
| 3 | 5 | keep; move on | 3 → 5 → 7 |
| 5 | 7 | unlink | 3 → 5 |
| 5 | none | stop | 3 → 5 |

### Python
```python
def remove_every(head, value):
    stand_in = Node(None, head)
    prev = stand_in
    while prev.next:
        if prev.next.value == value:
            prev.next = prev.next.next
        else:
            prev = prev.next
    return stand_in.next
```

### JavaScript
```javascript
function removeEvery(head, value) {
  const standIn = new Node(null, head);
  let prev = standIn;
  while (prev.next) {
    if (prev.next.value === value) prev.next = prev.next.next;
    else prev = prev.next;
  }
  return standIn.next;
}
```

**Complexity.** $O(n)$ time and $O(1)$ extra space: one stand-in node and one reference.

**Edge cases.** If every node matches, the stand-in ends pointing at nothing and the result is empty. If the head matches, the stand-in quietly skips it, which is exactly the case the stand-in exists for. Several matches in a row are handled because `prev` stays put after each removal. If the value is absent, the list comes back unchanged. The removed nodes still point into the list; that is harmless, and garbage collection reclaims them once nothing refers to them.

## Problem 3: Merging two sorted chains

Two sorting machines at a parcel depot each produce a chain of parcels sorted by delivery district number. Join them into one sorted chain by relinking the nodes, without making new ones. When two parcels share a district, the one from the first machine goes first.

With 2 → 5 → 9 and 1 → 5 → 6 → 12, the result is 1 → 2 → 5 → 5 → 6 → 9 → 12, with the first machine's 5 ahead of the second's.

**The slow way.** Copy every value into an array, sort it and build a new chain: $O((m + n) \log(m + n))$ time and new nodes for everything. It also ignores that both chains are already sorted.

**The insight.** The smallest parcel overall is at the front of one of the two chains. Take it, link it on to the result, and repeat. A stand-in head and a `tail` reference make "link it on" one line with no special case for the first parcel. When one chain runs out, the rest of the other is already sorted, so attach it whole.

| `a` front | `b` front | Take | Result so far |
| --- | --- | --- | --- |
| 2 | 1 | 1 from `b` | 1 |
| 2 | 5 | 2 from `a` | 1 → 2 |
| 5 | 5 | 5 from `a`, since ties go to `a` | 1 → 2 → 5 |
| 9 | 5 | 5 from `b` | 1 → 2 → 5 → 5 |
| 9 | 6 | 6 from `b` | … → 5 → 6 |
| 9 | 12 | 9 from `a` | … → 6 → 9 |
| none | 12 | attach the rest of `b` | … → 9 → 12 |

### Python
```python
def merge_sorted_chains(a, b):
    stand_in = Node(None)
    tail = stand_in
    while a and b:
        if a.value <= b.value:
            tail.next = a
            a = a.next
        else:
            tail.next = b
            b = b.next
        tail = tail.next
    tail.next = a or b
    return stand_in.next
```

### JavaScript
```javascript
function mergeSortedChains(a, b) {
  const standIn = new Node(null);
  let tail = standIn;
  while (a && b) {
    if (a.value <= b.value) {
      tail.next = a;
      a = a.next;
    } else {
      tail.next = b;
      b = b.next;
    }
    tail = tail.next;
  }
  tail.next = a || b;
  return standIn.next;
}
```

The `<=` keeps the merge *stable*: equal districts keep the first machine's parcel first. With `<`, the second machine's parcel would win ties. `a or b` is whichever chain still has parcels, or `None` if both are done.

**Complexity.** $O(m + n)$ time, since each step links one node, and $O(1)$ extra space. A recursive version is common in textbooks but uses one call per node, with the same depth problem as Problem 1.

**Edge cases.** If one chain is empty, the result is the other. If every parcel in `a` comes before every parcel in `b`, the loop takes all of `a` and attaches `b` in one step.

This merge is the heart of *merge sort* on linked lists: split the list at its middle, which Problem 4 finds, sort each half, then merge. It runs in $O(n \log n)$ and suits linked lists well, because it never needs to jump to an index. Problem 14 builds a version without the splitting. To merge many sorted chains at once, use a heap of their fronts, as in Chapter 8, Heaps.

## Problem 4: Finding a place without counting

A heritage train is a linked list of carriages from the front. The quiet carriage is always third from the rear, and the buffet car is in the middle. Find each in one pass, without counting the carriages first.

With carriages 1 to 7, the quiet carriage, 3 from the rear, is carriage 5, and the middle is carriage 4. With 8 carriages, the middle is carriage 5, the second of the two middle ones.

**The slow way.** Count the carriages, then walk again to position `n − k`, or `n / 2`. That is two passes, and it is honestly fine: both versions follow about $2n$ arrows, since the second walker of the one-pass version covers the same ground again. The one-pass version matters when the length is not known yet, because nodes are still being added at the far end, or when the interviewer asks for it, which is often. It is no help with a stream that cannot be read twice. There the trailing walker has nothing to walk on, and you must keep the last `k` items yourself.

**The insight for the rear.** Send a `lead` walker `k` carriages ahead, then move `lead` and `trail` together until `lead` steps off the end. The gap never changes, so `trail` is then `k` carriages from the rear. The invariant is: *`lead` is always exactly `k` nodes ahead of `trail`*.

| Step | `lead` | `trail` |
| --- | --- | --- |
| after the head start of 3 | 4 | 1 |
| together | 5 | 2 |
| together | 6 | 3 |
| together | 7 | 4 |
| together | off the end | 5 |

**The insight for the middle.** Send `slow` one carriage at a time and `fast` two. When `fast` reaches the end, `slow` has gone half as far: the middle.

### Python
```python
def kth_from_end(head, k):
    if k <= 0:
        return None
    lead = head
    for _ in range(k):
        if lead is None:
            return None
        lead = lead.next
    trail = head
    while lead:
        lead, trail = lead.next, trail.next
    return trail


def middle_node(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
    return slow
```

### JavaScript
```javascript
function kthFromEnd(head, k) {
  if (k <= 0) return null;
  let lead = head;
  for (let i = 0; i < k; i++) {
    if (lead === null) return null;
    lead = lead.next;
  }
  let trail = head;
  while (lead) {
    lead = lead.next;
    trail = trail.next;
  }
  return trail;
}

function middleNode(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
  }
  return slow;
}
```

Both functions return the node itself, not its value, so the caller can splice around it. `kth_from_end` returns nothing for a `k` larger than the train, which the head-start loop detects when `lead` runs out early.

**Which middle?** With an even number of carriages there are two middles. `while fast and fast.next` stops with `slow` on the second. To get the first, loop `while fast.next and fast.next.next` instead, starting from a non-empty list. Merge sort cuts the list after the first middle: cutting after the second would split a two-node list into itself and nothing, and the sort would never finish.

**Complexity.** Both are one pass, $O(n)$ time, with $O(1)$ space.

**Edge cases.** An empty train has no middle and no quiet carriage. `k` equal to the length gives the front carriage: the head start walks `lead` exactly off the end, so `trail` never moves. A `k` of 0 or less is not a position, so the function returns nothing.

## Problem 5: A treasure trail that loops back

At a school fair, each clue in a treasure trail says where the next clue is. A misprinted clue may send hunters back to an earlier one, so they go round for ever. Given the first clue, does the trail loop? If it does, which clue is the first one visited twice?

With clues 1 → 2 → 3 → 4 → 5 → 6, and clue 6 sending hunters back to clue 3, the trail loops and clue 3 is where the loop begins.

**The slow way.** Keep a set of clues visited, as in Chapter 3, Hash Lookups. The first clue already in the set is the start of the loop; reaching the end means there is none. It is $O(n)$ time and simple, but it needs $O(n)$ memory.

**Detecting the loop.** There is a way that needs no memory. Send two walkers along the trail, one taking single steps and the other taking double steps. Donald Knuth credited the idea to Robert Floyd in 1969, and it is usually called Floyd's algorithm, or the tortoise and the hare.

If the list ends, the fast walker finds the end. If it loops, both walkers end up inside the loop, and the gap between them closes by one on every turn, so they must meet.

### Python
```python
def has_loop(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False
```

### JavaScript
```javascript
function hasLoop(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) return true;
  }
  return false;
}
```

Compare the nodes themselves, not their values. Two different nodes can hold the same value.

**Finding where it starts.** Once the walkers meet, put one of them back at the head and move both one step at a time. They meet again exactly at the start of the loop.

Here is why. Say the tail before the loop is $a$ steps long and the loop is $L$ steps round. When the walkers first meet, the slow one has taken some number of steps $s$ and the fast one $2s$. They are on the same node, so the fast one's extra $s$ steps are whole laps: $s$ is a multiple of $L$. The slow walker is $s - a$ steps into the loop. Walking $a$ more steps takes it to $s$ steps in, a whole number of laps, which is the start. A walker from the head also reaches the start after $a$ steps. So they arrive together, without anyone knowing $a$.

![A trail of six clues shaped like the letter P, with the walkers meeting at clue 5](09-loop-meeting.svg)
<p align="center">Figure 3: The tail has a = 2 steps and the loop has L = 4. The walkers meet at clue 5 after 4 steps; from there and from the start, 2 more steps each reach clue 3</p>

| Step | Slow | Fast |
| --- | --- | --- |
| 0 | 1 | 1 |
| 1 | 2 | 3 |
| 2 | 3 | 5 |
| 3 | 4 | 3 |
| 4 | 5 | 5: they meet |
| second phase, 1 | 6 | the other walker restarts at 1 and moves to 2 |
| second phase, 2 | 3 | 3: they meet at the start |

### Python
```python
def loop_start(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            finder = head
            while finder is not slow:
                finder = finder.next
                slow = slow.next
            return finder
    return None
```

### JavaScript
```javascript
function loopStart(head) {
  let slow = head;
  let fast = head;
  while (fast && fast.next) {
    slow = slow.next;
    fast = fast.next.next;
    if (slow === fast) {
      let finder = head;
      while (finder !== slow) {
        finder = finder.next;
        slow = slow.next;
      }
      return finder;
    }
  }
  return null;
}
```

**Complexity.** Before the walkers meet, the slow one takes at most $a + L$ steps: $a$ to reach the loop, then less than a lap while the gap closes. The second phase takes $a$ more. So it is $O(n)$ time with $O(1)$ space.

**Edge cases.** An empty trail, or one clue with no next, has no loop. A clue that points to itself is a loop of length 1, and its start is that clue. If the loop goes back to the very first clue, $a$ is 0 and the second phase returns the head at once. To find the loop's length, walk once round from the meeting point, counting until you are back.

## Problem 6: A tile cache that forgets the oldest

A hiking app keeps recently viewed map tiles in memory, up to a fixed number. `get(key)` returns a tile's image, or nothing if it is not cached, and marks the tile as just used. `put(key, image)` stores or replaces a tile and marks it as just used. If that takes the cache over its capacity, the tile used longest ago is dropped. Both operations must take $O(1)$ time. This is called a *least recently used*, or LRU, cache.

With capacity 3: put A, put B, put C, get A, put D. The cache drops B, because A was used after it. A following `get(B)` finds nothing.

**The slow way.** Keep the keys in an array ordered by last use. Moving a key to the front means finding it and shifting the others: $O(n)$. Or store a last-used time with each key and scan for the oldest when the cache is full: also $O(n)$.

**The insight.** Two questions must be fast: "where is this key?" and "which key is oldest?". A hash map answers the first, as in Chapter 3. A doubly linked list kept in order of use answers the second: the oldest is at one end. And because each node knows both neighbours, the map can hand you a node and you can unlink it in $O(1)$, then put it back at the newest end. The map stores, for each key, its node in the list.

Two stand-in nodes, one at each end, mean that a real node always has a node on both sides. Inserting and unlinking then need no checks for `None`, which is where most bugs in this design live.

![A hash map whose entries point into a doubly linked list held between two stand-in nodes](09-tile-cache.svg)
<p align="center">Figure 4: After put A, B, C, get A and put D. The map finds any node at once; the list keeps them in order of use, newest at the left</p>

| Operation | List, newest first | Dropped | Returns |
| --- | --- | --- | --- |
| put A | A | | |
| put B | B A | | |
| put C | C B A | | |
| get A | A C B | | image of A |
| put D | D A C | B | |
| get B | D A C | | nothing |
| put C again | C D A | | |

### Python
```python
class TileCache:
    class _Entry:
        __slots__ = ("key", "image", "prev", "next")

        def __init__(self, key=None, image=None):
            self.key, self.image = key, image
            self.prev = self.next = None

    def __init__(self, capacity):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self.capacity = capacity
        self._where = {}                   # key -> its entry in the list
        self._newest = self._Entry()       # stand-in before the newest entry
        self._oldest = self._Entry()       # stand-in after the oldest entry
        self._newest.next, self._oldest.prev = self._oldest, self._newest

    def _unlink(self, entry):
        entry.prev.next, entry.next.prev = entry.next, entry.prev

    def _push_newest(self, entry):
        entry.prev, entry.next = self._newest, self._newest.next
        self._newest.next.prev = entry
        self._newest.next = entry

    def get(self, key):
        entry = self._where.get(key)
        if entry is None:
            return None
        self._unlink(entry)
        self._push_newest(entry)
        return entry.image

    def put(self, key, image):
        entry = self._where.get(key)
        if entry is not None:
            entry.image = image
            self._unlink(entry)
        else:
            if len(self._where) == self.capacity:
                stale = self._oldest.prev
                self._unlink(stale)
                del self._where[stale.key]
            entry = self._Entry(key, image)
            self._where[key] = entry
        self._push_newest(entry)

    def keys_by_recency(self):
        keys, entry = [], self._newest.next
        while entry is not self._oldest:
            keys.append(entry.key)
            entry = entry.next
        return keys

    def __len__(self):
        return len(self._where)
```

### JavaScript
```javascript
function makeTileCache(capacity) {
  if (capacity < 1) throw new Error("capacity must be at least 1");
  const where = new Map(); // key -> its entry in the list
  const newest = { prev: null, next: null }; // stand-in before the newest entry
  const oldest = { prev: newest, next: null }; // stand-in after the oldest entry
  newest.next = oldest;
  const unlink = (entry) => {
    entry.prev.next = entry.next;
    entry.next.prev = entry.prev;
  };
  const pushNewest = (entry) => {
    entry.prev = newest;
    entry.next = newest.next;
    newest.next.prev = entry;
    newest.next = entry;
  };
  return {
    get(key) {
      const entry = where.get(key);
      if (entry === undefined) return null;
      unlink(entry);
      pushNewest(entry);
      return entry.image;
    },
    put(key, image) {
      let entry = where.get(key);
      if (entry !== undefined) {
        entry.image = image;
        unlink(entry);
      } else {
        if (where.size === capacity) {
          const stale = oldest.prev;
          unlink(stale);
          where.delete(stale.key);
        }
        entry = { key, image, prev: null, next: null };
        where.set(key, entry);
      }
      pushNewest(entry);
    },
    keysByRecency() {
      const keys = [];
      for (let entry = newest.next; entry !== oldest; entry = entry.next) keys.push(entry.key);
      return keys;
    },
    get size() {
      return where.size;
    },
  };
}
```

Walk through `put` for a new key when the cache is full. The oldest real entry is the one just before the `oldest` stand-in. Unlink it, and delete its key from the map; that is why each entry stores its own key. Then make the new entry, record it in the map and push it at the newest end. `get` and an update of an existing key both unlink the entry and push it back at the newest end.

`_unlink` relies on Python evaluating the whole right-hand side before assigning, and on the entry's own references staying untouched, so both neighbours read the right values. The JavaScript version does the same in two lines.

**Complexity.** Every operation is a constant number of map lookups and reference changes: $O(1)$ on average, as the map is a hash map. Memory is $O(\text{capacity})$.

**Edge cases.** A capacity of 1 drops the old tile on every new key. Updating an existing key never drops anything, since the count does not change. Returning `None` for a missing key is ambiguous if `None` could be a cached image; a real cache would raise an error or take a default.

**Shortcuts.** Python's `collections.OrderedDict` has `move_to_end` and `popitem(last=False)`, and a JavaScript `Map` remembers insertion order, so deleting a key and setting it again moves it to the newest end, while `map.keys().next().value` is the oldest. Both give a short LRU cache. Mention them, and expect to be asked for the linked list anyway. For `OrderedDict` that is a question about how it works inside: CPython's version keeps a doubly linked list beside its hash table, and finds a key's node through a second table. V8's `Map` does it differently, with a table whose entries sit in an array in the order they were added; a deleted entry leaves a hole until the table is rebuilt.

## Rewiring without losing anything

Problems 1 to 3 each came with an order of statements that worked. The later problems change more arrows at a time, and guessing at an order until the tests pass is slow. There is a way to make the order not matter at all, and a way to check the result that does not rely on looking at the values.

### The order of the writes

Take the smallest change with more than one arrow in it: swapping two neighbours. A chain runs `p → a → b → c`, and it should become `p → b → a → c`. Three arrows change.

![Two rows of four nodes, p a b c before the swap and p b a c after it, with the three changed arrows numbered](09-write-order.svg)
<p align="center">Figure 5: Swapping two neighbours changes three arrows. The arrow out of c, and everything before p, stays as it was</p>

```text
1.  p.next = b
2.  a.next = c
3.  b.next = a
```

Three writes can be done in six orders. How many of them work depends on what you wrote down beforehand. If you hold only `p`, then "`b`" in the first line has to be read as `p.next.next` at that moment, and after another write that path may lead somewhere else. The table comes from running all six orders for each amount of preparation. A name that is not held is read through the arrows, as they stand when the line runs.

| Names held in variables before the first write | Orders that give `p b a c` |
| --- | --- |
| `p` | 0 of 6 |
| `p`, `a` | 0 of 6 |
| `p`, `a`, `b` | 3 of 6 |
| `p`, `a`, `b`, `c` | 6 of 6 |

With three names, the orders that work are exactly those in which line 2 comes before line 3: `c` can still be reached as `b.next` until line 3 changes it. With all four names, nothing has to be reached through an arrow any more, and any order will do.

That is the method, and it works for every rewiring in this chapter:

1. Draw the chain before and after. Mark the arrows that differ.
2. Give a name to every node at either end of a marked arrow, and set all those variables before writing anything.
3. Write the marked arrows, one line each, in any order.
4. Move your walking variables, using the names and not the arrows.

It costs a variable or two more than the shortest code. `reverse` can be seen in this light: it holds `before`, `head` and `after`, the three nodes at the ends of the arrows involved, and that is why it can be written without thinking about order. Once such code works you may drop a name and see whether a legal order remains. In an interview, leave the names in.

### A checker for chains

When rewiring goes wrong, the output is often a program that hangs, which tells you nothing. Worse, comparing values can hide a fault: if a function was supposed to relink the nodes and quietly made new ones, the values look right.

So test the nodes themselves. Before calling the function, note down which nodes exist. Afterwards, walk from the head it returned, stopping if a node comes up twice, and compare.

### Python
```python
def chain_nodes(head):
    nodes, met = [], set()
    while head is not None and id(head) not in met:
        met.add(id(head))
        nodes.append(head)
        head = head.next
    return nodes, head          # head is now None, or the node where a loop begins


def chain_faults(head, expected):
    nodes, back_to = chain_nodes(head)
    found = {id(node) for node in nodes}
    wanted = {id(node) for node in expected}
    faults = [f"lost {node.value}" for node in expected if id(node) not in found]
    faults += [f"stranger {node.value}" for node in nodes if id(node) not in wanted]
    if back_to is not None:
        faults.append(f"loops back to {back_to.value}")
    return faults
```

### JavaScript
```javascript
function chainNodes(head) {
  const met = new Set();
  while (head !== null && !met.has(head)) {
    met.add(head);
    head = head.next;
  }
  return [[...met], head]; // head is now null, or the node where a loop begins
}

function chainFaults(head, expected) {
  const [nodes, backTo] = chainNodes(head);
  const found = new Set(nodes);
  const wanted = new Set(expected);
  const faults = expected.filter((node) => !found.has(node)).map((node) => `lost ${node.value}`);
  for (const node of nodes) if (!wanted.has(node)) faults.push(`stranger ${node.value}`);
  if (backTo !== null) faults.push(`loops back to ${backTo.value}`);
  return faults;
}
```

There are only three things that can be wrong with a relinked chain. A node that should be there is not reachable; a node is there that should not be; or the walk comes back to a node it has already seen. `chain_faults` reports each by name. For the chain a → b → c with c wrongly pointing back to b, it returns `["loops back to b"]`. In a test it is used like this:

```text
head = chain_from(values)
nodes, _ = chain_nodes(head)
head = reverse(head)
assert chain_faults(head, nodes) == []
assert chain_values(head) == values[::-1]
```

The first assertion says that nothing was lost, invented or looped. The second says that the order is right. Most of the relinking functions in this chapter were tested in this way, on a hundred or more small random lists each, and the pair of assertions is worth typing even in an interview if you are given a machine to run code on: when something is wrong, "lost 4" is a much better clue than a program that does not end.

It uses $O(n)$ memory, of course, which the function under test was not allowed to do. That does not matter. A test may use anything.

## Why the methods are right

### Counting the arrows in

Count, for each node, how many arrows point *at* it. In a proper chain of `n` nodes, the head has none and every other node has exactly one. That simple count explains most of what goes wrong.

There are `n` nodes and each has one `next`. If one of them is empty, there are $n - 1$ arrows to share out among $n - 1$ nodes other than the head. So if some node has two arrows pointing at it, some other node has none, and it is lost. The two faults always come together. When you see that a node is missing from the output, look for a node that is pointed at twice, and the line that wrote the second arrow is the culprit.

Is the count enough to prove that a chain is sound? Nearly. Suppose the head has no arrow in, every other node has one, and exactly one node has an empty `next`. Walk from the head. You cannot come back to a node already visited, since it would need a second arrow in, so the walk ends at the empty `next`. But it may not have seen everybody: two nodes that point at each other, off to one side, each have one arrow in and satisfy the count. That is why the checker walks and compares with the list of nodes, and does not simply count.

### Reversal, removal and merging

These are loops, so the argument has the usual three parts: something true at the start, kept true by each turn, and useful at the end.

For `reverse`, the statement is: *the chain from `before` holds the nodes visited so far in reverse order, the chain from `head` holds the others in their original order, and the two have no node in common*. At the start the first chain is empty. A turn takes one node off the front of the second chain and puts it on the front of the first. At the end the second chain is empty. The loop ends because the second chain is one node shorter after every turn, which assumes that it was finite: on a trail that loops back, `reverse` does stop, but only because it comes back along arrows that it has turned round itself. It returns the old head, with the loop now running the other way.

For `remove_every`, something must shrink on every turn although `prev` does not always move. It is the number of nodes after `prev`: either one of them is unlinked, or `prev` steps on to one. If you cannot name a quantity that shrinks in both branches, the loop may not end.

For the merge, two statements are needed. The result so far is sorted, and *no node still waiting is smaller than its last one*. The second holds because the last node was the smaller of two fronts, and each front is the smallest of its own chain. When one chain runs out, the second statement is what allows the rest of the other to be attached without looking at it.

### When two walkers must meet

Problem 5 argued that a walker with double steps catches one with single steps. Let us see how much freedom there is in "double", since interviewers like to ask.

Let the walkers take $p$ and $q$ steps a turn, with $q > p$, and let the fast one start $d$ steps ahead. After $t$ turns the fast one is $d + (q - p)\,t$ steps further on. Once both are inside the loop, they stand on the same node exactly when that number is a multiple of the loop's length $L$.

If they start together, $d = 0$, and $t = L$ satisfies this whatever the speeds, as does every multiple of $L$. One of these comes after both have entered the loop. So any two different speeds will *detect* a loop, provided that the walkers start on the same node. If they do not start together, all depends on $q - p$. With a difference of 1 the gap takes every value in turn, so it must reach a multiple of $L$. With a larger difference it can jump over: speeds 1 and 3, with the fast walker starting one step ahead, on a loop of two nodes. The gap is 1, then 3, then 5, always odd, and the walkers pass each other for ever.

Finding the *start* of the loop asks for more. The proof in Problem 5 needed the slow walker's own number of steps to be a multiple of $L$. With speeds 1 and 2 from the same node, the gap equals the slow walker's steps, so it is. Any other arrangement breaks the link between the two.

### Every condition, dropped

Each row takes away one thing that the text above insisted on, and gives the smallest input on which the result is wrong. They were found by trying all small inputs in order of size.

| Dropped | Smallest input that fails | What happens |
| --- | --- | --- |
| Saving `next` before writing it, in `reverse` | 2 nodes | The second node is lost |
| Staying put after a removal | 7, removing 7 | `prev` moves on to nothing, and the next test crashes. With a guard against that, one of 7 → 7 survives |
| Taking from the first chain on a tie | 5 merged with 5 | The second machine's parcel comes first |
| Comparing nodes and not values | 3 nodes, with equal values in the last two | A loop is reported where there is none |
| Starting both walkers on the head | 2 nodes, the second pointing back to the first | If the fast one starts one ahead, the loop is detected, but the second phase never ends |
| Speeds 1 and 2 | The same 2 nodes | With speed 3 the second phase never ends either |

None of these needs more than three nodes. It is a general fact about this pattern, and a pleasant one: if you test on every chain of up to four nodes, with every place a loop could go back to, there is little left that can go wrong with the arrows.

## Problem 7: A livery that reads the same from both ends

A heritage railway paints its carriages so that the colours read the same from either end of the train. The train is a chain of colours, front to rear. Check whether the rule holds, using constant extra space, and leave the chain as you found it.

Red → cream → green → cream → red reads the same both ways. Red → cream → green → red does not.

**The slow way.** Copy the colours into an array and compare it from both ends, as in Chapter 1, Two Indices. That is $O(n)$ time and $O(n)$ memory, and in real code it is what you should write. With constant memory the obvious method is to compare the first carriage with the last, the second with the last but one, and so on, each time walking on from the carriage you stand at to its partner. That follows about $n^2/4$ arrows.

**The insight.** The trouble is that nobody can walk from the rear. But Problem 1 turns arrows round, and nothing says that you must turn all of them. Turn round the rear half only. Then one walker starts at the front, another at the rear, and they walk towards the middle.

Two pieces of the chapter do the work: the first-middle loop from Problem 4 finds the end of the front half, and `reverse` turns the rest. What this problem adds is the last line. The chain belongs to somebody else, and a function that answers a question should not leave the train in two pieces. So reverse the rear half a second time and hook it on again.

![Five carriages, with the arrows of the last two turned round so that walkers from both ends meet in the middle](09-livery.svg)
<p align="center">Figure 6: While the check runs, the rear half points forwards. The fourth carriage has two arrows in, and the fifth has none and is reachable only through the variable rear</p>

### Python
```python
def same_both_ways(head):
    if head is None:
        return True
    half_end = fast = head
    while fast.next and fast.next.next:
        half_end = half_end.next
        fast = fast.next.next
    rear = reverse(half_end.next)
    left, right, same = head, rear, True
    while right and same:
        same = left.value == right.value
        left, right = left.next, right.next
    half_end.next = reverse(rear)
    return same
```

### JavaScript
```javascript
function sameBothWays(head) {
  if (head === null) return true;
  let halfEnd = head;
  let fast = head;
  while (fast.next && fast.next.next) {
    halfEnd = halfEnd.next;
    fast = fast.next.next;
  }
  const rear = reverse(halfEnd.next);
  let left = head;
  let right = rear;
  let same = true;
  while (right && same) {
    same = left.value === right.value;
    left = left.next;
    right = right.next;
  }
  halfEnd.next = reverse(rear);
  return same;
}
```

| Step | `left` | `right` | Same? |
| --- | --- | --- | --- |
| rear half turned round | red, carriage 1 | red, carriage 5 | yes |
| move both | cream, carriage 2 | cream, carriage 4 | yes |
| move both | green, carriage 3 | nothing | stop: the answer is yes |

The loop runs while `right` exists, because the rear half is never the longer one. With an odd number of carriages the middle one belongs to the front half and is compared with nobody, which is correct: it is its own partner.

The early exit is where this function is usually wrong in interviews. `return False` inside the loop is the natural thing to type, and it skips the repair. The answer is right, every test of the answer passes, and the caller's train has lost its rear half. Keep the result in a variable and leave the loop through the front door. This is the same discipline as closing a file on every way out of a function.

**Complexity.** Half the chain is walked to find the middle, half is reversed, half compared, half reversed again: $O(n)$ time, $O(1)$ space.

**Edge cases.** An empty train and a single carriage read the same both ways. With two carriages, the front half is one carriage and the rear half the other. If the colours differ at once, the comparison stops at the first pair, but the repair is still done in full.

**What it costs somebody else.** For a moment the chain is in pieces. If another thread walks it during the check, it sees a train that ends in the middle. A method that borrows a structure and returns it needs to be the only user meanwhile, or to take a lock that readers respect as well. That is a good reason to prefer the array, and saying so earns more credit in an interview than the trick itself.

## Problem 8: The slides that went in backwards

A lecturer keeps her slides in an old projector's chain. Somebody has put slides 3 to 6 back in the wrong way round, so the chain runs 1 → 2 → 6 → 5 → 4 → 3 → 7. Given the chain and the places of the first and last slide of the stretch, counted from 1, turn that stretch round and leave the rest alone.

Turning places 3 to 6 gives 1 → 2 → 3 → 4 → 5 → 6 → 7.

One solution uses what you have. Walk to the place before the stretch, cut the stretch out, reverse it, and join both ends again. It works, it needs four names, and the joining is where people lose slides: the node that *was* first in the stretch must point to the node after it, and the node before the stretch must point to the node that *was* last.

**The insight.** There is a neater way, which never takes the chain apart. Stand on the node before the stretch and call it `before`. The first node of the stretch, slide 6 here, has to sink to the end of the stretch. Call it `sinking`. Now repeat: take the node just behind `sinking`, and move it to the front of the stretch, directly behind `before`.

| Pull | Node pulled | Chain afterwards | Places turned so far |
| --- | --- | --- | --- |
| start | | 1 → 2 → **6** → 5 → 4 → 3 → 7 | 6 |
| 1 | 5 | 1 → 2 → 5 → **6** → 4 → 3 → 7 | 5 6 |
| 2 | 4 | 1 → 2 → 4 → 5 → **6** → 3 → 7 | 4 5 6 |
| 3 | 3 | 1 → 2 → 3 → 4 → 5 → **6** → 7 | 3 4 5 6 |

![Four snapshots of the slide chain; in each step the slide behind slide 6 is pulled to the front of the stretch](09-slides-turn.svg)
<p align="center">Figure 7: Slide 6 never moves by itself. Each pull takes the slide behind it and puts it directly after slide 2</p>

A stretch of `m` nodes needs `m - 1` pulls. The invariant is worth saying aloud: *the chain is whole after every pull; `before` has not changed; everything from `before.next` to `sinking` has been turned round, and everything after `sinking` is as it was*. Since the chain is whole after every pull, you can stop at any time, and nothing needs joining at the end.

Each pull changes three arrows. They are the arrows of the swap in Figure 5, except that the two nodes trading places need not be neighbours.

### Python
```python
def turn_stretch(head, first, last):
    stand_in = Node(None, head)
    before = stand_in
    for _ in range(first - 1):
        if before.next is None:
            return head
        before = before.next
    sinking = before.next
    for _ in range(last - first):
        if sinking is None or sinking.next is None:
            break
        pulled = sinking.next
        sinking.next = pulled.next
        pulled.next = before.next
        before.next = pulled
    return stand_in.next
```

### JavaScript
```javascript
function turnStretch(head, first, last) {
  const standIn = new Node(null, head);
  let before = standIn;
  for (let place = 1; place < first; place++) {
    if (before.next === null) return head;
    before = before.next;
  }
  const sinking = before.next;
  for (let place = first; place < last; place++) {
    if (sinking === null || sinking.next === null) break;
    const pulled = sinking.next;
    sinking.next = pulled.next;
    pulled.next = before.next;
    before.next = pulled;
  }
  return standIn.next;
}
```

By the rule of "Rewiring without losing anything", count the names. The three arrows run out of `sinking`, `pulled` and `before`, and their new ends are the node after `pulled`, the front of the stretch, and `pulled`. Two of those ends have no name in the code, so the order matters: `pulled.next` must be read before it is written, and so must `before.next`. In the order given, both are.

**Complexity.** $O(\text{last})$ time, since nothing beyond the stretch is visited, and $O(1)$ space. The version that cuts the stretch out has the same cost.

**Edge cases.** If the stretch starts at place 1, the stand-in is `before`, and `stand_in.next` is the new head: returning `head` would lose everything that was pulled in front of it. A stretch of one place makes no pulls. If the chain ends inside the stretch, the pulls stop there, and what exists of it has been turned. If the stretch begins beyond the end, the chain comes back unchanged. The places are assumed to start at 1; decide with the interviewer what 0 should mean, because this code treats it like 1 and makes one pull too many.

**Follow-up: every group of `k`.** Exercise 6 turns the chain round in groups. With the pull it is a loop around this function's second half, because after a group is done, `sinking` is exactly the node before the next group.

## Problem 9: The medley that comes back to its key

A choir's arranger stores a medley as a chain of key changes, in semitones: +2 means up a tone, −1 means down a semitone. The medley is too long. Wherever a run of consecutive changes brings the singers back to the key they were in before it, the whole run can be cut. Keep cutting until no such run is left, and return the chain.

For +2 → +3 → −1 → −4 → +2 → +5 → −3, the first four changes add up to 0. Cutting them leaves +2 → +5 → −3, in which no run adds up to 0.

**The slow way.** Try every run, cut the first that adds up to 0, and start again. Finding a run costs $O(n^2)$, and there may be $n/2$ cuts, so $O(n^3)$ in the worst case.

**The insight.** Chapter 4, Running Totals, has the key fact: a run adds up to 0 exactly when the running total is the same before it and after it. Here the running total has a meaning. It is the key the choir is singing in, counted from where it began. So the question becomes: *when is the choir in the same key twice?*

| Change | start | +2 | +3 | −1 | −4 | +2 | +5 | −3 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Key | 0 | 2 | 5 | 4 | 0 | 2 | 7 | 4 |

The key is 0 at the start and again after the fourth change. From the start, we may jump straight to the node after the fourth.

A first attempt does this in one pass. Keep a map from each key to the node where it first occurred. When a key comes up again, make that first node point past the present one.

```text
stand_in = Node(0, head)
first_with = {0: stand_in}
key = 0
for each node, in order:
    key += node.value
    if key in first_with: first_with[key].next = node.next
    else:                 first_with[key] = node
return stand_in.next
```

It handles the example, and every chain of up to three changes. With four it can already leave a change of 0 behind, as +1 → −1 → +1 → 0 shows. A failure without any 0 needs five: from +1 → −1 → +1 → +2 → −2 it returns +1 → +2 → −2 and leaves a run that cancels. The first two changes are cut correctly. But the map still says that key 1 first occurred at the first node, and that node is no longer in the chain. When key 1 comes up at the end, the cut is made on the dead node, where it changes nothing anybody can see. The map has to forget the keys of every node that is cut out, which can be done, with a second walk over the cut run.

It is easier to turn the question round. From each node that is kept, do not ask "have I been here before?" but "*when is the last time I shall be here?*" One pass over the original chain writes down, for every key, the last node that ends in it. Later entries overwrite earlier ones, so no care is needed. A second pass starts at the front and always jumps as far as it can.

![The key of the medley as a line, with a jump from the start to the last place where the key is 0](09-medley.svg)
<p align="center">Figure 8: The key after each change. The dashed jump goes from the start to the last time the key is 0; the changes under it are cut</p>

### Python
```python
def cancel_out(head):
    stand_in = Node(0, head)
    last_with, key, node = {}, 0, stand_in
    while node:
        key += node.value
        last_with[key] = node
        node = node.next
    key, node = 0, stand_in
    while node:
        key += node.value
        node.next = last_with[key].next
        node = node.next
    return stand_in.next
```

### JavaScript
```javascript
function cancelOut(head) {
  const standIn = new Node(0, head);
  const lastWith = new Map();
  let key = 0;
  for (let node = standIn; node; node = node.next) {
    key += node.value;
    lastWith.set(key, node);
  }
  key = 0;
  for (let node = standIn; node; node = node.next) {
    key += node.value;
    node.next = lastWith.get(key).next;
  }
  return standIn.next;
}
```

The second pass computes its own total, and that is safe: the runs it jumps over add up to 0, so its total is always the true key at the node where it stands. When the last node with the present key is the present node itself, `node.next` is set to what it already was, and the walk goes on.

Why can no cancelling run be left? Suppose that one were, from after node `u` to node `v`, both kept. Then the key is the same at `u` and at `v`, and `v` comes later. But the arrow out of `u` leads past the *last* node with that key, so `v` was jumped over and not kept.

**Complexity.** Two passes, $O(n)$ time on average, and $O(n)$ memory for the map.

**Edge cases.** The stand-in has value 0 and is itself a node in the map, so a run that starts at the very front is cut like any other, and a medley that cancels completely comes back empty. A change of 0 is a run of length one that adds up to 0, and it is cut.

**Is the result the shortest possible?** It is natural to think so, and it is wrong. "Until no such run is left" can be reached in different ways, as when the example is cut later: +2 → +3 → −1 → −4 → +2 → +5 → −3 also has a run from the fourth change to the last, and without it +2 → +3 → −1 is left. Here both have three changes. For +3 → −3 → +2 → +1, our function cuts the first two and leaves two changes, while cutting the last three leaves only +3. If the arranger wants the *fewest* changes, jumping as far as possible is not safe. Treat the places between changes as points, let a change cost 1, and let a jump between two places with the same key be free. That is a shortest path, from Chapter 11, Graphs. Ask which of the two is wanted before you write a line.

## Problem 10: Two keys for one locker

A swimming bath has `n` lockers, numbered from 1 to `n`. On the wall behind the desk hang `n + 1` keys in a row, and each is stamped with the number of a locker. So at least one number is stamped on two or more keys. Find such a number. You may read the row as often as you like, but you may not move a key, and you can remember only a few numbers.

For the row 4, 2, 5, 1, 3, 6, 1, 7 the answer is 1. There are eight keys for seven lockers, and the keys in places 3 and 6 both say 1, counting places from 0.

There are several honest solutions, and each gives something up.

| Method | Time | Extra memory | What rules it out here |
| --- | --- | --- | --- |
| Compare every pair of keys | $O(n^2)$ | $O(1)$ | Only the time |
| Sort the row | $O(n \log n)$ | depends on the sort | Keys may not be moved |
| Keep a set of numbers seen | $O(n)$ | $O(n)$ | Only a few numbers may be remembered |
| Halve the range: count the keys stamped with at most `m` | $O(n \log n)$ | $O(1)$ | Nothing |

The last one is Chapter 6, Binary Search: if more than `m` keys have numbers up to `m`, a repeated number is among them. It is a good answer, and many interviews end there. The question behind the question is whether $O(n)$ time is possible with $O(1)$ memory.

**The insight.** Look at a key as an arrow. The key in place 0 says 4: go to place 4. The key there says 3: go to place 3. Every place has exactly one arrow out, so the row is a chain, although nobody mentioned one.

![The row of eight keys with arrows from each place to the place its number names, and the same arrows drawn as a tail and a loop](09-key-chain.svg)
<p align="center">Figure 9: Reading each key as "go to this place" gives a tail 0, 4, 3 and a loop 1, 2, 5, 6. Places 3 and 6 both lead to place 1, because both their keys are stamped 1</p>

Now put the facts of the statement into this picture.

- Every number is between 1 and `n`, and the places run from 0 to `n`, so no arrow leaves the row and the walk never ends. In a finite row, a walk that never ends must loop.
- No key is stamped 0, so nothing leads to place 0. A walk that starts there cannot be in the loop yet. It has a tail.
- At the start of the loop, two arrows arrive: one from the tail and one from inside the loop. Two arrows into place 1 are two keys stamped 1.

So the start of the loop *is* the repeated number, and Problem 5 finds it with two walkers. Only the way of taking a step has changed, from `node.next` to `keys[place]`.

### Python
```python
def locker_with_two_keys(keys):
    if len(keys) < 2:
        return None
    slow, fast = keys[0], keys[keys[0]]
    while slow != fast:
        slow, fast = keys[slow], keys[keys[fast]]
    finder = 0
    while finder != slow:
        finder, slow = keys[finder], keys[slow]
    return finder
```

### JavaScript
```javascript
function lockerWithTwoKeys(keys) {
  if (keys.length < 2) return null;
  let slow = keys[0];
  let fast = keys[keys[0]];
  while (slow !== fast) {
    slow = keys[slow];
    fast = keys[keys[fast]];
  }
  let finder = 0;
  while (finder !== slow) {
    finder = keys[finder];
    slow = keys[slow];
  }
  return finder;
}
```

| Turn | `slow` | `fast` |
| --- | --- | --- |
| 1 | 4 | 3 |
| 2 | 3 | 2 |
| 3 | 1 | 6 |
| 4 | 2 | 2: they meet |

In the second phase, `finder` starts from place 0 and goes 4, 3, 1, while `slow` goes 5, 6, 1. They meet at 1.

In Problem 5 the advice was to compare nodes and never values. Here the values are compared, and that is right, because in this chain the value *is* the identity: a place in the row has only one number. Ask what identifies a node, and compare that.

**Complexity.** $O(n)$ time and $O(1)$ memory, and the row is only read. The numbers on the keys must be in memory where any place can be read directly, of course; on a tape, following these arrows would be slow.

**Edge cases.** With one locker and two keys the row is 1, 1. The walk goes from place 0 to place 1, which points to itself, and the answer is 1. If several numbers are repeated, the function returns one of them, whichever starts the loop that place 0 leads to. Key 7 in place 7 is a loop of its own that the walk never sees, and it does not matter, because the tail from place 0 needs only one loop to run into. An empty row returns nothing.

**What the statement must promise.** Take away "no key is stamped 0", and the row 0, 1, 1 gives the answer 0 at once, although it is 1 that appears twice: place 0 points to itself, so there is no tail. Take away "numbers up to `n`" and an arrow can leave the row. If you use this method, say which sentence of the statement you rely on. It looks like magic otherwise, and an interviewer will ask.

The same view works for any rule that turns a state into a next state: a random number generator, a shuffling procedure, the sluice gates of Chapter 3. If you can compute `step(x)`, you can put `step` where this code has `keys[...]`, and find out how long the tail is and where the repetition starts, with two numbers in memory. That is not a toy. Pollard's well-known method for finding factors of large numbers is a walk of this kind, watched for its loop.

## Problem 11: Two trails that share a clue

The school fair of Problem 5 ran two treasure trails, and some hunters report meeting children from the other one. Given the first clue of each trail, find the first clue on the *first* trail that the second trail also visits, or say that there is none. Either trail may loop, thanks to the same printer.

**What sharing means.** Each clue names exactly one next clue. So as soon as the trails have one clue in common, they have everything after it in common too. They can never part again. The picture is a letter Y and never a letter X. That single remark settles most cases before any code is written.

- If one trail ends and the other loops, they share nothing. From a shared clue on, both would have to do the same.
- If both end, they share clues exactly when they have the same *last* clue.
- If both loop, they share clues exactly when they run into the same loop.

![Three pairs of trails: joined before a common end, joined before a common loop, and entering one loop at different clues](09-two-trails.svg)
<p align="center">Figure 10: The three ways in which two trails can share clues. In the third, each trail has its own first shared clue</p>

**A trap.** Many people know a neat solution for two chains that end. Let two walkers follow one chain each, and when one finishes, let it start again on the *other* chain. Both then walk the same total distance and arrive at the join together. It is a fine trick, one of the follow-up questions below explains it, and on trails that loop it never ends. Knowing a trick includes knowing what it needs.

**The plan.** Use `loop_start` from Problem 5 on both trails. It gives the start of the loop, or nothing, and the cases follow.

*Both end, or both loops start at the same clue.* Then the trails join somewhere before that point, or at it. Call the point the `stop`; for trails that end, it is `None`, one step past the last clue. Count the steps from each first clue to the stop. Let the walker on the longer trail go ahead by the difference. Now both are equally far from the stop, so they reach the join at the same moment. Walk them together until they stand on the same clue.

*Both loop, with different starts.* Either it is one loop that the trails enter at different clues, or there are two loops. Walk once round the first and see whether the other start turns up. If it does, everything on the first trail before its loop is private to it, since otherwise the loops would start at the same clue, and the answer is the start of the first loop.

### Python
```python
def steps_until(node, stop):
    steps = 0
    while node is not stop:
        node = node.next
        steps += 1
    return steps


def first_shared(a, b):
    loop_a, loop_b = loop_start(a), loop_start(b)
    if (loop_a is None) != (loop_b is None):
        return None
    if loop_a is not loop_b:
        node = loop_a.next
        while node is not loop_a and node is not loop_b:
            node = node.next
        return loop_a if node is loop_b else None
    ahead = steps_until(a, loop_a) - steps_until(b, loop_a)
    for _ in range(ahead):
        a = a.next
    for _ in range(-ahead):
        b = b.next
    while a is not b:
        a, b = a.next, b.next
    return a
```

### JavaScript
```javascript
function stepsUntil(node, stop) {
  let steps = 0;
  for (; node !== stop; node = node.next) steps++;
  return steps;
}

function firstShared(a, b) {
  const loopA = loopStart(a);
  const loopB = loopStart(b);
  if ((loopA === null) !== (loopB === null)) return null;
  if (loopA !== loopB) {
    let node = loopA.next;
    while (node !== loopA && node !== loopB) node = node.next;
    return node === loopB ? loopA : null;
  }
  let ahead = stepsUntil(a, loopA) - stepsUntil(b, loopA);
  for (; ahead > 0; ahead--) a = a.next;
  for (; ahead < 0; ahead++) b = b.next;
  while (a !== b) {
    a = a.next;
    b = b.next;
  }
  return a;
}
```

Take the middle picture in Figure 10. The first trail is 1, 2, 3, 4, 5, 6 and back to 5; the second is 9 and then 4. Both loops start at clue 5. It is 4 steps away from clue 1 and 2 steps from clue 9, so the first walker goes ahead by 2, to clue 3. Then both step together: 3 and 9, then 4 and 4. The answer is 4.

Notice how little `None` needs special care. If both trails end, `loop_a` and `loop_b` are both `None`, so the third test is false and `stop` is `None`. If the trails do not meet, the walkers step off their last clues together, `a` and `b` are both `None`, they are "the same", and the function returns `None`, which is the right answer.

**Complexity.** Finding the loops takes $O(m + n)$ steps, and so do the counting and the final walk. The memory is $O(1)$.

**Edge cases.** If one of the trails is empty, the other must end too for the walk to begin, and the walkers then run off together: nothing is shared. If both start at the same clue, the difference is 0 and the answer is that clue, at once. If the second trail starts in the middle of the first, the first walker goes ahead to exactly there.

**The question has a direction.** In the third picture, the first trail enters the loop at R and the second at S. All four clues of the loop are shared. For somebody on the first trail the first shared clue is R, for somebody on the second it is S, and `first_shared(b, a)` gives S. Ask which is meant. The answer is often "either will do", and the question still shows that you have seen the third picture.

## Problem 12: A coastal walk with side trips

A guidebook describes a coastal walk as a chain of stops. At some stops a side trip begins, and a side trip is a chain of stops too, which may have side trips of its own. The printer wants a single chain. Two editors disagree about the order: the first wants each side trip at the point where it leaves the walk, the second wants the main walk first and the side trips afterwards.

The walk is Harbour → Chapel → Mill → Pier. At the Chapel there is a side trip Crypt → Tower, and from the Tower a further one to the Bell. At the Mill there is a side trip to the Weir.

- First editor: Harbour, Chapel, Crypt, Tower, Bell, Mill, Weir, Pier.
- Second editor: Harbour, Chapel, Mill, Pier, Crypt, Tower, Weir, Bell.

**The usual way.** This is a tree of trips. The first order is a depth-first walk, which recursion does well, and the second a breadth-first walk, which needs a queue (Chapter 11, Graphs). Recursion uses one call for each level of nesting, and the queue may hold many trips at once. Both also have to build the output.

**The insight.** The output is a chain, and a chain is also a perfectly good to-do list. If you splice a side trip into the chain *ahead of where you are standing*, you will come to it later in the ordinary course of walking, and so will its own side trips. The chain is its own stack, or its own queue. Which of the two depends only on where you splice.

![The walk with its side trips hanging below it, and the two single chains that the editors want](09-detours.svg)
<p align="center">Figure 11: One set of stops, two orders. Splicing a side trip directly after its stop gives the upper chain; splicing it at the far end gives the lower one</p>

For the first editor, find the last stop of the side trip, point it at the stop that follows, and point the present stop at the side trip's first. For the second, keep a reference `end` to the last stop of everything so far, and hang the side trip behind it.

### Python
```python
class Stop:
    def __init__(self, name, next=None, side=None):
        self.name = name
        self.next = next
        self.side = side        # first stop of a side trip, or None


def detours_at_once(head):
    here = head
    while here:
        if here.side:
            end = here.side
            while end.next:
                end = end.next
            end.next = here.next
            here.next, here.side = here.side, None
        here = here.next
    return head


def detours_last(head):
    here = end = head
    while here:
        while end.next:
            end = end.next
        if here.side:
            end.next, here.side = here.side, None
        here = here.next
    return head
```

### JavaScript
```javascript
function Stop(name, next = null, side = null) {
  this.name = name;
  this.next = next;
  this.side = side; // first stop of a side trip, or null
}

function detoursAtOnce(head) {
  for (let here = head; here; here = here.next) {
    if (here.side) {
      let end = here.side;
      while (end.next) end = end.next;
      end.next = here.next;
      here.next = here.side;
      here.side = null;
    }
  }
  return head;
}

function detoursLast(head) {
  let end = head;
  for (let here = head; here; here = here.next) {
    while (end.next) end = end.next;
    if (here.side) {
      end.next = here.side;
      here.side = null;
    }
  }
  return head;
}
```

Follow `detours_last` through the example.

| Standing at | Its side trip | The chain ahead of you afterwards |
| --- | --- | --- |
| Harbour | none | Chapel, Mill, Pier |
| Chapel | Crypt, Tower | Mill, Pier, Crypt, Tower |
| Mill | Weir | Pier, Crypt, Tower, Weir |
| Pier | none | Crypt, Tower, Weir |
| Crypt | none | Tower, Weir |
| Tower | Bell | Weir, Bell |
| Weir, then Bell | none | nothing |

The middle column is a queue being filled, and the right-hand column is what it holds.

**Complexity.** The loops inside loops look quadratic. They are not, and the reason is worth being able to give. In `detours_at_once`, the inner loop walks along a side trip before it is spliced in. Every stop belongs to exactly one trip, so it is passed in this way at most once, and once more by the outer loop: at most $2n$ steps in all. In `detours_last`, `end` only ever moves forwards, so its steps add up to at most `n`. The extra memory is $O(1)$ in both, however deeply the trips are nested.

A tempting variant of the first version finds the end of the side trip *after* flattening it, so that nested trips are done from the inside out. Then a stop nested five deep is walked over five times, and a tower of side trips, each hanging on the last stop of the one before, costs $O(n^2)$. Splice first and flatten later: the outer loop does the rest.

**Edge cases.** If the last stop has a side trip, the present stop has no `next`, and the trip's end is simply pointed at nothing. A side trip of a single stop is its own end. An empty walk stays empty. Both functions set `side` to `None` as they go. If they did not, the result would hold every trip twice, once in the chain and once hanging where it was, and the next person to flatten it would tie a loop.

**Follow-up: can it be undone?** Not from the result: nothing in the single chain says where a trip began or ended. If the original must come back, leave `side` in place and mark the last stop of each trip, or build a new chain and keep the old one. The best moment to ask is before writing, "may I destroy the input?"

## Problem 13: Copying a card index

A gardener keeps notes on cards in a fixed order. A card may also carry a note "see also", which refers to one other card in the box, earlier or later, or to itself. Make a complete copy for a friend. In the copy, every reference must lead to a card of the *copy*.

With three cards, Beans "see also" Soil, Compost with no reference, and Soil "see also" Beans, the friend must receive three new cards, and the new Beans must refer to the new Soil.

The difficulty is that when you copy the first card, the card it refers to may not have been copied yet. When you do copy it, how do you find it again?

**With a map.** Go through the cards twice. In the first pass make a bare copy of each and note it in a map from original to copy. In the second, set both references of each copy: `copy.next = copies[card.next]` and `copy.see = copies[card.see]`. This takes $O(n)$ time and $O(n)$ memory for the map. It never touches the originals, and it is the version to ship. An interviewer will accept it and then ask whether you can do without the map.

**The insight.** The map answers one question: given an original, where is its copy? If every copy stood in a place that can be reached *from* the original, no map would be needed. So put each copy directly behind its original, in the same chain. For a while the chain is original, copy, original, copy, and "the copy of X" is simply `X.next`.

![Six cards in one chain, each copy standing behind its original, with the see-also references of originals above and those of copies below](09-card-weave.svg)
<p align="center">Figure 12: The woven chain. The original Beans refers to the original Soil; one step beyond that card stands the copy that the new Beans needs</p>

Three passes: weave the copies in, set their references, and take the two chains apart.

### Python
```python
class Card:
    def __init__(self, text, next=None, see=None):
        self.text = text
        self.next = next
        self.see = see          # any card of the same chain, or None


def copy_cards(head):
    card = head
    while card:                             # weave: each copy behind its original
        card.next = Card(card.text, card.next)
        card = card.next.next
    card = head
    while card:                             # point: the copy of X is X.next
        if card.see:
            card.next.see = card.see.next
        card = card.next.next
    copies = head.next if head else None
    card = head
    while card:                             # unpick the two chains
        copy = card.next
        card.next = copy.next
        if copy.next:
            copy.next = copy.next.next
        card = card.next
    return copies
```

### JavaScript
```javascript
function Card(text, next = null, see = null) {
  this.text = text;
  this.next = next;
  this.see = see; // any card of the same chain, or null
}

function copyCards(head) {
  for (let card = head; card; card = card.next.next) {
    card.next = new Card(card.text, card.next); // weave: each copy behind its original
  }
  for (let card = head; card; card = card.next.next) {
    if (card.see) card.next.see = card.see.next; // point: the copy of X is X.next
  }
  const copies = head ? head.next : null;
  for (let card = head; card; card = card.next) {
    const copy = card.next; // unpick the two chains
    card.next = copy.next;
    if (copy.next) copy.next = copy.next.next;
  }
  return copies;
}
```

The second pass is one line, `card.next.see = card.see.next`, and it is the whole trick. Read it from the right: the original this card refers to, one step on, is that original's copy.

**Why not two passes?** It is tempting to set the reference and separate the chains in the same pass. Try it on two cards, where the second refers to the first. When the walk reaches the second card, the first has already been unpicked: its `next` leads to the second *original* and no longer to its own copy. The new second card ends up referring to an old card. If all references go forwards or to the card itself, the shortcut works, so an example with one forward reference would not show the fault. As long as anybody may still ask a question of the woven chain, it has to stay woven.

**Complexity.** Three passes, $O(n)$ time. Apart from the copy itself, $O(1)$ memory.

**Edge cases.** An empty box gives an empty copy. A card that refers to itself works, since `card.see.next` is its own copy. In the last pass, the last copy has no `next`, and the code must check that before it looks two steps ahead.

**What you pay.** The map version only reads the originals, and this one rewrites every card in the box and puts it back. If the function stops halfway, through an error or a power cut, the box is left woven. If another thread reads the chain in the meantime, it sees each card twice. As in Problem 7, saving memory by borrowing the input has a price, and a complete answer names it.

In both languages there is a ready-made function that copies whole structures with references, and it is no answer here. Python's `copy.deepcopy` calls itself for every step along the chain and fails on a chain of 300 plain nodes with a `RecursionError`. The section on language notes has the figures.

## Problem 14: Sorting the returns

At closing time a library has a chain of return slips, in the order in which the books came back. Each slip carries a shelf number. Sort the chain by shelf number, relinking the slips. Slips with the same number should stay in the order in which they came.

Merge sort suits a chain, as Problem 3 said: cut it at the middle, sort both halves, merge. That version needs a careful cut and a recursion, whose depth is only about $\log_2 n$. Here is a version with neither. It takes slips one at a time from the front, so it works even while books are still coming back.

**The insight.** The cost of a merge is the length of both chains together. Merging one slip at a time into a long sorted chain is therefore wasteful, $O(n^2)$ in all. Merges are cheap for their result when both sides are of *equal* length. So only ever merge equals.

Imagine a shelf with numbered bays. Bay 0 may hold a sorted chain of 1 slip, bay 1 a chain of 2, bay 2 a chain of 4, and so on, always doubling. A new slip is a chain of 1 and wants to go to bay 0. If the bay is empty, it goes there. If not, merge the two into a chain of 2, which empties bay 0, and carry the result to bay 1. If that is full too, merge again and carry on.

| Slip | Bay 0 | Bay 1 | Bay 2 |
| --- | --- | --- | --- |
| 42 | 42 | | |
| 17 | | 17 42 | |
| 66 | 66 | 17 42 | |
| 8 | | | 8 17 42 66 |
| 30 | 30 | | 8 17 42 66 |
| 17 | | 17 30 | 8 17 42 66 |
| 51 | 51 | 17 30 | 8 17 42 66 |

That is how you count in binary. After 7 slips, which is 111 in binary, all three bays are full. The eighth slip would carry through all of them and land in bay 3, as adding 1 to 111 gives 1000.

![The bays after 5, 6, 7 and 8 slips, with the binary number of slips beside each](09-sort-bays.svg)
<p align="center">Figure 13: The occupied bays spell the number of slips so far in binary. Slip 8 sets off three merges, one after another</p>

At the end, merge what is left in the bays, from the smallest chain to the largest.

### Python
```python
def sort_chain(head):
    bays = []                   # bays[i]: None, or a sorted chain of 2**i nodes
    while head:
        carry, head = head, head.next
        carry.next = None
        i = 0
        while i < len(bays) and bays[i]:
            carry = merge_sorted_chains(bays[i], carry)
            bays[i] = None
            i += 1
        if i == len(bays):
            bays.append(None)
        bays[i] = carry
    result = None
    for chain in bays:
        result = merge_sorted_chains(chain, result)
    return result
```

### JavaScript
```javascript
function sortChain(head) {
  const bays = []; // bays[i]: null, or a sorted chain of 2 ** i nodes
  while (head) {
    let carry = head;
    head = head.next;
    carry.next = null;
    let i = 0;
    while (i < bays.length && bays[i]) {
      carry = mergeSortedChains(bays[i], carry);
      bays[i] = null;
      i++;
    }
    bays[i] = carry;
  }
  let result = null;
  for (const chain of bays) result = mergeSortedChains(chain, result);
  return result;
}
```

**Stability.** Equal shelf numbers must keep their order. `merge_sorted_chains` favours its first argument on a tie, so the chain with the *earlier* slips must always come first. What sits in a bay arrived before what is being carried, hence `merge(bays[i], carry)`. At the end, larger bays hold earlier slips, so the chain from the bay goes first and the result collected so far second. Swap either pair of arguments and the numbers still come out sorted, while the two 17s change places. Testing with bare numbers will not show it; give each slip a second field, such as its place in the input, that the sort is not told about.

**Complexity.** Each slip takes part in one merge for every bay it moves up, and there are at most $\log_2 n$ bays, so the time is $O(n \log n)$. The memory is one reference for each bay: 20 bays do for a million slips. Strictly that is $O(\log n)$ and not $O(1)$. In practice nobody owns enough memory for more than 64 bays, and saying both sentences is the precise answer to "is it constant space?"

How does it compare with cutting in half? Counted on shuffled slips:

| Slips | Comparisons with bays | Comparisons with halving | $n \log_2 n$ |
| --- | --- | --- | --- |
| 100 | 550 | 540 | 664 |
| 1,000 | 8,702 | 8,702 | 9,966 |
| 10,000 | 123,667 | 120,392 | 132,877 |
| 100,000 | 1,566,637 | 1,536,281 | 1,660,964 |

Bays cost up to 3% more, when the last merges are between chains of unequal length. With 10,000 slips, a chain of 1,808 meets one of 8,192 at the end. With 1,000 there is next to no difference: that is just short of a power of two, and at the end 232 slips meet 256, and 488 meet 512. (That the two counts agree to the last digit is an accident of this shuffle.) The sort in the Linux kernel, `list_sort`, works along these lines. Its comments describe chains of sizes that are powers of two waiting to be merged, with the merging controlled by a count of the elements so far. It delays each merge a little, so that no merge is more lopsided than two to one. By the comments' account that saves about $0.2\,n$ comparisons against merging as eagerly as we do here, which is most of the difference in the last two rows.

**Edge cases.** An empty chain leaves no bays, and the result is empty. One slip goes to bay 0 and comes back out. A chain that is already sorted costs about half as many comparisons, 5,052 for 1,000 slips against 8,702 shuffled, since one side of every merge runs out while the other is still whole. It does not get faster than that by itself; exercise 14 makes it notice.

## Problem 15: Hooks in the cloakroom

A theatre cloakroom has a fixed number of hooks, numbered from 0. When a guest leaves a coat, any free hook will do, and the guest gets a ticket. When the guest comes back with the ticket, the coat is returned and the hook is free again. Leaving and collecting must both take $O(1)$ time. And a ticket must work only once: somebody who finds an old ticket in a pocket must not get the coat that hangs on that hook tonight.

**The slow way.** Look along the hooks for a free one: $O(n)$, and worst when the house is nearly full, which is when there is a queue. A separate list of free hooks makes it $O(1)$ and needs a second array of `n` entries.

**The insight.** A hook is either taken or free. A taken hook has to hold a coat. A *free* hook has to hold nothing, so its place in the array is going spare. Use it to write down the number of the next free hook. The free hooks then form a chain that lives entirely in space that nobody needs, and one variable holds its head. This is called a *free list*.

Leaving a coat takes the first hook off the front of the chain. Collecting a coat puts the hook back on the front. These are the two operations that a singly linked list does in $O(1)$ without any walking, so no `prev` is needed.

| Event | Slots 0 to 3 | First free |
| --- | --- | --- |
| at the start | →1, →2, →3, →none | 0 |
| red, blue and green are left | red, blue, green, →none | 3 |
| red is collected | →3, blue, green, →none | 0 |
| green is collected | →3, blue, →0, →none | 2 |
| black is left | →3, blue, black, →none | 0 |

![Four hooks: one holds a coat and the other three are free, with arrows showing the chain of free hooks](09-cloakroom.svg)
<p align="center">Figure 14: After red and green have been collected. The chain of free hooks runs 2, 0, 3 and uses no memory of its own</p>

**Old tickets.** Green had hook 2, and so does black. If the ticket were only the number 2, green's owner could present it again and walk off with the black coat. So give every hook a counter that goes up by one whenever a coat is hung or taken, and print its value on the ticket. While a coat hangs on the hook the counter is odd, and while the hook is free it is even. Green's ticket says "hook 2, use 1". By the time black hangs there the counter stands at 3, so the old ticket is recognised at once.

### Python
```python
class Cloakroom:
    def __init__(self, hooks):
        self._slot = [hook + 1 for hook in range(hooks)]    # a coat, or the next free hook
        self._uses = [0] * hooks                            # odd while a coat hangs there
        self._free = 0                                      # hooks means "none left"

    def leave(self, coat):
        hook = self._free
        if hook == len(self._slot):
            return None
        self._free = self._slot[hook]
        self._slot[hook] = coat
        self._uses[hook] += 1
        return hook, self._uses[hook]

    def collect(self, ticket):
        hook, use = ticket
        if use % 2 == 0 or self._uses[hook] != use:
            raise KeyError("this ticket is no longer valid")
        coat = self._slot[hook]
        self._slot[hook] = self._free
        self._free = hook
        self._uses[hook] += 1
        return coat
```

### JavaScript
```javascript
function makeCloakroom(hooks) {
  const slot = Array.from({ length: hooks }, (_, hook) => hook + 1); // a coat, or the next free hook
  const uses = new Array(hooks).fill(0); // odd while a coat hangs there
  let free = 0; // hooks means "none left"
  return {
    leave(coat) {
      const hook = free;
      if (hook === hooks) return null;
      free = slot[hook];
      slot[hook] = coat;
      uses[hook]++;
      return [hook, uses[hook]];
    },
    collect([hook, use]) {
      if (use % 2 === 0 || uses[hook] !== use) throw new Error("this ticket is no longer valid");
      const coat = slot[hook];
      slot[hook] = free;
      free = hook;
      uses[hook]++;
      return coat;
    },
  };
}
```

**Where this is used.** Memory allocators keep freed blocks in chains whose links are stored inside the blocks themselves, for the same reason: a free block has room to spare. The combination of a slot number and a use counter turns up wherever a program hands out references to things that may be replaced, such as the entities of a game or the connections of a server. A plain reference to a node has the weakness of a ticket without a counter. It says where to look, and not whether the thing there is still the one you meant.

**Complexity.** Both operations change a fixed number of entries, so they take $O(1)$ time. Setting up takes $O(n)$. The space is two entries for each hook.

**Edge cases.** With no free hook, `leave` returns nothing. A cloakroom without hooks is always full: `free` starts at 0, which already means "none left". A ticket that was never issued, such as hook 3 with use 0, is refused because the counter on a ticket must be odd. The code trusts that the hook number is in range, as it is on every real ticket. If tickets come from outside the program, check that as well.

**A choice you made without noticing.** The hook freed last is used first. For a cloakroom that is pleasant, since the hooks near the desk stay in use, and for memory it is good too, because recently used memory is likely to be in the processor's cache. It also means that one hook is reused quickly and its counter rises quickly. If the counter had only 8 bits it would come round to its old value after 256 changes, and an old ticket would be valid again. If reuse should be spread out, keep a tail as well, and add freed hooks at the far end.

## Problem 16: The closest time so far

A swimming gala prints a results booklet. Next to each swim it shows how close the time came to any *earlier* swim of the day, as the smallest difference in hundredths of a second. The first swim has no such number. All the times are known when the booklet is made.

For the times 6412, 6388, 6540, 6391, 6405 and 6538 the numbers are none, 24, 128, 3, 7 and 2. The last swim, 6538, came within 2 of the third.

**The slow way.** Compare each swim with all the earlier ones: $O(n^2)$. For a day of 2,000 swims that is 2 million differences, which is nothing. For a data set of 10 million times it is hopeless.

**First improvement.** The nearest earlier time is one of the two neighbours in sorted order. Keep the earlier times in a sorted array and find the place of each new time by binary search, as in Chapter 6. The search is quick, but inserting shifts everything behind it: $O(n)$ each time. A balanced search tree gives $O(\log n)$ for both, and neither Python nor JavaScript has one in its standard library.

Would a sorted linked list help? Inserting a node takes $O(1)$, but only once you know where, and finding the place means walking. This is the usual disappointment with linked lists. Splicing is cheap, and arriving is not.

**The insight.** *Run the day backwards.* Start with all the times, sorted once and linked in that order. The last swim of the day is somewhere in this list, and its two neighbours are the nearest times among *all* the others, which are exactly the earlier ones. Read off its answer, then take it out. Now the list holds everything but the last swim, and the last but one can be answered in the same way.

Going forwards, times are inserted, and an insertion needs a search. Going backwards, times are only removed. A removal needs no search at all, because we know which node to remove: it is the node of that swim. Splicing out is the thing that a doubly linked list does best.

![The six times linked in sorted order, and the chain after each of the first three removals, from the last swim backwards](09-closest-time.svg)
<p align="center">Figure 15: From the last swim to the first. The swim being answered is shaded; its neighbours are the closest times before and after it among the earlier swims</p>

| Swim | Time | Quicker neighbour | Slower neighbour | Closest |
| --- | --- | --- | --- | --- |
| 5 | 6538 | 6412 | 6540 | 2 |
| 4 | 6405 | 6391 | 6412 | 7 |
| 3 | 6391 | 6388 | 6412 | 3 |
| 2 | 6540 | 6412 | none | 128 |
| 1 | 6388 | none | 6412 | 24 |

**No node objects.** Swims are numbered, so two arrays will do for the links: `quicker[s]` is the number of the next quicker swim, `slower[s]` that of the next slower one. One extra number, `n`, serves as the stand-in for both ends. The list is a ring through it, so every swim has a neighbour on each side, and nothing has to be checked before unlinking.

### Python
```python
def closest_before(times):
    n = len(times)
    order = sorted(range(n), key=lambda swim: times[swim])
    quicker, slower = [n] * (n + 1), [n] * (n + 1)      # number n is the stand-in
    for left, right in zip([n] + order, order + [n]):
        slower[left], quicker[right] = right, left
    gaps = [None] * n
    for swim in range(n - 1, 0, -1):
        left, right = quicker[swim], slower[swim]
        gaps[swim] = min(abs(times[swim] - times[other]) for other in (left, right) if other != n)
        slower[left], quicker[right] = right, left
    return gaps
```

### JavaScript
```javascript
function closestBefore(times) {
  const n = times.length;
  const order = times.map((_, swim) => swim).sort((a, b) => times[a] - times[b]);
  const quicker = new Array(n + 1).fill(n); // number n is the stand-in
  const slower = new Array(n + 1).fill(n);
  let previous = n;
  for (const swim of [...order, n]) {
    slower[previous] = swim;
    quicker[swim] = previous;
    previous = swim;
  }
  const gaps = new Array(n).fill(null);
  for (let swim = n - 1; swim > 0; swim--) {
    const left = quicker[swim];
    const right = slower[swim];
    const toLeft = left === n ? Infinity : times[swim] - times[left];
    const toRight = right === n ? Infinity : times[right] - times[swim];
    gaps[swim] = Math.min(toLeft, toRight);
    slower[left] = right;
    quicker[right] = left;
  }
  return gaps;
}
```

**Complexity.** Sorting takes $O(n \log n)$. After that each swim costs a constant number of steps. The memory is $O(n)$.

**Edge cases.** With no swims the result is empty, and with one it is a single "none". Equal times are neighbours in the sorted order and give 0. The loop stops before swim 0, which has nobody before it. Every other swim still has swim 0 in the list with it, so at least one neighbour is real, and the minimum is never taken over nothing.

**When it does not apply.** The trick needs all the times in advance. If the number has to appear on a board while the swimmer is still in the water, there is no end of the day to start from, and you are back to a tree or to the structure of Problem 18. The two cases are called *offline* and *online*. Ask which it is; "all queries are known beforehand" is a strong hint that the order of work is yours to choose.

### Taking a node out and putting it back

There is a small fact about unlinking that has large uses. When a node is taken out of a doubly linked list, its neighbours forget it, but *it does not forget them*. Its own `prev` and `next` still say where it used to be. So two writes put it back exactly where it was:

```text
take out:   node.prev.next = node.next      node.next.prev = node.prev
put back:   node.prev.next = node           node.next.prev = node
```

This works provided that nothing has changed in between, or that everything done since has been undone first. Take out several nodes, put them back in the opposite order, and the list goes back through all its earlier states, with nothing copied and nothing remembered but the order. A search that tries a choice and takes it back, as in Chapter 12, Backtracking, can use this to keep "what is still available" in lists. Donald Knuth's paper *Dancing Links* of 2000 builds an algorithm on it, and gives the credit for the idea to a paper by Hitotumatu and Noshita of 1979.

The method `unlink` of Problem 17 gives up this ability on purpose, by making a removed link point to itself. Then unlinking twice does no harm. You can have either property, and you should know which one you have.

## Problem 17: The clip nobody plays

A community radio station keeps a few jingles in the player's memory, up to a fixed number. When a new one is added and the memory is full, the clip that has been *played least often* goes. If several share the lowest number of plays, the one that has been waiting longest goes. `play(name)` counts one play and returns the clip, `add(name, clip)` stores a new one with no plays, and both must take $O(1)$ time.

The tile cache of Problem 6 dropped what was used longest ago. This one is called *least frequently used*, or LFU. With room for three:

| Event | Plays 0 | Plays 1 | Plays 2 | Dropped |
| --- | --- | --- | --- | --- |
| add rain, add bell | rain, bell | | | |
| play rain | bell | rain | | |
| add horn | bell, horn | rain | | |
| play rain | bell, horn | | rain | |
| play bell | horn | bell | rain | |
| add sea | sea | bell | rain | horn |
| play sea | | bell, sea | rain | |
| add owl | owl | sea | rain | bell |

In each cell the clip that has waited longest comes first. When owl arrives, bell and sea both have one play, and bell got there earlier.

**Why Problem 6 is not enough.** There, every use sent an entry to the same place, the newest end. Here a clip with 7 plays that is played once more has to go behind all the others with 8. Where is that? In one list ordered by plays it may be anywhere, and a walk is $O(n)$. A heap, from Chapter 8, needs $O(\log n)$ for each play.

**The insight.** A play changes a count by exactly 1. So a clip never moves far. Group the clips by their number of plays, one *shelf* for each number that occurs, and link the shelves in order. A played clip moves from its shelf to the *next* one, or to a new shelf squeezed in between if the next one has a higher number than wanted. The clip to drop is the first on the first shelf. The structure is a list of lists, and nothing in it is ever searched.

![Three shelves linked in order of plays, each holding a row of clips, with a map pointing to the clips](09-clip-shelves.svg)
<p align="center">Figure 16: The store after "add sea". The outer list holds only numbers of plays that occur, so the lowest shelf is always the first</p>

**A ring with one stand-in.** There are now many small lists, so it pays to write the linking once. Problem 6 used two stand-ins, one for each end. One can do both jobs if the list is closed into a ring: the stand-in's `next` is the first link and its `prev` is the last. An empty list is a stand-in that points to itself. The general-purpose list of the Linux kernel is built in this way.

### Python
```python
class Link:
    __slots__ = ("prev", "next", "item")

    def __init__(self, item=None):
        self.prev = self.next = self        # a link on its own is a ring of one
        self.item = item

    def unlink(self):
        self.prev.next, self.next.prev = self.next, self.prev
        self.prev = self.next = self

    def put_before(self, other):
        self.prev, self.next = other.prev, other
        other.prev.next = self
        other.prev = self
```

### JavaScript
```javascript
function Link(item = null) {
  this.prev = this; // a link on its own is a ring of one
  this.next = this;
  this.item = item;
}

function unlink(link) {
  link.prev.next = link.next;
  link.next.prev = link.prev;
  link.prev = link;
  link.next = link;
}

function putBefore(link, other) {
  link.prev = other.prev;
  link.next = other;
  other.prev.next = link;
  other.prev = link;
}
```

A link on its own is a ring of one, so `unlink` on a link that is in no list changes nothing. That removes a whole class of errors: unlinking twice is harmless. To add at the end, put the new link before the stand-in.

### Python
```python
class ClipStore:
    def __init__(self, capacity):
        if capacity < 1:
            raise ValueError("capacity must be at least 1")
        self.capacity = capacity
        self._where = {}                    # name -> its link in the row of some shelf
        self._shelves = Link()              # ring of shelves, fewest plays first

    def _place(self, link, plays, before):
        """Put link on the shelf for plays, which belongs directly in front of before."""
        shelf = before.prev
        if shelf is self._shelves or shelf.item["plays"] != plays:
            shelf = Link({"plays": plays, "row": Link()})
            shelf.put_before(before)
        link.item["shelf"] = shelf
        link.put_before(shelf.item["row"])

    def _take(self, link):
        """Take link off its shelf, and the shelf away if it is now empty."""
        shelf = link.item["shelf"]
        link.unlink()
        if shelf.item["row"].next is shelf.item["row"]:
            shelf.unlink()

    def play(self, name):
        link = self._where.get(name)
        if link is None:
            return None
        shelf = link.item["shelf"]
        plays = shelf.item["plays"] + 1
        above = shelf.next
        if above is not self._shelves and above.item["plays"] == plays:
            above = above.next
        self._take(link)
        self._place(link, plays, above)
        return link.item["clip"]

    def add(self, name, clip):
        if name in self._where:
            self._where[name].item["clip"] = clip
            return
        if len(self._where) == self.capacity:
            oldest = self._shelves.next.item["row"].next
            self._take(oldest)
            del self._where[oldest.item["name"]]
        link = self._where[name] = Link({"name": name, "clip": clip})
        lowest = self._shelves.next
        if lowest is not self._shelves and lowest.item["plays"] == 0:
            lowest = lowest.next
        self._place(link, 0, lowest)

    def shelves(self):
        result, shelf = [], self._shelves.next
        while shelf is not self._shelves:
            row, names = shelf.item["row"], []
            link = row.next
            while link is not row:
                names.append(link.item["name"])
                link = link.next
            result.append((shelf.item["plays"], names))
            shelf = shelf.next
        return result
```

### JavaScript
```javascript
function makeClipStore(capacity) {
  if (capacity < 1) throw new Error("capacity must be at least 1");
  const where = new Map(); // name -> its link in the row of some shelf
  const shelves = new Link(); // ring of shelves, fewest plays first

  // Put link on the shelf for plays, which belongs directly in front of before.
  const place = (link, plays, before) => {
    let shelf = before.prev;
    if (shelf === shelves || shelf.item.plays !== plays) {
      shelf = new Link({ plays, row: new Link() });
      putBefore(shelf, before);
    }
    link.item.shelf = shelf;
    putBefore(link, shelf.item.row);
  };

  // Take link off its shelf, and the shelf away if it is now empty.
  const take = (link) => {
    const shelf = link.item.shelf;
    unlink(link);
    if (shelf.item.row.next === shelf.item.row) unlink(shelf);
  };

  return {
    play(name) {
      const link = where.get(name);
      if (link === undefined) return null;
      const shelf = link.item.shelf;
      const plays = shelf.item.plays + 1;
      let above = shelf.next;
      if (above !== shelves && above.item.plays === plays) above = above.next;
      take(link);
      place(link, plays, above);
      return link.item.clip;
    },
    add(name, clip) {
      if (where.has(name)) {
        where.get(name).item.clip = clip;
        return;
      }
      if (where.size === capacity) {
        const oldest = shelves.next.item.row.next;
        take(oldest);
        where.delete(oldest.item.name);
      }
      const link = new Link({ name, clip, shelf: null });
      where.set(name, link);
      let lowest = shelves.next;
      if (lowest !== shelves && lowest.item.plays === 0) lowest = lowest.next;
      place(link, 0, lowest);
    },
    shelves() {
      const result = [];
      for (let shelf = shelves.next; shelf !== shelves; shelf = shelf.next) {
        const { plays, row } = shelf.item;
        const names = [];
        for (let link = row.next; link !== row; link = link.next) names.push(link.item.name);
        result.push([plays, names]);
      }
      return result;
    },
  };
}
```

`_place` is told which shelf should follow, and looks just in front of it. If the shelf there has the right number, it is used. If not, a new one is spliced in. `_take` removes a clip, and removes the shelf as well if that was its last clip, so empty shelves never pile up at the front, where the next clip to drop is looked for.

Look at the order of the lines in `play`. The following shelf is found *before* the clip is taken off its own, because taking it may remove the shelf and with it the way to its neighbour. It is "save before rewiring" again, one level up.

**Complexity.** Each operation is a map lookup and a fixed number of splices: $O(1)$ on average. There are never more shelves than clips. A description of this structure was published by Shah, Mitra and Matani in 2010.

**Edge cases.** With room for one clip, every new name replaces the old one. Adding a name that is already there replaces the clip and leaves its count alone; whether that should count as a play is a question for the station. Asking for a missing clip returns nothing and counts nothing.

**Is it a good idea?** LFU has a well-known weakness. A jingle played 500 times in December sits in the memory in March, when nobody wants it, and every new clip is dropped in its place before it can earn its plays. In the table, sea was next in line to be dropped until somebody played it. Real systems let old plays fade, for example by halving all counts once a day. With shelves that is an $O(n)$ job in which neighbouring shelves are merged. If the interviewer asks whether you would use this structure, "only with some ageing, and I would measure it against plain LRU first" is a better answer than yes.

## Problem 18: Express lanes for the observatory

An observatory books its telescope by the minute of the night. Bookings are added and cancelled all day, and the control room keeps asking: *what is the next booking at or after minute `t`?* From there it reads on in order. Adding, cancelling and asking should all be fast, with 100,000 bookings on record.

An array kept in order answers the question by binary search, in $O(\log n)$. Adding or cancelling shifts, on average, half of what is stored. A sorted linked list adds and cancels in $O(1)$ once it is at the right place, and needs a walk to get there. Each is good at the half where the other is bad.

**The insight.** Think of a tram line with 64 stops. Nobody would run only slow trams on it. Add an express that calls at every second stop, a faster one at every fourth, and so on. To reach a stop, take the fastest line as far as it goes without passing your stop, change to the next slower one, and continue. Each line needs only a stop or two, and there are six or seven lines.

So give the sorted chain extra levels. The lowest is the complete chain. The one above links some of the nodes, the one above that still fewer. A search starts at the top, moves right while the next node is still before `t`, and drops one level when it is not.

![A chain of nine bookings with three levels of express links; the search for minute 340 moves right on the upper levels and drops down twice](09-express.svg)
<p align="center">Figure 17: Looking for minute 340. The search follows three links, where the lowest level alone would need seven</p>

**Who gets an express stop?** "Every second node" cannot be kept up when nodes come and go, because one insertion at the front would change the level of everybody behind it. William Pugh's answer, published in 1990, was to toss a coin. Every new node stands on the lowest level. Toss: at heads it also stands on the next one, and toss again. On average half the nodes reach level 1, a quarter level 2, and so on. It is not a perfect express timetable, but it is good enough, and no node ever has to change its level on account of another. The structure is called a *skip list*.

**Adding and cancelling.** On the way down, the search passes one node on each level that is the last before `t`. Write these down, and you hold the node before the new one *on every level*, exactly what a singly linked list needs in order to splice. `_route` returns them. The starting node stands on all levels and is the stand-in for all of them at once.

### Python
```python
class NightPlan:
    LEVELS = 20

    def __init__(self, seed=1):
        self._seed = seed
        self._start = [None, [None] * self.LEVELS]      # a stop is [minute, next stop per level]
        self.steps = 0

    def _heads(self):
        self._seed = self._seed * 48271 % 2147483647
        return self._seed < 1073741824

    def _route(self, minute):
        """For every level, the last stop that lies before minute."""
        route, stop = [None] * self.LEVELS, self._start
        for level in range(self.LEVELS - 1, -1, -1):
            while stop[1][level] and stop[1][level][0] < minute:
                stop = stop[1][level]
                self.steps += 1
            route[level] = stop
        return route

    def next_from(self, minute):
        stop = self._route(minute)[0][1][0]
        return stop[0] if stop else None

    def add(self, minute):
        route = self._route(minute)
        found = route[0][1][0]
        if found and found[0] == minute:
            return False
        height = 1
        while height < self.LEVELS and self._heads():
            height += 1
        stop = [minute, [None] * height]
        for level in range(height):
            stop[1][level] = route[level][1][level]
            route[level][1][level] = stop
        return True

    def cancel(self, minute):
        route = self._route(minute)
        stop = route[0][1][0]
        if stop is None or stop[0] != minute:
            return False
        for level, after in enumerate(stop[1]):
            route[level][1][level] = after
        return True

    def minutes(self):
        found, stop = [], self._start[1][0]
        while stop:
            found.append(stop[0])
            stop = stop[1][0]
        return found
```

### JavaScript
```javascript
function makeNightPlan(seed = 1) {
  const LEVELS = 20;
  const start = { minute: null, next: new Array(LEVELS).fill(null) }; // next stop per level
  let steps = 0;

  const heads = () => {
    seed = (seed * 48271) % 2147483647;
    return seed < 1073741824;
  };

  // For every level, the last stop that lies before minute.
  const routeTo = (minute) => {
    const route = new Array(LEVELS);
    let stop = start;
    for (let level = LEVELS - 1; level >= 0; level--) {
      while (stop.next[level] && stop.next[level].minute < minute) {
        stop = stop.next[level];
        steps++;
      }
      route[level] = stop;
    }
    return route;
  };

  return {
    nextFrom(minute) {
      const stop = routeTo(minute)[0].next[0];
      return stop ? stop.minute : null;
    },
    add(minute) {
      const route = routeTo(minute);
      const found = route[0].next[0];
      if (found && found.minute === minute) return false;
      let height = 1;
      while (height < LEVELS && heads()) height++;
      const stop = { minute, next: new Array(height).fill(null) };
      for (let level = 0; level < height; level++) {
        stop.next[level] = route[level].next[level];
        route[level].next[level] = stop;
      }
      return true;
    },
    cancel(minute) {
      const route = routeTo(minute);
      const stop = route[0].next[0];
      if (stop === null || stop.minute !== minute) return false;
      stop.next.forEach((after, level) => {
        route[level].next[level] = after;
      });
      return true;
    },
    minutes() {
      const found = [];
      for (let stop = start.next[0]; stop; stop = stop.next[0]) found.push(stop.minute);
      return found;
    },
    get steps() {
      return steps;
    },
  };
}
```

The coin is a small random number generator written out in the class, so that both languages build the same structure and a test can be repeated. With a library's generator it would be one line.

**Counting.** With `n` random bookings and 2,000 random questions, the average number of links followed for each question was:

| Bookings | Sorted chain | Skip list | $\log_2 n$ |
| --- | --- | --- | --- |
| 100 | 48 | 7.0 | 6.6 |
| 1,000 | 489 | 8.7 | 10.0 |
| 10,000 | 5,091 | 11.1 | 13.3 |
| 100,000 | 49,419 | 14.2 | 16.6 |

The cost in memory is small. A node has $1 + \tfrac12 + \tfrac14 + \ldots$, or 2 links on average, as many as in a doubly linked list. The run with 100,000 bookings had 2.002.

**Complexity.** $O(\log n)$ on average for all three operations. The average is over the coin tosses and not over the input: no particular set of bookings is bad, not even one that arrives in sorted order, which would ruin a simple search tree. The worst case is $O(n)$, if every toss comes up tails, and with thousands of nodes you need not worry about it.

**Edge cases.** Asking on an empty plan, or beyond the last booking, returns nothing. The same minute twice is refused. The number of levels is capped at 20, which suits up to about a million bookings; beyond that the top level becomes a long chain and the search slows down gently.

**Why not a tree?** A balanced tree does the same with a better worst case. The skip list is much shorter to write, reading on in order is a walk along the lowest level, and adding a node changes only a few links nearby. The last point helps when many threads work on the structure at once. Java's `ConcurrentSkipListMap` is one, and the database library LevelDB keeps its most recent writes in memory in another. In an interview, a skip list is seldom asked for as code, but "a sorted chain with express lanes" is a good answer to "how would you make a linked list searchable?"

## Chains that never change

All the problems so far changed the arrows of a chain that others might be using, and several ended with a warning about that. There is a style of linked list to which the warning does not apply: one in which no node is ever changed after it has been made.

You can still add to such a list, at the front. A new node points to the old head, and the old list is still there, complete, for anybody who holds it. Two people can add different nodes in front of the same list. Then there are two lists, and they *share* everything behind the point where they part. It is the letter Y of Problem 11 again, this time on purpose.

Suppose a jam maker records her recipe as a chain of changes, each pointing to the version it was made from.

![Six versions of a recipe as nodes pointing to their parents, forming two branches that share their first two versions](09-shared-tails.svg)
<p align="center">Figure 18: Six versions in six nodes. The version with ginger and the version with less sugar both contain "plums, sugar" and "add lemon", which are stored once</p>

Every version ever made is still available, and each costs one node. Going back is not an operation at all: just hold on to the earlier node. To ask what two versions have in common, find where their chains join. If each node stores its depth, that is easy, since the deeper of the two can never be the common one.

### Python
```python
class Version:
    __slots__ = ("change", "parent", "depth")

    def __init__(self, change, parent=None):
        self.change = change
        self.parent = parent
        self.depth = parent.depth + 1 if parent else 1


def common_version(a, b):
    while a is not b:
        if a is None or (b is not None and b.depth > a.depth):
            a, b = b, a
        a = a.parent
    return a
```

### JavaScript
```javascript
function Version(change, parent = null) {
  this.change = change;
  this.parent = parent;
  this.depth = parent ? parent.depth + 1 : 1;
}

function commonVersion(a, b) {
  while (a !== b) {
    if (a === null || (b !== null && b.depth > a.depth)) [a, b] = [b, a];
    a = a.parent;
  }
  return a;
}
```

In the figure, "add ginger" and "bottle hot" have "add lemon" as their last common version. The function moves whichever of the two is deeper to its parent, until both are the same node. With nothing in common, both walk off the end and the result is nothing.

You may have recognised a tool that you use every day. A Git commit stores the names of its parent commits and is never changed once it exists; "amending" one makes a new commit with the same parent. As long as nothing is merged, a branch is a chain of this kind and the branch's name is a reference to its head. A merge commit has two parents, and there the chain becomes a graph.

The gain is safety. Nobody can break your list, so it may be passed around, read by several threads and kept as long as you like. The price is that changing something in the middle means making new copies of all the nodes in front of it, $O(i)$ for item `i`, and that nothing is freed while anybody still holds a version that contains it.

## Counting the steps

### Three ways to find a loop

Problem 5 mentioned two methods, marking every node in a set and sending two walkers. There is a third, published by Richard Brent in 1980. One walker stands still and the other takes single steps. After 1, 2, 4, 8, 16 steps, and so on, the resting walker is moved up to where the other one is. If there is a loop, then sooner or later the resting walker is inside it and the walking one is given enough steps for a whole lap, and it comes round to the resting one. The steps since the last move are then the *length* of the loop. To find its start, send two walkers from the head with a gap of exactly that length. They meet at the start.

The attraction is that no arrow is followed by two walkers during the search. How much does that save? `loop_costs` counts every arrow followed until the start of the loop is known.

### Python
```python
def loop_costs(tail, loop):
    """Arrows followed to find the start of a loop: marking, two walkers, Brent's walkers."""
    after = lambda place: place + 1 if place + 1 < tail + loop else tail
    marking = tail + loop

    two_walkers, slow, fast = 3, after(0), after(after(0))
    while slow != fast:
        slow, fast = after(slow), after(after(fast))
        two_walkers += 3
    two_walkers += 2 * tail

    brent, resting, walker = 1, 0, after(0)
    lap = limit = 1
    while resting != walker:
        if lap == limit:
            resting, limit, lap = walker, limit * 2, 0
        walker = after(walker)
        lap += 1
        brent += 1
    brent += lap + 2 * tail
    return marking, two_walkers, brent
```

### JavaScript
```javascript
// Arrows followed to find the start of a loop: marking, two walkers, Brent's walkers.
function loopCosts(tail, loop) {
  const after = (place) => (place + 1 < tail + loop ? place + 1 : tail);
  const marking = tail + loop;

  let twoWalkers = 3;
  let slow = after(0);
  let fast = after(after(0));
  while (slow !== fast) {
    slow = after(slow);
    fast = after(after(fast));
    twoWalkers += 3;
  }
  twoWalkers += 2 * tail;

  let brent = 1;
  let resting = 0;
  let walker = after(0);
  let lap = 1;
  let limit = 1;
  while (resting !== walker) {
    if (lap === limit) {
      resting = walker;
      limit *= 2;
      lap = 0;
    }
    walker = after(walker);
    lap++;
    brent++;
  }
  brent += lap + 2 * tail;
  return [marking, twoWalkers, brent];
}
```

Here are the counts for chains of 1,000 nodes with loops of different lengths.

| Tail | Loop | Marking | Two walkers | Brent |
| --- | --- | --- | --- | --- |
| 0 | 1,000 | 1,000 | 3,000 | 3,023 |
| 250 | 750 | 1,000 | 2,750 | 3,023 |
| 500 | 500 | 1,000 | 2,500 | 2,511 |
| 750 | 250 | 1,000 | 3,750 | 3,023 |
| 900 | 100 | 1,000 | 4,500 | 3,023 |
| 999 | 1 | 1,000 | 4,995 | 3,023 |

![Arrows followed to find the start of the loop, for chains of 1,000 nodes with tails from 0 to 999, by three methods](09-loop-steps.svg)
<p align="center">Figure 19: The two walkers depend on the shape of the trail; Brent's method hardly does. Marking follows the fewest arrows and pays with 1,000 entries of memory</p>

Over all 1,000 shapes the averages are 3,464 for the two walkers and 3,011 for Brent's method, 13% less. In 499 of the shapes Brent's method follows *more* arrows. It is ahead when the loop is short and the tail is long, because the two walkers then go round and round while the slow one is still on its way.

Two conclusions. If memory is no problem, the set wins by a factor of three, and it is the easiest to write. And if taking a step is expensive, because `step(x)` is a long calculation and not a reference in memory, the choice between the other two is worth a thought. In an interview, write the two walkers and mention the third.

### The same steps, thirty times as slow

Counting arrows treats all arrows alike. They are not. Walking over a million values and adding them up took the following times on one laptop, with Python 3.14 and Node 22. Read them as rough sizes, since they change from machine to machine and from run to run.

| | Python | Node.js |
| --- | --- | --- |
| Array | 23 ms | 1.5 ms |
| Chain, nodes made in order | 32 ms | 3 ms |
| Chain, nodes linked in random order | 110 ms | 90 ms |

All three do a million steps. In the second row the nodes lie in memory one after another, because they were made one after another, and the processor fetches the next ones before they are asked for. In the third row every arrow leads somewhere unexpected, and most steps wait for memory. In Node.js that makes the chain thirty times as slow as in the second row. Python does so much work of its own at every step that there the factor is three or four. A chain that has been sorted, spliced and reused for an hour looks like the third row.

This also settles an old argument about inserting. Inserting into the middle of a Python list of a million items took 0.3 milliseconds, because half a million references have to shift. Splicing a node into a chain takes less than a thousandth of a millisecond, *if you hold the node before it*. If you have to walk to the middle first, even the well-ordered chain needs 16 milliseconds, some fifty times as long as the array needed for its shifting. "Linked lists are faster for inserting" is true only of a program that already has its finger on the spot, as the cache of Problem 6 does.

### Nodes that hold more than one value

There is a middle way: a linked list whose nodes are small arrays. Python's `collections.deque` is built like this. Its source code describes a doubly linked list of blocks with 64 slots each. Two links are shared by 64 items, so a deque takes 8.3 bytes for each item, measured on 200,000 of them, against the 88 of this chapter's nodes. Adding and removing at both ends takes constant time without ever moving the rest, and walking runs along an array most of the time. Reading an item in the middle is slower than in a list, since blocks have to be walked, though 64 items at a time.

The lesson for design is that "array or linked list" is seldom a choice of one or the other. Where the number of nodes hurts, put more into each of them.

## Debugging clinic

Six broken programs. Each looks finished, and each has passed somebody's first test. Find the smallest input that shows the fault before you read the explanation. As the section on proofs promised, it is always small.

### 1. Half of the dancers

Swap the nodes of a chain in pairs: 1 → 2 → 3 → 4 becomes 2 → 1 → 4 → 3.

```text
new_head = head.next or head
while head and head.next:
    second = head.next
    head.next = second.next
    second.next = head
    head = head.next
return new_head
```

With two nodes it is right, and with three as well. With four the result is 2 → 1 → 3, and 4 is lost. The second swap turns 3 → 4 into 4 → 3, but 1 still points to 3. Nobody told 1 that its new neighbour is 4.

A stretch of chain has *two* joints with the rest, one at each end, and the program repaired only the far one. Count the arrows that differ between the drawing before and the drawing after: three for each pair, and the loop writes two. The cure is to stand on the node *before* the pair, with a stand-in for the first. The same picture explains the missing guard: with an empty chain the first line fails.

### 2. Every second reading

Put the readings at places 1, 3, 5 and so on first, and those at places 2, 4, 6 after them, by dealing the nodes into two chains and joining these.

```text
odds, evens = two stand-ins;  a, b = odds, evens
node = head
while node:
    a.next = node;  a = node;  node = node.next
    if node:
        b.next = node;  b = node;  node = node.next
a.next = evens.next
return odds.next
```

With 1, 2, 3, 4 it returns 1, 3, 2, 4. With 2 or 6 nodes it is right as well. With three nodes, whoever walks along the result never comes back. The last node of the second chain is 2, and its `next` still holds what it held in the original chain, namely 3. So the result runs 1 → 3 → 2 → 3 → 2 and so on for ever. With an even number of nodes, the last node dealt belongs to the second chain, and it happens to have been the end of the original.

A node moved to another chain brings its old arrow with it. It is overwritten when the next node is attached, and so only the *last* node of each new chain keeps a false one. Whenever you build chains by dealing, end each of them explicitly: `b.next = None` here. And test with an odd and an even number of nodes.

### 3. The walkers who never agree to stop

Find where two chains join. Each walker, on reaching the end, starts again on the other chain.

```text
a, b = first, second
while a is not b:
    a = a.next or second
    b = b.next or first
return a
```

When the chains join, this finds the join. When they do not, the function should return nothing, and it runs for ever, even with two chains of one node each. Both walkers would have to be "nowhere" at the same moment to stop, and this version never lets them be nowhere: it skips from the last node straight to the other chain.

Give the end of the chain a turn of its own: `a = a.next if a else second`. Now each walker takes $m + n + 1$ turns to walk one chain, step off its end, and walk the other. So at the latest they step off their second ends together, find that `None` is `None`, and stop. One small word decides whether "no" is an answer that the loop can give.

### 4. The tour that does not go on

The kitchen timers later in this chapter are links in a ring. This loop should remove all those that are due.

```text
timer = slot.next
while timer is not slot:
    if timer.item is due:
        timer.unlink()
    timer = timer.next
```

One timer that is due is enough. `unlink` makes the link point to itself, as the class `Link` promises, so `timer.next` is `timer`, and the loop stands still. With an `unlink` that left the old arrows in place, the program would work, and break on the day somebody improved `unlink`.

Fetch the following link before touching the present one: `following = timer.next` at the top, `timer = following` at the bottom. It is Problem 1's rule applied to a loop body: anything that may change the arrows comes after you have read them. The same goes for calling somebody else's function on each node, since you do not know what it unlinks.

### 5. The cache with ghosts

The tile cache of Problem 6, with `put` written like this:

```text
if key is new and the cache is full:
    stale = oldest.prev
    unlink(stale)
... make the new entry, record it in the map, push it at the newest end ...
```

Take a capacity of 1, put A, put B, and get A. The answer should be nothing. It is A's image, a tile that was dropped. The entry is gone from the list and still in the map.

It gets worse. That `get` unlinks A a second time. A's own arrows still point to the two stand-ins, so the unlinking joins the stand-ins to each other, and B falls out of the list while staying in the map. And as the number of keys in the map has passed the capacity, the test `size == capacity` is never true again. After 100 more tiles the cache holds 102, and it will go on growing.

Two structures that describe the same things must change together. Write one function that does both, and call nothing else. In a test, compare the size of the map with the length of the ring after every operation; the first `put` that forgets shows up at once.

### 6. Right answer, too much memory

A screen shows the last 100 events. Older ones are dropped from the front of the chain, so that memory stays constant.

```text
head = tail = first event
first_of_the_day = head              # shown in a corner of the screen
for each new event:
    append it after tail
    if there are more than 100: head = head.next
```

Nothing it displays is ever wrong. After 10,000 events there are 10,000 nodes in memory, where there should be 100. The variable `first_of_the_day` holds one node, and that node holds the next, and so on to the end. Letting go of `head` lets go of nothing. Without that variable the same run ends with 100 nodes.

A reference to a node of a chain is a reference to everything after it. Garbage collection frees what cannot be reached, and all of it can be reached. Store the *value* of the event, or a copy of the node without its `next`. When a long-running program with queues grows slowly and steadily, ask who is holding an old node.

### Checks that need no answers

A brute force on arrays is easy to write for almost every problem here, and it is the best check. The following need not even that.

| Do this | It should |
| --- | --- |
| Reverse a chain twice; turn the same stretch twice | Give back the same nodes in the same order |
| Compare the nodes before and after with `chain_faults` | Report nothing |
| Walk a ring forwards and then backwards | Give the same items in opposite order |
| Count the arrows into each node of a finished chain | Give 0 for the head and 1 for every other node |
| Sort a chain, and sort its reverse | Give the same values |
| Compare the size of the map with the length of the ring, in either cache | Give the same number |
| Call the function on a chain, then use the chain again | Work, or fail in the way the documentation says |

### The short list

- Save `next` before you overwrite it. Always.
- After reversing, the old head must point to nothing. After dealing, the last node of every chain must.
- After unlinking a node, stay where you are, or the one after it is never checked.
- Check `fast` and `fast.next`, in that order, in the loop condition.
- Compare nodes with `is` in Python and `===` in JavaScript, and compare values only when a value identifies its place.
- When a stand-in was used, the answer is `stand_in.next` and not `head`.
- If the input was borrowed, give it back whole on every way out.

## Which pattern is it?

Twelve short descriptions, all invented. Decide on a pattern before reading the paragraph below each.

**1.** *At a karaoke evening, singers put their names down at the end of the list. The host calls the first name, and now and then moves a named singer to directly behind another named singer.*

A doubly linked list with a map from name to node. The places are given as "behind Maria" and never as "number 7", and that is the giveaway: the program always has a finger on the spot. Three splices do everything.

**2.** *A playlist of some hundreds of songs. The user drags the song in place 40 to place 3, and the screen shows places 1 to 20.*

An array. Everything is said in terms of places, and a chain would have to walk to each. Shifting a few hundred references takes less than a millisecond. The word "move" suggests a linked list, and the sizes and the numbered places speak against it.

**3.** *A log arrives over a network connection, once. When it ends, report the hundredth line from the end.*

Keep the last hundred lines in a queue, as in Chapter 2, Sliding Windows. "The `k`-th from the end" sounds like two walkers with a gap. But the trailing walker needs to walk over lines that have gone by, and nobody has stored them. If the log were a chain in memory, the walkers would be right.

**4.** *A puzzle toy has a rule that turns each position into exactly one next position. From a given start, after how many moves does a position come up for the second time? There are too many positions to write down.*

Two walkers, or Brent's variant, on a chain that exists only as a rule. "Exactly one next" makes it a chain, "too many to write down" rules out the map of Chapter 3.

**5.** *Every employee has one manager. Given two employees, find the lowest manager both report to, directly or indirectly.*

Two chains that join. Following `manager` from each gives two chains that end at the same person, and the question is where they meet: measure both, let the longer go ahead. If the question gave the tree from the top, with lists of staff, it would belong to Chapter 10, Trees and Tries.

**6.** *Forty weather stations each deliver a file of readings sorted by time. Produce one sorted file.*

A heap holding the front reading of each file, Chapter 8. Merging two at a time, as in Problem 3, also works if it is done in rounds, and exercise 12 compares the costs. The number forty decides: with two files, use the plain merge.

**7.** *For each day's price of tomatoes, how many days until a higher price?*

A stack of waiting days, Chapter 7. Nothing is spliced and nothing is asked about neighbours in a changing row. Questions of the form "next larger to the right" have their own pattern.

**8.** *Seats in a row of a cinema are sold one by one, and nothing is ever returned. After each sale, report the nearest free seats to the left and right of the seat just sold.*

A doubly linked list of the free seats, stored in two arrays indexed by seat number. A sale is an unlinking, and the answers are the two neighbours at that moment. "Nothing is ever returned" is the giveaway: the list only shrinks, so no place ever has to be searched for. If the question were about *any* seat, sold long ago or not, it would need the merging of sets from Chapter 11.

**9.** *A clinic keeps its appointments for the year in order of time. They are added and cancelled at random, and the receptionist asks for the next free quarter of an hour after a given time.*

A sorted structure that changes: a balanced tree, a skip list, or, for a few thousand appointments, a plain sorted array with binary search. Say the last one first. It is a few lines, and shifting a few thousand references takes microseconds.

**10.** *Show the last ten different pages a reader has opened, most recent first. Opening one of them again moves it to the top.*

The list of Problem 6 without the capacity question, since ten entries can be scanned. A plain array of ten will do, and saying so shows judgement. With ten million readers, the memory for each matters more than the speed.

**11.** *Given the head of a chain of numbers, return whether it contains two that add up to zero.*

A set, Chapter 3. That the input is a linked list has no bearing on the solution, as one walk over it is all that is needed. Not every question that mentions a list node is about linked lists.

**12.** *Friends round a table decide who washes up. They count round from the first, every fifth person is let off and leaves, and the count goes on from the next. Who is left at the sink?*

It looks like a ring, and simulating it with one is right if the order in which they leave is wanted and the numbers are small. If only the last person matters, there is a formula that needs no list at all: exercise 11. Ask which of the two is wanted.

Three questions sort most of these. Does the program already hold a reference to the place, or must it look for it? Are the places described by neighbours or by numbers? And does each item lead to exactly one other? A linked list is the answer to the first of each pair, and the third question finds the chains that nobody called by that name.

## Explaining it in an interview

Draw the boxes and arrows, and name every variable on the drawing. Then state the invariant in one sentence, such as "`before` is the reversed part and `head` is the untouched part", and show one step: which arrow changes and why the saved reference keeps the rest reachable.

Test aloud on the three lists that break most code: an empty list, a single node, and two nodes. For two-walker problems, also try an even and an odd length. Finally, give the costs: one pass, constant extra space, and say why the space is constant: a fixed number of references, whatever the length.

### Follow-up questions

**Why does the fast walker move two steps and not three?** Three would still find the loop, as long as both walkers start at the head. What breaks is finding the start. With speed two, the slow walker's step count at the meeting is a whole number of laps, which the proof needs. With speed three, only twice the count is, so on a loop of even length the slow walker may be half a lap out. The second phase then never ends: the finder enters the loop while the other walker is half a lap away, and they keep that distance for ever. Two clues that point at each other are enough to show it. Speed two is also the least work per turn.

**How would you delete a node when you are given only that node, not the head?** Copy the next node's value into it and unlink the next node. It fails for the last node, which has no next to copy, and it breaks anyone holding a reference to the next node, so say so.

**Can you find where two lists join, if they do?** Walk both with a reference each; when one reaches its end, restart it at the *other* list's head. Each walks the length of both lists, so they meet at the join, or both reach the end together if there is none. Problem 11 deals with chains that may loop, and the clinic with a version that never ends. It is $O(m + n)$ with $O(1)$ space.

**How would you make the tile cache safe for several threads?** Put one lock around `get` and `put`. Even `get` changes the list, so readers need the lock too. Under heavy use, split the cache into several shards by key, each with its own lock and its own share of the capacity.

**What does the recursive reverse cost?** $O(n)$ time but also $O(n)$ space on the call stack, and it fails on long lists in Python. The loop is $O(1)$ space.

## Two mock interviews

Neither conversation took place. Each condenses some 40 minutes, and the lines in italics are the interviewer's thoughts.

### The first: timers in a canteen kitchen

**Interviewer:** A school canteen has one screen for all its kitchen timers. A cook starts a timer with a name and a number of seconds, and may cancel it before it rings. Once a second the program is told that a second has passed, and it must say which timers ring now. Design the data structure.

**Candidate:** How many timers might be running, and how long do they last?

**Interviewer:** Suppose thousands, so that it matters. Most last under a minute, a few last hours. Most are cancelled before they ring, because the cook looks into the oven early.

**Candidate:** That last part is interesting. So starting and cancelling are the frequent operations, and ringing is rare. Can two timers have the same name?

**Interviewer:** Yes.

**Candidate:** Then cancelling cannot go by name. `start` should return something that identifies the timer, and `cancel` takes that.

*Two questions that shape the design, and a decision about the interface with its reason. Many candidates discover the duplicate names only when their map overwrites one.*

**Candidate:** The simplest thing is a list of timers with the second at which each is due. Starting is $O(1)$, and every tick scans the whole list. Thousands of timers a second is nothing for a computer, to be honest, but you said it matters.

The standard improvement is a min-heap ordered by due time. A tick looks at the top and pops what is due. Starting costs $O(\log n)$. Cancelling is awkward: the timer is somewhere inside the heap. I can mark it as cancelled and skip it when it comes to the top.

**Interviewer:** What does that cost here?

**Candidate:** Memory, mostly. If most timers are cancelled, most of the heap is dead entries, and they stay until their time comes. A three-hour timer that is cancelled after a minute sits there for three hours. I could rebuild the heap when more than half is dead.

*The candidate connects the weakness of the standard answer to a fact from the opening minutes. It would be a pass to stop here and write the heap.*

**Interviewer:** Can starting and cancelling both be $O(1)$?

**Candidate:** For cancelling, I want to unlink a timer that I hold a reference to. That is a doubly linked list. For starting, I must know where to put it without searching. If all timers were less than a minute long, I would make 60 lists, one for each second of the minute, like the marks on a clock face. The hand moves one mark every tick and empties the list there. A timer for `s` seconds goes to the list `s` marks ahead of the hand.

![A clock face with lists of timers at some marks and a hand that moves one mark a second](09-timer-wheel.svg)
<p align="center">Figure 20: The hand is at mark 58. A timer of 5 seconds goes to mark 3; one of 65 seconds goes there too, and stays when the hand first passes</p>

**Interviewer:** And the ones that last hours?

**Candidate:** Two ways that I can think of. Let them go round: put a timer at its mark modulo 60 and store the due time in it. When the hand reaches the mark, it rings only those whose time has come and leaves the others. A two-hour timer is then looked at 120 times.

Or have a second clock face for the minutes and a third for the hours. A long timer waits on the coarse face and is moved to the finer one when its minute comes. That is less looking, and more code.

**Interviewer:** Which would you take?

**Candidate:** The first, because you said few timers are long. The work for each tick is the length of one list, on average `n / 60` looks. If that were too much I would use more marks before I used more faces: 3,600 lists cost very little.

*Two options, a choice, and a number that says when to change it. The interviewer now knows that the candidate can design, and wants to see the code.*

**Candidate:** I will use a ring with a stand-in for each mark, so that unlinking needs no special cases.

### Python
```python
class KitchenTimers:
    def __init__(self, slots=60):
        self._slots = [Link() for _ in range(slots)]
        self._now = 0

    def start(self, name, seconds):
        due = self._now + max(1, seconds)
        timer = Link((name, due))
        timer.put_before(self._slots[due % len(self._slots)])
        return timer

    def cancel(self, timer):
        timer.unlink()

    def tick(self):
        self._now += 1
        slot = self._slots[self._now % len(self._slots)]
        ringing, timer = [], slot.next
        while timer is not slot:
            following = timer.next
            name, due = timer.item
            if due == self._now:
                timer.unlink()
                ringing.append(name)
            timer = following
        return ringing
```

### JavaScript
```javascript
function makeKitchenTimers(slots = 60) {
  const wheel = Array.from({ length: slots }, () => new Link());
  let now = 0;
  return {
    start(name, seconds) {
      const due = now + Math.max(1, seconds);
      const timer = new Link({ name, due });
      putBefore(timer, wheel[due % slots]);
      return timer;
    },
    cancel(timer) {
      unlink(timer);
    },
    tick() {
      now++;
      const slot = wheel[now % slots];
      const ringing = [];
      let timer = slot.next;
      while (timer !== slot) {
        const following = timer.next;
        if (timer.item.due === now) {
          unlink(timer);
          ringing.push(timer.item.name);
        }
        timer = following;
      }
      return ringing;
    },
  };
}
```

*Using the `Link` class of Problem 17.*

**Interviewer:** Why do you store `following` first?

**Candidate:** Because `unlink` changes `timer.next`; here it makes the timer point to itself, and I would never get off it.

**Interviewer:** What if a cook cancels a timer that has just rung?

**Candidate:** It has been unlinked, so it is a ring of one, and unlinking it again does nothing. I chose this `unlink` for that reason. If the interface should tell the cook "too late", `cancel` would check whether the link points to itself and return false.

**Interviewer:** Test it for me.

**Candidate:** One timer of 1 second: due is 1, mark 1; the first tick moves to 1 and rings it. A timer of 60 seconds at time 0: mark 0, where the hand is standing. It must not ring now. The hand comes back to mark 0 at tick 60, due is 60, it rings. Good. 61 seconds: mark 1; at tick 1 due is 61, not equal, it stays; at tick 61 it rings. And 0 seconds I treat as 1, or it would be due in the past and never ring.

*Boundary cases at exactly one lap, chosen without prompting. The last remark finds the one input that would have broken it.*

*This structure is known as a timing wheel. George Varghese and Tony Lauck described it, with both of the extensions the candidate found, in a paper of 1987, and the Linux kernel keeps its ordinary timers in a wheel with several levels. Nobody expects a candidate to know that. What earned the yes was the path: from the frequent operations to the cost of each, and only then to the structure.*

### The second: a seed drill that turns at every row

**Interviewer:** A field is planned as a chain of seeds, row after row, each row from left to right with `width` seeds. The machine drives the first row from left to right, turns, drives the second from right to left, and so on. Relink the chain into the order in which the machine needs the seeds. The last row may be short.

**Candidate:** So I reverse every second group of `width`. I know reversing in groups. Let me write it.

```text
node = head
while node:
    for _ in range(width - 1): node = node.next     # to the end of a forward row
    row = node.next
    node.next = reverse_first(row, width)           # turn the next row
    node = row.next
return head
```

`reverse_first` reverses `width` nodes and returns the new first one.

*Quick, and the idea is right. There was no example, no word about the short row, and the helper has no stated promise about its other end. The interviewer picks the smallest input that touches all three.*

**Interviewer:** Try 1 to 5 with a width of 2.

**Candidate:** The rows are 1 2, 3 4, 5, so I want 1 2 4 3 5. `node` goes to 2. `row` is 3. `reverse_first` gives 4 → 3, and 2 points to 4. Then `node = row.next`. `row` is 3, and its `next` is... my helper ended the reversed part with nothing. So the loop stops, and 5 is gone.

**Interviewer:** What would you do?

**Candidate:** I could save `row`'s follower before reversing. No, wait. The same loop also breaks when a row is short: with a single seed and a width of 2, `node` runs off the end in the first line. I have two faults, and I have been patching. Let me draw it.

*The good moment. The first fault had an obvious one-line repair. The candidate looked for a second before making it, found one, and changed the method instead of the line.*

**Candidate:** For one turned row, these are the arrows that change. The arrow into the row, from the last seed before it. The arrows inside. And the arrow out of the row: the seed that was first is now last, and must point to the next row. So a helper should be given the node *before* the row, and should leave the chain whole. And it should tell me which node is now last, as that is the node before the next row.

If I pull seeds to the front one at a time, the chain is whole after every step, and a short row needs nothing special: I stop when there is nothing left to pull.

**Interviewer:** What does the helper return if there is nothing after `before`?

**Candidate:** Then `before` itself, so that the caller's loop can see that `before.next` is empty. The main loop then says: while there is something after `before`, walk or turn one row, and flip the direction. I need a stand-in, because at the start `before` is in front of the head.

### Python
```python
def turn_after(before, count):
    """Reverse up to count nodes after before; return the last node of the turned part."""
    sinking = before.next
    for _ in range(count - 1):
        if sinking is None or sinking.next is None:
            break
        pulled = sinking.next
        sinking.next = pulled.next
        pulled.next = before.next
        before.next = pulled
    return sinking or before


def drill_order(head, width):
    stand_in = Node(None, head)
    before, backwards = stand_in, False
    while before.next:
        if backwards:
            before = turn_after(before, width)
        else:
            for _ in range(width):
                before = before.next or before
        backwards = not backwards
    return stand_in.next
```

### JavaScript
```javascript
// Reverse up to count nodes after before; return the last node of the turned part.
function turnAfter(before, count) {
  const sinking = before.next;
  for (let i = 1; i < count; i++) {
    if (sinking === null || sinking.next === null) break;
    const pulled = sinking.next;
    sinking.next = pulled.next;
    pulled.next = before.next;
    before.next = pulled;
  }
  return sinking ?? before;
}

function drillOrder(head, width) {
  const standIn = new Node(null, head);
  let before = standIn;
  let backwards = false;
  while (before.next) {
    if (backwards) before = turnAfter(before, width);
    else for (let i = 0; i < width; i++) before = before.next ?? before;
    backwards = !backwards;
  }
  return standIn.next;
}
```

*The helper now has a contract: what it is given, what it leaves behind, what it returns. The main loop became short because of it.*

**Candidate:** 1 to 5, width 2. `before` is the stand-in. Forwards: to 1, to 2. Backwards: `sinking` is 3; pull 4 in front; the chain is 1 2 4 3 5, and 3 comes back. Forwards: to 5, and the second step stays at 5. Nothing after 5, so stop. Right.

A width of 1: the pull loop does not run, each seed is its own row, nothing changes. Right, since a row of one seed is the same both ways. If the last row is short and goes backwards, 1 to 5 with a width of 3: rows 1 2 3 and 4 5, giving 1 2 3 5 4. `sinking` is 4, pull 5, then there is nothing to pull. Good.

**Interviewer:** Is a short last row really driven backwards from its right-hand end? Where is the machine?

**Candidate:** Ah. At the right-hand edge of the field, and the short row fills only the left part. It drives over empty ground first and then sows 5, 4. So the order is right. If the row were filled from the machine's side the answer would differ, and I should have asked at the start.

**Interviewer:** And the cost?

**Candidate:** Each seed is walked over or pulled once. $O(n)$ time, $O(1)$ space. A width of 0 makes no sense as a field. My code happens to return the chain unchanged for it, but only by luck, so I would reject it at the top.

*The notes from this session might read: "Started from memory and got it wrong; spotted that two bugs had one cause; good helper contract; tested well once testing began; asked about the short row only when prompted." At most places that is a yes. The first candidate spent three minutes on questions and drawings before writing, the second did so after eight, and the difference between the two interviews is hardly more than that.*

## Notes on Python and JavaScript

**Assignments on one line.** Python evaluates the whole right-hand side first and then assigns from left to right. So `head.next, before, head = before, head, head.next` reverses a chain correctly, and `head, head.next, before = head.next, before, head` does not: by the time `head.next` is assigned, `head` is already the next node. On a chain of three it ends in an `AttributeError`. JavaScript's `[a, b] = [c, d]` follows the same order and has the same trap. If you use this form, put the arrows first and the variables last.

**A missing semicolon.** A JavaScript line that begins with `[` is joined to the line above if that has no semicolon. Then `const after = a.next` followed by `[a.next, before] = [before, a]` is read as one expression that looks up a property of `a.next`, and assigns to it. As long as there is a next node, that line does not fail. In a test under Node 22 the second node simply gained a property called `null`.

**Truth.** `while node:` asks whether the node is *true*. For the classes here that means "is not `None`". If a class defines `__len__`, for example to give the length of the list from there, a node of length 0 counts as false and the walk stops early. `while node is not None:` is safe. In JavaScript every object is true, but `undefined` and `null` are different under `===`, so set `next` to `null` in the constructor and never leave it out.

**Equality.** A Python class compares by identity unless you say otherwise. `@dataclass` says otherwise: it writes an `__eq__` that compares the fields, `next` included. Two different nodes with equal values and equal rests are then equal, the comparison calls itself along the whole chain, and on a loop it ends in a `RecursionError`. Use `is`, or `@dataclass(eq=False)`.

**Depth.** Anything that recurses along a chain has a limit. On the machine used here the recursive reverse handled 999 nodes in Python and about 8,200 in Node, `copy.deepcopy` failed at 300, and `JSON.stringify` and `structuredClone` stopped somewhere below 6,200 and 2,000. Such figures shift with the version and with whatever else is on the stack. Convert to an array before copying, saving or printing a chain.

**Heaps of nodes.** Python's `heapq` compares tuples item by item. Put `(value, node)` in, and two equal values make it compare the nodes, which raises a `TypeError`. Add a counter in between: `(value, number, node)`.

**Memory.** With `__slots__`, a Python node takes 48 bytes in place of 88. A doubly linked list in Python is full of reference cycles, since each node refers to its neighbour and is referred to by it. Such nodes are not freed at once when you let go of the list, as single nodes are, but by the cycle collector some time later. JavaScript's collector makes no such difference.

**Names.** `next` is a built-in function in Python. As an attribute, `node.next`, it does no harm, and as a parameter it hides the function inside that one constructor. As a variable of your own it will sooner or later hide the function where you need it. This chapter uses `after` or `following`.

## Try it

Sixteen exercises, roughly in order of difficulty. The first four need nothing beyond Problem 4.

**1. Dropping repeated readings.** A chain of readings is sorted. Remove repeats so each value appears once.

*Hint:* a repeat is always right next to its twin.

*Solution:* walk with `node`. While `node.next` holds the same value, unlink it, and only move on when it differs. As in Problem 2, do not move after an unlink. The first node always stays, so no stand-in is needed. $O(n)$ time, $O(1)$ space.

**2. Adding meter readings.** Two long readings are stored as chains of digits, least significant first, so 472 is 2 → 7 → 4. Return their sum as a chain the same way.

*Hint:* this is pencil-and-paper addition.

*Solution:* walk both chains together with a carry, building the result from a stand-in. At each step add the two digits, treating a finished chain as 0, plus the carry. Append the sum modulo 10 and keep the sum divided by 10 as the new carry. After both end, append a final carry if it is 1. 472 + 9,385 gives 2 → 7 → 4 plus 5 → 8 → 3 → 9, which is 7 → 5 → 8 → 9, or 9,857.

**3. Rotating a playlist.** Move the last `k` songs of a chain to the front, in order. With songs 1 to 5 and `k = 2`, the result is 4 5 1 2 3.

*Hint:* join the ends into a ring, then cut it in the right place.

*Solution:* walk to the last node, counting `n`. Reduce `k` to `k % n`; if it is 0, return the list unchanged. Point the last node at the head, walk `n − k` steps from the old last node to find the new last node, and cut after it. $O(n)$ time, $O(1)$ space. An empty chain must be sent home first, since `k % 0` is an error in Python and not a number in JavaScript.

**4. The third loaf from the end.** A bakery's queue of loaves is a chain, and the `k`-th from the end is to be taken out, in one pass. With loaves 1 to 5 and `k = 2`, loaf 4 goes.

*Hint:* to unlink a node you need the one before it.

*Solution:* put a stand-in in front and find the node that is `k + 1` from the end of the longer chain: start both walkers of Problem 4 on the stand-in, give `lead` a start of `k + 1` steps, and move both until `lead` steps off. `trail` is then the node before the one to remove. Without the stand-in, taking out the first loaf fails, because nobody stands before it. Test `k` equal to the length, which is that case, and `k` larger, which should change nothing.

**5. One more visitor.** A museum's visitor counter is a chain of digits, *most* significant first, so 1,399 is 1 → 3 → 9 → 9. Add one, without reversing the chain. A counter at 999 becomes 1,000.

*Hint:* which digits change when you add 1 to 1,399, and what do they have in common?

*Solution:* the 9s at the end turn into 0s, and the last digit that is *not* a 9 goes up by one. So walk once, remembering the last node that is not a 9, and then set everything after it to 0. A stand-in with value 0 in front covers the case of all 9s: it becomes the new first digit if it was raised. It is a small instance of a useful idea. A chain cannot be walked backwards, but while walking forwards you can remember the last place where something was true.

### Python
```python
def add_one(head):
    stand_in = Node(0, head)
    last_not_nine, digit = stand_in, head
    while digit:
        if digit.value != 9:
            last_not_nine = digit
        digit = digit.next
    last_not_nine.value += 1
    digit = last_not_nine.next
    while digit:
        digit.value = 0
        digit = digit.next
    return stand_in if stand_in.value else head
```

### JavaScript
```javascript
function addOne(head) {
  const standIn = new Node(0, head);
  let lastNotNine = standIn;
  for (let digit = head; digit; digit = digit.next) {
    if (digit.value !== 9) lastNotNine = digit;
  }
  lastNotNine.value++;
  for (let digit = lastNotNine.next; digit; digit = digit.next) digit.value = 0;
  return standIn.value ? standIn : head;
}
```

**6. Turning groups round.** Reverse each group of `k` nodes in place, leaving a final group of fewer than `k` as it is. With 1 to 7 and `k = 3`, the result is 3 2 1 6 5 4 7.

*Hint:* check that `k` nodes remain before touching anything, and use the helper from the second mock interview.

*Solution:* `join` is the node before the group. A scout walks `k` steps ahead of it; if it runs off the end, the rest stays as it is. Otherwise `turn_after` turns the group and returns its last node, which is the next `join`. Each node is scouted once and pulled once, so it is $O(n)$ time and $O(1)$ space.

### Python
```python
def reverse_groups(head, size):
    stand_in = Node(None, head)
    join = stand_in
    while size > 1:
        scout = join
        for _ in range(size):
            scout = scout.next
            if scout is None:
                return stand_in.next
        join = turn_after(join, size)
    return head
```

### JavaScript
```javascript
function reverseGroups(head, size) {
  const standIn = new Node(null, head);
  let join = standIn;
  while (size > 1) {
    let scout = join;
    for (let i = 0; i < size; i++) {
      scout = scout.next;
      if (scout === null) return standIn.next;
    }
    join = turnAfter(join, size);
  }
  return head;
}
```

If the *front* group may be the short one, so that groups are counted from the rear, count the nodes first and walk `n % k` steps before starting.

**7. Only the ones without a twin.** Again a sorted chain of readings, but now every value that occurs more than once goes entirely. From 2, 3, 3, 5, 5, 5, 8 the result is 2 → 8.

*Hint:* the first node may go, and you do not know that a value is to go until you see its second copy.

*Solution:* stand on `prev`, the last node known to stay, starting with a stand-in. Look at `first = prev.next`. Let a walker go on from `first` while the next value is the same. If the walker has not moved, `first` has no twin, and `prev` moves on to it. If it has, set `prev.next` to the node after the walker, and leave `prev` where it is, because the new `prev.next` has not been examined. $O(n)$ time, $O(1)$ space.

**8. Handing out the songbook.** Cut a chain of `n` songs into `k` consecutive pieces for `k` singers. The lengths may differ by at most one, and longer pieces come first. Eleven songs for four singers give 3, 3, 3 and 2.

*Hint:* work out all the lengths before you cut anything.

*Solution:* count `n`. The first `n % k` pieces have `n // k + 1` nodes, and the others `n // k`. For each piece, record its head, walk to its last node, save the follower, and end the piece there. If there are more singers than songs, some pieces are empty: record `None`, and do not try to walk. The cut is one write for each piece, and the save before it is what this whole chapter has been about.

**9. A ring with no beginning.** A medicine reminder keeps its times of day as minutes in a sorted *ring*: the last points to the first. You are given any one of its nodes, whichever rang last, and must insert a new time so that the ring stays sorted. For 480, 840 and 1200, given the node 840, a new time of 1380 belongs between 1200 and 480.

*Hint:* walk round and look at pairs of neighbours. In how many ways can the gap between two neighbours be the right one?

*Solution:* there are three. Either the new time lies between the two. Or the pair is the turn of the ring, where the larger value is followed by the smaller, and the new time is beyond the largest or before the smallest. Or you have come round to where you started without finding a place, which happens when all values are equal; then any place will do. Forgetting the third case gives a loop that never ends on a ring like 600, 600. An empty ring becomes one node that points to itself.

### Python
```python
def ring_insert(entry, minute):
    """Add minute to a sorted ring; entry is any of its nodes, or None. Return the new node."""
    if entry is None:
        node = Node(minute)
        node.next = node
        return node
    here = entry
    while True:
        after = here.next
        in_between = here.value <= minute <= after.value
        at_the_turn = here.value > after.value and (minute >= here.value or minute <= after.value)
        if in_between or at_the_turn or after is entry:
            here.next = Node(minute, after)
            return here.next
        here = after
```

### JavaScript
```javascript
// Add minute to a sorted ring; entry is any of its nodes, or null. Return the new node.
function ringInsert(entry, minute) {
  if (entry === null) {
    const node = new Node(minute);
    node.next = node;
    return node;
  }
  let here = entry;
  while (true) {
    const after = here.next;
    const inBetween = here.value <= minute && minute <= after.value;
    const atTheTurn = here.value > after.value && (minute >= here.value || minute <= after.value);
    if (inBetween || atTheTurn || after === entry) {
      here.next = new Node(minute, after);
      return here.next;
    }
    here = after;
  }
}
```

**10. A queue you can leave.** A helpline puts callers in a queue. Each gets a number on joining. The next caller is always the one who has waited longest, and anybody may hang up at any time. All three operations should take $O(1)$ time.

*Hint:* which two questions must be answered at once, and by which structure each?

*Solution:* the ring of Problem 17 for the order, and a map from ticket numbers to links. It is the tile cache of Problem 6 without the moving to the front. Both structures must change together, and so `answer` removes its caller by calling `hang_up`.

### Python
```python
class HelplineQueue:
    def __init__(self):
        self._line = Link()             # the ring's stand-in; the next caller is after it
        self._tickets = {}
        self._count = 0

    def join(self, caller):
        self._count += 1
        link = self._tickets[self._count] = Link((self._count, caller))
        link.put_before(self._line)
        return self._count

    def hang_up(self, ticket):
        link = self._tickets.pop(ticket, None)
        if link is None:
            return False
        link.unlink()
        return True

    def answer(self):
        link = self._line.next
        if link is self._line:
            return None
        ticket, caller = link.item
        self.hang_up(ticket)
        return caller
```

### JavaScript
```javascript
function makeHelplineQueue() {
  const line = new Link(); // the ring's stand-in; the next caller is after it
  const tickets = new Map();
  let count = 0;
  const hangUp = (ticket) => {
    const link = tickets.get(ticket);
    if (link === undefined) return false;
    tickets.delete(ticket);
    unlink(link);
    return true;
  };
  return {
    join(caller) {
      const link = new Link({ ticket: ++count, caller });
      tickets.set(count, link);
      putBefore(link, line);
      return count;
    },
    hangUp,
    answer() {
      const link = line.next;
      if (link === line) return null;
      hangUp(link.item.ticket);
      return link.item.caller;
    },
  };
}
```

*Follow-up:* "You are number 7 in the queue." A linked list cannot say this without a walk from the front, and a position changes whenever anybody ahead hangs up. If every caller should hear the number once a minute, one walk along the queue each minute tells them all, for $O(n)$ a minute. If it must be exact and instant, use a structure that counts, such as the block sums or the tree of totals in Chapter 4, Running Totals.

**11. Who washes up?** `n` friends sit round a table, numbered from 1. They count round from the first, every `step`-th person is let off and leaves, and the count goes on from the next. Who is left at the end? For 5 friends and a step of 5 it is number 2; for 11 friends it is number 8.

*Hint:* the simulation with a ring takes $n \cdot step$ moves. After the first person leaves, what does the smaller table look like?

*Solution:* like the same problem with one person fewer, seen from another chair. Number the places from 0 and let $w_i$ be the place of the last person at a table of $i$. With one person, $w_1 = 0$. At a table of $i$, the count begins `step` places further on after the first departure, so whoever has place $x$ at the table of $i - 1$ has place $(x + step) \bmod i$ at the table of $i$. So start with 0, and for `i` from 2 to `n` replace `w` by `(w + step) % i`. The answer is `w + 1`. That is $O(n)$ time, with one number and no list. If the order of leaving is wanted as well, Chapter 6 has an exercise that finds it quickly.

**12. Many chains into one.** You have 64 sorted chains of 1,000 nodes each and `merge_sorted_chains`. Compare merging them one after another into a growing result with merging them in pairs, then the results in pairs, and so on. Count a merge as the number of nodes in its result.

*Hint:* how often does a node of the first chain get handled in each case?

*Solution:* one after another, the results have 2,000, 3,000, and so on up to 64,000 nodes, which add up to 2,079,000. In pairs there are 6 rounds, since $2^6 = 64$, and each round handles every node once: 384,000. In general it is $O(nk)$ against $O(n \log k)$ for `n` nodes in `k` chains. The heap of Chapter 8 also takes $O(n \log k)$ and needs all chains at once. The bays of Problem 14 are the pairing scheme for chains that arrive one at a time.

**13. Tiles of different sizes.** The tile cache of Problem 6 has a capacity in kilobytes, and each tile has a size. What changes in `put`?

*Hint:* one new tile may push out several old ones, and one tile may be larger than the whole cache.

*Solution:* keep a running total of the sizes. A tile larger than the capacity is refused at the start; otherwise it would empty the cache and still not fit. If the key exists, subtract its old size first and take its entry out, so that the entry cannot be chosen as the oldest while room is being made for itself. Then drop from the oldest end *while* the total plus the new size exceeds the capacity, and add the tile. A single `put` may now drop many tiles. Over a long run the cost is still constant on average, since a tile can be dropped only once for each time it was put in.

**14. A sort that notices order.** `sort_chain` compares 5,052 times on 1,000 slips that are already sorted. Make it need only 999, without a separate check at the start.

*Hint:* it takes one slip at a time. What else could it take?

*Solution:* take a whole run that is already in order: keep walking while the next value is not smaller, cut after the last, and let that run be the thing that goes to bay 0. Everything else stays the same, although a bay now holds $2^i$ *runs* and not $2^i$ slips. A sorted chain is one run, found with 999 comparisons and merged with nothing. Measured on 1,000 slips: with ten random pairs swapped, 5,392 comparisons in place of 6,846; fully shuffled, though not in the same way as in Problem 14, 9,196 in place of 8,704. Looking for order costs something when there is none. Python's built-in sort looks for runs too, and brings very short ones up to a minimum length first.

**15. One number that leads both ways.** A canal has numbered locks, starting from 1. For each lock you may store a single whole number, and a boat that knows the lock it is at and the lock it came from must be able to find the next one, in either direction.

*Hint:* the exclusive or, `^`, has the property that `a ^ b ^ a` is `b`. Chapter 15, Bits and Numbers, explains why.

*Solution:* store `previous ^ next` for each lock, with 0 for "none". Coming from `previous`, compute `link ^ previous` and get `next`. Coming from the other side, the same line gives the previous lock. So one number does the work of two references, if you always know where you came from. In JavaScript, `^` works on 32-bit integers, so keep the lock numbers below $2^{31}$.

### Python
```python
def folded_links(places):
    """places in walking order; return one number per place that leads both ways."""
    link = {}
    ends = [0] + places + [0]
    for left, here, right in zip(ends, places, ends[2:]):
        link[here] = left ^ right
    return link


def walk_folded(link, first):
    before, here, walked = 0, first, []
    while here:
        walked.append(here)
        before, here = here, link[here] ^ before
    return walked
```

### JavaScript
```javascript
// places in walking order; return one number per place that leads both ways.
function foldedLinks(places) {
  const link = new Map();
  places.forEach((here, i) => link.set(here, (places[i - 1] ?? 0) ^ (places[i + 1] ?? 0)));
  return link;
}

function walkFolded(link, first) {
  let before = 0;
  let here = first;
  const walked = [];
  while (here) {
    walked.push(here);
    [before, here] = [here, link.get(here) ^ before];
  }
  return walked;
}
```

Languages with raw addresses can do this with real references. Python and JavaScript cannot, and it is rarely wise anywhere: a garbage collector does not see such a reference, a debugger cannot follow it, and a node that you hold without its neighbour is of no use, so it cannot be unlinked in $O(1)$. It is worth knowing as an answer to "can a doubly linked list manage with one reference for each node?"

**16. Two dancers change places.** Swap two links of a ring, given only references to them. They may be next to each other, in either order, or be the same link.

*Hint:* the general case has eight arrows and the neighbouring case has fewer, so a formula for one breaks the other. Avoid the distinction.

*Solution:* put a third link in the first one's place to keep it. Then move the first link to stand before the second, take the second out, and put it before the marker. Every step is a complete, legal operation on a ring, so it does not matter whether the two were neighbours. Only the case of one link swapped with itself needs a line of its own.

### Python
```python
def swap_links(a, b):
    if a is b:
        return
    marker = Link()
    marker.put_before(a)
    a.unlink()
    a.put_before(b)
    b.unlink()
    b.put_before(marker)
    marker.unlink()
```

### JavaScript
```javascript
function swapLinks(a, b) {
  if (a === b) return;
  const marker = new Link();
  putBefore(marker, a);
  unlink(a);
  putBefore(a, b);
  unlink(b);
  putBefore(b, marker);
  unlink(marker);
}
```

It makes 24 writes where eight would do. It is also the version that can be explained in one breath, and it has no case in which the neighbours are treated differently.

## Summary

A linked list trades random access for cheap splicing. Any node can be inserted or removed in $O(1)$ once you hold the right reference, but finding a position costs a walk. Ask first whether the program already has its finger on the spot. If it does not, an array is probably the better choice.

Four tools handle most problems. Save `next` before you rewire it. Put a stand-in in front so that the head is not a special case. Use two walkers, at different speeds or with a gap, to find the middle, a place from the end, a loop or a join. Pair a doubly linked list with a hash map when you need both fast lookups and an order that changes.

When more than one arrow changes, draw before and after, name every node at the end of a changed arrow, and write the arrows in any order. Check the result by its nodes and not by its values: nothing lost, nothing strange, no way back to where you have been.

The later problems add these. A chain can be its own queue, or carry its own copies. Equal lengths make merges cheap. Links can be numbers in an array, stored in slots that would otherwise be empty. If a list only ever shrinks, nothing has to be searched for, and running time backwards can turn growing into shrinking. Lists of lists follow counts that move by one, and express lanes make a sorted chain searchable. A chain that is never changed can be shared by everybody.

And a chain may be there without being called one. Whenever each thing leads to exactly one other, be it a locker key, a rule or a version's parent, the methods of this chapter apply.
