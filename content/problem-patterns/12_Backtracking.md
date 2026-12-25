# 12. Backtracking

Backtracking is organised trial and error. Make a choice, see where it leads, undo it, and try the next one. The skill lies in spotting dead ends early.

It is the method for questions that ask for *every* answer, or for *any* answer to a puzzle with rules: every team, every running order, every way to split a sentence, a layout where nothing clashes. Such questions have no shortcut in general, because the answers themselves can be numerous. Ten people can stand in a row in 3,628,800 orders. What backtracking gives you is a tidy way to walk through the possibilities and, more importantly, to abandon a partial answer the moment it cannot work.

This chapter works through eighteen problems. The first six teach the template and the common ways to give up early. The next twelve each change something larger: which question is asked at each step, what is remembered, what is worked out by arithmetic, and how the search behaves when it must find the best answer, or play against an opponent.

## How to read this chapter

You do not need to read it all in one sitting, and the order below is not the only one that works.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 4, then Problem 6, then exercises 1 to 4 | 20 minutes |
| Second | Problem 5, the two sections on correctness and undoing, then Problems 7 to 13 | 40 minutes |
| Third | Problems 14 to 18, the two sections of measurements, and the exercises with code | 35 minutes |
| The night before an interview | The three questions, "Pruning, collected", the debugging clinic, and the two mock interviews | 25 minutes |

Each problem from 7 onwards opens with a setting and a small example. Before you read on, answer three things on paper: what is a choice, when am I done, and what lets me give up. Then sketch the top two levels of the tree for the example. If your tree and the chapter's differ, that is worth more than agreement, because there is usually more than one way to divide a puzzle into choices and the difference in cost can be enormous. Problem 12 has two ways that differ by a factor of a million.

Listings come in Python and JavaScript and behave alike. All settings are invented, and so are their numbers. Counts of calls are exact and come from running the code; timings come from one laptop that was also doing other work, so treat them as rough.

## When it fits

| What the statement says | What it suggests |
| --- | --- |
| "list all", "every", "each possible", "generate" | Backtracking, because the output is the whole set |
| "arrange", "order", "running order", "seating" | Permutations |
| "choose k of", "teams", "groups of" | Combinations |
| "add up to exactly", "spend in full" | Combinations with a running total |
| "place so that no two...", "fill the grid" | Placement with constraint checks |
| "split into", "divide into equal" | Partitioning |
| "the best", with at most 40 or so items and no neat structure | Backtracking with a bound, Problem 15, or two halves, Problem 16 |
| "the fewest moves", with a vast number of positions | Deepening search with a lower bound, Problem 17 |
| "can the first player win" | Search in which the levels take turns, Problem 18 |

Two signals point away from it. If the question asks only *how many* answers there are, or whether *any* exists, and the partial answers overlap heavily, Chapter 13, Dynamic Programming, is usually much faster. If it asks for the single *best* answer and a local rule is provably safe, Chapter 14, Greedy Choices, may do it in one pass.

## Three questions

1. **What is a choice?** For example, which item to add next.
2. **When am I done?** For example, when the total matches exactly.
3. **When should I give up?** For example, when the total is already too high.

The third question decides whether the program takes a moment or a week. From Problem 11 on, the first question turns out to matter as much.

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

*Pruning* means skipping a choice, and therefore the whole branch below it, because it provably cannot lead to an answer that is still needed.

## Four families, and what they cost

Most backtracking problems belong to one of four families. Their answer counts, roughly the sizes of their search trees before pruning, tell you what is feasible.

| Family | A choice is | Answers for $n$ items | $n = 10$ | $n = 20$ |
| --- | --- | --- | --- | --- |
| Subsets | include this item or not | $2^n$ | 1,024 | 1,048,576 |
| Combinations of $k$ | the next item, after the last one chosen | $\binom{n}{k}$ | 252 for $k = 5$ | 184,756 for $k = 10$ |
| Permutations | which unused item goes next | $n!$ | 3,628,800 | about $2.4 \times 10^{18}$ |
| Placements and partitions | where this item goes | up to $k^n$ for $k$ places | depends on the rules | depends on the rules |

Python manages very roughly 10 to 50 million simple steps a second, and compiled languages many times more; treat these as rough orders of magnitude. On the laptop used here, Problem 3's Python code took about 7 seconds of processor time to list all 3,628,800 orders of ten different flowers. Listing every order of 20 items would never finish. When the raw count is hopeless, only pruning, or a different method, can help.

## Problem 1: Picking a quiz team

A pub quiz needs a team of 3 from 5 volunteers: Ari, Bex, Cai, Dot and Eli. List every possible team, each once, in alphabetical order.

There are 10 teams, from `Ari, Bex, Cai` to `Cai, Dot, Eli`.

**The slow way.** List every ordered choice of three different people, $5 \times 4 \times 3 = 60$ of them, then remove duplicates such as `Bex, Ari, Cai`. Each team appears $3!=6$ times, so five-sixths of the work is wasted, and removing duplicates needs sorting or a set.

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

**Edge cases.** A voucher of 0 gives one empty basket. A voucher smaller than every price gives none. The code relies on the promise that prices are positive. Allow prices of 0 or less and a voucher of 0 goes wrong: with prices of −1 and 1, it records the empty basket, returns at once, and never finds `[-1, 1]`.

### Two trees for the same subsets

There is another way to walk through subsets, and you will meet both. The listing above asks at each call "which item comes next?", so a call has as many branches as there are items left, and *every* node is a subset. The other way takes the items in turn and asks "take this one or leave it?".

```text
decide(i, left):
    if left == 0: record the basket and return
    if i == number of prices or prices[i] > left: return
    take prices[i];  decide(i + 1, left - prices[i]);  put it back
    decide(i + 1, left)
```

Here every call has two branches at most. Without the two early returns, a subset would be finished only when every item has been decided, at the bottom of the tree. For $n$ items the first tree then has $2^n$ nodes and the second $2^{n+1} - 1$.

They differ in what they make easy. Skipping equal prices is natural in the first tree, because twins are neighbours in one loop. In the second you have to say "having left this 5, leave all the other 5s too". Forget it, and `[2, 3, 5]` appears twice. The second tree is the better one when you must compare "with" and "without" at each item, as when looking for the best selection: the bound in Problem 15 needs to know exactly which items are still undecided, and there they are simply the ones from `i` onwards. On the voucher example the first makes 9 calls. The second makes 25, or 17 with the rule for twins.

## Problem 3: Every row of flowers

A florist arranges flowers in a row along a shop window: two roses, a lily and a tulip. List every distinct row.

There are 12. Four flowers have $4!=24$ orders, but swapping the two roses gives the same row, so each row appears twice among the 24.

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

**Complexity.** The number of distinct rows is the *multinomial* $\frac{n!}{c_1!\,c_2!\cdots}$ for kind counts $c_1, c_2, \ldots$; here $\frac{4!}{2!\,1!\,1!} = 12$. Every branch of the search ends in a row, so the work is $O(n)$ per row, plus a loop over the kinds at each level.

**Edge cases.** An empty list gives one empty row. A list of one kind gives one row. A common alternative sorts the flowers and skips a flower equal to the one before it when that one is unused. It works too, but the test is easy to write the wrong way round, and then it is still right and far slower, as the debugging clinic shows. The counting map has no such trap.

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

Had the search ever come back to step 1, the set of tried weights would have stopped it trying the 9 in van 2 or 3, which is pointless: all three vans are empty and identical. On this example the search makes 12 calls. The rules earn their keep on harder inputs. The eleven parcels `[29, 8, 20, 12, 22, 13, 12, 17, 12, 12, 27]` weigh 184 kilograms, so 4 vans would carry 46 each, but no such loading exists. To prove that, the search makes 254 calls with all three rules, 6,089 without the symmetry rule, and 54,489 with neither the symmetry rule nor the sorting. The section "Counting the steps" takes the rules apart one at a time.

**Complexity.** Exponential in the worst case: this problem is NP-hard, meaning no method is known that is fast for every input. The rules do not change the worst case, but they shrink typical searches by orders of magnitude.

**Edge cases.** No vans, or a negative number, gives nothing. No parcels and at least one van gives that many empty vans. One van gets everything. The code assumes weights are positive whole numbers; with zero-weight parcels it still works, and with negative weights the "too heavy" test is no longer a valid reason to give up.

## Pruning, collected

| Technique | What it removes | Where it appears |
| --- | --- | --- |
| A bound on what remains | Branches that cannot be completed | Not enough volunteers left; price above what is left |
| Sort, then `break` | Every later choice once one is too big | Vouchers |
| Skip equal choices at the same level | Duplicate answers | Vouchers; counting by kind for flowers |
| Constant-time conflict checks | Slow checks, not branches | Queens' three sets |
| Precompute what can still finish | Dead ends found only at the bottom | `finishes` for banners |
| Symmetry breaking | Branches identical to ones already tried | Vans with equal weights; cabins, Problem 10 |
| Most constrained first | Wide branching high in the tree | Heaviest parcel first; beds with fewest options, Problem 13 |
| Stop at the first answer | Everything after a success | Vans |
| Let arithmetic make the choice | Choices that were never free | Levers, Problem 12 |
| Look ahead from the partial answer | Dead ends several levels early | The ballroom floor, Problem 14 |
| An optimistic estimate | Branches that cannot beat the best so far | The sledge, Problem 15 |
| A lower bound on the moves left | Branches that cannot finish in time | The turntable, Problem 17 |

## Why the search is right

A search that lists answers makes three promises: nothing wrong is listed, nothing is missed, and nothing is listed twice. The first is easy to see, because every recorded answer has passed the checks. The other two need an argument, and it is the same argument every time.

**Group the answers by the next choice.** Take `choose(start)` from Problem 1. Its job is to list every team that extends the current one using only people from position `start` onwards. Any such team has a first added person, at some position `i`. So the teams fall into groups, one for each `i`. The groups do not overlap, since a team has only one first added person, and between them they contain every team. The loop visits each `i` once, and the call `choose(i + 1)` has the same job for the group of `i`, with one person fewer to find. If the smaller calls do their job, this one does too, and the smallest call, with nobody left to find, plainly does.

That is the whole proof, and it is also a design rule. Whenever you invent a search, finish this sentence: "each answer below here belongs to exactly one of my choices, namely the one where ...". For flowers, it is the kind in the next empty place. For queens, the column of the queen in the next row. For banners, the length of the first word. If you cannot finish the sentence, you will list something twice or miss it.

A second way to say the same thing is useful when checking code. Give every answer a *path*, the exact list of choices that builds it, and check that the code allows that path and no other for the same answer.

| Problem | The one path to an answer |
| --- | --- |
| Quiz team | Its members in list order |
| Voucher | Its prices from low to high; among equal prices, the leftmost items first |
| Flower row | The kinds from left to right |
| Queens | The columns from the top row down |
| Banner | The words from left to right |

### Drop a condition and see what breaks

Each line of the voucher code protects one of the promises. Take the lines out one at a time.

**Restart from the beginning of the list.** Pass 0 in place of `i + 1`, with a mark on used items, and every order of a basket becomes a path of its own. `[2, 3, 5]` comes back six times. Nothing wrong is listed and nothing is missed, but the third promise is gone.

**Skip an equal price with `i > 0`.** The table says that the path of `[5, 5]` takes the left 5 and then the right one. Inside the branch of the left 5, `start` has moved on to the right 5, and the careless rule refuses it because the price before it is the same. The correct rule refuses only one thing: passing over an item at this level and then taking its twin. The leftmost-first path never does that, so exactly one path to each basket survives.

**Forget to sort.** With a voucher of 7 and prices 9 and 7 in that order, the loop sees the 9, breaks, and never reaches the 7. The `break` is a claim about every later item, and only the sort makes the claim true.

**Let a choice leave the state unchanged.** Suppose items may be bought as often as you like, so the call passes `i` in place of `i + 1`, and suppose one item is free. The search takes the free item, has the same amount left, takes it again, and goes deeper until the call stack is full. A search ends only if every choice brings it nearer to a limit. Name that limit: the number of items, the squares on a board, or an amount that strictly falls.

### When is a skipped branch safe to skip?

There are two sound reasons, and they need different proofs.

The first is that *no answer lies below*. The remaining money is less than every remaining price; the parcel does not fit. Such a rule can be combined freely with others like it. A branch with no answers has none whatever else you skip.

The second is that *every answer below is a copy of one found elsewhere*. The van rule is of this kind: two vans with equal loads lead to loadings that differ only in which van is which. The proof needs the two vans to be alike in everything that matters later. Give van 1 a fridge and the rule loses answers. Suppose two parcels of 5 kilograms go into two vans that must carry 5 each, the first parcel is ordinary, and the second must be kept cold. The search tries the ordinary parcel in van 1, skips van 2 because it is just as empty, finds no cold place for the second parcel, and reports that the job is impossible.

Rules of the second kind can also destroy each other, even when each is sound by itself. Suppose parcels of 3 and 1 kilograms go into two identical vans and you want every loading that differs in more than the vans' names. One programmer adds the rule "the heaviest parcel goes in van 1". That is safe, since the names can always be swapped. Another adds "van 1 never ends up carrying more than van 2". That is safe for the same reason. With both rules in force, the loading that puts the parcels in separate vans has disappeared: the first rule puts the 3 in van 1, and the second rejects a van 1 that carries 3 against 1. So has the loading that puts both in one van.

Each rule keeps one copy from every group of copies, but they keep *different* copies. Before you add a second symmetry rule, write down which copy survives the first one, and check that the second would keep that very copy.

## A rule that was true until March

This story is invented, but the numbers in it come from an experiment you can repeat.

A dairy depot has used a loading program for years. It is Problem 6 with three vans, and it answers either with a loading or with the word "impossible", in which case the manager hires a fourth van for the day. In March one of the vans is replaced by one with a fridge, and some parcels are marked "cold". A programmer adds one line: a cold parcel may only go in van 1. The tests pass, because the test loads have no cold parcels.

Over the next weeks the fourth van is hired more and more often. Everybody has an explanation. There are more cold orders than before; the parcels are getting heavier; "impossible" days were always bunched together. Nobody suspects the program, since every loading it prints is correct. That is what makes this kind of fault hard to see: nothing wrong is ever shown, and what is missing is described as not existing.

An assistant then loads by hand a day that the program called impossible. From there it takes an hour. The program tries to put an ordinary parcel into van 1, later fails, and does not try van 2 because the two are equally full. They were alike until March.

How bad was it? We made 1,527 random loads that can be shared evenly among three vans, with about a quarter of the parcels cold. The program with the old symmetry rule called 901 of them impossible.

The first repair was to number the vans differently, so that the fridge came last. Then only 159 were called impossible, and for a few days this looked like a cure. The reason it helped is that ordinary parcels now tended to fill the other vans first. The real repair compares everything that matters: two vans are alike only if they carry the same weight *and* are of the same kind, so the set of things already tried holds pairs of weight and kind.

Two habits came out of it. The assumption behind each pruning rule is now written beside it, "vans are interchangeable", where the next person to change the vans will read it. And once a week, overnight, when nobody is waiting, one of the "impossible" answers is checked by a second run with the rules switched off.

## Four ways to undo

The template says "undo the choice" as if that were always one line. Four methods cover nearly every program, and choosing the right one early saves the worst kind of bug, the one that shows up three branches later.

**Reverse the change.** `append` and `pop`, add and subtract, mark and unmark. It is the fastest method, and correct when the change can be read backwards. Some cannot. After `highest = max(highest, bid)` the old value is gone, and no arithmetic on the new one brings it back. A quieter case is a change that did nothing: adding a name to a set that already held it, and later removing it, leaves the set one name short. If a choice might add something already there, either note whether it was new, or keep counts in place of a set, as `flower_rows` does.

**Save the old value.** Keep it in a local variable and put it back: `before = highest`, explore, `highest = before`. Better still, pass the new value as an argument. An argument belongs to its own call, so when the call returns, the caller still has the old one and nothing needs undoing. `shop(i + 1, left - prices[i])` works like this: the basket is undone by hand, and the money left never is.

**Give each call its own copy.** Write `choose(i + 1, team + [volunteer])` and there is no undo step to forget. The price is a copy at every node, so $O(n)$ extra work per call for a partial answer of $n$ items. For a team of three that is nothing; for a board of 400 squares it is most of the running time. Copies must also be deep enough. `board[:]` in Python and `[...board]` in JavaScript copy the list of rows and share the rows themselves, so a change in one branch still shows up in the others.

**Keep a log.** Sometimes one choice sets off a number of changes that you cannot predict, as when planting one bed settles three others. Write every change to a list as it is made, with the old value:

```text
set(place, value):
    log.append((place, table[place]))
    table[place] = value

explore():
    mark = length of log
    make a choice, calling set() as often as needed
    explore()
    while length of log > mark:
        place, old = log.pop()
        table[place] = old
```

The number `mark` is all that a call has to remember. Undoing in reverse order matters when one place was changed twice, because the older value must be the last one written back. Programs that solve large scheduling and design puzzles use this idea under the name of a *trail*.

A test catches mistakes in all four. Take a copy of the state before exploring and compare it afterwards, in a debug build only. If they differ, the fault is in the branch you just left and not in the place where the wrong answer finally surfaced.

## Problem 7: Every log of the dry dock

A boatyard has a dry dock with room for a few boats at a time. Its log for the season is a line of letters: `I` when a boat comes in, `O` when one goes out. The dock starts empty and ends empty. Given the number of boats and the room in the dock, list every log that could have been written.

