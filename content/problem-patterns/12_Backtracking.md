# 12. Backtracking

Backtracking is organised trial and error. Make a choice, see where it leads, undo it, and try the next one. The skill lies in spotting dead ends early.

It is the method for questions that ask for *every* answer, or for *any* answer to a puzzle with rules: every team, every running order, every way to split a sentence, a layout where nothing clashes. Such questions have no shortcut in general, because the answers themselves can be numerous. Ten people can stand in a row in 3,628,800 orders. What backtracking gives you is a tidy way to walk through the possibilities and, more importantly, to abandon a partial answer the moment it cannot work. This chapter works through six problems, each adding a new way to abandon early.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "list all", "every", "each possible", "generate" | Backtracking, because the output is the whole set |
| "arrange", "order", "running order", "seating" | Permutations |
| "choose k of", "teams", "groups of" | Combinations |
| "add up to exactly", "spend in full" | Combinations with a running total |
| "place so that no two...", "fill the grid" | Placement with constraint checks |
| "split into", "divide into equal" | Partitioning |

Two signals point away from it. If the question asks only *how many* answers there are, or whether *any* exists, and the partial answers overlap heavily, Chapter 13, Dynamic Programming, is usually much faster. If it asks for the single *best* answer and a local rule is provably safe, Chapter 14, Greedy Choices, may do it in one pass.

## Three questions

1. **What is a choice?** For example, which item to add next.
2. **When am I done?** For example, when the total matches exactly.
3. **When should I give up?** For example, when the total is already too high.

The third question decides whether the program takes a moment or a week.

## The shape of the search

Picture every partial answer as a node in a tree. The root is the empty answer. Each choice moves one level down. The leaves are either complete answers or dead ends. This *search tree* is never built in memory; the recursion walks it, holding only the path from the root to where it is now.

```text
explore(partial):
    if partial is complete:
        record a copy of partial
        return
    for each choice allowed after partial:
        if the choice cannot lead to an answer: skip it      # pruning
        apply the choice to partial                           # choose
        explore(partial)                                      # explore
        undo the choice                                       # unchoose
```

The invariant is: *when `explore` is called, `partial` holds exactly the choices on the path from the root to this call, and when it returns, `partial` is exactly as it was before the call*. The undo step is what keeps the invariant. Most bugs in backtracking code are a missing undo, an undo that does not exactly reverse the choice, or a record that stores the live list instead of a copy.

*Pruning* means skipping a choice, and therefore the whole branch below it, because it provably cannot lead to an answer. Every problem below is really a lesson in a different way to prune.

## Four families, and what they cost

Most backtracking problems belong to one of four families. Their answer counts, roughly the sizes of their search trees before pruning, tell you what is feasible.

| Family | A choice is | Answers for $n$ items | $n = 10$ | $n = 20$ |
| --- | --- | --- | --- | --- |
| Subsets | include this item or not | $2^n$ | 1,024 | 1,048,576 |
| Combinations of $k$ | the next item, after the last one chosen | $\binom{n}{k}$ | 252 for $k = 5$ | 184,756 for $k = 10$ |
| Permutations | which unused item goes next | $n!$ | 3,628,800 | about $2.4 \times 10^{18}$ |
| Placements and partitions | where this item goes | up to $k^n$ for $k$ places | depends on the rules | depends on the rules |

Python manages very roughly 10 to 50 million simple steps a second, and compiled languages many times more; treat these as rough orders of magnitude. On the machine used to test this book, Problem 3's code listed all 3,628,800 orders of ten different flowers in about 5 seconds. Listing every order of 20 items would never finish. When the raw count is hopeless, only pruning, or a different method, can help.

## Problem 1: Picking a quiz team

A pub quiz needs a team of 3 from 5 volunteers: Ari, Bex, Cai, Dot and Eli. List every possible team, each once, in alphabetical order.

There are 10 teams, from `Ari, Bex, Cai` to `Cai, Dot, Eli`.

**The slow way.** List every ordered choice of three different people, $5 \times 4 \times 3 = 60$ of them, then remove duplicates such as `Bex, Ari, Cai`. Each team appears $3! = 6$ times, so five-sixths of the work is wasted, and removing duplicates needs sorting or a set.

