# 10. Trees and Tries

A tree is a node with smaller trees hanging from it. That definition repeats itself, and so do most good solutions: answer the question for each branch, then combine the answers.

A tree of a million nodes looks overwhelming, but the function you write only ever thinks about one node and the answers its branches send back. If the tree is *balanced*, meaning its branches have roughly equal depth, a million nodes are only about 20 levels deep. This chapter shows the few ways information can move through a tree and then works through nineteen problems. The first seven are the shapes met most often, ending with the *trie*, a tree of letters that makes prefix and pattern searches cheap. The other twelve each add one idea: what to do when the answer needs a total from the root, when a thousand questions are asked of the same tree, when the tree has to change while you use it, or when nobody mentioned a tree and you must build one.

## How to read this chapter

It is long, and meant to be read in pieces. Problems 1 to 7 build on one another. After them, most problems need only the first seven, and those that use a later one say so.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 5, then Problem 6, then exercises 1 to 5 | 30 minutes |
| Second | Problem 7, "Why one visit is enough", Problems 8 to 11, and the debugging clinic | 30 minutes |
| Third | "Trees without left and right", Problems 12 to 19, the measurements, and the exercises with code | 45 minutes |
| The last evening before an interview | The table of directions, the six broken programs, the twelve requests to sort, and both rehearsed interviews | 25 minutes |

Each problem opens with a setting and an example. Stop there and try to finish one sentence before you read on: "Given a node, my function returns ...". If you can finish it, the rest of the section confirms the details. If the sentence will not come, ask what a parent would want to be told about the branch, and nothing else.

The code comes in Python and in JavaScript, and where the two languages part ways the text says so. All names, places and figures in the examples are invented.

## When it fits

The tree may be handed to you as linked nodes, or hidden in the wording. Listen for these signals.

| What the statement says | What it suggests |
| --- | --- |
| "root", "children", "parent", "leaf", "subtree" | A tree is given; think about what each node should return |
| "each node has at most two..." | A binary tree, usually with `left` and `right` |
| "every value on the left is smaller" | A search tree; use limits or an in-order walk |
| "level by level", "round by round", "nearest to the top" | Breadth-first, with a queue |
| "from the top to a bottom", "path from the root" | Information passed downwards, or combined upwards at leaves |
| "between any two nodes" | Combine the two branches at each node, and record the best on the side |
| "every place has exactly one way out", "each reports to one other" | A tree given by its parent links |
| "add, remove, and ask for the rank or the next larger" | A balanced search tree that you keep yourself |
| "the lowest value between two positions, while values change" | A tree you build over the positions |
| "words that start with", "autocomplete", "prefix", "some letters unknown" | A trie |

Two signals point elsewhere. If links can form a loop, or a node can have several parents, you have a graph, and Chapter 11, Graphs, applies. If the "tree" is really a list of choices you are exploring, such as which items to put in a basket, that is the search tree of Chapter 12, Backtracking.

## Words you will need

The *root* is the node at the top, with no parent. A node's *children* are the nodes directly below it, and a *leaf* is a node with no children. A node together with everything below it is a *branch*, or *subtree*. The *ancestors* of a node are the nodes on the way from it up to the root.

The *depth* of a node is the number of links from the root down to it. The *height* of a tree is the number of nodes on its longest path from the root down to a leaf; this chapter counts nodes, so a single node has height 1 and an empty tree has height 0. Some people count links instead, which causes endless off-by-one errors, so say which you mean.

A *binary tree* allows at most two children per node, called left and right. The two are different places: a node with only a left child is not the same tree as a node with only a right child. In a *general tree* a node may have any number of children, and nobody calls them left or right. A *search tree* is a binary tree with an ordering rule: every value in a node's left branch is smaller than the node's value, and every value in its right branch is larger. That rule lets a search find a value by walking a single path.

One small fact is used throughout the chapter. A tree with $n$ nodes has exactly $n - 1$ links, because every node except the root hangs from exactly one parent.

## Two directions for information

Every tree solution moves information in one of a small number of ways. Decide which before writing code.

- **Upwards.** Each branch reports something to its parent, such as its height or its total. The work happens after the recursive calls.
- **Downwards.** The parent passes something to each branch, such as a limit or the path so far. The work happens before the calls.

With two more orders, that is the whole picture.

| Order | Information flows | When a node does its work | Typical questions |
| --- | --- | --- | --- |
| Upwards (post-order) | Children to parent | After both calls return | Height, size, totals, "is it balanced", "where do two nodes meet" |
| Downwards (pre-order) | Parent to children | Before the calls | Allowed ranges, depth so far, the path from the root |
| In order | Left branch, node, right branch | Between the two calls | Sorted output from a search tree, the k-th smallest |
| Level by level (breadth-first) | Across each level | As each node leaves a queue | Rounds, the nearest leaf, the widest level |

### The template

Before writing code, finish this sentence: "Given a node, my function returns ...". If that is hard to do, the plan is not ready. The sentence is the function's *contract*, and the recursion is correct when two things are true: the contract holds for an empty tree, and the contract holds for a node whenever it holds for both of its children. That is induction, and it is the invariant behind most listings in this chapter.

```text
upwards(node):
    if node is empty: return the answer for an empty tree
    left  = upwards(node.left)
    right = upwards(node.right)
    return combine(node.value, left, right)

downwards(node, context):
    if node is empty: return
    use node.value with context
    downwards(node.left,  context updated for the left)
    downwards(node.right, context updated for the right)
```

Each node is visited once and does a constant amount of work in both templates, so they run in $O(n)$ time for $n$ nodes. The extra space is the depth of the recursion: about $\log_2 n$ for a balanced tree, but $n$ for a tree that is one long branch.

## Writing trees down

Interviewers and tests often give a tree as a list read level by level, left to right, with a gap marker where a child is missing. The list `[5, 2, 8, None, 7]` means: 5 is the root; its children are 2 and 8; 2 has no left child and has 7 as its right child. Only nodes that exist have their two children listed, so a missing node never takes up space for its own missing children.

Building the tree from such a list is itself a breadth-first walk. Keep a queue of nodes still waiting for their children, and hand out the list's values two at a time. This listing also defines `TreeNode`, which the rest of the chapter uses.

### Python
```python
from collections import deque


class TreeNode:
    def __init__(self, value, left=None, right=None):
        self.value = value
        self.left = left
        self.right = right


def tree_from_levels(values):
    if not values or values[0] is None:
        return None
    root = TreeNode(values[0])
    waiting = deque([root])
    i = 1
    while waiting and i < len(values):
        node = waiting.popleft()
        if values[i] is not None:
            node.left = TreeNode(values[i])
            waiting.append(node.left)
        i += 1
        if i < len(values) and values[i] is not None:
            node.right = TreeNode(values[i])
            waiting.append(node.right)
        i += 1
    return root
```

### JavaScript
```javascript
function TreeNode(value, left = null, right = null) {
  this.value = value;
  this.left = left;
  this.right = right;
}

function treeFromLevels(values) {
  if (values.length === 0 || values[0] === null) return null;
  const root = new TreeNode(values[0]);
  const waiting = [root];
  let head = 0;
  let i = 1;
  while (head < waiting.length && i < values.length) {
    const node = waiting[head++];
    if (values[i] !== null) {
      node.left = new TreeNode(values[i]);
      waiting.push(node.left);
    }
    i++;
    if (i < values.length && values[i] !== null) {
      node.right = new TreeNode(values[i]);
      waiting.push(node.right);
    }
    i++;
  }
  return root;
}
```

The JavaScript version reads from a `head` index rather than calling `shift()`, which moves every remaining item. In both languages the test is "is the value missing", not "is it falsy": a node holding 0 is a real node.

## Problem 1: The richest ending

A story game starts at an opening scene. Each scene changes the player's gold, up or down, and offers at most two choices of what to do next. Scenes with no choices are endings. Starting with no gold, what is the most gold a player can hold when the story ends?

Take the story `[3, -2, 5, 4, 1, None, -6, None, None, None, None, 2]`. The opening scene gives 3 gold. Its left choice loses 2 and leads to two endings worth 4 and 1. Its right choice gains 5, then the only way on loses 6 and leads to an ending worth 2. The best ending is $3 - 2 + 4 = 5$.

**The slow way.** List every path from the opening to an ending, then add each one up. There can be about $n/2$ endings and each path can be long, so this is $O(n^2)$ in the worst case.

**The insight.** Finish the contract sentence: "Given a scene, my function returns the most gold the player can gain from this scene to an ending, counting this scene." For an ending, that is just its own value. For any other scene, it is its own value plus the better of its *existing* choices. The word "existing" is the whole problem. A scene with only one choice is not an ending, and the player cannot stop there.

### Python
```python
def richest_ending(node):
    if node is None:
        return None
    if node.left is None and node.right is None:
        return node.value
    best = max(richest_ending(child) for child in (node.left, node.right) if child is not None)
    return node.value + best
```

### JavaScript
```javascript
function richestEnding(node) {
  if (!node) return null;
  if (!node.left && !node.right) return node.value;
  let best = -Infinity;
  for (const child of [node.left, node.right]) {
    if (child) best = Math.max(best, richestEnding(child));
  }
  return node.value + best;
}
```

The calls finish from the bottom up. Each row of this trace is one scene returning its answer to its parent.

| Scene | Answers from existing choices | Returns |
| --- | --- | --- |
| 4 (ending) | none | 4 |
| 1 (ending) | none | 1 |
| -2 | 4 and 1 | $-2 + 4 = 2$ |
| 2 (ending) | none | 2 |
| -6 | 2 only | $-6 + 2 = -4$ |
| 5 | -4 only | $5 - 4 = 1$ |
| 3 (opening) | 2 and 1 | $3 + 2 = 5$ |

Now see what goes wrong with the tempting shortcut that treats a missing choice as worth 0: `node.value + max(best(left), best(right))` with an empty branch returning 0. At scene 5 it compares 0 for the missing left choice with -4 for the right, picks 0, and returns 5. At the opening it then returns $3 + 5 = 8$. That 8 belongs to a "path" that stops at scene 5, which is not an ending. The answer is plausible, the code runs, and it is wrong.

**Complexity.** Every scene is visited once with constant work, so $O(n)$ time. The recursion is as deep as the tree, so $O(h)$ space for height $h$.

**Edge cases.** An empty story returns nothing rather than 0, because there is no ending at all. If every value is negative, the answer is negative, which is correct: the player has to finish somewhere. To report the path as well, return the total and the path together from each call.

## Problem 2: Checking a library's search tree

A library keeps its call numbers in a search tree so that staff can find a book's shelf by walking down from the root. A volunteer has edited the tree by hand. Is it still a valid search tree?

The tree `[50, 30, 70, 20, 40, 60, 80, None, None, 35, 55]` looks fine at first glance. Every node is larger than its left child and smaller than its right child. Yet it is broken: 55 sits in the left branch of 50, so a search for 55 starting at the root would turn right at 50 and never find it.

**The slow way.** For each node, check every value in its left branch is smaller and every value in its right branch is larger. A node at depth $d$ is checked by all $d$ of its ancestors, so a long thin tree costs $O(n^2)$.

**The insight.** Comparing each node with its own children is not enough, as 55 shows. A value deep in the left branch might be larger than the root. Instead, pass down the range each branch has to stay within. The root may hold anything. Going left from a node narrows the upper limit to that node's value; going right narrows the lower limit. Each node checks itself against its range, which is one comparison, and the ancestors' rules arrive already folded into the two limits.

### Python
```python
def is_search_tree(node, low=float("-inf"), high=float("inf")):
    if node is None:
        return True
    if not low < node.value < high:
        return False
    return (is_search_tree(node.left, low, node.value)
            and is_search_tree(node.right, node.value, high))
```

### JavaScript
```javascript
function isSearchTree(node, low = -Infinity, high = Infinity) {
  if (!node) return true;
  if (!(low < node.value && node.value < high)) return false;
  return isSearchTree(node.left, low, node.value) && isSearchTree(node.right, node.value, high);
}
```

![A search tree with the allowed range written under each node, and 55 outside its range](10-search-limits.svg)
<p align="center">Figure 1: Each node inherits a range from its ancestors; 55 must lie between 40 and 50, and does not</p>

| Node | Range passed down | Inside? | Next |
| --- | --- | --- | --- |
| 50 | (-inf, inf) | yes | left with high 50 |
| 30 | (-inf, 50) | yes | left with high 30 |
| 20 | (-inf, 30) | yes | no children; back up |
| 40 | (30, 50) | yes | left with high 40 |
| 35 | (30, 40) | yes | no children; back up |
| 55 | (40, 50) | **no** | return false all the way up |

The right branch of 50 is never visited, because `and` stops at the first false. That early exit is free and correct: one bad node is enough.

**Complexity.** $O(n)$ time, since each node is checked once. The space is the depth of the recursion, which is $O(n)$ for a tree that is one long branch.

**Edge cases.** An empty tree is a valid search tree. The comparisons are strict, so two equal values make the tree invalid; if duplicates are allowed on the left, let the left-branch rule accept equality, and agree this with the interviewer first. Infinite limits avoid inventing a smallest possible value; a sentinel such as `-999` breaks the day someone stores a call number below it.

**Another way: read it in order.** A tree is a valid search tree exactly when visiting it *in order*, left branch then node then right branch, gives strictly increasing values. For the library tree that sequence is `20, 30, 35, 40, 55, 50, 60, 70, 80`, and the drop from 55 to 50 gives the problem away.

## Problem 3: A phone tree, round by round

When a school closes for snow, the head teacher phones two parents, each of whom phones up to two more, and so on. A call takes about a minute, so people at the same depth are reached in the same round. List the people reached in each round.

With the tree `["Head", "Asha", "Ben", "Cleo", "Dev", None, "Eli", None, None, "Fay"]` the rounds are `[Head]`, `[Asha, Ben]`, `[Cleo, Dev, Eli]` and `[Fay]`. Fay is Dev's left child.

**The slow way.** For each depth from 0 upwards, walk the whole tree collecting the people at that depth: $O(n \cdot h)$, which is $O(n^2)$ for a long chain.

**The insight.** A queue serves people in the order they joined. If everyone in round $r$ joins before anyone in round $r + 1$, the queue hands them out round by round. The trick is to know where one round ends: at the start of each round, the queue holds exactly that round, so its length is the number of people to take before the next round begins.

### Python
```python
def call_rounds(root):
    rounds = []
    queue = deque([root] if root else [])
    while queue:
        this_round = []
        for _ in range(len(queue)):
            person = queue.popleft()
            this_round.append(person.value)
            for child in (person.left, person.right):
                if child is not None:
                    queue.append(child)
        rounds.append(this_round)
    return rounds
```

### JavaScript
```javascript
function callRounds(root) {
  const rounds = [];
  let queue = root ? [root] : [];
  while (queue.length > 0) {
    rounds.push(queue.map((person) => person.value));
    const next = [];
    for (const person of queue) {
      if (person.left) next.push(person.left);
      if (person.right) next.push(person.right);
    }
    queue = next;
  }
  return rounds;
}
```

| Round | Queue at the start | Taken out | Joined during the round |
| --- | --- | --- | --- |
| 0 | Head | Head | Asha, Ben |
| 1 | Asha, Ben | Asha, Ben | Cleo, Dev, Eli |
| 2 | Cleo, Dev, Eli | Cleo, Dev, Eli | Fay |
| 3 | Fay | Fay | nobody |

`len(queue)` is read once, when the `for` loop starts, so children added during the round do not extend it. The JavaScript version makes the same split more visibly: it keeps the current round and the next round as two separate arrays, which also avoids `shift()`.

**Complexity.** Each person joins and leaves the queue once: $O(n)$ time. The queue holds at most one round plus part of the next, which for a full binary tree is about $n/2$ people, so $O(w)$ space for the widest round $w$.

**Edge cases.** An empty tree gives an empty list of rounds, not a list holding one empty round. Many follow-ups are small changes to this loop: the last person in each round is the view from the right; the longest round is the tree's width; reversing every other round gives a zig-zag order.

## When recursion runs out of room

Recursion keeps one *stack frame*, a small record of a call's variables, for every call that has started and not finished. A walk down a tree of height $h$ needs $h$ frames at once. Insert call numbers into a plain search tree in sorted order and each new value goes to the right of the last: the tree becomes a chain, and its height equals its size.

Python allows 1,000 frames by default. On the Python used to test this book, `is_search_tree` managed a chain of 997 nodes and raised `RecursionError` on 998. `richest_ending` managed only 499, although it looks just as innocent. The reason is the expression inside its `max`: `richest_ending(child) for child in ...` is a generator, a generator needs a frame of its own, and so every level of the tree costs two. Node gave up on `isSearchTree` at about 7,500 nodes in a fresh process and at about 9,200 once the function had been called many times, most likely because the compiled version needs smaller frames. Raising Python's limit with `sys.setrecursionlimit` moves the cliff without removing it.

The safe fix is to keep the frames yourself, in a list used as a stack. This in-order walk slides left as far as it can, pushing each node it passes; then it takes the most recent node off the stack, records it, and moves into that node's right branch.

### Python
```python
def in_order_values(root):
    values, stack, node = [], [], root
    while stack or node is not None:
        while node is not None:
            stack.append(node)
            node = node.left
        node = stack.pop()
        values.append(node.value)
        node = node.right
    return values
```

### JavaScript
```javascript
function inOrderValues(root) {
  const values = [];
  const stack = [];
  let node = root;
  while (stack.length > 0 || node) {
    while (node) {
      stack.push(node);
      node = node.left;
    }
    node = stack.pop();
    values.push(node.value);
    node = node.right;
  }
  return values;
}
```

The invariant is: *the stack holds, from bottom to top, the ancestors of `node` whose own value and right branch have not been visited yet, in the order they must be visited*. Each node is pushed once and popped once, so the walk is $O(n)$ time and $O(h)$ space, and $h$ can be a million without trouble. To check a search tree with it, compare each value with the one before and stop at the first that is not larger. Stopping after the $k$-th value gives the $k$-th smallest call number, a common follow-up.

Upward work, such as heights, needs one more trick, because a node must be met twice: once to send its children off and once to combine what they bring back. The simplest way is two passes. Walk the tree from the top with a stack, writing down each node as you meet it. In that list every parent stands before its children, so reading the list *backwards* meets both children before their parent, and each node can combine two finished answers. "Trees without left and right", later in the chapter, turns this into a small tool that half of the later problems use.

## Problem 4: The longest pipe run

A farm's irrigation pipes branch out from a pump. At each junction a pipe splits into at most two, and the network has no loops. To test the pressure, the engineer wants the longest run of pipe sections between *any* two junctions, measured in sections. The run does not have to pass through the pump.

With the network `["A", "B", "C", "D", "E", None, None, "F", None, None, "G", "H", None, None, "I"]` the answer is 6: the run H, F, D, B, E, G, I. It turns at B and never reaches the pump at A.