With 3 boats and room for 2 there are four: `IIOIOO`, `IIOOIO`, `IOIIOO` and `IOIOIO`. The log `IIIOOO` would need room for 3, and `OIIIOO` sends out a boat that is not there.

**The slow way.** Write every line of six letters, 64 of them, and keep the good ones. For 10 boats that is $2^{20} = 1{,}048{,}576$ lines. With room for 3, only 4,181 of them are good.

**The insight.** Two rules are obvious. An `I` needs a free place, and an `O` needs a boat in the dock. What deserves a pause is whether they are *enough*. Suppose the log so far has obeyed both rules. Can it always be finished? Yes: send out every boat that is in, then bring the remaining boats in and out one at a time. So a partial log that obeys the rules is never a dead end, and every call the search makes leads to at least one answer.

That property is worth looking for, because it changes what you can promise. When dead ends are possible, all you can say about the running time is that it depends on how many there are. Here the time is proportional to the output: 10 boats and room for 3 take 19,307 calls for 4,181 logs of 20 letters, fewer than five calls a log.

![Five small graphs of boats in the dock over time, four staying within the limit of two and one crossing it](12-dock-logs.svg)
<p align="center">Figure 4: Each log is a walk that starts and ends at zero; the fifth is abandoned at its third letter</p>

This time the function does not return a list. It hands over one log at a time and pauses until the next is wanted.

### Python
```python
def dock_logs(boats, room):
    log = []

    def extend(docked, still_to_come):
        if docked == 0 and still_to_come == 0:
            yield "".join(log)
            return
        if still_to_come > 0 and docked < room:
            log.append("I")
            yield from extend(docked + 1, still_to_come - 1)
            log.pop()
        if docked > 0:
            log.append("O")
            yield from extend(docked - 1, still_to_come)
            log.pop()

    yield from extend(0, boats)
```

### JavaScript
```javascript
function* dockLogs(boats, room) {
  const log = [];
  function* extend(docked, stillToCome) {
    if (docked === 0 && stillToCome === 0) {
      yield log.join("");
      return;
    }
    if (stillToCome > 0 && docked < room) {
      log.push("I");
      yield* extend(docked + 1, stillToCome - 1);
      log.pop();
    }
    if (docked > 0) {
      log.push("O");
      yield* extend(docked - 1, stillToCome);
      log.pop();
    }
  }
  yield* extend(0, boats);
}
```

In Python `yield` makes the function a *generator*, and `yield from` passes on everything that an inner generator produces. JavaScript spells them `function*`, `yield` and `yield*`. A caller who wants three examples takes three:

```text
logs = dock_logs(30, 4)
next(logs), next(logs), next(logs)      Python
logs.next().value                       JavaScript, three times
```

Thirty boats have far too many logs to list, but the first three arrive at once, because nothing beyond them has been worked out. This is often the best answer to the interviewer's question "and if there are too many to hold in memory?". The search's own memory is only its path.

**Complexity.** Each log has $2n$ letters for $n$ boats and costs $O(n)$ to join up. In Python each `yield from` level also passes the value up one step, so a log produced at depth $2n$ costs another $O(n)$, which does not change the total.

**Edge cases.** No boats gives one log, the empty one. Room for 0 with boats waiting gives none at all, and the search discovers it at the first call. If the caller stops early, the paused search is simply thrown away, with no undo needed.

**Follow-up: only the number of logs.** Many partial logs share the same future: what can come next depends only on how many boats are in the dock and how many are still to come. For a count, store one number for each such pair, as in Chapter 13, and 10 boats with room for 3 need at most 44 pairs.

## Problem 8: The millionth window

The florist of Problem 3 now has 14 flowers: five roses, four lilies, three tulips and two irises. She keeps a numbered catalogue of every distinct row, in alphabetical order, and a customer has ordered number 1,000,000. What does the window look like?

**The slow way.** Run `flower_rows` and count to a million. The catalogue has

$$\frac{14!}{5!\,4!\,3!\,2!} = 2{,}522{,}520$$

rows, so this takes a few seconds and a great deal of memory. With 30 flowers, all different, it would not finish in anybody's lifetime.

**The insight.** The search visits the rows in catalogue order, and we know exactly how many rows hang below each branch without entering it. So do not walk past them one by one. Skip whole branches, subtracting their sizes, until the wanted number falls inside one. Then go down into that branch and do the same at the next place.

Counting the rows below a branch looks like a job for factorials, but there is a shorter way. Take all the rows that the remaining flowers can make. In what share of them does a lily stand first? By symmetry, every one of the remaining flowers is equally likely to be first, so the share is the number of lilies over the number of flowers:

$$rows_{lily} = rows \times \frac{lilies}{flowers}$$

Four of the 14 flowers are lilies, so $2{,}522{,}520 \times 4 / 14 = 720{,}720$ rows begin with one.

![Three bars divided into blocks by kind of flower, each bar zooming in on one block of the bar above](12-row-blocks.svg)
<p align="center">Figure 5: Skipping blocks: 360,360 rows start with an iris, so row 1,000,000 is number 639,640 among those that start with a lily</p>

The iris block holds 360,360 rows and the wanted number is larger, so skip it and look for number 639,640 in what follows. The lily block holds 720,720, so the row starts with a lily. Now 13 flowers remain, with 720,720 rows, and the question is the same with smaller numbers. Three blocks are skipped at the second place, and it goes to a tulip.

### Python
```python
def nth_row(flowers, number):
    left = {}
    rows, placed = 1, 0
    for flower in flowers:
        left[flower] = left.get(flower, 0) + 1
        placed += 1
        rows = rows * placed // left[flower]
    if not 1 <= number <= rows:
        return None
    row = []
    for remaining in range(len(flowers), 0, -1):
        for kind in sorted(left):
            below = rows * left[kind] // remaining
            if number <= below:
                break
            number -= below
        row.append(kind)
        left[kind] -= 1
        rows = below
    return row
```

### JavaScript
```javascript
function nthRow(flowers, number) {
  const left = new Map();
  let rows = 1n;
  let placed = 0n;
  for (const flower of flowers) {
    left.set(flower, (left.get(flower) ?? 0n) + 1n);
    placed += 1n;
    rows = (rows * placed) / left.get(flower);
  }
  let wanted = BigInt(number);
  if (wanted < 1n || wanted > rows) return null;
  const kinds = [...left.keys()].sort();
  const row = [];
  for (let remaining = placed; remaining > 0n; remaining -= 1n) {
    for (const kind of kinds) {
      const below = (rows * left.get(kind)) / remaining;
      if (wanted <= below) {
        row.push(kind);
        left.set(kind, left.get(kind) - 1n);
        rows = below;
        break;
      }
      wanted -= below;
    }
  }
  return row;
}
```

The answer is lily, tulip, rose, lily, iris, tulip, rose, lily, lily, rose, iris, rose, rose, tulip. The program looked at no more than four blocks for each of 14 places.

Every division in the listing is exact, and it is fair to ask why. When the total is built up, `rows` after each step is itself a number of distinct rows, those of the flowers counted so far, so it is whole. When a block is measured, it is a count of rows again. This also sets the order of the arithmetic: multiply first and divide second.

**Complexity.** $O(nk)$ steps for $n$ flowers of $k$ kinds, whatever the number asked for. The numbers grow large, though. Thirty different flowers have about $2.65 \times 10^{32}$ rows, beyond the whole numbers that JavaScript's ordinary number type holds exactly, so the JavaScript version uses `BigInt` throughout and accepts the row number in either form.

**Edge cases.** Numbers start from 1, as in a printed catalogue; 0, or a number past the end, returns nothing. An empty box has one row, the empty one, as its number 1. Taking the last number of all is a good test, because it must return the kinds in reverse alphabetical order.

**What it is for.** Skipping by size turns any search with countable branches into an indexed collection. Pick a random number from 1 to the total and you have a fair random row, with every row equally likely. Give ten workers ten equal ranges of numbers and they can share a listing without speaking to each other. The method also runs backwards: exercise 8 asks for the number of a given row.

## Problem 9: Striking the stage

In a theatre, to *strike* the set is to take it apart after the last show. Some pieces must come down before others: the lamps and the curtain hang from the frame, and the frame and the stairs stand on the floor panels. The stage manager wants every possible order of work, one piece at a time.

| Piece | Must wait for |
| --- | --- |
| lamps, curtain, stairs | nothing |
| frame | lamps, curtain |
| floor | frame, stairs |

Of the $5!=120$ orders of five pieces, 8 obey the rules.

**The slow way.** List all the orders and check each one. A better version checks each piece as it is placed. Best of all is never to consider a piece that is not ready.

**The insight.** In the problems so far, the choices at each step were known in advance: people further down the list, columns not in use. Here, taking a piece *creates* choices. When the last lamp or curtain comes down, the frame becomes available. So the state holds a number for each piece, how many others it is still waiting for. Taking a piece lowers the numbers of the pieces that waited for it. Any piece at 0 that is still standing is a choice. Chapter 11 uses the same numbers to find one order for a set of jobs; here every tie is explored.

![A tree of orders with eight leaves, all of them complete](12-stage-tree.svg)
<p align="center">Figure 6: The 34 calls for the five pieces; every branch reaches the floor</p>

Compare the tree with Figure 1. No branch stops early, for the reason met in Problem 7: whatever has been taken down so far, some standing piece is ready, unless the rules go round in a circle.

That "unless" hides a trap. Suppose the list also said that piece X waits for Y and Y waits for X. No order exists. But the search does not find that out quickly. With eight other pieces that are free to go in any order, it tries every order of the eight before giving up each time, and makes 109,601 calls to return an empty list. Two more free pieces would make it nearly ten million. The cure costs almost nothing. Before searching, take ready pieces one after another without ever going back. If that single pass takes everything down, the rules are sound and no branch can fail. If it gets stuck, there is a circle.

### Python
```python
def strike_orders(pieces, rules):
    waits = {piece: 0 for piece in pieces}
    frees = {piece: [] for piece in pieces}
    for first, second in rules:
        waits[second] += 1
        frees[first].append(second)
    orders, order = [], []

    def take(piece):
        order.append(piece)
        waits[piece] = -1  # down already
        for other in frees[piece]:
            waits[other] -= 1

    def put_back(piece):
        for other in frees[piece]:
            waits[other] += 1
        waits[piece] = 0
        order.pop()

    def strike():
        if len(order) == len(pieces):
            orders.append(order[:])
            return
        for piece in pieces:
            if waits[piece] == 0:
                take(piece)
                strike()
                put_back(piece)

    # One pass that never goes back: if it gets stuck, the rules go round in a circle.
    while (ready := next((piece for piece in pieces if waits[piece] == 0), None)) is not None:
        take(ready)
    possible = len(order) == len(pieces)
    while order:
        put_back(order[-1])
    if possible:
        strike()
    return orders
```

### JavaScript
```javascript
function strikeOrders(pieces, rules) {
  const waits = new Map(pieces.map((piece) => [piece, 0]));
  const frees = new Map(pieces.map((piece) => [piece, []]));
  for (const [first, second] of rules) {
    waits.set(second, waits.get(second) + 1);
    frees.get(first).push(second);
  }
  const orders = [];
  const order = [];
  const take = (piece) => {
    order.push(piece);
    waits.set(piece, -1); // down already
    for (const other of frees.get(piece)) waits.set(other, waits.get(other) - 1);
  };
  const putBack = (piece) => {
    for (const other of frees.get(piece)) waits.set(other, waits.get(other) + 1);
    waits.set(piece, 0);
    order.pop();
  };
  const strike = () => {
    if (order.length === pieces.length) {
      orders.push([...order]);
      return;
    }
    for (const piece of pieces) {
      if (waits.get(piece) === 0) {
        take(piece);
        strike();
        putBack(piece);
      }
    }
  };
  // One pass that never goes back: if it gets stuck, the rules go round in a circle.
  let ready = pieces.find((piece) => waits.get(piece) === 0);
  while (ready !== undefined) {
    take(ready);
    ready = pieces.find((piece) => waits.get(piece) === 0);
  }
  const possible = order.length === pieces.length;
  while (order.length > 0) putBack(order[order.length - 1]);
  if (possible) strike();
  return orders;
}
```

The undo here is more than a `pop`. Taking a piece changes several numbers, so putting it back must change them all, and the two inner functions are written side by side so that you can check them against each other. The −1 for a piece already down keeps it from being chosen again. Everything it had to wait for came down earlier, so nothing else changes that number until it is put back.

| Taken so far | lamps | curtain | stairs | frame | floor | Ready |
| --- | --- | --- | --- | --- | --- | --- |
| (nothing) | 0 | 0 | 0 | 2 | 2 | lamps, curtain, stairs |
| lamps | down | 0 | 0 | 1 | 2 | curtain, stairs |
| lamps, curtain | down | down | 0 | 0 | 2 | stairs, frame |
| lamps, curtain, stairs | down | down | down | 0 | 1 | frame |

**Complexity.** Every call leads to an answer, so with $n$ pieces there are at most $n + 1$ calls for each order listed. Each call looks at all $n$ pieces to find the ready ones. The number of orders itself ranges from 1, when each piece waits for the one before, to $n!$, when there are no rules.

**Edge cases.** No pieces give one empty order. The same rule given twice is harmless, since the count goes up twice and comes down twice. The pieces need distinct names, and every name in a rule must be in the list; the code trusts the caller on both.

**Follow-up: only the number of orders.** What remains to be done depends on *which* pieces are down and not on the order in which they came down. That is a table over sets, as in Chapter 15, with at most $2^n$ entries: 32 here, and about a million for 20 pieces.

## Problem 10: Cabins for the walking club

A walking club books a row of identical cabins with a fixed number of beds each. The club wants to see every way of dividing its walkers among cabins, where all that matters is who shares with whom. Some pairs must not share: Fay talks in her sleep, and Gus has heard enough of it.

With Fay, Gus, Hal and Ivy, two beds to a cabin, and Fay and Gus kept apart, there are 8 groupings. One is Fay with Hal and Gus with Ivy; another gives everybody a cabin to themselves.

**A plausible wrong turn.** Number the cabins 1 to 4, since four are always enough, and choose a cabin for each walker. That gives $4^4 = 256$ assignments. Forget the beds and the quarrel for a moment, and there are only 15 different groupings behind those 256: "everybody together" appears four times, once in each cabin, and "everybody alone" appears 24 times. Removing copies afterwards means putting each grouping into a standard form and keeping them all in a set. For ten walkers there would be ten thousand million assignments and 115,975 groupings.

**The insight.** The cabins have no names, so do not give them any. Take the walkers in list order. The next walker either joins a group that already exists or starts a new one, and there is only *one* way to start a new one. A group is then identified by its first member, and each grouping has exactly one path: for every walker in turn, "with the group begun by so-and-so" or "a new group".

![A tree in which each of four walkers joins an existing group or opens a new one](12-cabin-tree.svg)
<p align="center">Figure 7: Fay, Gus, Hal and Ivy by their initials, two beds to a cabin, Fay and Gus apart; the blue lines open a new cabin</p>

### Python
```python
def cabin_groupings(walkers, beds, feuds):
    enemies = {walker: set() for walker in walkers}
    for one, other in feuds:
        enemies[one].add(other)
        enemies[other].add(one)
    groupings, cabins = [], []

    def settle(i):
        if i == len(walkers):
            groupings.append([cabin[:] for cabin in cabins])
            return
        walker = walkers[i]
        for cabin in cabins:
            if len(cabin) < beds and enemies[walker].isdisjoint(cabin):
                cabin.append(walker)
                settle(i + 1)
                cabin.pop()
        if beds > 0:
            cabins.append([walker])  # one new cabin, never two to choose from
            settle(i + 1)
            cabins.pop()

    settle(0)
    return groupings
```

### JavaScript
```javascript
function cabinGroupings(walkers, beds, feuds) {
  const enemies = new Map(walkers.map((walker) => [walker, new Set()]));
  for (const [one, other] of feuds) {
    enemies.get(one).add(other);
    enemies.get(other).add(one);
  }
  const groupings = [];
  const cabins = [];
  const settle = (i) => {
    if (i === walkers.length) {
      groupings.push(cabins.map((cabin) => [...cabin]));
      return;
    }
    const walker = walkers[i];
    const existing = cabins.length;
    for (let c = 0; c < existing; c++) {
      const cabin = cabins[c];
      if (cabin.length < beds && !cabin.some((other) => enemies.get(walker).has(other))) {
        cabin.push(walker);
        settle(i + 1);
        cabin.pop();
      }
    }
    if (beds > 0) {
      cabins.push([walker]); // one new cabin, never two to choose from
      settle(i + 1);
      cabins.pop();
    }
  };
  settle(0);
  return groupings;
}
```

You have seen this rule in disguise. In the van problem, the set of tried weights stopped the search from putting a parcel into a second empty van. That was one case of the same thing: empty places are alike, so try one. Here the groups carry names of people as soon as they are not empty, so only the empty ones are alike.

One detail in the code catches people. The loop runs over `cabins` while deeper calls add to the end of that very list. It is safe only because each deeper call removes what it added before returning, so the list always has its old length when the loop looks at it again. The JavaScript version stores the length first, which makes the point visible.

**Complexity.** Without limits or quarrels, the number of groupings of $n$ people is known as a *Bell number*: 1, 2, 5, 15, 52, 203, 877 for one to seven people, and 115,975 for ten. It grows faster than $2^n$ and slower than $n!$. The calls add little to it, 142,418 for ten walkers.

**Edge cases.** With one bed to a cabin there is one grouping. No walkers also give one, the empty grouping. No beds at all give none, unless there are no walkers.