**The insight.** Pick people only in list order. After picking person $i$, the next pick may only come from people after $i$. Then each team can be built in exactly one way, its members in list order, and there is nothing to remove. A second rule prunes: if the team still needs `needed` people, the next pick must leave at least `needed - 1` people after it, so the loop can stop early.

### Python
```python
def quiz_teams(volunteers, size):
    teams, team = [], []

    def choose(start):
        if len(team) == size:
            teams.append(team[:])
            return
        needed = size - len(team)
        for i in range(start, len(volunteers) - needed + 1):
            team.append(volunteers[i])
            choose(i + 1)
            team.pop()

    if 0 <= size <= len(volunteers):
        choose(0)
    return teams
```

### JavaScript
```javascript
function quizTeams(volunteers, size) {
  const teams = [];
  const team = [];
  const choose = (start) => {
    if (team.length === size) {
      teams.push([...team]);
      return;
    }
    const needed = size - team.length;
    for (let i = start; i <= volunteers.length - needed; i++) {
      team.push(volunteers[i]);
      choose(i + 1);
      team.pop();
    }
  };
  if (size >= 0 && size <= volunteers.length) choose(0);
  return teams;
}
```

| Team so far | Still needed | Allowed next picks | Why the loop stops there |
| --- | --- | --- | --- |
| (empty) | 3 | Ari, Bex, Cai | Dot first would leave only Eli |
| Ari | 2 | Bex, Cai, Dot | Eli would leave nobody |
| Ari, Bex | 1 | Cai, Dot, Eli | the end of the list |
| Cai | 2 | Dot | only Dot leaves someone after |
| Cai, Dot | 1 | Eli | |

With the early stop, the whole search makes 20 calls. Without it, the loop runs to the end of the list and makes 26, the extra 6 ending in teams that cannot be completed. The saving grows with size: for teams of 10 from 20 people, 352,716 calls instead of 616,666.

**Complexity.** There are $\binom{n}{k}$ teams, and each recorded team is copied in $O(k)$, so $O(k \binom{n}{k})$ time, which is as good as possible when the output has that size. The recursion is $k$ deep, so $O(k)$ extra space besides the output.

**Edge cases.** A team of 0 gives one team, the empty one: `[[]]`. A team larger than the list gives no teams, `[]`. These are different answers and both are correct, so test them separately. If the volunteer list has duplicate names, the same team can appear twice; Problem 2 shows the fix.

## Problem 2: Spend a voucher exactly

A voucher must be spent in full, and each item on the shelf can be bought once. List every set of prices that adds up to the voucher. All prices are positive, and two items may cost the same.

With prices `[2, 3, 5, 5]` and a voucher of 10, the baskets are `[2, 3, 5]` and `[5, 5]`. The basket `[2, 3, 5]` must appear once, even though there are two items priced 5.

**The slow way.** Try all $2^n$ subsets, add each up, and remove duplicate baskets. For 30 items that is over a billion subsets.

**The insight.** This is Problem 1's "pick in order" idea with a running amount left to spend, plus two ways to give up early that both depend on sorting the prices first.

### Python
```python
def exact_baskets(prices, voucher):
    prices = sorted(prices)
    baskets, basket = [], []

    def shop(start, left):
        if left == 0:
            baskets.append(basket[:])
            return
        for i in range(start, len(prices)):
            if prices[i] > left:
                break  # everything after this costs at least as much
            if i > start and prices[i] == prices[i - 1]:
                continue  # same price at the same point: same baskets
            basket.append(prices[i])
            shop(i + 1, left - prices[i])
            basket.pop()

    shop(0, voucher)
    return baskets
```

### JavaScript
```javascript
function exactBaskets(prices, voucher) {
  const sorted = [...prices].sort((a, b) => a - b);
  const baskets = [];
  const basket = [];

  const shop = (start, left) => {
    if (left === 0) {
      baskets.push([...basket]);
      return;
    }
    for (let i = start; i < sorted.length; i++) {
      if (sorted[i] > left) break; // everything after this costs at least as much
      if (i > start && sorted[i] === sorted[i - 1]) continue; // same baskets again
      basket.push(sorted[i]);
      shop(i + 1, left - sorted[i]);
      basket.pop();
    }
  };

  shop(0, voucher);
  return baskets;
}
```

