# 13. Dynamic Programming

Dynamic programming is recursion that does not repeat itself. It applies when a problem breaks into smaller versions of itself and the same small versions keep turning up.

The difference is not small. The plainest recursive answer to the first problem below makes about 536 million calls for 40 days; storing each answer the first time it is worked out leaves one piece of work per day. This chapter gives a routine for finding the recursion, two templates for coding it, and seven problems covering the shapes met most often: a line of choices, an amount to make up, a count that remembers the recent past, two sequences side by side, a shared budget, and ranges that split in two.

## When it fits

Dynamic programming answers three kinds of question: what is the *best*, *how many ways* are there, and *is it possible*. It fits when the answer comes from a sequence of choices that affect one another.

| What the statement says | What it suggests |
| --- | --- |
| "the most", "the fewest", "the cheapest", with choices that limit each other | A table where each cell holds the best value for a smaller problem |
| "how many ways", "how many arrangements" | A counting table: cells add up their options |
| "is it possible", "can you make exactly" | A table of true and false |
| "subsequence", "two strings", "align", "edit" | A two-dimensional table over the beginnings of both sequences |
| "no two in a row", "at most three in a row" | A state that remembers the most recent choices |
| "split", "cut", "merge", "in what order" | A table over ranges, from short ranges to long |

Three signals point elsewhere. If the question asks you to *list* every valid arrangement, the output itself can be exponential, and Chapter 12, Backtracking, is the tool. If one choice can be shown to be safe without looking ahead, Chapter 14, Greedy Choices, is shorter and faster. And a contiguous run with a rule that only gets worse as the run grows belongs to Chapter 2, Sliding Windows.

## Two properties to check

Dynamic programming needs two things. The first is *overlapping subproblems*: breaking the problem down turns up the same smaller problems again and again. The second is *optimal substructure*: the best answer to the whole is built from best answers to smaller problems, so keeping only those loses nothing.

The second is the one to check. Any part of a shortest route between two towns is itself a shortest route, or the whole could be shorter, so storing the shortest route to each town loses nothing. The *longest* route that never revisits a town is different: the longest route to a halfway town may use up towns the rest of the walk needs. No fast method is known for that problem.

## Why plain recursion is slow

Take the first problem below: daily shifts, no two worked in a row, and the best total pay. The best for the first `i` days is either the best for `i - 1` days, skipping day `i`, or day `i`'s pay plus the best for `i - 2` days.

```text
best(i):
    if i <= 0: return 0
    return max(best(i - 1), best(i - 2) + pay[i - 1])
```

It is correct, and very slow. `best(5)` calls `best(4)` and `best(3)`, and `best(4)` calls `best(3)` again. Figure 1 shows the 25 calls that `best(5)` makes, although there are only seven different questions, `best(-1)` to `best(5)`.

![The call tree of best(5), with repeated calls shaded](13-call-tree.svg)
<p align="center">Figure 1: Plain recursion for five days makes 25 calls; every shaded call repeats work done elsewhere in the tree</p>

The number of calls grows by a factor of about 1.6 per day: 287 for 10 days, 4.4 million for 30, 536 million for 40. Storing each answer once cuts this to one computation per day. That is the whole trick; the hard part is finding the recursion.

## A routine that works

1. Describe the last decision. What were the options?
2. For each option, say which smaller problem is left.
3. Write that as a formula.
4. Find the cases too small to break down.
5. Solve the small problems first and keep the results.

Most of the effort belongs in the first three steps. The code is short once they are clear.

**The last decision.** Look at the end of the answer: the last day of the schedule, the last token paid, the last letters of two words. Once the last choice is fixed, what remains is a smaller copy of the same problem.

**The smaller problem.** Describe what remains in as few numbers as possible. That description is called the *state*: "the first `i` days", "the amount `v` still to pay", "the first `i` letters of one word and the first `j` of the other". If you cannot describe what remains without listing earlier choices, the state is missing something. Add the least information that fixes it, such as "and the last two lanterns were lit".

**The formula.** Combine the options: the best of them for an optimising question, their sum for a counting question, "is any true" for a yes-or-no question. This formula is called the *recurrence*.

**The base cases.** These are the states that need no decision: no days, nothing to pay, an empty word. Check each against its meaning. The number of ways to pay 0 is 1, not 0, because paying nothing is one way.

**The order.** Each cell must be computed after the cells it reads: left to right for one index, row by row for two, short ranges before long ones.

The running time then follows directly: *the number of states times the work per state*. Forty days with two options each is 80 steps. Two words of 1,000 letters with three options per cell is three million steps.

## Two templates and their invariant

*Top down* means writing the recursion and storing each result in a map, a technique called *memoisation*:

```text
memo = empty map
solve(state):
    if state is a base case: return its value
    if state is in memo: return memo[state]
    memo[state] = combine(solve(smaller) for each option)
    return memo[state]
```

*Bottom up* means filling a table in a chosen order:

```text
table[each base state] = its value
for each state, in an order where smaller states come first:
    table[state] = combine(table[smaller] for each option)
return table[the whole problem]
```

Both rest on one invariant: *whenever a cell is read, it already holds the final answer for its state*. Top down, the recursion guarantees it, since a call returns only a final answer. Bottom up, the loop order does, and choosing that order is the one extra decision it asks of you.

## Problem 1: No two shifts in a row

Each day offers a shift with a known rate of pay, but you cannot work two days in a row. How much can you earn?

With pay of 60, 90, 40, 30, 80 and 70 pounds over six days, the best is 190: days 1, 3 and 5, counting from 0 as the code does, for 90 + 30 + 70.

**The slow way.** Try every set of days with no two neighbours. Six days have 21 such sets, but 40 days have 268 million.

**The insight.** Look at the last day. Either you skip it and keep the best total up to the day before, or you work it and add its pay to the best total from two days before:

$$best_i = \max(best_{i-1},\; best_{i-2} + pay_i)$$

Here $best_i$ is the best total from the first $i$ days and $pay_i$ is the pay for the $i$-th of them. The base cases are $best_0 = 0$, since no days earn nothing, and $best_{-1} = 0$, so that working the very first day adds its pay to nothing.

Only the last two results are ever needed, so two variables can replace a whole table. `one_back` holds the best total so far, and `two_back` holds the best total as it stood one day earlier.

| Day | Pay | Skip: `one_back` | Work: `two_back` + pay | New `one_back` | New `two_back` |
| --- | --- | --- | --- | --- | --- |
| 0 | 60 | 0 | 0 + 60 = 60 | 60 | 0 |
| 1 | 90 | 60 | 0 + 90 = 90 | 90 | 60 |
| 2 | 40 | 90 | 60 + 40 = 100 | 100 | 90 |
| 3 | 30 | 100 | 90 + 30 = 120 | 120 | 100 |
| 4 | 80 | 120 | 100 + 80 = 180 | 180 | 120 |
| 5 | 70 | 180 | 120 + 70 = 190 | 190 | 180 |

### Python
```python
def best_earnings(pay):
    two_back = one_back = 0
    for amount in pay:
        two_back, one_back = one_back, max(one_back, two_back + amount)
    return one_back
```

### JavaScript
```javascript
function bestEarnings(pay) {
  let twoBack = 0;
  let oneBack = 0;
  for (const amount of pay) {
    [twoBack, oneBack] = [oneBack, Math.max(oneBack, twoBack + amount)];
  }
  return oneBack;
}
```

Both variables must change at once, which is why the code assigns them together. Updating `one_back` first and then setting `two_back = one_back` would copy the new value instead of the old one.

**Complexity.** $O(n)$ time, one step per day, and $O(1)$ extra space.

Taking the highest paid shift first does not work. With pay of 5, 6 and 5, it earns 6, while the two outer days earn 10. On the six-day example it takes day 1 for 90 and day 4 for 80; those two rule out every other day, and it stops at 170.

**Edge cases.** An empty list earns 0, and a single day earns its pay. A shift with negative pay is never taken, because skipping is always an option and `max` keeps it. To report which days to work, see the first exercise at the end.

## Top down or bottom up?

Writing the recursion and caching its results gives the same running time. Top down is often easier to write and only visits the cases it needs. Bottom up avoids deep recursion and makes it easy to throw away old rows.

Here is the shift problem written top down. The inner function is the recurrence almost word for word.

### Python
```python
import functools


def best_earnings_top_down(pay):
    @functools.cache
    def best(i):
        if i <= 0:
            return 0
        return max(best(i - 1), best(i - 2) + pay[i - 1])

    return best(len(pay))
```

### JavaScript
```javascript
function bestEarningsTopDown(pay) {
  const memo = new Map();
  function best(i) {
    if (i <= 0) return 0;
    if (memo.has(i)) return memo.get(i);
    const value = Math.max(best(i - 1), best(i - 2) + pay[i - 1]);
    memo.set(i, value);
    return value;
  }
  return best(pay.length);
}
```

This version has a weakness the loop does not: the first call goes down a chain of `n` nested calls before any returns. Python stops at a depth of about 1,000 by default, so it raises a `RecursionError` on 1,000 days, while `best_earnings` handles a million.

| | Top down | Bottom up |
| --- | --- | --- |
| Writing it | Copy the recurrence almost word for word | Also choose an order for filling the cells |
| Cells computed | Only those reachable from the question | Every cell, needed or not |
| Long inputs | Recursion depth equals the longest chain of calls | No recursion at all |
| Saving memory | Hard: the cache keeps everything | Easy: keep only the rows the formula reads |