**Follow-up: as few cabins as possible.** Keep the best grouping found so far and give up whenever the current one already uses as many cabins. If beds are plentiful and only the quarrels matter, this is the problem that mathematicians call colouring a graph: cabins are colours, and quarrelling walkers must have different ones. Exercise 9 builds it. Whether two cabins are enough can be settled quickly, by a walk through the quarrels as in Chapter 11. From three upwards no fast method is known, so a search like this one, taking the most quarrelsome walkers first, is a respectable answer.

## Problem 11: Slate offcuts on a hearth

A mason has a rectangular hearth to cover and a box of slate offcuts, each made of whole squares. Every offcut must be used, with no gaps and no overlaps. Pieces may be given quarter turns, but not flipped over, because only one face is polished. List every layout.

A 3 by 4 hearth and three offcuts of four squares each, drawn at the top of Figure 8, have exactly two layouts, and one is the other turned upside down:

```text
AAAC      CCBB
ABBC      CBBA
BBCC      CAAA
```

Offcuts A and C are mirror images, which is why the ban on flipping matters. If flipping were allowed there would be 12.

**A natural first plan.** Take the offcuts one by one. For each, try every turn in every position on the hearth. This is correct, and wasteful in two ways. It happily puts the first offcut where it leaves a single square that nothing can ever cover. And with the small hearth it already tests 1,152 placements to find two layouts. On a 5 by 5 hearth with six offcuts it tests 2,169,200.

**The insight.** Change the question. Do not ask "where does this offcut go?" Ask "what covers this square?", and always about the *first bare square*, reading left to right and top to bottom. Something must cover it, so every layout lies under one of the answers. And there is very little freedom left. Everything before that square is covered already, so whichever offcut covers it must do so with its own first square in reading order. So for each unused offcut and each turn there is one position to test, not twelve.

![Three offcuts, and four stages of covering a hearth of three rows and four columns](12-hearth-steps.svg)
<p align="center">Figure 8: At each step only the ringed square is asked about; once A is in the corner, C fits in one way and B closes the gap</p>

The question also exposes trouble at once. If a bare square is hemmed in, the search meets it as soon as it becomes the first bare square, and every offcut fails there.

### Python
```python
def quarter_turns(piece):
    cells = [(r, c) for r, line in enumerate(piece) for c, mark in enumerate(line) if mark == "#"]
    shapes = []
    for _ in range(4):
        cells = sorted((c, -r) for r, c in cells)
        top, left = cells[0]  # the first square in reading order
        shape = [(r - top, c - left) for r, c in cells]
        if shape not in shapes:
            shapes.append(shape)
    return shapes


def hearth_layouts(rows, cols, pieces):
    shapes = [quarter_turns(piece) for piece in pieces]
    if sum(len(turns[0]) for turns in shapes) != rows * cols:
        return []
    hearth = [[None] * cols for _ in range(rows)]
    used = [False] * len(pieces)
    layouts = []

    def fits(shape, r, c):
        return all(0 <= r + dr < rows and 0 <= c + dc < cols and hearth[r + dr][c + dc] is None for dr, dc in shape)

    def paint(shape, r, c, mark):
        for dr, dc in shape:
            hearth[r + dr][c + dc] = mark

    def lay(square):
        while square < rows * cols and hearth[square // cols][square % cols] is not None:
            square += 1
        if square == rows * cols:
            layouts.append(["".join(line) for line in hearth])
            return
        r, c = divmod(square, cols)
        for p, turns in enumerate(shapes):
            if used[p]:
                continue
            used[p] = True
            for shape in turns:
                if fits(shape, r, c):
                    paint(shape, r, c, "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[p])
                    lay(square + 1)
                    paint(shape, r, c, None)
            used[p] = False

    lay(0)
    return layouts
```

### JavaScript
```javascript
function quarterTurns(piece) {
  let cells = [];
  piece.forEach((line, r) => [...line].forEach((mark, c) => {
    if (mark === "#") cells.push([r, c]);
  }));
  const shapes = new Map();
  for (let turn = 0; turn < 4; turn++) {
    cells = cells.map(([r, c]) => [c, -r]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const [top, left] = cells[0]; // the first square in reading order
    const shape = cells.map(([r, c]) => [r - top, c - left]);
    shapes.set(JSON.stringify(shape), shape);
  }
  return [...shapes.values()];
}

function hearthLayouts(rows, cols, pieces) {
  const shapes = pieces.map(quarterTurns);
  if (shapes.reduce((sum, turns) => sum + turns[0].length, 0) !== rows * cols) return [];
  const hearth = Array.from({ length: rows }, () => new Array(cols).fill(null));
  const used = new Array(pieces.length).fill(false);
  const layouts = [];
  const fits = (shape, r, c) =>
    shape.every(([dr, dc]) => r + dr >= 0 && r + dr < rows && c + dc >= 0 && c + dc < cols && hearth[r + dr][c + dc] === null);
  const paint = (shape, r, c, mark) => {
    for (const [dr, dc] of shape) hearth[r + dr][c + dc] = mark;
  };
  const lay = (from) => {
    let square = from;
    while (square < rows * cols && hearth[Math.floor(square / cols)][square % cols] !== null) square++;
    if (square === rows * cols) {
      layouts.push(hearth.map((line) => line.join("")));
      return;
    }
    const r = Math.floor(square / cols);
    const c = square % cols;
    shapes.forEach((turns, p) => {
      if (used[p]) return;
      used[p] = true;
      for (const shape of turns) {
        if (fits(shape, r, c)) {
          paint(shape, r, c, "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[p]);
          lay(square + 1);
          paint(shape, r, c, null);
        }
      }
      used[p] = false;
    });
  };
  lay(0);
  return layouts;
}
```

`quarter_turns` prepares each offcut: turn it, sort its squares into reading order, and measure them all from the first. A quarter turn sends row $r$, column $c$ to row $c$, column $-r$. The negative columns do not matter, because only distances from the first square are kept.

The line that drops repeated shapes is easy to leave out and hard to miss when it is gone. A 2 by 2 block looks the same after every turn. Kept four times, it would make the search list each layout four times over, and a longer list of wrong answers looks very much like success. Count the turns by hand once: an L has 4, a straight piece 2, a block 1. The Z-shaped offcut B has 2.

| Hearth | Offcuts | Layouts | Placements tested, offcut by offcut | Placements tested, square by square |
| --- | --- | --- | --- | --- |
| 3 by 4 | 3 | 2 | 1,152 | 90 |
| 4 by 5 | 5 | 12 | 194,160 | 2,276 |
| 5 by 5 | 6 | 16 | 2,169,200 | 7,613 |

**Complexity.** Exponential in the number of offcuts in the worst case. What the change of question buys is a smaller base: at most (unused offcuts) × 4 options at each step, in place of that number times the area of the hearth.

**Edge cases.** The areas are added up first, and a mismatch returns an empty list without a search. An offcut must have at least one square, and there are letters for 26 of them. Two identical offcuts give each layout twice, with their letters exchanged. If you do not want that, use Problem 2's idea at each square: do not try an unused offcut if an earlier unused one has the same shape.

**Where else it helps.** Any problem in which every place must be covered exactly once can be turned round like this. Dividing volunteers among club teams so that each belongs to exactly one is the same search: pick a volunteer who is not yet covered, and ask which of the possible teams contains them.

## Problem 12: The levers in the old greenhouse

A Victorian greenhouse has roof vents in a grid, each with its own lever. Over the years the chains have tangled, so that pulling a lever now flips its own vent *and* the vents directly above, below, left and right of it: open ones close and closed ones open. Rain is coming. What is the smallest number of pulls that closes every vent, and which levers are they?

```text
o..o        xx..
....        x.xx
.o.o        .x..
vents       levers to pull: 6
```

**Two facts about levers.** Pulling the same lever twice puts everything back, so no lever needs more than one pull. And the order does not matter, because each vent only counts how many times it was flipped. So a plan is a *set* of levers. For this grid there are $2^{12} = 4{,}096$ sets, and for a 5 by 5 grid 33,554,432.

**The insight.** Most of those choices are not choices. Decide which levers to pull in the first row, any way you like. Now look at a vent in the first row that is still open. Which levers could close it? Its own, and its two neighbours in the row, are all settled. The only lever left that touches it is the one straight below. So that lever *must* be pulled, and under each closed vent the lever must *not* be. The first row decides the second. In the same way the second decides the third, and so on to the last row. When the last row has been settled there is nothing below to help. Either its vents are all closed, and we have a plan, or this choice for the first row was wrong.

So the search has $2^{cols}$ branches at the top and no branches at all below: 32 trials for the 5 by 5 grid, about a million times fewer than the number of sets.

![The grid of vents at the start and after each row of levers](12-lever-rows.svg)
<p align="center">Figure 9: The first row is chosen freely; each later row repairs the vents above it</p>

Rows of open vents and rows of pulled levers are kept as whole numbers, one bit for each column, as in Chapter 15. Shifting the row of pulls left and right by one place gives the neighbours, and exclusive or does the flipping.

### Python
```python
def fewest_pulls(vents):
    cols = len(vents[0]) if vents else 0
    full = (1 << cols) - 1
    open_vents = [sum(1 << c for c in range(cols) if line[c] == "o") for line in vents]
    best = None
    for first in range(1 << cols):
        pulls, above, pull = [], 0, first
        for row in open_vents:
            still_open = row ^ above ^ pull ^ (pull << 1 & full) ^ (pull >> 1)
            pulls.append(pull)
            above, pull = pull, still_open  # only the lever below can close these
        if pull == 0:
            count = sum(bits.bit_count() for bits in pulls)
            if best is None or count < best[0]:
                best = (count, pulls)
    if best is None:
        return None
    return ["".join("x" if bits >> c & 1 else "." for c in range(cols)) for bits in best[1]]
```

### JavaScript
```javascript
function fewestPulls(vents) {
  const cols = vents.length > 0 ? vents[0].length : 0;
  const full = (1 << cols) - 1;
  const openVents = vents.map((line) => [...line].reduce((bits, mark, c) => (mark === "o" ? bits | (1 << c) : bits), 0));
  const countBits = (bits) => (bits === 0 ? 0 : 1 + countBits(bits & (bits - 1)));
  let best = null;
  for (let first = 0; first < 1 << cols; first++) {
    const pulls = [];
    let above = 0;
    let pull = first;
    for (const row of openVents) {
      const stillOpen = row ^ above ^ pull ^ ((pull << 1) & full) ^ (pull >> 1);
      pulls.push(pull);
      above = pull;
      pull = stillOpen; // only the lever below can close these
    }
    if (pull === 0) {
      const count = pulls.reduce((sum, bits) => sum + countBits(bits), 0);
      if (best === null || count < best.count) best = { count, pulls };
    }
  }
  if (best === null) return null;
  return best.pulls.map((bits) => Array.from({ length: cols }, (_, c) => ((bits >> c) & 1 ? "x" : ".")).join(""));
}
```

**Complexity.** $O(2^{cols} \times rows)$ with bit operations. If the greenhouse is 6 vents deep and 20 long, turn the grid on its side first, so that the short side is the first row: 64 trials and not a million.

**Is there always a plan?** No, and the search can say why. Call a set of pulls *quiet* if it changes nothing at all. Adding a quiet set to a plan gives another plan. Run the search on a grid with every vent already closed and count the plans it meets: for 5 by 5 there are 4, including doing nothing. So the 33,554,432 sets of pulls produce only a quarter as many different patterns, and three patterns in four cannot be closed. On a 4 by 4 grid there are 16 quiet sets, and only one pattern in 16 can be closed. The 3 by 4 grid has no quiet set except the empty one, so every pattern there has exactly one plan, and "smallest" has nothing to choose between.

**Edge cases.** A single vent takes one pull. Two vents side by side with only one of them open cannot be closed, since either lever flips both; the function returns nothing. A grid with no rows returns an empty plan.

**The wider lesson.** Before writing a search, go through the choices and strike out those that follow from the others. If a table must have given row totals, the last number in each row is arithmetic and not a choice. If a team needs a driver and only one person can drive, that place is filled. Programs that solve large puzzles and timetables do this again after every choice, and call it *propagation*.

## Problem 13: The seed trial

A seed library tests 5 varieties of bean in a square of 25 beds. One side of the plot is damper and one end is shadier. To be fair to every variety, each must appear once in every row and once in every column. Agricultural trials have been laid out like this, in *Latin squares*, since R. A. Fisher recommended them at Rothamsted in the 1920s.

Some beds were planted last week by a volunteer who did not write down the plan. Can the rest be filled in, and is there only one way?

```text
. . . . .
. . . 4 2
. 5 1 3 .
4 1 . . .
. . . . 5
```

**The slow way.** Go through the empty beds in reading order and try every variety that is not already in the bed's row or column. For these 17 empty beds that takes 191 calls to find the layout and make sure that there is no other.

**The insight.** Reading order is an accident. The beds can be filled in *any* order, and the search may choose the next one afresh at every step. Choose the bed with the fewest varieties still possible. If some bed has none, the current branch is dead, and you find out now and not twelve levels later. If some bed has exactly one, planting it is not a guess at all, and it may leave a neighbour with only one. Only when every bed has two or more does the search branch, and then it branches as little as it can.

![Two plots of five by five beds: the options for each empty bed, and the finished layout](12-seed-options.svg)
<p align="center">Figure 10: Left, what the rows and columns still allow; the four shaded beds have only one option</p>

With this rule the example takes 18 calls, one for each empty bed and one to record the layout. No call was wasted: at every step some bed had a single option.

### Python
```python
def trial_layouts(plot, limit=2):
    n = len(plot)
    beds = [list(row) for row in plot]
    row_needs = [set(range(1, n + 1)) for _ in range(n)]
    col_needs = [set(range(1, n + 1)) for _ in range(n)]
    empty = []
    for r in range(n):
        for c in range(n):
            variety = beds[r][c]
            if variety == 0:
                empty.append((r, c))
            elif variety in row_needs[r] and variety in col_needs[c]:
                row_needs[r].remove(variety)
                col_needs[c].remove(variety)
            else:
                return []  # the beds already planted break the rule
    layouts = []

    def plant():
        if not empty:
            layouts.append([row[:] for row in beds])
            return
        pick = min(range(len(empty)), key=lambda i: len(row_needs[empty[i][0]] & col_needs[empty[i][1]]))
        r, c = empty[pick]
        empty[pick] = empty[-1]
        empty.pop()
        for variety in sorted(row_needs[r] & col_needs[c]):
            beds[r][c] = variety
            row_needs[r].remove(variety)
            col_needs[c].remove(variety)
            plant()
            row_needs[r].add(variety)
            col_needs[c].add(variety)
            if len(layouts) >= limit:
                break
        beds[r][c] = 0
        empty.append((r, c))
        empty[pick], empty[-1] = empty[-1], empty[pick]

    if limit > 0:
        plant()
    return layouts
```

### JavaScript
```javascript
function trialLayouts(plot, limit = 2) {
  const n = plot.length;
  const beds = plot.map((row) => [...row]);
  const everyVariety = () => new Set(Array.from({ length: n }, (_, i) => i + 1));
  const rowNeeds = Array.from({ length: n }, everyVariety);
  const colNeeds = Array.from({ length: n }, everyVariety);
  const empty = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const variety = beds[r][c];
      if (variety === 0) {
        empty.push([r, c]);
      } else if (rowNeeds[r].has(variety) && colNeeds[c].has(variety)) {
        rowNeeds[r].delete(variety);
        colNeeds[c].delete(variety);
      } else {
        return []; // the beds already planted break the rule
      }
    }
  }
  const layouts = [];
  const optionsFor = ([r, c]) => [...rowNeeds[r]].filter((variety) => colNeeds[c].has(variety)).sort((a, b) => a - b);
  const plant = () => {
    if (empty.length === 0) {
      layouts.push(beds.map((row) => [...row]));
      return;
    }
    let pick = 0;
    let options = optionsFor(empty[0]);
    for (let i = 1; i < empty.length; i++) {
      const here = optionsFor(empty[i]);
      if (here.length < options.length) [pick, options] = [i, here];
    }
    const bed = empty[pick];
    const [r, c] = bed;
    empty[pick] = empty[empty.length - 1];
    empty.pop();
    for (const variety of options) {
      beds[r][c] = variety;
      rowNeeds[r].delete(variety);
      colNeeds[c].delete(variety);
      plant();
      rowNeeds[r].add(variety);
      colNeeds[c].add(variety);
      if (layouts.length >= limit) break;
    }
    beds[r][c] = 0;
    empty.push(bed);
    [empty[pick], empty[empty.length - 1]] = [empty[empty.length - 1], empty[pick]];
  };
  if (limit > 0) plant();
  return layouts;
}
```

This is the rule behind the heaviest parcel of Problem 6, taken a step further. There the order was fixed once, before the search. Here it depends on what has been planted, and the second choice in one branch may be a different bed from the second choice in the next.

The undo has a small trick. To remove a bed from the middle of the `empty` list without shifting the rest, the code moves the last bed into its place and shortens the list. Undoing means doing the same two steps backwards, so that the list ends up in exactly the order it started with. If the order were lost, nothing would be missed, but the search would no longer be the one you reasoned about, and a bug would be harder to repeat.

**Only one?** The function stops after `limit` layouts, 2 by default. To ask whether a layout is unique you do not need them all: finding a second one is enough to say no. An empty result means that the volunteer made a mistake.