Four details carry the solution:

- **Sorting** makes both shortcuts possible.
- **Passing `i + 1`** means items are only picked in one order, so 2 then 5 never comes back as 5 then 2.
- **Skipping equal prices** at the same point avoids listing a basket twice.
- **Copying the basket** when saving it matters, because the original keeps changing.

![The search tree for prices 2, 3, 5, 5 and a voucher of 10](12-voucher-tree.svg)
<p align="center">Figure 1: Nine calls find both baskets; dashed branches are skipped as repeats or cut off as too dear</p>

The skip rule needs care. It says: at one level of the tree, do not start a branch with the same price as the branch just tried. It does *not* stop the same price being used twice in one basket, which is why `[5, 5]` is still found: inside the branch that took the first 5, the second 5 is the first choice at its level, so `i > start` is false and it is allowed. Writing `i > 0` instead of `i > start` would wrongly forbid `[5, 5]`.

The search makes 9 calls, compared with 16 subsets for brute force. That ratio improves quickly with size, because the `break` cuts off whole groups of expensive items at once.

**Complexity.** In the worst case, when almost every subset stays within the voucher, the search still visits $O(2^n)$ nodes and copies baskets of up to $n$ items: $O(n \cdot 2^n)$. Giving up early helps a great deal in practice but does not change that limit. If you only need to *count* the baskets, or find out whether one exists, Chapter 13, Dynamic Programming, has a faster way.

**Edge cases.** A voucher of 0 gives one empty basket. A voucher smaller than every price gives none. Zero or negative prices break the `break`, since a later item could bring the total back down; the problem promises positive prices, and the code relies on it.

## Problem 3: Every row of flowers

A florist arranges flowers in a row along a shop window: two roses, a lily and a tulip. List every distinct row.

There are 12. Four flowers have $4! = 24$ orders, but swapping the two roses gives the same row, so each row appears twice among the 24.

**The slow way.** Generate all 24 orders of the four positions, then remove duplicates with a set. For a row of 10 flowers, 5 roses and 5 lilies, that generates 3,628,800 orders to keep 252.

**The insight.** Choose by *kind*, not by individual flower. Count how many of each kind are left. At each position, try each kind that still has flowers, in alphabetical order. Two roses are then indistinguishable from the start, so no duplicate row can ever be built, and the rows come out in alphabetical order for free.

### Python
```python
def flower_rows(flowers):
    left = {}
    for flower in flowers:
        left[flower] = left.get(flower, 0) + 1
    kinds = sorted(left)
    rows, row = [], []

    def place():
        if len(row) == len(flowers):
            rows.append(row[:])
            return
        for kind in kinds:
            if left[kind] > 0:
                left[kind] -= 1
                row.append(kind)
                place()
                row.pop()
                left[kind] += 1

    place()
    return rows
```

### JavaScript
```javascript
function flowerRows(flowers) {
  const left = new Map();
  for (const flower of flowers) left.set(flower, (left.get(flower) ?? 0) + 1);
  const kinds = [...left.keys()].sort();
  const rows = [];
  const row = [];
  const place = () => {
    if (row.length === flowers.length) {
      rows.push([...row]);
      return;
    }
    for (const kind of kinds) {
      if (left.get(kind) > 0) {
        left.set(kind, left.get(kind) - 1);
        row.push(kind);
        place();
        row.pop();
        left.set(kind, left.get(kind) + 1);
      }
    }
  };
  place();
  return rows;
}
```

| Position | Left before the choice | Choice | Rows completed below this choice |
| --- | --- | --- | --- |
| 1 | lily 1, rose 2, tulip 1 | lily | 3: lily rose rose tulip, lily rose tulip rose, lily tulip rose rose |
| 1 | lily 1, rose 2, tulip 1 | rose | 6, starting rose lily, rose rose, rose tulip |
| 1 | lily 1, rose 2, tulip 1 | tulip | 3 |