Start top down when the order is unclear or most states are never needed; switch to bottom up when inputs are long or memory matters. In an interview, either is fine.

## Problem 2: Fewest tokens for the change

A car park's pay machine gives change in tokens worth 1, 3 and 4 units. What is the fewest number of tokens that make up an amount exactly? Return nothing if it cannot be done. The token values are invented for the example.

For an amount of 6 the answer is 2: two tokens worth 3. Paying the largest token first gives 4 + 1 + 1, which is three tokens. Chapter 14, Greedy Choices, returns to this example to show why "largest first" is a guess, not a rule.

**The slow way.** Choose a token and recurse on the rest. Each level has three options and the depth can reach the amount, so the calls grow exponentially.

**The insight.** Look at the last token paid. If it was worth `t`, the rest, `v - t`, must itself have been paid with as few tokens as possible:

$$fewest_v = 1 + \min_{t \le v} fewest_{v - t}$$

The base case is $fewest_0 = 0$. An amount that cannot be made holds infinity, so the minimum ignores it and adding 1 leaves it infinite. That one choice removes every special case from the loop.

| Amount `v` | `fewest[v-1]` | `fewest[v-3]` | `fewest[v-4]` | `fewest[v]` | One best way |
| --- | --- | --- | --- | --- | --- |
| 0 | | | | 0 | nothing |
| 1 | 0 | | | 1 | 1 |
| 2 | 1 | | | 2 | 1 + 1 |
| 3 | 2 | 0 | | 1 | 3 |
| 4 | 1 | 1 | 0 | 1 | 4 |
| 5 | 1 | 2 | 1 | 2 | 4 + 1 |
| 6 | 2 | 1 | 2 | 2 | 3 + 3 |

Each row reads three cells above it and adds 1 to the smallest. At an amount of 6, the cell for 3 holds 1, so ending with a 3 gives 2, while ending with a 4 leaves 2, which needs two tokens, and gives 3.

### Python
```python
def fewest_tokens(amount, tokens):
    if amount < 0:
        return None
    fewest = [0] + [float("inf")] * amount
    for value in range(1, amount + 1):
        for token in tokens:
            if token <= value and fewest[value - token] + 1 < fewest[value]:
                fewest[value] = fewest[value - token] + 1
    return None if fewest[amount] == float("inf") else fewest[amount]
```

### JavaScript
```javascript
function fewestTokens(amount, tokens) {
  if (amount < 0) return null;
  const fewest = new Array(amount + 1).fill(Infinity);
  fewest[0] = 0;
  for (let value = 1; value <= amount; value++) {
    for (const token of tokens) {
      if (token <= value && fewest[value - token] + 1 < fewest[value]) {
        fewest[value] = fewest[value - token] + 1;
      }
    }
  }
  return fewest[amount] === Infinity ? null : fewest[amount];
}
```

**Complexity.** $O(a \cdot k)$ time for an amount $a$ and $k$ token values, and $O(a)$ space. This is called *pseudo-polynomial*: it grows with the *value* of the amount, not the number of its digits, so an amount of a billion needs a billion cells.

**Edge cases.** An amount of 0 needs 0 tokens, and a negative amount returns nothing. Some amounts cannot be made: with tokens worth 4 and 6, every total is even, so 11 returns nothing. Token values must be positive; a negative one would read past the start of the table.

## Problem 3: Lanterns with no three lit in a row

A harbour has a row of `n` lanterns. To save power, the town's rule is that no three neighbouring lanterns may be lit at the same time. How many patterns of lit and dark lanterns obey the rule? The rule is invented for the example.

For 3 lanterns there are $2^3 = 8$ patterns, and only "lit, lit, lit" breaks the rule, so the answer is 7. For 4 lanterns it is 13.

**The slow way.** Generate all $2^n$ patterns and check each one. For 40 lanterns that is over a trillion patterns.

**The insight.** Look at the last lantern. If it is dark, anything allowed before it stays allowed. If it is lit, it depends on how many lit lanterns end the row before it: after none or one, lighting another is fine; after two, it is not. So "the first `i` lanterns" is not enough as a state; it must also say how many lit lanterns end the row, 0, 1 or 2. Keep three counts:

- `ends_dark`: any shorter row, plus a dark lantern;
- `ends_one`: a shorter row ending dark, plus a lit lantern;
- `ends_two`: a shorter row ending in one lit lantern, plus a lit lantern.

Figure 2 shows these moves as a small machine with three states.

![Three states, by the number of lit lanterns at the end of the row](13-lantern-states.svg)
<p align="center">Figure 2: A dark lantern always returns to the first state; a lit one moves one state to the right, and the last state has no move for a lit lantern</p>