**What it saves.** The gain is small on small plots and dramatic on some large ones. On one 9 by 9 plot with 24 beds planted, made by a program for this chapter, finding two layouts took 91,188 calls in reading order and 155 with the fewest options first. On two other plots of the same size it was 570 against 75, and 167 against 74. Expect a spread like this. Reading order is sometimes lucky, and a search that depends on luck is hard to put a time limit on.

**Complexity.** Exponential in the worst case, and deciding whether a partly filled square of this kind can be completed is known to be NP-complete. Each call here looks at every empty bed, which costs $O(n^3)$ for an $n$ by $n$ plot. Calls became dearer so that there could be far fewer of them. The next problem looks at that bargain more closely.

**Edge cases.** An empty plot of size 0 has one layout, with nothing in it. A fully planted plot returns itself if it obeys the rule. If the same variety already stands twice in a row or column, the function returns nothing before searching. Numbers outside 1 to $n$ are rejected in the same way.

**The same shape elsewhere.** Add a third set for each block of a grid and you have the number puzzle printed in newspapers. Replace beds by lessons, and varieties by times of day, and you have a small school timetable.

## Problem 14: Varnishing the ballroom

A ballroom floor is to be varnished one square metre at a time. The varnisher begins on a given square and moves up, down, left or right. Nobody can step on wet varnish, so she covers every square exactly once, and the last must be the one by the door. Pillars stand on some squares. How many routes are there?

For an empty 5 by 5 floor, starting in one corner with the door in the opposite one, there are 104.

**The slow way.** This is the grid search from the exercises: mark the square, try the four neighbours, unmark it. It makes 90,111 calls for the 104 routes. Most of them are spent on floors that were lost long before. As soon as the wet squares divide the dry ones into two parts, no route can cover both, but the plain search wanders about in one part until it is full.

![Two half-finished routes on a five by five floor; the first has cut the dry squares into two parts](12-varnish-cut.svg)
<p align="center">Figure 11: The route on the left is already lost with 18 squares to go; the one on the right is not</p>

**The insight.** After each step, look ahead. Starting from the varnisher's square, walk over the dry squares as in Chapter 11 and count how many can be reached. If any dry square is out of reach, give up.

### Python
```python
def varnish_routes(floor, look_ahead=True):
    dry = {(r, c) for r, line in enumerate(floor) for c, mark in enumerate(line) if mark != "#"}
    start = next(cell for cell in dry if floor[cell[0]][cell[1]] == "S")
    door = next(cell for cell in dry if floor[cell[0]][cell[1]] == "D")
    routes = calls = 0

    def beside(cell):
        r, c = cell
        return [near for near in ((r - 1, c), (r, c + 1), (r + 1, c), (r, c - 1)) if near in dry]

    def cut_off(here):
        reached, waiting = {here}, [here]
        while waiting:
            for near in beside(waiting.pop()):
                if near not in reached:
                    reached.add(near)
                    waiting.append(near)
        return len(reached) <= len(dry)  # here itself is no longer dry

    def step(here):
        nonlocal routes, calls
        calls += 1
        dry.remove(here)
        if here == door:
            routes += not dry
        elif not (look_ahead and cut_off(here)):
            for near in beside(here):
                step(near)
        dry.add(here)

    step(start)
    return [routes, calls]
```

### JavaScript
```javascript
function varnishRoutes(floor, lookAhead = true) {
  const wide = floor[0].length + 1; // one spare column, so that stepping off the right edge is never dry
  const dry = new Set();
  let start = 0;
  let door = 0;
  floor.forEach((line, r) => [...line].forEach((mark, c) => {
    if (mark !== "#") dry.add(r * wide + c);
    if (mark === "S") start = r * wide + c;
    if (mark === "D") door = r * wide + c;
  }));
  let routes = 0;
  let calls = 0;
  const beside = (cell) => [cell - wide, cell + 1, cell + wide, cell - 1].filter((near) => dry.has(near));
  const cutOff = (here) => {
    const reached = new Set([here]);
    const waiting = [here];
    while (waiting.length > 0) {
      for (const near of beside(waiting.pop())) {
        if (!reached.has(near)) {
          reached.add(near);
          waiting.push(near);
        }
      }
    }
    return reached.size <= dry.size; // here itself is no longer dry
  };
  const step = (here) => {
    calls++;
    dry.delete(here);
    if (here === door) {
      if (dry.size === 0) routes++;
    } else if (!(lookAhead && cutOff(here))) {
      for (const near of beside(here)) step(near);
    }
    dry.add(here);
  };
  step(start);
  return [routes, calls];
}
```

**Is it worth it?** The look ahead cuts the calls sharply, but every call now walks over the whole floor. To compare fairly, count the work and not the calls: how often either version asks for the neighbours of a square.

| Floor | Routes | Calls, plain | Calls, looking ahead | Neighbour lists, plain | Neighbour lists, looking ahead |
| --- | --- | --- | --- | --- | --- |
| 5 by 5 | 104 | 90,111 | 11,179 | 81,599 | 96,260 |
| 6 rows of 5 | 378 | 974,289 | 56,285 | 894,905 | 549,568 |
| 6 by 6 | 1,770 | 18,454,290 | 348,985 | 17,207,440 | 3,882,989 |

On the 5 by 5 floor there are eight times fewer calls and slightly *more* work. On the 6 by 6 floor the calls fall by a factor of 53 and the work by a factor of 4. Dead branches grow exponentially with the size of the floor, while the cost of a look grows only with its area, so looking ahead must win in the end. Where the lines cross has to be measured.

There are ways to look less often. The floor can only be cut when the varnisher has just come up against a wall, a pillar or a wet square, if only corner to corner, so the walk can be skipped after a step into the open. Another cheap test is to look for a dry square, other than the door, with only one way in or out: it can be entered and never left.

**An argument that needs no search.** Take a 5 by 5 floor with a pillar in the middle, a start in the top left corner and the door in the bottom left. The plain search makes 19,891 calls and finds no route. Now colour the squares like a chessboard, with the start dark. Every step changes the colour. There are 24 squares to cover, so the route has the pattern dark, light, dark, light, and its 24th square is light. The door is on a dark square, so no route exists. One look at the colours replaces the whole search.

The same argument settles the 4 by 4 floor from corner to opposite corner, and any floor where the dark and light squares differ by more than one. When a search comes back empty after a long time, ask whether something is being counted that every step must change in the same way.

**Complexity.** Up to $3^{squares}$ steps in the worst case, times the area for the look ahead. **Edge cases.** The floor needs one `S` and one `D` on different squares, and the listing assumes that they are there. A door next to the start works, since the search does not stop at the door unless it steps on it, and stepping on it early counts for nothing.

## Problem 15: Packing the sledge

So far every legal answer was as good as any other. Now the question is which answer is *best*.

An expedition packs one sledge with a weight limit. Each item has a weight and a score for how useful it would be. An item goes in whole or stays behind. Which items give the highest total score?

| Item | Weight | Worth | Worth per kilogram |
| --- | --- | --- | --- |
| A, tent | 8 kg | 40 | 5.0 |
| B, stove | 6 kg | 27 | 4.5 |
| C, sleeping bags | 7 kg | 28 | 4.0 |
| D, rope | 4 kg | 16 | 4.0 |

The limit is 15 kilograms. Taking the best worth per kilogram first gives A and B, 14 kilograms, worth 67, with a kilogram to spare. The best is A and C, exactly 15 kilograms, worth 68.

Chapter 13 solves a problem of this shape with a table that has a column for every possible weight. That works when weights are small whole numbers. Here the expedition weighs to the gram. For 40 items and a limit of 95,174 grams the table would have 3.8 million cells, which is workable, but each further digit of accuracy makes it ten times larger. A search does not care how fine the scale is.

**The first idea.** Take or leave each item, and remember the best total so far. That is $2^n$ branches. To cut a branch, you need to know that nothing in it can beat the best so far. So ask of each partial packing: *how much could it possibly reach?* If the most hopeful answer is no better than what you already have, leave. This is called *branch and bound*.

**Two ways to be hopeful.** The simplest is to pretend that everything still undecided will fit, and add it all. That is never too low, so it is safe, but early in the search it says very little.

A better one comes from Chapter 14. There, a spice bag was filled by weight with the dearest spice first, and any fraction of a packet could be used. That problem is easy, and its answer is always at least as high as the answer without fractions, because every whole-item packing is also allowed there. So let the sledge take a *slice* of the first item that does not fit. For the sledge with A and B packed, one kilogram is free, and a one-kilogram slice of C is worth 4, so the hope is 71.

The general rule deserves remembering: *an optimistic estimate is the exact answer to an easier question*. Drop a rule from the problem, solve what remains, and you have a bound.

![A search tree of nine nodes, each with its worth so far and the most it could reach](12-sledge-tree.svg)
<p align="center">Figure 12: The nine calls for the example, in order; once 68 is found, two branches with less hope are dropped at once</p>

Follow the figure. Node 3 has found the greedy answer, 67, and its hope is 71, so it is worth looking further. Nodes 4 and 5 find that nothing more fits. Node 6 goes back and leaves B behind; its hope is 68, just enough to continue, and node 7 finds 68. After that, node 9 dismisses *every* packing without the tent in a single step, because a sledge without A can hope for only 63.

### Python
```python
def best_sledge(weights, values, limit):
    def worth_per_gram(i):
        return values[i] / weights[i] if weights[i] else float("inf")

    order = sorted(range(len(weights)), key=worth_per_gram, reverse=True)
    best_value, best_items = 0, []
    packed = []

    def optimistic(i, room, value):
        while i < len(order) and weights[order[i]] <= room:
            room -= weights[order[i]]
            value += values[order[i]]
            i += 1
        if i < len(order):
            value += values[order[i]] * room // weights[order[i]]  # a slice of the next one
        return value

    def pack(i, room, value):
        nonlocal best_value, best_items
        if value > best_value:
            best_value, best_items = value, sorted(packed)
        if i == len(order) or optimistic(i, room, value) <= best_value:
            return
        item = order[i]
        if weights[item] <= room:
            packed.append(item)
            pack(i + 1, room - weights[item], value + values[item])
            packed.pop()
        pack(i + 1, room, value)

    pack(0, limit, 0)
    return [best_value, best_items]
```

### JavaScript
```javascript
function bestSledge(weights, values, limit) {
  const worthPerGram = (i) => (weights[i] > 0 ? values[i] / weights[i] : Infinity);
  const order = weights.map((_, i) => i).sort((a, b) => (worthPerGram(a) === worthPerGram(b) ? a - b : worthPerGram(b) - worthPerGram(a)));
  let bestValue = 0;
  let bestItems = [];
  const packed = [];
  const optimistic = (from, space, soFar) => {
    let [i, room, value] = [from, space, soFar];
    while (i < order.length && weights[order[i]] <= room) {
      room -= weights[order[i]];
      value += values[order[i]];
      i++;
    }
    if (i < order.length) value += Math.floor((values[order[i]] * room) / weights[order[i]]); // a slice of the next one
    return value;
  };
  const pack = (i, room, value) => {
    if (value > bestValue) {
      bestValue = value;
      bestItems = [...packed].sort((a, b) => a - b);
    }
    if (i === order.length || optimistic(i, room, value) <= bestValue) return;
    const item = order[i];
    if (weights[item] <= room) {
      packed.push(item);
      pack(i + 1, room - weights[item], value + values[item]);
      packed.pop();
    }
    pack(i + 1, room, value);
  };
  pack(0, limit, 0);
  return [bestValue, bestItems];
}
```

Two choices of order make the bound bite sooner. Items are sorted by worth per kilogram, which the estimate needs anyway. And "take it" is tried before "leave it", so the first complete packing the search meets is the greedy one. A good answer found early makes every later comparison stricter.

How much does the better estimate buy? Here are six random packings, made by a program with weights from 200 to 9,000 grams, worth roughly in line with weight, and a limit of half the total.

| Items | Calls, no bound | Calls, "everything fits" | Calls, "a slice of the next" |
| --- | --- | --- | --- |
| 10 | 1,142 | 182 | 82 |
| 15 | 34,977 | 1,198 | 146 |
| 20 | 1,124,809 | 45,428 | 40 |
| 25 | not run | not run | 112 |
| 30 | not run | not run | 246 |
| 40 | not run | not run | 295 |

Both estimates are safe and both give the right answer. The second is closer to the truth, and that is worth a factor of a thousand at 20 items.

**Why it is right.** A branch is dropped only if its estimate is no higher than the best found. The estimate is never below the branch's true best, so nothing in the branch could have improved the answer. If the estimate were ever too low, even by 1 in a single case, the search could throw away the winner and give no sign of it. That is the first thing to test in any program of this kind: on small inputs, compare the estimate at every node with the true best below it.

**Complexity.** Still $O(2^n)$ calls at worst, and there are awkward inputs that come close, such as many items whose weights and scores are nearly in proportion. Each call may scan the remaining items for its estimate, $O(n)$.

**Edge cases.** No items, or a limit of 0, give a score of 0 and an empty list, except that items weighing nothing are always taken. The estimate is rounded down to a whole number, which is allowed because all scores are whole: a hope of 68.9 cannot become 69. Scores must not be negative, or the hopeful filling would no longer be hopeful.

## Problem 16: Two heirs and thirty lots

A house is cleared, and its contents are valued as separate lots. Two heirs are to share them so that the totals are as close as possible. Return the smallest possible difference and one share that achieves it.

With lots valued at 85, 40, 30, 25, 60 and 75, the total is 315. One heir can take 40, 30, 25 and 60, which is 155, and the other gets 160. The difference is 5, and it cannot be less: every lot is a multiple of 5, and 315 is an odd number of fives.

**What pruning cannot do here.** A share can be anything from nothing to everything, and there is no rule for a partial share to break. The sledge's bound helps, but when the best difference is tiny, nearly every branch stays hopeful until its last few lots. With 30 lots there are $2^{30} = 1{,}073{,}741{,}824$ shares. A table over sums, as in Chapter 13, has a cell for each possible total, and with valuations to the penny there may be millions of cells for each lot.

**The insight.** Split the *lots* into two halves of 15 and list what each half can do by itself. A half has only $2^{15} = 32{,}768$ shares. Every share of the whole is one share of the left half together with one share of the right half. So list 65,536 sums and then find the best pair, one from each list. This is known as *meet in the middle*.

Finding the pair is a problem from Chapter 1. We want the largest left sum plus right sum that does not exceed half of the total. Sort both lists, start with the smallest left sum and the largest right sum, and walk: while the pair is too large, move down the right list; then note the pair and move up the left list.

![A grid of left sums against right sums with a staircase path along the boundary of half the total](12-two-halves.svg)
<p align="center">Figure 13: The walk examines 15 of the 64 pairs; pairs to the right of its path are too large, and pairs to the left are smaller than one already noted</p>

Why look only for sums up to half? In any division one heir has at most half. Making that share as large as possible makes the difference as small as possible.

### Python
```python
def share_sums(values):
    sums = [(0, 0)]
    for i, value in enumerate(values):
        sums += [(total + value, chosen | 1 << i) for total, chosen in sums]
    return sorted(sums)


def fairest_split(values):
    middle = len(values) // 2
    left, right = share_sums(values[:middle]), share_sums(values[middle:])
    total = sum(values)
    best_sum, best_pair = None, None
    j = len(right) - 1
    for left_sum, left_chosen in left:
        while j >= 0 and 2 * (left_sum + right[j][0]) > total:
            j -= 1
        if j < 0:
            break
        if best_sum is None or left_sum + right[j][0] > best_sum:
            best_sum, best_pair = left_sum + right[j][0], (left_chosen, right[j][1])
    chosen = best_pair[0] | best_pair[1] << middle
    return [total - 2 * best_sum, [i for i in range(len(values)) if chosen >> i & 1]]
```

### JavaScript
```javascript
function shareSums(values) {
  const sums = [[0, 0]];
  values.forEach((value, i) => {
    const before = sums.length;
    for (let s = 0; s < before; s++) sums.push([sums[s][0] + value, sums[s][1] | (1 << i)]);
  });
  return sums.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

function fairestSplit(values) {
  const middle = Math.floor(values.length / 2);
  const left = shareSums(values.slice(0, middle));
  const right = shareSums(values.slice(middle));
  const total = values.reduce((sum, value) => sum + value, 0);
  let bestSum = null;
  let bestPair = null;
  let j = right.length - 1;
  for (const [leftSum, leftChosen] of left) {
    while (j >= 0 && 2 * (leftSum + right[j][0]) > total) j--;
    if (j < 0) break;
    if (bestSum === null || leftSum + right[j][0] > bestSum) {
      bestSum = leftSum + right[j][0];
      bestPair = [leftChosen, right[j][1]];
    }
  }
  const taken = (i) => (i < middle ? (bestPair[0] >> i) & 1 : (bestPair[1] >> (i - middle)) & 1);
  return [total - 2 * bestSum, values.map((_, i) => i).filter(taken)];
}
```

Each sum carries a whole number whose bits say which lots are in it, so the share can be read back at the end.

On 30 lots invented for this test, valued to the penny and worth 115,748.68 pounds together, the function found an exactly even division, in about a tenth of a second on one laptop. That should not be surprising. There are over a thousand million shares and only about twelve million possible totals, so many shares must have the same total. Giving each lot in turn to whichever heir has less, dearest first, left a difference of 175.96 pounds.

**Complexity.** Building and sorting the lists costs $O(2^{n/2} \cdot n)$ time, and they take $O(2^{n/2})$ space. The square root is the whole gain: 40 lots need two lists of about a million sums, and 60 lots would need two of a thousand million, which is where this method stops. The price is memory. Plain backtracking needs next to none.