**The slow way.** Every run turns at some junction, its highest point. For each junction, compute the heights of its two branches from scratch and add them: $O(n^2)$ on a chain-like network.

**The insight.** One upward walk can do both jobs. The longest run that turns at a junction goes as far down the left branch as possible and as far down the right branch as possible, so its length in sections is `height(left) + height(right)`, counting heights in nodes. The function should *return* the height, because that is what the parent needs, and *record* the best turning run on the side, because that is what the question asks. Returning one thing and recording another is the pattern to remember.

### Python
```python
def longest_pipe_run(root):
    best = 0

    def height(node):
        nonlocal best
        if node is None:
            return 0
        left, right = height(node.left), height(node.right)
        best = max(best, left + right)
        return 1 + max(left, right)

    height(root)
    return best
```

### JavaScript
```javascript
function longestPipeRun(root) {
  let best = 0;
  const height = (node) => {
    if (!node) return 0;
    const left = height(node.left);
    const right = height(node.right);
    best = Math.max(best, left + right);
    return 1 + Math.max(left, right);
  };
  height(root);
  return best;
}
```

![The pipe network with the height of each junction and the longest run highlighted](10-pipe-heights.svg)
<p align="center">Figure 2: Each junction returns its height; at B the two branches give 3 + 3 = 6 sections</p>

| Junction | Left height | Right height | Run turning here | Best so far | Returns |
| --- | --- | --- | --- | --- | --- |
| H | 0 | 0 | 0 | 0 | 1 |
| F | 1 | 0 | 1 | 1 | 2 |
| D | 2 | 0 | 2 | 2 | 3 |
| I | 0 | 0 | 0 | 2 | 1 |
| G | 0 | 1 | 1 | 2 | 2 |
| E | 0 | 2 | 2 | 2 | 3 |
| B | 3 | 3 | **6** | 6 | 4 |
| C | 0 | 0 | 0 | 6 | 1 |
| A | 4 | 1 | 5 | 6 | 5 |

The run through the pump at A is only 5 sections. A solution that only looks at the root's two branches would report 5.

**Complexity.** One visit per junction: $O(n)$ time and $O(h)$ space.

**Edge cases.** An empty network and a single junction both give 0, since there is no section to walk. If the question counts junctions instead of sections, add 1 to a non-empty answer. If pipes have different lengths, store each length on its node and return the longest weighted drop instead of a count; the structure is unchanged.

## Problem 5: Where two players would meet

A knockout tennis tournament is a binary tree. The players are the leaves, each match is a node, and the final is the root. If two players keep winning, in which match will they meet?

With eight players in the bracket `["Final", "SF1", "SF2", "QF1", "QF2", "QF3", "QF4", "Ana", "Bea", "Cal", "Dov", "Eda", "Fin", "Gus", "Hal"]`, Bea and Dov would meet in SF1, Eda and Fin in QF3, and Ana and Hal only in the final. Asking about a player who is not in the draw should give no answer.

The match is the two players' *lowest common ancestor*: the deepest node that has both of them somewhere below it, or is one of them.

**The slow way.** For every match, search its whole branch for both players, and keep the deepest match that has both: $O(n^2)$ for a chain-like tree. Recording the two root-to-player paths and comparing them is $O(n)$, but needs two searches and extra lists.

**The insight.** Ask each node an upward question: "how many of the two players are in your branch, counting yourself?" A node whose answer is 2, when neither child's answer was 2, is the meeting point. Because the walk is post-order, the first node to reach 2 is the lowest one; every ancestor above it also counts 2, but the answer is already recorded.

### Python
```python
def meeting_match(root, first, second):
    answer = None

    def found_below(node):
        nonlocal answer
        if node is None:
            return 0
        found = found_below(node.left) + found_below(node.right)
        if node.value == first:
            found += 1
        if node.value == second:
            found += 1
        if found == 2 and answer is None:
            answer = node.value
        return found

    found_below(root)
    return answer
```

### JavaScript
```javascript
function meetingMatch(root, first, second) {
  let answer = null;
  const foundBelow = (node) => {
    if (!node) return 0;
    let found = foundBelow(node.left) + foundBelow(node.right);
    if (node.value === first) found++;
    if (node.value === second) found++;
    if (found === 2 && answer === null) answer = node.value;
    return found;
  };
  foundBelow(root);
  return answer;
}
```

![The bracket with the count each match reports upwards for Bea and Dov](10-bracket-counts.svg)
<p align="center">Figure 3: QF1 and QF2 each report 1; SF1 is the first match to see both players</p>

For Bea and Dov, Ana returns 0 and Bea returns 1, so QF1 returns 1. Cal returns 0 and Dov returns 1, so QF2 returns 1. SF1 adds them to get 2 and becomes the answer. The whole SF2 branch returns 0, and the final sees 2 again but leaves the answer alone.

**Complexity.** $O(n)$ time, since every match is visited, and $O(h)$ space. A bracket of 128 players has 255 nodes and a height of 8.

**Edge cases.** If one name is missing, no node ever counts 2 and the answer is nothing. The popular shorter version, "return the node if it is one of the two, otherwise combine the children", returns the one player it found in that case, which is wrong; counting avoids it. If one name is a match, such as SF1 and Cal, the answer is SF1 itself, because a node counts as its own ancestor. Labels must be unique.

**In a search tree it is easier.** If the tree is a search tree, start at the root and compare: if both values are smaller, go left; if both are larger, go right; otherwise you are standing on the meeting point. That is $O(h)$ time and $O(1)$ space, with no counting, but it relies on the ordering rule and on both values being present.

## Problem 6: Words that share a beginning

A library's catalogue search box suggests titles as someone types. Each keystroke must be answered at once, and many words share their first letters.

A trie is a tree of letters. Each path from the root spells a prefix, and words that begin alike share the same path. That makes it a natural fit for suggestions as someone types.

Here each node is a dictionary from a letter to the next node, and a special key, the empty string, marks that a complete word ends at this node.

### Python
```python
class Suggester:
    def __init__(self):
        self.root = {}

    def add(self, word):
        node = self.root
        for letter in word:
            node = node.setdefault(letter, {})
        node[""] = True  # a complete word ends here

    def suggest(self, prefix):
        node = self.root
        for letter in prefix:
            if letter not in node:
                return []
            node = node[letter]
        found = []

        def collect(node, word):
            for letter in sorted(node):
                if letter == "":
                    found.append(word)
                else:
                    collect(node[letter], word + letter)

        collect(node, prefix)
        return found
```

### JavaScript
```javascript
function Suggester() {
  const root = new Map();
  return {
    root,
    add(word) {
      let node = root;
      for (const letter of word) {
        if (!node.has(letter)) node.set(letter, new Map());
        node = node.get(letter);
      }
      node.set("", true); // a complete word ends here
    },
    suggest(prefix) {
      let node = root;
      for (const letter of prefix) {
        node = node.get(letter);
        if (!node) return [];
      }
      const found = [];
      const collect = (node, word) => {
        for (const letter of [...node.keys()].sort()) {
          if (letter === "") found.push(word);
          else collect(node.get(letter), word + letter);
        }
      };
      collect(node, prefix);
      return found;
    },
  };
}
```

Add `carton`, `car`, `cat` and `dog`, in that order.

| Word added | Path walked | New letter nodes | End marker placed after |
| --- | --- | --- | --- |
| carton | c a r t o n | 6 | c-a-r-t-o-n |
| car | c a r, all existing | 0 | c-a-r |
| cat | c a existing, then t | 1 | c-a-t |
| dog | d o g | 3 | d-o-g |

![A trie holding car, carton, cat and dog, with end markers](10-trie.svg)
<p align="center">Figure 4: Ten letter nodes store four words with fifteen letters; filled nodes mark where a word ends</p>

The four words have 15 letters but need only 10 letter nodes, because three of them share their start. Now `suggest("car")` walks c, a, r, then collects everything below. Keys are visited in sorted order, and the empty string sorts before every letter, so `car` is recorded before the walk continues through t, o, n to `carton`. The result is `["car", "carton"]`, in alphabetical order without a separate sort. A prefix that leaves the trie, such as `x`, returns an empty list after one step. The empty prefix returns every word.

The end marker matters. Without it, a trie that holds only `carton` could not tell you whether `car` was ever added.

**Complexity.** Adding a word of length $L$ takes $O(L)$ time. A suggestion for a prefix of length $P$ takes $O(P)$ to find the branch, then time proportional to the size of that branch to collect it. A one-letter prefix can match thousands of words; real search boxes stop after the first few, which you can do by ending `collect` once `found` is long enough.

**Edge cases.** Adding a word twice is harmless: the walk follows existing nodes and sets the same marker. Upper and lower case are different letters, so normalise input before adding and before searching.

## Problem 7: A crossword helper

A crossword solver knows some letters of an answer and not others. Given a pattern such as `c?t`, where `?` stands for any one letter, list every word in the trie that fits, in alphabetical order.

With the words `cat, cot, cut, cart, coat, colt, dot, port, cast`, the pattern `c?t` fits `cat`, `cot` and `cut`, and `?o?t` fits `coat`, `colt` and `port`.

**The slow way.** Check every word: is it the right length, and does each known letter match? That is $O(N \cdot L)$ for $N$ words of length $L$, every time, even for a pattern that starts with a letter almost no word starts with.

**The insight.** Walk the trie and the pattern together. A known letter allows one step, into that letter's branch, or none if the branch is missing. A `?` allows a step into every branch. When the pattern runs out, a word fits only if an end marker is there. The trie throws away whole groups of words at once: as soon as a known letter is missing, every word below that point is gone in a single check.

### Python
```python
def crossword_fits(suggester, pattern):
    found = []

    def walk(node, i, word):
        if i == len(pattern):
            if "" in node:
                found.append(word)
            return
        if pattern[i] == "?":
            for letter in sorted(node):
                if letter != "":
                    walk(node[letter], i + 1, word + letter)
        elif pattern[i] in node:
            walk(node[pattern[i]], i + 1, word + pattern[i])

    walk(suggester.root, 0, "")
    return found
```

### JavaScript
```javascript
function crosswordFits(suggester, pattern) {
  const found = [];
  const walk = (node, i, word) => {
    if (i === pattern.length) {
      if (node.has("")) found.push(word);
      return;
    }
    if (pattern[i] === "?") {
      for (const letter of [...node.keys()].sort()) {
        if (letter !== "") walk(node.get(letter), i + 1, word + letter);
      }
    } else if (node.has(pattern[i])) {
      walk(node.get(pattern[i]), i + 1, word + pattern[i]);
    }
  };
  walk(suggester.root, 0, "");
  return found;
}
```

The function takes the `Suggester` from Problem 6 and reads its `root`, so one trie serves both features. Here is the walk for `?o?t`.

| Position | Pattern | Branches tried | Survivors |
| --- | --- | --- | --- |
| 0 | `?` | c, d, p | c, d, p |
| 1 | `o` | co, do, po | co, do, po |
| 2 | `?` | coa, col, cot, dot, por | all five |
| 3 | `t` | coat, colt, port exist; cot and dot have no `t` below | coat, colt, port |
| end | | end markers on all three | **coat, colt, port** |

The whole `ca` and `cu` branches, which hold four of the nine words, were dropped at position 1 by a single check each.

**Complexity.** With no `?`, this is a plain lookup, $O(L)$. Each `?` multiplies the branches tried by up to the alphabet size, so the worst case, a pattern of nothing but `?`, visits every node down to depth $L$. That is still no worse than scanning every word, and usually far better, because real words share prefixes.

**Edge cases.** A pattern longer than every word returns nothing; a pattern of all `?` returns every word of exactly that length. If many patterns begin with `?` and end with known letters, such as `??ing`, a second trie built from reversed words lets you start from the known end.

### Other ways to store words

A trie is not automatically the right choice. A hash set, from Chapter 3, Hash Lookups, and a sorted list with binary search, from Chapter 6, Binary Search, each win in some situations.

| Question | Hash set | Sorted list | Trie |
| --- | --- | --- | --- |
| Is this exact word stored? | $O(L)$ on average | $O(L \log N)$ | $O(L)$ |
| All words starting with a prefix | Scan every word | Binary search to the first match, then read forwards | Walk $P$ steps, then collect the branch |
| A pattern with unknown letters | Scan every word | Scan, unless the first letters are known | Prune branch by branch |
| Adding a word | $O(L)$ on average | $O(N)$ to shift the list | $O(L)$ |
| Memory | One entry per word | One entry per word | One node per distinct prefix, each with its own map |

The last row is the trie's weakness. Every node is a separate map. On the Python used for this book an empty dictionary is 64 bytes, and one with a single entry is 184, so the ten letter nodes of Figure 4 take more memory than the four words. Two common fixes: store children in a fixed array of 26 slots when the trie is dense, or collapse chains of single-child nodes into one node labelled with a whole string, which is called a *radix tree*. In Figure 4 the chain t, o, n below `car` would become a single node labelled `ton`.

## Why one visit is enough

A function that visits each node once and never looks back can feel like a trick that happens to work. It is not, and in an interview "why is that right?" deserves a better answer than another example. There are six short arguments behind the first seven problems. For each, the question to ask is what would break it.

### The report is right for every tree

Take `height` from Problem 4 and the claim "it returns the number of nodes on the longest way down". Sort all trees by size. For the empty tree the claim holds, because it returns 0. Now take a tree of $n$ nodes and suppose that the claim holds for all smaller ones. Both branches are smaller, so both reports are right. The longest way down starts at the root and continues into one of the branches, and the better continuation is the longer one, so $1 + \max(left, right)$ is right too. Nothing was said about how many levels there are or what shape they form.

The argument leans on two things that sound too obvious to mention. Every call is on a *smaller* tree, and the two branches have *nothing in common*. Figure 5 shows a network of four junctions in which two pipes run into the same one. It has no node called "wrong", and the program happily treats it as a tree. A function that counts nodes says five, since D is reached twice. `longest_pipe_run` says 4, for the run D, B, A, C, D, which uses one junction as both of its ends. The longest run that repeats nothing has 3 sections. If a link could also lead back upwards, the calls would never reach a smaller tree, and the recursion would not end at all.

![On the left four junctions with pipes from B and from C into the same D; on the right the tree that the program believes it is walking, with D drawn twice](10-shared-junction.svg)
<p align="center">Figure 5: Two pipes into one junction. The program walks the tree on the right, in which D exists twice</p>

So before trusting any upward walk, make sure the thing is a tree: every node but one has exactly one parent, and all of them can be reached from the root.

### The best over all runs is the best over turning points

`longest_pipe_run` never compares two runs with each other. It takes a maximum over junctions, and that is enough, because every run has exactly one highest junction. Sort the runs into groups by that junction. Within one group the two halves of the run lie in different branches and do not affect each other, so the best of the group is the longest way down on the left plus the longest on the right. The best overall is the best of the groups. This argument, *sort the candidates by the one node that is highest, and find the best of each group from two reports*, works for any question about paths between any two nodes, and it is the first thing to try on one.

### What a branch must report

How do you know that a report contains enough? Use an exchange test. *If two branches give the same report, it must be possible to swap one for the other under any parent without changing the answer.* If you can find two branches with equal reports and a parent that tells them apart, something is missing from the report, and the example usually shows you what.

Try it on a common question: is a tree *height-balanced*, meaning that at every node the heights of the two branches differ by at most 1? Suppose a branch reports only yes or no. A single node says yes, and so does a full tree of seven nodes and three levels. Hang either one beside an empty branch. Above the single node the parent is balanced, with heights 1 and 0. Above the full tree it is not, with 3 and 0. Two equal reports, two different answers, so yes-or-no is not enough. The example names the missing piece, which is the height. With both, the test cannot be failed, because the parent's own verdict and height are computed from nothing else.

Chapter 13, Dynamic Programming, applies the same test to the states of a table. The two are the same idea: a report is what the past, or the branch, is allowed to tell the future.

### Two limits stand for every ancestor

In Problem 2 a node at depth 20 has 20 ancestors, and each of them has a rule about it. The code passes down only two numbers. The invariant is that `low` is the largest ancestor from which the walk turned right, and `high` the smallest from which it turned left. A value above the largest of a set is above them all, so two comparisons settle all 20 rules.

When the walk turns left at a node, the code sets `high` to the node's value without taking the smaller of the old and new limits. That is safe only because the node has just been checked against the old limit: its value is below `high`, so it *is* the smaller. Move the check after the recursive calls and this shortcut can widen the range instead of narrowing it. The order of the lines is part of the proof.

### Neighbours are enough in order

The other way to check a search tree reads the values in order and compares each with the one before. Why is it enough to compare neighbours in the list, when comparing neighbours in the *tree* failed? In the in-order list, everything in a node's left branch stands before it and everything in its right branch stands after it. If every value is larger than the one just before it, then it is larger than all that came before, by following the chain of comparisons. The tree has no such chain: 50, 30, 40, 55 is a walk down in which each step obeys its own rule, but the steps point in different directions, and nothing follows about 55 and 50.

### The queue holds one round at a time

Problem 3 rests on this: at the start of round $r$, the queue holds exactly the people at depth $r$, from left to right. It is true for round 0. During the round, exactly those people are taken out, and what they add behind them is their children, who are the people at depth $r + 1$, in the same order. Exchange the queue for a stack, taking the newest first, and the second round goes wrong at once. After the head teacher's call the stack holds Asha and Ben. Ben is taken first and adds Eli, and the second call of the round then goes to Eli, who should wait for the next.

Problem 5 needs an order too. The matches that both players could reach form a chain from their meeting point up to the final. In post-order a node is finished before its parent, so the lowest of the chain is the first to count two. Make the comparison before the recursive calls instead, and there is nothing yet to count.

## Problem 8: Drops of exactly ten centimetres

A marble run starts at the top as one track, and at each junction a track splits into at most two. Every section of track changes the marble's height: most drop it, and a few have a motor that lifts it. The builders want to place a bell wherever the marble has just dropped exactly 10 centimetres, counted over some unbroken stretch of sections. The stretch may begin anywhere, but it only runs downstream. How many such stretches are there?

The run is `[-4, 3, -9, -4, -7, 3, -4, -5, -2, -3]`, with drops as negative numbers. The answer is 3: the stretch −4, 3, −4, −5 from the very top, the stretch −4, −9, 3 also from the top, and −7, −3, which begins half-way down.

**The slow way.** Start at each section and walk down everything below it, adding as you go. A section at depth $d$ is reached from all $d$ sections above it, so a long run without many junctions costs $O(n^2)$.

**The insight.** Look at one route from the top to a section and the question is familiar: count the stretches that end here and add up to the target. Chapter 4, Running Totals, does it with a running total and a map. If the total so far is `total`, a stretch ending here adds up to `target` exactly when the total just before it began was `total - target`. So keep a count of how often each total has occurred, and look up one number.