To start, the empty row counts as one row ending dark, as if a dark lantern stood before the first one.

| Lanterns | Ends dark | Ends one lit | Ends two lit | Total |
| --- | --- | --- | --- | --- |
| 0 | 1 | 0 | 0 | 1 |
| 1 | 1 | 1 | 0 | 2 |
| 2 | 2 | 1 | 1 | 4 |
| 3 | 4 | 2 | 1 | 7 |
| 4 | 7 | 4 | 2 | 13 |
| 5 | 13 | 7 | 4 | 24 |
| 6 | 24 | 13 | 7 | 44 |

Each new "ends dark" is the previous total, and the other two counts shift one place to the right. So each total is the sum of the three totals before it: 44 = 24 + 13 + 7.

### Python
```python
def lantern_rows(n):
    if n < 0:
        return 0
    ends_dark, ends_one, ends_two = 1, 0, 0
    for _ in range(n):
        ends_dark, ends_one, ends_two = ends_dark + ends_one + ends_two, ends_dark, ends_one
    return ends_dark + ends_one + ends_two
```

### JavaScript
```javascript
function lanternRows(n) {
  if (n < 0) return 0;
  let endsDark = 1;
  let endsOne = 0;
  let endsTwo = 0;
  for (let i = 0; i < n; i++) {
    [endsDark, endsOne, endsTwo] = [endsDark + endsOne + endsTwo, endsDark, endsOne];
  }
  return endsDark + endsOne + endsTwo;
}
```

**Complexity.** $O(n)$ time and $O(1)$ space.

**Edge cases.** No lanterns give one pattern, the empty one; a negative count gives 0. The counts grow by a factor of about 1.84 per lantern. Python's integers have no limit, but a JavaScript number holds whole numbers exactly only up to $2^{53}$, about $9 \times 10^{15}$. Sixty lanterns give about $8.6 \times 10^{15}$ patterns, just under it; from 61 on, the JavaScript answer is rounded. Use `BigInt`, or do what interviews usually ask and report the count modulo a prime such as 1,000,000,007, taking the remainder after each addition.

The lesson reaches beyond lanterns: when a rule looks back at recent choices, put exactly what it looks at into the state. "At most `k` lit in a row" needs `k + 1` counts and runs in $O(nk)$.

## Problem 4: Two sequences at once

Two recipes list their steps in order. How many steps can you match up between them without changing either order?

The first recipe is chop, fry, stir, serve; the second is chop, stir, salt, serve. Three steps match in order: chop, stir and serve. This is known as the *longest common subsequence*, where a *subsequence* keeps the order of the items but may skip some.

**The slow way.** Try every subset of the first recipe's steps, $2^m$ of them, and check whether each appears in order in the second recipe. That is $O(2^m \cdot n)$, already a million checks for a 20-step recipe.

**The insight.** Compare the last step of each. If they are the same, match them and shorten both recipes. If not, at least one of the two is unmatched, so drop one or the other and keep the better result.

$$shared_{i,j} = \begin{cases} shared_{i-1,j-1} + 1 & \text{if } first_i = second_j \\ \max(shared_{i-1,j},\; shared_{i,j-1}) & \text{otherwise} \end{cases}$$

Here $shared_{i,j}$ is the answer for the first $i$ steps of one recipe and the first $j$ of the other, and an empty recipe shares nothing: $shared_{0,j} = shared_{i,0} = 0$. Matching equal last steps is always safe, because any matching that leaves one of them unused can swap it in without getting shorter.

![A grid comparing two recipes with the shared count in each cell](shared-steps.svg)
<p align="center">Figure 3: Each cell holds the answer for the steps up to that row and column</p>

In Figure 3 the shaded cells are the matches on the best path: chop with chop gives 1, stir with stir gives 2, and serve with serve gives 3.

### Python
```python
def shared_steps(first, second):
    above = [0] * (len(second) + 1)
    for step in first:
        row = [0]
        for j, other in enumerate(second):
            if step == other:
                row.append(above[j] + 1)
            else:
                row.append(max(above[j + 1], row[j]))
        above = row
    return above[-1]
```

### JavaScript
```javascript
function sharedSteps(first, second) {
  let above = new Array(second.length + 1).fill(0);
  for (const step of first) {
    const row = [0];
    second.forEach((other, j) => {
      row.push(step === other ? above[j] + 1 : Math.max(above[j + 1], row[j]));
    });
    above = row;
  }
  return above[above.length - 1];
}
```

For recipes of $m$ and $n$ steps this takes $O(mn)$ time. Keeping one row at a time brings the memory down to $O(n)$.

`above` is the finished previous row and `row` the one being built. Both start with an extra 0 for the empty recipe, so `above[j]` is the cell diagonally up and left of the new cell, `above[j + 1]` is directly above, and `row[j]` is to the left.