**Edge cases.** With no lots the difference is 0, and with one lot it is that lot's value. The value of a lot may be 0. The JavaScript version keeps each half's choice in one 32-bit number, so it can take up to 60 lots, far beyond what fits in memory.

**When does it apply?** You need two things: the choices must split into halves that do not interfere with each other, and there must be a quick way to find a matching partner. The queens problem fails the first test, because queens in the top half attack squares in the bottom half. Weighing with weights on both pans passes both tests, and is exercise 13.

## Problem 17: The turntable at the end of the line

A miniature railway has a long turntable at the end of its yard. The driver can roll the front $k$ wagons of a train onto it, for any $k$, turn them round as a block, and couple them up again. The wagons are numbered and must leave in the order 1, 2, 3 and so on, from the front. What is the shortest list of turns?

For the train 2, 5, 1, 4, 3 the answer has five turns: 2, 3, 5, 3, 5.

**The slow way.** This asks for the fewest moves from one position to another, which is what breadth-first search is for (Chapter 11). A position is an order of the wagons. For 10 wagons there are 3,628,800 of them, and breadth-first search has to remember every one it has seen. For 30 wagons there are about $2.65 \times 10^{32}$.

Backtracking remembers only the path it is on. Its trouble is the opposite one: nothing stops it from turning wagons for ever.

**Two insights.** First, give the search a limit. Look for an answer with at most `allowed` turns. If there is none, allow one more and start again. The first answer found is then a shortest one, because every smaller limit has been tried in full. It feels wasteful to start from the beginning each time, but each extra turn multiplies the size of the tree, so all the earlier rounds together usually cost less than the last one. This is called *iterative deepening*.

Second, know when a limit cannot be met. Look at neighbouring wagons, and count the buffer stop at the end as wagon $n + 1$. Call it a *gap* when two neighbours do not have consecutive numbers. The finished train has no gaps. And a turn changes only one place in the train, the place just behind the turned block; all other neighbours are still neighbours. So a turn closes one gap at most. If there are more gaps than turns left, give up.

The train 2, 5, 1, 4, 3 has four gaps. Only 4 and 3 are proper neighbours. So the search begins with a limit of four turns, not zero, and finds after 4 calls that four are not enough. With a limit of five it succeeds in 7 more.

![Six rows of five numbered wagons, showing the train after each turn, with gaps marked](12-turntable-steps.svg)
<p align="center">Figure 14: Blue wagons are about to be turned, and upright bars mark the gaps; the third turn closes no gap, which is why four turns were not enough</p>

### Python
```python
def turntable_moves(train):
    n = len(train)
    cars = [0] * n + [n]  # the buffer stop counts as wagon n
    for place, i in enumerate(sorted(range(n), key=lambda i: train[i])):
        cars[i] = place
    turns = []

    def gap(one, other):
        return abs(one - other) != 1

    def search(gaps, left):
        if gaps == 0:
            return True
        for k in range(2, n + 1):
            after = gaps - gap(cars[k - 1], cars[k]) + gap(cars[0], cars[k])
            if after > left - 1:
                continue  # each turn closes one gap at most
            cars[:k] = cars[:k][::-1]
            turns.append(k)
            if search(after, left - 1):
                return True
            turns.pop()
            cars[:k] = cars[:k][::-1]
        return False

    gaps = sum(gap(cars[i], cars[i + 1]) for i in range(n))
    allowed = gaps
    while not search(gaps, allowed):
        allowed += 1
    return turns
```

### JavaScript
```javascript
function turntableMoves(train) {
  const n = train.length;
  const cars = new Array(n + 1).fill(n); // the buffer stop counts as wagon n
  const places = train.map((_, i) => i).sort((a, b) => train[a] - train[b] || a - b);
  places.forEach((i, place) => {
    cars[i] = place;
  });
  const turns = [];
  const gap = (one, other) => (Math.abs(one - other) !== 1 ? 1 : 0);
  const turnFront = (k) => {
    for (let i = 0, j = k - 1; i < j; i++, j--) [cars[i], cars[j]] = [cars[j], cars[i]];
  };
  const search = (gaps, left) => {
    if (gaps === 0) return true;
    for (let k = 2; k <= n; k++) {
      const after = gaps - gap(cars[k - 1], cars[k]) + gap(cars[0], cars[k]);
      if (after > left - 1) continue; // each turn closes one gap at most
      turnFront(k);
      turns.push(k);
      if (search(after, left - 1)) return true;
      turns.pop();
      turnFront(k);
    }
    return false;
  };
  let gaps = 0;
  for (let i = 0; i < n; i++) gaps += gap(cars[i], cars[i + 1]);
  let allowed = gaps;
  while (!search(gaps, allowed)) allowed++;
  return turns;
}
```

The number of gaps is kept up to date and not counted again. Turning the front `k` wagons removes the pair at places `k - 1` and `k`, and creates a new pair from the old front wagon and the wagon at place `k`. Two comparisons replace a walk along the train.

| Wagons | Orders | Calls, four shuffled trains |
| --- | --- | --- |
| 10 | 3,628,800 | 10, 22, 25, 12 |
| 20 | about $2.4 \times 10^{18}$ | 208, 106, 678, 76 |
| 30 | about $2.65 \times 10^{32}$ | 2,986, 14,321, 11,593, 3,487 |

The numbers are small because the bound is very nearly exact: for each of these trains the shortest list was either as long as the number of gaps or one longer. When a bound is loose the method is far slower, since every round by which it is wrong multiplies the work again. To see how tight this one is, we worked out the shortest list for all 40,320 trains of eight wagons by breadth-first search. The number of gaps was exactly right for 21,586 of them, one too few for 16,776, two too few for 1,899, and three too few for 59.

**Why it is right.** The bound never says that more turns are needed than really are, so no branch with an answer inside the limit is dropped. This is the same condition as for the sledge, facing the other way: there the estimate must never be too low, and here never too high. In both cases it must err on the side of hope.

**Complexity.** Exponential in the worst case, with $O(n)$ memory. The search always ends, because any train can be put right in at most two turns for each wagon: bring the largest one that is out of place to the front, then turn it into position.

**Edge cases.** An empty train, a single wagon, and a train already in order need no turns, so the answer is an empty list. If two wagons carry the same number, the code still puts the train in order, but it tells the twins apart, so its list may not be the shortest.

## Problem 18: Skittles, and somebody else choosing

At a village fête two people play a game of skittles. The skittles stand in one or more rows. Both players are good enough to knock down exactly what they aim at: either one skittle, or two that stand right next to each other. They throw in turn, and whoever knocks down the last skittle wins. Given the lengths of the rows, can the player who throws first be sure of winning?

One row of 4 is a win: knock out the middle two. That leaves one skittle on each side with a gap between them, so the other player can take only one, and you take the last. Two rows of equal length are a loss for the first player, since the second can copy every throw in the other row.

**What is new.** In every search so far, all of the choices were ours, and one good branch was enough. Here every second choice belongs to somebody who wants the opposite. So the levels of the tree alternate. At our own level we need *some* throw that works. At the opponent's level *every* throw must still work for us.

There is a way to avoid writing two kinds of level. Define "can win" for whoever is about to throw. Then one rule serves both players:

*A position can be won if at least one throw leads to a position that cannot be won.*

With no skittles left, the player to throw has already lost, because the other one took the last. That is the base case, and it needs no special line: a loop over no throws finds no winning throw.

![The four different throws at a row of four skittles; the one through the middle leaves a losing position](12-skittles.svg)
<p align="center">Figure 15: One throw that leaves the opponent in a losing position is enough to win</p>

**The state.** A throw into the middle of a row splits it into two shorter rows. A skittle that has fallen leaves a gap for good, so what remains is again a set of rows, and it does not matter how the game got there. A cache keyed by the rows therefore works. (The third program in the debugging clinic shows a search where such a cache is wrong.)

Two positions with the same rows in a different order are the same game. Sorting the lengths before looking them up makes them one entry, and knocking a skittle out of the left half of a row is the mirror image of doing it on the right, so only half of the places need trying.

### Python
```python
def skittles_win(rows):
    known = {}

    def can_win(groups):
        if groups in known:
            return known[groups]
        known[groups] = False
        for g, size in enumerate(groups):
            others = groups[:g] + groups[g + 1:]
            for hit in (1, 2):
                for before in range((size - hit) // 2 + 1):
                    parts = [part for part in (before, size - hit - before) if part > 0]
                    if not can_win(tuple(sorted([*others, *parts]))):
                        known[groups] = True
                        return True
        return False

    return can_win(tuple(sorted(size for size in rows if size > 0)))
```

### JavaScript
```javascript
function skittlesWin(rows) {
  const known = new Map();
  const canWin = (unsorted) => {
    const groups = [...unsorted].sort((a, b) => a - b);
    const key = groups.join(",");
    if (known.has(key)) return known.get(key);
    let win = false;
    for (let g = 0; g < groups.length && !win; g++) {
      const others = groups.filter((_, i) => i !== g);
      for (const hit of [1, 2]) {
        for (let before = 0; 2 * before <= groups[g] - hit && !win; before++) {
          const parts = [before, groups[g] - hit - before].filter((part) => part > 0);
          win = !canWin([...others, ...parts]);
        }
      }
    }
    known.set(key, win);
    return win;
  };
  return canWin(rows.filter((size) => size > 0));
}
```

| A single row of | Calls, no cache | Calls, cache without sorting | Calls, cache with sorted rows |
| --- | --- | --- | --- |
| 8 | 4,036 | 112 | 92 |
| 12 | 1,207,132 | 632 | 414 |
| 20 | not run | 29,723 | 4,815 |

The cache does the heavy work, and the sorting adds a factor that grows. Putting a state into a standard form before looking it up is the cousin of symmetry breaking: there we refused to enter a copy, and here we enter it and find the answer waiting.

**An argument that needs no search.** The program says that the first player wins from every single row. Once you look for the reason it is short. Knock out the middle skittle of an odd row, or the middle two of an even one. That leaves two equal rows, and from then on you copy the opponent. For several rows of different lengths no such shortcut is obvious: 1 and 4 together are a loss for the first player, and so are 1, 2 and 3, while 1 and 3 are a win.

**Complexity.** The number of positions is the number of ways in which rows can break up, which grows quickly but far more slowly than the number of games. A row of 30 needs 6,256 stored positions. There is also a theory for games of this kind that gives every row a number and combines the numbers with exclusive or, and then rows can be judged one at a time. The game itself is an old one, usually called Kayles.

**Edge cases.** No rows, or rows of length 0, are a loss for whoever must throw. The same function plays the game as well as judging it: try every throw and choose one that leaves a position which cannot be won.

## How big is your tree?

Before leaving a search to run overnight, you would like to know whether it will take a night or a century. Running it to find out is no help. There is a neat way to estimate the size of a search tree by looking at a tiny part of it, described by Donald Knuth in a 1975 paper called "Estimating the efficiency of backtrack programs".

Send a *probe* down the tree. At each node, count the choices that survive the pruning, pick one of them at random, and go down. Suppose the probe meets 12 choices at the root, then 9, then 7. If every node at each level were like the ones it met, the tree would have 1 node at the top, 12 below it, $12 \times 9 = 108$ below those, and $12 \times 9 \times 7 = 756$ at the next level. Add up these numbers until the probe can go no further. That sum is one estimate.

One probe can be far out, because it may have wandered into an unusually bushy or bare part. But the errors balance. A node three levels down whose ancestors have 12, 9 and 7 choices is reached by one probe in 756, and when it is reached it stands for 756 nodes. So on average it counts for exactly 1, and that is true of every node in the tree. Take the average of many probes and it settles on the true size.

### Python
```python
def probe_dice(seed):
    state = seed

    def pick(sides):
        nonlocal state
        state = state * 48271 % 2147483647
        return state % sides

    return pick


def probe_queens(n, probes, seed):
    pick = probe_dice(seed)
    total = 0
    for _ in range(probes):
        columns, width = [], 1
        total += 1  # the root
        for row in range(n):
            safe = [col for col in range(n) if all(col != c and abs(col - c) != row - r for r, c in enumerate(columns))]
            width *= len(safe)
            if width == 0:
                break
            total += width
            columns.append(safe[pick(len(safe))])
    return total / probes
```

### JavaScript
```javascript
function probeDice(seed) {
  let state = seed;
  return (sides) => {
    state = (state * 48271) % 2147483647;
    return state % sides;
  };
}

function probeQueens(n, probes, seed) {
  const pick = probeDice(seed);
  let total = 0;
  for (let probe = 0; probe < probes; probe++) {
    const columns = [];
    let width = 1;
    total += 1; // the root
    for (let row = 0; row < n; row++) {
      const safe = [];
      for (let col = 0; col < n; col++) {
        if (columns.every((c, r) => col !== c && Math.abs(col - c) !== row - r)) safe.push(col);
      }
      width *= safe.length;
      if (width === 0) break;
      total += width;
      columns.push(safe[pick(safe.length)]);
    }
  }
  return total / probes;
}
```

The random numbers come from a small generator of the chapter's own, so that both languages take the same path and you can repeat the experiment. Give it a seed from 1 to 2,147,483,646, since a seed of 0 would produce nothing but zeros, and ask for at least one probe. For the queens of Problem 4:

| Board | 10 probes | 100 probes | 1,000 probes | True number of calls |
| --- | --- | --- | --- | --- |
| 8 by 8 | 2,375 | 2,172 | 2,075 | 2,057 |
| 10 by 10 | 33,798 | 32,241 | 34,542 | 35,539 |
| 12 by 12 | 876,036 | 822,796 | 858,046 | 856,189 |

A thousand probes on the 12 by 12 board visit at most 13,000 nodes, and in this run they come within a quarter of one per cent of a tree of 856,189. Two other runs were 1.4 and 1.8 per cent out.

![Three wavering curves of the running average settling on a horizontal line](12-probe-average.svg)
<p align="center">Figure 16: Three runs of probes on the 12 by 12 board; within a hundred probes all three are close enough to plan by</p>

Now use it for a question you could not settle by waiting. Three runs of 1,000 probes on a 20 by 20 board give 3.8, 3.7 and 3.6 million million calls. Even at a million calls a second, somewhat faster than the Python code here on one laptop, listing all the layouts would take over a month. You would not start that program, or you would start it on many machines.

The method has a weakness you must know about. If nearly all of the tree hangs below one unlikely path, most probes miss it, and the average is much too low until a lucky probe hits it and throws the average far too high. One cure is to choose likely-looking branches more often and to correct the weights to match. A simpler precaution is to look at the individual estimates. When they lie within a factor of ten of each other, trust the average. When most are small and a few are gigantic, do not.

There is a bonus. Run the probes with a pruning rule and without it, and you learn how much the rule is worth before you have written the whole search. On the 12 by 12 board, dropping the two diagonal sets leaves $12!$ full layouts and a tree of about 1,302 million calls, against 856,189.

## Counting the steps

The claims made so far about pruning can be measured. The function `van_calls` is Problem 6 with switches: one turns on "heaviest first", the other "do not try two vans with the same load". It returns the number of calls to `pack`. `queen_calls` does the same for the queens, with a switch for the diagonal sets.

### Python
```python
def van_calls(parcels, vans, heavy_first, skip_same):
    target, spare = divmod(sum(parcels), vans)
    if spare or max(parcels, default=0) > target:
        return 0
    order = sorted(parcels, reverse=True) if heavy_first else parcels
    weights = [0] * vans
    calls = 0

    def pack(i):
        nonlocal calls
        calls += 1
        if i == len(order):
            return True
        tried = set()
        for v in range(vans):
            if weights[v] + order[i] > target or (skip_same and weights[v] in tried):
                continue
            tried.add(weights[v])
            weights[v] += order[i]
            if pack(i + 1):
                return True
            weights[v] -= order[i]
        return False

    pack(0)
    return calls


def queen_calls(n, diagonals):
    used_cols, used_down, used_up = set(), set(), set()
    calls = 0

    def place(row):
        nonlocal calls
        calls += 1
        for col in range(n if row < n else 0):
            if col in used_cols or (diagonals and (row - col in used_down or row + col in used_up)):
                continue
            used_cols.add(col)
            used_down.add(row - col)
            used_up.add(row + col)
            place(row + 1)
            used_cols.remove(col)
            used_down.discard(row - col)
            used_up.discard(row + col)

    place(0)
    return calls
```

### JavaScript
```javascript
function vanCalls(parcels, vans, heavyFirst, skipSame) {
  const total = parcels.reduce((sum, parcel) => sum + parcel, 0);
  const target = Math.floor(total / vans);
  if (total % vans !== 0 || Math.max(...parcels) > target) return 0;
  const order = heavyFirst ? [...parcels].sort((a, b) => b - a) : parcels;
  const weights = new Array(vans).fill(0);
  let calls = 0;
  const pack = (i) => {
    calls++;
    if (i === order.length) return true;
    const tried = new Set();
    for (let v = 0; v < vans; v++) {
      if (weights[v] + order[i] > target || (skipSame && tried.has(weights[v]))) continue;
      tried.add(weights[v]);
      weights[v] += order[i];
      if (pack(i + 1)) return true;
      weights[v] -= order[i];
    }
    return false;
  };
  pack(0);
  return calls;
}

function queenCalls(n, diagonals) {
  const usedCols = new Set();
  const usedDown = new Set();
  const usedUp = new Set();
  let calls = 0;
  const place = (row) => {
    calls++;
    if (row === n) return;
    for (let col = 0; col < n; col++) {
      if (usedCols.has(col) || (diagonals && (usedDown.has(row - col) || usedUp.has(row + col)))) continue;
      usedCols.add(col);
      usedDown.add(row - col);
      usedUp.add(row + col);
      place(row + 1);
      usedCols.delete(col);
      usedDown.delete(row - col);
      usedUp.delete(row + col);
    }
  };
  place(0);
  return calls;
}
```

