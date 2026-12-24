# 11. Graphs

A graph is things and the links between them. Roads, dependencies and friendships are obvious examples. Less obvious ones are puzzles, where each position is a thing and each move is a link.

## Name the parts first

Before choosing an algorithm, answer three questions:

1. What is a node?
2. What is a link, and does it go both ways?
3. Do links have different costs?

| Question being asked | Usual choice |
| --- | --- |
| What can I reach? | Depth-first or breadth-first search |
| Fewest links between two nodes | Breadth-first search |
| Lowest total cost, with no negative costs | Dijkstra's algorithm |
| An order that respects dependencies | Topological sort |
| Which nodes are connected, as links are added | Union-find |

## Spread out in rings

A robot moves up, down, left or right across a warehouse floor and cannot enter shelves, marked `#`. What is the fewest moves from one square to another?

Breadth-first search visits everything one move away, then two moves away, and so on. The first time it reaches the goal, no shorter route can exist.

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

Mark a square as seen when it joins the queue, not when it leaves. Otherwise the same square can be queued many times.

## Put work in order

Build steps depend on other steps. Find an order that works, or report that there is none.

Start with the steps that depend on nothing. Finishing one may free others. If the queue runs dry while steps remain, those steps are stuck waiting on a circle of dependencies.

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

Both searches look at each node and each link a constant number of times, so they take $O(V + E)$ time for $V$ nodes and $E$ links.

## Try it

1. Several robots start at once. Find how long until some robot has reached every open square.
2. Count the separate groups in a friendship graph.