In a tree there are many routes, and they share their beginnings. One map can serve them all, on one condition: it must describe *the route from the top to where the walk now stands*, and nothing else. When the walk leaves a section to go back up, that section's total must be taken out again.

### Python
```python
def exact_stretches(root, target):
    seen = {0: 1}

    def walk(node, above):
        if node is None:
            return 0
        total = above + node.value
        found = seen.get(total - target, 0)
        seen[total] = seen.get(total, 0) + 1
        found += walk(node.left, total) + walk(node.right, total)
        seen[total] -= 1  # leaving: this total is no longer on the path
        return found

    return walk(root, 0)
```

### JavaScript
```javascript
function exactStretches(root, target) {
  const seen = new Map([[0, 1]]);
  const walk = (node, above) => {
    if (!node) return 0;
    const total = above + node.value;
    let found = seen.get(total - target) ?? 0;
    seen.set(total, (seen.get(total) ?? 0) + 1);
    found += walk(node.left, total) + walk(node.right, total);
    seen.set(total, seen.get(total) - 1); // leaving: this total is no longer on the path
    return found;
  };
  return walk(root, 0);
}
```

![The marble run with the running total beside each section; the current route is highlighted, and the map lists only the totals on it](10-marble-run.svg)
<p align="center">Figure 6: The walk stands at the last section, on the far right. Its total is −17, so it looks for −7. There was a −7 in the left half, but the walk has left that half and its totals have been taken out of the map</p>

Now see what the undo is worth. Leave out the line `seen[total] -= 1` and the same run gives 4. The extra one is found at the section −4 on the far right, where the total is −17. It looks for −7, and finds one, left behind by the section −2 in the left half of the run. That "stretch" would begin on one track and end on another.

| Walk stands at | Total | Looks for | Found on the route? | Without the undo |
| --- | --- | --- | --- | --- |
| −5, after −4, 3, −4 | −10 | 0 | yes, the start | yes |
| −3, after −4, 3, −7 | −11 | −1 | yes, after the 3 | yes |
| 3, after −4, −9 | −10 | 0 | yes, the start | yes |
| −4, after −4, −9 | −17 | −7 | no | **yes, from another track** |

**The order of three lines.** The lookup comes before the section's own total goes into the map. The other way round, a target of 0 would count the empty stretch at every section. And the map starts with one 0 in it, the total before anything has happened, without which no stretch could begin at the very top.

**Complexity.** One visit to each section, with a lookup and two updates: $O(n)$ time on average. The map holds at most one entry for each total met so far, $O(n)$; delete entries that fall to 0 and it shrinks to the length of the current route.

**Edge cases.** An empty run gives 0. For a target of 0 the function counts stretches that leave the marble where it was. The totals are whole numbers here; in fractions of a centimetre the lookup would need care, since sums of decimal fractions do not come out exactly equal.

**The general lesson.** A tree walk is a sequence of single routes, one after another. Any method for a list that can take back its last step can be carried over to all the routes at once: do the step on the way down, undo it on the way up. The same shape, with choices in place of children, is the whole of Chapter 12, Backtracking.

## Problem 9: The part of the register you can keep

The volunteer of Problem 2 has edited more trees by hand, and most of them are broken. Rebuilding a register from the shelves is slow work, so the library wants to keep as much as it can. A *branch* is a node with everything below it. What is the size of the largest branch that is still a valid search tree?

For the tree of Problem 2, `[50, 30, 70, 20, 40, 60, 80, None, None, 35, 55]`, the whole tree fails, because 55 lies to the left of 50. The branch at 30, however, is in perfect order. It has five nodes, 20, 30, 35, 40 and 55, and the branch at 70 has three, so the answer is 5. The number 55 is wrong only in the eyes of the root.

**The slow way.** Run `is_search_tree` at every node and take the largest success. Each node is then checked once for every ancestor, which is $O(n \cdot h)$.

**Growing the report.** Limits that come from above are no use here. A branch does not know which of its ancestors will turn out to be the top of the piece that is kept, so the information has to flow upwards. What must a branch report? Start with the least and use the exchange test.

*First try: whether the branch is valid, and its size.* Two branches may both be valid with one node each, one holding 10 and the other 99. As left children of a node holding 50, the first is fine and the second is not. The report needs values.

*Second try: valid, size, and the value at its top.* The branch at 30 and a single node holding 30 have the same top. Under a parent holding 50, the single node is fine as a left child and the branch of five is not, since it hides a 55. The value at the top is not the one that matters.

*Third try: valid, size, smallest value, largest value.* Now the test holds. A parent with value $v$ accepts its left branch if the largest value there is below $v$, and its right branch if the smallest there is above $v$. The new smallest value comes from the left branch, or is $v$ itself if that branch is empty; the largest comes from the right.