Both functions expect at least one van or one row. Here are the eleven parcels from Problem 6, which cannot be shared among 4 vans, so that every search must run to the end.

| Rules in force | Calls | Compared with no rule |
| --- | --- | --- |
| Neither | 54,489 | |
| Heaviest first | 6,089 | 9 times fewer |
| Skip equal loads | 1,991 | 27 times fewer |
| Both | 254 | 215 times fewer |

The two savings very nearly multiply, $9 \times 27 = 243$. They act on different things. Sorting makes the tree shallower, because heavy parcels run out of room early. Skipping equal loads makes it narrower, by taking away the copies at each level. When two rules attack the same waste, the second adds little; when they attack different kinds, you get nearly the product. That is worth knowing when you are deciding what to try next.

A single load proves little, so the next experiment takes 20 random loads of each size, for 3 vans, all of them impossible.

![Four rising lines on a logarithmic scale, one for each combination of rules](12-van-growth.svg)
<p align="center">Figure 17: Average calls for 20 impossible loads of 6 to 13 parcels; every curve is still a straight climb on this scale</p>

| Parcels | Neither rule | Heaviest first | Skip equal loads | Both |
| --- | --- | --- | --- | --- |
| 7 | 188 | 44 | 32 | 8 |
| 9 | 1,205 | 388 | 186 | 55 |
| 11 | 11,514 | 2,357 | 1,793 | 334 |
| 13 | 66,634 | 12,594 | 9,395 | 1,408 |

On a logarithmic scale a straight line means steady multiplication. With neither rule, each extra parcel multiplies the calls by about 2.7. With both, by about 2.2. The rules have not turned an exponential method into a fast one. What they have done is move the wall. If a million calls is what you can afford, the plain search stops at about 16 parcels, and the pruned one goes on to about 21.

That is the honest way to describe pruning in an interview: "it does not change the worst case, but it lets me handle inputs a third longer". And it suggests where to look when that is not enough: for a different *question* at each step, as in Problem 11, where the change was worth more than any rule. Exercise 11 does this for the vans, and the 254 calls become 16.

## Debugging clinic

Six broken programs. Five give wrong answers on a very small input, and one gives right answers for the wrong price. Try to find the input before you read the explanation. In this pattern the best tool is a line that prints the partial answer, indented by its length, at the start of every call. The tree appears on the screen, and the missing or repeated branch is usually plain to see.

### 1. Every answer is empty

Problem 1, almost as printed.

```text
choose(start):
    if len(team) == size:
        teams.append(team)
        return
    for i in range(start, len(volunteers)):
        team.append(volunteers[i])
        choose(i + 1)
        team.pop()
```

One volunteer, Ari, and a team of one. The result is `[[]]`. For teams of two from three people it is `[[], [], []]`: the right number of answers, and nothing in any of them.

The program recorded the list itself, not what was in it at the time. All three entries are the *same* list, and by the time anybody looks, every `pop` has run. The count being right is the clue. Write `team[:]` in Python and `[...team]` in JavaScript, and remember that a partial answer made of lists needs a copy of each inner list as well, as in `cabin_groupings`.

### 2. The square that never dried

A route counter for the ballroom, with a tidy early return.

```text
step(here):
    dry.remove(here)
    if here == door:
        if dry is empty: routes += 1
        return
    for near in the dry squares beside here:
        step(near)
    dry.add(here)
```

A floor of four squares is enough, with the door above the start:

```text
D .
S .
```

There is one route, round by the right. The program answers 0. It tries upwards first and steps on the door at once, with two squares still dry. That is not a route, so it returns, and the door stays wet for the rest of the search. The real route later finds no door to go to. On the empty 5 by 5 floor the program says 0 where the answer is 104.

An early `return` between "choose" and "unchoose" leaves the choice in place. Either put the test for "done" before the change is made, or make the caller do both the marking and the unmarking, so that no path through the function can miss one of them. In Python, `try` and `finally` give the same guarantee.

### 3. The cache that forgot the route

A cereal box prints a row of letters, and the question is whether a word can be spelled by stepping from square to neighbouring square without using a square twice. To save time, the program remembers failures.

```text
spell(square, i):
    if square is used or letter[square] != word[i]: return False
    if i is the last letter: return True
    if (square, i) in dead: return False
    mark square as used
    ok = any(spell(near, i + 1) for near in neighbours of square)
    unmark square
    if not ok: dead.add((square, i))
    return ok
```

Take the row `aaba` and the word `abaa`. Read from right to left the word is there, and the program says that it is not.

Starting from the second letter, it goes right to `b`, right again to the last `a`, and is stuck, because the only neighbour of the last square is the `b` it has just used. So it notes that "at `b`, second letter of the word" is dead. Later it starts from the last square, steps left to the `b`, finds the note, and gives up. But this time the squares on the left are free.

Whether a square can finish the word depends on the squares already used, and the note does not mention them. A cache is sound only when its key holds everything the rest of the search can see. The dock's log in Problem 7 has such a key, two small numbers. A path that may not cross itself does not, short of storing the whole set of used squares.

### 4. The bound that was not hopeful enough

The sledge once more. To estimate what a partial packing can reach, this version goes down the list of items and adds each one that still fits whole.

```text
estimate(i, room, value):
    for item in order[i:]:
        if weights[item] <= room:
            room -= weights[item]
            value += values[item]
    return value
```

Three items: two of 1 kilogram worth 1 each, and one of 3 kilograms worth 3. The limit is 3. All three have the same worth per kilogram, so suppose they are sorted in that order. The program answers 2. The best is 3.

It takes both small items and has 2. Then it goes back and considers leaving the first one out. The estimate fills the sledge with the second small item, has no room for the large one, and reports 1. That is less than 2, so the branch is cut, and the large item, which needs both small ones to stay behind, is never tried.

What the function calls an estimate is a real packing, so it is a value that *can* be reached, and therefore too low to be a limit on what might be. A bound for a maximum has to come from relaxing a rule. Here the relaxed rule is the slice.

### 5. The answer that was found and put back

The vans of Problem 6, asked for one loading.

```text
pack(i):
    if i == len(order): return True
    for v in range(vans):
        if weights[v] + order[i] <= target:
            put parcel i in van v
            pack(i + 1)
            take parcel i out of van v
    return False
```

One parcel and one van. The program returns an empty van. It did place the parcel, and `pack(1)` did return true, but nobody was listening. The caller took the parcel out again and carried on.

In a search for one answer, the news of success has to travel all the way up, and it has to travel *without* undoing anything: `if pack(i + 1): return True`. In a search for all answers there is no such news, and each call simply returns. Mixing the two styles is an easy mistake to make when an interviewer says "now just give me one".

### 6. Twins the wrong way round

Rows of flowers, by the sorting method that Problem 3 mentions. Equal flowers stand next to each other in the sorted list, and `used` marks those already in the row.

```text
for i in range(len(flowers)):
    if used[i]: continue
    if i > 0 and flowers[i] == flowers[i - 1] and used[i - 1]: continue
    ...
```

There is no wrong answer to find. Every row is listed once, in the right order. Now try ten roses, which make one row. The program needs 49,864 calls. With `not used[i - 1]` in the last condition it needs 11. For five roses and five lilies it is 91,177 against 923.

Both conditions pick out one order in which a set of twins may be used. With `not used[i - 1]` the order is left to right, and a wrong start is refused immediately. With `used[i - 1]` it is right to left: the search may put the first rose down, and only later, when the second is refused every time, discover that this could never work. A correct rule that acts late leaves the dead branches standing. When two rules are both safe, prefer the one that refuses sooner.

### Testing without a second program

The best check on a pruned search is the same search with the pruning switched off. Give each rule a flag, as `van_calls` does, run both versions on a few hundred small random inputs, and compare the answers. It costs a few lines, and it catches any rule that removes too much on the inputs you try. Beyond that, some properties can be tested at any size.

| Change the input like this | The answers should |
| --- | --- |
| Shuffle the prices on the shelf | Be the same baskets |
| Mirror the ballroom, start and door included | Have the same number of routes |
| Turn every queen layout upside down | Be the same set of layouts |
| Exchange two varieties throughout the seed plot | Show the same exchange |
| Double every valuation for the two heirs | Have twice the difference |
| Add an item heavier than the sledge's limit | Be the same |
| Run the same search twice on one object | Be the same both times |

The last one catches a missing undo with almost no effort.

### Before you say "done"

- Read the choose and unchoose lines next to each other. Every change in the first needs its opposite in the second, on every path out of the function.
- Say which path leads to a given answer, and make sure that your duplicate rule does not forbid it.
- Try the empty input, an input with one item, and one where all the items are equal.
- For each pruning rule, say "no answer lies below because ..." or "every answer below is a copy of ...". If you can say neither, take the rule out.

## Which pattern is it?

Twelve short descriptions, all invented. Decide which pattern fits before you read the paragraph below each. About half of them are *not* backtracking, though several sound like it.

**1.** *A café has 5 breads, 8 fillings and 3 sauces. Print the full list of sandwiches with one of each.*

Three nested loops. "Every" is there, but no choice affects any other, so there is nothing to prune and nothing to undo. Backtracking would be right if the number of courses were not known in advance, or if there were rules such as "no mint sauce with fish", which let you drop a filling before you reach the sauces.

**2.** *A path is laid with 40 slabs, red or white, and no two reds may touch. In how many ways can it be laid?*

Dynamic programming, Chapter 13. The question asks for a number, and all that the next slab needs to know is the colour of the last one. A search that listed the paths would visit 267,914,296 of them.

**3.** *A stage has 12 lamps of different brightness. Some pairs trip the fuse if both are on. Which setting gives the most light?*

Trying everything is fine. There are 4,096 settings, and a loop over the numbers from 0 to 4,095, read as sets in the manner of Chapter 15, is shorter than any recursion. With 40 lamps you would write a search that takes the brightest first and gives up when even all the remaining lamps could not beat the best. The size in the statement decides.

**4.** *Twenty paintings and twenty hooks. Each painting is suitable for some of the hooks. Can they all be hung at once?*

It looks like placement with constraints, and backtracking would solve small cases. But pairing two groups under a list of allowed pairs is a *matching* problem, and there is a fast method for it on the graph of Chapter 11: hang what you can, and when a painting finds no free hook, look for a chain of moves that frees one. The giveaway is that the only rule is "one each".

**5.** *The same paintings, but no two by the same artist may hang side by side.*

Backtracking, with the painting that has the fewest hooks left going next. The new rule ties one pairing to another, and the chain of moves no longer works, since moving one painting can upset two that were settled. One added sentence can turn a quick problem into a hard one.

**6.** *A piano has to be moved through 14 rooms, all of which must be visited once to repair the floor on the way. Which order means the least pushing?*

A table over sets of rooms, as in the piano tuner's round of Chapter 13: $14 \times 2^{14}$ is about 229,000 cells. Two partial tours that have visited the same rooms and stand in the same place have the same future, so only the shorter one matters. Backtracking would go through both.

**7.** *Forty radio masts share six channels. Masts closer than 50 kilometres must not use the same one. Find an assignment.*

Backtracking, taking the mast with the fewest channels left next. The channels are interchangeable, so the first mast needs only one try, and at each step at most one channel that nobody has used yet. That is the rule of the new cabin in Problem 10.

**8.** *A line of 60 characters contains opening brackets, closing brackets and question marks. Can the question marks be replaced so that all the brackets match?*

No search. After any prefix, all that matters is how many brackets are open, and the possible numbers are every second one between a lowest and a highest. Keep those two while reading the line: a question mark moves each of them outwards by one, and the lowest goes up by two whenever it drops below zero. If the highest falls below zero the answer is no, and at the end zero must still be possible. "Can it be done" with a tiny summary of the past points to a table, and sometimes to less than a table.

**9.** *Containers stand in four stacks. A crane moves the top one of any stack to another. What is the shortest list of moves that gets them into a given arrangement?*

Shortest sequence of moves between positions, so Chapter 11 if there are few enough positions to remember. With 7 containers there are 604,800, and breadth-first search is the easy answer. With 20 there are more than $10^{21}$, and you want the deepening search of Problem 17 with a lower bound, such as the number of containers that are not yet where they belong.

**10.** *A hall has 300 requests, each with a start and an end. Accept as many as possible.*

Greedy, Chapter 14: earliest end first. "As many as possible, no two overlapping" invites take-it-or-leave-it on each request, and $2^{300}$ says no. The exchange argument makes the search unnecessary. If each request carried a payment, it would be a table.

**11.** *Print every stretch of consecutive days in which a shop took exactly 500 pounds.*

Running totals, Chapter 4. "Every" and "exactly" both appear in this chapter's own table of signals, and both mislead here, because the days are consecutive. There are only about $n^2 / 2$ stretches, so the output is small and there is no tree.

**12.** *A botanical garden has one-way paths, all of them downhill. List every route from the gate to the lake.*

Backtracking over a graph, with help. Paths that only go down cannot run in a circle, so no place needs to be marked as used. But many paths may lead to places from which the lake cannot be reached. Work backwards from the lake first and mark every place that can reach it, exactly as `finishes` does for the banner. After that no step is wasted. If the question were how many routes there are, the same backward pass could add up the numbers.

Three questions sort out nearly all of these. Is the answer a list, a number, or a yes or no? What does the rest of the problem need to know about the choices made so far? If that fits in a small key, use a table, and if it is the whole set of choices, search. And how large are the numbers in the statement? Twelve lamps and forty lamps are different problems.

## Explaining it in an interview

Start with the three questions, out loud: "A choice is the next person to add. I'm done when the team has three people. I give up when there are not enough people left." Then say how you avoid duplicates, which is usually "I only choose in increasing order of position", and how you undo each choice.

Give the cost honestly: "There are $\binom{n}{k}$ answers and I copy each, so the time is at least $k \binom{n}{k}$. Pruning cuts the branches that cannot finish, but the output size is a hard floor." Interviewers respect a candidate who knows the output is exponential and does not pretend otherwise.

Then name your pruning and why it is safe. "The prices are sorted, so once one is too dear, every later one is too." Safety is the point: a pruning rule that is merely plausible can silently lose answers.

If you are short of time, write the plain search first and get it right. Then add one rule, say what it removes, and stop. A correct search with one well-explained rule beats an elaborate one that cannot be checked in the last five minutes.

### Follow-up questions

**How would you return just one answer?** Make the recursive function return true when it finds one, and stop the loop as soon as a call returns true, as `van_loads` does. Nothing after the first success is explored.

**How would you avoid recursion?** Keep the path in a list of your own, together with the next choice to try at each level. When there is a choice, push it and go deeper; when there is none, pop, and move on to the choice after the one just popped. It is more code, but it avoids Python's recursion limit for very deep searches. Exercise 7 has the full listing.

**What is the real cost of listing all permutations?** There are $n!$ of them and each copy costs $O(n)$, so $O(n \cdot n!)$ time. The tree's internal nodes number about $1.7$ times its leaves, a constant factor, so they do not change the total.

**Can the search run on several machines?** Yes. The branches below the root are independent, so give each worker a different first choice. Having few and uneven branches is the catch, because some workers finish early and wait. Hand out smaller pieces of work, such as the first two choices; exercise 16 does this for the queens. For a best-answer search, the workers should also tell each other the best value found so far, because each one prunes with it.

**Could you use bits instead of sets?** With up to about 30 items, a set of used items fits in one whole number, and testing, adding and removing are single operations. For queens, the three sets become three numbers, and the two for the diagonals are shifted by one place at each row, so that a diagonal is always tested in the column where it now runs. The tree is the same and each node is several times cheaper. Chapter 15 has the operations.

**Do you try the most promising choice first, or any order?** If all answers are wanted, the order makes no difference to the total. If one answer is wanted, or the best, a good order is worth a lot: a success found early ends the search or tightens the bound.

**How would you put a time limit on it?** Count the calls, look at the clock every thousand or so, and return the best answer found so far together with a note that the search did not finish. For a best-answer problem, also return the bound: "at least 163, and I have 164" is often good enough for the person who asked.

## Two mock interviews

Both are invented and cut down from about 40 minutes. The remarks in italics are what the interviewer might be writing.

### The first: a panel of letter tiles

**Interviewer:** A tile maker sells panels of letters. A panel has `height` rows and `width` columns, one letter to a tile. Every row, read from left to right, must be a word from a given list, and so must every column, read from top to bottom. List all possible panels.

**Candidate:** Can a word be used twice in one panel?

**Interviewer:** Yes.

**Candidate:** And width and height can differ, so the rows come from the words of one length and the columns from the words of another?

**Interviewer:** That's right.

**Candidate:** Let me make a small case. Width 4, height 3. Say the four-letter words include `gate`, `area` and `seat`, and the three-letter words include `gas`, `are`, `tea` and `eat`. Then `gate`, `area`, `seat` from top to bottom gives the columns g-a-s, a-r-e, t-e-a, e-a-t. All words. So that is one panel.

*Building a valid example of this takes some thought, and it shows that both directions have been understood. It also gives a test for later.*