**Getting the steps back.** A cook wants the shared steps themselves, not just their number. That needs the whole table, so that you can walk back from the bottom-right corner, retracing the choice behind each cell: when the steps match, take the step and move diagonally; otherwise move towards the larger neighbour, since that is where the value came from.

### Python
```python
def shared_step_list(first, second):
    m, n = len(first), len(second)
    table = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m):
        for j in range(n):
            if first[i] == second[j]:
                table[i + 1][j + 1] = table[i][j] + 1
            else:
                table[i + 1][j + 1] = max(table[i][j + 1], table[i + 1][j])
    steps = []
    i, j = m, n
    while i > 0 and j > 0:
        if first[i - 1] == second[j - 1]:
            steps.append(first[i - 1])
            i -= 1
            j -= 1
        elif table[i - 1][j] >= table[i][j - 1]:
            i -= 1
        else:
            j -= 1
    steps.reverse()
    return steps
```

### JavaScript
```javascript
function sharedStepList(first, second) {
  const m = first.length;
  const n = second.length;
  const table = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i < m; i++) {
    for (let j = 0; j < n; j++) {
      table[i + 1][j + 1] = first[i] === second[j]
        ? table[i][j] + 1
        : Math.max(table[i][j + 1], table[i + 1][j]);
    }
  }
  const steps = [];
  let i = m;
  let j = n;
  while (i > 0 && j > 0) {
    if (first[i - 1] === second[j - 1]) {
      steps.push(first[i - 1]);
      i--;
      j--;
    } else if (table[i - 1][j] >= table[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  return steps.reverse();
}
```

On the recipes, the walk takes serve. Then stir and salt differ; the cell above holds 1 and the cell to the left 2, so it moves left to stir and stir, and takes stir. Fry and chop differ, the cell above holds 1 and the one to the left 0, so it moves up and takes chop. Reversed: chop, stir, serve.

**Complexity.** Both versions take $O(mn)$ time. The list version needs $O(mn)$ memory for the table, since the walk back can visit any row.

**Edge cases.** An empty recipe gives 0 and an empty list. When several shared lists are equally long, the walk returns one of them, and the `>=` in the tie decides which. Steps are compared exactly, so "Stir" and "stir" differ; normalise them first if they should match.

## Problem 5: How far a spelling is from the right one

A children's spelling app shows how many single-letter changes separate an attempt from the right spelling. A change means inserting a letter, deleting one, or replacing one letter with another. This count is called the *edit distance*, or Levenshtein distance after the mathematician who described it.

The attempt "skool" is 2 changes from "school": replace the k with a c, then insert an h. The attempt "nite" is 3 changes from "night".

**The slow way.** Search over sequences of edits, trying every change at every position. The number of sequences explodes long before the words reach ten letters.

**The insight.** Compare the last letters, as in Problem 4. If they are the same, they need no change, and the answer is the distance between the shorter words. If not, the last change at the end was one of three:

- replace the attempt's last letter with the right one: $d_{i-1,j-1} + 1$;
- delete the attempt's last letter: $d_{i-1,j} + 1$;
- insert the right last letter at the end: $d_{i,j-1} + 1$.

Here $d_{i,j}$ is the distance between the first $i$ letters of the attempt and the first $j$ letters of the right spelling. The base cases are the edges of the table: turning $i$ letters into nothing takes $i$ deletions, and turning nothing into $j$ letters takes $j$ insertions.

![The edit table for skool and school, with the cheapest path shaded](13-edit-grid.svg)
<p align="center">Figure 4: Each cell is the distance between the beginnings of the two words; the shaded path is one cheapest sequence of changes</p>

Read the shaded path in Figure 4 from the top left. The s's match at no cost; k against c is a replacement, costing 1; a step right along the k row inserts the h, costing 1 more; and o, o and l match diagonally, so the total stays at 2.

### Python
```python
def spelling_edits(attempt, correct):
    above = list(range(len(correct) + 1))
    for i, letter in enumerate(attempt, 1):
        row = [i]
        for j, other in enumerate(correct, 1):
            if letter == other:
                row.append(above[j - 1])
            else:
                row.append(1 + min(above[j - 1], above[j], row[j - 1]))
        above = row
    return above[-1]
```

### JavaScript
```javascript
function spellingEdits(attempt, correct) {
  let above = Array.from({ length: correct.length + 1 }, (_, j) => j);
  for (let i = 1; i <= attempt.length; i++) {
    const row = [i];
    for (let j = 1; j <= correct.length; j++) {
      if (attempt[i - 1] === correct[j - 1]) row.push(above[j - 1]);
      else row.push(1 + Math.min(above[j - 1], above[j], row[j - 1]));
    }
    above = row;
  }
  return above[correct.length];
}
```

