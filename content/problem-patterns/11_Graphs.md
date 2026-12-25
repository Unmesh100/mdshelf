# 11. Graphs

A graph is things and the links between them. Roads, dependencies and friendships are obvious examples. Less obvious ones are puzzles, where each position is a thing and each move is a link.

Trees, from Chapter 10, are graphs with strict rules: one root, one parent each, no loops. Drop those rules and two dangers appear. A walk can go round in circles forever, so every search must remember where it has been. And there may be many routes between two places, so "the" route becomes "the shortest" or "the cheapest". This chapter covers the handful of algorithms behind almost every graph question in an interview, through nineteen problems of rising difficulty. The first seven introduce the algorithms. The other twelve use them on things that do not look like maps: paintings, clocks, stage cues, fire hoses and a children's game.

One thread runs through the later problems. When the answer is "no, that cannot be done", a good program says why, in a form that anyone can check in a minute. Graphs are unusually good at this, and it is worth learning to produce the evidence along with the verdict.

## How to read this chapter

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 7, leaving out the second half of Problem 5, then exercises 1 to 4 | 30 minutes |
| Second | "Why the searches are right", Problems 8 to 11, and "Change the graph, keep the algorithm" | 25 minutes |
| Third | Problems 12 to 19 in any order, the measurements, and the exercises with code | 40 minutes |
| The night before an interview | "Name the parts first", the debugging clinic, "Which pattern is it?" and the two mock interviews | 25 minutes |

Problems 8 to 19 can be read separately, except that Problem 11 uses the order from Problem 5, Problem 14 extends the structure of Problem 6, and Problem 16 returns to the map of Problem 7. Each opens with a story and an example. Stop there and answer one question on paper before you go on: what is a node, and what is a link? In most of them that is the hard step, and the algorithm afterwards is one you already know.

Every listing is given in Python and in JavaScript. The two do the same work and are tested on the same cases. All the towns, times, prices and people in the examples are invented.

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
| Can the nodes be split into two sides, with every link crossing over? | Breadth-first search, colouring as it goes |
| Lowest total cost, with every link free or costing 1 | Breadth-first search with a double-ended queue |
| Lowest total cost, with no negative costs | Dijkstra's algorithm |
| Lowest total cost, with some negative costs | Bellman-Ford |
| An order that respects dependencies | Topological sort |
| Which nodes are connected, as links are added | Union-find |
| The cheapest set of links that joins everything | Kruskal's method, on top of union-find |
| Which links or nodes hold the graph together | One depth-first search with low numbers |

The first question is often the hard one. In a maze, a node is a square. In a puzzle with two jugs of water, a node is the pair of amounts in the jugs, and the graph is never written down at all: you work out each node's neighbours when you get there.

The size of the input narrows the choice further. With $V$ nodes and $E$ links, and a second or two to answer:

| Size | What you can afford | Typical use |
| --- | --- | --- |
| Up to about 20 nodes | Something exponential, such as $n^2 2^n$ | Visiting every node once (Chapter 13) |
| Up to about 200 nodes | $V^3$ | Quickest times between all pairs |
| A few thousand of each | $V \cdot E$ | Bellman-Ford, matching, trying each link in turn |
| 100,000 and more | $V + E$, perhaps with a logarithm | Searches, topological order, union-find, Dijkstra |
| More states than fit in memory | Only the part near the answer | Search from both ends, or with a guide towards the goal |

If a statement allows 100,000 links and your plan tries each link in turn, the plan needs a second idea. Problem 13 and Problem 16 are both about finding it.

## Words you will need

A *node* (or vertex) is one of the things; a *link* (or edge) joins two of them. Links are *directed* if they go one way only, like a one-way street or "baking needs proving first", and *undirected* if they go both ways, like a friendship. A *weighted* graph gives each link a cost, such as minutes or pounds. A node's *neighbours* are the nodes one link away. A *path* is a sequence of links; a *cycle* is a path that returns to where it started. This chapter also calls a cycle a loop, a circle or a ring. A *connected component* is a group of nodes that can all reach each other and nothing outside. A directed graph with no cycles is called a *DAG*, for directed acyclic graph; dependency lists that make sense are always DAGs.

## Storing a graph

Most problems give you a list of links, and your first job is to turn it into something you can walk. The usual choice is an *adjacency list*: a map from each node to the list of its neighbours.

| Way to store it | Memory | Is A linked to B? | List A's neighbours | Good for |
| --- | --- | --- | --- | --- |
| Adjacency list | $O(V + E)$ | $O(\text{degree})$ | $O(\text{degree})$ | Almost every interview problem |
| Adjacency matrix, a $V \times V$ table of yes or no | $O(V^2)$ | $O(1)$ | $O(V)$ | Small graphs where most pairs are linked |
| Edge list | $O(E)$ | $O(E)$ | $O(E)$ | Union-find; sorting links by cost |
| Implicit: neighbours computed on demand | Nothing stored | Computed | Computed | Grids and puzzles |

The *degree* of a node is its number of links. For scale, take an illustrative bus network with 10,000 stops and 25,000 direct links. A matrix has 100 million cells, about 100 MB even at one byte each. An adjacency list holds each link twice, 50,000 entries in all. Real networks are almost always *sparse* like this, which is why the adjacency list is the default.

Two details save trouble later. If links themselves matter, because the answer is a list of links or because two nodes may be joined twice, store the link's number beside each neighbour, as Problems 13 and 18 do. And decide what happens to a node that appears in no link. If the nodes are given separately, put every one of them in the map before you read the first link.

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

Breadth-first search, with a queue, has a second invariant: *the queue holds nodes in order of their distance from the start, and never holds more than two different distances at once*. So the first time it reaches a node, no shorter route can exist. Depth-first search, with a stack, dives down one route before it returns to the others. It finds what is reachable just as well, but the distances it finds mean nothing.

The loop above, run with a stack, is enough to find what can be reached. It is not quite the depth-first search that finds cycles, because it marks all of a node's neighbours at once, before it has gone down any of them. Problems that ask about the *current path* need the version that enters one neighbour, finishes everything beyond it, and only then looks at the next. That is what recursion does, and what Problems 5 and 13 use.

Mark a node as seen when it joins the frontier, not when it leaves. Otherwise the same node can be added many times, once by each neighbour that finds it before it is expanded. The debugging clinic measures how bad this gets.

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

**Why negative costs break it.** Take streets A to B costing 2, A to C costing 3, and C to B costing -2, perhaps a refund. Dijkstra takes B out of the heap at time 2 and declares it final, but the route through C costs $3 - 2 = 1$. The function above returns 2. With negative costs use the Bellman-Ford algorithm, which goes over every link $V - 1$ times for $O(V \cdot E)$, and can also detect a cycle whose total cost is negative. Problem 17 builds it.

## Why the searches are right

Four short arguments cover the algorithms so far. Each rests on a condition, and each condition can fail in a problem that looks innocent.

### The first arrival is the shortest

Take breadth-first search on the warehouse floor. The claim is that every square gets its true distance, and that the queue hands out all squares at distance `k` before any at distance `k + 1`.

Suppose this holds up to distance `k`, and take a square `x` whose true distance is `k + 1`. The last square but one on a shortest route to it, `y`, is at distance `k`. When `y` leaves the queue the search looks at `x`. If `x` has no label yet, it gets `k + 1`, which is right. If it has one, the label came from a square taken earlier, at distance `k` or less, so it is at most `k + 1`. It cannot be smaller than the truth, because every label counts the moves of a real route. So it is `k + 1` in either case, and `x` joins the queue behind everything at distance `k`.

The proof uses two facts: each link adds exactly 1, and the queue is first in, first out.

*Drop equal costs*, and you get the 30-minute street of Problem 7: one link, and ten minutes too long. If the costs are small whole numbers there is a way back. Replace a link of cost 3 by three links in a row with two invisible nodes between them, and every link costs 1 again.

*Drop the queue*, and even equal costs do not help. In a ring of five nodes, A, B, E, D, C and back to A, start at A with a stack. B and C are both found at distance 1. C is on top, so the search goes C, D, E, and labels E with 3. The way through B is 2. Every smaller network is safe from this mistake, whatever order its links are listed in, which is why the mistake survives small tests.

### Meeting an open step means a loop

The search in the second half of Problem 5 calls a step *open* while it is still on the current path. If the current step needs a step that is open, there is a loop: the path leads from the open step to the current one, and the last link closes it.

The other direction matters just as much. If there is a loop somewhere, will the search always run into it? Look at the first step of the loop that the search enters, and call it `s`. At that moment every other step of the loop is new, so the search will enter all of them, one way or another, before it finishes `s`. One of them needs `s`. When the search looks at that need, `s` is still open, and the loop is reported.

*Forget the difference between open and done*, and three steps are enough for a false alarm. Bread needs dough and flour, and dough needs flour. The search enters bread, then dough, then flour, and finishes flour and dough. Back at bread it looks at flour, which it has seen before. That is not a loop. It is a second road to the same place.

### What remains when nothing is ready

Counting unfinished needs gives an order, or it stops early. When it stops early, every step that remains still waits for some other step that remains, since finished steps have been subtracted. So start at any remaining step, go to one it waits for, then to one that *that* step waits for, and so on. You never get stuck, and there are only so many steps, so sooner or later you come to one for the second time. There is the circle.

This is a proof that something exists, and also a method for finding it. Problem 17 finds its ring of contradictory rules by the same backwards walk.

### Nearest first is safe

Dijkstra's method claims that a place taken from the heap at time `t` cannot be reached any sooner. Suppose it could, and take the first time this goes wrong, so that all places settled before have their right times. Follow the quicker route from the depot to the first place on it that has not been settled, `x`. When the place before `x` was settled, `x` was offered a time no later than the one along this very route. And that is no more than the time of the whole quicker route, which is less than `t`. So `x` was waiting in the heap with a smaller time than `t`, and would have been taken first.

One phrase carries the argument: the time at `x` is *no more than* the time of the whole route, because the rest of the route adds nothing negative. Problem 7 showed what a refund does to it.

There is a second condition, less often mentioned: *from any place, whoever gets there earlier must be able to do at least as well as whoever gets there later.* Suppose the tram that leaves the bridge at minute 2 stops everywhere and needs 20 minutes to the station, while the one at minute 3 is an express and needs 5. Two routes lead to the bridge, one arriving at minute 2 and one at minute 3. The method keeps the arrival at 2 and forgets the other. A courier who must jump on the first tram gets to the station at 22, although the later arrival leads to 8.

If she may wait on the platform, the trouble disappears: arriving at 2 she can let the slow tram go. So before you run Dijkstra on timetables, ask whether waiting is allowed.

![Three small networks: a ring of five, a chain of needs with a shortcut, and a bridge with two trams](11-conditions.svg)
<p align="center">Figure 5: Left, a stack labels E with 3 although 2 links are enough. Middle, flour is met twice and there is no loop. Right, the earlier arrival at the bridge leads to the slower tram</p>

The same condition fails whenever the way you arrive matters as well as the place: with how much air, with which tickets, having paid which tolls. The cure is not a new algorithm. It is a more careful answer to the question "what is a node?", and Problem 10 is about nothing else.

## Problem 8: Two walls for the paintings

A small museum hangs a loan exhibition on two facing walls. The curator has a list of pairs that must not share a wall, because their colours quarrel. Can all the paintings be hung? If so, say which go where. If not, show why not.

There are seven paintings: Harbour, Storm, Kitchen, Orchard, Bridge, Portrait and Snow. Harbour quarrels with Storm, Storm with Kitchen, Kitchen with Orchard, Orchard with Bridge, and Portrait with Snow. One answer puts Harbour, Kitchen, Bridge and Portrait on the first wall and the other three on the second.

**The slow way.** Each painting has two possible walls, so there are $2^n$ ways to hang `n` of them, and each must be checked against the list.

**A plausible wrong way.** Take the paintings in the order of the catalogue and put each on the first wall where it quarrels with nothing hung so far. Let A quarrel with C, C with D, and D with B. A and B go on the first wall, since nothing keeps them apart. C goes on the second. D quarrels with C on the second wall and with B on the first, and has nowhere to go. Yet A and D on one wall and B and C on the other would do.

The mistake was made when B was hung. Nothing decided its wall yet, and the program decided anyway.

**The insight.** Follow the quarrels and not the catalogue. Once one painting has a wall, all those it quarrels with must take the other, those *they* quarrel with must come back to the first, and so on. Every choice is forced. Paintings that no chain of quarrels connects to the first one do not care, so start again with any of them. In the language of graphs: search from a node, and give every newly found neighbour the opposite side.

The search ends in one of two ways. Either every link crosses from one side to the other, and the hanging is legal. Or some link joins two paintings on the same side, and then no hanging exists. Why not? Every wall was forced by a chain of quarrels from the first painting. If the chain to one painting and the chain to the other put them on the same wall, and they quarrel, then going out along one chain, across the quarrel and back along the other is a round trip with an odd number of steps. Drop the part that the two chains share, which is walked twice, and what is left is a ring with an *odd* number of paintings. Round an odd ring the walls cannot alternate.

That ring is the evidence. The curator does not want to hear "impossible"; she wants the five paintings among which something has to give.

Breadth-first search makes the ring easy to collect. In an undirected graph two neighbours are never more than one ring apart, because whoever is found first finds the other. If they are on the same side their distances are both even or both odd, so they are at *exactly the same* distance. Walk back from both, one step at a time, and the two walks meet at the same moment.

### Python
```python
def two_walls(pictures, clashes):
    beside = {picture: [] for picture in pictures}
    for a, b in clashes:
        beside[a].append(b)
        beside[b].append(a)
    wall, came_from = {}, {}
    for first in pictures:
        if first in wall:
            continue
        wall[first] = 0
        queue = deque([first])
        while queue:
            current = queue.popleft()
            for other in beside[current]:
                if other not in wall:
                    wall[other] = 1 - wall[current]
                    came_from[other] = current
                    queue.append(other)
                elif wall[other] == wall[current]:
                    return None, odd_ring(current, other, came_from)
    return [[p for p in pictures if wall[p] == side] for side in (0, 1)], None


def odd_ring(one, two, came_from):
    left, right = [one], [two]
    while left[-1] != right[-1]:
        left.append(came_from[left[-1]])
        right.append(came_from[right[-1]])
    return left + right[-2::-1] + [one] if one != two else [one, one]
```

### JavaScript
```javascript
function twoWalls(pictures, clashes) {
  const beside = new Map(pictures.map((picture) => [picture, []]));
  for (const [a, b] of clashes) {
    beside.get(a).push(b);
    beside.get(b).push(a);
  }
  const wall = new Map();
  const cameFrom = new Map();
  for (const first of pictures) {
    if (wall.has(first)) continue;
    wall.set(first, 0);
    const queue = [first];
    for (const current of queue) {
      for (const other of beside.get(current)) {
        if (!wall.has(other)) {
          wall.set(other, 1 - wall.get(current));
          cameFrom.set(other, current);
          queue.push(other);
        } else if (wall.get(other) === wall.get(current)) {
          return [null, oddRing(current, other, cameFrom)];
        }
      }
    }
  }
  return [[0, 1].map((side) => pictures.filter((p) => wall.get(p) === side)), null];
}

function oddRing(one, two, cameFrom) {
  if (one === two) return [one, one];
  const left = [one];
  const right = [two];
  while (left.at(-1) !== right.at(-1)) {
    left.push(cameFrom.get(left.at(-1)));
    right.push(cameFrom.get(right.at(-1)));
  }
  return [...left, ...right.reverse().slice(1), one];
}
```

Suppose the curator adds that Bridge quarrels with Harbour. The search from Harbour finds Storm and Bridge in ring 1, Kitchen and Orchard in ring 2, and then notices that Kitchen and Orchard quarrel.

![Paintings in rings around Harbour, with one link inside the second ring](11-two-walls.svg)
<p align="center">Figure 6: Rings around Harbour; sides alternate from ring to ring, so a quarrel inside one ring is fatal, and walking back from both ends gives the ring of five</p>

It returns Kitchen, Storm, Harbour, Bridge, Orchard, Kitchen. Anybody can check with a finger on the list that each quarrels with the next and that there are five of them.

**Complexity.** One search over all the paintings: $O(V + E)$ time and space.

**Edge cases.** A painting that quarrels with itself is a ring of one, and nothing can be done. Two entries for the same quarrel do no harm. A graph whose nodes can be split like this is called *bipartite*.

**Follow-ups.** *How many ways are there to hang them?* Each connected group can be flipped as a whole, so two for each group: here $2^2 = 4$. *Three walls instead of two?* Then nothing is forced: a neighbour of a painting on wall 1 may go on wall 2 or 3. No fast method is known for three or more, and you are back with the search trees of Chapter 12. The jump in difficulty from two to three is one of the sharpest in the subject, so count the walls before you promise anything.

## Problem 9: Signs in the botanic garden

The paths of a botanic garden are one-way, so that visitors do not meet head-on where it is narrow. For an open day the garden wants a legal walk from the gate to the café. A path can be reversed by turning its sign, which takes a ladder and a volunteer. What is the smallest number of signs to turn? The length of the walk does not matter.

These are the paths, each in the direction its sign shows:

```text
Gate -> Fern     Rose -> Gate     Palm -> Gate
Fern -> Pond     Pond -> Rose
Cafe -> Rose     Cafe -> Palm
```

One sign is enough. Walk Gate, Fern, Pond, Rose, all with the signs, and turn the sign between Rose and the café.

**The slow way.** Choose which signs to turn, $2^E$ possible sets, and search each time.

**The first idea that fails.** Breadth-first search, ignoring the signs, finds the walk with the fewest *paths*: Gate, Palm, café. It has two, and both signs are against it. The best walk has four paths. Fewest links is the wrong question here.

