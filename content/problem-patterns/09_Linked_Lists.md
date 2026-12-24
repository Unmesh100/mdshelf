# 09. Linked Lists

In a linked list each item knows only where the next one is. Inserting in the middle is cheap, but there is no way to jump to an item or step backwards. Most linked list problems test whether you can work within those limits without losing your place.

Each item lives in a *node*, which holds a value and a reference to the next node, called `next`. The last node's `next` is empty: `None` in Python, `null` in JavaScript. The list is known by its first node, the *head*. Nothing else ties the nodes together, so if you lose the reference to a node, everything after it is lost too.

This chapter sets out what a linked list costs and the four tools that solve nearly every problem on one. It then works through six problems: reversing a list, removing items, merging, finding a place without counting, finding where a loop begins, and a cache that forgets its oldest entry. It ends with slips, follow-ups and exercises.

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
| Search by value | $O(n)$ | $O(n)$ | $O(n)$ |
| Extra memory per item | none | one reference | two references |

A *doubly linked list* gives each node a `prev` reference as well, so it can step backwards and unlink itself. Problem 6 needs one.

In Python and JavaScript, linked lists are mostly an interview device. Arrays are faster in practice, because their items sit together in memory and the processor reads neighbouring items cheaply, and each node object costs many times the memory of an array slot. Linked lists earn their place where something must be spliced in or out in $O(1)$ given a reference to it: caches, schedulers that move tasks between queues, and memory allocators that keep free blocks in a chain.

This chapter's code uses one node class in each language, plus two helpers that build a list from an array and read one back, for examples and tests.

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
class Node {
  constructor(value, next = null) {
    this.value = value;
    this.next = next;
  }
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

This merge is the heart of *merge sort* on linked lists: split the list at its middle, which Problem 4 finds, sort each half, then merge. It runs in $O(n \log n)$ and suits linked lists well, because it never needs to jump to an index. To merge many sorted chains at once, use a heap of their fronts, as in Chapter 8, Heaps.

## Problem 4: Finding a place without counting

A heritage train is a linked list of carriages from the front. The quiet carriage is always third from the rear, and the buffet car is in the middle. Find each in one pass, without counting the carriages first.

With carriages 1 to 7, the quiet carriage, 3 from the rear, is carriage 5, and the middle is carriage 4. With 8 carriages, the middle is carriage 5, the second of the two middle ones.

**The slow way.** Count the carriages, then walk again to position `n − k`, or `n / 2`. That is two passes, and it is honestly fine: both versions take about $2n$ steps. The one-pass version matters when the list can only be walked once, such as a stream, or when the interviewer asks for it, which is often.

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

**Detecting the loop.** Does a list ever loop back on itself? You could store every node you visit, but there is a way that needs no memory. Send two walkers along the list, one taking single steps and the other taking double steps.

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

**Shortcuts.** Python's `collections.OrderedDict` has `move_to_end` and `popitem(last=False)`, and a JavaScript `Map` remembers insertion order, so deleting a key and setting it again moves it to the newest end, while `map.keys().next().value` is the oldest. Both give a short LRU cache. Mention them; interviewers usually still want the linked list, because it is what those shortcuts do inside.

## Common slips

- **Losing the rest of the list.** Overwriting `node.next` before saving it. Save first, always.
- **Leaving a loop behind.** After reversing, the old head must point to nothing. After unlinking, nothing kept should still point to a removed node.
- **Moving on after a removal.** In Problem 2, `prev` must stay put, or the node after a removed one is never checked.
- **Reading through `None`.** `fast.next.next` fails if `fast` is `None`. Check `fast` and `fast.next`, in that order, in the loop condition.
- **Comparing values instead of nodes.** In loop detection, two nodes with the same value are not the same node. Use `is` in Python and `===` in JavaScript.
- **Returning the old head.** After removals or a merge built on a stand-in, the answer is `stand_in.next`, not `head`.
- **Forgetting the map in an LRU cache.** Evicting a node from the list but not its key from the map leaves a key that points at a node outside the list.

## Explaining it in an interview

Draw the boxes and arrows, and name every variable on the drawing. Then state the invariant in one sentence, such as "`before` is the reversed part and `head` is the untouched part", and show one step: which arrow changes and why the saved reference keeps the rest reachable.

Test aloud on the three lists that break most code: an empty list, a single node, and two nodes. For two-walker problems, also try an even and an odd length. Finally, give the costs: one pass, constant extra space, and say why the space is constant: a fixed number of references, whatever the length.

### Follow-up questions

**Why does the fast walker move two steps and not three?** Three would still find the loop: both walkers start at the head, so once the slow one has walked a whole number of laps and is inside the loop, the fast one is exactly that many laps further on, on the same node. What breaks is finding the start. With speed two, the slow walker's step count at the meeting is a whole number of laps, which the proof needs. With speed three, only twice the count is. On a loop of even length the second phase can then stop on the wrong clue, or never stop at all. Speed two is also the least work per turn.

**How would you delete a node when you are given only that node, not the head?** Copy the next node's value into it and unlink the next node. It fails for the last node, which has no next to copy, and it breaks anyone holding a reference to the next node, so say so.

**Can you find where two lists join, if they do?** Walk both with a reference each; when one reaches its end, restart it at the *other* list's head. Each walks the length of both lists, so they meet at the join, or both reach the end together if there is none. It is $O(m + n)$ with $O(1)$ space.

**How would you make the tile cache safe for several threads?** Put one lock around `get` and `put`. Even `get` changes the list, so readers need the lock too. Under heavy use, split the cache into several shards by key, each with its own lock and its own share of the capacity.

**What does the recursive reverse cost?** $O(n)$ time but also $O(n)$ space on the call stack, and it fails on long lists in Python. The loop is $O(1)$ space.

## Try it

1. **A train with a symmetric livery.** A heritage railway paints its carriages so that the colours read the same from either end. Check whether a chain of colours does, using constant extra space, and leave the chain as you found it.