Each choice has two halves that must mirror each other exactly: the count goes down and the flower goes on the row; then the flower comes off and the count goes back up. The undo restores both, which is the invariant from the template.

**Complexity.** The number of distinct rows is the *multinomial* $\frac{n!}{c_1! \, c_2! \cdots}$ for kind counts $c_1, c_2, \ldots$; here $\frac{4!}{2! \, 1! \, 1!} = 12$. Every branch of the search ends in a row, so the work is $O(n)$ per row, plus a loop over the kinds at each level.

**Edge cases.** An empty list gives one empty row. A list of one kind gives one row. The more common alternative, sorting the flowers and skipping a flower equal to the previous one when the previous one is unused, also works but is easy to get backwards; the counting map has no such trap.

## Problem 4: Queens that cannot see each other

Place $n$ queens on an $n \times n$ chessboard so that no two share a row, a column or a diagonal. List every layout, each as the column of the queen in each row.

For $n = 4$ there are two layouts, `[1, 3, 0, 2]` and `[2, 0, 3, 1]`, mirror images of each other. For the classic $n = 8$ there are 92.

**The slow way.** Try every way to put 8 queens on 64 squares, about 4.4 billion, and check each. Even putting one queen per row, which is clearly necessary, leaves $8^8 = 16{,}777{,}216$ layouts to check.

**The insight.** Place queens one row at a time, so rows never clash, and check each new queen against those already placed. The check is the heart of the matter: what must you remember to test a square in constant time? Three sets. Columns in use. And the two kinds of diagonal: on a diagonal running down to the right, every square has the same `row - col`; on one running up to the right, every square has the same `row + col`. A square is safe if its column, its `row - col` and its `row + col` are all unused.

![Two 4 by 4 boards numbered by row minus column and by row plus column](12-queen-diagonals.svg)
<p align="center">Figure 2: Squares on one diagonal share a number, so one set lookup tests a whole diagonal</p>

### Python
```python
def queen_layouts(n):
    layouts, columns = [], []
    used_cols, used_down, used_up = set(), set(), set()

    def place(row):
        if row == n:
            layouts.append(columns[:])
            return
        for col in range(n):
            if col in used_cols or row - col in used_down or row + col in used_up:
                continue
            used_cols.add(col)
            used_down.add(row - col)
            used_up.add(row + col)
            columns.append(col)
            place(row + 1)
            columns.pop()
            used_cols.remove(col)
            used_down.remove(row - col)
            used_up.remove(row + col)

    place(0)
    return layouts
```

### JavaScript
```javascript
function queenLayouts(n) {
  const layouts = [];
  const columns = [];
  const usedCols = new Set();
  const usedDown = new Set();
  const usedUp = new Set();
  const place = (row) => {
    if (row === n) {
      layouts.push([...columns]);
      return;
    }
    for (let col = 0; col < n; col++) {
      if (usedCols.has(col) || usedDown.has(row - col) || usedUp.has(row + col)) continue;
      usedCols.add(col);
      usedDown.add(row - col);
      usedUp.add(row + col);
      columns.push(col);
      place(row + 1);
      columns.pop();
      usedCols.delete(col);
      usedDown.delete(row - col);
      usedUp.delete(row + col);
    }
  };
  place(0);
  return layouts;
}
```

Here is the start of the search for $n = 4$.

| Queens so far | Row | Safe columns | Outcome |
| --- | --- | --- | --- |
| (none) | 0 | 0, 1, 2, 3 | try 0 first |
| 0 | 1 | 2, 3 | column 2: row 2 then has no safe column; column 3: row 2 can use 1, then row 3 has none |
| (none) | 0 | | try 1 |
| 1 | 1 | 3 | only column 3 |
| 1, 3 | 2 | 0 | only column 0 |
| 1, 3, 0 | 3 | 2 | a layout: `[1, 3, 0, 2]` |

