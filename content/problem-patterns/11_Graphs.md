# 11. Graphs

A graph is things and the links between them. Roads, dependencies and friendships are obvious examples. Less obvious ones are puzzles, where each position is a thing and each move is a link.

Trees, from Chapter 10, are graphs with strict rules: one root, one parent each, no loops. Drop those rules and two dangers appear. A walk can go round in circles forever, so every search must remember where it has been. And there may be many routes between two places, so "the" route becomes "the shortest" or "the cheapest". This chapter covers the handful of algorithms behind almost every graph question in an interview, through seven problems of rising difficulty.

## Name the parts first

Before choosing an algorithm, answer three questions:

1. What is a node?
2. What is a link, and does it go both ways?
3. Do links have different costs?

| Question being asked | Usual choice |
| --- | --- |
| What can I reach? How many separate groups? | Depth-first or breadth-first search |
| Fewest links between two nodes | Breadth-first search |
| Fewest links from any of several starting points | Breadth-first search started from all of them at once |
| Lowest total cost, with no negative costs | Dijkstra's algorithm |
| An order that respects dependencies | Topological sort |
| Which nodes are connected, as links are added | Union-find |

The first question is often the hard one. In a maze, a node is a square. In a puzzle with two jugs of water, a node is the pair of amounts in the jugs, and the graph is never written down at all: you work out each node's neighbours when you get there.

## Words you will need

A *node* (or vertex) is one of the things; a *link* (or edge) joins two of them. Links are *directed* if they go one way only, like a one-way street or "baking needs proving first", and *undirected* if they go both ways, like a friendship. A *weighted* graph gives each link a cost, such as minutes or pounds. A node's *neighbours* are the nodes one link away. A *path* is a sequence of links; a *cycle* is a path that returns to where it started. A *connected component* is a group of nodes that can all reach each other and nothing outside. A directed graph with no cycles is called a *DAG*, for directed acyclic graph; dependency lists that make sense are always DAGs.

Sizes are written $V$ for the number of nodes and $E$ for the number of links.

## Storing a graph

Most problems give you a list of links, and your first job is to turn it into something you can walk. The usual choice is an *adjacency list*: a map from each node to the list of its neighbours.

| Way to store it | Memory | Is A linked to B? | List A's neighbours | Good for |
| --- | --- | --- | --- | --- |
| Adjacency list | $O(V + E)$ | $O(\text{degree})$ | $O(\text{degree})$ | Almost every interview problem |
| Adjacency matrix, a $V \times V$ table of yes or no | $O(V^2)$ | $O(1)$ | $O(V)$ | Small graphs where most pairs are linked |
| Edge list | $O(E)$ | $O(E)$ | $O(E)$ | Union-find; sorting links by cost |
| Implicit: neighbours computed on demand | Nothing stored | Computed | Computed | Grids and puzzles |

The *degree* of a node is its number of links. For scale, take an illustrative bus network with 10,000 stops and 25,000 direct links. A matrix has 100 million cells, about 100 MB even at one byte each. An adjacency list holds each link twice, 50,000 entries in all. Real networks are almost always *sparse* like this, which is why the adjacency list is the default.

## Two ways to explore

Breadth-first and depth-first search are the same loop with a different container. Both keep a *frontier* of nodes found but not yet expanded, and a set of nodes already seen.

```text
frontier = [start]; seen = {start}
while frontier is not empty:
    node = take one from frontier      # front of a queue: breadth-first
                                       # top of a stack:   depth-first
    for each neighbour of node:
        if neighbour not in seen:
            add neighbour to seen and to frontier
```

The invariant for both is: *every node in `seen` has been put in the frontier exactly once, and will be expanded exactly once*. That is what makes both run in $O(V + E)$: each node is expanded once, and expanding it looks at each of its links once.

Breadth-first search, with a queue, has a second invariant: *the queue holds nodes in order of their distance from the start, and never holds more than two different distances at once*. So the first time it reaches a node, no shorter route can exist. Depth-first search, with a stack, dives down one route as far as it goes before backing up. It finds what is reachable just as well and is the natural tool for detecting cycles, but the distances it finds mean nothing.

Mark a node as seen when it joins the frontier, not when it leaves. Otherwise the same node can be added many times, once by each neighbour that finds it before it is expanded.

## Problem 1: Circles of friends

A book club has eight members, and the organiser has a list of who already knows whom. How many separate circles of friends are there, where everyone in a circle is linked to everyone else in it through some chain of friendships?

With members `Ann, Bo, Cas, Dev, Eve, Fay, Gil, Hal` and friendships `Ann–Bo, Cas–Bo, Dev–Eve, Gil–Fay, Eve–Dev`, there are 4 circles: `{Ann, Bo, Cas}`, `{Dev, Eve}`, `{Fay, Gil}` and `{Hal}` alone.

