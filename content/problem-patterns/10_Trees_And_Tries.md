# 10. Trees and Tries

A tree is a node with smaller trees hanging from it. That definition repeats itself, and so do most good solutions: answer the question for each branch, then combine the answers.

A tree of a million nodes looks overwhelming, but the function you write only ever thinks about one node and the answers its branches send back. If the tree is *balanced*, meaning its branches have roughly equal depth, a million nodes are only about 20 levels deep. This chapter shows the few ways information can move through a tree, then works through seven problems of rising difficulty, ending with the *trie*, a tree of letters that makes prefix and pattern searches cheap.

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
| "words that start with", "autocomplete", "prefix", "some letters unknown" | A trie |

Two signals point elsewhere. If links can form a loop, or a node can have several parents, you have a graph, and Chapter 11, Graphs, applies. If the "tree" is really a list of choices you are exploring, such as which items to put in a basket, that is the search tree of Chapter 12, Backtracking.

## Words you will need

The *root* is the node at the top, with no parent. A node's *children* are the nodes directly below it, and a *leaf* is a node with no children. The *depth* of a node is the number of links from the root down to it. The *height* of a tree is the number of nodes on its longest path from the root down to a leaf; this chapter counts nodes, so a single node has height 1 and an empty tree has height 0. Some people count links instead, which causes endless off-by-one errors, so say which you mean.

A *binary tree* allows at most two children per node, called left and right. A *search tree* is a binary tree with an ordering rule: every value in a node's left branch is smaller than the node's value, and every value in its right branch is larger. That rule lets a search find a value by walking a single path.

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

## The template

Before writing code, finish this sentence: "Given a node, my function returns ...". If that is hard to do, the plan is not ready. The sentence is the function's *contract*, and the recursion is correct when two things are true: the contract holds for an empty tree, and the contract holds for a node whenever it holds for both of its children. That is induction, and it is the invariant behind every listing in this chapter.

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
class TreeNode {
  constructor(value, left = null, right = null) {
    this.value = value;
    this.left = left;
    this.right = right;
  }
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

Python allows about 1,000 frames by default. On the Python used to test this book, `is_search_tree` raised `RecursionError` on a chain of 1,000 nodes; Node failed on a chain of 8,000. Raising Python's limit with `sys.setrecursionlimit` moves the cliff without removing it.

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
class Suggester {
  root = new Map();

  add(word) {
    let node = this.root;
    for (const letter of word) {
      if (!node.has(letter)) node.set(letter, new Map());
      node = node.get(letter);
    }
    node.set("", true); // a complete word ends here
  }