With the three sets, the search for $n = 8$ makes 2,057 calls in total to find all 92 layouts, against nearly 17 million one-per-row layouts to check by brute force. The counts of layouts for $n = 1$ to 8 are 1, 0, 0, 2, 10, 4, 40 and 92.

**Complexity.** No neat formula exists; the search is far below $n!$ because the diagonals prune most branches within two or three rows. Each check is $O(1)$, and the space is $O(n)$ for the sets and the current layout.

**Edge cases.** $n = 2$ and $n = 3$ have no layouts, so the answer is an empty list. $n = 1$ has one. $n = 0$ returns one empty layout, which is mathematically consistent, though you may prefer to reject it. Without the sets, checking each new queen against all earlier ones costs $O(n)$ per square, which is correct but slower.

## Problem 5: A banner that lost its spaces

A sign-writer receives banner text with the spaces lost: `applepieshop`. Given a list of known words, list every way to split the text into words.

With the words `apple, app, pie, pies, shop, hop`, there are two splits: `apple pie shop` and `apple pies hop`. The word `app` matches the start, but what follows, `lepieshop`, cannot be split, so `app` leads nowhere.

**The slow way.** Try every way to cut the text, $2^{n-1}$ for $n$ letters, and check every piece. For 30 letters that is over 500 million cuttings.

**The insight.** Backtrack over the *first word*: try each prefix that is a known word, then split the rest. That alone is much better, but it can still waste enormous effort on dead ends. On the text of twenty `a`s followed by one `b`, with the words `a, aa, aaa`, plain backtracking makes 266,079 calls and finds nothing, because the final `b` is never a word but is only discovered at the end of every branch.

The fix is to work out first, for every position, whether the rest of the text from there can be split at all. Call it `finishes[i]`. Working backwards from the end, `finishes[i]` is true if some known word starts at `i` and ends at a position `j` where `finishes[j]` is true. Then the backtracking only steps to positions that can finish. Every branch it enters leads to at least one sentence, so no work is wasted on dead ends. This table is a small piece of dynamic programming, the subject of the next chapter, used here to prune.

### Python
```python
def banner_splits(text, words):
    vocabulary = set(words)
    n = len(text)
    finishes = [False] * (n + 1)
    finishes[n] = True
    for i in range(n - 1, -1, -1):
        finishes[i] = any(text[i:j] in vocabulary and finishes[j] for j in range(i + 1, n + 1))
    sentences, path = [], []

    def split_from(start):
        if start == n:
            sentences.append(" ".join(path))
            return
        for end in range(start + 1, n + 1):
            word = text[start:end]
            if finishes[end] and word in vocabulary:
                path.append(word)
                split_from(end)
                path.pop()

    if finishes[0]:
        split_from(0)
    return sentences
```

### JavaScript
```javascript
function bannerSplits(text, words) {
  const vocabulary = new Set(words);
  const n = text.length;
  const finishes = new Array(n + 1).fill(false);
  finishes[n] = true;
  for (let i = n - 1; i >= 0; i--) {
    for (let j = i + 1; j <= n && !finishes[i]; j++) {
      if (finishes[j] && vocabulary.has(text.slice(i, j))) finishes[i] = true;
    }
  }
  const sentences = [];
  const path = [];
  const splitFrom = (start) => {
    if (start === n) {
      sentences.push(path.join(" "));
      return;
    }
    for (let end = start + 1; end <= n; end++) {
      const word = text.slice(start, end);
      if (finishes[end] && vocabulary.has(word)) {
        path.push(word);
        splitFrom(end);
        path.pop();
      }
    }
  };
  if (finishes[0]) splitFrom(0);
  return sentences;
}
```

For `applepieshop`, positions 0 to 12, the table is:

| Position | 0 | 1–4 | 5 | 6, 7 | 8 | 9 | 10, 11 | 12 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Rest of text | applepieshop | pplepieshop … epieshop | pieshop | ieshop, eshop | shop | hop | op, p | (empty) |
| `finishes` | yes | no | yes | no | yes | yes | no | yes |