**The slow way.** Search from every member to every other: $V^2$ searches of $O(V + E)$ each.

**The insight.** Each search finds a whole circle at once. Walk through the members in order. When you meet one who has not been seen, that is a new circle: count it, and explore from that member, marking everyone reachable as seen. Later members of the same circle are skipped because they are already marked.

### Python
```python
def count_circles(people, friendships):
    neighbours = {person: [] for person in people}
    for a, b in friendships:
        neighbours[a].append(b)
        neighbours[b].append(a)
    seen = set()
    circles = 0
    for person in people:
        if person in seen:
            continue
        circles += 1
        seen.add(person)
        stack = [person]
        while stack:
            current = stack.pop()
            for friend in neighbours[current]:
                if friend not in seen:
                    seen.add(friend)
                    stack.append(friend)
    return circles
```

### JavaScript
```javascript
function countCircles(people, friendships) {
  const neighbours = new Map(people.map((person) => [person, []]));
  for (const [a, b] of friendships) {
    neighbours.get(a).push(b);
    neighbours.get(b).push(a);
  }
  const seen = new Set();
  let circles = 0;
  for (const person of people) {
    if (seen.has(person)) continue;
    circles++;
    seen.add(person);
    const stack = [person];
    while (stack.length > 0) {
      const current = stack.pop();
      for (const friend of neighbours.get(current)) {
        if (!seen.has(friend)) {
          seen.add(friend);
          stack.push(friend);
        }
      }
    }
  }
  return circles;
}
```

| Member reached in the outer loop | Already seen? | Circles | Marked by the search |
| --- | --- | --- | --- |
| Ann | no | 1 | Ann, Bo, Cas |
| Bo, Cas | yes | 1 | |
| Dev | no | 2 | Dev, Eve |
| Eve | yes | 2 | |
| Fay | no | 3 | Fay, Gil |
| Gil | yes | 3 | |
| Hal | no | 4 | Hal |

The search is depth-first, but a queue would give the same count; for "what is reachable" the order does not matter. An explicit stack avoids Python's recursion limit, which a long chain of friendships would exceed.

**Complexity.** Building the map is $O(V + E)$. Each member is pushed once and each friendship is looked at twice, once from each end: $O(V + E)$ time and $O(V + E)$ space.

**Edge cases.** The member list is needed as well as the friendships, because someone with no friends, like Hal, appears in no friendship and is still a circle of one. A friendship listed twice, here Dev–Eve and Eve–Dev, adds duplicate neighbours, which the seen set absorbs. A friendship naming someone not on the member list raises an error in this code; decide whether to reject it or add the person.

## Problem 2: A robot in the warehouse

A robot moves up, down, left or right across a warehouse floor and cannot enter shelves, marked `#`. What is the fewest moves from one square to another?

On the floor below, from the top-left square `(0, 0)` to the top-right square `(0, 3)`, the answer is 7. The direct route is blocked, so the robot goes down the left side, along the bottom and up the right.

```text
. . # .
. # . .
. . . .
```

**The slow way.** Try every route by depth-first search and keep the shortest. The number of routes grows exponentially with the floor's size, and the first route found need not be short.

**The insight.** Breadth-first search visits everything one move away, then two moves away, and so on. The first time it reaches the goal, no shorter route can exist.

### Python
```python
from collections import deque

def fewest_moves(floor, start, goal):
    queue = deque([(start, 0)])
    seen = {start}
    while queue:
        (row, col), moves = queue.popleft()
        if (row, col) == goal:
            return moves
        for r, c in ((row + 1, col), (row - 1, col), (row, col + 1), (row, col - 1)):
            if (0 <= r < len(floor) and 0 <= c < len(floor[0])
                    and floor[r][c] != "#" and (r, c) not in seen):
                seen.add((r, c))
                queue.append(((r, c), moves + 1))
    return None
```

### JavaScript
```javascript
function fewestMoves(floor, start, goal) {
  const width = floor[0].length;
  const id = ([r, c]) => r * width + c;
  const seen = new Set([id(start)]);
  let ring = [start];
  for (let moves = 0; ring.length; moves++) {
    const next = [];
    for (const [row, col] of ring) {
      if (row === goal[0] && col === goal[1]) return moves;
      for (const [r, c] of [[row + 1, col], [row - 1, col], [row, col + 1], [row, col - 1]]) {
        if (r < 0 || c < 0 || r >= floor.length || c >= width) continue;
        if (floor[r][c] === "#" || seen.has(id([r, c]))) continue;
        seen.add(id([r, c]));
        next.push([r, c]);
      }
    }
    ring = next;
  }
  return null;
}
```