  suggest(prefix) {
    let node = this.root;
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
  }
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

## Tries compared with other ways to store words

A trie is not automatically the right choice. A hash set, from Chapter 3, Hash Lookups, and a sorted list with binary search, from Chapter 6, Binary Search, each win in some situations.

| Question | Hash set | Sorted list | Trie |
| --- | --- | --- | --- |
| Is this exact word stored? | $O(L)$ on average | $O(L \log N)$ | $O(L)$ |
| All words starting with a prefix | Scan every word | Binary search to the first match, then read forwards | Walk $P$ steps, then collect the branch |
| A pattern with unknown letters | Scan every word | Scan, unless the first letters are known | Prune branch by branch |
| Adding a word | $O(L)$ on average | $O(N)$ to shift the list | $O(L)$ |
| Memory | One entry per word | One entry per word | One node per distinct prefix, each with its own map |

The last row is the trie's weakness. Every node is a separate map, and an empty Python dictionary is 64 bytes before it holds anything (measured on the Python used for this book; it varies by version). Two common fixes: store children in a fixed array of 26 slots when the trie is dense, or collapse chains of single-child nodes into one node labelled with a whole string, which is called a *radix tree*.

## Variations

**Is the tree balanced?** A tree is height-balanced if, at every node, the two branch heights differ by at most 1. Return the height upwards, but return a special value such as -1 as soon as any branch is unbalanced, and pass it straight up. One walk, $O(n)$, instead of recomputing heights at each node.

**Paths that add up to a target, starting anywhere.** Walk downwards keeping running totals from the root to the current node, and a count of how many times each running total has appeared on the current path. A path ending here sums to the target if `running - target` appeared above. This is Chapter 4, Running Totals, on a tree; remember to decrease the count when the walk leaves a node.

## Common slips

- Treating a missing child as a leaf worth 0, as in Problem 1. Check for real leaves.
- Comparing a node only with its own children when checking a search tree.
- Returning the answer when the parent needs something else. In Problem 4 the parent needs a height and the question wants a run; return one and record the other.
- Mixing up heights in nodes and in links. Pick one, write it in a comment, and check a single-node tree by hand.
- Taking items from the front of a list with Python's `pop(0)` or JavaScript's `shift()`, which moves every remaining item. Use `deque`, or a head index.
- Writing `if (node.value)` in JavaScript, which treats a node holding 0 as missing. Test the node, not its value.
- Forgetting the trie's end marker, so that prefixes are reported as words.

## Explaining it in an interview

Start by stating the contract out loud: "My function takes a node and returns the height of its branch." Then say what the empty tree returns, and how a node combines its children's answers. Those two sentences are the base case and the inductive step, and once they are right the code is short.

Next, say which way information flows and why: "The limits have to come from the ancestors, so I pass them down. The yes or no comes back up." For paths between any two nodes, say: "each node returns its height to its parent, and I record the best path turning at that node on the side."

Then give the cost: "Every node is visited once, so $O(n)$ time, and $O(h)$ space for the recursion, which is $O(n)$ for a chain. If the tree can be that deep I would use an explicit stack." Finally, trace a tree of five or six nodes, including one node with a single child, because that is where bugs hide.

### Follow-up questions

**What if the tree is too deep for recursion?** Use an explicit stack, as in `in_order_values`. For post-order work such as heights, push each node twice: once to expand its children and once to combine their results.

**What if nodes have links to their parents?** Then the meeting point of two nodes can be found without the root: measure both depths by walking up, move the deeper one up until the depths match, then move both up together until they meet. That is $O(h)$ time and $O(1)$ space, and it is the same idea as finding where two linked lists join, from Chapter 9, Linked Lists.

**How would you show only the three most popular suggestions?** Store a popularity count with each word, and at every trie node keep the top three words in its branch. Adding a word updates the lists on its path. Suggestion is then a walk of $P$ steps and a read, at the cost of more memory and slower adds.

## Try it

1. **A mirrored seating plan.** A wedding planner stores a seating tree and wants to know whether it reads the same from both sides: is the tree a mirror image of itself?

   *Hint:* compare two nodes at a time, not one.

   *Solution:* write a helper that takes a pair `(a, b)` and returns true if both are empty, false if only one is, and otherwise checks `a.value == b.value`, then the pairs `(a.left, b.right)` and `(a.right, b.left)`. Start it with the root's two children. Every node is compared once: $O(n)$.

2. **The most scenic trail.** Each junction on a hiking map has a score, possibly negative. Find the largest total along any path between two junctions.

   *Hint:* Problem 4, with values instead of counts.

   *Solution:* each node returns the best score of a path going down from it: its value plus the larger of its children's returns, with a negative return replaced by 0, because the trail can stop instead. Record `value + max(left, 0) + max(right, 0)` at every node. Start `best` at minus infinity, not 0, so that a tree of all negative scores gives its largest single value. With scores `[-3, 4, 5]` the answer is $4 - 3 + 5 = 6$.

3. **The 4th smallest call number.** Find the $k$-th smallest value in a search tree.

   *Hint:* an in-order walk visits values in increasing order.

   *Solution:* run the loop from `in_order_values`, but count values as they are popped and return the $k$-th. It stops after $O(h + k)$ steps. For the library tree, the 4th smallest is 40.

4. **How many titles start with this?** Extend the trie so that "how many words start with this prefix" takes $O(P)$ time.

   *Hint:* store a number at each node.

   *Solution:* on `add`, increase a counter on every node the word passes through, but only if the word was not already present; check the end marker first, or a word added twice is counted twice. The answer is the counter at the node the prefix leads to, or 0 if the prefix leaves the trie.

## Summary

Tree problems are solved by deciding what one node needs to know and what it should report. Write the contract sentence first, make it true for the empty tree, and make each node combine its children's answers. Information flows upwards for heights, sizes and meeting points; downwards for limits and paths so far; in order for sorted output from a search tree; and level by level, with a queue, for rounds and widths.

For a path between any two nodes, return one thing and record another: the parent needs a height, the answer needs the best turn. When a tree can be a long chain, keep your own stack. A trie stores words by their prefixes, which makes prefix searches and patterns with unknown letters cheap, at the cost of memory; the end marker separates a word from a prefix.

Almost every algorithm in this chapter visits each node once: $O(n)$ time, and space equal to the height of the tree.