**Candidate:** The answer is a list of all panels, so I expect a search. What is a choice? I could place one letter at a time, or one whole row at a time. A letter at a time has 26 options per tile and I would need to check rows and columns as I go. A row at a time has as many options as there are words, but the rows are then right by construction and only the columns need checking. I'll go with rows.

**Interviewer:** How big is that?

**Candidate:** With 150 four-letter words and height 3, $150^3$ is a bit over three million, and each needs its columns checked. For height 5 it would be hopeless. So I want to give up earlier. After two rows, each column holds two letters. If any column's two letters are not the start of some three-letter word, no third row can help.

So before the search I collect every beginning of every column word: for `gas`, that is `g`, `ga` and `gas`. Then a row is allowed only if every column is still in that set.

**Interviewer:** You are using a set of prefixes. Somebody else might build a trie. Which do you prefer?

**Candidate:** A trie does less work per step: each column would hold its node, and adding a letter is one step down. With the set I build a new string of up to `height` letters for each column and hash it. For words of three to eight letters I doubt that it matters, and the set is one line. If the words were long, or if I wanted to go through only the rows that could fit, I would use tries for both.

*The candidate weighs the two by what each step costs and commits to one. "One line" is a fair argument in an interview.*

**Interviewer:** What did you mean by going through only the rows that could fit?

**Candidate:** At the moment I try every row word at each level and reject most of them. With tries I could walk the row trie letter by letter and, at column `c`, follow only letters that the column's node allows. Rows that begin badly are dropped as a group. I would mention it and not write it unless the list is large.

**Interviewer:** Write the version with the set.

### Python
```python
def word_panels(words, width, height):
    rows = sorted({word for word in words if len(word) == width})
    beginnings = {word[:k] for word in words if len(word) == height for k in range(1, height + 1)}
    panels, panel = [], []

    def add_row(columns):
        if len(panel) == height:
            panels.append(panel[:])
            return
        for word in rows:
            longer = [column + letter for column, letter in zip(columns, word)]
            if all(column in beginnings for column in longer):
                panel.append(word)
                add_row(longer)
                panel.pop()

    add_row([""] * width)
    return panels
```

### JavaScript
```javascript
function wordPanels(words, width, height) {
  const rows = [...new Set(words.filter((word) => word.length === width))].sort();
  const beginnings = new Set();
  for (const word of words) {
    if (word.length !== height) continue;
    for (let k = 1; k <= height; k++) beginnings.add(word.slice(0, k));
  }
  const panels = [];
  const panel = [];
  const addRow = (columns) => {
    if (panel.length === height) {
      panels.push([...panel]);
      return;
    }
    for (const word of rows) {
      const longer = columns.map((column, c) => column + word[c]);
      if (longer.every((column) => beginnings.has(column))) {
        panel.push(word);
        addRow(longer);
        panel.pop();
      }
    }
  };
  addRow(new Array(width).fill(""));
  return panels;
}
```

**Candidate:** The rows and the words that make up `beginnings` are filtered by length, so a list with mixed lengths is fine. If width and height are equal, the same words serve both ways.

I notice that there is one undo and not two. `panel` is one shared list, so I pop from it. `longer` is a new list for each call, so the caller's columns are untouched. I made that choice because undoing the columns would mean cutting the last letter off each one.

*Unprompted, and exactly the right thing to be careful about.*

**Interviewer:** Run it by hand for the first few steps. Use your words, and add `star`, `rose` and `idea`, and for the columns `art`, `ear` and `rid`.

**Candidate:** The beginnings of length one are a, e, g, r and t. First row in alphabetical order: `area` gives columns a, r, e, a, all allowed. Second row: with `gate` the first column would be `ag`, no. `area` gives `aa`, no. `idea` gives `ai`, no. `rose` gives `ar`, which is fine, but then `ro`, no. `seat` and `star` give `as`, no. So back up, and `area` is finished as a first row.

`gate` gives g, a, t, e. Second row `area`: `ga`, `ar`, `te`, `ea`, all good. Third row `seat`: `gas`, `are`, `tea`, `eat`. That's a panel. And `star`: `gas`, `art`, `tea`, `ear`. Another one. `idea`, `rose`, `seat` and `star` fail as first rows, because no column word starts with i, o or s.

**Interviewer:** `rose` starts with r, and `rid` does too.

**Candidate:** The first column is fine. The second would be `o`, and nothing begins with o. So it fails at the second column. The conclusion holds, my reason was sloppy.

*A small slip, corrected with the exact reason and without fuss. On these 13 words the function makes 6 calls, against 259 for a search that checks columns only at the end. On a list of 444 common words it makes 628 calls to find 17 panels.*

**Interviewer:** What does it cost?

**Candidate:** In the worst case the number of row words to the power of the height, since a strange list might have every prefix. In practice the tree narrows after the second row. Each node tries every row word and builds `width` strings. The space is the path plus the set, which has at most `height` entries for each column word.

**Interviewer:** The customer wants only panels where no word appears twice.

**Candidate:** Two kinds of repeat. For rows, I skip a word that is already in `panel`. For columns, I can check for equal columns when the panel is complete. A column could also equal a row if width and height are the same, so in that case I compare them all at the end. I could do better by checking columns earlier, but two columns may agree in their first letters and differ later, so there is little to cut.

*A strong yes. The questions were few and useful, the unit of choice was discussed before coding, and the pruning came with its reason.*

### The second: the clocks before opening day

**Interviewer:** A museum has a number of clocks to overhaul before it opens. Each needs a known number of hours. There are several clockmakers, all equally good, and each clock is done by one person from start to finish. What is the earliest that all of the clocks can be ready?

**Candidate:** So I want to share out the work evenly. Sort the clocks from longest to shortest, and give each to whoever has the least to do. That's a heap. $O(n \log n)$.

*No question asked, no example, and a claim without a reason. It is a sensible heuristic, so the interviewer checks whether the candidate knows that it is one.*

**Interviewer:** Is that always the best?

**Candidate:** Yes, the long ones are the awkward ones, so they go first, and the short ones fill the gaps.

**Interviewer:** Try two clockmakers and clocks of 3, 3, 2, 2 and 2 hours.

**Candidate:** The 3s go one to each. Then a 2 to the first, 5 hours. A 2 to the second, 5 hours. The last 2 makes 7. So 7. Oh, but 3 and 3 for one person is 6, and three 2s for the other is 6. So 6 is possible. My rule is wrong.

I could improve it afterwards: look for two clocks to swap between people if that helps.

**Interviewer:** Would swapping always get you to the best?

**Candidate:** I don't know. I have no argument for it. I had none for the first rule either, and I'd rather not guess twice. Let me start again properly.

*Here the interview turns. "I have no argument for it" is the sentence that was missing five minutes earlier.*

**Candidate:** How many clocks and how many people?

**Interviewer:** Up to about twenty clocks, and three or four people.

**Candidate:** Then I think this is one of the hard ones. Splitting numbers into equal shares is a known hard problem, so I don't expect a fast rule that is always right. With twenty clocks and four people there are $4^{20}$ assignments, far too many to try blindly, but a search with good pruning may do.

A choice: who gets the next clock. Done: when every clock has been given out. Then the finishing time is the largest load, and I keep the smallest seen. Longest clocks first, since they have the fewest places to go. The people are interchangeable, so if two have the same load, I try only one of them.

When do I give up? There is a natural target: the total divided by the number of people, rounded up. Nobody should have more than that. So if a load goes over it, cut.

**Interviewer:** Hm.

**Candidate:** You don't look convinced. Let me test it. Three clocks of 3 hours, two people. The total is 9, so the target is 5. But somebody must do two clocks, so the answer is 6. My rule would cut everything and find nothing.

*Again the candidate caught it, this time without a counterexample from outside.*

**Candidate:** I mixed up two things. The average is a *lower* limit: no plan can be better than that. It tells me when I may stop, because if I ever reach it, I can't improve. What I may cut with is the best plan so far: once a load reaches that, this branch can't be better.

And then a good plan early on is worth a lot. I have one already. My first rule was wrong as an answer, but it is a real plan, so I can start from it.

**Interviewer:** Go on.

### Python
```python
def earliest_finish(minutes, people):
    jobs = sorted(minutes, reverse=True)
    at_least = max(jobs[0] if jobs else 0, -(-sum(jobs) // people))
    loads = [0] * people
    for job in jobs:
        loads[loads.index(min(loads))] += job
    best = max(loads)  # the greedy answer is something to beat
    loads = [0] * people

    def share(i):
        nonlocal best
        if i == len(jobs):
            best = max(loads)
            return
        tried = set()
        for p in range(people):
            if best == at_least:
                return
            if loads[p] in tried or loads[p] + jobs[i] >= best:
                continue
            tried.add(loads[p])
            loads[p] += jobs[i]
            share(i + 1)
            loads[p] -= jobs[i]

    share(0)
    return best
```

### JavaScript
```javascript
function earliestFinish(minutes, people) {
  const jobs = [...minutes].sort((a, b) => b - a);
  const total = jobs.reduce((sum, job) => sum + job, 0);
  const atLeast = Math.max(jobs[0] ?? 0, Math.ceil(total / people));
  let loads = new Array(people).fill(0);
  for (const job of jobs) loads[loads.indexOf(Math.min(...loads))] += job;
  let best = Math.max(...loads); // the greedy answer is something to beat
  loads = new Array(people).fill(0);
  const share = (i) => {
    if (i === jobs.length) {
      best = Math.max(...loads);
      return;
    }
    const tried = new Set();
    for (let p = 0; p < people; p++) {
      if (best === atLeast) return;
      if (tried.has(loads[p]) || loads[p] + jobs[i] >= best) continue;
      tried.add(loads[p]);
      loads[p] += jobs[i];
      share(i + 1);
      loads[p] -= jobs[i];
    }
  };
  share(0);
  return best;
}
```

*The rejected greedy rule comes back as the starting point. Many people throw away a failed idea completely. Here it does the job it is good at.*

**Candidate:** `at_least` is the larger of the longest clock and the average rounded up. `best` begins as the greedy result. In the loop, I return at once if the best has reached the lower limit. I skip a person whose load has been tried, and I skip any placement that would bring a load up to `best` or beyond. So whenever I reach the end, every load is below the old best, and `max(loads)` is an improvement.

**Interviewer:** Is that quite true? `best` may have changed since the earlier clocks were placed.

**Candidate:** Yes, it may. Say an earlier load is 6, and deeper down I find a plan with best 6. When I come back up and try another placement below, that 6 is still there. New placements must stay under 6, but the old load isn't rechecked. So I could reach the end with a maximum of 6 again. It would set `best` to 6, which it already is. It can't get worse, because no load can be above the current best: the best was the maximum of a set of loads that included it. So the answer is right, and at most I do some needless work.

*That was the hardest question of the interview, and the reasoning is complete.*

**Interviewer:** Check it on the first example.

**Candidate:** 3, 3, 2, 2, 2 with two people. Greedy gives 7. The lower limit is 6. First 3 to person one: loads 3, 0. Person two is skipped, since both had 0. Second 3 to person one: 6, 0, which is under 7. Then the 2s: the first can't go to person one, 8. So to person two, three times: 6, 6. Best is 6, which is the limit, so everything stops.

Zero clocks give 0. With more people than clocks, the answer is the longest clock. No people at all would fail, and I would check for that at the door.

**Interviewer:** What would you say in a sentence about how fast it is?

**Candidate:** Exponential at worst, and quick when the greedy plan is close to the average, because then either it can't be beaten and we stop at once, or there are many even plans and one turns up soon. The hard cases have a few clocks of awkward sizes, where the average can't be reached and the search has to prove it.

*The verdict is yes, with a note: "Confident about a wrong greedy rule at the start. Recovered by asking for a reason. Clear about which bound does what." On nine sets of 12, 16 or 20 invented clocks the function made between 1 and 241 calls.*

## Notes on Python and JavaScript

**Depth.** A search is as deep as its longest path of choices. Python stops at 1,000 nested calls by default. In one test, `flower_rows` managed 994 flowers and `dock_logs` 497 boats, two choices each. Searches that branch rarely come near these depths, because they would not finish, but a search with many forced steps does. JavaScript has no fixed limit in the language; under Node 22 the same test of `flowerRows` reached a little under 5,000. When depth is a risk, use the loop from exercise 7.

**Changing a set while walking over it.** The seed trial removes a variety from a set, explores, and adds it again. Doing that inside a loop over the same set is a trap with a different spring in each language. In JavaScript a `Set` visits elements in the order of insertion and includes those added during the loop. An element removed and put back goes to the end and is visited again, so this loop never finishes:

```text
for (const variety of options) {
  options.delete(variety);
  plant();
  options.add(variety);
}
```

Python raises an error if the size of a set has changed when the loop takes its next element, but removing and restoring one element leaves the size as it was, so the error is not certain to come. In both languages, loop over a copy. `sorted(...)` in Python and a spread or `filter` in JavaScript make one.

**Sorting numbers in JavaScript.** `[10, 9, 2].sort()` gives 10, 2, 9, because the default order compares text. In a search with a `break`, this loses answers without any sign. Always pass `(a, b) => a - b` for numbers.

**Assigning to an outer name.** An inner Python function may change an outer list freely, but needs `nonlocal` to give an outer name a new value. Without it, `best = max(loads)` creates a new local name, and the outer `best` never moves. JavaScript closures share the variable itself, and the opposite mistake is possible: forgetting `let` in a loop and sharing one counter among all levels of the recursion.

**Default arguments.** `def explore(path=[])` creates one list when the function is defined, and every later call without an argument uses the same one, along with whatever the last search left in it. Start the search from a wrapper that creates the state, as all the listings here do. JavaScript makes a fresh default at each call.

**Generators run late.** Calling `dock_logs(3, 2)` does no work until the first log is asked for. Mistakes in the arguments therefore show up far from the call. And a generator that hands out its live path has the fault of the first clinic program in a new form: `list(...)` of it gives many references to one list. Yield a copy or a finished string. A generator can also be read only once.

**Copies of boards.** `[row[:] for row in board]` in Python and `board.map((row) => [...row])` in JavaScript copy two levels, which is what a grid needs. `structuredClone` in JavaScript and `copy.deepcopy` in Python copy everything and are usually much slower, a cost you pay at every node if you copy instead of undoing.

**Ready-made listings.** Python's `itertools` has `combinations`, `permutations` and `product`. They cannot prune, and they treat equal items at different positions as different, so `permutations` of ten roses gives 3,628,800 rows. They are excellent for the slow version that checks the fast one. JavaScript has no counterpart in the standard library.

## Try it

Sixteen problems, roughly in order of difficulty. The first six need nothing beyond Problem 6.

**1. A seating plan.** Six guests sit in a row, and some pairs have quarrelled. List every seating where no quarrelling pair sits side by side.

*Hint:* Problem 3, with a check on the last guest seated.

*Solution:* permute guests with a used set. Before seating a guest, check that they have not quarrelled with the guest in the previous seat; if they have, skip them. Each check is $O(1)$ with a set of quarrelling pairs, and a rejected guest removes the whole branch below. With two separate quarrels, 336 of the 720 seatings remain.

**2. A word in a letter grid.** A cereal box prints a grid of letters. Does a given word appear as a path of neighbouring squares, up, down, left or right, using each square at most once?

*Hint:* start from each square that matches the first letter.

*Solution:* recurse on (square, position in the word). If the square's letter does not match, give up. Mark the square as used, try the four neighbours for the next position, then unmark it. Return true as soon as the whole word is matched. Each start explores at most $4 \cdot 3^{L-2}$ paths for a word of length $L \geq 2$: four ways out of the first square, and three at most from every later one, since it cannot go back. Two cheap checks come first. Does the grid hold enough of each letter? And is the last letter of the word rarer in the grid than the first? Then search for the word backwards.

**3. Toppings within a budget.** List every set of pizza toppings whose total price is at most a budget.

*Hint:* Problem 2 with "at most" instead of "exactly".

*Solution:* record the current basket at *every* call, not only when the money left is 0, since every partial basket within budget is an answer. Keep the sort and the `break`. The empty set is an answer too.

**4. Count the queens.** How many layouts are there for $n = 10$?

*Hint:* return counts instead of lists.

*Solution:* make `place` return the number of layouts below it: 1 when `row == n`, otherwise the sum over safe columns. Nothing is copied. The answer is 724. You can halve the work by placing the first queen only in the left half of the first row and doubling the count, since every layout has a mirror image. For an odd $n$, count the middle column once and do not double it.

**5. Garden edging.** Edging strips come in a few lengths, and the shop has plenty of each. List every way to make up a border of exactly `total` centimetres from exactly `count` strips. The order of the strips does not matter.

*Hint:* what changes in Problem 2 if an item can be bought again?

*Solution:* pass `i` in place of `i + 1`, so the same length may be chosen again, and drop the rule that skips equal prices, after removing repeated lengths from the list. Stop a branch when the strips run out. Two bounds help. With $s$ strips still to place and lengths in rising order from position `i`, the least they can add is $s$ times `lengths[i]` and the most is $s$ times the longest. If what is left lies outside that range, give up. For lengths of 20, 30 and 50, a border of 200 and six strips, there are two ways: 20, 20, 30, 30, 50, 50 and 30, 30, 30, 30, 30, 50.

**6. A zigzag fence.** Planks of different heights make a fence that must go up, down, up, down and so on: the second plank is taller than the first, the third shorter than the second. List every fence.

*Hint:* the rule for the next plank depends on whether its place is odd or even.

*Solution:* permute with a used mark, and accept a plank only if it is on the right side of the previous one. It is a permutation search with one comparison added. For one to seven planks there are 1, 1, 2, 5, 16, 61 and 272 fences. If only the count is wanted, the exact heights do not matter. What matters is how many of the unused planks are taller and how many are shorter than the last one, and that makes a small table.