The two versions show the two common ways to track distance. Python stores the move count with each square in the queue. JavaScript processes the frontier one *ring* at a time, so the ring number is the distance. JavaScript also turns each square into a single number, `row * width + col`, because a `Set` of arrays compares arrays by identity, not by contents, and would never find a square twice.

![The warehouse floor with each open square labelled by its distance from the start](11-floor-rings.svg)
<p align="center">Figure 1: Each number is the ring in which breadth-first search first reaches that square</p>

| Moves | Squares first reached |
| --- | --- |
| 0 | (0, 0) |
| 1 | (1, 0), (0, 1) |
| 2 | (2, 0) |
| 3 | (2, 1) |
| 4 | (2, 2) |
| 5 | (1, 2), (2, 3) |
| 6 | (1, 3) |
| 7 | (0, 3), the goal |

**Complexity.** Each open square is queued once and checks four neighbours: $O(R \cdot C)$ time and space for a floor of $R$ rows and $C$ columns.

**Edge cases.** If the goal is walled off, the queue empties and the answer is nothing. If the start is the goal, the answer is 0. Neither version checks whether the start is a shelf. In Python, pass squares as tuples: a list cannot go in a set. To return the route, not just its length, store each square's predecessor in a map when it is first seen, then follow predecessors back from the goal.

## Problem 3: Several robots at once

The warehouse now has several robots, marked `R`, which all start moving at the same moment. How many moves pass before every open square has been visited by at least one robot? If some open square can never be reached, say so.

```text
R . . #
. # . .
. . . R
```

With robots in two opposite corners, every open square is reached within 2 moves. A single robot in the top-left corner would need 5.

**The slow way.** Run a separate breadth-first search from each robot, record each square's distance to its nearest robot, and take the largest of those. With $k$ robots that is $k$ full searches, $O(k \cdot R \cdot C)$.

**The insight.** Start one search with *all* the robots in the queue at distance 0. Ring 1 is then every square one move from some robot, ring 2 every square two moves from the nearest robot, and so on. It is as if an imaginary square were linked to every robot, and the search started there. One search, however many robots.

### Python
```python
def robots_cover_floor(floor):
    rows = len(floor)
    cols = len(floor[0]) if rows else 0
    queue = deque()
    seen = set()
    still_open = 0
    for r in range(rows):
        for c in range(cols):
            if floor[r][c] == "R":
                queue.append((r, c))
                seen.add((r, c))
            elif floor[r][c] == ".":
                still_open += 1
    minutes = 0
    while queue and still_open:
        minutes += 1
        for _ in range(len(queue)):
            row, col = queue.popleft()
            for r, c in ((row + 1, col), (row - 1, col), (row, col + 1), (row, col - 1)):
                if 0 <= r < rows and 0 <= c < cols and floor[r][c] == "." and (r, c) not in seen:
                    seen.add((r, c))
                    still_open -= 1
                    queue.append((r, c))
    return minutes if still_open == 0 else None
```

### JavaScript
```javascript
function robotsCoverFloor(floor) {
  const rows = floor.length;
  const cols = rows ? floor[0].length : 0;
  const seen = new Set();
  let ring = [];
  let stillOpen = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (floor[r][c] === "R") {
        ring.push([r, c]);
        seen.add(r * cols + c);
      } else if (floor[r][c] === ".") stillOpen++;
    }
  }
  let minutes = 0;
  while (ring.length > 0 && stillOpen > 0) {
    minutes++;
    const next = [];
    for (const [row, col] of ring) {
      for (const [r, c] of [[row + 1, col], [row - 1, col], [row, col + 1], [row, col - 1]]) {
        if (r < 0 || c < 0 || r >= rows || c >= cols || floor[r][c] !== ".") continue;
        if (seen.has(r * cols + c)) continue;
        seen.add(r * cols + c);
        stillOpen--;
        next.push([r, c]);
      }
    }
    ring = next;
  }
  return stillOpen === 0 ? minutes : null;
}
```

| Ring | Squares first reached | Still open afterwards |
| --- | --- | --- |
| 0 | the robots at (0, 0) and (2, 3) | 8 |
| 1 | (1, 0), (0, 1), (1, 3), (2, 2) | 4 |
| 2 | (2, 0), (0, 2), (1, 2), (2, 1) | 0 |

The counter `still_open` is what lets the loop stop the moment the last square is reached, instead of running one more empty ring and then subtracting one.

**Complexity.** One search: $O(R \cdot C)$ time and space, whatever the number of robots.