The first `above` is the top row, 0 to `n`: building each beginning of the right spelling from nothing. Each new row starts with `i`, the cost of deleting `i` letters. Then `above[j - 1]` is diagonal, `above[j]` is above, and `row[j - 1]` is to the left, as in Problem 4.

**Complexity.** $O(mn)$ time and $O(n)$ space for words of $m$ and $n$ letters.

**Edge cases.** If either word is empty, the distance is the length of the other. Identical words give 0. Swapping two neighbouring letters, as in "freind", costs 2 here, one replacement for each letter. A common variant counts such a swap as a single change, with a fourth option that looks two cells back in both directions.

## Problem 6: Workshops within a grant

A village hall has a grant of 6 (thousand pounds) and four possible workshops, each with a cost and a number of places. Each workshop can be run once or not at all. Which set offers the most places within the grant? The figures are invented for the example.

| Workshop | Cost | Places | Places per unit of cost |
| --- | --- | --- | --- |
| Pottery | 4 | 50 | 12.5 |
| Bread | 3 | 36 | 12 |
| Bike repair | 3 | 36 | 12 |
| First aid | 2 | 15 | 7.5 |

The answer is 72 places: bread and bike repair, for a cost of 6. Choosing by value for money takes pottery first, then has 2 left, which only buys first aid, for 65 places. This problem is known as the *0/1 knapsack*: each item is either in, 1, or out, 0.

**The slow way.** Try all $2^n$ sets of workshops. With 30 workshops that is about a billion sets.

**The insight.** Look at the last workshop. Either it is not run, and the answer is the best from the others with the same budget, or it is run, and the answer is its places plus the best from the others with its cost removed from the budget:

$$best_{i,b} = \max(best_{i-1,b},\; best_{i-1,b-cost_i} + places_i)$$

The state is two numbers: how many workshops have been considered, and the budget available. Each row of the table reads only the row above, so one row is enough, with one catch: scan the budget from high to low. Going downwards, the cell at `budget - cost` has not yet been updated for the current workshop, so each workshop is counted at most once.

| After considering | b = 0 | 1 | 2 | 3 | 4 | 5 | 6 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| nothing | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| pottery | 0 | 0 | 0 | 0 | 50 | 50 | 50 |
| bread | 0 | 0 | 0 | 36 | 50 | 50 | 50 |
| bike repair | 0 | 0 | 0 | 36 | 50 | 50 | 72 |
| first aid | 0 | 0 | 15 | 36 | 50 | 51 | 72 |

The 72 appears when bike repair meets a budget of 6: its 36 places plus bread's 36 in the cell for 3.

Had the loop gone upwards, the bread row would already have put 36 in the cell for 3 before reaching the cell for 6, and reading it there would run bread twice. That upward loop is exactly right for Problem 2, where tokens can be reused. The direction of one loop is the whole difference between "each at most once" and "as many as you like".

### Python
```python
def best_workshops(costs, places, grant):
    if grant < 0:
        return 0
    best = [0] * (grant + 1)
    for cost, seats in zip(costs, places):
        for budget in range(grant, cost - 1, -1):
            best[budget] = max(best[budget], best[budget - cost] + seats)
    return best[grant]
```

### JavaScript
```javascript
function bestWorkshops(costs, places, grant) {
  if (grant < 0) return 0;
  const best = new Array(grant + 1).fill(0);
  for (let w = 0; w < costs.length; w++) {
    for (let budget = grant; budget >= costs[w]; budget--) {
      best[budget] = Math.max(best[budget], best[budget - costs[w]] + places[w]);
    }
  }
  return best[grant];
}
```

**Complexity.** $O(n \cdot g)$ time for $n$ workshops and a grant of $g$, and $O(g)$ space. Like Problem 2, this is pseudo-polynomial.

**Edge cases.** A negative grant buys nothing. A free workshop is added exactly once, because at each budget the loop reads its own cell before overwriting it. Costs must be whole numbers, since they index the table; prices in pence make the table 100 times longer than prices in pounds. When costs are huge but places are few, turn the table around: index it by places and store the least cost that reaches them.

## Problem 7: Cutting a beam in the cheapest order

A timber yard must cut a 10-metre beam at marks 2, 4 and 7 metres from one end. The saw is charged by the length of the piece being cut, so cutting the whole 10-metre beam costs 10, wherever the cut falls. The order of the cuts changes the total. What is the cheapest order? The pricing is invented for the example.

| Order of cuts | Pieces cut | Total |
| --- | --- | --- |
| 2, 4, 7 | 10, 8, 6 | 24 |
| 2, 7, 4 | 10, 8, 5 | 23 |
| 4, 2, 7 | 10, 4, 6 | 20 |
| 4, 7, 2 | 10, 6, 4 | 20 |
| 7, 2, 4 | 10, 7, 5 | 22 |
| 7, 4, 2 | 10, 7, 4 | 21 |