**The insight.** Give each direction its own price. Walking a path the way its sign points costs 0, and walking it the other way costs 1, for turning the sign. So every path in the list becomes two links with different costs, and the question is a cheapest route. No walk uses a path both ways if it is as cheap as possible, so no sign would need to point in two directions.

Dijkstra's method would do. But with only two prices, a heap is more than the job needs. When a place is taken out at cost `c`, everything it leads to costs `c` or `c + 1`. The first kind is as cheap as anything in the frontier, and the second is as dear as anything in it. So keep the frontier in a double-ended queue. What costs nothing more goes in at the front, what costs 1 more goes in at the back, and the queue stays sorted by itself. It holds two different costs at most, like the queue of an ordinary breadth-first search.

### Python
```python
def fewest_signs(paths, start, goal):
    leaving = {}
    for a, b in paths:
        leaving.setdefault(a, []).append((b, 0))
        leaving.setdefault(b, []).append((a, 1))
    turned = {start: 0}
    line = deque([(0, start)])
    while line:
        signs, place = line.popleft()
        if place == goal:
            return signs
        if signs > turned[place]:
            continue
        for there, cost in leaving.get(place, []):
            total = signs + cost
            if there not in turned or total < turned[there]:
                turned[there] = total
                if cost == 0:
                    line.appendleft((total, there))
                else:
                    line.append((total, there))
    return None
```

### JavaScript
```javascript
function fewestSigns(paths, start, goal) {
  const leaving = new Map();
  const link = (from, to, cost) => {
    if (!leaving.has(from)) leaving.set(from, []);
    leaving.get(from).push([to, cost]);
  };
  for (const [a, b] of paths) {
    link(a, b, 0);
    link(b, a, 1);
  }
  const turned = new Map([[start, 0]]);
  let now = [start];
  for (let signs = 0; now.length > 0; signs++) {
    const later = [];
    while (now.length > 0) {
      const place = now.pop();
      if (place === goal) return signs;
      if (signs > turned.get(place)) continue;
      for (const [there, cost] of leaving.get(place) ?? []) {
        const total = signs + cost;
        if (turned.has(there) && turned.get(there) <= total) continue;
        turned.set(there, total);
        (cost === 0 ? now : later).push(there);
      }
    }
    now = later;
  }
  return null;
}
```

The Python version uses the double-ended queue. The JavaScript version does the same with two plain lists: `now` holds the places reached with the present number of signs, and `later` those that need one more. When `now` is empty, `later` takes its place. JavaScript has no built-in double-ended queue, and the two lists make the invariant visible.