**Edge cases.** A floor with no open squares needs 0 moves. A floor with open squares but no robots gives nothing, as does an open square sealed off by shelves.

## Problem 4: Measuring with two jugs

A café makes cold brew in batches and needs exactly 6 litres of water. It has a 5-litre jug and an 8-litre jug with no markings, and a tap. Each move is one of: fill a jug to the top, empty a jug, or pour one jug into the other until the first is empty or the second is full. What is the fewest moves until one jug holds exactly the target?

For jugs of 5 and 8 litres and a target of 6, the answer is 6 moves: fill the 8, pour it into the 5 (leaving 3), empty the 5, pour the 3 into the 5, fill the 8, and top up the 5 from it, which takes exactly 2 litres and leaves 6.

**The slow way.** Guess sequences of moves. Without a plan, it is easy to go round in circles, filling and emptying the same jug forever.

**The insight.** This is a graph that is never written down. A node is a *state*, the pair `(small jug, large jug)`, and each move is a link to another state. There are at most $6 \times 9 = 54$ states, so breadth-first search from `(0, 0)` is cheap, and its first arrival at a state with 6 litres in either jug is the fewest moves. The seen set is what stops the circles.

### Python
```python
def fewest_pours(small, large, target):
    seen = {(0, 0)}
    ring = [(0, 0)]
    moves = 0
    while ring:
        next_ring = []
        for a, b in ring:
            if a == target or b == target:
                return moves
            into_large = min(a, large - b)
            into_small = min(b, small - a)
            for state in ((small, b), (a, large), (0, b), (a, 0),
                          (a - into_large, b + into_large), (a + into_small, b - into_small)):
                if state not in seen:
                    seen.add(state)
                    next_ring.append(state)
        ring = next_ring
        moves += 1
    return None
```

### JavaScript
```javascript
function fewestPours(small, large, target) {
  const seen = new Set(["0,0"]);
  let ring = [[0, 0]];
  for (let moves = 0; ring.length > 0; moves++) {
    const next = [];
    for (const [a, b] of ring) {
      if (a === target || b === target) return moves;
      const intoLarge = Math.min(a, large - b);
      const intoSmall = Math.min(b, small - a);
      const states = [[small, b], [a, large], [0, b], [a, 0],
        [a - intoLarge, b + intoLarge], [a + intoSmall, b - intoSmall]];
      for (const [x, y] of states) {
        const key = `${x},${y}`;
        if (!seen.has(key)) {
          seen.add(key);
          next.push([x, y]);
        }
      }
    }
    ring = next;
  }
  return null;
}
```

The pour amounts are the only subtle part. Pouring the small jug into the large one moves `min(a, large - b)` litres: everything in the small jug, or just enough to fill the large one, whichever is less.

| Moves | New states first reached |
| --- | --- |
| 0 | (0, 0) |
| 1 | (0, 8), (5, 0) |
| 2 | (5, 3), (5, 8), (0, 5) |
| 3 | (0, 3), (5, 5) |
| 4 | (3, 0), (2, 8) |
| 5 | (3, 8), (2, 0) |
| 6 | (5, 6) and (0, 2): 6 litres in the large jug |

Only 14 of the 54 possible states lie within 6 moves of the start. Following each state back to the one that first reached it gives the route described above.

**Complexity.** $O(S)$ for $S = (\text{small} + 1)(\text{large} + 1)$ states, each with six moves.

**Edge cases.** A target of 0 needs 0 moves; a target larger than both jugs is impossible. Less obviously, with jugs of 4 and 6 litres a target of 3 is impossible too: every amount you can make is a multiple of 2. The search discovers this by itself when its frontier runs dry.

## Problem 5: Putting work in order

Build steps depend on other steps. Find an order that works, or report that there is none.

A bakery's morning has six steps. Proving dough needs mixed dough; baking bread needs proved dough and a hot oven; glazing buns needs baked bread and glaze. The question is a *topological order*: a list of all the steps in which every step comes after everything it needs.

**The slow way.** Try orders until one works: up to $n!$ of them, 720 for six steps and 3.6 million for ten.

**The insight.** Start with the steps that depend on nothing. Finishing one may free others. If the queue runs dry while steps remain, those steps are stuck waiting on a circle of dependencies. For each step keep a count of the unfinished steps it still waits for, called its *in-degree*; a step is ready when its count reaches 0.

### Python
```python
from collections import deque

def build_order(needs):
    blocked_by = {step: len(before) for step, before in needs.items()}
    unlocks = {step: [] for step in needs}
    for step, before in needs.items():
        for other in before:
            unlocks[other].append(step)
    ready = deque(step for step, count in blocked_by.items() if count == 0)
    order = []
    while ready:
        step = ready.popleft()
        order.append(step)
        for later in unlocks[step]:
            blocked_by[later] -= 1
            if blocked_by[later] == 0:
                ready.append(later)
    return order if len(order) == len(needs) else None
```