**7. Without recursion.** Rewrite `quiz_teams` with a loop.

*Hint:* the path itself tells you where to continue after an undo.

*Solution:* keep the chosen positions in a list, and in `i` the next position to try. If the team is full, record it. Otherwise, if `i` still leaves enough people, choose it and go on. In every other case take back the last choice and continue with the position after it. When there is nothing to take back, the search is over.

### Python
```python
def quiz_teams_loop(volunteers, size):
    if not 0 <= size <= len(volunteers):
        return []
    teams, chosen, i = [], [], 0
    while True:
        if len(chosen) == size:
            teams.append([volunteers[j] for j in chosen])
        elif i <= len(volunteers) - (size - len(chosen)):
            chosen.append(i)  # choose, and go deeper
            i += 1
            continue
        if not chosen:
            return teams
        i = chosen.pop() + 1  # undo, and try the next one
```

### JavaScript
```javascript
function quizTeamsLoop(volunteers, size) {
  if (size < 0 || size > volunteers.length) return [];
  const teams = [];
  const chosen = [];
  let i = 0;
  while (true) {
    if (chosen.length === size) {
      teams.push(chosen.map((j) => volunteers[j]));
    } else if (i <= volunteers.length - (size - chosen.length)) {
      chosen.push(i); // choose, and go deeper
      i++;
      continue;
    }
    if (chosen.length === 0) return teams;
    i = chosen.pop() + 1; // undo, and try the next one
  }
}
```

The list `chosen` does the job of the call stack, and `chosen.pop() + 1` is where the inner loop of the recursive version would have resumed.

**8. Which window is this?** The florist of Problem 8 finds a photograph of a window. What is its number in the catalogue?

*Hint:* add up the blocks that come before it.

*Solution:* at each place, add the number of rows that begin with a kind that comes earlier in the alphabet, then move into the block of the kind that stands there.

### Python
```python
def row_number(row):
    left = {}
    rows = 1
    for placed, flower in enumerate(row, 1):
        left[flower] = left.get(flower, 0) + 1
        rows = rows * placed // left[flower]
    number = 1
    for i, flower in enumerate(row):
        remaining = len(row) - i
        number += sum(rows * left[kind] // remaining for kind in left if kind < flower)
        rows = rows * left[flower] // remaining
        left[flower] -= 1
    return number
```

### JavaScript
```javascript
function rowNumber(row) {
  const left = new Map();
  let rows = 1n;
  row.forEach((flower, i) => {
    left.set(flower, (left.get(flower) ?? 0n) + 1n);
    rows = (rows * BigInt(i + 1)) / left.get(flower);
  });
  let number = 1n;
  row.forEach((flower, i) => {
    const remaining = BigInt(row.length - i);
    for (const [kind, count] of left) {
      if (kind < flower) number += (rows * count) / remaining;
    }
    rows = (rows * left.get(flower)) / remaining;
    left.set(flower, left.get(flower) - 1n);
  });
  return number;
}
```

Test it with Problem 8: `row_number(nth_row(flowers, k))` must give back `k` for every `k` in a small catalogue. Two functions that undo each other are the best kind of test, though a mistake in a shared idea can hide from it, so compare a few rows with `flower_rows` as well.

**9. As few cabins as possible.** The walkers of Problem 10 have many quarrels, and the cabins have as many beds as you like. Use as few cabins as you can.

*Hint:* a grouping is worth following only while it uses fewer cabins than the best one.

*Solution:* start with everybody alone as the best answer. Take the most quarrelsome walkers first, and return as soon as the number of cabins reaches the best.

### Python
```python
def fewest_cabins(walkers, feuds):
    enemies = {walker: set() for walker in walkers}
    for one, other in feuds:
        enemies[one].add(other)
        enemies[other].add(one)
    order = sorted(walkers, key=lambda walker: -len(enemies[walker]))
    best = [[walker] for walker in walkers]
    cabins = []

    def settle(i):
        nonlocal best
        if len(cabins) >= len(best):
            return  # already no better than the best so far
        if i == len(order):
            best = [cabin[:] for cabin in cabins]
            return
        for cabin in cabins:
            if enemies[order[i]].isdisjoint(cabin):
                cabin.append(order[i])
                settle(i + 1)
                cabin.pop()
        cabins.append([order[i]])
        settle(i + 1)
        cabins.pop()

    settle(0)
    return best
```

### JavaScript
```javascript
function fewestCabins(walkers, feuds) {
  const enemies = new Map(walkers.map((walker) => [walker, new Set()]));
  for (const [one, other] of feuds) {
    enemies.get(one).add(other);
    enemies.get(other).add(one);
  }
  const order = [...walkers].sort((a, b) => enemies.get(b).size - enemies.get(a).size);
  let best = walkers.map((walker) => [walker]);
  const cabins = [];
  const settle = (i) => {
    if (cabins.length >= best.length) return; // already no better than the best so far
    if (i === order.length) {
      best = cabins.map((cabin) => [...cabin]);
      return;
    }
    const existing = cabins.length;
    for (let c = 0; c < existing; c++) {
      if (cabins[c].some((other) => enemies.get(order[i]).has(other))) continue;
      cabins[c].push(order[i]);
      settle(i + 1);
      cabins[c].pop();
    }
    cabins.push([order[i]]);
    settle(i + 1);
    cabins.pop();
  };
  settle(0);
  return best;
}
```

Five walkers in a ring, each at odds with the next, need three cabins, although nobody has more than two enemies. The 11 possible groupings are cut down to 8 calls. A useful lower limit is any set of walkers who all quarrel with each other: each of them needs a separate cabin, so if the best answer reaches the size of such a set, stop.

**10. Round the maypole.** Dancers form a ring. Two rings are the same if everybody has the same two neighbours, whichever way round you read it. List all the rings in which no quarrelling pair are neighbours.

*Hint:* a ring has no beginning, so choose one.

*Solution:* a ring of $n$ dancers can be written down in $2n$ ways: $n$ starting points and two directions. Fix the first dancer to settle the starting point. To settle the direction, keep a ring only if its second dancer comes earlier in the list than its last.

### Python
```python
def maypole_rings(dancers, feuds):
    apart = {frozenset(pair) for pair in feuds}
    clash = lambda i, j: frozenset((dancers[i], dancers[j])) in apart
    n = len(dancers)
    rings, ring, placed = [], [0], [True] + [False] * (n - 1)

    def join():
        if len(ring) == n:
            if ring[1] < ring[-1] and not clash(ring[-1], 0):
                rings.append([dancers[i] for i in ring])
            return
        for i in range(1, n):
            if not placed[i] and not clash(ring[-1], i):
                placed[i] = True
                ring.append(i)
                join()
                ring.pop()
                placed[i] = False

    if n >= 3:
        join()
    return rings
```

### JavaScript
```javascript
function maypoleRings(dancers, feuds) {
  const n = dancers.length;
  const clash = (i, j) => feuds.some(([a, b]) => (a === dancers[i] && b === dancers[j]) || (a === dancers[j] && b === dancers[i]));
  const rings = [];
  const ring = [0];
  const placed = dancers.map((_, i) => i === 0);
  const join = () => {
    if (ring.length === n) {
      if (ring[1] < ring[n - 1] && !clash(ring[n - 1], 0)) rings.push(ring.map((i) => dancers[i]));
      return;
    }
    for (let i = 1; i < n; i++) {
      if (placed[i] || clash(ring[ring.length - 1], i)) continue;
      placed[i] = true;
      ring.push(i);
      join();
      ring.pop();
      placed[i] = false;
    }
  };
  if (n >= 3) join();
  return rings;
}
```

These two rules agree on one copy of each ring, the one that starts with the first dancer and goes towards the earlier of her two neighbours, so they are safe together. Six dancers without quarrels have $5!/2 = 60$ rings. The ring closes at the end, so the last dancer must be checked against the first as well as against the one before. Fewer than three dancers do not make a ring.

**11. One van at a time.** Problem 6 asks where each parcel goes. Ask instead what goes into this van, fill it exactly, and only then start on the next. Can the parcels be shared equally?

*Hint:* when a van is empty, which parcel can you put in without a choice?

*Solution:* the heaviest parcel that is left has to go into *some* van, and the vans are alike, so let it start this one. Then add parcels in falling order until the van is full. When a van is full, everything that matters for the rest is *which* parcels are used. If the search has been at the start of a van with the same set used, and failed, it will fail again, so remember those sets.

### Python
```python
def vans_in_turn(parcels, vans):
    total = sum(parcels)
    if vans <= 0 or total % vans:
        return False
    target = total // vans
    order = sorted((parcel for parcel in parcels if parcel > 0), reverse=True)
    everything = (1 << len(order)) - 1
    dead = set()

    def fill(used, start, room):
        if room == 0:
            if used == everything:
                return True
            if used in dead:
                return False
            heaviest = next(i for i in range(len(order)) if not used >> i & 1)
            if order[heaviest] <= target and fill(used | 1 << heaviest, heaviest + 1, target - order[heaviest]):
                return True
            dead.add(used)
            return False
        for i in range(start, len(order)):
            if not used >> i & 1 and order[i] <= room and fill(used | 1 << i, i + 1, room - order[i]):
                return True
        return False

    return fill(0, 0, 0)
```

### JavaScript
```javascript
function vansInTurn(parcels, vans) {
  const total = parcels.reduce((sum, parcel) => sum + parcel, 0);
  if (vans <= 0 || total % vans !== 0) return false;
  const target = total / vans;
  const order = parcels.filter((parcel) => parcel > 0).sort((a, b) => b - a);
  const everything = 2 ** order.length - 1;
  const dead = new Set();
  const fill = (used, start, room) => {
    if (room === 0) {
      if (used === everything) return true;
      if (dead.has(used)) return false;
      const heaviest = order.findIndex((_, i) => !((used >> i) & 1));
      if (order[heaviest] <= target && fill(used | (1 << heaviest), heaviest + 1, target - order[heaviest])) return true;
      dead.add(used);
      return false;
    }
    for (let i = start; i < order.length; i++) {
      if ((used >> i) & 1 || order[i] > room) continue;
      if (fill(used | (1 << i), i + 1, room - order[i])) return true;
    }
    return false;
  };
  return fill(0, 0, 0);
}
```

On the eleven parcels that cannot be shared among 4 vans, this takes 16 calls, against 254 for `van_loads`. The change of question does it. A van that must hold exactly 46 has few possible contents, and when the heaviest parcel left can find no company that fits, the branch ends there. Our first version of this function remembered failed sets but let any parcel start a van, and it needed 1,328 calls. The memory alone was no substitute for removing the choice. The JavaScript version keeps the used parcels in one 32-bit number, so it is right for up to 31 parcels and no more.

**12. A grid with given sums.** Write the digits 1 to 9 into a 3 by 3 grid, each once, so that the rows and columns have given sums.

*Hint:* how many of the nine numbers are really free?

*Solution:* four. Choose the top left block of two by two. The rest of the first two rows and first two columns follow by subtraction, and so does the last corner. Check that the five computed numbers are digits not used elsewhere, and that the last column adds up. That is $9 \cdot 8 \cdot 7 \cdot 6 = 3{,}024$ trials in place of $9!=362{,}880$. Prune as you go: once the first row has two numbers, the third is known, so a bad one is rejected before the second row is begun. Row sums of 20, 10 and 15 with column sums of 8, 21 and 16 have two solutions.

**13. Weights on both pans.** A market trader has a balance and a set of brass weights. A weight may go on the pan with the goods, on the other pan, or stay in the box. Can she weigh out exactly `load` grams?

*Hint:* three options for each weight, and Problem 16.

*Solution:* each weight counts as plus, minus or nothing, so there are $3^n$ settings. For 20 weights that is about 3,487 million. Split the weights into two halves, list the $3^{10} = 59{,}049$ signed sums of each, put one list in a hash set, and for each sum $s$ in the other look up `load - s`. A hash set does the job of the walk in Problem 16, because here the match must be exact. With weights of 2, 5 and 9 grams she can weigh 2, 3, 4, 5, 6, 7, 9, 11, 12, 14 and 16 grams. For small whole-number weights a table of reachable differences is better still, as in Chapter 13.

**14. Restorers and paintings.** Each of $n$ restorers takes one of $n$ paintings, and `costs[i][j]` is the price if restorer `i` takes painting `j`. Find the cheapest assignment by branch and bound.

*Hint:* the easier question is the one in which two restorers may take the same painting.

*Solution:* if that were allowed, everybody would take their cheapest, so the remaining restorers cost at least the sum of their rows' smallest prices. Add that up once, from the last row backwards.

### Python
```python
def cheapest_pairing(costs):
    n = len(costs)
    rest = [0] * (n + 1)
    for i in range(n - 1, -1, -1):
        rest[i] = rest[i + 1] + min(costs[i])
    best, best_jobs = float("inf"), None
    jobs = []

    def assign(i, paid):
        nonlocal best, best_jobs
        if paid + rest[i] >= best:
            return
        if i == n:
            best, best_jobs = paid, jobs[:]
            return
        for job in sorted(range(n), key=lambda j: costs[i][j]):
            if job not in jobs:
                jobs.append(job)
                assign(i + 1, paid + costs[i][job])
                jobs.pop()

    assign(0, 0)
    return [best, best_jobs]
```

### JavaScript
```javascript
function cheapestPairing(costs) {
  const n = costs.length;
  const rest = new Array(n + 1).fill(0);
  for (let i = n - 1; i >= 0; i--) rest[i] = rest[i + 1] + Math.min(...costs[i]);
  let best = Infinity;
  let bestJobs = null;
  const jobs = [];
  const assign = (i, paid) => {
    if (paid + rest[i] >= best) return;
    if (i === n) {
      best = paid;
      bestJobs = [...jobs];
      return;
    }
    const cheapestFirst = costs[i].map((_, j) => j).sort((a, b) => costs[i][a] - costs[i][b] || a - b);
    for (const job of cheapestFirst) {
      if (jobs.includes(job)) continue;
      jobs.push(job);
      assign(i + 1, paid + costs[i][job]);
      jobs.pop();
    }
  };
  assign(0, 0);
  return [best, bestJobs];
}
```

On a 4 by 4 example this makes 14 calls. On four tables of 10 by 10 with random prices from 10 to 99 it made between 1,501 and 11,554 calls, where the plain search makes 9,864,101. The bound can be improved by also asking which paintings are still free. For large tables there are methods, such as the Hungarian algorithm, that need no search at all, and you should say so in an interview.

**15. Pieces that cannot be saved.** Improve Problem 11 by looking ahead. What is the cheapest test which shows that a half-covered hearth can never be finished?

*Hint:* Problem 14, but count the squares in each part.

*Solution:* after laying an offcut, find the connected parts of the bare squares. Each part must be filled exactly by some of the unused offcuts, so its size must be a sum of some of their sizes. If all offcuts have four squares, every part must have a size divisible by four. For mixed sizes, work out all possible sums of the unused offcuts, or use only the smallest: a part smaller than the smallest unused offcut is hopeless. As with the ballroom, measure whether the look costs more than it saves. A colouring argument helps here too. If the hearth is coloured like a chessboard, an offcut shaped like a T covers three squares of one colour and one of the other, and every other shape of four squares covers two of each. A hearth with as many dark squares as light ones therefore cannot use exactly one T together with other pieces of four.

**16. Handing out the work.** You want to count queen layouts on eight computers. Dividing the tree by the first queen gives $n$ pieces of work. For $n = 8$ they have between 227 and 271 calls. Why might you still want smaller pieces, and what should each message to a computer contain?

*Hint:* think of 12 rows and 8 computers.

*Solution:* with 12 pieces and 8 computers, four computers get two pieces and four get one, so half of them stand idle for about half of the time. Divide by the first *two* queens and there are 42 pieces for $n = 8$, of 34 to 65 calls each, and 110 for $n = 12$. Put them in a queue and let each computer take the next when it is free; the idle time at the end is then at most about one small piece. The message needs only the columns of the first two queens. The computer rebuilds the three sets by placing those queens, and no other state exists. For all layouts the order of the answers changes, so sort at the end or label each piece with its number.

## Summary

Backtracking walks a tree of partial answers, making a choice, exploring, and undoing the choice. Its invariant is that the partial answer always matches the path from the root, which is kept true by undoing exactly what was done. Record copies, never the live list.

To know that a search is right, show that every answer below a node belongs to exactly one of the choices at that node. To know that a pruning rule is right, say either that no answer lies below, or that every answer below is a copy of one kept elsewhere. Rules of the second kind must agree on which copy they keep.

The cost is set by the family: $2^n$ subsets, $\binom{n}{k}$ combinations, $n!$ permutations. The art is pruning: bound what remains, sort so you can `break`, skip equal choices at the same level, check conflicts in constant time, precompute which positions can still finish, place the most constrained item first, and look ahead when a look costs less than the branches it saves.

When rules are not enough, change the question. Ask what covers the first bare square and not where a piece goes. Fill one van at a time. Let the first row decide the others. For a best answer, cut with an optimistic estimate, which is the exact answer to an easier problem, and start from a good plan. For a shortest sequence, raise the limit one step at a time with a lower bound on what is left. For an opponent, let "can win" mean "some move leaves a position that cannot be won".

Estimate the size of the tree with a few hundred random probes before you wait for it, and measure each rule by switching it off. When the question is only "how many" or "is there one", and partial answers repeat, reach for dynamic programming instead.