![The garden's one-way paths, with the best walk picked out and one sign to turn](11-garden.svg)
<p align="center">Figure 7: The best walk goes the long way round with the signs, and turns only the last one; numbers show the fewest signs turned to reach each place</p>

**When to call a place done.** Here the habit of breadth-first search, "mark it when it joins the queue", gives a wrong answer. Look at what the search does with Rose.

| Taken | Signs | Improved | Queue afterwards |
| --- | --- | --- | --- |
| Gate | 0 | Fern 0, Rose 1, Palm 1 | Fern 0, Rose 1, Palm 1 |
| Fern | 0 | Pond 0 | Pond 0, Rose 1, Palm 1 |
| Pond | 0 | Rose 0 | Rose 0, Rose 1, Palm 1 |
| Rose | 0 | Café 1 | Rose 1, Palm 1, Café 1 |
| Rose | 1 | stale, skipped | Palm 1, Café 1 |
| Palm | 1 | none, since the café would cost 2 | Café 1 |
| Café | 1 | the goal | |

Rose joins the queue from the gate at the price of one sign, and two steps later a free way to it turns up. Had it been marked for good on joining, the second offer would have been refused and the answer would be 2. With equal costs the first offer is always the best, and with unequal costs it is not. So a place may be *improved* until it is *taken out*, and the stale entry it leaves behind is skipped, exactly as in Problem 7.

**Complexity.** A place can be improved at most twice, from nothing to `c + 1` and then to `c`, so there are at most two entries for each place and the total is $O(V + E)$. The logarithm of the heap is gone.

**Edge cases.** If no chain of paths joins the gate and the café even when the signs are ignored, the answer is nothing. Start and goal may be the same place, for 0 signs. A path signed in both directions is simply listed twice, once each way.

**The same shape elsewhere.** Whenever steps are either free or cost one unit: gates that stand open or must be unlocked, floors that are dry or need a plank, letters that match or need a change. If the prices are 0, 1 and 2, use three lists in place of two. For prices up to some small `k` that gives `k + 1` lists used in turn, and beyond that the heap is simpler.

## Problem 10: Holding your breath in the cave

A diver explores a cave. Some of its chambers are full of water and some have air. She can swim through at most `breath` flooded chambers in a row before she must reach one with air. What is the shortest route from the mouth of the cave to the lake at the far end, counted in passages?

The cave has six chambers. Sump, Hall and Long are flooded; Mouth, Nook and Lake have air. The passages are Mouth–Sump, Sump–Hall, Hall–Nook, Hall–Long and Long–Lake, and `breath` is 2.

The direct way is Mouth, Sump, Hall, Long, Lake. It has three flooded chambers in a row, one too many. Take a minute to find the best route by hand. It has a surprise in it.

**A plausible wrong way.** Search breadth-first, count the flooded chambers passed since the last breath, and do not enter a chamber when the count would go over the limit. Mark each chamber as seen when it joins the queue, as always. The search visits Sump with a count of 1, Hall with 2, and Nook with 0. From Nook the only passage leads back to Hall, which has been seen. The queue runs dry, and the program says that the lake cannot be reached.

But it can. Go to Hall, turn aside into Nook for a breath, come back through Hall and swim on: Mouth, Sump, Hall, Nook, Hall, Long, Lake. The shortest route passes through Hall *twice*.

That settles what is wrong. No program that remembers only which chambers it has seen can find a route that visits one of them twice. And yet the diver is not going round in circles. The second time she is in Hall with more air in her lungs. As far as the rest of the dive is concerned, she is somewhere else.

**The insight.** Make the node say everything the future depends on: the chamber *and* the number of flooded chambers since the last breath. "Hall with 2" and "Hall with 1" are different nodes. Each passage becomes a link between such pairs, and on this larger graph every link costs 1 and ordinary breadth-first search is right again.

![Rows for 0, 1 and 2 flooded chambers in a row, columns for the chambers, and the route drawn through them](11-cave-states.svg)
<p align="center">Figure 8: Each circle is a chamber together with the number of flooded chambers since the last breath; in this larger picture the best route never visits the same circle twice</p>

This is the cure promised at the end of the section on correctness. The test for a good node is the one Chapter 13 applies to the states of a table: two situations may share a node only if whatever can follow one can follow the other.

**Fewer nodes.** With `V` chambers there are up to $V(k + 1)$ nodes for a limit of `k`. Not all are worth keeping. The queue takes nodes in order of distance, so a chamber's later visits are never shorter than its earlier ones. A later visit is therefore only useful if it arrives with *less* breath used than every visit before it. The program keeps that one number for each chamber, `fewest_held`, and lets in only arrivals that improve on it.

### Python
```python
def cave_route(passages, flooded, breath, start, goal):
    beside = {start: [], goal: []}
    for a, b in passages:
        beside.setdefault(a, []).append(b)
        beside.setdefault(b, []).append(a)
    first = (start, 1 if start in flooded else 0)
    if first[1] > breath:
        return None
    came_from = {first: None}
    fewest_held = {start: first[1]}
    queue = deque([first])
    while queue:
        state = queue.popleft()
        chamber, held = state
        if chamber == goal:
            route = []
            while state:
                route.append(state[0])
                state = came_from[state]
            return route[::-1]
        for there in beside[chamber]:
            now_held = held + 1 if there in flooded else 0
            if now_held < fewest_held.get(there, breath + 1):    # breath + 1 is one too many
                fewest_held[there] = now_held
                came_from[(there, now_held)] = state
                queue.append((there, now_held))
    return None
```

### JavaScript
```javascript
function caveRoute(passages, flooded, breath, start, goal) {
  const beside = new Map([[start, []], [goal, []]]);
  for (const [a, b] of passages) {
    if (!beside.has(a)) beside.set(a, []);
    if (!beside.has(b)) beside.set(b, []);
    beside.get(a).push(b);
    beside.get(b).push(a);
  }
  const wet = new Set(flooded);
  const first = { chamber: start, held: wet.has(start) ? 1 : 0, before: null };
  if (first.held > breath) return null;
  const fewestHeld = new Map([[start, first.held]]);
  const queue = [first];
  for (const state of queue) {
    if (state.chamber === goal) {
      const route = [];
      for (let s = state; s; s = s.before) route.push(s.chamber);
      return route.reverse();
    }
    for (const there of beside.get(state.chamber)) {
      const held = wet.has(there) ? state.held + 1 : 0;
      if (held >= (fewestHeld.get(there) ?? breath + 1)) continue; // breath + 1 is one too many
      fewestHeld.set(there, held);
      queue.push({ chamber: there, held, before: state });
    }
  }
  return null;
}
```

| Taken from the queue | Leads to | Decision |
| --- | --- | --- |
| Mouth, 0 | Sump, 1 | new |
| Sump, 1 | Mouth, 0; Hall, 2 | Mouth is no better than before; Hall is new |
| Hall, 2 | Sump, 3; Nook, 0; Long, 3 | only Nook is within the limit |
| Nook, 0 | Hall, 1 | better than 2, so Hall is let in again |
| Hall, 1 | Sump, 2; Nook, 0; Long, 2 | Sump and Nook are no better than before; Long is new |
| Long, 2 | Hall, 3; Lake, 0 | Hall is over the limit; Lake is new |
| Lake, 0 | | the goal |

**Getting the route.** The follow-up question "can you return the route?" has the same answer as ever, a map from each node to the one before it. But the nodes are now pairs, so the map must be keyed by pairs. Keyed by chamber alone, the entry for Hall would be overwritten by the second visit, and walking back from the lake would go round and round between Hall and Nook. In JavaScript each queue entry simply carries a reference to the entry it came from, and no map is needed.

**Complexity.** Each chamber can be let in at most $k + 1$ times, so the time is $O((V + E) \cdot k)$ at worst, and the space $O(V k)$.

**Edge cases.** The start may be flooded, and then it counts as one already. The goal may be flooded too, if she still has the breath for it. With `breath` of 0 only chambers with air can be used. With a very large `breath` nothing is forbidden, and the route is as short as that of a plain search.

**What else goes into a node.** Fuel left in a tank, keys collected in a set, the day of the week, whether a free ticket has been used. Each multiplies the number of nodes by the number of values it can take, and that product is what you should work out before you write a line. Two people who move at the same time need both positions: on a floor of 100 squares that is 10,000 nodes, which is nothing, and with five people it is ten thousand million, which is another problem altogether.

## Problem 11: Getting the lifeboat to sea

When the alarm goes, a lifeboat station has nine jobs to do before the boat floats. Some must wait for others. There are enough people for all the jobs that can run at the same time. How soon can the boat be afloat? And which jobs must not be a minute late?

The jobs and times are a simplified invention.

| Job | Minutes | Waits for |
| --- | --- | --- |
| wake crew | 3 | |
| start tractor | 4 | wake crew |
| open doors | 2 | wake crew |
| dress crew | 6 | wake crew |
| fuel boat | 5 | open doors |
| radio check | 3 | open doors |
| brief crew | 4 | dress crew |
| tow to slip | 7 | start tractor, fuel boat |
| launch | 2 | tow to slip, brief crew, radio check |

**The slow way.** Every chain of jobs, from one that waits for nothing to the launch, takes at least the sum of its times. List all chains and take the longest. That is right, and the number of chains can double with every layer of jobs.

**The insight.** A job starts when the *last* of the jobs it waits for has ended. If those ends are known, the start is known. So work through the jobs in topological order, where everything a job waits for comes before it, and one step for each dependency is enough. The end of the last job is the answer: 19 minutes.

This is the longest path through the graph. It deserves a second look, because for graphs in general no fast method is known for the longest path that visits no node twice. Here the absence of loops makes it as easy as the shortest one: the order exists, and each value is final when it is read.

**The second question needs the same order backwards.** Fix the finish at 19. The launch must then end by 19, so whatever it waits for must end by 17. The latest end of a job is the earliest among the latest *starts* of the jobs that wait for it, and those come later in the order, so walk it from the back. The difference between the latest and the earliest start is the job's *slack*: how many minutes it can slip without anybody noticing at the slipway.

### Python
```python
def launch_plan(minutes, needs):
    order = build_order(needs)
    if order is None:
        return None
    start = {}
    for job in order:
        start[job] = max((start[b] + minutes[b] for b in needs[job]), default=0)
    ready = max((start[job] + minutes[job] for job in order), default=0)
    latest_end = {job: ready for job in order}
    for job in reversed(order):
        for before in needs[job]:
            latest_end[before] = min(latest_end[before], latest_end[job] - minutes[job])
    return ready, {job: latest_end[job] - minutes[job] - start[job] for job in order}
```

### JavaScript
```javascript
function launchPlan(minutes, needs) {
  const order = buildOrder(needs);
  if (order === null) return null;
  const start = {};
  for (const job of order) {
    start[job] = Math.max(0, ...needs[job].map((b) => start[b] + minutes[b]));
  }
  const ready = Math.max(0, ...order.map((job) => start[job] + minutes[job]));
  const latestEnd = Object.fromEntries(order.map((job) => [job, ready]));
  for (const job of [...order].reverse()) {
    for (const before of needs[job]) {
      latestEnd[before] = Math.min(latestEnd[before], latestEnd[job] - minutes[job]);
    }
  }
  const slack = order.map((job) => [job, latestEnd[job] - minutes[job] - start[job]]);
  return [ready, Object.fromEntries(slack)];
}
```

The function leans on `build_order` from Problem 5, and passes on its verdict when the jobs wait for each other in a circle.

![Nine bars on a scale of minutes, with an outline of slack after four of them](11-lifeboat.svg)
<p align="center">Figure 9: Each job at its earliest start; the five dark bars form the chain that sets the finish, and an outline shows how far each of the others can slip</p>

Five jobs have no slack: wake crew, open doors, fuel boat, tow to slip, launch. Their times add up to 3 + 2 + 5 + 7 + 2 = 19. Such a chain is called a *critical path*, and there is always at least one. The method of planning by it was worked out in the late 1950s by Morgan Walker of DuPont and James Kelley of Remington Rand, for building and maintaining chemical plants.

The slack is where the practical questions are answered.

*Where is it worth saving time?* Only on the critical path, and not without limit. Suppose a faster pump cuts fuelling from 5 minutes to 1. The boat is ready 3 minutes sooner and not 4, because the tractor, which had 3 minutes of slack, now holds up the tow. After every improvement, work the plan out again.

*Can dress crew and brief crew both start 4 minutes late?* Each has a slack of 4, and it is the same 4. If dressing slips by 4, the briefing starts late already and has none left. Slack belongs to the chain, not to the job. In a review of somebody's plan this is the first thing to look for.

*What if there are only three people?* Then two jobs that could overlap may have to wait for each other because of hands and not because of order, and the easy problem becomes one for which no fast exact method is known in general. In an interview, the sentence "with enough people" deserves a question.

**Complexity.** Two passes over the jobs and the dependencies: $O(V + E)$.

**Edge cases.** An empty plan is ready at 0. A job that nothing waits for, and that is not the last to end, may slip until the finish. Jobs of 0 minutes are useful as milestones, such as "crew complete".

## Problem 12: Who should hear the news first?

On an allotment, news travels along habits. Dot always tells Eli. Eli tells Dot and Gus. Ada tells Ben, Ben tells Cleo, and Cleo tells Ada and Dot. Fern tells Gus, Gus tells Hal, and Hal tells nobody. The water will be off on Saturday. What is the smallest number of people the warden must tell herself, so that everyone hears?

**A plausible wrong way.** Tell the people whom nobody tells. That is only Fern, and from her the news reaches Gus and Hal. Ada, Ben and Cleo hear nothing. Each of them is told by somebody, but only by one another. The rule overlooks a closed circle.

So a circle behaves like one person. Tell any one of Ada, Ben and Cleo and all three know. A group like this, in which everyone can reach everyone along one-way links, is called a *strongly connected component*. Shrink every such group to a single node, and what remains has no loops, because a loop between two groups would make them one. In a graph without loops, the nodes that nothing leads to must be told, and telling them is enough.

![Eight people, with the circles of Ada, Ben and Cleo and of Dot and Eli each enclosed](11-allotment.svg)
<p align="center">Figure 10: The two closed circles act as single nodes; only the group of Ada, Ben and Cleo and the single node Fern have no arrow coming in from outside</p>

The warden needs two calls: Fern, and one of the three.

**The usual route and a shorter one.** There are well-known methods that find all the strongly connected components, and exercise 9 has one of them. For this question something smaller will do. It consists of doing the obvious thing twice.

*First pass.* Go through the people in any order. Whenever you come to one who has not heard, tell that person and let the news spread. With the order Dot, Eli, Ada, Ben, Cleo, Fern, Gus, Hal, the warden tells Dot, then Ada, then Fern. Everyone has heard, but the call to Dot was wasted, since Ada's news would have reached her.

*Second pass.* Forget who has heard. Go through the people called in the first pass, *in reverse*, and again call only those who have not heard. Fern, then Ada. Ada's news reaches Dot, so Dot is not called.

### Python
```python
def who_to_tell(people, passes_on):
    def spread(first, told):
        told.add(first)
        stack = [first]
        while stack:
            for listener in passes_on[stack.pop()]:
                if listener not in told:
                    told.add(listener)
                    stack.append(listener)

    told, starts = set(), []
    for person in people:
        if person not in told:
            starts.append(person)
            spread(person, told)
    told, chosen = set(), []
    for person in reversed(starts):
        if person not in told:
            chosen.append(person)
            spread(person, told)
    return chosen
```

### JavaScript
```javascript
function whoToTell(people, passesOn) {
  const spread = (first, told) => {
    told.add(first);
    const stack = [first];
    while (stack.length > 0) {
      for (const listener of passesOn[stack.pop()]) {
        if (told.has(listener)) continue;
        told.add(listener);
        stack.push(listener);
      }
    }
  };
  const startsNeeded = (candidates) => {
    const told = new Set();
    return candidates.filter((person) => {
      if (told.has(person)) return false;
      spread(person, told);
      return true;
    });
  };
  return startsNeeded(startsNeeded(people).reverse());
}
```

**Why it is right.** Everyone hears: the second pass skips only people already reached. It must also be shown that no call is wasted. Suppose Ada is called in the second pass, and suppose somebody outside her circle, call him X, could send news to her. X heard in the first pass, from the call to some person P. There are three cases.

- P was called before Ada. Then the news went from P to X to Ada, and Ada had heard when her turn came. But she was called, so this did not happen.
- P is Ada. Then she can reach X and X can reach her, so X belongs to her circle after all.
- P was called after Ada. The second pass runs in reverse, so when it came to Ada it had already dealt with P, and the news had gone to P, to X and to Ada. But she was called, so this did not happen either.

So nobody outside her circle can reach Ada, and somebody in the circle has to be told by the warden. The same goes for every call, and no two calls go to the same circle.

The reversal is essential. Run the second pass forwards and it repeats the first exactly, with Dot in the list.

**Complexity.** Two searches over the whole graph: $O(V + E)$ time and $O(V)$ extra space.

**Edge cases.** No people, no calls. If all belong to one circle, one call is enough, and it goes to the last person called in the first pass, who is also the first. Everybody must appear as a key in `passes_on`, even those who tell nobody. When several answers are equally short, the function returns one of them.

**Follow-up: which new habits would let news from anybody reach everybody?** Count the shrunken groups that nothing leads into, and those that lead nowhere. On this allotment there are two of the first, Ada's circle and Fern, and one of the second, Hal. Each of the first kind needs a link in, each of the second a link out, and one new link can serve one of each, so at least two are needed: Hal could tell Ada, and Hal could tell Fern. The larger of the two counts is in fact always enough, unless everybody is in one circle already. A group with no links to any other counts on both sides.

## Problem 13: The walkway that must not fail

A fish farm is a set of floating platforms joined by walkways. After a storm the owner asks which walkways are the weak points: those whose loss, alone, would cut some platforms off from others.

There are nine platforms, 0 to 8, and eleven walkways, numbered from 0 in this order: `0–1, 1–2, 2–0, 2–3, 3–4, 4–5, 5–3, 5–6, 6–7, 6–7, 7–8`. Two walkways run side by side between 6 and 7. The weak ones are number 3 (between 2 and 3), number 7 (between 5 and 6) and number 10 (between 7 and 8). Each of the others has a way round.

**The slow way.** Remove each walkway in turn and count the connected groups as in Problem 1: $E$ searches of $O(V + E)$. For the farm that is nothing. For a power grid with 100,000 lines it is more than ten thousand million steps.

**The insight.** Walk the farm depth-first, once, entering each new platform and finishing everything beyond it before turning back. The walkways used to enter new platforms form a tree. What do the others do? In a depth-first walk of an undirected graph, *every unused walkway joins a platform to one of its own ancestors in that tree*. It cannot join two separate branches, because the first branch would have used it to walk into the second.

So a walkway outside the tree is never weak: the tree connects its ends without it. And a tree walkway from `above` down to `below` is weak exactly when no unused walkway climbs from the branch under it to `above` or higher.

That can be read off two numbers. Number the platforms in the order in which they are entered; an ancestor always has a smaller number. Then let `low` of a platform be the smallest number that its branch can touch by one unused walkway, or its own number if there is none smaller. The walkway from `above` to `below` is weak when `low[below]` is greater than `number[above]`.

![The nine platforms with their numbers and low values; three walkways picked out](11-fish-farm.svg)
<p align="center">Figure 11: Beside each platform its entry number and its low value; a tree walkway is weak when the low value beyond it is larger than the number in front of it</p>

Platforms 3, 4 and 5 all have a low of 3, because the walkway from 5 back to 3 reaches the platform numbered 3. The walkway that leads into them comes from platform 2, number 2, and 3 is greater than 2. Nothing in the branch gets back past it.

### Python
```python
def weak_walkways(platforms, walkways):
    beside = [[] for _ in range(platforms)]
    for link, (a, b) in enumerate(walkways):
        beside[a].append((b, link))
        beside[b].append((a, link))
    number, low = [None] * platforms, [0] * platforms
    weak, counter = [], 0
    for first in range(platforms):
        if number[first] is not None:
            continue
        number[first] = low[first] = counter
        counter += 1
        path = [(first, None, iter(beside[first]))]
        while path:
            here, arrived_by, links = path[-1]
            for there, link in links:
                if link == arrived_by:
                    continue
                if number[there] is None:
                    number[there] = low[there] = counter
                    counter += 1
                    path.append((there, link, iter(beside[there])))
                    break
                low[here] = min(low[here], number[there])
            else:
                path.pop()
                if path:
                    above = path[-1][0]
                    low[above] = min(low[above], low[here])
                    if low[here] > number[above]:
                        weak.append(arrived_by)
    return sorted(weak)
```

### JavaScript
```javascript
function weakWalkways(platforms, walkways) {
  const beside = Array.from({ length: platforms }, () => []);
  walkways.forEach(([a, b], link) => {
    beside[a].push([b, link]);
    beside[b].push([a, link]);
  });
  const number = new Array(platforms).fill(null);
  const low = new Array(platforms).fill(0);
  const weak = [];
  let counter = 0;
  for (let first = 0; first < platforms; first++) {
    if (number[first] !== null) continue;
    number[first] = low[first] = counter++;
    const path = [{ here: first, arrivedBy: null, next: 0 }];
    while (path.length > 0) {
      const { here, arrivedBy, next } = path[path.length - 1];
      if (next < beside[here].length) {
        path[path.length - 1].next++;
        const [there, link] = beside[here][next];
        if (link === arrivedBy) continue;
        if (number[there] === null) {
          number[there] = low[there] = counter++;
          path.push({ here: there, arrivedBy: link, next: 0 });
        } else low[here] = Math.min(low[here], number[there]);
      } else {
        path.pop();
        if (path.length === 0) continue;
        const above = path[path.length - 1].here;
        low[above] = Math.min(low[above], low[here]);
        if (low[here] > number[above]) weak.push(arrivedBy);
      }
    }
  }
  return weak.sort((a, b) => a - b);
}
```

Three details carry the program.

*The walkway, not the platform, must be skipped on the way back.* From 7, the walkway you came by leads to 6, and it must not count as a way round. The obvious test is "do not look at the platform you came from". That would also ignore the second walkway between 6 and 7, and report a doubled connection as weak. So each neighbour is stored with the number of its walkway, and `arrived_by` is compared with that.

*`low` is passed up when a platform is finished*, not when it is entered. At that moment its whole branch is known.

*The stack is explicit.* A recursive version is shorter, and fails on a chain of a thousand platforms in Python. Each entry of `path` holds a platform and how far along its list of walkways the walk has come, which is exactly what a call would have remembered for you. In Python the `else` of the `for` loop runs when the loop ends without a `break`, that is, when no walkway led to a new platform.

**Complexity.** One walk, $O(V + E)$ time and space, plus the sort of the answer.

**Edge cases.** A walkway from a platform to itself is never weak. If the farm is in several parts already, each part gets its own walk. A farm that is a tree has nothing but weak walkways.

**Follow-up: which platforms are weak points?** The loss of a platform takes all its walkways with it, so the condition changes slightly. A platform that is not the starting point is a weak point if one of the platforms entered from it has a `low` *greater than or equal to* its number: the branch may reach the platform itself, but not past it. The starting point is one if it has two or more branches, for no walkway joins them. Such nodes are called *articulation points*, and links like walkway 3 are called *bridges*.

## Problem 14: Clocks that disagree

A museum has a collection of clocks, none of them right. Volunteers walk about with notebooks and write down comparisons: "clock 1 is 4 minutes ahead of clock 0". All the comparisons belong to the same moment. For every new note the curator wants to know whether it says something new, agrees with the earlier notes, or contradicts them, and by how much.

There are six clocks and seven notes. Each note `(a, b, m)` says that `b` is `m` minutes ahead of `a`.

| Note | Says | Verdict |
| --- | --- | --- |
| (0, 1, 4) | 1 is 4 ahead of 0 | new |
| (2, 3, −3) | 3 is 3 behind 2 | new |
| (1, 2, 2) | 2 is 2 ahead of 1 | new |
| (0, 3, 3) | 3 is 3 ahead of 0 | agrees: 4 + 2 − 3 = 3 |
| (4, 5, 10) | 5 is 10 ahead of 4 | new |
| (3, 1, 2) | 1 is 2 ahead of 3 | wrong by 1: it should be 1 |
| (5, 0, −7) | 0 is 7 behind 5 | new |

For each note the program returns nothing if it is new, and otherwise the difference between what the note says and what follows from the earlier ones: 0 if it agrees, and here 1 for the sixth.

**The slow way.** Treat the notes as links and search from `a` for `b`, adding the minutes along the path: $O(n + m)$ for each of `m` notes.

**Half the job is old.** Whether a note says something new is the question of Problem 6. If the two clocks are not yet connected, it does; if they are, there is something to compare with. Union-find answers that in practically constant time. What it lacks is the minutes.

**The insight.** Write on every pointer how far the clock is ahead of its parent. Then the distance from a clock to its representative is the sum of the numbers along the way, and two clocks with the same representative can be compared by subtracting. A pointer that is moved to the grandparent must take over the grandparent's share, so its new number is the sum of the two it replaces.

![Pointers between clocks before and after one is moved to its grandparent, with the minutes on them](11-clocks.svg)
<p align="center">Figure 12: Finding the representative of clock 3 moves its pointer from 2 to 0; the new number is the sum of the two old ones, −3 + 6 = 3</p>

Joining two groups needs one line of arithmetic, and it is easy to get the wrong way round. Do not guess it. Write down what is known and solve. Call the representatives $r_a$ and $r_b$, and let clock `a` be $x$ ahead of $r_a$ and clock `b` be $y$ ahead of $r_b$. The note says that `b` is $m$ ahead of `a`. Now read the time on each clock relative to $r_a$: clock `a` shows $x$, clock `b` shows $x + m$, and $r_b$ is $y$ behind `b`, so it shows $x + m - y$. That is the number for the pointer from $r_b$ to $r_a$. If the smaller group is the other one, the pointer goes the other way and the number changes its sign.

### Python
```python
def check_clock_notes(clocks, notes):
    parent = list(range(clocks))
    ahead = [0] * clocks          # minutes ahead of the parent clock
    size = [1] * clocks

    def find(clock):
        total = 0
        while parent[clock] != clock:
            ahead[clock] += ahead[parent[clock]]
            parent[clock] = parent[parent[clock]]
            total += ahead[clock]
            clock = parent[clock]
        return clock, total

    verdicts = []
    for a, b, minutes in notes:   # "b is this many minutes ahead of a"
        (root_a, a_ahead), (root_b, b_ahead) = find(a), find(b)
        if root_a == root_b:
            verdicts.append(minutes - (b_ahead - a_ahead))
            continue
        gap = a_ahead + minutes - b_ahead   # root_b is this far ahead of root_a
        if size[root_a] < size[root_b]:
            root_a, root_b, gap = root_b, root_a, -gap
        parent[root_b] = root_a
        ahead[root_b] = gap
        size[root_a] += size[root_b]
        verdicts.append(None)
    return verdicts
```

### JavaScript
```javascript
function checkClockNotes(clocks, notes) {
  const parent = Array.from({ length: clocks }, (_, clock) => clock);
  const ahead = new Array(clocks).fill(0); // minutes ahead of the parent clock
  const size = new Array(clocks).fill(1);
  const find = (clock) => {
    let total = 0;
    while (parent[clock] !== clock) {
      ahead[clock] += ahead[parent[clock]];
      parent[clock] = parent[parent[clock]];
      total += ahead[clock];
      clock = parent[clock];
    }
    return [clock, total];
  };
  return notes.map(([a, b, minutes]) => { // "b is this many minutes ahead of a"
    let [rootA, aAhead] = find(a);
    let [rootB, bAhead] = find(b);
    if (rootA === rootB) return minutes - (bAhead - aAhead);
    let gap = aAhead + minutes - bAhead; // rootB is this far ahead of rootA
    if (size[rootA] < size[rootB]) [rootA, rootB, gap] = [rootB, rootA, -gap];
    parent[rootB] = rootA;
    ahead[rootB] = gap;
    size[rootA] += size[rootB];
    return null;
  });
}
```

Check the third note by hand. Clock 1 is 4 ahead of its representative 0, and clock 2 represents itself. The gap is 4 + 2 − 0 = 6, so clock 2 is now 6 ahead of clock 0. Clock 3 still points at 2, with −3. The fourth note asks for clock 3, and on the way `find` moves its pointer to 0 with −3 + 6 = 3, which is just what the note says.

**Complexity.** As for Problem 6: $O(m \cdot \alpha(n))$ time, in practice constant for each note, and $O(n)$ space.

**Edge cases.** A note that compares a clock with itself should say 0, and the function returns whatever else it says as the error, with no special case. A note found wrong is reported and not used. Nothing can tell *which* of the notes in the loop is mistaken; the only certainty is that they cannot all be true.

**What may be written on the pointers.** Anything that can be added up along a path and taken back again. Minutes, heights between survey points, money owed. Or a single bit, "same side" or "other side", added modulo 2: then this structure answers Problem 8 while quarrels are still arriving, and reports the first quarrel that makes the hanging impossible. What cannot be used is a quantity with no way back, such as "the largest of the two".

**Follow-up: notes that are only roughly right.** If a note says "between 3 and 5 minutes ahead", the numbers no longer add up to one value, and adding two such notes gives a wider range each time. That question belongs to Problem 17.

## Problem 15: A cable or a dish

The broadband company of Problem 6 is back with prices. A village can get online in two ways: its own satellite dish, or a cable to a village that is online already. What is the cheapest way to connect all six?

Prices are in thousands of pounds.

| Village | 0 | 1 | 2 | 3 | 4 | 5 |
| --- | --- | --- | --- | --- | --- | --- |
| Dish | 9 | 7 | 8 | 6 | 9 | 5 |

| Cable | 4–5 | 0–1 | 2–3 | 3–4 | 1–2 | 0–3 |
| --- | --- | --- | --- | --- | --- | --- |
| Price | 2 | 3 | 4 | 7 | 8 | 9 |

A dish everywhere costs 44. The best plan costs 27.

**A plausible wrong way.** Join all the villages with the cheapest possible cables, then buy the cheapest dish for the whole network. The cables come to 2 + 3 + 4 + 7 + 8 = 24 and the dish to 5, so 29. But the cable from 1 to 2 at 8 is dearer than a second dish for village 1 at 7. The two decisions cannot be taken one after the other.

**The insight.** They need not be taken separately at all. Invent one more village, the sky, which is online from the start. A dish in village 3 is then nothing but a cable from village 3 to the sky, at the price of the dish. Every way to get online is now a link, and "every village is online" means "every village is connected with the sky". What is wanted is the cheapest set of links that connects everything, called a *minimum spanning tree*.

For that there is a simple rule, known as Kruskal's method: go through the links from the cheapest to the dearest, and buy each one that joins two groups not yet connected. Union-find gives the verdict.

### Python
```python
def cheapest_broadband(dishes, cables):
    sky = len(dishes)             # one invented village, already online
    offers = [(price, village, sky) for village, price in enumerate(dishes)]
    offers += [(price, a, b) for a, b, price in cables]
    parent = list(range(sky + 1))

    def find(v):
        while parent[v] != v:
            parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    total, bought = 0, []
    for price, a, b in sorted(offers, key=lambda offer: offer[0]):
        root_a, root_b = find(a), find(b)
        if root_a != root_b:
            parent[root_b] = root_a
            total += price
            bought.append(f"dish {a}" if b == sky else f"cable {a}-{b}")
    return total, bought
```

### JavaScript
```javascript
function cheapestBroadband(dishes, cables) {
  const sky = dishes.length; // one invented village, already online
  const offers = dishes.map((price, village) => [price, village, sky]);
  for (const [a, b, price] of cables) offers.push([price, a, b]);
  const parent = Array.from({ length: sky + 1 }, (_, v) => v);
  const find = (v) => {
    while (parent[v] !== v) {
      parent[v] = parent[parent[v]];
      v = parent[v];
    }
    return v;
  };
  let total = 0;
  const bought = [];
  for (const [price, a, b] of offers.sort((one, two) => one[0] - two[0])) {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA === rootB) continue;
    parent[rootB] = rootA;
    total += price;
    bought.push(b === sky ? `dish ${a}` : `cable ${a}-${b}`);
  }
  return [total, bought];
}
```

| Price | Offer | Decision |
| --- | --- | --- |
| 2 | cable 4–5 | buy |
| 3 | cable 0–1 | buy |
| 4 | cable 2–3 | buy |
| 5 | dish at 5 | buy: 4 and 5 are online |
| 6 | dish at 3 | buy: 2 and 3 are online |
| 7 | dish at 1 | buy: 0 and 1 are online |
| 7 | cable 3–4 | not needed, as are all the rest |

![The six villages and the sky above them, with the links bought drawn thick](11-dishes.svg)
<p align="center">Figure 13: With the sky as a seventh village, dishes and cables are the same kind of thing; the three cables and three dishes bought cost 27</p>

**Why the rule is safe.** Divide the villages, the sky included, into two camps in any way you like. Any plan must buy at least one link between the camps. The claim is that the *cheapest* link between them is always a safe purchase.

Take a cheapest plan that does not contain that link, and add it. A connected plan with one more link than it needs has a loop, and the loop crosses from one camp to the other by the new link, so it must cross back by another. Remove that other one. Everything is still connected, and the plan costs no more than before, because the link removed was at least as dear as the one added. So there is a cheapest plan with our link in it. The same exchange works when some safe links have been bought already, as long as none of them crosses between the camps.

Now look at the moment when the method buys a link between two groups. Let one group be the first camp and everybody else the second. No link bought so far crosses, and every cheaper link has been bought or was not needed. So the link is a cheapest one between the camps, and it is safe.

This has the form of the exchange arguments in Chapter 14. The new part is the division into camps, which works for *every* division, and that is why several methods exist. Prim's method keeps one growing camp and always buys the cheapest link that leaves it, with a heap in place of the sorted list.

**Complexity.** Sorting `n + m` offers takes $O((n + m) \log (n + m))$, and the rest is practically linear.

**Edge cases.** No villages cost nothing. Since every village may have a dish, there is always a solution; with cables alone there might not be, and you would have to check at the end that one group remains. Equal prices may lead to different plans of the same cost.

**Where else to look for a sky.** Problem 3 put all the robots into the queue at once, as if one more square were linked to each of them. The pattern is the same: when several nodes are "already done" or "may be the start", join them all to one invented node, and the algorithm for one start does the work.

## Problem 16: Streets that every quickest ride uses

Back to the cycle courier of Problem 7. The street from the market to the station has been resurfaced and now takes 8 minutes in place of 9. The other streets are as before. The quickest ride still takes 20 minutes, but now there are two of them: by the school, 4 + 2 + 9 + 5, and by the market, 4 + 2 + 6 + 8.

The city wants to know which streets it must not dig up in the morning: those whose closure would make the quickest ride longer. A street like that lies on *every* quickest ride. Here there are two, Depot to Park and Park to Bridge. After the bridge the courier has a choice.

**The slow way.** Close each street in turn and run Dijkstra's method again, $E$ times. With 100,000 streets it would run for hours.

**Halfway there.** First find the streets that lie on *some* quickest ride. A street from `a` to `b` does if getting to `a` as fast as possible, riding the street, and going on from `b` as fast as possible takes exactly 20 minutes. That needs the quickest times from the depot to everywhere, which one run gives, and from everywhere to the station. The second looks like a run from every place. But turn all the streets round and run once *from the station*: a ride backwards along the reversed streets takes as long as the ride forwards along the real ones. Two runs, and every street can be judged by an addition.

| Street | Fastest to its start | Minutes | Fastest from its end | Total |
| --- | --- | --- | --- | --- |
| Depot–Station | 0 | 30 | 0 | 30 |
| Depot–Bridge | 0 | 7 | 14 | 21 |
| Depot–Park | 0 | 4 | 16 | **20** |
| Park–Bridge | 4 | 2 | 14 | **20** |
| Bridge–Market | 6 | 6 | 8 | **20** |
| Market–Station | 12 | 8 | 0 | **20** |
| Park–School | 4 | 12 | 5 | 21 |
| Bridge–School | 6 | 9 | 5 | **20** |
| School–Station | 15 | 5 | 0 | **20** |

**From "some" to "every".** One could count quickest rides: how many there are in all, and how many use a given street. That works on paper. The counts can double at every crossroads, and in JavaScript they are soon rounded, which makes unequal numbers equal.

There is a better way, and it leaves the map altogether. Each of these streets has a fixed place *in time*. Whoever is on a quickest ride enters Bridge–School at minute 6 and leaves it at minute 15; there is no other way to use it and still arrive at 20. So draw each street as the stretch of time during which it is ridden.

![Six streets drawn as bars on a scale of twenty minutes; two of them overlap no other bar](11-street-times.svg)
<p align="center">Figure 14: The streets of the quickest rides as stretches of time; at minutes 0 to 6 there is only one street to be on, and afterwards there are always two</p>

Every quickest ride fills the whole scale from 0 to 20 without a gap, since at each moment the courier is on some street. If a street's bar overlaps no other bar, then at that moment every quickest ride is on that street. If it does overlap another, then the ride that uses the other street cannot be on this one, for nobody is on two streets at once. So the streets wanted are the bars that overlap nothing. The graph has become a problem from Chapter 5: sort by start, and remember the latest end so far.

### Python
```python
def times_from(streets, start):
    leaving = {}
    for here, there, minutes in streets:
        leaving.setdefault(here, []).append((there, minutes))
    best, waiting = {start: 0}, [(0, start)]
    while waiting:
        time, place = heapq.heappop(waiting)
        if time > best[place]:
            continue
        for there, minutes in leaving.get(place, []):
            if time + minutes < best.get(there, float("inf")):
                best[there] = time + minutes
                heapq.heappush(waiting, (best[there], there))
    return best


def must_ride(streets, start, finish):
    ahead = times_from(streets, start)
    behind = times_from([(b, a, minutes) for a, b, minutes in streets], finish)
    if finish not in ahead:
        return []
    spans = sorted((ahead[a], ahead[a] + minutes, i)
                   for i, (a, b, minutes) in enumerate(streets)
                   if a in ahead and b in behind
                   and ahead[a] + minutes + behind[b] == ahead[finish])
    must, latest_end = [], 0
    for k, (begins, ends, i) in enumerate(spans):
        next_begins = spans[k + 1][0] if k + 1 < len(spans) else ends
        if latest_end <= begins and ends <= next_begins:
            must.append(i)
        latest_end = max(latest_end, ends)
    return must
```

### JavaScript
```javascript
function earliestFirst() {
  const heap = [];
  const swap = (i, j) => { [heap[i], heap[j]] = [heap[j], heap[i]]; };
  return {
    isEmpty: () => heap.length === 0,
    push(item) {
      let i = heap.push(item) - 1;
      for (let up; i > 0 && heap[i][0] < heap[(up = (i - 1) >> 1)][0]; i = up) swap(i, up);
    },
    pop() {
      swap(0, heap.length - 1);
      const top = heap.pop();
      for (let i = 0; ;) {
        let small = i;
        for (const child of [2 * i + 1, 2 * i + 2]) {
          if (child < heap.length && heap[child][0] < heap[small][0]) small = child;
        }
        if (small === i) return top;
        swap(i, small);
        i = small;
      }
    },
  };
}

function timesFrom(streets, start) {
  const leaving = new Map();
  for (const [here, there, minutes] of streets) {
    if (!leaving.has(here)) leaving.set(here, []);
    leaving.get(here).push([there, minutes]);
  }
  const best = new Map([[start, 0]]);
  const waiting = earliestFirst();
  waiting.push([0, start]);
  while (!waiting.isEmpty()) {
    const [time, place] = waiting.pop();
    if (time > best.get(place)) continue;
    for (const [there, minutes] of leaving.get(place) ?? []) {
      if (time + minutes >= (best.get(there) ?? Infinity)) continue;
      best.set(there, time + minutes);
      waiting.push([time + minutes, there]);
    }
  }
  return best;
}

function mustRide(streets, start, finish) {
  const ahead = timesFrom(streets, start);
  const behind = timesFrom(streets.map(([a, b, minutes]) => [b, a, minutes]), finish);
  if (!ahead.has(finish)) return [];
  const spans = [];
  streets.forEach(([a, b, minutes], i) => {
    if (!ahead.has(a) || !behind.has(b)) return;
    const begins = ahead.get(a);
    if (begins + minutes + behind.get(b) === ahead.get(finish)) spans.push([begins, begins + minutes, i]);
  });
  spans.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2]);
  const must = [];
  let latestEnd = 0;
  spans.forEach(([begins, ends, i], k) => {
    const nextBegins = k + 1 < spans.length ? spans[k + 1][0] : ends;
    if (latestEnd <= begins && ends <= nextBegins) must.push(i);
    latestEnd = Math.max(latestEnd, ends);
  });
  return must;
}
```

The JavaScript version brings its own small heap, `earliestFirst`, and both versions define `times_from`, which gives the quickest time to every place that can be reached. The exercises use it again.

**Complexity.** Two runs of Dijkstra's method and a sort: $O(E \log E)$.

**Edge cases.** If the station cannot be reached, there is nothing to protect and the list is empty. Two parallel streets with the same minutes overlap completely, so neither is essential, and rightly. All times must be greater than 0: a street of 0 minutes has a bar without width, which overlaps nothing and would be reported even if there were three of them side by side. With minutes that are not whole numbers, compare with a small tolerance, because $0.1 + 0.2$ is not quite $0.3$.

**Two questions that sound alike.** Problem 13 asked which links, once lost, make a place unreachable. This one asks which make the way *longer*. On the resurfaced map no single closure cuts the station off. If an interviewer says "critical road", ask which is meant.

## Problem 17: Cues that must keep their distance

A puppet theatre has four cues in its last scene: curtain, drum, lamp and dragon. The director's rules, in seconds:

- the drum comes 2 to 4 seconds after the curtain;
- the lamp comes at least 3 seconds after the drum;
- the dragon comes at least 2 seconds after the lamp;
- the dragon comes at most 8 seconds after the curtain.

Is there a timing that keeps all the rules? One is 0, 2, 5 and 7. The next day the director asks for *at least 4* seconds between lamp and dragon. Is there still one?

**Why it is not Problem 11.** "At least so long after" is a dependency with a duration, and if all rules were like that, a topological order would do. "At most" spoils it. It ties the dragon to the curtain from the other side, and the arrows now run in circles.

**A plausible wrong way.** Take the rules one after the other and move a cue whenever it breaks one. Then moving the dragon breaks something about the lamp, moving the lamp disturbs the drum, and you do not know whether you will ever be finished. As it happens this can be made into a correct method. All it needs is a reason why it stops.

**The insight.** Write every rule in one form: "`b` comes at most so many seconds after `a`". For an "at most" that is what it says. An "at least" is turned round: if the lamp comes at least 3 seconds after the drum, the drum comes at most −3 seconds after the lamp. Every rule is now a link from `a` to `b` with a limit, some of them negative.

Now compare with the quickest times of Problem 7. When the search is over, no street offers an improvement: for each street from `a` to `b`, the time at `b` is at most the time at `a` plus the minutes. That is word for word the form of our rules. *So any table of shortest distances is a timing that keeps them all.*

![Four cues joined by arrows with limits, some negative, and the ring that contradicts itself](11-cues.svg)
<p align="center">Figure 15: Each arrow says how many seconds after its tail the head may come at most; with the director's wish the four thick arrows add up to −1</p>

Where do we measure from? Invent one more cue with a link of cost 0 to every other, as in Problem 15. In the code that means starting with a time of 0 for everybody.

Dijkstra's method is out, since there are negative links. Bellman-Ford uses brute patience: go over all links, improve what can be improved, and repeat. Leave the invented link aside, since it is built into the start. After the first round every distance whose route takes one more link is right, after the second every one that takes two, and so on. A shortest route visits no node twice, so with `n` cues it takes at most $n - 1$ of these links. If the `n`-th round still improves something, no shortest route exists: there is a loop with a negative sum, and going round it makes everything smaller for ever.

And what does such a loop mean for the director? Add its limits. "The dragon at most 8 after the curtain", "the lamp at most −4 after the dragon", "the drum at most −3 after the lamp", "the curtain at most −2 after the drum": together, the curtain comes at most −1 second after the curtain. That is the contradiction in one line. These four rules need 9 seconds and allow 8.

### Python
```python
def cue_times(cues, rules):
    links = []                    # (a, b, limit): b comes at most `limit` seconds after a
    for a, b, least, most in rules:
        links.append((b, a, -least))
        if most is not None:
            links.append((a, b, most))
    time = {cue: 0 for cue in cues}
    came_from, moved = {}, None
    for _ in cues:
        moved = None
        for a, b, limit in links:
            if time[a] + limit < time[b]:
                time[b] = time[a] + limit
                came_from[b] = a
                moved = b
        if moved is None:
            break
    if moved is None:
        first = min(time.values(), default=0)
        return {cue: time[cue] - first for cue in cues}, None
    for _ in cues:
        moved = came_from[moved]
    ring = [moved, came_from[moved]]
    while ring[-1] != moved:
        ring.append(came_from[ring[-1]])
    return None, ring[::-1]
```

### JavaScript
```javascript
function cueTimes(cues, rules) {
  const links = []; // [a, b, limit]: b comes at most `limit` seconds after a
  for (const [a, b, least, most] of rules) {
    links.push([b, a, -least]);
    if (most !== null) links.push([a, b, most]);
  }
  const time = new Map(cues.map((cue) => [cue, 0]));
  const cameFrom = new Map();
  let moved = null;
  for (let round = 0; round < cues.length; round++) {
    moved = null;
    for (const [a, b, limit] of links) {
      if (time.get(a) + limit < time.get(b)) {
        time.set(b, time.get(a) + limit);
        cameFrom.set(b, a);
        moved = b;
      }
    }
    if (moved === null) break;
  }
  if (moved === null) {
    const first = Math.min(...time.values());
    return [Object.fromEntries(cues.map((cue) => [cue, time.get(cue) - first])), null];
  }
  for (let i = 0; i < cues.length; i++) moved = cameFrom.get(moved);
  const ring = [moved, cameFrom.get(moved)];
  while (ring.at(-1) !== moved) ring.push(cameFrom.get(ring.at(-1)));
  return [null, ring.reverse()];
}
```

If the last round moved a cue, follow `came_from` backwards from it `n` times. That is certain to end up inside the loop, and once more round collects it. It is the walk from "What remains when nothing is ready", with "was moved by" in place of "waits for".

For the first set of rules, the times after each round are:

| Round | curtain | drum | lamp | dragon |
| --- | --- | --- | --- | --- |
| start | 0 | 0 | 0 | 0 |
| 1 | −2 | −3 | −2 | 0 |
| 2 | −5 | −5 | −2 | 0 |
| 3 | −7 | −5 | −2 | 0 |
| 4 | no change | | | |

Add 7 to each, so that the first cue is at 0, and you have 0, 2, 5 and 7. With the director's wish, the fourth round still moves a cue, and the function returns the ring lamp, drum, curtain, dragon, lamp.

**Complexity.** Up to `n` rounds over at most `2m` links: $O(n m)$ time. It often stops much sooner, as soon as a round changes nothing.

**Edge cases.** A cue that no rule mentions stays at 0 before the shift and can have any time. "Exactly 5 after" is a rule with least and most both 5. If the times must be whole numbers, nothing changes, as long as the limits are whole: sums of whole numbers are whole.

**Recognising it.** The sign of this family is a set of *differences* with limits, and nothing but differences: this at least so long after that, these two no further apart than so much. Rosters, traffic lights, the positions of holes along a strip of metal. As soon as a rule involves three things at once, or a sum, the graph is of no more help, and you need the methods of linear programming.

## Problem 18: One line from all the hoses

A village fire brigade has collected hoses from three disbanded brigades, and the couplings at their ends come in different sizes. Two hoses can be joined where the sizes are equal. Before the annual exercise somebody asks: can *all* the hoses be joined in one single line? A hose may be laid either way round.

There are five hoses, given by the sizes at their ends in millimetres: 38–52, 52–65, 65–38, 38–45 and 45–75. Yes, they can: 75, 45, 38, 52, 65, 38.

**The slow way.** Try every order of the hoses with every choice of direction. For 10 hoses that is 3.7 thousand million attempts.

**What is a node?** The obvious answer is a hose, with a link between any two that fit together. Then the question reads "is there a walk that visits every node exactly once?", and that question is a famous trap. No fast method is known for it.

Turn the picture round. Let the *sizes* be the nodes and each hose a link between the sizes at its ends. Now a line of hoses is a walk along links, and the question reads "is there a walk that uses every *link* exactly once?" This one is easy. It goes back to Leonhard Euler and his paper of 1736 on the seven bridges of Königsberg. The two questions differ by one word, and almost everything depends on which of them you ask.

**When it is possible.** Look at any size along the line. Every time the line passes through it, one hose arrives and one leaves, which uses up two ends. Only the two loose ends of the whole line are without a partner. So the number of ends of each size must be even, except for two sizes at most. In the example there are three ends of 38, two each of 45, 52 and 65, and one of 75. The odd ones are 38 and 75, and so they are the loose ends of the line. If four sizes were odd, one line could not be enough. And all hoses must hang together somehow, because a line cannot jump.

Euler showed that these conditions are necessary. That they are also sufficient was first proved in print by Carl Hierholzer, in 1873, and his proof is an algorithm.

**A plausible wrong way.** Start at a loose end and keep adding any hose that fits. From 38, take 38–45 and then 45–75. There is no other hose with a 75, and three hoses are left on the grass. A choice was made too early.

**The insight.** The walk can only get stuck at the other loose end, 75. Anywhere else an even number of ends means that there is always a way out after coming in. So the first walk leads from 38 to 75, and what it leaves behind has an even number of ends at every size. Go back along the walk to the last place that has an unused hose, here 38. Take it, and keep going. This time you can only get stuck where you started, because everything is even: 38, 65, 52, 38. That round trip can be *spliced in* at 38, and the line now has all five hoses.

A stack does the splicing without any cutting. Walk forward as long as there is an unused hose, putting each size on the stack. When you are stuck, take the top size off and write it down. That size is final, for nothing leads on from it. Then try again from the size below. Read the notes from either end, and they are the line.

### Python
```python
def hose_line(hoses):
    if not hoses:
        return []
    ends = {}
    for i, (a, b) in enumerate(hoses):
        ends.setdefault(a, []).append((b, i))
        ends.setdefault(b, []).append((a, i))
    odd = [size for size in ends if len(ends[size]) % 2 == 1]
    if len(odd) > 2:
        return None
    used = [False] * len(hoses)
    walk, line = [odd[0] if odd else hoses[0][0]], []
    while walk:
        here = walk[-1]
        while ends[here] and used[ends[here][-1][1]]:
            ends[here].pop()
        if ends[here]:
            there, i = ends[here].pop()
            used[i] = True
            walk.append(there)
        else:
            line.append(walk.pop())
    return line if len(line) == len(hoses) + 1 else None
```

### JavaScript
```javascript
function hoseLine(hoses) {
  if (hoses.length === 0) return [];
  const ends = new Map();
  hoses.forEach(([a, b], i) => {
    if (!ends.has(a)) ends.set(a, []);
    ends.get(a).push([b, i]);
    if (!ends.has(b)) ends.set(b, []);
    ends.get(b).push([a, i]);
  });
  const odd = [...ends.keys()].filter((size) => ends.get(size).length % 2 === 1);
  if (odd.length > 2) return null;
  const used = new Array(hoses.length).fill(false);
  const walk = [odd.length > 0 ? odd[0] : hoses[0][0]];
  const line = [];
  while (walk.length > 0) {
    const here = ends.get(walk.at(-1));
    while (here.length > 0 && used[here.at(-1)[1]]) here.pop();
    if (here.length > 0) {
      const [there, i] = here.pop();
      used[i] = true;
      walk.push(there);
    } else line.push(walk.pop());
  }
  return line.length === hoses.length + 1 ? line : null;
}
```

| The stack, `walk` | Written down, `line` |
| --- | --- |
| 38, 45, 75 | |
| 38 | 75, 45 |
| 38, 65, 52, 38 | 75, 45 |
| empty | 75, 45, 38, 52, 65, 38 |

![Coupling sizes as points and hoses as numbered links between them, in the order of the finished line](11-hoses.svg)
<p align="center">Figure 16: Each hose is a link between two sizes; the numbers give its place in the finished line, and the round trip 3, 4, 5 was spliced in at 38</p>

**Complexity.** Every hose is walked once and every size leaves the stack once for each time it entered: $O(n)$. The check for an unused hose looks at each entry of `ends` once, because used entries are thrown away as they are met.

**Edge cases.** No hoses make an empty line. A hose with the same size at both ends adds two to that size and can be laid anywhere the size occurs. If the hoses fall into two groups with no common size, the walk ends before all are used, and the length of the line gives it away. That test at the end replaces a separate search.

**Follow-ups.** *What if a hose may only be laid one way round?* Then each size must be entered as often as it is left. The only exception allowed is a pair: one size left once more than it is entered, the start, and one entered once more than it is left, the finish. *How many lines are needed if one is not enough?* If the hoses hang together, half as many as there are odd sizes. *What if every street of a town must be gritted, and driving a street twice is allowed but costs time?* Then the odd crossroads have to be paired off as cheaply as possible, which is known as the postman's problem and still has an efficient solution.

## Problem 19: A game on stepping stones

Two children play in a garden with eight stepping stones. Arrows painted on the stones say where one may go from each. A single wooden duck stands on one of the stones, and the children take turns to move it along an arrow. Whoever cannot move loses. For each stone: does the child whose turn it is win, lose, or can the game go on for ever?

```text
A -> G, E     B -> C, E     C -> D, B     D -> E, C
E -> F, D     F -> G        G -> H        H -> (nothing)
```

**The slow way, which does not end.** Write a function `wins(stone)`, true if some move leads to a stone where the opponent does not win. Chapter 13 uses this idea for its two antique dealers. There, each move made the row of crates shorter. Here the duck can go from B to C, to D, and back to C, and the function calls itself for ever. Storing results does not help, for no result is ever ready. Nor may you assume "false" for a stone that is still being worked out, because that turns some endless games into wins.

**The insight.** Start from what is certain, and work backwards along the arrows. On H the player to move has lost. From G one can move the duck to H, so on G the player wins. In general:

- a stone with a move to a *losing* stone is a winning stone, and one such move is enough;
- a stone whose moves *all* lead to winning stones is a losing stone, and that is certain only when the last of them has been settled.

The second rule is the count of Problem 5. Keep for each stone the number of moves not yet known to be bad, reduce it each time one of them turns out to lead to a winning stone, and when it reaches 0 the stone is lost.

| Settled stone | Stones that lead to it | What follows |
| --- | --- | --- |
| H loses | G | G wins |
| G wins | A, F | A has one move left; F has none left, so F loses |
| F loses | E | E wins |
| E wins | A, B, D | A has no move left, so A loses; B and D have one left |
| A loses | none | |

The queue is now empty, and B, C and D have not been settled. Those are the draws. Why? Each of them still has a move to another unsettled stone, or it would have been settled as lost. And none of them has a move to a losing stone, or it would have been settled as won. So a player on one of these stones can always stay among them and can never do better. The child who leaves the circle, by moving to E, hands over the win.

### Python
```python
def stepping_stones(moves):
    arrive_from = {stone: [] for stone in moves}
    open_moves = {stone: len(onward) for stone, onward in moves.items()}
    for stone, onward in moves.items():
        for there in onward:
            arrive_from[there].append(stone)
    result = {stone: "loses" for stone in moves if not moves[stone]}
    queue = deque(result)
    while queue:
        stone = queue.popleft()
        for earlier in arrive_from[stone]:
            if earlier in result:
                continue
            open_moves[earlier] -= 1
            if result[stone] == "loses":
                result[earlier] = "wins"
            elif open_moves[earlier] == 0:
                result[earlier] = "loses"
            else:
                continue
            queue.append(earlier)
    return {stone: result.get(stone, "draws") for stone in moves}
```

### JavaScript
```javascript
function steppingStones(moves) {
  const stones = Object.keys(moves);
  const arriveFrom = new Map(stones.map((stone) => [stone, []]));
  const openMoves = new Map(stones.map((stone) => [stone, moves[stone].length]));
  for (const stone of stones) for (const there of moves[stone]) arriveFrom.get(there).push(stone);
  const queue = stones.filter((stone) => moves[stone].length === 0);
  const result = new Map(queue.map((stone) => [stone, "loses"]));
  for (const stone of queue) {
    for (const earlier of arriveFrom.get(stone)) {
      if (result.has(earlier)) continue;
      openMoves.set(earlier, openMoves.get(earlier) - 1);
      if (result.get(stone) === "loses") result.set(earlier, "wins");
      else if (openMoves.get(earlier) === 0) result.set(earlier, "loses");
      else continue;
      queue.push(earlier);
    }
  }
  return Object.fromEntries(stones.map((stone) => [stone, result.get(stone) ?? "draws"]));
}
```

![Eight stones with arrows, shaded by result; three of them form a circle of draws](11-stones.svg)
<p align="center">Figure 17: Numbers give the order in which the stones were settled, starting from H; B, C and D are never settled, and those are the draws</p>

**Complexity.** Every stone is settled at most once, and each arrow is looked at once, from its far end: $O(V + E)$.

**Edge cases.** A stone with an arrow to itself and no other is a draw: the player can pass the time on it for ever. Every stone must be a key, H included.

**Follow-ups.** *Which move should the winner make?* When a stone is settled as winning, note the losing stone that settled it. Because the queue settles stones in order of their distance from the end, that move also wins as quickly as possible. *What if the position also depends on whose turn it is*, as when one child moves the duck and the other a goose? Make the node a triple: both animals and the player to move. The rules stay the same.

Working backwards from the end of a game is called *retrograde analysis*. It is how tables of perfect play are made for the last stages of board games. The proof, published in 2007, that draughts on the 8 by 8 board is a draw between perfect players used such a table for every position with ten pieces or fewer, about $3.9 \times 10^{13}$ of them.

## Change the graph, keep the algorithm

Look back over the last twelve problems. A few of them needed a new algorithm. Most needed a different graph, and after that something from the first seven would do. Seven changes come up often enough to be worth trying one after another when you are stuck.

| Change | Used in | Try it when |
| --- | --- | --- |
| Put more into the node | The breath in the cave; both jugs | What may happen next depends on more than the place |
| Give each direction its own cost | The garden signs | A move is possible both ways, at different prices |
| Swap nodes and links | The hoses | The things to be used up are what connects, and not what is connected |
| Invent a node | The sky; the start of the cues; several robots | There are many starts, or a price for standing alone |
| Turn the arrows round | The way to the station; the stepping stones | You know the end, and the starts are many |
| Shrink a group to one node | The allotment | Inside the group everybody is equal |
| Leave the map | The streets as stretches of time | Only the distances matter for the question |

Here is one more example, small enough to do in your head. A walker crosses a town in which the *squares* charge a toll, and the streets are free. Dijkstra's method wants its costs on the links. Charge the toll on entering: every street into a square gets that square's price. She never enters the square where she starts, so its toll, if there is one, is added at the end. If a square may be passed only a limited number of times, moving the cost does not help. Then split the square into two, "arriving" and "leaving", joined by one link that carries the limit. With that trick, methods made for links work for nodes.

The order of work in an interview follows from this. Say what the nodes are. Say what the links are and what they cost. Then ask of the graph you have just described: if two different histories lead to the same node, does the rest depend on which it was? If it does, the node is too small. If it does not, take the simplest algorithm that fits the costs, and write it without changing a line.

## Counting the steps

The costs so far were argued. Three small experiments count them.

### Routes against squares

Problem 2 says that trying every route is hopeless because their number grows exponentially. Here is the number. On an open square floor, `count_routes` walks every route from one corner to the opposite one that never steps on a square twice, and counts the routes and the steps taken.

### Python
```python
def count_routes(size):
    used = [[False] * size for _ in range(size)]
    routes = steps = 0

    def walk(r, c):
        nonlocal routes, steps
        steps += 1
        if (r, c) == (size - 1, size - 1):
            routes += 1
            return
        used[r][c] = True
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < size and 0 <= nc < size and not used[nr][nc]:
                walk(nr, nc)
        used[r][c] = False

    walk(0, 0)
    return routes, steps
```

### JavaScript
```javascript
function countRoutes(size) {
  const used = Array.from({ length: size }, () => new Array(size).fill(false));
  let routes = 0;
  let steps = 0;
  const walk = (r, c) => {
    steps++;
    if (r === size - 1 && c === size - 1) {
      routes++;
      return;
    }
    used[r][c] = true;
    for (const [nr, nc] of [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]) {
      if (nr >= 0 && nr < size && nc >= 0 && nc < size && !used[nr][nc]) walk(nr, nc);
    }
    used[r][c] = false;
  };
  walk(0, 0);
  return [routes, steps];
}
```

| Floor | Routes | Steps to walk them all | Squares seen by breadth-first search |
| --- | --- | --- | --- |
| 2 × 2 | 2 | 5 | 4 |
| 3 × 3 | 12 | 51 | 9 |
| 4 × 4 | 184 | 1,271 | 16 |
| 5 × 5 | 8,512 | 90,111 | 25 |
| 6 × 6 | 1,262,816 | 18,470,411 | 36 |

For the last row the JavaScript version ran for between four and five seconds on one laptop. The next floor has about 576 million routes. A breadth-first search on a floor of 200 by 200 squares took about 0.15 seconds in Python on the same machine. The search does not walk routes faster. It never walks them at all: it asks one question of each square, and the answer covers every route that passes through it.

### What the two habits are worth

Problem 6 keeps its chains of pointers short with two habits, joining by size and halving the path. Do you need both? `pointer_steps` lays a list of cables with either habit switched on or off, and counts how many pointers are followed.

### Python
```python
def pointer_steps(villages, cables, by_size, halving):
    parent, size, steps = list(range(villages)), [1] * villages, 0

    def find(v):
        nonlocal steps
        while parent[v] != v:
            steps += 1
            if halving:
                parent[v] = parent[parent[v]]
            v = parent[v]
        return v

    for a, b in cables:
        root_a, root_b = find(a), find(b)
        if root_a != root_b:
            if by_size and size[root_a] < size[root_b]:
                root_a, root_b = root_b, root_a
            parent[root_b] = root_a
            size[root_a] += size[root_b]
    return steps
```

### JavaScript
```javascript
function pointerSteps(villages, cables, bySize, halving) {
  const parent = Array.from({ length: villages }, (_, v) => v);
  const size = new Array(villages).fill(1);
  let steps = 0;
  const find = (v) => {
    while (parent[v] !== v) {
      steps++;
      if (halving) parent[v] = parent[parent[v]];
      v = parent[v];
    }
    return v;
  };
  for (const [a, b] of cables) {
    let [rootA, rootB] = [find(a), find(b)];
    if (rootA === rootB) continue;
    if (bySize && size[rootA] < size[rootB]) [rootA, rootB] = [rootB, rootA];
    parent[rootB] = rootA;
    size[rootA] += size[rootB];
  }
  return steps;
}
```

For 1,000 villages, try two lists. In the first, village 0 is joined with 1, then with 2, with 3 and so on to 999. The second has 4,000 cables between villages picked at random.

| Habits | 0 with 1, 2, 3, … | 4,000 random cables |
| --- | --- | --- |
| Neither | 498,501 | 719,355 |
| By size only | 998 | 12,336 |
| Halving only | 998 | 9,980 |
| Both | 998 | 6,844 |

Without either, the first list hangs the whole network under the newcomer each time, and village 0 sits at the end of a chain that grows by one: $1 + 2 + \ldots + 998$ steps. Random cables, which one might have hoped would be kinder, are no better. One habit, whichever it is, removes nearly all the cost. The second takes off roughly another third to a half of what is left. If you are short of time in an interview, write one of them and mention the other.

### Searching from both ends

When the graph is too large to search and only one route is wanted, start from the start *and* from the goal, and stop when the two searches meet. How much this saves depends on how fast the rings grow, and the difference is worth seeing.

For a fast one, take a shelf with eight books, A to H, in any order. A move takes out a run of neighbouring books and puts it back the other way round. The states are the 40,320 orders, and from each there are 28 moves. For a slow one, take a robot on an endless open floor.

### Python
```python
def search_both_ends(next_states, start, goal, both_ends):
    if start == goal:
        return 0, 1
    rings = [[start], [goal]]         # the newest ring on each side
    seen = [{start}, {goal}]
    moves = 0
    while rings[0] and rings[1]:
        moves += 1
        side = 1 if both_ends and len(rings[1]) < len(rings[0]) else 0
        ring = []
        for state in rings[side]:
            for there in next_states(state):
                if there in seen[1 - side]:
                    return moves, len(seen[0]) + len(seen[1])
                if there not in seen[side]:
                    seen[side].add(there)
                    ring.append(there)
        rings[side] = ring
    return None, len(seen[0]) + len(seen[1])


def shelf_turns(shelf):
    return [shelf[:i] + shelf[i:j][::-1] + shelf[j:]
            for i in range(len(shelf)) for j in range(i + 2, len(shelf) + 1)]
```

### JavaScript
```javascript
function searchBothEnds(nextStates, start, goal, bothEnds) {
  if (start === goal) return [0, 1];
  const rings = [[start], [goal]]; // the newest ring on each side
  const seen = [new Set([start]), new Set([goal])];
  let moves = 0;
  while (rings[0].length > 0 && rings[1].length > 0) {
    moves++;
    const side = bothEnds && rings[1].length < rings[0].length ? 1 : 0;
    const ring = [];
    for (const state of rings[side]) {
      for (const there of nextStates(state)) {
        if (seen[1 - side].has(there)) return [moves, seen[0].size + seen[1].size];
        if (seen[side].has(there)) continue;
        seen[side].add(there);
        ring.push(there);
      }
    }
    rings[side] = ring;
  }
  return [null, seen[0].size + seen[1].size];
}

function shelfTurns(shelf) {
  const turns = [];
  for (let i = 0; i < shelf.length; i++) {
    for (let j = i + 2; j <= shelf.length; j++) {
      turns.push(shelf.slice(0, i) + [...shelf.slice(i, j)].reverse().join("") + shelf.slice(j));
    }
  }
  return turns;
}
```

| Search | Answer | States seen from one end | From both ends |
| --- | --- | --- | --- |
| Shelf DCHBEGAF to ABCDEFGH | 5 moves | 35,944 | 2,814 |
| Floor, 20 squares across and 20 up | 40 moves | 3,161 | 1,641 |
| Floor, 40 across and 40 up | 80 moves | 12,721 | 6,481 |

![Bars for the states in each ring of the shelf puzzle, searched from one end and from both](11-both-ends.svg)
<p align="center">Figure 18: Rings of the shelf puzzle; from one end the search must go through rings of thousands, from both ends it stops while the rings are still small</p>

On the shelf, the rings from one end hold 1, 28, 487, 4,642 and 16,445 orders. Two searches that each go two rings deep have seen 516 orders each, and then need part of one more ring. On the floor, ring `d` has only `4d` squares, so the area seen grows with the square of the distance. Half the distance is a quarter of the area, and there are two of them: half the work, and no more. Double-ended search is for graphs that branch, such as puzzles, and hardly worth the trouble on a map.

Two conditions are easily overlooked. You must know the goal itself, and not only how to recognise it. And you must be able to run the moves backwards. Turning a run of books back is the same kind of move, so the shelf is easy; with one-way links the second search has to use the reversed ones. The program above always extends the smaller of the two rings, and it checks for a meeting at every new state, before moving on to the next ring.

## Debugging clinic

Six broken programs follow. Each looks sensible and gives right answers on some inputs. Try to name the smallest input on which each fails before you read on.

### 1. Right answer, wrong speed

```text
queue = [(start, 0)]; seen = {}
while queue is not empty:
    square, moves = take from the front
    if square == goal: return moves
    add square to seen
    for each open neighbour not in seen:
        put (neighbour, moves + 1) in the queue
```

No input gives a wrong answer. The square is marked when it *leaves* the queue. By then its other neighbours have put it in as well, once each, and each copy is expanded in its turn. On an open floor every square is queued once for each shortest route that leads to it.

| Open floor, corner to corner | Squares | Entries queued |
| --- | --- | --- |
| 3 × 3 | 9 | 19 |
| 4 × 4 | 16 | 69 |
| 6 × 6 | 36 | 923 |
| 8 × 8 | 64 | 12,869 |

The entries nearly quadruple with every step in size. The formula is $\binom{2n}{n} - 1$, which for a floor of 20 by 20 comes to 137,846,528,819. Such a program passes the example, passes the small tests, and never comes back from the large one. The cure is one line in another place: add the neighbour to `seen` at the moment it is put in the queue.

### 2. Joining the wrong villages

```text
for a, b in cables:
    if find(a) != find(b):
        parent[a] = b
```

Three villages and the cables 0–1 and 0–2 are enough. The first cable makes 1 the parent of 0. The second overwrites it: now 2 is the parent of 0, and village 1 has been forgotten. The program counts two networks, and there is one.

It is the *representatives* that must be joined, `parent[find(a)] = find(b)`. A representative has no parent to lose. The program is right for as long as each `a` happens to be its own representative, and a chain such as 0–1, 1–2, 2–3 never shows the fault.

### 3. A circle in a straight line

Is there a circle in an undirected network?

```text
for each platform not yet seen: search from it
    for there in neighbours of here:
        if there in seen: return "circle"
        add there to seen and to the stack
```

Two platforms and one walkway: the search goes from 0 to 1, looks at 1's neighbours, finds 0, which has been seen, and reports a circle. In an undirected graph every link can be seen from both ends.

The usual repair is to ignore the platform you came from. For this question it is enough, even with *two* walkways between the same platforms, which do make a circle: the second one is noticed from the platform where the pair begins. But the habit does not carry over. In Problem 13 the same line makes the double walkway between 6 and 7 look weak, because there the question is asked from the far end. Comparing walkways, not platforms, is right in both places. Or use no search at all: lay the walkways one by one with union-find, and the first wasted one closes a circle.

### 4. Home too early

```text
time, place = pop the smallest from the heap
for there, minutes in streets from place:
    if time + minutes < best[there]:
        best[there] = time + minutes
        if there == finish: return best[there]
        push (best[there], there)
```

It looks like a clever saving: stop as soon as the finish has been reached. Take the streets A to B with 3 minutes, A to C with 1, and C to B with 1. From A, the program sees B for 3 minutes and returns 3. The way through C takes 2.

A place is settled when it *comes out* of the heap and not when it goes in. Breadth-first search may stop at first sight, because there all links cost the same, and that is probably where the habit comes from.

### 5. Two ferries for the price of one

What is the cheapest journey with at most `legs` ferries?

```text
fare = {start: 0}
repeat legs times:
    for a, b, price in ferries:
        if a in fare and fare[a] + price < fare[b]:
            fare[b] = fare[a] + price
return fare[finish]
```

With ferries A to B for 1 and B to C for 1, and `legs = 1`, it returns a fare of 2 for getting from A to C. That journey needs two ferries. Within a single round, the fare to B was improved and then used at once.

Swap the two ferries in the list and the answer is right, so the fault depends on the order of the input. That is a mean property in a test. The rounds of Bellman-Ford may run ahead when only the cheapest route matters, as in Problem 17. When the *number* of links is limited, each round must read a copy of the fares as they were at its start. It is the same mistake as reusing a row too early in Chapter 13.

### 6. One need, listed twice

```text
blocked_by[step] = length of needs[step]
for other in set(needs[step]): add step to unlocks[other]
...
when a step is done: for later in unlocks[step]: blocked_by[later] -= 1
```

Let icing need baking, with the need written down twice. The count for icing is 2, and `unlocks` mentions it once. Baking is done, the count falls to 1, and the program reports a circle of dependencies in a plan of two steps.

Either both sides must drop repeats or neither. `build_order` keeps them on both sides, and the interview solution further on drops them on both. The difference between a list and a set is a common source of such faults, since each side looks right when read alone.

### A table that can be checked

Suppose somebody hands you a table of quickest times from the depot and claims that it is right. You can check that without computing it again. Two conditions are enough, provided that every street takes more than 0 minutes:

- no street offers an improvement: for each street from a place in the table, the time at its end is at most the time at its start plus the minutes;
- every time is explained: for each place except the start there is some street that gives exactly this time.

The first says that no time is too *large*: follow any route from the start, street by street, and the time at the end is never more than the route's length. The second says that none is too *small*: walk back from a place along the streets that explain it, and since the times fall at each step, you arrive at the start, having travelled a real route of exactly that length.

### Python
```python
def first_wrong_time(streets, start, times):
    if times.get(start) != 0:
        return start
    explained = {start}
    for here, there, minutes in streets:
        if here not in times:
            continue
        if there not in times or times[there] > times[here] + minutes:
            return there                      # a street leads there sooner
        if times[there] == times[here] + minutes:
            explained.add(there)
    for place in times:
        if place not in explained:
            return place                      # no street accounts for this time
    return None
```

### JavaScript
```javascript
function firstWrongTime(streets, start, times) {
  if (times.get(start) !== 0) return start;
  const explained = new Set([start]);
  for (const [here, there, minutes] of streets) {
    if (!times.has(here)) continue;
    const arrival = times.get(here) + minutes;
    if (!times.has(there) || times.get(there) > arrival) return there; // a street leads there sooner
    if (times.get(there) === arrival) explained.add(there);
  }
  for (const place of times.keys()) {
    if (!explained.has(place)) return place; // no street accounts for this time
  }
  return null;
}
```

The function returns a place at which the table contradicts the map, or nothing if it is right. The error itself may lie at a neighbour. It is a test for any shortest-path program, however large the input, and it does not share a single idea with the heap whose work it checks. A few lines like these, run on some random maps, are worth more than ten examples worked by hand.

### Tests that need no answers

| Change the input like this | The answer should |
| --- | --- |
| Shuffle the list of links | Stay the same (or be an equally good route or order) |
| Reverse every one-way link and swap start and finish | Stay the same distance |
| Add a node without links | Give one more group, and leave everything else alone |
| Add a street | Never make a quickest time longer |
| Double every cost | Double every distance and leave the routes alone |
| Turn every sign in the garden | Exchange the numbers from gate to café and from café to gate |
| Double every walkway of the fish farm | Leave no weak walkway |

Shuffling the links exposes program 5 at once. Doubling the walkways exposes any version of Problem 13 that skips the platform instead of the walkway.

### Common slips

- Using depth-first search for "fewest moves". It finds *a* route, not the shortest.
- Using breadth-first search when links have different costs. It counts links, not minutes.
- Forgetting nodes with no links, such as Hal in Problem 1, because they appear in no link.
- Putting arrays into a JavaScript `Set` and expecting it to compare their contents. Turn them into numbers or strings.
- Treating a *done* step as a circle in a directed graph. Only a step still on the current path is.
- Applying Dijkstra's algorithm to a graph with negative costs.
- Adding a one-way link in both directions, or a two-way link in one. Say aloud which it is when you write the loop that builds the map.

## Which pattern is it?

Twelve short descriptions, all invented. For each, say what a node is and what a link is before you name an algorithm. One of them is no graph problem at all, and for three of the others no fast method is known.

**1.** *An encyclopedia has 80,000 entries, and each lists others under "see also". Starting from "Lighthouse", which entries can a reader get to?*

Reachability: entries are nodes, references are one-way links, and one search with either container does it in $O(V + E)$. "Can get to" does not ask for a shortest way. If it asked for the fewest references followed, the queue would be needed.

**2.** *A diver photographs a reef in squares. Each square of the photograph is marked as coral or sand. How large is the biggest unbroken patch of coral?*

Connected components on a grid, as in Problem 1, with the size counted as each patch is flooded. No list of links is built: the neighbours of a square are computed when it is visited.

**3.** *All through the summer a beekeeper receives reports that two hives have exchanged bees. At any moment she may ask how many separate groups of hives there are.*

Union-find, Problem 6. The questions are mixed with the reports, and running a new search for each would repeat almost all of the last one. The number of groups starts at the number of hives and falls by one with each report that joins two groups.

**4.** *A glossary defines some of its terms by means of others. In what order should they be printed so that no definition uses a word that has not been defined?*

Topological order. There may be none, and then the editor wants to see the circle, as the baker did in Problem 5. If she is allowed to print the terms of a circle together on one page, the groups of Problem 12 are the pages.

**5.** *On a frozen pond a puck slides in a straight line until something stops it. Rocks lie here and there. In how few pushes can it be brought to rest on a given square?*

Breadth-first search, but a neighbour is not the next square. It is the square where the puck *stops*. Each push is one link, however far the puck goes. Whoever makes each square passed into a node will count squares, and will also let the puck stop in the middle of the ice.

**6.** *A mountain has streams that run downhill and join, and every stream has a known flow at its source. How much water passes each junction?*

A tree, Chapter 10, as long as streams only join and never split: each junction has one way out. The answer at a junction is the sum of the answers above it. If streams could divide round an island and meet again, it would be a graph without loops, and the sums would have to be taken in topological order.

**7.** *Twelve museums, a table of travelling times between each pair, and one day to visit them all. In which order?*

Every *node* once, so not the hose problem. No fast method is known. With twelve museums a table over the sets already visited does it, as in Chapter 13. With forty, you must be content with a good tour instead of the best.

**8.** *Guests are to sit at three tables. A list says which pairs must not share a table.*

It looks like the two walls of Problem 8, but with a third wall nothing is forced any more. Backtracking, Chapter 12, with the guest who has the most enemies first. Say in the interview that with two tables you would have had a linear method; knowing where the border runs is worth as much as the code.

**9.** *A postman walks along every street of a village exactly once and may finish anywhere. Is that possible, and where should he start?*

Every *link* once: Problem 18. Count the streets at each corner. No odd corners, and he may start anywhere and will finish there; two, and he must start at one of them and finish at the other; more, and it cannot be done.

**10.** *A row of 100,000 allotment beds, each with a number of snails. For many questions of the form "from bed `i` to bed `j`", how many snails?*

No graph. Neighbouring beds could be linked, but nothing is gained: there is only one route from `i` to `j`. Running totals, Chapter 4. A row, or any structure in which routes never fork, is a reason to put the graph away.

**11.** *A row of wooden letters hangs on hooks, and certain pairs of hooks are joined by a cord that lets their letters be exchanged, as often as you like. What is the first arrangement in the alphabet that can be reached?*

Hooks are nodes and cords are links. Within a connected group any arrangement at all can be produced, since a letter can be passed along from hook to hook and the disturbance undone behind it. So: find the groups, with union-find or a search, and give the letters of each group to its hooks in alphabetical order. The states of the row are far too many to search. The hooks are few.

**12.** *A walker wants the longest route through a national park that visits no hut twice.*

This is the one with no fast method known, although it differs from "the shortest route" by a single word. The argument for shortest routes fails: the best continuation from a hut depends on which huts have been used. If all the paths went downhill, there would be no loops, and the longest route would be as easy as the lifeboat's plan. Ask about loops before you give up.

Three questions settle most of these. *Must I use every node, every link, or neither?* Neither is a route, every link is Euler's problem, and every node is hard. *Do the links appear over time, or are they all there from the beginning?* The first points to union-find. *Can I come back to where I was?* If not, one pass in topological order answers nearly anything, even questions that are hopeless on a graph with loops.

## Explaining it in an interview

Start by naming the parts aloud: "Each square is a node, each step is a link, links go both ways and all cost the same." That sentence picks the algorithm, and shows that you chose it and did not guess.

Then state why the algorithm is correct in one line. For breadth-first search: "It explores in rings of increasing distance, so the first time it reaches the goal is the shortest." For Dijkstra: "Costs are not negative, so the closest place in the heap can never be improved by a detour." For topological sort: "A step is ready once everything it needs is done; if steps remain when nothing is ready, they form a circle." For Kruskal: "The cheapest link between two camps can always be exchanged into a best plan."

Give the cost as $O(V + E)$, saying what $V$ and $E$ are here; for a grid that is $O(R \cdot C)$. If the node is more than a place, multiply it out: "a chamber and a count up to `k`, so $V$ times $k + 1$ nodes". Mention where you mark nodes as seen, because interviewers watch for that bug.

Finally, say what the program returns when the answer is no. "It returns the circle" costs a few more lines than "it returns false", and it usually starts a better conversation.

### Follow-up questions

**How would you return the route, not just its length?** Keep a map from each node to the node it was first reached from. When the goal is reached, follow the map back to the start and reverse the list. It costs $O(V)$ more space. If the node is a pair or a triple, the map must be keyed by the whole of it, as in Problem 10.

**The graph has a billion nodes. What now?** For a single route, run breadth-first search from both ends and stop when the frontiers meet: with 10 neighbours per node and an answer 6 links away, that explores about $2 \times 10^3$ nodes instead of $10^6$. With costs, use A*, which is Dijkstra with an estimate of the remaining distance added to each priority. The estimate must never be too high, or the route found may not be the best. For connectivity across a stream of links, union-find needs only one pointer per node.

**Can union-find replace a search for Problem 1?** Yes. Union every friendship and count the representatives. It is just as fast, and better when friendships arrive one at a time. A search is better if you also need the members of each circle in order.

**What if links are removed as well as added?** Union-find cannot take back a joint once the paths have been shortened. If all the removals are known in advance, run time backwards, and they become additions; exercise 7 does that. If they are not, the honest answer is that data structures for it exist but are complicated, and that a fresh search after each removal may well be fast enough. Ask how often it happens.

**Can the search be run on several machines?** Breadth-first search can, ring by ring: every machine expands its own nodes, sends the neighbours it finds to the machines that own them, and waits for the others before the next ring. Depth-first order is much harder to share out, because each step depends on everything before it. That is one reason to prefer the methods here that need only plain reachability, such as the two passes of Problem 12.

## Two mock interviews

The first goes well from the start. In the second the candidate begins with an idea that sounds right, finds out that it is wrong, and gets home all the same.

### The archaeologists' trenches

**Interviewer:** Archaeologists have dug several trenches on one site. In each trench they note the layers of soil from top to bottom. The same layer can turn up in several trenches, but no trench shows them all. We want one list of all the layers, from top to bottom, that agrees with every trench.

**Candidate:** Let me make up a small example to see that I have understood. Trench one shows turf, ash, clay. Trench two shows turf, sand, clay, flint. Then turf, ash, sand, clay, flint would be a valid list.

**Interviewer:** Yes. Is it the only one?

**Candidate:** No. Nothing tells me whether ash lies above sand. Turf, sand, ash, clay, flint agrees with both trenches too. Do you want any valid list, or do you want to know that it is not certain?

**Interviewer:** Begin with any valid list. Then we shall talk about certainty.

*The question about the second list was worth asking early. It shows that the candidate looks at the output as well as the input, and it tells the interviewer where the conversation can go.*

**Candidate:** The layers are nodes. In a trench, each layer lies above the next one, and that gives me a one-way link from the upper to the lower. I only need the links between neighbours in a trench: turf above ash and ash above clay already imply turf above clay. Then I want an order in which every link points forwards, so a topological sort. I count for each layer how many layers are known to lie directly above it. Those with a count of zero can come next. When I put one in the list, I reduce the count of everything directly below it.

**Interviewer:** What if two trenches show the same pair?

**Candidate:** Turf above ash twice, say. If I count it twice, I have to reduce it twice. It is safest to keep the links in a set, and to raise the count only when the link is new.

**Interviewer:** And what if the notes contradict each other?

**Candidate:** One trench has ash above clay and another has clay above ash. Then there is a loop, and none of the layers in it ever reaches zero. The list comes out shorter than the number of layers, and I return nothing. That can really happen. Ground can be turned over.

*A real cause for the bad input makes the edge case more than a formality.*

**Interviewer:** Good. Now certainty. When is the list the only possible one?

**Candidate:** At each step I choose among the layers whose count is zero. If there is never more than one, I never had a choice, so the list is forced. If there are two at some moment, either could come first, and there are at least two lists.

**Interviewer:** Are you sure about the second half? Could the choice be only apparent?

**Candidate:** Let me check. Both have a count of zero, so everything above either of them has been placed. So neither is above the other, not even through other layers in between, because those would still be waiting. I can put them in either order and carry on as before, and both lists are valid. So the choice is real.

*The interviewer pushed at an "if and only if", and the candidate proved the half that had been taken for granted. Doing so in three sentences is the best moment of this interview.*

**Interviewer:** The archaeologists have money for one more trench. How does your program help them?

**Candidate:** Whenever there are at least two layers in the queue, the first two of them are a pair whose order is not known. I can return those pairs. With the example, the queue holds ash and sand after turf has been taken. So the advice is to dig where both of those are likely to be found.

**Interviewer:** Will one trench always be enough?

**Candidate:** No, with several pairs it need not be. And I return only one pair for each step, not all of them. But if the list of pairs is empty, there is nothing left to settle.

**Interviewer:** Write it, please.

### Python
```python
def settle_layers(trenches):
    below, waiting = {}, {}     # below[layer]: a dictionary, since a set has no fixed order
    for trench in trenches:
        for layer in trench:
            below.setdefault(layer, {})
            waiting.setdefault(layer, 0)
        for upper, lower in zip(trench, trench[1:]):
            if lower not in below[upper]:
                below[upper][lower] = True
                waiting[lower] += 1
    ready = deque(layer for layer in waiting if waiting[layer] == 0)
    order, open_pairs = [], []
    while ready:
        if len(ready) > 1:
            open_pairs.append((ready[0], ready[1]))
        layer = ready.popleft()
        order.append(layer)
        for lower in below[layer]:
            waiting[lower] -= 1
            if waiting[lower] == 0:
                ready.append(lower)
    if len(order) < len(waiting):
        return None, []
    return order, open_pairs
```

### JavaScript
```javascript
function settleLayers(trenches) {
  const below = new Map();
  const waiting = new Map();
  for (const trench of trenches) {
    for (const layer of trench) {
      if (below.has(layer)) continue;
      below.set(layer, new Set());
      waiting.set(layer, 0);
    }
    for (let i = 1; i < trench.length; i++) {
      const under = below.get(trench[i - 1]);
      if (under.has(trench[i])) continue;
      under.add(trench[i]);
      waiting.set(trench[i], waiting.get(trench[i]) + 1);
    }
  }
  const order = [...waiting.keys()].filter((layer) => waiting.get(layer) === 0);
  const openPairs = [];
  for (let taken = 0; taken < order.length; taken++) {
    if (order.length - taken > 1) openPairs.push([order[taken], order[taken + 1]]);
    for (const lower of below.get(order[taken])) {
      waiting.set(lower, waiting.get(lower) - 1);
      if (waiting.get(lower) === 0) order.push(lower);
    }
  }
  return order.length === waiting.size ? [order, openPairs] : [null, []];
}
```

**Candidate:** Let me run the example. Turf has nothing above it, so the queue is turf alone. Taking it frees ash and sand. Now there are two, so I note the pair ash and sand, and take ash. Clay was waiting for ash and sand, so its count falls from two to one. Taking sand brings it to zero. Then clay, then flint. The order is turf, ash, sand, clay, flint, with one open pair. If I add a trench that shows ash, sand, the list stays the same and there are no open pairs.

**Interviewer:** What does it cost?

**Candidate:** Each entry in the notes is handled once when I build the links and once when they are used up. So it is linear in the total length of the notes, in time and in space.

**Interviewer:** One of the trenches shows only a single layer. Any trouble?

**Candidate:** It gives no links, but the layer must still appear in the list. That is why I enter every layer of the trench in both maps before I look at the pairs. An empty trench adds nothing, and with no trenches at all I return an empty list, which I think is right.

*The node without links is the classic omission in graph questions. The candidate had an answer at once, because the code had been written with it in mind.*

### The sandbank and the tide

**Interviewer:** Some walkers are on a sandbank when the tide comes in. The map is a grid. There is water on some squares, rock on others, the walkers are on one square and the safe steps up the cliff are on another. Every minute the water spreads from each wet square to its four neighbours, except over rock. The walkers move one square a minute. How many minutes can they wait before they set off, and still reach the steps?

**Candidate:** Do they have to be ahead of the water, or may they arrive on a square in the same minute as the water?

**Interviewer:** Strictly ahead. The steps themselves never flood, and water does not pass through them.

**Candidate:** All right. For each square I can compute when the water gets there: breadth-first search from all the wet squares at once. And another breadth-first search gives me the shortest way from the walkers to the steps. Along that way, each square has a flooding time and an arrival time. The smallest difference, minus one, is how long they can wait.

*It is quick, clear, and wrong. The first half is exactly what is needed.*

**Interviewer:** Try it on this map.

```text
. . S . .
. # . . .
. W . . ~
```

**Candidate:** `S` is the steps, `W` the walkers and `~` the water. The water starts at the bottom right. It reaches the square to its left after 1 minute, then the one after that at 2, and the walkers' own square after 3. The square under the steps is wet after 3 as well. The shortest way is right, up, up, three moves. They would be on the first square at minute 1, and it floods at 2. The difference is 1, minus one, so they can wait 0 minutes.

**Interviewer:** Is there anything better?

**Candidate:** Going left is a detour. Left, up, up, right, right, that is five moves. Hm. But it leads away from the water. The square on the left floods at 4, the one above it at 5, the corner at 6. If they wait two minutes, they set off at 2, and their own square floods at 3, so that is fine. They are on the left square at 3, before 4. Then at 4, before 5. The corner at 5, before 6. The next one at 6. When does that flood?

**Interviewer:** You tell me.

**Candidate:** The water comes round by the left, since it cannot pass through the steps, or over the rock. So a minute after the corner, at 7. They are there at 6 and on the steps at 7. So waiting 2 minutes works, by the longer way. My idea was wrong. I took the shortest route and asked how safe it is. The longer route is safer.

*The recovery starts here. The candidate finished the hand calculation, said plainly that the idea was wrong, and named the reason, not just the symptom.*

**Interviewer:** So what now? Will you try all routes?

**Candidate:** No, there are too many. Let me turn the question round. Suppose the waiting time is given, say `w`. Can they make it? That is easy: breadth-first search from the walkers, starting the clock at `w`, and stepping onto a square only if they get there before the water. That is one search.

**Interviewer:** Why is breadth-first search right there? A moment ago the shortest route misled you.

**Candidate:** Because now the clock is fixed. Getting to a square earlier can never hurt: whoever gets there first can do everything a later arrival can do, with more time to spare. So the earliest arrival at each square is the only one that matters, and that is what breadth-first search computes. Before, I was comparing routes for a waiting time I did not know yet.

*This is the condition from "Nearest first is safe", and the interviewer asked for it by describing the earlier mistake. Many candidates would have answered "because all steps cost the same", which is true and does not answer the question.*

**Interviewer:** And how do you find the best `w`?

**Candidate:** If they can make it after waiting `w`, they can make it after waiting less, by the same route. So the answers go yes, yes, yes, no, no, and I can use binary search. The longest wait that could matter is less than the number of squares, because no flooding time is larger than that.

**Interviewer:** What if the water never cuts them off?

**Candidate:** Then even an enormous wait works. I test one wait larger than any flooding time first. If that succeeds, there is no limit, and I return nothing. And if a wait of 0 fails, I return −1. Those are two different answers, and I do not want to mix them up with a wait of 0.

### Python
```python
def last_safe_wait(beach):
    rows, cols = len(beach), len(beach[0])
    squares = [(r, c) for r in range(rows) for c in range(cols)]
    never = float("inf")

    def next_to(r, c):
        for nr, nc in ((r + 1, c), (r - 1, c), (r, c + 1), (r, c - 1)):
            if 0 <= nr < rows and 0 <= nc < cols and beach[nr][nc] != "#":
                yield nr, nc

    tide = {square: 0 for square in squares if beach[square[0]][square[1]] == "~"}
    queue = deque(tide)
    while queue:
        square = queue.popleft()
        for there in next_to(*square):
            if there not in tide and beach[there[0]][there[1]] != "S":
                tide[there] = tide[square] + 1
                queue.append(there)
    walkers = next(sq for sq in squares if beach[sq[0]][sq[1]] == "W")

    def escapes(wait):
        if wait >= tide.get(walkers, never):
            return False
        arrival = {walkers: wait}
        queue = deque([walkers])
        while queue:
            square = queue.popleft()
            if beach[square[0]][square[1]] == "S":
                return True
            for there in next_to(*square):
                if there not in arrival and arrival[square] + 1 < tide.get(there, never):
                    arrival[there] = arrival[square] + 1
                    queue.append(there)
        return False

    if not escapes(0):
        return -1
    low, high = 0, rows * cols + 1    # low is safe; high only if nothing ever cuts them off
    if escapes(high):
        return None
    while high - low > 1:
        middle = (low + high) // 2
        if escapes(middle):
            low = middle
        else:
            high = middle
    return low
```

### JavaScript
```javascript
function lastSafeWait(beach) {
  const rows = beach.length;
  const cols = beach[0].length;
  const at = (square) => beach[Math.floor(square / cols)][square % cols];
  const squares = Array.from({ length: rows * cols }, (_, square) => square);
  const nextTo = (square) => {
    const [r, c] = [Math.floor(square / cols), square % cols];
    return [[r + 1, c], [r - 1, c], [r, c + 1], [r, c - 1]]
      .filter(([nr, nc]) => nr >= 0 && nr < rows && nc >= 0 && nc < cols && beach[nr][nc] !== "#")
      .map(([nr, nc]) => nr * cols + nc);
  };
  const tide = new Array(rows * cols).fill(Infinity);
  const wet = squares.filter((square) => at(square) === "~");
  for (const square of wet) tide[square] = 0;
  for (const square of wet) {
    for (const there of nextTo(square)) {
      if (tide[there] < Infinity || at(there) === "S") continue;
      tide[there] = tide[square] + 1;
      wet.push(there);
    }
  }
  const walkers = squares.find((square) => at(square) === "W");
  const escapes = (wait) => {
    if (wait >= tide[walkers]) return false;
    const arrival = new Map([[walkers, wait]]);
    for (const [square, minute] of arrival) {
      if (at(square) === "S") return true;
      for (const there of nextTo(square)) {
        if (!arrival.has(there) && minute + 1 < tide[there]) arrival.set(there, minute + 1);
      }
    }
    return false;
  };
  if (!escapes(0)) return -1;
  let low = 0; // safe
  let high = rows * cols + 1; // safe only if nothing ever cuts them off
  if (escapes(high)) return null;
  while (high - low > 1) {
    const middle = Math.floor((low + high) / 2);
    if (escapes(middle)) low = middle;
    else high = middle;
  }
  return low;
}
```

**Interviewer:** What does it cost?

**Candidate:** One search for the tide, and one for each step of the binary search. With `R` rows and `C` columns that is $O(R C \log (R C))$. For a map of 1,000 by 1,000 about twenty searches of a million squares.

**Interviewer:** Could you do without the binary search?

**Candidate:** I think so. Work backwards from the steps. For each square, compute the latest minute at which you may stand there and still be saved. On the steps that is unlimited. For a neighbour, it is the smaller of two numbers: one less than the latest minute of the square you go on to, and one less than its own flooding time. I want the largest such value for each square, so I take squares from a heap, the largest first, like Dijkstra with the signs turned. That is a single run. The value on the walkers' square is the answer.

**Interviewer:** Which would you hand in?

**Candidate:** The binary search. It is made of parts that I can test one by one, and the logarithm costs little. If the map were huge I would switch.

*What saved this interview was the small map, worked through to the end. The candidate had been certain. The first idea also contained the right first step, and it was kept. When an idea fails, ask which half of it failed.*

## Notes on Python and JavaScript

**Queues.** In Python, `popleft` on a `deque` takes constant time, while `pop(0)` on a list moves every element that is left. JavaScript's `shift` on an array has the same weakness: on one laptop, emptying a queue of 80,000 entries with it took a few seconds, and every doubling made it at least four times slower. The JavaScript listings here never shift. They keep an index, or they walk the array with `for…of`, which also visits items that are added during the loop.

**Growing what you walk through.** That habit is safe for JavaScript arrays, Maps and Sets, all of which visit entries added on the way. In Python it is safe for lists only. A set or a dictionary that grows during a loop raises an error, "changed size during iteration". Watch out for `defaultdict` in particular: merely *asking* for a missing key adds it.

**Pairs as nodes.** A Python tuple can be a key of a dictionary, so `(row, col)` or `(chamber, held)` works as it stands. JavaScript compares arrays by identity: a `Set` given `[0, 1]` twice holds two entries. Use one number, such as `row * cols + col`, when you know the sizes, and a string with a separator when you do not. Without the separator, 1 and 11 look like 11 and 1.

**Objects that reorder their keys.** A JavaScript object lists keys that look like whole numbers first, in rising order, and only then the others in the order of insertion. If the steps of a plan are called "10", "9" and "2", `buildOrder` starts with "2". The result is still a valid order, but not the one Python gives. When the order of the nodes matters, take a `Map`. Names from outside are another reason to do so, since a plain object already answers to `"constructor"`.

**Sets of strings in Python** come out in an order that changes from one run of the program to the next. A search over neighbours kept in a set is right every time and different every time, which makes failures hard to repeat. Keep neighbours in a list. If you need to drop repeats, use the keys of a dictionary, which stay in the order of insertion, as `settle_layers` does.

**The recursion limit.** Python stops at about 1,000 nested calls by default. A recursive depth-first search on a chain of a thousand nodes fails, even if the graph contains nothing else. JavaScript allows more, usually several thousand, but it ends in the same way. The search for the circle in Problem 5 has this limit. It is why Problem 13 and exercise 9 carry their own stacks, and why the shorter recursive matching in exercise 12 comes with a warning.

**Ties in a heap.** Python compares tuples from left to right. When two costs are equal it goes on to compare the nodes, and if those are dictionaries, or a number and a string, it raises an error. Put a running number between the cost and the node when nodes cannot be compared.

**No path.** Use `float("inf")` and `Infinity`, not a large number such as 10 to the power of 9. Infinity plus 5 is still infinity. A large number plus 5 looks like a distance.

## Try it

Sixteen exercises. The first five need only the first seven problems, and those with listings were tested like the rest of the chapter.

**1. Islands of shelving.** Count the separate blocks of `#` on a warehouse floor, where touching up, down, left or right joins them.

*Hint:* Problem 1 on a grid.

*Solution:* scan every square; when you meet a `#` not yet seen, count a new block and flood out from it with a stack, marking every `#` reachable in four directions. Each square is visited once: $O(R \cdot C)$. For the floor in Problem 2 the answer is 2, because its two shelves touch only diagonally.

**2. A course plan.** Given courses and their prerequisites, return whether a student can finish them all.

*Hint:* Problem 5, and you only need the count.

*Solution:* run `build_order` and check whether it returns an order. Equivalently, count steps taken from the ready queue and compare with the number of courses. If the student also asks how many terms it takes when any number of courses fit into one term, take everything that is ready at once, and count the rounds.

**3. Spare cables.** The villages of Problem 6 are joined in the end, but some of the cables were wasted. How many cables could be taken up again without cutting anybody off? Answer without going through the list a second time.

*Hint:* count how often a cable was useful.

*Solution:* every useful cable reduces the number of networks by one. From `n` villages to `k` networks that takes `n − k` useful cables, and the rest are spare. With 6 villages, 6 cables and one network at the end, the answer is 6 − (6 − 1) = 1. The same small sum tells you whether a network has a circle at all: it has one exactly when there is a spare link. Once the networks have been counted, nobody needs to look for the circle itself.

**4. Fewest bus changes.** Each bus route visits a list of stops. Find the fewest buses needed to get from one stop to another.

*Hint:* decide what a node is.

*Solution:* make each *route* a node, linked to every other route it shares a stop with, and run breadth-first search starting from all routes through the first stop, as in Problem 3. The answer is the ring number, plus one, of the first route that visits the destination. At a stop with 200 routes that would mean almost 20,000 links between them. It is cheaper to keep the stops as nodes too, and to link each route with its own stops only. Every second step is then a change of bus.

**5. Squares with no way out.** On a warehouse floor, a robot is safe if it can reach the edge of the floor. Mark every open square from which it cannot.

*Hint:* a search from every square would be slow. Where do all successful routes end?

*Solution:* turn the question round. Put all open squares on the edge into the queue at once and flood inwards. Whatever is open and has not been reached has no way out. That is one search, $O(R \cdot C)$, in place of one for every square. It works because a route can be walked in both directions; with one-way squares you would flood along the arrows backwards, as in Problem 19.

**6. Two robots change places.** Two robots stand on a floor with shelving. In each move one of them goes to a neighbouring open square, and they may never share a square. What is the smallest number of moves in all after which they have changed places?

*Hint:* neither robot has a shortest route of its own. Where one can go depends on where the other is.

*Solution:* a node is the pair of positions, as in Problem 4.

### Python
```python
def swap_places(floor, one, two):
    begin, target = (one, two), (two, one)
    moves = {begin: 0}
    queue = deque([begin])
    while queue:
        pair = queue.popleft()
        if pair == target:
            return moves[pair]
        for mover in (0, 1):
            row, col = pair[mover]
            other = pair[1 - mover]
            for r, c in ((row + 1, col), (row - 1, col), (row, col + 1), (row, col - 1)):
                if not (0 <= r < len(floor) and 0 <= c < len(floor[0])):
                    continue
                if floor[r][c] == "#" or (r, c) == other:
                    continue
                after = (other, (r, c)) if mover else ((r, c), other)
                if after not in moves:
                    moves[after] = moves[pair] + 1
                    queue.append(after)
    return None
```

### JavaScript
```javascript
function swapPlaces(floor, one, two) {
  const width = floor[0].length;
  const squares = floor.length * width;
  const id = ([r, c]) => r * width + c;
  const begin = id(one) * squares + id(two);
  const target = id(two) * squares + id(one);
  const moves = new Map([[begin, 0]]);
  for (const [pair, count] of moves) {
    if (pair === target) return count;
    const places = [Math.floor(pair / squares), pair % squares];
    for (const mover of [0, 1]) {
      const row = Math.floor(places[mover] / width);
      const col = places[mover] % width;
      const other = places[1 - mover];
      for (const [r, c] of [[row + 1, col], [row - 1, col], [row, col + 1], [row, col - 1]]) {
        if (r < 0 || c < 0 || r >= floor.length || c >= width) continue;
        if (floor[r][c] === "#" || id([r, c]) === other) continue;
        const after = mover === 0 ? id([r, c]) * squares + other : other * squares + id([r, c]);
        if (!moves.has(after)) moves.set(after, count + 1);
      }
    }
  }
  return null;
}
```

In a corridor of three squares they can never pass, and the answer is nothing. Add one bay below the middle square, and with the robots at the two ends it takes 6 moves: one robot goes to the middle and down into the bay, the other passes above it in two moves, and the first comes out and goes on. With `n` open squares there are up to $n(n - 1)$ pairs. Two robots on 1,000 squares give a million nodes, which is fine. Three would give a thousand million.

**7. Causeways lost to the sea.** Several islands are joined by causeways. The sea takes them, one after another, in an order that the engineers have worked out in advance. After each loss, how many groups of islands are there?

*Hint:* union-find can join and cannot separate. You know the whole list beforehand.

*Solution:* run the film backwards. Begin with the causeways that survive, and then put the lost ones back, the last one first. Note the count *before* each is put back, and reverse the notes at the end.

### Python
```python
def islands_left(islands, causeways, closings):
    parent = list(range(islands))
    groups = islands

    def join(a, b):
        nonlocal groups
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        while parent[b] != b:
            parent[b] = parent[parent[b]]
            b = parent[b]
        if a != b:
            parent[a] = b
            groups -= 1

    closed = set(closings)
    for i, (a, b) in enumerate(causeways):
        if i not in closed:
            join(a, b)
    counts = []
    for i in reversed(closings):
        counts.append(groups)
        join(*causeways[i])
    return counts[::-1]
```

### JavaScript
```javascript
function islandsLeft(islands, causeways, closings) {
  const parent = Array.from({ length: islands }, (_, i) => i);
  let groups = islands;
  const find = (v) => {
    while (parent[v] !== v) {
      parent[v] = parent[parent[v]];
      v = parent[v];
    }
    return v;
  };
  const join = ([a, b]) => {
    const [rootA, rootB] = [find(a), find(b)];
    if (rootA === rootB) return;
    parent[rootA] = rootB;
    groups--;
  };
  const closed = new Set(closings);
  causeways.forEach((causeway, i) => { if (!closed.has(i)) join(causeway); });
  const counts = [];
  for (const i of [...closings].reverse()) {
    counts.push(groups);
    join(causeways[i]);
  }
  return counts.reverse();
}
```

Take five islands, the causeways 0–1, 1–2, 2–3, 3–0 and 3–4, and lose number 4, then number 0, then number 2. The counts are 2, 2 and 3. The second loss changes nothing, because the ring of four can spare one causeway.

**8. One street at half the time.** The courier of Problem 16 has a battery that lets her ride *one* street, of her choice, in half the time. What is the quickest ride now?

*Hint:* the quickest ordinary route need not be the best one with the battery.

*Solution:* the future depends on where she is and on whether the battery has been used, so there are two copies of the map, "fresh" and "spent". Streets lead from place to place within each copy, and at half the time they also lead from the fresh copy to the spent one. There is no way back.

### Python
```python
def ride_with_boost(streets, start, finish):
    layered = []
    for a, b, minutes in streets:
        layered.append(((a, "fresh"), (b, "fresh"), minutes))
        layered.append(((a, "spent"), (b, "spent"), minutes))
        layered.append(((a, "fresh"), (b, "spent"), minutes / 2))
    times = times_from(layered, (start, "fresh"))
    arrivals = [times[place] for place in times if place[0] == finish]
    return min(arrivals, default=None)
```

### JavaScript
```javascript
function rideWithBoost(streets, start, finish) {
  const layered = streets.flatMap(([a, b, minutes]) => [
    [`${a}, fresh`, `${b}, fresh`, minutes],
    [`${a}, spent`, `${b}, spent`, minutes],
    [`${a}, fresh`, `${b}, spent`, minutes / 2],
  ]);
  const times = timesFrom(layered, `${start}, fresh`);
  const arrivals = [`${finish}, fresh`, `${finish}, spent`].filter((place) => times.has(place));
  return arrivals.length > 0 ? Math.min(...arrivals.map((place) => times.get(place))) : null;
}
```

On the map of Problem 16 the answer is 15 minutes. There are two ways to do it: the direct street from the depot to the station, which nobody would have used before, at 30 / 2, and the way by the park and the school, with the 12-minute street between them halved. Halving a street of the old quickest ride gives no better than 15.5. With `k` batteries you need $k + 1$ copies.

**9. The circles that hear each other.** Find all the closed circles of Problem 12, that is, the strongly connected components.

*Hint:* the two passes, but with more care about the order, and with the arrows turned round in the second.

*Solution:* walk the graph depth-first and note the people in the order in which they are *finished*, that is, when everybody they can reach has been dealt with. The last to finish belongs to a circle that no other circle leads into. Search from that person against the arrows: this collects exactly the people who can reach her, and those are her own circle. Strike them out, go on with the latest finisher who is left, and so on.

### Python
```python
def news_circles(people, passes_on):
    hears_from = {person: [] for person in people}
    for person in people:
        for listener in passes_on[person]:
            hears_from[listener].append(person)
    finished, seen = [], set()
    for first in people:
        if first in seen:
            continue
        seen.add(first)
        path = [(first, iter(passes_on[first]))]
        while path:
            person, listeners = path[-1]
            fresh = next((x for x in listeners if x not in seen), None)
            if fresh is None:
                finished.append(person)
                path.pop()
            else:
                seen.add(fresh)
                path.append((fresh, iter(passes_on[fresh])))
    circles, placed = [], set()
    for first in reversed(finished):
        if first in placed:
            continue
        placed.add(first)
        circle = [first]
        for person in circle:
            for earlier in hears_from[person]:
                if earlier not in placed:
                    placed.add(earlier)
                    circle.append(earlier)
        circles.append(circle)
    return circles
```

### JavaScript
```javascript
function newsCircles(people, passesOn) {
  const hearsFrom = new Map(people.map((person) => [person, []]));
  for (const person of people) {
    for (const listener of passesOn[person]) hearsFrom.get(listener).push(person);
  }
  const finished = [];
  const seen = new Set();
  for (const first of people) {
    if (seen.has(first)) continue;
    seen.add(first);
    const path = [[first, 0]];
    while (path.length > 0) {
      const top = path[path.length - 1];
      const listeners = passesOn[top[0]];
      while (top[1] < listeners.length && seen.has(listeners[top[1]])) top[1]++;
      if (top[1] === listeners.length) {
        finished.push(top[0]);
        path.pop();
      } else {
        seen.add(listeners[top[1]]);
        path.push([listeners[top[1]], 0]);
      }
    }
  }
  const circles = [];
  const placed = new Set();
  for (const first of finished.reverse()) {
    if (placed.has(first)) continue;
    placed.add(first);
    const circle = [first];
    for (const person of circle) {
      for (const earlier of hearsFrom.get(person)) {
        if (placed.has(earlier)) continue;
        placed.add(earlier);
        circle.push(earlier);
      }
    }
    circles.push(circle);
  }
  return circles;
}
```

For the allotment it gives Fern alone, then Ada with Cleo and Ben, then Dot with Eli, then Gus and then Hal. The circles come out in a topological order: news passes only from an earlier one to a later one. Two walks, $O(V + E)$.

**10. The longest run on the mountain.** Pistes lead from station to station, each with a length and each downhill. What is the longest run without taking a lift?

*Hint:* the last description in "Which pattern is it?" says that longest routes are hard. Why not here?

*Solution:* nothing leads back uphill, so there are no loops. Go through the stations from the lowest to the highest. The longest run from a station is the largest of "length of the piste plus longest run from its lower end", and 0 where no piste begins. Let the pistes, in hundreds of metres, be Summit to Ridge 3, Summit to Bowl 5, Ridge to Bowl 4, Ridge to Village 6 and Bowl to Village 2. The values are Village 0, Bowl 2, Ridge 6 and Summit 9. As soon as the lifts count as links, there are loops, and the question "without visiting a station twice" becomes a hard one.

**11. Huts that open one by one.** In spring the mountain huts open one after another. A walker crosses from one end of the range to the other, and may pass only through huts that are open. How long is the quickest crossing after each opening?

*Hint:* when a hut opens, which routes are new?

*Solution:* only those that pass through the new hut. And the best of those consists of a best route to it and a best route from it, both through huts opened earlier. So keep a table with the quickest walk between *every* pair of places, and when a hut opens, try it as a stop between each pair.

### Python
```python
def walks_as_huts_open(huts, paths, opening, here, there):
    never = float("inf")
    walk = [[0 if a == b else never for b in range(huts)] for a in range(huts)]
    for a, b, minutes in paths:
        walk[a][b] = min(walk[a][b], minutes)
        walk[b][a] = min(walk[b][a], minutes)
    quickest = []
    for hut in opening:
        for a in range(huts):
            for b in range(huts):
                walk[a][b] = min(walk[a][b], walk[a][hut] + walk[hut][b])
        quickest.append(walk[here][there] if walk[here][there] < never else None)
    return quickest
```

### JavaScript
```javascript
function walksAsHutsOpen(huts, paths, opening, here, there) {
  const walk = Array.from({ length: huts }, (_, a) =>
    Array.from({ length: huts }, (_, b) => (a === b ? 0 : Infinity)));
  for (const [a, b, minutes] of paths) {
    walk[a][b] = Math.min(walk[a][b], minutes);
    walk[b][a] = Math.min(walk[b][a], minutes);
  }
  return opening.map((hut) => {
    for (let a = 0; a < huts; a++) {
      for (let b = 0; b < huts; b++) {
        walk[a][b] = Math.min(walk[a][b], walk[a][hut] + walk[hut][b]);
      }
    }
    return walk[here][there] < Infinity ? walk[here][there] : null;
  });
}
```

Six places, 0 to 5, have paths 0–1 of 4 hours, 1–5 of 5, 0–2 of 1, 2–3 of 1, 3–5 of 4, 2–4 of 6 and 4–5 of 1. The huts 2, 4, 3 and 1 open in this order. From 0 to 5 there is first no way at all, then 8 hours, then 6, and then 6 again. Each opening costs $O(n^2)$.

If all places open, one after another, the table ends up with the quickest times between all pairs, in $O(n^3)$. This is the Floyd-Warshall algorithm, usually written as three nested loops, and the story explains the question that everybody asks about it: why must the *middle* stop be the outermost loop? Because it is the hut that opens. With the middle stop innermost, each pair is treated once, with whatever the table happens to hold. For the paths 0–1, 1–3 and 3–2, that version claims that there is no way from 0 to 2.

**12. Costumes for the pantomime.** Each actor fits into some of the costumes, and each costume exists once. How many actors can be dressed?

*Hint:* first come, first served can leave somebody without. When is it possible to ask an actor who is already dressed to change?

*Solution:* take the actors one by one, and for each go through the costumes that fit. If a costume is free, it is taken. If it is not, ask its wearer whether another would do for him, and he may ask somebody else in turn. If the chain of requests ends at a free costume, everybody moves up by one and one more actor is dressed.

### Python
```python
def dress_cast(fits):
    worn_by = {}

    def find_costume(actor, tried):
        for costume in fits[actor]:
            if costume in tried:
                continue
            tried.add(costume)
            if costume not in worn_by or find_costume(worn_by[costume], tried):
                worn_by[costume] = actor
                return True
        return False

    dressed = sum(find_costume(actor, set()) for actor in range(len(fits)))
    return dressed, worn_by
```

### JavaScript
```javascript
function dressCast(fits) {
  const wornBy = new Map();
  const findCostume = (actor, tried) => {
    for (const costume of fits[actor]) {
      if (tried.has(costume)) continue;
      tried.add(costume);
      if (!wornBy.has(costume) || findCostume(wornBy.get(costume), tried)) {
        wornBy.set(costume, actor);
        return true;
      }
    }
    return false;
  };
  const dressed = fits.filter((_, actor) => findCostume(actor, new Set())).length;
  return [dressed, wornBy];
}
```

Four actors fit into cloak or crown; cloak only; crown or mask; mask only. The first takes the cloak. The second needs it, so the first changes to the crown. The third takes the mask. The fourth needs the mask, its wearer asks for the crown, *its* wearer asks for the cloak, and there the chain ends. The answer is 3. The evidence is easy to state: these four actors have only three costumes among them. Whenever somebody is left without, there is a group like this, with fewer costumes than actors. If no chain leads to a free costume, the number cannot be improved. The method is $O(V \cdot E)$ for this simple form, and the recursion goes as deep as the chain is long, so in Python thousands of actors in one chain would be too many.

**13. Every code on a keypad.** A door opens as soon as the last four digits pressed are the right ones, whatever was pressed before. What is the smallest number of presses that is sure to open it?

*Hint:* the codes are not the nodes.

*Solution:* there are 10,000 codes, and pressing them one after the other takes 40,000 presses. But each press ends a new code, if you choose it well. Let the nodes be the last *three* digits pressed, and let each code be a link: code 1234 leads from 123 to 234. From every node ten links lead out, and ten lead in. So there is a round trip that uses every link once, as in Problem 18 with one-way hoses. That is 10,000 presses, and 3 more at the beginning to get to the first node: 10,003. Fewer is impossible, because each press can end only one code, and the first three presses end none.

**14. Two loads, one dairy.** Two farms send milk to the same dairy. The loads may be put together at any crossing, and from there one van drives on alone. Where should they meet to drive the fewest minutes in all?

*Hint:* suppose you knew the meeting place.

*Solution:* then three quickest routes would be needed: from each farm to the meeting place, and from there to the dairy. Three runs of Dijkstra's method give all of these for every possible place, the third along reversed roads from the dairy. Try every place and add.

### Python
```python
def cheapest_convoy(streets, one, two, finish):
    from_one, from_two = times_from(streets, one), times_from(streets, two)
    to_finish = times_from([(b, a, minutes) for a, b, minutes in streets], finish)
    return min((from_one[place] + from_two[place] + to_finish[place]
                for place in to_finish if place in from_one and place in from_two),
               default=None)
```

### JavaScript
```javascript
function cheapestConvoy(streets, one, two, finish) {
  const fromOne = timesFrom(streets, one);
  const fromTwo = timesFrom(streets, two);
  const toFinish = timesFrom(streets.map(([a, b, minutes]) => [b, a, minutes]), finish);
  let cheapest = null;
  for (const [place, rest] of toFinish) {
    if (!fromOne.has(place) || !fromTwo.has(place)) continue;
    const total = fromOne.get(place) + fromTwo.get(place) + rest;
    if (cheapest === null || total < cheapest) cheapest = total;
  }
  return cheapest;
}
```

Let the roads be North Farm to Cross 3, South Farm to Cross 4, Cross to Dairy 5, North Farm to Dairy 7 and South Farm to Dairy 8. Each farm on its own does better by its direct road, 7 against 8 and 8 against 9, which makes 15 together. If they meet at Cross, they drive 3 + 4 + 5 = 12. Two best routes, taken separately, need not form the best plan. For three farms the number of possible patterns grows, and for many it is a hard problem.

**15. The platform that must not fail.** In the fish farm of Problem 13, which *platforms* would cut others off if they were lost?

*Hint:* the follow-up at the end of Problem 13, by hand.

*Solution:* platforms 2, 3, 5, 6 and 7. For each of the last four, there is a platform entered from it whose low value is at least its own number: 4 has the low 3, 6 has 6, 7 has 6 and 8 has 8. For 2 it is 3, with a low of 3. The starting point 0 has only one branch, for the walk goes on from 1 to 2, so it is not one of them. Look at 6 and 7. The double walkway between them makes each of the two walkways harmless, and does nothing for the platforms themselves. Doubling the links does not help against losing a node.

**16. A profitable round of swaps.** At a village fair, stalls swap things at fixed rates: 1 shell for 2 beads, 1 bead for 3 buttons, 1 button for 0.18 shells. Can somebody get richer just by going round?

*Hint:* rates are multiplied and link costs are added. What turns one into the other?

*Solution:* logarithms. Let the goods be the nodes, and let the cost of a swap be minus the logarithm of its rate. A round whose rates multiply to more than 1 is then a loop with a negative sum, and Problem 17 finds it. Here $2 \cdot 3 \cdot 0.18 = 1.08$, so each round makes 100 shells into 108. Since logarithms are not exact, demand a small margin before you call a loop profitable: a round that multiplies to exactly 1 can come out a hair below zero.

## Summary

Every graph problem starts by naming the nodes, the links, their direction and their costs. From there the choice is short. Breadth-first search, with a queue, gives fewest links, and started from several places at once it gives the distance to the nearest of them. With costs of 0 and 1, a queue with two ends does the same. Depth-first search finds what is reachable and, with three states, finds circles; with entry numbers and low values it finds the links on which everything hangs. Topological sort orders dependencies by counting what each step still waits for, and the same order, walked in both directions, gives a plan and its slack. Union-find answers "connected yet?" as links arrive, can carry differences on its pointers, and with the links sorted by price it builds the cheapest network. Dijkstra's algorithm gives the lowest total cost when no cost is negative. Bellman-Ford is slower, accepts negative costs, and turns a set of contradictory limits into a ring that proves the contradiction.

A node is whatever the future depends on. If two histories meet in one node and the rest depends on which it was, put more into the node. If the statement resists, turn the arrows round, invent a node, or ask whether the links and not the nodes are to be used up.

In every search with equal costs, mark what you have seen when it joins the frontier; with unequal costs, settle a place when it leaves the heap. Most of these algorithms run in $O(V + E)$; Dijkstra's adds a logarithm for the heap.

And when the answer is no, return the reason: the circle, the odd ring, the contradictory rules. It costs a few lines, and anybody can check it.