At position 0, `app` ends at position 3, where `finishes` is false, so it is skipped without a single further call. `apple` ends at 5, which can finish. From 5, `pie` reaches 8 and `pies` reaches 9, and both can finish, giving the two sentences. On the text of twenty `a`s and a `b`, `finishes[0]` is false and the search makes no calls at all.

**Complexity.** Building the table checks $O(n^2)$ slices, each up to $n$ letters to compare, so $O(n^3)$ in the simplest form; limiting slices to the longest word's length cuts that a lot. After that, the work is proportional to the output. The output can itself be exponential: twenty `a`s with the words `a, aa, aaa` have 121,415 splits, and nothing can list them faster than writing them down.

**Edge cases.** Empty text gives one empty sentence. A word list containing the empty string is harmless here, because every slice has at least one letter. If you need only the number of splits, or only whether one exists, the table and a little arithmetic answer that without listing anything.

## Problem 6: Loading vans evenly

A delivery depot must split a day's parcels between several vans so that every van carries exactly the same weight. Each parcel goes in one van, whole. Return one way to load the vans, or nothing if it is impossible.

With parcels weighing `[6, 9, 2, 5, 2, 3, 2, 1]` kilograms and 3 vans, the total is 30, so each van must carry exactly 10. One answer is `[9, 1]`, `[6, 2, 2]` and `[5, 3, 2]`.

**The slow way.** Try every assignment of parcels to vans: $3^8 = 6{,}561$ here, and $4^{20}$, over a trillion, for 20 parcels and 4 vans.

**The insight.** Place parcels one at a time, each into some van with room for it. Three pruning rules make this practical.

1. **Check the arithmetic first.** If the total does not divide evenly, or the heaviest parcel is heavier than the target, stop before searching.
2. **Place the heaviest parcels first.** A heavy parcel fits in few places, so it fails fast if it fails at all, at the top of the tree where a failure cuts off the most. This is the *most constrained first* rule.
3. **Do not try two vans that look the same.** Vans are interchangeable. If two vans carry the same weight so far, putting the parcel in either leads to exactly the same remaining problem, so try only one of them. Remember the weights already tried for this parcel, and skip a van whose weight is in that set. This is *symmetry breaking*, and it matters most when the answer is "impossible", because then the whole tree must be explored.

### Python
```python
def van_loads(parcels, vans):
    total = sum(parcels)
    if vans <= 0 or total % vans:
        return None
    target = total // vans
    order = sorted(parcels, reverse=True)
    if order and order[0] > target:
        return None
    loads = [[] for _ in range(vans)]
    weights = [0] * vans

    def pack(i):
        if i == len(order):
            return True
        parcel = order[i]
        tried = set()
        for v in range(vans):
            if weights[v] + parcel > target or weights[v] in tried:
                continue
            tried.add(weights[v])
            weights[v] += parcel
            loads[v].append(parcel)
            if pack(i + 1):
                return True
            loads[v].pop()
            weights[v] -= parcel
        return False

    return loads if pack(0) else None
```

### JavaScript
```javascript
function vanLoads(parcels, vans) {
  const total = parcels.reduce((sum, parcel) => sum + parcel, 0);
  if (vans <= 0 || total % vans !== 0) return null;
  const target = total / vans;
  const order = [...parcels].sort((a, b) => b - a);
  if (order.length > 0 && order[0] > target) return null;
  const loads = Array.from({ length: vans }, () => []);
  const weights = new Array(vans).fill(0);
  const pack = (i) => {
    if (i === order.length) return true;
    const parcel = order[i];
    const tried = new Set();
    for (let v = 0; v < vans; v++) {
      if (weights[v] + parcel > target || tried.has(weights[v])) continue;
      tried.add(weights[v]);
      weights[v] += parcel;
      loads[v].push(parcel);
      if (pack(i + 1)) return true;
      loads[v].pop();
      weights[v] -= parcel;
    }
    return false;
  };
  return pack(0) ? loads : null;
}
```

This search wants one answer, not all, so `pack` returns true as soon as every parcel is placed, and each caller passes that straight up without undoing anything. That early return is how "find any" differs from "find all".