### JavaScript
```javascript
function buildOrder(needs) {
  const steps = Object.keys(needs);
  const blockedBy = new Map(steps.map((s) => [s, needs[s].length]));
  const unlocks = new Map(steps.map((s) => [s, []]));
  for (const step of steps) for (const other of needs[step]) unlocks.get(other).push(step);
  const order = steps.filter((s) => blockedBy.get(s) === 0);
  for (const step of order) {
    for (const later of unlocks.get(step)) {
      blockedBy.set(later, blockedBy.get(later) - 1);
      if (blockedBy.get(later) === 0) order.push(later);
    }
  }
  return order.length === steps.length ? order : null;
}
```

![The bakery's six steps with arrows from each step to the steps it unlocks](11-bakery-order.svg)
<p align="center">Figure 2: Each step shows how many steps it waits for; the circled numbers give the order found</p>

The JavaScript version uses `order` itself as the queue: a `for...of` loop over an array also visits items pushed during the loop. Here is the trace for the bakery, listed in the order the steps were written.

| Taken | Counts that fall | Newly ready | Order so far |
| --- | --- | --- | --- |
| (start) | | light oven, mix dough, make glaze | |
| light oven | bake bread 2 → 1 | | light oven |
| mix dough | proof dough 1 → 0 | proof dough | + mix dough |
| make glaze | glaze buns 2 → 1 | | + make glaze |
| proof dough | bake bread 1 → 0 | bake bread | + proof dough |
| bake bread | glaze buns 1 → 0 | glaze buns | + bake bread |
| glaze buns | | | + glaze buns |

If mixing the dough somehow needed the glazed buns, four steps would wait on each other in a circle, no count among them would ever reach 0, and the function would return nothing after placing only `light oven` and `make glaze`.

**Finding the circle.** "No order exists" is a poor error message. To name the circle, use depth-first search with three states per step: *new*, *open* (on the current path) and *done*. Meeting an *open* step again means the path has looped back on itself, and the path from that step onwards is the circle.

### Python
```python
def dependency_loop(needs):
    state = {step: "new" for step in needs}
    path = []

    def visit(step):
        state[step] = "open"
        path.append(step)
        for before in needs[step]:
            if state[before] == "open":
                return path[path.index(before):] + [before]
            if state[before] == "new":
                loop = visit(before)
                if loop:
                    return loop
        path.pop()
        state[step] = "done"
        return None

    for step in needs:
        if state[step] == "new":
            loop = visit(step)
            if loop:
                return loop
    return None
```

### JavaScript
```javascript
function dependencyLoop(needs) {
  const state = new Map(Object.keys(needs).map((step) => [step, "new"]));
  const path = [];
  const visit = (step) => {
    state.set(step, "open");
    path.push(step);
    for (const before of needs[step]) {
      if (state.get(before) === "open") return [...path.slice(path.indexOf(before)), before];
      if (state.get(before) === "new") {
        const loop = visit(before);
        if (loop) return loop;
      }
    }
    path.pop();
    state.set(step, "done");
    return null;
  };
  for (const step of Object.keys(needs)) {
    if (state.get(step) === "new") {
      const loop = visit(step);
      if (loop) return loop;
    }
  }
  return null;
}
```

With the broken bakery it returns `mix dough, glaze buns, bake bread, proof dough, mix dough`: each step needs the one after it. Two states are not enough. A step that is *done* may be reached again by another route, as `light oven` could be, and that is not a circle; only a step still on the current path is.

**Complexity.** Both functions are $O(V + E)$: each step is handled once and each dependency once.

**Edge cases.** Every step named in a `needs` list must also be a key, even if it needs nothing; otherwise `unlocks[other]` fails. A step listed as needing itself is a circle of one, which both functions catch. When several steps are ready at once, the order among them is the order they became ready; if you need, say, alphabetical order, use a heap instead of a queue, from Chapter 8, Heaps.

## Problem 6: Cables between villages

A broadband company joins six villages, numbered 0 to 5, by laying cables one at a time. After each cable, the planners want to know how many separate networks there are. A cable that joins two villages already connected is wasted, and they want to see that too.

With cables `0–1, 2–3, 1–2, 0–3, 4–5, 3–4`, the counts after each cable are `5, 4, 3, 3, 2, 1`. The fourth cable is wasted, because 0 and 3 were already connected through 1 and 2.

**The slow way.** After each cable, count components with a fresh search as in Problem 1: $O(E \cdot (V + E))$ for $E$ cables.

**The insight.** Give each network a *representative*, one village that speaks for it. Store, for each village, a `parent` pointer; following pointers upwards always ends at the representative, whose parent is itself. Two villages are connected exactly when they lead to the same representative. Laying a cable between two networks just points one representative at the other. This structure is called *union-find*, or a disjoint-set forest.

Two small habits keep the chains of pointers short. *Union by size*: point the smaller network's representative at the larger one, so a village's chain grows only when its network at least doubles. *Path halving*: while walking up, point each village at its grandparent. Together they make each operation take, in practice, constant time.

### Python
```python
def networks_after_each(villages, cables):
    parent = list(range(villages))
    size = [1] * villages
    networks = villages
    counts = []

    def find(v):
        while parent[v] != v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    for a, b in cables:
        root_a, root_b = find(a), find(b)
        if root_a != root_b:
            if size[root_a] < size[root_b]:
                root_a, root_b = root_b, root_a
            parent[root_b] = root_a
            size[root_a] += size[root_b]
            networks -= 1
        counts.append(networks)
    return counts
```

### JavaScript
```javascript
function networksAfterEach(villages, cables) {
  const parent = Array.from({ length: villages }, (_, v) => v);
  const size = new Array(villages).fill(1);
  let networks = villages;
  const counts = [];
  const find = (v) => {
    while (parent[v] !== v) {
      parent[v] = parent[parent[v]];
      v = parent[v];
    }
    return v;
  };
  for (const [a, b] of cables) {
    let rootA = find(a);
    let rootB = find(b);
    if (rootA !== rootB) {
      if (size[rootA] < size[rootB]) [rootA, rootB] = [rootB, rootA];
      parent[rootB] = rootA;
      size[rootA] += size[rootB];
      networks--;
    }
    counts.push(networks);
  }
  return counts;
}
```

| Cable | Representatives found | Action | `parent` afterwards | Networks |
| --- | --- | --- | --- | --- |
| (start) | | | 0 1 2 3 4 5 | 6 |
| 0–1 | 0 and 1 | point 1 at 0 | 0 0 2 3 4 5 | 5 |
| 2–3 | 2 and 3 | point 3 at 2 | 0 0 2 2 4 5 | 4 |
| 1–2 | 0 and 2, equal sizes | point 2 at 0 | 0 0 0 2 4 5 | 3 |
| 0–3 | 0 and 0 | wasted; halving points 3 at 0 | 0 0 0 0 4 5 | 3 |
| 4–5 | 4 and 5 | point 5 at 4 | 0 0 0 0 4 4 | 2 |
| 3–4 | 0 (size 4) and 4 (size 2) | point 4 at 0 | 0 0 0 0 0 4 | 1 |

![Union-find pointers before and after the last cable](11-union-forest.svg)
<p align="center">Figure 3: The smaller network's representative, 4, is pointed at the larger one's, 0</p>

Look at the fourth row: finding the representative of 3 walked `3 → 2 → 0` and, on the way, pointed 3 straight at 0. The next search from 3 takes one step. Village 5 still points at 4 after the last cable; it will be shortened the first time someone asks about it.

**Complexity.** With both habits, a sequence of $m$ operations on $n$ villages takes $O(m \cdot \alpha(n))$ time, where $\alpha$ is the inverse Ackermann function, a number that is at most 4 for any $n$ that fits in the universe. In practice, constant time per cable. Space is $O(n)$.

**Edge cases.** A cable from a village to itself is wasted and changes nothing. Union-find cannot remove a cable once laid, and it answers "are these connected?" but not "by which route?"; for a route you need a search.

## Problem 7: The quickest ride

A cycle courier knows how many minutes each one-way street takes between drop points. What is the quickest time from the depot to the station?

| From | To | Minutes |
| --- | --- | --- |
| Depot | Station | 30 |
| Depot | Bridge | 7 |
| Depot | Park | 4 |
| Park | Bridge | 2 |
| Bridge | Market | 6 |
| Market | Station | 9 |
| Park | School | 12 |
| Bridge | School | 9 |
| School | Station | 5 |

The direct street takes 30 minutes. The quickest ride takes 20: Depot, Park, Bridge, School, Station, four streets instead of one.

**The slow way.** Breadth-first search finds the fewest *streets*, which here is the 30-minute direct ride, so it answers the wrong question. Trying every route is exponential.

**The insight.** Dijkstra's algorithm is breadth-first search with the queue replaced by a *priority queue*, a heap from Chapter 8, Heaps, that always hands out the place with the smallest known time. When a place comes out of the heap for the first time, its time is final: every other route to it would have to leave from a place still in the heap, which already costs at least as much, and no street has negative minutes to bring the total back down. That argument is the algorithm's invariant, and it is also why negative costs break it.

When a quicker way to a place is found, the code pushes a new entry rather than updating the old one, which a simple heap cannot do. The old entry stays in the heap and is skipped when it comes out, because its time is worse than the best recorded. These are called *stale* entries.

### Python
```python
import heapq


def quickest_ride(roads, start, finish):
    leaving = {}
    for here, there, minutes in roads:
        leaving.setdefault(here, []).append((there, minutes))
    best = {start: 0}
    waiting = [(0, start)]
    while waiting:
        time, place = heapq.heappop(waiting)
        if place == finish:
            return time
        if time > best[place]:
            continue  # stale: a quicker way here was found later
        for there, minutes in leaving.get(place, []):
            arrival = time + minutes
            if there not in best or arrival < best[there]:
                best[there] = arrival
                heapq.heappush(waiting, (arrival, there))
    return None
```

### JavaScript
```javascript
function quickestRide(roads, start, finish) {
  const leaving = new Map();
  for (const [here, there, minutes] of roads) {
    if (!leaving.has(here)) leaving.set(here, []);
    leaving.get(here).push([there, minutes]);
  }
  const best = new Map([[start, 0]]);
  const heap = [[0, start]];
  const push = (item) => {
    heap.push(item);
    let i = heap.length - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= heap[i][0]) break;
      [heap[up], heap[i]] = [heap[i], heap[up]];
      i = up;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const left = 2 * i + 1;
        const right = left + 1;
        let small = i;
        if (left < heap.length && heap[left][0] < heap[small][0]) small = left;
        if (right < heap.length && heap[right][0] < heap[small][0]) small = right;
        if (small === i) break;
        [heap[small], heap[i]] = [heap[i], heap[small]];
        i = small;
      }
    }
    return top;
  };
  while (heap.length > 0) {
    const [time, place] = pop();
    if (place === finish) return time;
    if (time > best.get(place)) continue; // stale: a quicker way here was found later
    for (const [there, minutes] of leaving.get(place) ?? []) {
      const arrival = time + minutes;
      if (!best.has(there) || arrival < best.get(there)) {
        best.set(there, arrival);
        push([arrival, there]);
      }
    }
  }
  return null;
}
```

JavaScript has no built-in heap, so the function carries a small one: `push` lets a new entry rise while it is smaller than its parent, and `pop` moves the last entry to the top and lets it sink.

![The courier's map with the 20-minute route highlighted](11-quickest-ride.svg)
<p align="center">Figure 4: The quickest ride uses four streets; the direct street takes 30 minutes</p>

| Taken from the heap | Final? | Times improved | Heap afterwards |
| --- | --- | --- | --- |
| Depot 0 | yes | Station 30, Bridge 7, Park 4 | Park 4, Bridge 7, Station 30 |
| Park 4 | yes | Bridge 6, School 16 | Bridge 6, Bridge 7, School 16, Station 30 |
| Bridge 6 | yes | Market 12, School 15 | Bridge 7, Market 12, School 15, School 16, Station 30 |
| Bridge 7 | stale, skipped | | Market 12, School 15, School 16, Station 30 |
| Market 12 | yes | Station 21 | School 15, School 16, Station 21, Station 30 |
| School 15 | yes | Station 20 | School 16, Station 20, Station 21, Station 30 |
| School 16 | stale, skipped | | Station 20, Station 21, Station 30 |
| Station 20 | the finish | | |

**Complexity.** Each street can push one entry, so the heap holds at most $E + 1$ entries, and each push or pop costs $O(\log E)$: $O(E \log E)$ time, often written $O(E \log V)$, and $O(V + E)$ space. Stopping at the finish, as here, can save a lot on a big map when the finish is near.

**Edge cases.** If the finish cannot be reached, the heap empties and the answer is nothing. If the start is the finish, the answer is 0. In Python, two entries with equal times compare their places next, so places must be comparable: all strings or all numbers.

**Why negative costs break it.** Take streets A to B costing 2, A to C costing 3, and C to B costing -2, perhaps a refund. Dijkstra takes B out of the heap at time 2 and declares it final, but the route through C costs $3 - 2 = 1$. The function above returns 2. With negative costs use the Bellman-Ford algorithm, which relaxes every link $V - 1$ times for $O(V \cdot E)$, and can also detect a cycle whose total cost is negative.

## Variations

**Two teams with no rivals together.** Can a class be split into two teams so that no two rivals are on the same team? Colour nodes with breadth-first search, giving each neighbour the opposite colour; the answer is no exactly when some link joins two nodes of the same colour. Graphs that pass are called *bipartite*.

**Costs of only 0 or 1.** When each link is either free or costs 1, such as a grid where moving along a corridor is free and opening a door costs 1, use a double-ended queue: put free neighbours at the front and costly ones at the back. This "0-1 breadth-first search" gives the same answers as Dijkstra in $O(V + E)$.

## Common slips

- Marking nodes as seen when they leave the queue instead of when they join it, so nodes are queued many times.
- Using depth-first search for "fewest moves". It finds *a* route, not the shortest.
- Using breadth-first search when links have different costs. It counts links, not minutes.
- Forgetting nodes with no links, such as Hal in Problem 1, because they appear in no link.
- Putting arrays or tuples into a JavaScript `Set` and expecting it to compare their contents. Turn them into numbers or strings.
- Treating a *done* step as a circle in a directed graph. Only a step still on the current path is.
- Applying Dijkstra's algorithm to a graph with negative costs.

## Explaining it in an interview

Start by naming the parts aloud: "Each square is a node, each step is a link, links go both ways and all cost the same." That sentence picks the algorithm, and shows you chose rather than guessed.

Then state why the algorithm is correct in one line. For breadth-first search: "It explores in rings of increasing distance, so the first time it reaches the goal is the shortest." For Dijkstra: "Costs are not negative, so the closest place in the heap can never be improved by a detour." For topological sort: "A step is ready once everything it needs is done; if steps remain when nothing is ready, they form a circle."

Give the cost as $O(V + E)$, saying what $V$ and $E$ are here; for a grid that is $O(R \cdot C)$. Mention where you mark nodes as seen, because interviewers watch for that bug.

### Follow-up questions

**How would you return the route, not just its length?** Keep a map from each node to the node it was first reached from. When the goal is reached, follow the map back to the start and reverse the list. It costs $O(V)$ more space.

**The graph has a billion nodes. What now?** For a single route, run breadth-first search from both ends and stop when the frontiers meet: with 10 neighbours per node and an answer 6 links away, that explores about $2 \times 10^3$ nodes instead of $10^6$. With costs, use A*, which is Dijkstra with an estimate of the remaining distance added to each priority. For connectivity across a stream of links, union-find needs only one pointer per node.

**Can union-find replace a search for Problem 1?** Yes. Union every friendship and count the representatives. It is just as fast, and better when friendships arrive one at a time. A search is better if you also need the members of each circle in order.

## Try it

1. **Islands of shelving.** Count the separate blocks of `#` on a warehouse floor, where touching up, down, left or right joins them.

   *Hint:* Problem 1 on a grid.

   *Solution:* scan every square; when you meet a `#` not yet seen, count a new block and flood out from it with a stack, marking every `#` reachable in four directions. Each square is visited once: $O(R \cdot C)$. For the floor in Problem 2 the answer is 2, because its two shelves touch only diagonally.

2. **A course plan.** Given courses and their prerequisites, return whether a student can finish them all.

   *Hint:* Problem 5, and you only need the count.

   *Solution:* run `build_order` and check whether it returns an order. Equivalently, count steps taken from the ready queue and compare with the number of courses.

3. **The cheapest way to wire every village.** Each possible cable has a price. Connect all villages at the lowest total cost.

   *Hint:* sort cables by price and use Problem 6.

   *Solution:* go through cables from cheapest to dearest and lay each one that joins two different networks, skipping the wasted ones. This is Kruskal's algorithm. It is correct because the cheapest cable crossing any split of the villages into two groups is always safe to lay. $O(E \log E)$ for the sort.

4. **Fewest bus changes.** Each bus route visits a list of stops. Find the fewest buses needed to get from one stop to another.

   *Hint:* decide what a node is.

   *Solution:* make each *route* a node, linked to every other route it shares a stop with, and run breadth-first search starting from all routes through the first stop, as in Problem 3. The answer is the ring number, plus one, of the first route that visits the destination.

## Summary

Every graph problem starts by naming the nodes, the links, their direction and their costs. From there the choice is short. Breadth-first search, with a queue, gives fewest links, and started from several places at once it gives the distance to the nearest of them. Depth-first search, with a stack, finds what is reachable and, with three states, finds circles. Topological sort orders dependencies by counting what each step still waits for. Union-find answers "connected yet?" as links arrive. Dijkstra's algorithm gives the lowest total cost when no cost is negative.

When the graph is not written down, as in the jug puzzle, a node is a state and its neighbours are computed when needed. In every search, mark what you have seen when it joins the frontier. Most of these algorithms run in $O(V + E)$; Dijkstra's adds a logarithm for the heap.