The cheapest is 20, cutting at 4 first.

**The slow way.** Try every order of the $m$ marks: $m!$ orders, each simulated in $O(m)$. Twelve marks give 479 million orders.

**The insight.** Here the useful decision is a piece's *first* cut. Once a piece is cut at a mark, its two halves are independent: no cut in one affects the cost of the other. So the state is a piece, described by its two ends, and its answer is its length plus the best way to finish both halves:

$$cost_{l,r} = (p_r - p_l) + \min_{l < k < r} (cost_{l,k} + cost_{k,r})$$

The points $p$ are the beam's ends and the marks, sorted: 0, 2, 4, 7 and 10. $cost_{l,r}$ is the cheapest way to make every cut strictly between points $l$ and $r$; a piece with no mark inside costs 0. This shape is called *interval* or *range* dynamic programming, and a range needs its shorter sub-ranges first.

| Piece | Marks inside | Options for the first cut | Best |
| --- | --- | --- | --- |
| 0–4 | 2 | at 2: 4 + 0 + 0 | 4 |
| 2–7 | 4 | at 4: 5 + 0 + 0 | 5 |
| 4–10 | 7 | at 7: 6 + 0 + 0 | 6 |
| 0–7 | 2, 4 | at 2: 7 + 0 + 5 = 12; at 4: 7 + 4 + 0 = 11 | 11 |
| 2–10 | 4, 7 | at 4: 8 + 0 + 6 = 14; at 7: 8 + 5 + 0 = 13 | 13 |
| 0–10 | 2, 4, 7 | at 2: 10 + 0 + 13 = 23; at 4: 10 + 4 + 6 = 20; at 7: 10 + 11 + 0 = 21 | 20 |

### Python
```python
def cheapest_cuts(length, marks):
    points = [0] + sorted(marks) + [length]
    count = len(points)
    cost = [[0] * count for _ in range(count)]
    for gap in range(2, count):
        for left in range(count - gap):
            right = left + gap
            cost[left][right] = points[right] - points[left] + min(
                cost[left][mid] + cost[mid][right] for mid in range(left + 1, right)
            )
    return cost[0][count - 1]
```

### JavaScript
```javascript
function cheapestCuts(length, marks) {
  const points = [0, ...[...marks].sort((a, b) => a - b), length];
  const count = points.length;
  const cost = Array.from({ length: count }, () => new Array(count).fill(0));
  for (let gap = 2; gap < count; gap++) {
    for (let left = 0; left + gap < count; left++) {
      const right = left + gap;
      let cheapest = Infinity;
      for (let mid = left + 1; mid < right; mid++) {
        cheapest = Math.min(cheapest, cost[left][mid] + cost[mid][right]);
      }
      cost[left][right] = points[right] - points[left] + cheapest;
    }
  }
  return cost[0][count - 1];
}
```

`gap` is the distance between the two point indices. Neighbouring points, a gap of 1, cost 0 already, so the loop starts at 2. The JavaScript sort needs a comparison function, because the default sort compares numbers as text and puts 10 before 2.

**Complexity.** With $m$ marks there are $m + 2$ points, $O(m^2)$ pieces, and up to $m$ first cuts for each, so $O(m^3)$ time and $O(m^2)$ space. Twelve marks give 14 points and 364 combinations of a piece and its first cut, against 479 million orders.

**Edge cases.** With no marks the cost is 0, and with one mark it is the beam's length. Remove repeated marks and any mark at or beyond the ends first, since neither needs a cut. The same shape solves other "in what order" questions, such as merging neighbouring piles where each merge costs the size of the result.

## Variations

**Paths through a grid.** For a warehouse robot moving only right or down, the routes to a cell are the routes to the cell above plus those to the cell on the left, with blocked cells at 0.

**Subsets as states.** When the state must record which of a small set of items has been used, a whole number can hold that set, one bit per item. Chapter 15, Bits and Numbers, uses this to assign traders to stalls.

**Trees.** On a tree, each node's answer comes from its children's, so a walk that finishes the children before the parent fills the table in the right order. The shift problem on a tree, where no two neighbouring nodes may both be chosen, keeps two values per node: the best total with the node and the best without it.

## Common slips

- Base cases that do not mean what they say, such as setting the ways to pay 0 to 0 instead of 1.
- A state that forgets something the rule needs, such as how many lanterns are lit at the end of the row. The code runs and counts the wrong thing.
- Filling cells in an order that reads a cell before it is final.
- Scanning the budget upwards in a "use each item once" problem, which quietly lets items be used twice.
- Using 0 or -1 for "impossible" in a minimum, where it wins every comparison. Use infinity, or `None` with explicit checks.
- Trying to rebuild the choices after keeping only one row of the table. Keep the full table, or a record of each choice, if you need the path back.
- Counting arrangements in JavaScript past $2^{53}$ without `BigInt` or a modulus.