![Three vans loaded with the first attempt, which fails, and the second, which succeeds](12-van-loads.svg)
<p align="center">Figure 3: Putting the 3 with the 6 leaves the last 2 kilograms nowhere to go; moving the 3 to the third van works</p>

The parcels in order are `9, 6, 5, 3, 2, 2, 2, 1`.

| Step | Parcel | Weights before | Placed in | Weights after |
| --- | --- | --- | --- | --- |
| 1 | 9 | 0, 0, 0 | van 1 | 9, 0, 0 |
| 2 | 6 | 9, 0, 0 | van 2 | 9, 6, 0 |
| 3 | 5 | 9, 6, 0 | van 3 | 9, 6, 5 |
| 4 | 3 | 9, 6, 5 | van 2, the first with room | 9, 9, 5 |
| 5, 6 | 2, 2 | 9, 9, 5 | van 3 twice | 9, 9, 9 |
| 7 | 2 | 9, 9, 9 | nowhere: back up | |
| | | | undo steps 6, 5 and 4 | 9, 6, 5 |
| 4 again | 3 | 9, 6, 5 | van 3 | 9, 6, 8 |
| 5–8 | 2, 2, 2, 1 | 9, 6, 8 | vans 2, 2, 3, 1 | 10, 10, 10 |

Had the search ever come back to step 1, the set of tried weights would have stopped it trying the 9 in van 2 or 3, which is pointless: all three vans are empty and identical. On this example the search makes 12 calls. The rules earn their keep on harder inputs. On one 14-parcel test case we tried, totalling 152 kilograms for 4 vans, which turned out to be impossible, the search made 3,220 calls with all three rules, 82,941 without the symmetry rule, and 509,665 with neither the symmetry rule nor the sorting.

**Complexity.** Exponential in the worst case: this problem is NP-hard, meaning no method is known that is fast for every input. The rules do not change the worst case, but they shrink typical searches by orders of magnitude.

**Edge cases.** No vans, or a negative number, gives nothing. No parcels and at least one van gives that many empty vans. One van gets everything. The code assumes weights are positive whole numbers; with zero-weight parcels it still works, and with negative weights the "too heavy" test is no longer a valid reason to give up.

## Pruning, collected

| Technique | What it removes | Where it appeared |
| --- | --- | --- |
| A bound on what remains | Branches that cannot be completed | Not enough volunteers left; price above what is left |
| Sort, then `break` | Every later choice once one is too big | Vouchers |
| Skip equal choices at the same level | Duplicate answers | Vouchers; counting by kind for flowers |
| Constant-time conflict checks | Slow checks, not branches | Queens' three sets |
| Precompute what can still finish | Dead ends found only at the bottom | `finishes` for banners |
| Symmetry breaking | Branches identical to ones already tried | Vans with equal weights |
| Most constrained first | Wide branching high in the tree | Heaviest parcel first |
| Stop at the first answer | Everything after a success | Vans |

## Variations

**Best answer instead of all answers.** Keep the best complete answer found so far, and prune any branch whose most optimistic possible result cannot beat it. This is called *branch and bound*. For example, when choosing items to maximise value under a weight limit, a branch's optimistic value is its current value plus all remaining items' values; if that does not beat the best so far, abandon it.

**Grids.** Searching for a word in a grid of letters, or filling a Sudoku, is backtracking over cells. Mark a cell as used before recursing and unmark it afterwards; forgetting the unmark is the classic bug. For Sudoku, always fill next the empty cell with the fewest legal digits, the most-constrained rule again.

**Bitmasks.** When there are at most about 30 items, a set of used items fits in one integer, with bit $i$ meaning item $i$ is used. Testing, setting and clearing a bit are single operations, which speeds up queens and permutations considerably. Chapter 15, Bits and Numbers, covers the operations.

**Counting only.** If the answer is a number, return counts from each call instead of building lists. When the same remaining subproblem is reached by different paths, as with the banner's positions, store its count the first time; that is dynamic programming.

## Common slips