   *Hint:* find the middle, reverse one half, compare, then put it back.

   *Solution:* find the end of the first half with `slow` and `fast` walkers, using the first-middle loop from Problem 4. Reverse the list after it with `reverse`, then walk the first half and the reversed second half together, comparing values; the second half is never longer. Finally, reverse the second half again and reattach it. Red → cream → green → cream → red reads the same; red → cream → green → red does not. It is $O(n)$ time and $O(1)$ space. While the check runs, the list is in pieces, so another thread must not read it.

2. **Reversing in groups.** Reverse each group of `k` carriages in place, leaving a final group of fewer than `k` as it is. With 1 to 7 and `k = 3`, the result is 3 2 1 6 5 4 7.

   *Hint:* check that `k` nodes remain, reverse exactly those, and join each group's new tail to whatever follows.

   *Solution:* keep a stand-in and a reference `join` to the node before the current group. Walk `k` steps to confirm the group is complete; if not, stop. Reverse the `k` nodes with the loop from Problem 1, stopping after `k` steps. The group's old first node is now its last: point it at the node after the group, point `join.next` at the group's new first node, and move `join` to the old first node. $O(n)$ time, $O(1)$ space.

3. **Adding meter readings.** Two long readings are stored as chains of digits, least significant first, so 472 is 2 → 7 → 4. Return their sum as a chain the same way.

   *Hint:* this is pencil-and-paper addition.

   *Solution:* walk both chains together with a carry, building the result from a stand-in. At each step add the two digits, treating a finished chain as 0, plus the carry; append the sum modulo 10 and keep the sum divided by 10 as the new carry. After both end, append a final carry if it is 1. 472 + 9,385 gives 2 → 7 → 4 plus 5 → 8 → 3 → 9, which is 7 → 5 → 8 → 9, or 9,857.

4. **Rotating a playlist.** Move the last `k` songs of a chain to the front, in order. With songs 1 to 5 and `k = 2`, the result is 4 5 1 2 3.

   *Hint:* join the ends into a ring, then cut it in the right place.

   *Solution:* walk to the last node, counting `n`. Reduce `k` to `k % n`; if it is 0, return the list unchanged. Point the last node at the head, walk `n − k` steps from the old last node to find the new last node, and cut after it. $O(n)$ time, $O(1)$ space.

5. **Dropping repeated readings.** A chain of readings is sorted. Remove repeats so each value appears once.

   *Hint:* a repeat is always right next to its twin.

   *Solution:* walk with `node`; while `node.next` holds the same value, unlink it, and only move on when it differs. Like Problem 2, do not move after an unlink. $O(n)$ time, $O(1)$ space.

## Summary

A linked list trades random access for cheap splicing: any node can be inserted or removed in $O(1)$ once you hold the right reference, but finding a position costs a walk. Four tools handle almost every problem. Save `next` before you rewire it. Put a stand-in node in front so the head is not a special case. Use two walkers, at different speeds or with a gap, to find the middle, a position from the end or a loop. And pair a doubly linked list with a hash map when you need both fast lookups and an order you can change.

The skill is bookkeeping. Before each step, be able to say what every variable points to; test on empty, single-node and two-node lists; and compare nodes, not values, whenever identity matters.