## Explaining it in an interview

Start with the brute force and its cost: "Trying every set of days is exponential." Then name the repeated work: "But the best total for the first 20 days is needed by every schedule that ends later, and it is the same each time."

Next, say the state and the recurrence in words before writing code: "Let `best[i]` be the most I can earn from the first `i` days. On day `i` I either rest, and get `best[i - 1]`, or work, and get the pay plus `best[i - 2]`." Give the base cases and the order, then the cost as states times work per state, and say whether the table can shrink.

### Follow-up questions

**Can you return the choices, not just the value?** Yes. Keep the full table, then walk back from the final cell, at each step finding which option produced the value, as in Problem 4. Alternatively, store the winning option in a second table as you fill the first.

**What if memory is tight, say an edit distance between two files of 100,000 lines?** One row is enough for the distance itself, $O(n)$ memory. Recovering the actual changes in linear memory is possible with a divide-and-conquer method known as Hirschberg's algorithm: find the middle of the best path with two half-size passes, then solve each half.

**Why does Problem 2 loop upwards and Problem 6 downwards?** Upwards, a cell can read a cell already updated for the same item, so the item can be used again, as unlimited tokens need. Downwards, every cell read still holds a value from before the item was considered, so the item is used at most once.

**What if the amounts in Problem 2 are around a billion?** The table is too large. For coin systems such as 1, 2, 5, 10, 20 and 50, largest first is optimal, and Chapter 14 shows how to test such a claim. For arbitrary values and a huge amount the problem is hard in general.

## Try it

1. **Return the days worked, not just the earnings.**

   *Hint:* keep the whole table of `best` values and walk back.

   *Solution:* fill `best[0..n]` as in Problem 1. Then start at `i = n`. If `best[i] == best[i - 1]`, day `i - 1` was not needed, so move to `i - 1`. Otherwise day `i - 1` was worked: record it and jump to `i - 2`, since its neighbour cannot be worked. Reverse the recorded days at the end. With pay 60, 90, 40, 30, 80 and 70, the walk records days 5, 3 and 1.

2. **Count the ways to pay an amount exactly with a set of coins, using each coin as often as you like.**

   *Hint:* count instead of minimising, and be careful about what counts as "different".

   *Solution:* set `ways[0] = 1` and everything else to 0. For each coin in turn, for each amount from the coin's value upwards, add `ways[amount - coin]` to `ways[amount]`. With coins 1, 2 and 5 and an amount of 5 this gives 4: 5, 2 + 2 + 1, 2 + 1 + 1 + 1, and five 1s. The loop order matters. With the coins outside, each combination is counted once; with the amounts outside, 2 + 1 + 1 + 1 and 1 + 2 + 1 + 1 count separately, and the answer becomes 9.

3. **The longest rising sequence of readings.** A weather station logs a reading each hour. Find the longest sequence of readings, not necessarily consecutive, in which each is higher than the one before.

   *Hint:* let `rise[i]` be the longest such sequence that ends at reading `i`.

   *Solution:* `rise[i]` is 1 plus the largest `rise[j]` over earlier, lower readings `j`, or 1 if there are none; the answer is the largest `rise[i]`. With readings 12, 15, 11, 14, 18, 13, 16 and 19, the values are 1, 2, 1, 2, 3, 2, 3 and 4, so the answer is 4, for example 12, 14, 16, 19. This is $O(n^2)$; keeping the smallest last reading for each length and placing each new reading by binary search, from Chapter 6, gives $O(n \log n)$.

4. **Splitting a run-together tag.** A bakery's social media tag lost its spaces: "bakesaleoff". Given a list of words, can it be split into words from the list?

   *Hint:* let `can[i]` say whether the first `i` letters can be split.

   *Solution:* `can[0]` is true. `can[i]` is true if some earlier `j` has `can[j]` true and the letters from `j` to `i` form a word on the list. With the words bake, bakes, sale, ale and off, `can[11]` is true, through "bake sale off" or "bakes ale off". That is $O(n^2)$ slices, each looked up in a set.

## Summary

Dynamic programming turns an exponential search into a table by noticing that the same smaller problems keep coming back. To find the recursion, look at the last decision, list its options, and describe what each leaves behind as a state. If a rule looks back at earlier choices, put exactly what it looks at into the state. Then write the recurrence, check the base cases against their meaning, and fill the table in an order where every cell is final before it is read.

The running time is the number of states times the work per state. Memory can often shrink to one or two rows, unless you need to walk back for the choices. Top down is quick to write; bottom up avoids deep recursion. In an interview, the recurrence is the part worth saying out loud first.