![The library's tree with the report of each branch beside it: size, smallest and largest value; the root has no report because 55 is not below 50](10-branch-reports.svg)
<p align="center">Figure 7: Every branch sends up its size and its range. The branch at 30 reports 5 nodes from 20 to 55, and the root turns it down</p>

**What does an empty branch report?** Its size is 0. Its smallest and largest values should be chosen so that no parent needs a special case. The parent will ask "is your largest value below $v$?", and an empty branch should always pass, so its largest is minus infinity. For the same reason its smallest is plus infinity. It looks odd, a range that is inside out, and it is exactly right: it is the only pair that leaves any range unchanged when the two are combined with `min` and `max`.

### Python
```python
def largest_sound_branch(root):
    best = 0

    def report(node):
        nonlocal best
        if node is None:
            return 0, float("inf"), float("-inf")
        left, right = report(node.left), report(node.right)
        if left is None or right is None:
            return None
        left_size, left_low, left_high = left
        right_size, right_low, right_high = right
        if not left_high < node.value < right_low:
            return None
        size = left_size + 1 + right_size
        best = max(best, size)
        return size, min(left_low, node.value), max(right_high, node.value)

    report(root)
    return best
```

### JavaScript
```javascript
function largestSoundBranch(root) {
  let best = 0;
  const report = (node) => {
    if (!node) return [0, Infinity, -Infinity];
    const left = report(node.left);
    const right = report(node.right);
    if (left === null || right === null) return null;
    const [leftSize, leftLow, leftHigh] = left;
    const [rightSize, rightLow, rightHigh] = right;
    if (!(leftHigh < node.value && node.value < rightLow)) return null;
    const size = leftSize + 1 + rightSize;
    best = Math.max(best, size);
    return [size, Math.min(leftLow, node.value), Math.max(rightHigh, node.value)];
  };
  report(root);
  return best;
}
```

The report is `None` when a branch is broken, and a broken branch breaks every branch above it. Nothing larger can be found on the way to the root after that, but the walk still has to visit the other branches.

**Complexity.** $O(n)$ time, one visit to each node, and $O(h)$ space.

**Edge cases.** An empty register gives 0. A single node is always valid, so any other tree gives at least 1. Equal values count as a fault, as in Problem 2.

**A different question.** "The largest group of *connected* nodes that is a valid search tree" sounds the same, but there a branch may be cut off below as well as above. In the library tree the root could drop 55 and keep the other eight. For that version, what a branch can offer depends on the limits its ancestors impose, information has to flow in both directions, and the problem is a good deal harder. When somebody says "subtree", ask whether everything below must come along.

## Problem 10: A pedigree over the telephone

A sheep breeder has the pedigree of a ram on paper: the ram, its mother and father, their mothers and fathers, as far as anyone knows. Breeders say *dam* and *sire* for the two parents. She reads it to the breed society over the telephone, one word at a time. What should she say, so that the clerk at the other end can draw exactly the same tree, and knows when it is finished?

A pedigree is a binary tree that grows backwards in time: the ram is the root, and each animal has a dam on the left and a sire on the right. Either may be missing.

```text
Bracken
    dam: Heather
        dam: not known
        sire: Moss
    sire: Rowan
        dam: Sorrel
        sire: not known
```

**Names alone are not enough.** Suppose the rule is "say the animal, then its dam's side, then its sire's side". For a ram with one known parent she says "Bracken, Heather", and the clerk cannot tell whether Heather is the dam or the sire. Two animals can be drawn in 2 ways, three in 5, and five in 42, all with the same names in the same order.

**The insight.** Say something for the parents that are *missing*. The message for the pedigree above, with a dash for "not known", is

```text
Bracken  Heather  -  Moss  -  -  Rowan  Sorrel  -  -  -
```

The clerk keeps a list of empty places waiting to be filled. At first there is one, the place for the ram. Each word fills the place opened most recently. If it is a name, it opens two more, for its sire and then, on top, its dam. If it is "not known", it opens none.

![The number of open places after each word of the message, rising by one at a name and falling by one at a dash, and reaching zero at the last word](10-open-places.svg)
<p align="center">Figure 8: One place is open before the first word. A name fills one and opens two, a dash only fills one. The message ends when no place is left</p>

**When is the message finished?** Exactly when no place is open. Nobody needs to say "that is all". The count starts at 1, a name adds 1 to it and a dash takes 1 away, so a pedigree with $n$ names has $n + 1$ dashes, whatever its shape: here 5 and 6.

That gives a check which needs no tree at all. `message_complete` below runs through the words with a single number, and answers whether the message is whole. It catches a surprising amount. If one word is lost on the line, the final count is off by one. If a name is heard as a dash or the reverse, it is off by two. Either way it cannot end at 0. Two mistakes can cancel out, so it is a check and not a guarantee.

### Python
```python
def dictate(root):
    words, stack = [], [root]
    while stack:
        node = stack.pop()
        words.append(None if node is None else node.value)
        if node is not None:
            stack.append(node.right)
            stack.append(node.left)
    return words


def message_complete(words):
    open_places = 1
    for word in words:
        if open_places == 0:
            return False
        open_places += -1 if word is None else 1
    return open_places == 0


def tree_from_dictation(words):
    if not message_complete(words):
        raise ValueError("the message is cut short or runs on")
    top = TreeNode(None)
    open_places = [(top, "left")]
    for word in words:
        parent, side = open_places.pop()
        if word is not None:
            node = TreeNode(word)
            setattr(parent, side, node)
            open_places.append((node, "right"))
            open_places.append((node, "left"))
    return top.left
```

### JavaScript
```javascript
function dictate(root) {
  const words = [];
  const stack = [root];
  while (stack.length > 0) {
    const node = stack.pop();
    words.push(node ? node.value : null);
    if (node) stack.push(node.right, node.left);
  }
  return words;
}

function messageComplete(words) {
  let openPlaces = 1;
  for (const word of words) {
    if (openPlaces === 0) return false;
    openPlaces += word === null ? -1 : 1;
  }
  return openPlaces === 0;
}

function treeFromDictation(words) {
  if (!messageComplete(words)) throw new Error("the message is cut short or runs on");
  const top = new TreeNode(null);
  const openPlaces = [[top, "left"]];
  for (const word of words) {
    const [parent, side] = openPlaces.pop();
    if (word !== null) {
      const node = new TreeNode(word);
      parent[side] = node;
      openPlaces.push([node, "right"], [node, "left"]);
    }
  }
  return top.left;
}
```

`dictate` uses its own stack, so it does not mind a deep tree. It pushes the right side first, because the last thing pushed is the first to be read out. `tree_from_dictation` starts with a place on the left of a helper node called `top`, which saves a special case for the root.

**Why the clerk cannot go wrong.** Sender and receiver keep the same list. When she reads a node, she has just taken it from the top of her stack, and pushed its two sides. When he hears it, he takes the top of his list, and pushes two places. By induction the two lists describe the same places after every word, so each word lands where it came from. This is a good way to argue about any pair of functions that write something down and read it back.

**Which orders can be read back?** Each of the usual walks could be dictated, with or without a word for the missing nodes.

| Order | With a word for each missing node | Without |
| --- | --- | --- |
| Top first (pre-order) | Can be read back | Cannot |
| Bottom first (post-order) | Can be read back, starting from the end | Cannot |
| Level by level | Can be read back, with a queue | Cannot |
| In order | **Cannot** | Cannot |

The surprise is the last row. In order, the message for *every* tree of three animals has the pattern "dash, name, dash, name, dash, name, dash". The dashes always fall between the names, so they say nothing about the shape. An interviewer who asks why you chose one order over another is often after this.

**Complexity.** Writing and reading each take $O(n)$ time. The two stacks hold at most $h + 1$ entries for a tree of height $h$, since only one place per level is waiting.

**Edge cases.** The empty pedigree is a message of one dash, not a message of no words. The same animal may appear twice in a pedigree, when two relatives were mated, and this method does not mind, because nodes are places and not names. If the message is stored as text, choose a separator that no name contains, and a mark for "missing" that no animal is called.

**Follow-up: does one pedigree contain another?** Everything about an animal is said without interruption, so each branch is one unbroken stretch of the message. The pedigree of Heather is `Heather - Moss - -`, and it stands in the ram's message as it is. "Is this tree a branch of that one?" becomes "does this list occur inside that list?".

## Problem 11: Two packing lists for one mobile

A large hanging mobile is going to another museum. Every piece carries at most two others, one from its left end and one from its right. The rigger takes it down in a fixed order and writes a list: a piece, then everything on its left, then everything on its right. The photographer writes another list from her picture: all the pieces from left to right, where a piece always hangs to the right of whatever is on its left end and to the left of whatever is on its right end. Can the mobile be put together again from the two lists? Every piece has a different name.

- Rigger, top first: arc, kite, star, moon, fish, leaf, bell
- Photographer, left to right: star, kite, moon, arc, fish, bell, leaf

Neither list has any dashes, and by the last section neither is enough alone. Together they are.

**The insight.** The first piece on the rigger's list is the top of the mobile: arc. Find it on the photographer's list. Everything before it, star, kite and moon, hung on its left, and everything after it on its right. That says how many pieces belong to the left side, three, and so the next three on the rigger's list are that side's own list, top first. Now there are two smaller mobiles, each with two lists.

![The two lists one above the other, cut into stretches: arc, then the left side of three pieces, then the right side of three; below them the finished mobile](10-two-lists.svg)
<p align="center">Figure 9: The top piece splits the photographer's list, and the size of each part splits the rigger's</p>

**The slow version of a right idea.** Written directly, the function finds the top piece with a search along the photographer's list, cuts both lists into new, shorter lists, and calls itself twice. For a mobile that is one long chain, hanging always to the left, each search runs to the far end and each cut copies everything that is left: $O(n^2)$ in all. For 10,000 pieces that is about 50 million steps of searching and at least as much copying.

Two changes remove both. A map from each piece to its position on the photographer's list replaces the search. And no list is cut: the pieces come off the rigger's list strictly one after another, because "a piece, then its left, then its right" is exactly the order in which the calls need them. One counter is enough. The calls only have to pass down which stretch of the photographer's list they are responsible for.

### Python
```python
def rebuild_mobile(top_first, left_to_right):
    place = {piece: i for i, piece in enumerate(left_to_right)}
    if len(place) != len(left_to_right) or len(top_first) != len(left_to_right):
        raise ValueError("every piece must be on both lists, once")
    used = 0

    def build(start, end):
        nonlocal used
        if start == end:
            return None
        piece = top_first[used]
        used += 1
        split = place.get(piece, -1)
        if not start <= split < end:
            raise ValueError(f"the lists disagree about {piece}")
        node = TreeNode(piece)
        node.left = build(start, split)
        node.right = build(split + 1, end)
        return node

    return build(0, len(left_to_right))
```

### JavaScript
```javascript
function rebuildMobile(topFirst, leftToRight) {
  const place = new Map(leftToRight.map((piece, i) => [piece, i]));
  if (place.size !== leftToRight.length || topFirst.length !== leftToRight.length) {
    throw new Error("every piece must be on both lists, once");
  }
  let used = 0;
  const build = (start, end) => {
    if (start === end) return null;
    const piece = topFirst[used++];
    const split = place.get(piece) ?? -1;
    if (split < start || split >= end) throw new Error(`the lists disagree about ${piece}`);
    const node = new TreeNode(piece);
    node.left = build(start, split);
    node.right = build(split + 1, end);
    return node;
  };
  return build(0, leftToRight.length);
}
```

| Call for | Next piece | Position | Left part | Right part |
| --- | --- | --- | --- | --- |
| 0 to 7 | arc | 3 | 0 to 3 | 4 to 7 |
| 0 to 3 | kite | 1 | 0 to 1 | 2 to 3 |
| 0 to 1 | star | 0 | empty | empty |
| 2 to 3 | moon | 2 | empty | empty |
| 4 to 7 | fish | 4 | empty | 5 to 7 |
| 5 to 7 | leaf | 6 | 5 to 6 | empty |
| 5 to 6 | bell | 5 | empty | empty |

Ends are not included, as usual. The left call must be made before the right one, since both take pieces from the same counter. Swap those two lines, and the first example already fails.

**Lists that do not fit together.** The test `start <= split < end` is not decoration. For the lists a, b, c and c, a, b no mobile exists. The photographer says that c alone hangs to the left of a, so the rigger should have written c straight after a, and wrote b. Without the test, the program would look for b outside the stretch it was given, go on with ends that make no sense, and stop somewhere else with a puzzling error. With the test, it says which piece the lists disagree about.

**Complexity.** Each piece is taken once, with one lookup: $O(n)$ time on average and $O(n)$ space.

**Edge cases.** Two empty lists make an empty mobile. Names must be different: with two pieces both called "ring", a chain to the left and a chain to the right give the same two lists, and nobody could tell them apart.

**What about other pairs?** A list with the top *last* works together with the photographer's in the same way, read from its end. But the rigger's list and a top-last list, without the photographer's, are not enough. For a mobile of two pieces they are "arc, kite" and "kite, arc", whether the kite hangs on the left or on the right. Only the left-to-right list says what is on which side.

**The fact to keep.** In both lists, every branch is one unbroken stretch. That was a curiosity in the last problem and a tool in this one. In Problem 13 it becomes the whole solution.

## Trees without left and right

Most trees outside of interviews are not binary and do not come as linked nodes. A company, a folder structure, a river, a comment thread: each item knows the one thing it belongs to, and there may be any number of children. The natural form is a list of parents. `parents[i]` is the number of the node that `i` hangs from, and −1 marks the root.

```text
node      0   1   2   3   4   5   6   7
parent   -1   0   0   1   1   1   2   6
```

This form has one advantage over linked nodes: a node cannot have two parents, because there is only room for one. What it lacks is a way to walk, because the links point only upwards. One function fixes that. It collects the children of each node and then lists all nodes level by level, so that every parent comes before its children.

### Python
```python
def top_down(parents):
    below = [[] for _ in parents]
    order = []
    for node, parent in enumerate(parents):
        if parent < 0:
            order.append(node)
        else:
            below[parent].append(node)
    for node in order:  # the list grows while we read it
        order.extend(below[node])
    return order
```

### JavaScript
```javascript
function topDown(parents) {
  const below = parents.map(() => []);
  const order = [];
  parents.forEach((parent, node) => {
    if (parent < 0) order.push(node);
    else below[parent].push(node);
  });
  for (let i = 0; i < order.length; i++) {
    for (const child of below[order[i]]) order.push(child);
  }
  return order;
}
```

For the list above it returns 0, 1, 2, 3, 4, 5, 6, 7, since the example happens to be numbered in order; with the numbers shuffled it sorts them out.

With that order in hand, no recursion is needed for anything in this chapter:

```text
for node in order:              # downwards: the parent is finished first
    use what the parent has

for node in reversed(order):    # upwards: all children are finished first
    give the parent what this node has
```

The second loop turns the usual upward step round. In the recursive template a node collects reports from its children. Here a node, when its turn comes, already holds everything its children have given it, and passes its own result on to its parent. The size of every branch takes three lines: start with `size[i] = 1` for all, go through the order backwards, and add `size[i]` to `size[parents[i]]`. A chain of a million nodes is no harder than any other tree.

**Is it a tree at all?** If the input is wrong, some nodes may point at each other in a circle, and then no root leads to them. `top_down` never reaches such nodes, and the list it returns is shorter than `parents`. So `len(order) == len(parents)` is a complete test, together with a count of the entries that are −1: one for a tree, several for a *forest*, which is a set of separate trees.

If the input is instead a list of links without a direction, "these two places are joined", choose any node as the root and walk outwards from it, noting for each node where you came from. Problem 15 does this.

## Problem 12: Sledges back to their huts

Eight mountain huts are joined by paths, with no way round in a circle. Guests borrow a sledge at one hut and leave it at another. Before the season ends, every hut should have its two sledges again. A volunteer can carry one sledge at a time, and walking one path with it counts as one carry; the walk back with empty hands is free. How few carries are enough?

The huts are given by the parent list of the last section, `[-1, 0, 0, 1, 1, 1, 2, 6]`, and they now hold `[1, 5, 0, 2, 0, 4, 1, 3]` sledges, sixteen in all.

**A tempting first answer.** Three huts have too many, by 3, 2 and 1. So six sledges must move, and it remains to match them to the huts that are short, as cheaply as possible. That is a hard-looking matching problem, and thinking about *sledges* leads straight into it.

**The insight.** Think about *paths* instead. Take the path between hut 1 and the top hut, 0. If it were closed, the huts would fall into two groups: 1, 3, 4 and 5 below it, and the rest. Below the path there are 5 + 2 + 0 + 4 = 11 sledges, and those four huts should have 8. Whatever plan the volunteer follows, at least 3 sledges must cross this path upwards. The same holds for every path: if the branch below it has a surplus or a shortage of $s$, at least $|s|$ carries use that path. Adding up over all paths gives a number that no plan can beat.

Can a plan reach it? Yes, and the argument is short. Take a hut at the bottom, with a single path. If it has too many sledges, carry the surplus up now. If it has too few, let it wait, note that the hut above owes it that many, and count them as already wanted there. Either way the lowest hut is settled with exactly $|s|$ carries over its path, and what is left is the same problem with one hut fewer. The deliveries that had to wait are made at the end, from the top downwards.

### Python
```python
def fewest_carries(parents, have, want):
    spare = [h - w for h, w in zip(have, want)]
    if sum(spare) != 0:
        return None
    carries = 0
    for hut in reversed(top_down(parents)):
        if parents[hut] >= 0:
            carries += abs(spare[hut])
            spare[parents[hut]] += spare[hut]
    return carries
```

### JavaScript
```javascript
function fewestCarries(parents, have, want) {
  const spare = have.map((h, i) => h - want[i]);
  if (spare.reduce((sum, s) => sum + s, 0) !== 0) return null;
  let carries = 0;
  for (const hut of topDown(parents).reverse()) {
    if (parents[hut] >= 0) {
      carries += Math.abs(spare[hut]);
      spare[parents[hut]] += spare[hut];
    }
  }
  return carries;
}
```

![The eight huts with the sledges they hold; an arrow on each path shows how many cross it and in which direction](10-sledge-flows.svg)
<p align="center">Figure 10: Each path carries the surplus of the branch below it, up if positive, down if negative. The numbers on the paths add up to 10</p>

| Hut | Has | Received from below | Surplus of the branch | Carries on the path up |
| --- | --- | --- | --- | --- |
| 7 | 3 | | 3 − 2 = 1 | 1 |
| 6 | 1 | 1 | 1 − 2 + 1 = 0 | 0 |
| 5 | 4 | | 2 | 2 |
| 4 | 0 | | −2 | 2 |
| 3 | 2 | | 0 | 0 |
| 2 | 0 | 0 | −2 | 2 |
| 1 | 5 | 2 − 2 + 0 = 0 | 5 − 2 = 3 | 3 |

The total is 10. Hut 0 has no path up; its own surplus must come out as 0, or the numbers of sledges do not match and the function returns nothing.

**Complexity.** $O(n)$ time and space, however many sledges there are.

**Edge cases.** No huts and one hut give 0. The values need not be whole: if a path carries water or money, the argument is the same. If a volunteer could carry two sledges at once, each path would need $\lceil |s| / 2 \rceil$ carries. The lower bound changes and so must the argument that it can be reached, because now it matters that two sledges are ready at the same moment.

**Where else this applies.** Asking "what must cross this link?" turns many questions about pairs into a sum with one term for each link. The total of the distances between *all pairs* of huts is an example. A link with $k$ huts below it lies on the route of every pair that it separates, and there are $k(n - k)$ of those. For these eight huts the terms are 7 + 7 + 7 + 7 + 12 + 15 + 16. Exercise 11 asks which is which.

## Problem 13: Which radiators go cold?

The heating of an old school is a tree. The boiler is part 0, and every other part, a junction or a radiator, is fed by exactly one part before it. There is a valve in front of each part, and closing it cuts off that part and everything beyond. While the plumber plans the repairs, she asks two questions again and again. If I close this valve, does that radiator go cold? And how much heat do we lose in all?

The ten parts have the parents `[-1, 0, 0, 1, 1, 2, 2, 2, 4, 6]`, and they give off `[0, 0, 0, 3, 0, 2, 0, 4, 5, 1]` kilowatts; the zeros are junctions.

**The slow way.** For the first question, climb from the radiator towards the boiler until you meet the valve or run out of parts: $O(h)$. For the second, walk everything beyond the valve: $O(n)$. With a few questions that is fine. With 100,000 parts in long lines and as many questions, it is up to 10,000 million steps. Writing down for each valve the full set of parts beyond it makes the questions fast, but the sets of a long chain hold $n^2 / 2$ entries.

**The insight.** The last two problems showed that when a tree is written top first, every branch is one unbroken stretch. So number the parts in that order. Then "everything beyond valve $v$" is not a set that has to be listed; it is a range of numbers, and a range is two numbers.

![The heating tree, and below it the ten parts in a line in top-first order, with one bar under the line for each branch](10-heating-ranges.svg)
<p align="center">Figure 11: Below, the parts in top-first order. Every branch is an unbroken bar, and any two bars are nested or apart</p>

| Part | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Start | 0 | 1 | 5 | 2 | 3 | 6 | 7 | 9 | 4 | 8 |
| End | 10 | 5 | 10 | 3 | 5 | 7 | 9 | 10 | 5 | 9 |

Part 6 has the range 7 to 9, end not included: itself at 7 and part 9 at 8. Does closing valve 2 make part 9 go cold? The start of part 9 is 8, and 8 lies in the range 5 to 10, so yes. That is two comparisons, whatever the size of the building.

The numbers can be found without recursion. Going through the parts upwards gives the size of each branch. Then go downwards, and let every part keep a counter `free` with the next number not yet given away inside its range. A child starts at its parent's `free`, and the parent moves its counter on by the size of the child's branch.

### Python
```python
def branch_ranges(parents):
    order = top_down(parents)
    size = [1] * len(parents)
    for part in reversed(order):
        if parents[part] >= 0:
            size[parents[part]] += size[part]
    start, free = [0] * len(parents), [0] * len(parents)
    for part in order:
        if parents[part] >= 0:
            start[part] = free[parents[part]]
            free[parents[part]] += size[part]
        free[part] = start[part] + 1
    return [(s, s + n) for s, n in zip(start, size)]


def feeds(ranges, valve, part):
    start, end = ranges[valve]
    return start <= ranges[part][0] < end


def heat_lost(parents, output, valves):
    ranges = branch_ranges(parents)
    totals = [0] * (len(parents) + 1)
    for part, (start, _) in enumerate(ranges):
        totals[start + 1] = output[part]
    for i in range(len(parents)):
        totals[i + 1] += totals[i]
    return [totals[ranges[v][1]] - totals[ranges[v][0]] for v in valves]
```

### JavaScript
```javascript
function branchRanges(parents) {
  const order = topDown(parents);
  const size = parents.map(() => 1);
  for (const part of [...order].reverse()) {
    if (parents[part] >= 0) size[parents[part]] += size[part];
  }
  const start = parents.map(() => 0);
  const free = parents.map(() => 0);
  for (const part of order) {
    if (parents[part] >= 0) {
      start[part] = free[parents[part]];
      free[parents[part]] += size[part];
    }
    free[part] = start[part] + 1;
  }
  return start.map((s, part) => [s, s + size[part]]);
}

function feeds(ranges, valve, part) {
  const [start, end] = ranges[valve];
  return start <= ranges[part][0] && ranges[part][0] < end;
}

function heatLost(parents, output, valves) {
  const ranges = branchRanges(parents);
  const totals = new Array(parents.length + 1).fill(0);
  ranges.forEach(([start], part) => { totals[start + 1] = output[part]; });
  for (let i = 0; i < parents.length; i++) totals[i + 1] += totals[i];
  return valves.map((v) => totals[ranges[v][1]] - totals[ranges[v][0]]);
}
```

**The second question** is now about a stretch of a list. Lay the outputs out in the new order and build running totals, as in Chapter 4, Running Totals. The heat behind a valve is the difference between two of them. For valves 0, 1, 2, 4 and 6 the answers are 15, 8, 7, 5 and 1 kilowatts.

**What has happened here.** The tree is gone. A question about a branch has become a question about a stretch, and every tool for stretches is available. If the outputs never change, running totals are enough. If they do, a Fenwick tree from Chapter 4 keeps the sums up to date. If the plumber wants the *lowest* temperature beyond a valve, the structure of Problem 18 finds it. This is often called an *Euler tour* of the tree, after the walk round its edges that visits the parts in this order.

**Complexity.** $O(n)$ to prepare, then $O(1)$ for each question of either kind, with $O(n)$ space.

**Edge cases.** A valve cuts off its own part, so `feeds(ranges, v, v)` is true. The function expects a single boiler. With several, each would start its own numbering at 0 and the ranges would clash, so hang them all from one invented part first. If parts are added to the network now and then, the numbers have to be worked out afresh, which is cheap once a day and not for every change.

## Problem 14: Where two streams meet

An environment agency has measuring stations all over a river system. From each station the water flows on to exactly one next station, and in the end to station 0 at the mouth. When two stations report the same pollutant, the agency wants to know the first station that receives water from both, because that is where the readings can no longer be told apart. The network does not change, and there are very many pairs to ask about.

`downstream` gives the next station for each: `[-1, 0, 1, 2, 3, 3, 5, 2, 7, 8, 1, 10]`. The water from station 6 passes 5, 3, 2, 1 and 0. From station 9 it passes 8, 7, 2, 1 and 0. They meet at station 2. A station counts as receiving its own water, so stations 6 and 3 meet at 3.

This is the question of Problem 5, turned round. There, one question was asked of a tree given from the top, and one visit to every match was a fair price. Here there are only links downstream, and there are thousands of questions.

**The slow way.** Mark every station on the way from the first to the sea, then follow the second until it reaches a marked one. That costs as many steps as the river is long. For 100,000 stations, most of them along one main river, a question may take 100,000 steps.

**The insight.** Walking is slow because it takes one step at a time. Prepare longer steps. For each station write down where the water is after 1 station, after 2, after 4, after 8, and so on. Each row of this table comes from the one before, because two jumps of 4 make a jump of 8. With 17 rows, any distance up to 131,071 is a sum of different jumps, at most one from each row.

Two stages find the meeting point.

*First make the two stations equally far from the sea.* If one is 13 stations further up, move it by jumps of 1, 4 and 8, because $13 = 8 + 4 + 1$. The binary digits of the distance say which jumps to take.

*Then move both together, as far as possible without meeting.* Try the longest jump first. If it would bring both to the same station, do not take it: they have met there, but perhaps they had already met further up. If they are still at different stations after the jump, take it. At the end the two are just above their meeting point, and one single step brings them there.

### Python
```python
def river_table(downstream):
    steps_to_sea = [0] * len(downstream)
    for station in top_down(downstream):
        if downstream[station] >= 0:
            steps_to_sea[station] = steps_to_sea[downstream[station]] + 1
    jumps = [[d if d >= 0 else s for s, d in enumerate(downstream)]]
    while 1 << len(jumps) <= max(steps_to_sea, default=0):
        last = jumps[-1]
        jumps.append([last[last[s]] for s in range(len(last))])
    return steps_to_sea, jumps


def first_common_station(table, a, b):
    steps_to_sea, jumps = table
    if steps_to_sea[a] < steps_to_sea[b]:
        a, b = b, a
    ahead = steps_to_sea[a] - steps_to_sea[b]
    for k, jump in enumerate(jumps):
        if ahead >> k & 1:
            a = jump[a]
    if a == b:
        return a
    for jump in reversed(jumps):
        if jump[a] != jump[b]:
            a, b = jump[a], jump[b]
    return jumps[0][a]
```

### JavaScript
```javascript
function riverTable(downstream) {
  const stepsToSea = downstream.map(() => 0);
  let longest = 0;
  for (const station of topDown(downstream)) {
    if (downstream[station] >= 0) stepsToSea[station] = stepsToSea[downstream[station]] + 1;
    longest = Math.max(longest, stepsToSea[station]);
  }
  const jumps = [downstream.map((d, s) => (d >= 0 ? d : s))];
  while (2 ** jumps.length <= longest) {
    const last = jumps[jumps.length - 1];
    jumps.push(last.map((s) => last[s]));
  }
  return { stepsToSea, jumps };
}

function firstCommonStation({ stepsToSea, jumps }, a, b) {
  if (stepsToSea[a] < stepsToSea[b]) [a, b] = [b, a];
  const ahead = stepsToSea[a] - stepsToSea[b];
  jumps.forEach((jump, k) => {
    if ((ahead >> k) & 1) a = jump[a];
  });
  if (a === b) return a;
  for (let k = jumps.length - 1; k >= 0; k--) {
    if (jumps[k][a] !== jumps[k][b]) [a, b] = [jumps[k][a], jumps[k][b]];
  }
  return jumps[0][a];
}
```

![The river with stations 6 and 9 and the jumps tried: a jump of four would join them at station 1 and is refused, a jump of two leads to 3 and 7, and one step more leads to 2](10-river-jumps.svg)
<p align="center">Figure 12: From 6 and 9, a jump of 4 lands on the same station and is refused; a jump of 2 leads to 3 and 7; the next station of both is 2</p>

**Why the largest jump first is right.** Suppose both stations are $d$ steps from the meeting point. Above it their ways are separate, and from it on they are the same. So a jump of length $j$ leaves them apart exactly when $j < d$. The loop therefore collects the largest total that is still at most $d - 1$, trying each power of two once, from large to small. That is how the binary digits of $d - 1$ are found, and every number can be written that way, so the total comes out as exactly $d - 1$. The final step makes it $d$.

The reasoning is that of a binary search: a row of "still apart, still apart, met, met", and a search for the place where it flips. Chapter 6, Binary Search, takes the same falling powers of two through a different table.

Take stations 6 and 10. They are 5 and 2 steps from the sea, so station 6 has to move 3 = 1 + 2 steps, to 5 and then to 2. Now the pair is 2 and 10. Jumps of 4 and of 2 bring both to station 0, and a jump of 1 brings both to station 1, so all are refused. One step on from 2 is station 1, the answer.

**Complexity.** The table takes $O(n \log h)$ time and space, where $h$ is the longest way to the sea, and each question $O(\log h)$. For the long river that is about 1.7 million numbers, and at most 52 looks at the table in place of 100,000 steps: one for each row in the first stage, two for each row in the second, and one for the last step.

**Edge cases.** The station at the mouth points to itself in the table, so a jump that is too long stays there and does no harm. If the map shows several separate rivers, add one more station for the sea and let them all flow into it. For a single question do not build a table.

**What else the table gives.** The station $k$ steps downstream is one loop over the digits of $k$. The number of steps between two stations is the sum of their distances to the sea, less twice that of their meeting point. If each jump also stores the worst reading that it passes, "the worst reading between here and there" takes the same few looks.

## Problem 15: Where should the orchestra rehearse?

The players of a youth orchestra live in seven villages in a valley. Between any two villages there is only one way to go. Every player travels to each rehearsal from home. In which village should they rehearse, so that the total distance travelled is as small as possible?

There are `[5, 2, 4, 3, 6, 1, 8]` players in villages 0 to 6, which makes 29. The lanes, with their lengths in kilometres, are 0–1: 4, 1–2: 3, 1–3: 6, 3–4: 2, 3–5: 5 and 5–6: 3.

**The slow way.** For each village walk the whole valley and add up players times distance. That is $O(n^2)$, for a question that sounds as if the answers must be closely related.

**The insight.** They are. Suppose the total is known for village 0, and the rehearsal moves to village 1, 4 kilometres away. Take away the lane between them, and the villages fall into two groups. Everyone on the side of village 1 now travels 4 kilometres less, and everyone on the other side 4 more. There are 24 players on the side of village 1 and 5 on the other. So the total falls by $4 \cdot 24$ and rises by $4 \cdot 5$: from 297 to 221. In general, for a lane of length $km$ leading to a village with $beyond$ players at or behind it,

$$total_{next} = total_{here} + km \cdot (all - 2 \cdot beyond)$$

So the work needs two walks. The first goes upwards. It counts the players beyond each lane, and finds the total for village 0 on the way, because each lane is used by exactly the players beyond it. The second goes downwards and applies the formula once for each lane.

### Python
```python
def rehearsal_totals(players, lanes):
    near = [[] for _ in players]
    for a, b, km in lanes:
        near[a].append((b, km))
        near[b].append((a, km))
    came_from = {0: (0, 0)} if players else {}
    for village in (order := list(came_from)):
        for other, km in near[village]:
            if other not in came_from:
                came_from[other] = (village, km)
                order.append(other)
    beyond, total = list(players), [0] * len(players)
    for village in reversed(order[1:]):
        nearer, km = came_from[village]
        beyond[nearer] += beyond[village]
        total[0] += km * beyond[village]
    for village in order[1:]:
        nearer, km = came_from[village]
        total[village] = total[nearer] + km * (beyond[0] - 2 * beyond[village])
    return total
```

### JavaScript
```javascript
function rehearsalTotals(players, lanes) {
  const near = players.map(() => []);
  for (const [a, b, km] of lanes) {
    near[a].push([b, km]);
    near[b].push([a, km]);
  }
  const cameFrom = new Map(players.length > 0 ? [[0, [0, 0]]] : []);
  const order = [...cameFrom.keys()];
  for (let i = 0; i < order.length; i++) {
    for (const [other, km] of near[order[i]]) {
      if (cameFrom.has(other)) continue;
      cameFrom.set(other, [order[i], km]);
      order.push(other);
    }
  }
  const beyond = [...players];
  const total = players.map(() => 0);
  for (let i = order.length - 1; i > 0; i--) {
    const [nearer, km] = cameFrom.get(order[i]);
    beyond[nearer] += beyond[order[i]];
    total[0] += km * beyond[order[i]];
  }
  for (const village of order.slice(1)) {
    const [nearer, km] = cameFrom.get(village);
    total[village] = total[nearer] + km * (beyond[0] - 2 * beyond[village]);
  }
  return total;
}
```

![The valley with the number of players in each village, the players beyond each lane, and the total distance for each village; village 3 has the smallest](10-orchestra.svg)
<p align="center">Figure 13: The bold number at each village is the total distance if they rehearse there. Moving along a lane helps only while more than half of the 29 players live beyond it</p>

The input is a list of lanes without a direction, so the function first walks outwards from village 0, noting for each village where it came from. That gives the order for both walks.

**The surprise.** Look at the formula again. The length of the lane multiplies the change, but it does not decide its *sign*. A move helps when $beyond$ is more than half of all players, and for no other reason. So the best village does not depend on the lengths of the lanes at all. Start anywhere and keep walking towards the side where more than half of the players live; when there is no such side, stop. From village 0: beyond village 1 live 24 of 29, so go on. Beyond village 3 live 18, more than 14.5, so go on. Beyond villages 4 and 5 live 6 and 9. Stop. Village 3 it is, with 179 kilometres, and it would still be village 3 if a landslide made one lane ten times as long.

Is it safe to stop at the first village where no step helps? Going further along the same way, the group beyond only becomes smaller, because each group contains the next. If the first step does not help, no later one does. A route away from village 3 only ever gets worse. If exactly half of the players live beyond a lane, the villages at both ends of it are equally good.

In a valley with a single road this is the weighted median that placed the milk stand in Chapter 4, Running Totals. The tree says what "the middle" means when the road forks.

**Complexity.** $O(n)$ for all the totals together.

**Edge cases.** No villages give an empty list, and one village gives a total of 0. Villages that cannot be reached from village 0 would silently keep a total of 0, so check that the map is connected if that is in doubt.

**When there is no undo.** The formula works because the players on the *other* side of a lane are found by subtraction: all, less those beyond. Ask instead for the village from which the *farthest* player has the shortest way, and subtraction is gone. The longest way out of a village, not counting the lane you came by, cannot be computed from the longest way overall. The cure is to let every village keep its *two* longest ways out, through different lanes. When the walk goes down a lane, it hands on the longest that does not use this lane, which is one of the two. The method of moving the root from village to village stays the same. It is called *rerooting*, and the question to settle first is always whether what lies on the other side can be found by subtraction or needs a runner-up.

## Problem 16: Fewest generators for the fair

A fair is lit through one tree of cables: every stall's post is connected to one post before it, and post 0 stands at the gate. The mains fail, and the lights must run from generators. A generator can feed a connected group of posts that draw at most `limit` kilowatts together. Cables may be unplugged to separate the groups. How few generators are enough?

Eight posts with the parents `[-1, 0, 0, 0, 1, 1, 3, 3]` draw `[1, 4, 2, 4, 1, 4, 2, 6]` kilowatts, 24 in all, and the limit is 10. At least three generators are needed for 24 kilowatts, and three are enough.

**A plausible rule that fails.** Work upwards, and at each post plug in the branches one after another in the order they are listed, as long as the load stays within the limit. A branch that does not fit gets a generator of its own. At post 1 this gives 4 + 1 + 4 = 9. At post 3, whose branches draw 2 and 6, it gives 4 + 2 = 6, and the 6 is cut off. At post 0 it starts with 1, takes the 9, which makes exactly 10, and has no room for the 2 or for the 6. Two more are cut off, and the total is four generators.

**What should a branch report?** The number of generators in it is certainly needed, and so is the load that is still connected to its top post, which the parent would have to carry. In general there could be a trade: one plan for a branch with few generators and a heavy load at the top, another with more generators and a light one. Then a branch would have to report a whole list of possibilities, as in Chapter 13, Dynamic Programming, where branches share a budget.

**The insight.** Here the trade is never worth it. Suppose plan A for a branch uses one generator fewer than plan B, but leaves a heavier load at the top. If the parent cannot carry that load, it can unplug the branch and give it one generator. Now plan A uses as many generators as plan B, and the load it leaves for the parent is *nothing*, which is at least as good as whatever plan B left. So fewer generators always win. Between two plans with the same number, the lighter load wins, because every plan of the parent that works with the heavier one works with the lighter. The reports stand in a single order, and one of them is best for every parent.

That settles what a post must do. Take the branches with their best reports, and keep as many plugged in as possible, starting with the *lightest*. If $r$ branches can stay, the $r$ lightest can, and they leave the smallest load.

### Python
```python
def fewest_generators(parents, draw, limit):
    if any(watts > limit for watts in draw):
        return None
    hanging = [[] for _ in parents]
    generators = 0
    for post in reversed(top_down(parents)):
        load = draw[post]
        for branch in sorted(hanging[post]):
            if load + branch <= limit:
                load += branch
            else:
                generators += 1  # cut the cable; the branch gets its own
        if parents[post] >= 0:
            hanging[parents[post]].append(load)
        else:
            generators += 1
    return generators
```

### JavaScript
```javascript
function fewestGenerators(parents, draw, limit) {
  if (draw.some((watts) => watts > limit)) return null;
  const hanging = parents.map(() => []);
  let generators = 0;
  for (const post of topDown(parents).reverse()) {
    let load = draw[post];
    for (const branch of hanging[post].sort((a, b) => a - b)) {
      if (load + branch <= limit) load += branch;
      else generators++; // cut the cable; the branch gets its own
    }
    if (parents[post] >= 0) hanging[parents[post]].push(load);
    else generators++;
  }
  return generators;
}
```

![The fair's posts with their loads; the branch of six kilowatts at post 3 and the branch of nine at post 1 are cut off, leaving three groups](10-fair-generators.svg)
<p align="center">Figure 14: Two cables are unplugged, and the three groups draw 6, 9 and 9 kilowatts</p>

| Post | Own draw | Branches, lightest first | Kept | Unplugged | Load passed up |
| --- | --- | --- | --- | --- | --- |
| 3 | 4 | 2, 6 | 2 | 6 | 6 |
| 1 | 4 | 1, 4 | 1, 4 | | 9 |
| 0 | 1 | 2, 6, 9 | 2, 6 | 9 | 9, the last group |

The posts at the ends, 4 to 7 and 2, have no branches and pass on their own draw.

**Complexity.** Each branch is sorted once, among its siblings: $O(n \log n)$ at worst, when all posts hang from one, and $O(n)$ space.

**Edge cases.** If a single post draws more than the limit, no plan works, and the function returns nothing. A fair without posts needs no generator. A post that draws 0 costs nothing to keep, and the order "lightest first" keeps it.

**When the argument breaks.** It rests on one sentence: "the parent can unplug the branch for the price of one generator". If some cables are buried and cannot be unplugged, or if generators cost more at some posts than at others, a plan with fewer generators can be the worse one. Then the branch really has to report a list, with the lightest load for each cost. Problems of this kind reward a minute spent on the question "is one of two reports better for *every* parent?" If so, a single best report is enough. If not, find out how many incomparable ones there can be.

## Problem 17: The hill climb's live table

Cyclists ride up a hill one at a time, against the clock. As each one finishes, the announcer wants to say "that is the third fastest so far". Now and then she is asked who holds tenth place. And sometimes a rider is disqualified, and the time has to come off the table.

The first six times, in seconds, are 1843, 1790, 1912, 1801, 1777 and 1868. When they came in, their places were 1, 1, 3, 2, 1 and 5.

A hash map has no idea of order. A heap, Chapter 8, knows the fastest and nothing about the tenth. A sorted list answers both questions with a binary search or an index, and adding a time means shifting all the slower ones along by one. That shift is quick, and for a real hill climb the sorted list is the right answer. Suppose, though, that there are a million entries and changes all day long. Then we want the order of a sorted list and the cheap changes of linked nodes: a search tree that is allowed to change.

**Adding** a value to a plain search tree is a search that ends in an empty place, where the new node is hung.

### Python
```python
def plain_tree(values):
    root = None
    for value in values:
        node, parent = root, None
        while node is not None:
            parent, node = node, node.left if value < node.value else node.right
        if parent is None:
            root = TreeNode(value)
        elif value < parent.value:
            parent.left = TreeNode(value)
        else:
            parent.right = TreeNode(value)
    return root
```

### JavaScript
```javascript
function plainTree(values) {
  let root = null;
  for (const value of values) {
    let parent = null;
    let node = root;
    while (node) {
      parent = node;
      node = value < node.value ? node.left : node.right;
    }
    if (!parent) root = new TreeNode(value);
    else if (value < parent.value) parent.left = new TreeNode(value);
    else parent.right = new TreeNode(value);
  }
  return root;
}
```

**Places** need one more number per node: the size of its branch. To find the place of a time, walk down from the root as if searching for it. Whenever the walk turns right, the node and its whole left branch are faster, so add their number. To find who is in tenth place, walk the other way round: if the left branch has 9 nodes, it is this one; if it has more, go left; if it has fewer, take them off the count and go right.

**Removing** is the fiddly part. A leaf is simply taken away, and a node with one child is replaced by that child. A node with two children leaves a gap that must be filled by a value between the two branches. In a plain tree it is the smallest value of the right branch, found by going right once and then left as far as possible.

**The real trouble is the shape.** If times arrive in rising order, every new node goes to the far right and the tree is a chain. And sorted arrival is not an unlucky accident. Order numbers, time stamps and names read from a file arrive in order more often than not.

### Pretending that the order was random

If values arrive in a random order, a plain search tree stays shallow. We cannot choose the order in which times arrive. But we can build the tree that *would* have come out of a random order. Give every node a random number, its *rank*, and keep the tree so that every parent has a lower rank than its children. With that rule there is only one possible tree. The node with the lowest rank of all must be the root, the values below and above it go left and right, and the same reasoning fixes each branch. It is precisely the tree that plain insertion would build if the values arrived in order of rank. So the shape depends on the ranks alone, and the real order of arrival no longer matters. The structure is called a *treap*, because it is a search tree by value and a heap by rank. Raimund Seidel and Cecilia Aragon described it in 1989.

How deep does a node lie? Take two values that are $d$ places apart in sorted order. One is an ancestor of the other exactly when it has the lowest rank among the $d + 1$ values from one to the other: until some value of that group is reached, the two go the same way down, and the first of the group to be reached either is one of them or separates them. All $d + 1$ are equally likely to be the lowest. So the expected number of ancestors of a node is at most

$$2 \left( \tfrac{1}{2} + \tfrac{1}{3} + \dots + \tfrac{1}{n} \right) < 2 \ln n$$

For a million values that is fewer than 28 steps on average, whatever order they came in.

![Twelve times drawn as points, by value from left to right and by rank from top to bottom, joined into the only tree the ranks allow; a vertical line shows where a split cuts the links](10-live-table.svg)
<p align="center">Figure 15: Value sets the position from left to right, rank the height. A split at the dashed line cuts only the links on one path from the root, drawn thick</p>

### Two moves are enough

Rebuilding the rule after each change could need many special cases. Two operations avoid them all.

`split_table(node, value)` cuts a tree into two: everything below `value`, and the rest. It walks down one path. If the node belongs to the lower part, so does its whole left branch, and only the right branch has to be split further; otherwise the other way round. `join_tables(low, high)` puts two trees together when everything in `low` comes before everything in `high`. The root with the lower rank becomes the root of the whole, and the other tree is joined into the branch on the side facing it.

### Python
```python
import random


class TableNode:
    def __init__(self, value):
        self.value = value
        self.rank = random.random()
        self.left = self.right = None
        self.size = 1


def size_of(node):
    return 0 if node is None else node.size


def resized(node):
    node.size = size_of(node.left) + 1 + size_of(node.right)
    return node


def split_table(node, value):
    if node is None:
        return None, None
    if node.value < value:
        node.right, rest = split_table(node.right, value)
        return resized(node), rest
    smaller, node.left = split_table(node.left, value)
    return smaller, resized(node)


def join_tables(low, high):
    if low is None or high is None:
        return low or high
    if low.rank < high.rank:
        low.right = join_tables(low.right, high)
        return resized(low)
    high.left = join_tables(low, high.left)
    return resized(high)
```

### JavaScript
```javascript
function TableNode(value) {
  this.value = value;
  this.rank = Math.random();
  this.left = this.right = null;
  this.size = 1;
}

function sizeOf(node) {
  return node ? node.size : 0;
}

function resized(node) {
  node.size = sizeOf(node.left) + 1 + sizeOf(node.right);
  return node;
}

function splitTable(node, value) {
  if (!node) return [null, null];
  if (node.value < value) {
    const [middle, rest] = splitTable(node.right, value);
    node.right = middle;
    return [resized(node), rest];
  }
  const [smaller, middle] = splitTable(node.left, value);
  node.left = middle;
  return [smaller, resized(node)];
}

function joinTables(low, high) {
  if (!low || !high) return low ?? high;
  if (low.rank < high.rank) {
    low.right = joinTables(low.right, high);
    return resized(low);
  }
  high.left = joinTables(low, high.left);
  return resized(high);
}
```

With these, adding is one split and two joins, and removing is a join: the two branches of the departing node become one tree and take its place.

### Python
```python
class LiveTable:
    def __init__(self):
        self.root = None

    def add(self, time):
        faster, rest = split_table(self.root, time)
        self.root = join_tables(join_tables(faster, TableNode(time)), rest)

    def remove(self, time):
        def without(node):
            if node is None:
                return None
            if node.value == time:
                return join_tables(node.left, node.right)
            if time < node.value:
                node.left = without(node.left)
            else:
                node.right = without(node.right)
            return resized(node)

        self.root = without(self.root)

    def place(self, time):
        node, faster = self.root, 0
        while node is not None:
            if node.value < time:
                faster += size_of(node.left) + 1
                node = node.right
            else:
                node = node.left
        return faster + 1

    def at_place(self, wanted):
        node = self.root
        while node is not None:
            ahead = size_of(node.left)
            if wanted == ahead + 1:
                return node.value
            if wanted <= ahead:
                node = node.left
            else:
                wanted -= ahead + 1
                node = node.right
        return None
```

### JavaScript
```javascript
function LiveTable() {
  const table = { root: null, add, remove, place, atPlace };

  function add(time) {
    const [faster, rest] = splitTable(table.root, time);
    table.root = joinTables(joinTables(faster, new TableNode(time)), rest);
  }

  function remove(time) {
    const without = (node) => {
      if (!node) return null;
      if (node.value === time) return joinTables(node.left, node.right);
      if (time < node.value) node.left = without(node.left);
      else node.right = without(node.right);
      return resized(node);
    };
    table.root = without(table.root);
  }

  function place(time) {
    let faster = 0;
    for (let node = table.root; node; ) {
      if (node.value < time) {
        faster += sizeOf(node.left) + 1;
        node = node.right;
      } else {
        node = node.left;
      }
    }
    return faster + 1;
  }

  function atPlace(wanted) {
    let node = table.root;
    while (node) {
      const ahead = sizeOf(node.left);
      if (wanted === ahead + 1) return node.value;
      if (wanted <= ahead) {
        node = node.left;
      } else {
        wanted -= ahead + 1;
        node = node.right;
      }
    }
    return null;
  }

  return table;
}
```

**Complexity.** Every operation walks one or two paths, so it takes $O(\log n)$ steps on average, over the random ranks and for any sequence of times. The recursion goes as deep as the tree, and at these depths that is safe even in Python. Each time costs one node.

**Edge cases.** On an empty table every time takes place 1. Equal times share a place, since `place` counts only those strictly faster. Removing a time that is not there changes nothing, and removing one that occurs twice takes away one of them. Asking for a place beyond the end returns nothing.

**In practice.** Libraries more often use *red–black trees*, which hold the depth down by a colouring rule and rotations and not by chance. Java's `TreeMap` is one, and its documentation guarantees logarithmic time for look-ups, insertions and removals. Neither Python nor JavaScript has a sorted tree in its standard library. In an interview you will rarely be asked to write one in full. You will be expected to know what it offers, namely search, neighbours, ranges and, with sizes, places, all in $O(\log n)$ while the data changes, and why the plain version cannot promise that.

## Problem 18: The lowest bridge on the way

Eight bridges cross a canal between two towns. Their clearances, in tenths of a metre, are `[31, 28, 35, 40, 26, 33, 38, 30]`. The figures change: rain raises the water in one stretch, and a repair hangs scaffolding under a bridge. Skippers ask two things. What is the lowest clearance from this bridge to that one? And for a boat of this height, which bridge is the first that it cannot pass?

Scanning the stretch answers either question in $O(n)$. Preparing all the answers makes questions fast and ruins the changes. Running totals and the Fenwick tree of Chapter 4 do not help, since a minimum cannot be undone: from "the lowest of the first seven" and "the lowest of the first two" nothing follows about the five between.

**The insight.** No tree was mentioned, but one can be built. Hold a knock-out tournament among the bridges, as in Problem 5, in which the lower bridge wins every match. Bridges 0 and 1 meet, then 2 and 3, and so on; the winners meet in the next round. Each match knows the lowest clearance in the stretch of bridges below it. When a bridge changes, only the matches on its own way to the final have to be played again. And any stretch of the canal can be put together from a few finished matches.

This is a *segment tree*. It needs no linked nodes. Give the final the number 1, and let match $i$ be played between the winners of $2i$ and $2i + 1$. The bridges themselves sit in the last row, from `width` onwards, where `width` is the number of bridges rounded up to a power of two. Places without a bridge hold infinity, which loses every match. It is the numbering that Chapter 8 uses to store a heap in a list, starting at 1 instead of 0.

### Python
```python
class BridgeHeights:
    def __init__(self, heights):
        self.width = 1
        while self.width < len(heights):
            self.width *= 2
        self.lowest_in = [float("inf")] * (2 * self.width)
        self.lowest_in[self.width:self.width + len(heights)] = heights
        for i in range(self.width - 1, 0, -1):
            self.lowest_in[i] = min(self.lowest_in[2 * i], self.lowest_in[2 * i + 1])

    def change(self, bridge, height):
        i = self.width + bridge
        self.lowest_in[i] = height
        while i > 1:
            i //= 2
            self.lowest_in[i] = min(self.lowest_in[2 * i], self.lowest_in[2 * i + 1])

    def lowest(self, first, last):
        best = float("inf")
        low, high = self.width + first, self.width + last
        while low <= high:
            if low % 2 == 1:  # a right child: its parent reaches too far left
                best = min(best, self.lowest_in[low])
                low += 1
            if high % 2 == 0:  # a left child: its parent reaches too far right
                best = min(best, self.lowest_in[high])
                high -= 1
            low //= 2
            high //= 2
        return best

    def first_below(self, height):
        if self.lowest_in[1] >= height:
            return None
        i = 1
        while i < self.width:
            i *= 2
            if self.lowest_in[i] >= height:
                i += 1
        return i - self.width
```

### JavaScript
```javascript
function BridgeHeights(heights) {
  let width = 1;
  while (width < heights.length) width *= 2;
  const lowestIn = new Array(2 * width).fill(Infinity);
  heights.forEach((height, bridge) => { lowestIn[width + bridge] = height; });
  const refresh = (i) => { lowestIn[i] = Math.min(lowestIn[2 * i], lowestIn[2 * i + 1]); };
  for (let i = width - 1; i > 0; i--) refresh(i);

  return {
    lowestIn,
    change(bridge, height) {
      let i = width + bridge;
      lowestIn[i] = height;
      while (i > 1) {
        i = Math.floor(i / 2);
        refresh(i);
      }
    },
    lowest(first, last) {
      let best = Infinity;
      let low = width + first;
      let high = width + last;
      while (low <= high) {
        // a right child's parent reaches too far left, a left child's too far right
        if (low % 2 === 1) best = Math.min(best, lowestIn[low++]);
        if (high % 2 === 0) best = Math.min(best, lowestIn[high--]);
        low = Math.floor(low / 2);
        high = Math.floor(high / 2);
      }
      return best;
    },
    firstBelow(height) {
      if (lowestIn[1] >= height) return null;
      let i = 1;
      while (i < width) {
        i *= 2;
        if (lowestIn[i] >= height) i++;
      }
      return i - width;
    },
  };
}
```

![The tournament over eight bridges; for the stretch from bridge 1 to bridge 6 four matches or bridges are shaded, and together they cover it exactly](10-bridge-tree.svg)
<p align="center">Figure 16: The lowest clearance from bridge 1 to bridge 6 is read from four shaded nodes: 28, 35, 26 and 38</p>

**How `lowest` finds the pieces.** Two indices start at the two ends of the stretch, in the bottom row. Suppose `low` is a left child. Then its partner is in the stretch too, or the stretch ends here, and nothing is lost by moving up to the parent. If `low` is a right child, its parent also covers the bridge to the left, which is outside. So take the node itself now, and step one to the right. The mirror image holds for `high`. Then both move up a row. Here is the walk for bridges 1 to 6.

| Row | `low` | `high` | Taken | Best so far |
| --- | --- | --- | --- | --- |
| Bridges | 9 | 14 | 9, a right child: 28; 14, a left child: 38 | 28 |
| Pairs | 5 | 6 | 5, a right child: 35; 6, a left child: 26 | 26 |
| Halves | 3 | 2 | they have crossed; stop | **26** |

The invariant: *the bridges not yet accounted for are exactly those below the nodes from `low` to `high` in the current row*. When the indices cross, nothing is left. At most two nodes are taken per row, so a question costs at most $2 \log_2 n$ looks.

**How `first_below` finds its bridge.** Start at the final. If even the lowest bridge is high enough, there is no obstacle. Otherwise go down, and at each match ask only about the left side: is there a bridge below the height in it? If so, the first one is there, and if not, it must be on the right. For a boat that needs 2.8 metres the walk goes right at the final, because the left half has nothing below 28, then left, then left, and arrives at bridge 4. This is a binary search in which each question is about a whole stretch.

**Complexity.** $O(n)$ to build, $O(\log n)$ for a change and for either question, $O(n)$ space.

**Edge cases.** For a stretch whose end lies before its start, `lowest` returns infinity, and with no bridges at all `first_below` returns nothing. The numbers of the bridges are not checked, so do that where the question comes in.

**What else can sit in the nodes.** Anything that can be worked out for a stretch from the same thing for its two halves: a highest value, a sum, a count, the greatest common divisor. It may also be a record of several numbers, chosen as in Problem 9 by asking what the parent needs; exercise 16 does this. If whole stretches change at once, "all bridges between these locks are 3 lower today", a note can be left at the few nodes that cover the stretch and handed down only when somebody looks below. That is called *lazy propagation*, and it is worth knowing by name.

**Fenwick or segment tree?** Where a sum is wanted, a Fenwick tree does the same in a third of the code. Where there is no undo, or where you want to search from the top as `first_below` does, take the tournament.

## Problem 19: A name heard over a bad line

A rescue station keeps a register of boats. A name comes in over a crackling radio, and the operator types what she heard. The system should list all registered names that are at most `slips` slips away, where a slip is one wrong letter, one missing letter or one letter too many.

The register holds marigold, marina, marianne, martha, mary, moraine, corina and serena. She hears "marena". With one slip allowed the answer is marina. With two it is marina, martha and serena.

**The slow way.** Chapter 13, Dynamic Programming, compares two spellings with a table: one row for each letter of the first word, one column for each letter of the second. Each cell holds the fewest slips between two beginnings. Do that for every name in the register. The eight names have 51 letters, so that is 51 rows; a register of 20,000 names needs well over a hundred thousand.

**The insight.** Look at how a row is made. It depends on the row above it and on one letter of the registered name. So the fourth row for marigold, for marina and for marianne is the same row, since all three begin with "mari". In a list, it is worked out three times. In a trie, "mari" is one node.

So let the walk down the trie carry a row. This is a downward walk in the sense of the chapter's first table, and what the parent passes to its child is no longer a number or a limit but a whole row. Each node takes its parent's row, adds one row for its own letter, and hands that on. The register's trie has 36 letter nodes, so 36 rows replace 51.

**The larger saving** comes from stopping early. The smallest number in a row is the fewest slips between the letters so far and *any* beginning of what was heard. Every cell of the next row is made from cells of this row by adding 0 or 1, or from a neighbour in the next row that was. So the smallest number never falls on the way down. Once it is above the limit, no name below this node can come back under it, and the whole branch is dismissed.

### Python
```python
def boats_like(register, heard, slips):
    found = []

    def walk(node, name, row):
        if "" in node and row[-1] <= slips:
            found.append((row[-1], name))
        if min(row) > slips:
            return
        for letter, deeper in node.items():
            if letter == "":
                continue
            new = [row[0] + 1]
            for i, sound in enumerate(heard):
                new.append(min(new[i] + 1, row[i + 1] + 1, row[i] + (sound != letter)))
            walk(deeper, name + letter, new)

    walk(register.root, "", list(range(len(heard) + 1)))
    return sorted(found)
```

### JavaScript
```javascript
function boatsLike(register, heard, slips) {
  const found = [];
  const walk = (node, name, row) => {
    if (node.has("") && row[heard.length] <= slips) found.push([row[heard.length], name]);
    if (Math.min(...row) > slips) return;
    for (const [letter, deeper] of node) {
      if (letter === "") continue;
      const next = [row[0] + 1];
      for (let i = 0; i < heard.length; i++) {
        next.push(Math.min(next[i] + 1, row[i + 1] + 1, row[i] + (heard[i] === letter ? 0 : 1)));
      }
      walk(deeper, name + letter, next);
    }
  };
  walk(register.root, "", Array.from({ length: heard.length + 1 }, (_, i) => i));
  return found.sort((a, b) => a[0] - b[0] || (a[1] < b[1] ? -1 : 1));
}
```

Here are the rows on the way to marina. The columns stand for the beginnings of "marena", from the empty one to the whole.

| Letters so far | | m | a | r | e | n | a | Smallest |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| none | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 0 |
| m | 1 | 0 | 1 | 2 | 3 | 4 | 5 | 0 |
| ma | 2 | 1 | 0 | 1 | 2 | 3 | 4 | 0 |
| mar | 3 | 2 | 1 | 0 | 1 | 2 | 3 | 0 |
| mari | 4 | 3 | 2 | 1 | 1 | 2 | 3 | 1 |
| marin | 5 | 4 | 3 | 2 | 2 | 1 | 2 | 1 |
| marina | 6 | 5 | 4 | 3 | 3 | 2 | **1** | 1 |

The last number of a row is the distance to the whole of what was heard, and it counts only where a name ends.

![The register's trie with the smallest number of each row; branches whose smallest number is above one are cut, and only 18 of the 36 nodes are reached](10-bad-line.svg)
<p align="center">Figure 17: With one slip allowed, a branch is dropped as soon as the smallest number in its row reaches 2. Of the 36 nodes, 18 get a row</p>

How much this saves depends on the limit. For a register of 20,000 names made up from random syllables, 167,946 letters in 46,216 trie nodes, these are the rows worked out for one name with one wrong letter, on average over twenty names:

| Slips allowed | Rows worked out | Names found |
| --- | --- | --- |
| 0 | 22 | 0.05 |
| 1 | 140 | 1.2 |
| 2 | 1,040 | 13 |
| 3 | 4,307 | 102 |
| No trie, any limit | 167,946 | |

With a generous limit the walk must visit most of the first few levels, and the answer is so long that nobody would read it. For names of this length one or two slips is a sensible limit, and there the trie does less than a hundredth of the work.

**Complexity.** Each row costs as many steps as the heard name has letters. The number of rows is at most the number of trie nodes, and in practice it grows quickly with the limit.

**Edge cases.** With 0 slips this is an exact search. If nothing was heard at all, the names with at most `slips` letters are found. Two letters that change places, "mairna", count as two slips; a rule for swapped neighbours needs the row before last as well, and can carry it along in the same way.

## Counting the steps

Saying that a method is $O(n^2)$ in the worst case leaves the reader wondering how often the worst case comes along. For trees there is a neat way to find out. The slow solution of Problem 4 works out the heights below every junction afresh. A node is then visited once for itself and once more for each of its ancestors. So the total number of visits is the sum of the depths of all nodes, plus one for each. The slow solutions of Problems 2 and 9 have the same sum. One short function measures a tree's shape and that cost together.

### Python
```python
def shape_stats(root):
    nodes = height = slow_visits = 0
    level = [root] if root else []
    while level:
        height += 1
        nodes += len(level)
        slow_visits += height * len(level)
        level = [c for node in level for c in (node.left, node.right) if c is not None]
    return nodes, height, slow_visits
```

### JavaScript
```javascript
function shapeStats(root) {
  let nodes = 0;
  let height = 0;
  let slowVisits = 0;
  let level = root ? [root] : [];
  while (level.length > 0) {
    height++;
    nodes += level.length;
    slowVisits += height * level.length;
    level = level.flatMap((node) => [node.left, node.right].filter((child) => child));
  }
  return [nodes, height, slowVisits];
}
```

The table compares the single walk with the slow one on three shapes: a *full* tree, in which every level is complete; the tree that a plain search tree becomes when its values arrive in random order, averaged over 20 orders; and a chain, which is what sorted arrival produces.

| Nodes | One walk | Slow, full tree | Slow, random order | Slow, chain |
| --- | --- | --- | --- | --- |
| 15 | 15 | 49 | 63 | 120 |
| 127 | 127 | 769 | 1,019 | 8,128 |
| 1,023 | 1,023 | 9,217 | 12,235 | 523,776 |
| 8,191 | 8,191 | 98,305 | 135,391 | 33,550,336 |

![Node visits against the number of nodes on logarithmic scales: the chain rises twice as steeply as the full tree, the random tree and the single walk](10-visit-curves.svg)
<p align="center">Figure 18: The slow method is nearly harmless on a full or a random tree. On a chain each step to the right costs twice as many steps up</p>

Read across the last line. On a bushy tree the slow method does 12 times too much work, which nobody notices in testing. On a chain of the same size it does 4,096 times too much. A program of this kind passes every test with random data and fails in the week when somebody imports a sorted file. The size of the input did not change, only its shape did. That is why tests for tree code should always include a chain.

**Does the random rank keep its promise?** The next table shows heights, again averaged over 20 runs.

| Values, arriving in sorted order | Plain search tree | Live table of Problem 17 | Plain tree, random order |
| --- | --- | --- | --- |
| 15 | 15 | 6.6 | 7.0 |
| 127 | 127 | 14.2 | 14.2 |
| 1,023 | 1,023 | 22.5 | 22.4 |
| 8,191 | 8,191 | 30.2 | 31.2 |

The last two columns agree up to chance, as they should, since the one imitates the other. A full tree of 8,191 nodes has a height of 13, so the price of leaving the shape to luck is a little more than double. And luck it is. Over 40 runs with 8,191 values, 39 trees had heights between 27 and 33, and one had 45. The promise is about averages and not about each tree. For 8,191 values even the odd one out is a hundred and eighty times better than the chain.

**Against a sorted list.** On one laptop, which was busy with other work, adding 10,000 random times took Python's `bisect.insort` about 0.02 seconds and the live table 0.12. For 100,000 times both took about two seconds. The list does more and more shifting, since doubling its length doubles the cost of each insertion, but moving one block of memory is among the fastest things a computer does, and following links from node to node is among the slowest. Below some tens of thousands of entries the "worse" structure wins. Say so in an interview, and then say what would change your mind.

## Debugging clinic

Six broken programs follow. Five give wrong answers on a tree of one or two nodes, and one is never wrong. Try to find the tree, or the fault, before reading the diagnosis. Bugs in tree code hide well, because the drawing in your head is always bushy and tidy, and the tree that breaks the program is small and lopsided.

### 1. The route that everybody shares

List every route from the opening of the story in Problem 1 to an ending.

```text
routes(node, route, found):
    route.append(node.value)
    if node is an ending: found.append(route)
    for child in the children that exist: routes(child, route, found)
    route.pop()
```

A story of a single scene is enough: the result is one *empty* route. There is only one list in this program. `found` receives the list itself and not what it holds at that moment, and when the walk is over every `pop` has been made and the list is empty. A story with five endings gives five references to the same empty list.

The fix is to store a copy, `found.append(route[:])`, or `[...route]` in JavaScript. The undo is right; what was missing is a photograph taken before it. The cost is worth knowing: copying routes makes the listing $O(n \cdot h)$, because that is how much there is to write down.

### 2. The zero that counts as nothing

Is it a search tree? Read it in order and compare each value with the one before.

```text
previous = None
for node in the in-order walk:
    if previous and node.value <= previous: return False
    previous = node.value
return True
```

A root of 0 with −1 on its right is accepted. In order, the values are 0 and −1, which is a fall. But when −1 is examined, `previous` is 0, and `if previous` is false for 0 as well as for `None`. The comparison is skipped. For call numbers that start at 1 the program is right for years, until somebody adds a negative number or a zero.

Test for "is there a previous value" by asking exactly that: `previous is not None` in Python and `previous !== null` in JavaScript. The same slip turns up as `if (node.value)` and as `if (price)` in a trie that stores prices.

### 3. The round that would not end

The phone tree in JavaScript, with one array for everything.

```text
while (queue.length > 0) {
  const round = [];
  for (let i = 0; i < queue.length; i++) {
    round.push(queue[i].value);
    queue.push(...children of queue[i]);
  }
  rounds.push(round);
  queue = [];
}
```

With the head teacher and one parent, the answer is a single round holding both. The condition `i < queue.length` is evaluated again at every step, and the queue grows inside the loop, so the first round swallows the whole tree. In Python, `for _ in range(len(queue))` works out the length once, before the loop begins, which is why the same idea is safe there. Read the length into a constant first, or keep the next round in an array of its own, as Problem 3 does.

### 4. The card that never arrives

A new call number is added to the search tree.

```text
insert(node, value):
    if node is empty:
        node = TreeNode(value)
        return
    if value < node.value: insert(node.left, value)
    else:                  insert(node.right, value)
```

Insert 30 into a tree holding only 50, and nothing changes. The assignment `node = ...` gives a new meaning to a local name. The parent's `left` still says "nothing here", and the new node is thrown away when the call returns.

Let the function *return* the branch as it should now be, and let the caller hang it back: `node.left = insert(node.left, value)`. Then an empty place returns a new node, any other node returns itself, and the root needs no special case either. The `without` function inside `remove`, in Problem 17, is written in this style. Whenever a function may replace the node it is given, look for a caller that ignores what comes back.

### 5. It reads the same from both sides

Exercise 1 asks whether a tree is its own mirror image. This program reads the values in order and checks whether the list is the same backwards.

```text
values = in_order_values(root)
return values == reversed(values)
```

A mirror-image tree does pass. So does a 1 with a 1 on its left and nothing on its right, which is as lopsided as a tree of two nodes can be. The list says nothing about the shape, as the table in Problem 10 showed, and writing down the gaps as well does not help for this order.

What went wrong is the direction of an implication. "If it is a mirror image, then the list is the same backwards" is true, and the program uses the reverse. Whenever you replace a tree by a list, ask whether two different trees could give the same one.

### 6. Right answer, wrong speed

The richest ending once more.

```text
richest(node):
    if node is an ending: return node.value
    if it has only one child: return node.value + richest(that child)
    if richest(node.left) > richest(node.right):
        return node.value + richest(node.left)
    return node.value + richest(node.right)
```

Every answer is right. But at a node with two children there are three calls and not two, since the better branch is worked out once to compare it and once more to use it. The repetition multiplies from level to level. On a full tree with 10 levels and 1,023 scenes the program makes 29,524 calls. With 15 levels it is 7,174,453, and with 20 levels 1,743 million, for a tree of about a million scenes.

This bug is the opposite of the one in "Counting the steps": a chain does it no harm at all, and a bushy tree is fatal. Keep each report in a variable before you compare. If a program is fast on chains and slow on full trees, look for a branch that is asked twice.

### Let the machine find the tree

You do not have to be clever to find these inputs. There are only 42 shapes with five nodes, and with a few small values to choose from every tree up to that size can be tried. `every_tree` builds all trees that read `values` in order, and `smallest_tree_apart` looks for the first one on which two functions disagree. It returns the tree as a dictation, in the form of Problem 10.

### Python
```python
import itertools


def every_tree(values):
    if not values:
        return [None]
    return [
        TreeNode(values[i], left, right)
        for i in range(len(values))
        for left in every_tree(values[:i])
        for right in every_tree(values[i + 1:])
    ]


def smallest_tree_apart(one, other, choices, most):
    for n in range(most + 1):
        for values in itertools.product(choices, repeat=n):
            for root in every_tree(values):
                if one(root) != other(root):
                    return dictate(root)
    return None
```

### JavaScript
```javascript
function everyTree(values) {
  if (values.length === 0) return [null];
  return values.flatMap((value, i) =>
    everyTree(values.slice(0, i)).flatMap((left) =>
      everyTree(values.slice(i + 1)).map((right) => new TreeNode(value, left, right))));
}

function smallestTreeApart(one, other, choices, most) {
  let rows = [[]];
  for (let n = 0; n <= most; n++) {
    for (const values of rows) {
      for (const root of everyTree(values)) {
        if (one(root) !== other(root)) return dictate(root);
      }
    }
    rows = rows.flatMap((row) => choices.map((choice) => [...row, choice]));
  }
  return null;
}
```

Give it the correct `is_search_tree`, and the faulty check that compares each node only with its own children, with the values 0, 1 and 2. It returns `[0, None, 1, 0, None, None, None]`: a 0 with a 1 on its right, and another 0 to the left of that 1. Three nodes is the smallest size at which this fault can show, and the tool knew that without being told. Given program 5 and a correct mirror test, it returns the tree with two nodes described above.

The number of trees grows quickly, by a factor of nearly four for each node. Up to six or seven nodes is plenty: if a function on trees is wrong at all, it is nearly always wrong on one that small.

### Checks that need no second program

Some tests work on a tree of any size without knowing the answer, because they compare the function with itself.

| Change the input like this | The answer should |
| --- | --- |
| Swap left and right everywhere | Leave the pipe run and the richest ending as they are; reverse every round of the phone tree |
| Hang the whole tree below one new node | Raise the height by 1; add one round in front |
| Exchange the two players | Name the same match |
| Dictate a tree and rebuild it | Give the same dictation again |
| Add the same times to the live table in another order | Give the same places, although the tree looks different |
| Close all valves one after another | Never show less heat lost at a valve than at one beyond it |
| Add 1 to every count of players | Leave the best village where it is, or not: work out which |

The last line is a trap. Adding a player to every village changes which side holds more than half, so the best village may well move. A test like this is only worth having if you can prove the sentence in the right-hand column.

### Common slips

- Treating a missing child as a leaf worth 0, as in Problem 1. Check for real leaves.
- Returning the answer when the parent needs something else. In Problem 4 the parent needs a height and the question wants a run; return one and record the other.
- Mixing up heights in nodes and in links. Pick one, write it in a comment, and check a single-node tree by hand.
- Taking items from the front of a list with Python's `pop(0)` or JavaScript's `shift()`, which moves every remaining item. Use `deque`, or a head index.
- Forgetting the trie's end marker, so that prefixes are reported as words.
- Keeping the best result in a global variable and not resetting it. The first test passes, and the second is given the answer of the first.

## Which pattern is it?

Here are twelve requests, made up for this section. The paragraph under each one names a method and the words that point to it. Hide that paragraph and commit yourself before you look.

**1.** *A museum keeps objects in boxes, and boxes in larger boxes. Every object and every empty box has a weight. What does each box weigh with everything in it?*

One upward pass over a list of parents: each item adds its weight to the box that holds it. "With everything in it" is the sign of a question about whole branches.

**2.** *The pages of a club's website link to each other. How many clicks is each page from the front page?*

A graph, Chapter 11. A page can be linked from many others, and links lead back, so the walk needs a record of what it has seen. If the statement had said "every page can be reached from exactly one other", it would be a tree, and depth would be the answer.

**3.** *In an organisation of ten thousand people everyone has one superior. All day long the software asks: is A somewhere above B?*

A tree given by parents, and very many questions about the same tree. Number it top first and compare two numbers, as in Problem 13. The giveaway is "somewhere above", which allows any distance.

**4.** *The same organisation, once a year: who is the closest superior that these two people share?*

Walk up from one, marking the way, and then up from the other. The table of Problem 14 would answer it too, but nobody builds a table for one question a year. Count the questions before choosing.

**5.** *A shop has 50,000 product names, and the list changes once a month. As a customer types, show the first ten names that begin with those letters.*

A sorted list and a binary search, Chapter 6. The ten names stand next to each other, so nothing has to be collected from a branch. A trie works as well and takes many times the memory. It would earn its place if letters could be unknown or wrong, or if names came and went all day.

**6.** *Readings arrive one by one. After each, report the median of all readings so far.*

Two heaps, Chapter 8. The live table of Problem 17 does it too, by asking for the middle place, and it can do more: any other place, and taking readings out again. If only the median is wanted, the heaps are simpler.

**7.** *A hotel's room prices change all day. A guest asks for the cheapest free room that costs at least 80 pounds.*

A search tree that is allowed to change. "The next one at or above" is a question about order, which a hash map cannot answer, and the changes rule out a list that is sorted once.

**8.** *The highest temperature of each of 3,000 days is on record. Visitors to a website ask for the warmest day between two dates.*

The tournament of Problem 18 fits. But nothing ever changes here, and for a maximum it does no harm to count a day twice. So the doubling table of Problem 14 works over positions: store the warmest of the 1, 2, 4, 8, ... days from each day on, and cover any stretch with two overlapping blocks. That answers in constant time.

**9.** *A recipe is one line of text, with bracketed parts inside bracketed parts, and numbers in front of the brackets that say how often a part is made. How much flour is needed in all?*

A stack, Chapter 7. The brackets describe a tree, but there is no need to build it. A single pass with one entry for each open bracket does the job.

**10.** *A village's water comes from one spring through pipes that only ever branch. Each house uses a known amount. Which pipe carries the most water, not counting the one at the spring?*

The flow in a pipe is the sum over the branch behind it, so it is one upward pass. "For every link, what crosses it?" is Problem 12's way of looking.

**11.** *A gallery's rooms open off one another like a tree. Restoring a room has a price and brings in visitors, and a room can be opened only if the one before it is open. With a fixed budget, which rooms should be restored?*

Dynamic programming on a tree, Chapter 13. It resembles the generators of Problem 16, but here the trade between money spent and visitors won is real: neither of two plans needs to be better for every parent. So each branch reports a whole table.

**12.** *The paths of a nature reserve are drawn on a map, and between any two huts there is exactly one way. Find the longest walk that repeats nothing.*

Problem 4, on a tree in which a node may have many neighbours: at each hut, add the two longest ways down. "Exactly one way" is the whole giveaway. If the paths could form circles, no fast method would be known.

Behind most of these stand three questions. Is it really a tree? Is there one question or are there thousands? Does the data change between them? The first tells you whether to be in this chapter, the other two in which half.

## Explaining it in an interview

Start by stating the contract out loud: "My function takes a node and returns the height of its branch." Then say what the empty tree returns, and how a node combines its children's answers. Those two sentences are the base case and the inductive step, and once they are right the code is short.

Next, say which way information flows and why: "The limits have to come from the ancestors, so I pass them down. The yes or no comes back up." For paths between any two nodes, say: "each node returns its height to its parent, and I record the best path turning at that node on the side."

Then give the cost: "Every node is visited once, so $O(n)$ time, and $O(h)$ space for the recursion, which is $O(n)$ for a chain. If the tree can be that deep I would use an explicit stack." Finally, trace a tree of five or six nodes, including one node with a single child, because that is where bugs hide.

### Follow-up questions

**What if the tree is too deep for recursion?** Write the nodes down top first, with a stack, and do the upward work by going through that list backwards. For an in-order walk, keep the stack of ancestors as `in_order_values` does.

**What if nodes have links to their parents?** Then the meeting point of two nodes can be found without the root: measure both depths by walking up, move the deeper one up until the depths match, then move both up together until they meet. That is $O(h)$ time and $O(1)$ space, and it is the same idea as finding where two linked lists join, from Chapter 9, Linked Lists.

**How would you show only the three most popular suggestions?** Store a popularity count with each word, and at every trie node keep the top three words in its branch. Adding a word updates the lists on its path. Suggestion is then a walk of $P$ steps and a read, at the cost of more memory and slower adds. If popularity can fall, a list of three is not enough, because the word that should move up into third place is not in it.

**The same questions will come a million times. What changes?** Then the walk belongs before the questions. Say what you would store with each node, a range, a depth or a table of jumps, and what one question then costs. Say also what a change to the tree would do to it.

**Could the work be shared between processors?** Yes, because the branches of a node have nothing to do with each other until their reports are combined. Cut the tree near the top into pieces of similar size. A chain cannot be shared out that way, since each node waits for the one below.

**How would you test this?** By hand: the empty tree, one node, one node with a single child on each side, a chain. By machine: every tree of up to six nodes against a slow version. And a chain of 100,000, to see whether it survives.

## Two mock interviews

Neither of these took place, and a real one has more pauses. The lines in italics are the interviewer's private notes.

### The first: names in a sampler

**Interviewer:** A cross-stitch sampler is a grid of letters. A name can be traced on it if you can go from stitch to stitch, up, down, left or right, spelling the name, without using a stitch twice. You get the grid and a list of names. Which of them can be traced?

**Candidate:** No diagonal steps, then. How large are the grid and the list?

**Interviewer:** The grid is at most 12 by 12. There may be 30,000 names of up to ten letters.

**Candidate:** That is a small grid and a long list, which will matter. If a name can be traced in several places, or stands in the list twice, do I report it once?

**Interviewer:** Once. Any order is fine.

**Candidate:** Let me write down a small grid.

```text
M A R T A
I R O N E
N A L I L
A S L E O
```

MARTA is the top row. For MARINA I start at the top left, go right to A, down to R, left to I, down to N and right to A. That works. MARIA begins the same way, but the I has only M, the R that I came from, and N beside it, so no A is in reach. There is one M in the grid, so MARIA cannot be traced.

*The sizes were asked for with a reason, and the example includes a name that fails half-way. The candidate now has something to test with.*

**Candidate:** The direct way takes one name at a time: from every stitch, walk as long as the letters match, and step back when they do not. That is backtracking. For one name of length $L$ the bound is 144 starts, then 4 directions, then 3 for each further letter, since I never step straight back. Letters rarely match, so in practice a name costs a few hundred looks. But there are 30,000 of them, and all the names that begin with MAR do the same first steps again.

**Interviewer:** So?

**Candidate:** So I want to look for all names at once. Put them in a trie. Then walk the grid and the trie together: standing on a stitch and on a trie node, I step to a neighbour only if the node has a branch for that letter. If no name begins with the letters so far, there is no branch, and the walk turns back. The number of names has almost dropped out: what counts is how many different beginnings occur in the grid.

*This is the step the question was built for. It was reached by naming the repeated work, and not by announcing "this is a trie problem".*

**Interviewer:** Go ahead. You may use a trie you already have.

### Python
```python
def names_in_sampler(grid, names):
    register = Suggester()
    for name in names:
        register.add(name)
    found = []

    def step(row, col, node, name):
        if not (0 <= row < len(grid) and 0 <= col < len(grid[row])):
            return
        letter = grid[row][col]
        if letter not in node:
            return
        deeper, name = node[letter], name + letter
        if deeper.pop("", False):
            found.append(name)
        grid[row][col] = None  # in use on this path
        for r, c in ((row - 1, col), (row + 1, col), (row, col - 1), (row, col + 1)):
            step(r, c, deeper, name)
        grid[row][col] = letter
        if not deeper:
            del node[letter]  # nothing left to find below

    grid = [list(line) for line in grid]
    for row, line in enumerate(grid):
        for col in range(len(line)):
            step(row, col, register.root, "")
    return sorted(found)
```

### JavaScript
```javascript
function namesInSampler(lines, names) {
  const register = Suggester();
  for (const name of names) register.add(name);
  const grid = lines.map((line) => [...line]);
  const found = [];
  const step = (row, col, node, before) => {
    const letter = grid[row]?.[col];
    if (!letter || !node.has(letter)) return;
    const deeper = node.get(letter);
    const name = before + letter;
    if (deeper.delete("")) found.push(name);
    grid[row][col] = null; // in use on this path
    for (const [r, c] of [[row - 1, col], [row + 1, col], [row, col - 1], [row, col + 1]]) {
      step(r, c, deeper, name);
    }
    grid[row][col] = letter;
    if (deeper.size === 0) node.delete(letter); // nothing left to find below
  };
  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < grid[row].length; col++) step(row, col, register.root, "");
  }
  return found.sort();
}
```

**Candidate:** Three lines need a reason. While a stitch is on the current route I blank it, and I put the letter back on the way out, so another route can use it. When a node carries the end marker, I report the name and remove the marker, so the name cannot be reported a second time from another place. And when a node has nothing left below it, I cut it off its parent. Names that have been found stop costing anything.

**Interviewer:** Is it safe to delete from the trie while you are walking in it?

**Candidate:** I delete a node only after all four neighbours have been tried from it, when no call is inside it any more. The callers above hold their own nodes, and those stay. If I looped over the *branches* of the node instead of over the neighbours, I would be changing a map while going through it, and that would be a bug.

*A good question, and a precise answer: which objects are in use at that moment, and by whom.*

**Interviewer:** What does it cost?

**Candidate:** Building the trie is linear in the letters of the list. The walk is bounded by $144 \cdot 4 \cdot 3^{L-1}$ however many names there are. That is a terrible bound and tells you little, because the trie stops nearly every route within three or four steps.

*The candidate gives the bound and says what it is worth. Measured with 30,000 names made of random syllables and a random grid of the same letters, 12 by 12, one name at a time looked at 6,021,401 stitches and the version with the trie at 2,358. Both found the same 69 names.*

**Interviewer:** Suppose a stitch may be used more than once.

**Candidate:** Then I drop the blanking. And the problem gets easier, because what happens next depends only on the trie node and the stitch. The same pair would come up again and again by different routes, so I would remember the pairs already visited and go through each once. The bound becomes the number of trie nodes times 144, with no power of 3.

**Interviewer:** Good. I have nothing to add.

*Clear all the way. The last answer shows an understanding of why the first version was exponential at all: the route used up stitches, and that history was part of the state.*

### The second: dye in the pipes

**Interviewer:** You know the irrigation network from earlier: a pump at the root, and at each junction the pipe splits into at most two. To find a leak, an engineer puts dye into the water at one junction. The dye spreads through one section of pipe per minute, in every direction. After how many minutes has it reached every junction? You get the root and the name of the junction. Names are unique.

**Candidate:** So I find the junction, and then the answer is how deep its branch goes: height minus one. That is two short functions. Shall I write them?

**Interviewer:** Try it on this network first. The dye goes in at E.

```text
            A
          /   \
         B     C
        / \
       D   E
      /     \
     F       G
    /         \
   H           I
```

**Candidate:** Below E there are G and I. So 2 minutes.

**Interviewer:** Where is H at that moment?

*The interviewer does not say that the answer is wrong. The question points at one junction, and lets the candidate do the rest.*

**Candidate:** Not coloured. You said in every direction, and I read "downwards", because trees go downwards. The dye also climbs to B and on to A. Then I need the larger of two things: how far down from E, and how far up to the root. That is 2 and 2, so still 2. Hmm. H is still not coloured.

*The first patch came quickly and was tested in the same breath. It failed on the example already on the board, and the candidate noticed. That is much better than being told.*

**Candidate:** Let me stop patching and count properly. From E: B after 1, D and A after 2, F and C after 3, H after 4. So the answer is 4, and the way to H goes up *and then down again* on the other side. In fact the root plays no part in this. The question is how far the farthest junction is from E, whichever way the links point.

**Interviewer:** What does that suggest?

**Candidate:** That I should forget it is a tree, and treat it as a set of junctions with neighbours. I walk the tree once and write down for every junction what it is connected to, parent included. Then I spread out from E in rounds, like the phone tree, and count the rounds. I have to remember which junctions are coloured, since now the links go both ways.

### Python
```python
def dye_rounds(root, start):
    pipes = {}

    def lay(one, other):
        pipes.setdefault(one, []).append(other)
        pipes.setdefault(other, []).append(one)

    stack = [root] if root else []
    while stack:
        node = stack.pop()
        pipes.setdefault(node.value, [])
        for child in (node.left, node.right):
            if child is not None:
                lay(node.value, child.value)
                stack.append(child)
    if start not in pipes:
        return None
    coloured, front, minutes = {start}, [start], 0
    while True:
        front = [b for a in front for b in pipes[a] if b not in coloured]
        if not front:
            return minutes
        coloured.update(front)
        minutes += 1
```

### JavaScript
```javascript
function dyeRounds(root, start) {
  const pipes = new Map();
  const pipesAt = (junction) => {
    if (!pipes.has(junction)) pipes.set(junction, []);
    return pipes.get(junction);
  };
  const stack = root ? [root] : [];
  while (stack.length > 0) {
    const node = stack.pop();
    pipesAt(node.value);
    for (const child of [node.left, node.right]) {
      if (!child) continue;
      pipesAt(node.value).push(child.value);
      pipesAt(child.value).push(node.value);
      stack.push(child);
    }
  }
  if (!pipes.has(start)) return null;
  const coloured = new Set([start]);
  let front = [start];
  for (let minutes = 0; ; minutes++) {
    front = front.flatMap((a) => pipes.get(a)).filter((b) => !coloured.has(b));
    if (front.length === 0) return minutes;
    front.forEach((b) => coloured.add(b));
  }
}
```

**Candidate:** On the example the fronts are E; B and G; D, A and I; F and C; H. Four steps after the first, so 4. If the name is not in the network, I return nothing. That is $O(n)$ time and $O(n)$ space.

*Back on firm ground: the plan was stated before the code, and the example that broke the first two attempts was the first test of the third. In many interviews this would be enough.*

**Interviewer:** Correct. Can you do without the second copy of the network?

**Candidate:** One upward walk, you mean. Then what would a branch have to report? If the dye is not in the branch, its height is all that a parent needs. If the dye is in it, the parent needs to know how many minutes pass until the dye comes out at the top.

So at a junction, suppose the dye went in somewhere on the left and reaches the left child after `dye` minutes. It reaches me after `dye + 1`. The farthest junction on the right is as many sections away from me as the right branch is high. So the right side is finished after `dye + 1 + height(right)`. I record the largest such number on the side, and return `dye + 1`.

**Interviewer:** And at the junction where the dye goes in?

**Candidate:** There the farthest point below is the height minus one, which was my very first answer. And the report upwards is 0 minutes.

### Python
```python
def minutes_to_colour(root, start):
    latest = 0

    def report(node):
        """(height of the branch, minutes from the dye to this junction or None)"""
        nonlocal latest
        if node is None:
            return 0, None
        left, dye_left = report(node.left)
        right, dye_right = report(node.right)
        height = 1 + max(left, right)
        if node.value == start:
            latest = max(latest, height - 1)
            return height, 0
        for dye, other in ((dye_left, right), (dye_right, left)):
            if dye is not None:
                latest = max(latest, dye + 1 + other)
                return height, dye + 1
        return height, None

    return latest if report(root)[1] is not None else None
```

### JavaScript
```javascript
function minutesToColour(root, start) {
  let latest = 0;
  // [height of the branch, minutes from the dye to this junction or null]
  const report = (node) => {
    if (!node) return [0, null];
    const [left, dyeLeft] = report(node.left);
    const [right, dyeRight] = report(node.right);
    const height = 1 + Math.max(left, right);
    if (node.value === start) {
      latest = Math.max(latest, height - 1);
      return [height, 0];
    }
    for (const [dye, other] of [[dyeLeft, right], [dyeRight, left]]) {
      if (dye !== null) {
        latest = Math.max(latest, dye + 1 + other);
        return [height, dye + 1];
      }
    }
    return [height, null];
  };
  return report(root)[1] === null ? null : latest;
}
```

**Candidate:** At E the height is 3, so I record 2 and report 0. At B, `dye` becomes 1 and the other branch, D, has height 3, so I record 4. At A it becomes 2, and C has height 1, so 3. The largest is 4.

**Interviewer:** Give me two tests that you would add.

**Candidate:** Dye at the pump, where only the way down counts: 4 for this network. And dye at H, the far end, where the answer must be the longest pipe run, 6, because H is one end of it.

*The second test connects two problems and needs no second program. It is the best moment of the interview.*

**Interviewer:** Looking back, what happened at the start?

**Candidate:** I heard "tree" and brought along everything I knew about trees, including a direction that was not in the question. I should have worked one example before proposing anything.

*The start was weak, and the candidate knew exactly why. From the fourth minute on the method was sound: count by hand, say what was missed, restate the question, then code. A yes, with a note about reading the statement. In both interviews the turning point was a small example. In the first the candidate had it ready, and in the second the interviewer supplied it.*

## Notes on Python and JavaScript

**Frames.** Python counts every open call, and some calls do not look like calls. A generator expression inside `max(...)` or `any(...)` needs a frame of its own at each level, which halved the depth that `richest_ending` can manage. Since Python 3.12 a list comprehension no longer does. If depth is tight, write the two children out by hand, and if it is really tight, use the order from `top_down` and no recursion at all.

**Is there a node?** Write `if node is None`. The shorter `if node` works for the `TreeNode` of this chapter, and stops working on the day somebody gives the class a `__len__` method, because an object whose length is 0 counts as false. In JavaScript every object counts as true, so `if (!node)` is safe for nodes. It is not safe for values: 0 and the empty string count as false.

**Limits and types.** The infinite limits in `is_search_tree` assume numbers. With text such as "QA76", Python raises a `TypeError` when it compares it with minus infinity. JavaScript does something worse: both comparisons are quietly false, so every tree with text in it is declared invalid. For values that are not numbers, use "no limit" as a separate case, `low is not None and value <= low`, or check the in-order list.

**Outer variables.** An inner Python function that assigns to a variable of the outer one needs `nonlocal`. Without it, `best = max(best, ...)` creates a new local name and fails with an `UnboundLocalError`. A list or a dictionary can be changed without it, since nothing is assigned. JavaScript's closures need no such word.

**Maps as trie nodes.** Python dictionaries are a good fit. In JavaScript take a `Map` and not a plain object. A plain object inherits names, so `"constructor" in {}` is true, and it lists keys that look like whole numbers before all others, whatever the order in which they were added.

**Letters.** In JavaScript, `for (const letter of word)` steps through whole characters, while `word[i]` picks out 16-bit units, and a character beyond the first 65,536 consists of two of those. `crosswordFits` indexes its pattern, which is fine for ordinary letters; for others, turn the pattern into an array with `[...pattern]` first. In both languages an é can be stored as one character or as an e followed by an accent. The two look alike and lead to different trie nodes. Bring all text to one form before it goes in and before every search, with `unicodedata.normalize("NFC", text)` or `text.normalize("NFC")`.

**Alphabetical order.** Sorting by character number puts "Zoe" before "adam", and "élan" after "eve" and everything else. That is what the listings here do. For a list that people will read, sort the result once at the end with the rules of their language, for example with `Intl.Collator` in JavaScript.

**Sorting numbers.** JavaScript's `sort()` without an argument compares as text: `[10, 9, 1].sort()` gives 1, 10, 9. `fewestGenerators` would unplug the wrong branches without its `(a, b) => a - b`.

**Memory.** On the Python used here a `TreeNode` took 96 bytes, measured over 100,000 of them, and 56 with `__slots__ = ("value", "left", "right")` in the class. For a million nodes that is 40 megabytes saved by one line.

## Try it

Sixteen exercises. The first five need nothing beyond Problem 6, and the sixth needs one definition from the section after Problem 7.

**1. A mirrored seating plan.** A wedding planner stores a seating tree and wants to know whether it reads the same from both sides: is the tree a mirror image of itself?

*Hint:* compare two nodes at a time, not one.

*Solution:* write a helper that takes a pair `(a, b)` and returns true if both are empty, false if only one is, and otherwise checks `a.value == b.value`, then the pairs `(a.left, b.right)` and `(a.right, b.left)`. Start it with the root's two children. Every node is compared once: $O(n)$.

**2. The most scenic trail.** Each junction on a hiking map has a score, possibly negative. Find the largest total along any path between two junctions.

*Hint:* Problem 4, with values instead of counts.

*Solution:* each node returns the best score of a path going down from it: its value plus the larger of its children's returns, with a negative return replaced by 0, because the trail can stop instead. Record `value + max(left, 0) + max(right, 0)` at every node. Start `best` at minus infinity, not 0, so that a tree of all negative scores gives its largest single value. With scores `[-3, 4, 5]` the answer is $4 - 3 + 5 = 6$.

**3. The 4th smallest call number.** Find the $k$-th smallest value in a search tree.

*Hint:* an in-order walk visits values in increasing order.

*Solution:* run the loop from `in_order_values`, but count values as they are popped and return the $k$-th. It stops after $O(h + k)$ steps. For the library tree, with 55 taken out so that it is valid, the 4th smallest is 40. If the tree changes and the question comes often, keep sizes in the nodes, as `at_place` does.

**4. How many titles start with this?** Extend the trie so that "how many words start with this prefix" takes $O(P)$ time.

*Hint:* store a number at each node.

*Solution:* on `add`, increase a counter on every node the word passes through, but only if the word was not already present; check the end marker first, or a word added twice is counted twice. The answer is the counter at the node the prefix leads to, or 0 if the prefix leaves the trie.

**5. The shortest story.** In the story game of Problem 1, how many scenes does the shortest complete story have?

*Hint:* there are two good ways, and one of them can stop early.

*Solution:* upwards, an ending returns 1 and any other scene 1 plus the smaller return of the choices that exist. The tempting `1 + min(left, right)` with 0 for a missing choice is the slip of Problem 1 again: a scene with a single choice would count as an ending. Level by level is better. The first scene to leave the queue that has no choices is a nearest ending, and nothing deeper is ever looked at. For the story of Problem 1 the answer is 3 scenes, by way of −2 to the 4 or to the 1.

**6. Is it balanced?** Decide whether a tree is height-balanced, as defined in the section on why one visit is enough, in one walk.

*Hint:* the report needs a verdict and a height, and one of the two is only needed if the other is good.

*Solution:* return the height, or −1 as soon as a branch is unbalanced. At each node, if either report is −1, or the two differ by more than 1, return −1, otherwise 1 plus the larger. The pipes of Problem 4 are not balanced: at the pump the heights are 4 and 1. Working out the height afresh at each node gives the same answer with the cost of the slow column in "Counting the steps".

**7. The other packing list.** The rigger of Problem 11 wrote her list the other way: everything on the left, then everything on the right, and the piece itself last. Rebuild the mobile from this list and the photographer's.

*Hint:* where is the top piece now, and which side do you meet next?

*Solution:* the top piece stands at the end. Going backwards from there, the next piece is the top of the *right* side. So take pieces from the end of the list, and build the right part before the left. Nothing else changes. For the mobile of Problem 11 the new list is star, moon, kite, bell, leaf, fish, arc.

**8. The price of a call.** A telephone company charges by the beginning of the number dialled. Its list has 7 at 9 pence a minute, 74 at 12, 7431 at 5 and 2 at 3. The longest entry that fits decides. A call to 743150 costs 5, one to 74399 costs 12, and one to 7888 costs 9. What does a call to a given number cost?

*Hint:* on the way down a trie, which end markers do you pass?

*Solution:* put the entries into a trie with the price at the end marker. Follow the number as far as the trie goes, and remember the last price you passed. A shorter entry has to be remembered, because the walk may enter a longer one and leave it before its end, as 74399 does with 7431. The same rule, "the longest matching beginning wins", is used by internet routers to choose where to send a packet.

### Python
```python
def tariff_for(tariffs, number):
    trie = {}
    for code, price in tariffs:
        node = trie
        for digit in code:
            node = node.setdefault(digit, {})
        node[""] = price
    price = trie.get("")
    node = trie
    for digit in number:
        if digit not in node:
            break
        node = node[digit]
        price = node.get("", price)
    return price
```

### JavaScript
```javascript
function tariffFor(tariffs, number) {
  const trie = new Map();
  for (const [code, price] of tariffs) {
    let node = trie;
    for (const digit of code) {
      if (!node.has(digit)) node.set(digit, new Map());
      node = node.get(digit);
    }
    node.set("", price);
  }
  let price = trie.get("") ?? null;
  let node = trie;
  for (const digit of number) {
    node = node.get(digit);
    if (!node) break;
    price = node.get("") ?? price;
  }
  return price;
}
```

**9. Withdrawn from the shelves.** Remove a title from the `Suggester`, and leave no useless nodes behind.

*Hint:* removing the end marker is enough for right answers. Which nodes may go after that?

*Solution:* walk down and remember the nodes on the way. If the word is not there, change nothing. Otherwise take the marker away and go back up, deleting each node that has become empty, and stop at the first that still holds something. Taking out `car` deletes no node, since `carton` runs through all of them. Taking out `carton` afterwards deletes t, o, n and the r as well, and stops at the a, which still leads to `cat`.

### Python
```python
def withdraw_title(suggester, word):
    path = [suggester.root]
    for letter in word:
        if letter not in path[-1]:
            return False
        path.append(path[-1][letter])
    if "" not in path[-1]:
        return False
    del path[-1][""]
    for letter in reversed(word):
        if path.pop():  # something else still lives here
            break
        del path[-1][letter]
    return True
```

### JavaScript
```javascript
function withdrawTitle(suggester, word) {
  const letters = [...word];
  const path = [suggester.root];
  for (const letter of letters) {
    const next = path[path.length - 1].get(letter);
    if (!next) return false;
    path.push(next);
  }
  if (!path[path.length - 1].delete("")) return false;
  for (const letter of letters.reverse()) {
    if (path.pop().size > 0) break; // something else still lives here
    path[path.length - 1].delete(letter);
  }
  return true;
}
```

**10. The next call number.** Given a search tree and a number that may or may not be in it, find the smallest call number larger than it, in $O(h)$ time.

*Hint:* whenever you turn left, you leave a candidate behind.

*Solution:* go down from the root. If the node is larger than the number, it is the best answer so far, and only something smaller, on its left, could beat it. If it is not larger, it and its whole left branch are of no use, so go right. The last candidate wins. Adding "or equal" to the comparison gives the hotel room of description 7.

### Python
```python
def next_call_number(root, number):
    node, best = root, None
    while node is not None:
        if node.value > number:
            best = node.value
            node = node.left
        else:
            node = node.right
    return best
```

### JavaScript
```javascript
function nextCallNumber(root, number) {
  let node = root;
  let best = null;
  while (node) {
    if (node.value > number) {
      best = node.value;
      node = node.left;
    } else {
      node = node.right;
    }
  }
  return best;
}
```

**11. All pairs of huts.** What is the average number of paths between two of the eight huts of Problem 12?

*Hint:* count the pairs that each path separates.

*Solution:* a path with $k$ huts below it is used by $k(8 - k)$ pairs. The branches of huts 1 to 7 have 4, 3, 1, 1, 1, 2 and 1 huts, which gives 16, 15, 7, 7, 7, 12 and 7, together 71. There are 28 pairs, so the average is about 2.5. No distance between two particular huts was ever worked out.

**12. Two cards changed places.** In a valid search tree with different values, two values have been exchanged. Find them.

*Hint:* write the values in order. How many times does the list fall?

*Solution:* once or twice. If 20, 30, 35, 40, 50, 60 becomes 20, 50, 35, 40, 30, 60, there are two falls, at 50, 35 and at 40, 30. The larger of the exchanged values is the first number of the first fall, and the smaller is the second number of the last fall. If the two were neighbours in order, there is only one fall, and the same rule reads both from it. A list that never falls has no exchanged pair.

### Python
```python
def swapped_cards(root):
    values = in_order_values(root)
    first = second = None
    for before, after in zip(values, values[1:]):
        if before > after:
            if first is None:
                first = before
            second = after
    return None if first is None else (second, first)
```

### JavaScript
```javascript
function swappedCards(root) {
  const values = inOrderValues(root);
  let first = null;
  let second = null;
  for (let i = 1; i < values.length; i++) {
    if (values[i - 1] > values[i]) {
      first ??= values[i - 1];
      second = values[i];
    }
  }
  return first === null ? null : [second, first];
}
```

**13. Beacons on the hills.** Hilltops are linked in a tree, and beacons on two linked hills may not both be lit, or they would be taken for one. Each hill has a number of people who can see it. Which total can be reached at most?

*Hint:* a single best number per branch fails the exchange test. What must the parent know?

*Solution:* whether the top hill of the branch is lit. So report two numbers, the best with it lit and the best with it dark. A lit hill adds the "dark" numbers of its children. A dark one adds, for each child, the better of the two. With the posts and numbers of Problem 16 read as hills, the best is 15, from hills 2, 4, 5, 6 and 7. Hill 3 with its 4 is worth less than the two beneath it.

### Python
```python
def best_beacons(parents, worth):
    lit, dark = list(worth), [0] * len(worth)
    total = 0
    for hill in reversed(top_down(parents)):
        best = max(lit[hill], dark[hill])
        if parents[hill] >= 0:
            lit[parents[hill]] += dark[hill]
            dark[parents[hill]] += best
        else:
            total += best
    return total
```

### JavaScript
```javascript
function bestBeacons(parents, worth) {
  const lit = [...worth];
  const dark = worth.map(() => 0);
  let total = 0;
  for (const hill of topDown(parents).reverse()) {
    const best = Math.max(lit[hill], dark[hill]);
    if (parents[hill] >= 0) {
      lit[parents[hill]] += dark[hill];
      dark[parents[hill]] += best;
    } else {
      total += best;
    }
  }
  return total;
}
```

**14. The secret knock.** A door opens when the last few knocks form one of several signals, whatever came before. Knocks arrive one at a time, short or long, written as dots and dashes. After each knock, say whether the door opens.

*Hint:* the end of the sequence is known and its beginning is not. Which end should the trie start from?

*Solution:* store the signals *backwards* in a trie. After each knock, walk back from the newest through the older ones, following the trie, and open the door if an end marker is passed. The walk is never longer than the longest signal, so only that many knocks need to be kept. Starting instead a new walk forwards at every knock works as well, but then many half-finished walks have to be carried along.

### Python
```python
def knock_listener(signals):
    backwards = Suggester()
    for signal in signals:
        backwards.add(signal[::-1])
    longest = max(map(len, signals), default=0)
    heard = deque(maxlen=longest)

    def hear(knock):
        heard.appendleft(knock)
        node = backwards.root
        for sound in heard:
            if sound not in node:
                return False
            node = node[sound]
            if "" in node:
                return True
        return False

    return hear
```

### JavaScript
```javascript
function knockListener(signals) {
  const backwards = Suggester();
  let longest = 0;
  for (const signal of signals) {
    backwards.add([...signal].reverse());
    longest = Math.max(longest, signal.length);
  }
  let heard = [];
  return (knock) => {
    heard = [knock, ...heard].slice(0, longest);
    let node = backwards.root;
    for (const sound of heard) {
      node = node.get(sound);
      if (!node) return false;
      if (node.has("")) return true;
    }
    return false;
  };
}
```

**15. The longest walk among the huts.** Find the longest walk without repeats in a general tree, given by its parents, such as the huts of Problem 12.

*Hint:* each hut can have many ways down. How many of them can one walk use?

*Solution:* two, one on each side of its highest hut. Go through the order backwards and keep for each hut the longest way down so far, in links. When a child passes on its own plus 1, first record the sum of the new value and the old one, and then keep the larger. Every pair of ways is considered when the later one arrives. For the eight huts the longest walk has 5 paths, for example 3, 1, 0, 2, 6, 7. A second method uses no reports at all: walk in rounds from any hut to a farthest one, and from there to a farthest one again. The second distance is the answer. It works because in a tree the farthest point from anywhere is always an end of some longest walk.

**16. The best stretch while the numbers change.** A shop notes each day's profit or loss, and corrects old entries now and then. After every correction it wants the highest total of any unbroken stretch of days.

*Hint:* use the tournament of Problem 18. What must a block report about itself, so that the parent can join two of them?

*Solution:* the best stretch inside the parent is inside the left half, or inside the right half, or it crosses the middle. For the crossing one the parent needs the best total that *ends* at the right edge of the left half, and the best that *starts* at the left edge of the right half. To produce those two numbers for itself, it also needs the total of each half. So four numbers are enough:

```text
total  = left.total + right.total
start  = max(left.start, left.total + right.start)
end    = max(right.end, right.total + left.end)
inside = max(left.inside, right.inside, left.end + right.start)
```

A single day reports its own value four times, and a place with no day in it reports a total of 0 and minus infinity for the rest. A correction changes one leaf and recomputes $\log_2 n$ blocks, and the answer is `inside` at the top. The exchange test shows that nothing can be left out: two blocks may agree in any three of the numbers, and a suitable neighbour tells them apart by the fourth.

## Summary

Most tree problems are solved by deciding what one node needs to know and what it should report. Write the contract sentence first, make it true for the empty tree, and let each node combine its children's answers. A report is large enough when two branches that give the same report could change places under any parent. Limits, routes, running totals and even whole rows of a table travel downwards; heights, sizes, records and best plans travel upwards. For a path between any two nodes, return one thing and record another.

When many questions are asked of a tree that stays the same, prepare it. Numbering it top first turns every branch into a range. A table of jumps finds meeting points in a few looks. Moving the root over one link turns the answer for one place into the answer for the next. And some questions become easy when you stop looking at nodes and ask what crosses each link.

Three trees are worth building when none was given. A search tree with sizes keeps things in order while they come and go, provided that something holds its height down. A tournament over positions answers questions about stretches whose values change. A trie stores words by their beginnings, and makes prefix searches, unknown letters and misheard names cheap, at the price of memory.

Nearly every walk in this chapter visits each node once and needs space for the height of the tree. That height is the number to watch. It is about 20 for a million nodes in a bushy tree and a million in a chain, so test with a chain, and keep your own stack when one can turn up.

If you remember one habit, let it be the small example worked by hand before any code: a tree of five or six nodes, with one that has a single child.