- Recording the live list instead of a copy, so every saved answer ends up as the same final state, usually empty.
- Forgetting to undo, or undoing in the wrong order, so later branches start from a corrupted state.
- Skipping duplicates with `i > 0` instead of `i > start`, which removes valid answers such as `[5, 5]`.
- Using `break` on unsorted input, which cuts off choices that would have worked.
- Pruning with a rule that is not actually safe, such as stopping when the total *equals* the voucher in a version that allows zero-priced items.
- Treating "how many" questions as "list them all", which turns a polynomial problem into an exponential one.

## Explaining it in an interview

Start with the three questions, out loud: "A choice is the next person to add. I'm done when the team has three people. I give up when there are not enough people left." Then say how you avoid duplicates, which is usually "I only choose in increasing order of position", and how you undo each choice.

Give the cost honestly: "There are $\binom{n}{k}$ answers and I copy each, so the time is at least $k \binom{n}{k}$. Pruning cuts the branches that cannot finish, but the output size is a hard floor." Interviewers respect a candidate who knows the output is exponential and does not pretend otherwise.

Then name your pruning and why it is safe. "The prices are sorted, so once one is too dear, every later one is too." Safety is the point: a pruning rule that is merely plausible can silently lose answers.

### Follow-up questions

**How would you return just one answer?** Make the recursive function return true when it finds one, and stop the loop as soon as a call returns true, as `van_loads` does. Nothing after the first success is explored.

**How would you avoid recursion?** Keep an explicit stack of frames, each holding the partial answer's length and the next choice to try. Pop a frame, try its next choice, push the frame back with the choice advanced, then push a new frame for the deeper level. It is more code, but it avoids Python's recursion limit for very deep searches.

**What is the real cost of listing all permutations?** There are $n!$ of them and each copy costs $O(n)$, so $O(n \cdot n!)$ time. The tree's internal nodes number about $1.7$ times its leaves, a constant factor, so they do not change the total.

**Can the search run on several machines?** Yes. The branches below the root are independent, so give each worker a different first choice. Uneven branches are the catch: in the queens problem, some first columns finish far sooner than others, so hand out smaller pieces of work, such as the first two choices.

## Try it

1. **A seating plan.** Six guests sit in a row, and some pairs have quarrelled. List every seating where no quarrelling pair sits side by side.

   *Hint:* Problem 3, with a check on the last guest seated.

   *Solution:* permute guests with a used set. Before seating a guest, check that they have not quarrelled with the guest in the previous seat; if they have, skip them. Each check is $O(1)$ with a set of quarrelling pairs, and a rejected guest removes the whole branch below.

2. **A word in a letter grid.** A cereal box prints a grid of letters. Does a given word appear as a path of neighbouring squares, up, down, left or right, using each square at most once?

   *Hint:* start from each square that matches the first letter.

   *Solution:* recurse on (square, position in the word). If the square's letter does not match, give up. Mark the square as used, try the four neighbours for the next position, then unmark it. Return true as soon as the whole word is matched. Each start explores at most $4 \cdot 3^{L-1}$ paths for a word of length $L$.

3. **Toppings within a budget.** List every set of pizza toppings whose total price is at most a budget.

   *Hint:* Problem 2 with "at most" instead of "exactly".

   *Solution:* record the current basket at *every* call, not only when the money left is 0, since every partial basket within budget is an answer. Keep the sort and the `break`. The empty set is an answer too.

4. **Count the queens.** How many layouts are there for $n = 10$?

   *Hint:* return counts instead of lists.

   *Solution:* make `place` return the number of layouts below it: 1 when `row == n`, otherwise the sum over safe columns. Nothing is copied. The answer is 724.

## Summary

Backtracking walks a tree of partial answers, making a choice, exploring, and undoing the choice. Its invariant is that the partial answer always matches the path from the root, which is kept true by undoing exactly what was done. Record copies, never the live list.

Its cost is set by the family: $2^n$ subsets, $\binom{n}{k}$ combinations, $n!$ permutations. The art is pruning: bound what remains, sort so you can `break`, skip equal choices at the same level, check conflicts in constant time with sets, precompute which positions can still finish, ignore branches that are mirror images of ones already tried, and place the most constrained item first. When the question is only "how many" or "is there one", and partial answers repeat, reach for dynamic programming instead.
