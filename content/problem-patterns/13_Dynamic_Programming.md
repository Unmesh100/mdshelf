# 13. Dynamic Programming

Dynamic programming is recursion that does not repeat itself. It applies when a problem breaks into smaller versions of itself and the same small versions keep turning up.

The difference is not small. The plainest recursive answer to the first problem below makes about 536 million calls for 40 days; storing each answer the first time it is worked out leaves one piece of work per day. This chapter gives a routine for finding the recursion, two templates for coding it, and eighteen problems. The first seven cover the shapes met most often: a line of choices, an amount to make up, a count that remembers the recent past, two sequences side by side, a shared budget, and ranges that split in two. The other eleven each add one idea to those shapes, such as an opponent, a forecast, a tree or a set.

## How to read this chapter

The chapter is long, and it is built to be read in pieces. Most problems stand on their own once you have read as far as Problem 1, and those that build on another say which.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to Problem 3, then Problems 6 and 4, then exercises 1, 2 and 5 | 20 minutes |
| Second | Problems 5 and 7, the two sections on states and proofs that follow them, then Problems 8 to 14 | 35 minutes |
| Third | Problems 15 to 18, the measurements, the section on smaller tables, and the harder exercises | 30 minutes |
| The night before an interview | The routine, the debugging clinic, the twelve descriptions in "Which pattern is it?", and the two mock interviews | 25 minutes |

Problems 8 to 18 run roughly from easier to harder, and each opens with the setting and an example. Stop there and spend ten minutes with a pencil before reading on. You are looking for one thing only, a sentence of the form "let `best[...]` be ...". If you find it, the rest of the section confirms the details. If you do not, read as far as the paragraph that names the state, then stop again and write the recurrence yourself. Reading a recurrence is easy and teaches little; finding one is the skill.

Every listing is given in Python and JavaScript, and the two behave alike unless the text says otherwise.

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
| "both sides play as well as they can" | A table of leads, where the sign changes with each turn |
| "expected", "on average", with a choice at each step | A table filled backwards from the end |
| "visit all of them", with at most about 18 things | A table over sets |

Three signals point elsewhere. If the question asks you to *list* every valid arrangement, the output itself can be exponential, and Chapter 12, Backtracking, is the tool. If one choice can be shown to be safe without looking ahead, Chapter 14, Greedy Choices, is shorter and faster. And a contiguous run with a rule that only gets worse as the run grows belongs to Chapter 2, Sliding Windows.

### Two properties to check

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

### What the limits tell you

In an interview or a contest the sizes are given, or you can ask for them, and they say a good deal about the state before you have found it. Plain Python manages something like ten to fifteen million small table steps a second, and JavaScript roughly 50 to 250 million; both ranges were measured with the listings of this chapter on one laptop. If the answer must come within a second or two, work backwards from the size:

| Size of the input | Affordable table | Likely state |
| --- | --- | --- |
| Up to about 18 items | $n^2 2^n$ | A set of items, perhaps with the last one |
| Up to about 200 | $n^3$ | A range, with a choice of split; or three numbers |
| Up to about 3,000 | $n^2$ | Two positions; or one position that looks back at all the others |
| 100,000 and more | $n$ or $n \log n$ | One position, with a constant or logarithmic step |
| `n` items and a budget `b`, with $n \cdot b$ below 10 million | $n b$ | How many items considered, and how much is left |
| One number with up to 18 digits | a few thousand steps | A place in the number, and what the rule remembers |

Read the table in both directions. If your state has two positions and the input has a million items, the state is wrong or the step is wasteful. If the input is limited to 16 items, somebody chose that number, and a table over sets is probably what they have in mind. An odd limit is a hint as well: a budget of at most 1,000 beside item values of up to a billion says "index by the budget, never by the value".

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

### Top down or bottom up?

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

When a rule looks back at recent choices, put exactly what it looks at into the state. "At most `k` lit in a row" needs `k + 1` counts and runs in $O(nk)$. The section "A test for your state", after Problem 7, turns that advice into a program.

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

**Edge cases.** A negative grant buys nothing. A free workshop is added exactly once, because at each budget the loop reads its own cell before overwriting it. Costs must be whole numbers, since they index the table; prices in pence make the table 100 times longer than prices in pounds. When costs are huge but places are few, turn the table around: index it by places and store the least cost that reaches them. The section "Smaller tables" does this in code.

### From a search to a table in four moves

Some people see a recurrence at once. If you do not, start from the search that tries everything and change it step by step. Here is the grant once more, as a search in the style of Chapter 12:

```text
search(i, spent, places_so_far):
    if i == n:
        record places_so_far if it is the largest yet
        return
    search(i + 1, spent, places_so_far)
    if spent + costs[i] <= grant:
        search(i + 1, spent + costs[i], places_so_far + places[i])
```

**Move 1: return a result instead of recording one.** Let the call answer "what is the most I can still add from here?" The total so far is then no longer needed on the way down. It only ever piled up; no decision looked at it. Out goes a parameter, and with it most of the different calls.

```text
search(i, spent):
    if i == n: return 0
    leave = search(i + 1, spent)
    if spent + costs[i] > grant: return leave
    return max(leave, places[i] + search(i + 1, spent + costs[i]))
```

**Move 2: check that the parameters that remain are the state.** Can the rest of the search depend on anything else, such as *which* workshops were taken? Here it cannot. If it could, the missing fact would have to become a parameter now.

**Move 3: count the different calls.** There are `n + 1` values of `i` and `grant + 1` of `spent`, so at most 35 for the village hall, and storing them is worth while. If the count comes out astronomical, stop: storing will not save you, and the state needs more thought. At this point you can add a cache and be finished.

**Move 4: turn the arrows round.** `search(i, ...)` reads only `search(i + 1, ...)`, so a loop with `i` going down from `n` fills every cell before it is read. The listing above takes the workshops in increasing order because its cells are about the first `i` workshops, where these are about the rest; both are right.

Move 1 is the one people miss. A search that carries its running total downwards can hardly ever be cached, because nearly every path arrives with a different total.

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

The cheapest is 20, cutting at 4 first. Figure 5 shows why: the first cut decides how long the later pieces are.

![Two ways to cut the same beam, drawn as the pieces that go under the saw](13-beam-orders.svg)
<p align="center">Figure 5: The same three cuts in two orders; each bar is a piece at the moment it is cut, and its length is the charge</p>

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

## A test for your state

The advice so far is to put into the state "whatever the rule looks at". That is good advice and hard to follow when the rule is awkward. There is a sharper version, and it can be run.

Two histories are allowed to share a state only if *everything that may follow one may also follow the other*. For the lanterns, the rows "dark, dark, lit" and "lit, dark, lit" have different pasts and the same future: after either, you may add a dark lantern, or one lit lantern but not two. They belong together. The rows "dark, dark, lit" and "dark, lit, lit" have different futures, since the second cannot take another lit lantern. A state that puts them together is broken, whatever else it gets right.

For short rows a program can compare the futures directly. Write a row as text, with `.` for dark and `*` for lit. The first function lists the rows a rule allows, the second lists what may follow a given row, and the third looks for two histories that your proposed state puts together although their futures differ.

### Python
```python
def rows_obeying(rule, length):
    rows = [""]
    for _ in range(length):
        rows = [row + mark for row in rows for mark in ".*"]
    return [row for row in rows if rule(row)]


def future_under(rule, row, ahead):
    return rows_obeying(lambda more: rule(row + more), ahead)


def first_state_clash(histories, state_of, future_of):
    seen = {}
    for history in histories:
        state, future = state_of(history), future_of(history)
        if state not in seen:
            seen[state] = (history, future)
        elif seen[state][1] != future:
            return seen[state][0], history
    return None
```

### JavaScript
```javascript
function rowsObeying(rule, length) {
  let rows = [""];
  for (let i = 0; i < length; i++) {
    rows = rows.flatMap((row) => [row + ".", row + "*"]);
  }
  return rows.filter(rule);
}

function futureUnder(rule, row, ahead) {
  return rowsObeying((more) => rule(row + more), ahead);
}

function firstStateClash(histories, stateOf, futureOf) {
  const seen = new Map();
  for (const history of histories) {
    const state = JSON.stringify(stateOf(history));
    const future = JSON.stringify(futureOf(history));
    if (!seen.has(state)) seen.set(state, [history, future]);
    else if (seen.get(state)[1] !== future) return [seen.get(state)[0], history];
  }
  return null;
}
```

With `rule` set to "the row does not contain `***`", take all 24 rows of five lanterns, look three lanterns ahead, and try four candidates for the state:

| Proposed state | Result |
| --- | --- |
| How many lanterns so far | Clash: `.....` and `....*` |
| Whether the last lantern is lit | Clash: `....*` and `...**` |
| The last two lanterns | No clash, 4 states |
| How many lit lanterns end the row | No clash, 3 states |

A clash is a counterexample you can say out loud in an interview: "if I keep only the last lantern, these two rows look the same, but only one of them can take another lit one".

The last two lines of the table both work, and one of them is wasteful. How few states could there be? As many as there are *different futures*, because histories with different futures must be kept apart and histories with the same future need not be. Collect the futures of all 24 rows in a set and it holds 3, so three states is the minimum and Problem 3 found it.

That count is worth having when the rule is less friendly. Take a night driver who may work at most two nights in any five in a row. The obvious state is the last four nights, since a new night completes a window with those four. With at most two worked, 11 patterns of four nights are possible, and the test finds no clash. But the set of futures holds 10. Two of the patterns must be interchangeable, and printing the groups shows which: "worked, off, off, off" and "four nights off". The night worked four nights ago can still share a window with tonight, but that window then holds two at most, and tomorrow it is gone. It can never forbid anything.

Two warnings. Look far enough ahead: with a look-ahead of one lantern, the test would merge "ends dark" with "ends one lit", because either may be followed by one lit lantern. As a rule of thumb, look as far ahead as the rule looks back. And the test covers what is *allowed*. If the past also changes what the future *earns*, compare lists of futures with their earnings attached.

## Why the table is right

An interviewer who asks "are you sure?" wants more than "it passes the examples". Three short arguments cover almost every table in this chapter. Each needs a condition, and each condition can be broken.

### The best value

Claim: `best_i`, computed as the best over the options of "value of the option plus the best of what it leaves", is the true best for state `i`.

The proof is by induction in the order the table is filled. Suppose every earlier cell is right. Two things need showing. *The table is not too low*: take a truly best answer and look at its last decision. It is one of the options, and the rest of the answer solves the smaller problem that option leaves. The rest cannot beat that smaller problem's best, so its value is at most the cell the formula reads, and the formula's result is at least the true best. *The table is not too high*: every number the formula considers comes from a real answer, namely the option added to a real best answer for the smaller problem. A real answer cannot beat the true best. So the two are equal.

Look at what the first half used. It replaced the rest of the answer by the best answer to the smaller problem, which is safe only if a better rest always makes a better whole.

**Drop that, and the table lies.** A mill tips some of its sacks together, fills as many 10-kilo bags as it can, and gives whatever is left over to the village kitchen. The kitchen would like the largest left-over, so it wants the total with the greatest remainder after dividing by 10. The sacks weigh 3, 4 and 5 kilos. Keep the best remainder for the first `i` sacks: 3 after one sack, then 7 from 3 + 4 after two. For the third sack the options are to leave it, 7, or to add it to the best so far, 7 + 5 = 12, which leaves 2. The table answers 7. But 4 + 5 = 9 leaves 9. The larger remainder made a worse start: the 7 pushed out the 4 that the third sack needed. The repair is to keep, for each possible remainder, whether it can be reached, instead of the best one alone. Exercise 6 does that.

### The count

Claim: if a cell adds up the counts of its options, it holds the number of different answers.

This needs the options to split the answers cleanly: every answer belongs to *exactly one* option, and each option's answers match one for one with the answers to the smaller problem. For the lanterns, a row of `i` lanterns ends in exactly one way, and removing the last lantern gives a shorter legal row that can be extended back in exactly one way.

**Drop "exactly one", and answers are counted twice.** The recurrence for shared steps in Problem 4 takes the *larger* of "drop the last step of the first recipe" and "drop the last step of the second". For a best value it does no harm that some matchings fall under both headings, because the largest of a list does not change when an entry is repeated. Turn the same recurrence into a count and it breaks. To count the ways to choose nothing at all from two recipes of one step each, the sum "drop one" plus "drop the other" gives 2, and there is one way to choose nothing. A counting version must subtract the matchings that fall under both, which is `ways[i-1][j-1]`.

This is the general difference between the two kinds of table. Overlapping options are harmless under `max`, `min` and "or", and wrong under `+`. Before you turn a working "best" recurrence into a "how many" one, check for overlap.

### The order

Claim: every cell is final before it is read.

It holds when the states can be put in an order in which each reads only earlier ones: shorter prefixes, smaller amounts, shorter ranges, smaller sets. In the language of Chapter 11, Graphs, draw an arrow from each state to those that read it; the drawing must have no loops, and the table is filled in one of its topological orders.

**Drop that, and no order works.** Suppose the car park's machine in Problem 2 also *swapped* tokens, a 4 for a 3 and a 1, or the other way round. Now the fewest moves to reach a pile of tokens depends on piles that depend on it. Two states each wait for the other, top-down code recurses forever, and bottom-up code reads cells that are not final. When moves can go round in circles, the problem is a shortest path, and the breadth-first search or Dijkstra's method of Chapter 11 settles the states in order of distance instead of size.

### Saying it in a minute

You will not recite a proof. You can say: "Every valid answer ends in one of these two ways, they don't overlap, and after either one the rest is the same problem on a shorter prefix, so the best rest is all I need." That sentence contains all three conditions, and it is worth practising on each problem below.

## Problem 8: Heating a greenhouse through a cold week

A nursery has one greenhouse heater. Each night it is either on or off. If it is on, the night costs that night's fuel. If it is off, the night costs whatever the frost kills. Lighting the burner after it has been off costs extra, for the gas that brings the boiler up to heat. The heater starts the week off. Which nights should it run, for the lowest total cost?

Here are eight nights, with illustrative costs in pounds. Lighting the burner costs 4.

| Night | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Fuel if on | 3 | 2 | 4 | 4 | 2 | 3 | 3 | 2 |
| Loss if off | 4 | 0 | 9 | 8 | 1 | 7 | 6 | 0 |

**A plausible rule.** Run the heater on every night when fuel is cheaper than the loss: nights 0, 2, 3, 5 and 6. That lights the burner three times and costs 17 in fuel, 12 in lighting and 1 in lost plants, 30 in all. A more careful rule adds the lighting cost to the comparison each evening. It leaves the heater off on night 0, lights it on night 2, turns it off on night 4 because 1 is less than 2, and then finds on night 5 that being off costs 7 and lighting costs 3 + 4 = 7. Depending on how it breaks that tie, it pays 27 or 30 in all. The best is 24.

Both rules fail for the same reason. Whether to burn 2 pounds of fuel on the mild night 4 depends on night 5, and whether night 5 needs a fresh start depends on night 4. Neither night can be settled alone.

**The insight.** Ask what the rest of the week needs to know about the past. It does not need the bill so far, or which nights were spent heating. It needs one fact: is the burner lit now? So keep two numbers for each night, the cheapest way to finish it with the heater off and the cheapest way to finish it with the heater on:

$$off_i = \min(off_{i-1},\; on_{i-1}) + loss_i$$
$$on_i = \min(on_{i-1},\; off_{i-1} + start) + fuel_i$$

Before the first night, $off = 0$ and $on = \infty$, because the week cannot begin with the burner lit. Compare the lantern machine of Figure 2. There, too, the state said what mode the row was in; here the moves between modes carry a price.

![Two rows of cells, heater off and heater on, one column per night, with the cheapest path picked out](13-heater-modes.svg)
<p align="center">Figure 6: The cheapest total for ending each night off (top row) and on (bottom row); the shaded cells are the best plan, which stays lit through the mild night 4</p>

On night 4 the bottom row holds 18 and the top row 17, so a rule that looked only at tonight would switch off. One night later the order has turned round, 21 against 24, because the path that switched off must now either lose 7 pounds of plants or pay to relight.

**Remembering the choice.** Problem 4 recovered its answer by walking back through the table and working out which neighbour each value came from. When a cell has several candidate sources and a little arithmetic on each, it is simpler to write the source down as the cell is filled. For each night the code records which mode the night before was in, once for ending off and once for ending on. The walk back then needs no arithmetic at all.

### Python
```python
def cheapest_nights(fuel, losses, start_up):
    off, on = 0, float("inf")
    came_from = []
    for burn, loss in zip(fuel, losses):
        before_off = "off" if off <= on else "on"
        before_on = "on" if on <= off + start_up else "off"
        came_from.append((before_off, before_on))
        off, on = min(off, on) + loss, min(on, off + start_up) + burn
    state = "off" if off <= on else "on"
    plan = []
    for before_off, before_on in reversed(came_from):
        plan.append(state)
        state = before_off if state == "off" else before_on
    return min(off, on), plan[::-1]
```

### JavaScript
```javascript
function cheapestNights(fuel, losses, startUp) {
  let off = 0;
  let on = Infinity;
  const cameFrom = [];
  for (let night = 0; night < fuel.length; night++) {
    cameFrom.push({
      off: off <= on ? "off" : "on",
      on: on <= off + startUp ? "on" : "off",
    });
    [off, on] = [Math.min(off, on) + losses[night], Math.min(on, off + startUp) + fuel[night]];
  }
  let state = off <= on ? "off" : "on";
  const plan = [];
  for (let night = fuel.length - 1; night >= 0; night--) {
    plan.push(state);
    state = cameFrom[night][state];
  }
  return [Math.min(off, on), plan.reverse()];
}
```

On the example this returns 24 with the plan off, off, on, on, on, on, on, off.

**Complexity.** Two states a night and two options for each: $O(n)$ time. The costs alone need $O(1)$ space; the recorded sources need $O(n)$. With `k` modes instead of two, such as off, low and high, each night compares every mode with every previous mode, for $O(nk^2)$.

**Edge cases.** With no nights the cost is 0 and the plan is empty. A lighting cost of 0 makes the nights independent, and the per-night rule is then right, which makes a good test. In Python `float("inf")` compares correctly with whole numbers and disappears as soon as a real cost beats it, so the results stay whole.

**The same shape elsewhere.** A machine that takes a day to change over between products, a worker who may be at one of two sites, a share that is either held or not: each has a small set of modes, a price for staying in a mode, and a price for changing. Draw the modes as boxes and the moves as arrows, price the arrows, and the recurrence is the picture read aloud: each box takes the best of the arrows coming in.

## Problem 9: The library van that never stops twice running

A library van spends each weekday in one of several villages. The librarian has an estimate of how many books would be borrowed in each village on each day. The council's one condition is that the van must not spend two days running in the same village. What is the most loans the van can hope for?

| Day | Ashby | Birk | Cole |
| --- | --- | --- | --- |
| Monday | 40 | 25 | 30 |
| Tuesday | 55 | 20 | 35 |
| Wednesday | 30 | 45 | 10 |
| Thursday | 50 | 15 | 40 |

The best day-by-day choices are Ashby, Ashby, Birk, Ashby, for 190 loans, but the first two break the condition. Choosing the best allowed village each morning gives Ashby, Cole, Birk, Ashby: 40 + 35 + 45 + 50 = 170. The best plan is Cole, Ashby, Birk, Ashby, for 30 + 55 + 45 + 50 = 180. It gives up 10 loans on Monday to have 20 more on Tuesday.

**The state.** Tomorrow's choice depends on where the van is today, so `best[v]` is the most loans up to today with the van in village `v` today. Each new value is today's estimate plus the best of yesterday's values for the *other* villages. With `k` villages and `n` days that is $k$ states a day and $k - 1$ options each, $O(nk^2)$ in all. Try every plan and there are $k(k-1)^{n-1}$ of them.

For a handful of villages that would do. Suppose instead that the setting is a satellite picking one of 5,000 targets on each of 1,000 passes. Then $nk^2$ is 25 billion steps, and the work inside each state is worth a second look.

**The insight.** Every village asks nearly the same question of yesterday's row: "what is your best value, not counting mine?" For all villages but one, the answer is the row's maximum. For the one village that holds the maximum, the answer is the runner-up. So two numbers and a name replace the whole row: the best total, the village it belongs to, and the second-best total.

| Day | Ashby | Birk | Cole | Best | At | Runner-up |
| --- | --- | --- | --- | --- | --- | --- |
| Monday | 40 | 25 | 30 | 40 | Ashby | 30 |
| Tuesday | 30 + 55 = 85 | 40 + 20 = 60 | 40 + 35 = 75 | 85 | Ashby | 75 |
| Wednesday | 75 + 30 = 105 | 85 + 45 = 130 | 85 + 10 = 95 | 130 | Birk | 105 |
| Thursday | 130 + 50 = 180 | 105 + 15 = 120 | 130 + 40 = 170 | 180 | Ashby | 170 |

On Tuesday, Ashby cannot build on its own 40, so it builds on the runner-up, Cole's 30. That one cell is where the plan gives up Monday's best village.

### Python
```python
def most_loans(loans):
    top, top_village, runner_up = 0, None, 0
    for today in loans:
        best, best_village, second = float("-inf"), None, float("-inf")
        for village, expected in enumerate(today):
            total = expected + (runner_up if village == top_village else top)
            if total > best:
                best, best_village, second = total, village, best
            elif total > second:
                second = total
        top, top_village, runner_up = best, best_village, second
    return None if top == float("-inf") else top
```

### JavaScript
```javascript
function mostLoans(loans) {
  let top = 0;
  let topVillage = null;
  let runnerUp = 0;
  for (const today of loans) {
    let best = -Infinity;
    let bestVillage = null;
    let second = -Infinity;
    today.forEach((expected, village) => {
      const total = expected + (village === topVillage ? runnerUp : top);
      if (total > best) {
        second = best;
        best = total;
        bestVillage = village;
      } else if (total > second) {
        second = total;
      }
    });
    top = best;
    topVillage = bestVillage;
    runnerUp = second;
  }
  return top === -Infinity ? null : top;
}
```

**Complexity.** $O(nk)$ time and $O(1)$ extra space: the satellite's 25 billion steps become 5 million. The number of states has not changed. What changed is the work per state, from a scan of $k - 1$ cells to one comparison.

**Edge cases.** With a single village and two or more days there is no legal plan, and the function returns nothing: the runner-up is minus infinity, and so is everything built on it. Ties need no care, because when two villages share the best total, the second of them becomes the runner-up with the same value. Estimates may be negative without upsetting anything, since the code starts from minus infinity and not from 0.

**Follow-up: the van must stay away for two days.** One name is no longer enough, because the state must say where the van was today *and* yesterday. That is $k^2$ states. To arrive at village `w` today from `t` yesterday, look at all the villages the van might have been in the day before `t`, except `w`. Only one candidate is ruled out, so a best and a runner-up kept *for each* `t` are enough, and a day costs $O(k^2)$ in place of $O(k^3)$. In general, if the rule can forbid `f` of the candidates, keep the best `f + 1`: one of them is always allowed.

## Problem 10: What should the spinner game pay?

A village fête has a spinner marked 1 to 8, each number equally likely. For a pound you spin four times and add up the numbers. The committee wants to offer a prize of 15 pounds for a high total, and asks which totals should win. Too low a mark and the fête loses money; too high and nobody plays.

This is a counting question in disguise. All $8^4 = 4{,}096$ sequences of four spins are equally likely, so the chance of a total is the number of sequences that reach it, divided by 4,096.

**The count.** Look at the last spin. If it showed `f`, the spins before it added up to `t - f`. So with $ways_{n,t}$ for the number of sequences of $n$ spins with total $t$:

$$ways_{n,t} = \sum_{f=1}^{8} ways_{n-1,\,t-f}$$

The base case is $ways_{0,0} = 1$: no spins, total nothing, one way. Every sequence has exactly one last spin, so nothing is counted twice.

![Bars for the number of ways to reach each total from 4 to 32, with the winning totals shaded](13-spinner-bars.svg)
<p align="center">Figure 7: The number of four-spin sequences for each total; the shaded bars are the 210 sequences that reach 26 or more</p>

**The answer.** Add up the bars from the right:

| A win is | Winning sequences | Chance | Paid out for each pound taken |
| --- | --- | --- | --- |
| 24 or more | 491 | 12.0% | £1.80 |
| 25 or more | 330 | 8.1% | £1.21 |
| 26 or more | 210 | 5.1% | £0.77 |
| 27 or more | 126 | 3.1% | £0.46 |

At "25 or more" the fête pays out 1.21 for every pound it takes. At "26 or more" it keeps about 23 pence in the pound. One number on a poster separates a loss from a profit, and nobody on the committee would have guessed which.

**Speeding up the inner sum.** As written, each cell adds up to eight cells of the row before, so `n` spins of a wheel with `s` sectors cost about $n \cdot ns \cdot s$ steps. Write out two neighbouring cells of a row:

```text
ways[t]     = before[t-1] + before[t-2] + ... + before[t-7] + before[t-8]
ways[t+1]   = before[t]   + before[t-1] + ... + before[t-7]
```

The second is the first with `before[t]` added and `before[t-8]` taken away. So each cell follows from its neighbour with one addition and one subtraction, however many sectors the wheel has. It is the fixed-size window of Chapter 2, slid along the previous row of a table.

### Python
```python
def spinner_ways(spins, sectors):
    ways = [1]
    for _ in range(spins):
        longer = [0] * (len(ways) + sectors)
        window = 0
        for total in range(1, len(longer)):
            if total - 1 < len(ways):
                window += ways[total - 1]
            if total - 1 - sectors >= 0:
                window -= ways[total - 1 - sectors]
            longer[total] = window
        ways = longer
    return ways
```

### JavaScript
```javascript
function spinnerWays(spins, sectors) {
  let ways = [1];
  for (let spin = 0; spin < spins; spin++) {
    const longer = new Array(ways.length + sectors).fill(0);
    let window = 0;
    for (let total = 1; total < longer.length; total++) {
      if (total - 1 < ways.length) window += ways[total - 1];
      if (total - 1 - sectors >= 0) window -= ways[total - 1 - sectors];
      longer[total] = window;
    }
    ways = longer;
  }
  return ways;
}
```

`window` is the sum of up to `sectors` cells of the previous row, ending at `total - 1`. The two `if` statements keep the window inside that row at its two ends.

**Complexity.** $O(n \cdot ns)$ for `n` spins, one step per cell, where the plain sum takes `s` times as long. For four spins nobody would notice. For 200 readings from a sensor with 1,000 levels it is 20 million steps against 20 billion.

**Edge cases.** With no spins there is one way to total 0. Totals below `n` are impossible and correctly hold 0. The counts add up to $s^n$, which is a good check and also a warning: for 20 spins that is $8^{20}$, about $1.15 \times 10^{18}$, past the $2^{53}$ below which JavaScript numbers are exact. If all you want is the chance, divide as you go: start from 1.0, and divide the window by `s` for every cell. The cells are then probabilities and never grow. The sliding subtraction can leave tiny errors in floating point, so for long games rebuild the window from time to time, or keep the exact counts in Python.

## Problem 11: The travelling cinema's summer

A travelling cinema owns one screen and one van. Villages send in offers for the summer: a first day, a last day, and a fee. The cinema packs up on the last day of a booking and can open somewhere else that same day. It can turn offers down but cannot be in two places. Which offers bring in the most?

| Offer | First day | Last day | Fee |
| --- | --- | --- | --- |
| A | 1 | 5 | 40 |
| B | 3 | 10 | 60 |
| C | 5 | 9 | 35 |
| D | 8 | 13 | 45 |
| E | 9 | 12 | 30 |
| F | 12 | 15 | 15 |
| G | 13 | 20 | 50 |

Chapter 14 finds the largest *number* of talks for one stage by always taking the one that ends first. With fees that rule takes A, C, E and F for 120. Taking the dearest offer that still fits gives B and G, for 110. The best is A, C, E and G, for 155. Greedy rules fail here because an offer is worth taking or not according to what else its days could have earned.

![Seven bookings drawn as bars on a line of days, with the best four picked out](13-cinema-bookings.svg)
<p align="center">Figure 8: The offers on a calendar, from the earliest last day to the latest; the four shaded offers follow one another without overlapping and earn 155</p>

**Finding the state.** "The best for days up to `d`" works, but a calendar of 10,000 days with 50 offers would be mostly empty cells. Nothing changes except when a booking ends. So sort the offers by last day and let `best[i]` be the most that the first `i` offers *in that order* can earn.

Now the last decision is about offer `i`. Leave it, and `best[i - 1]` remains. Take it, and every earlier offer that ends after its first day is ruled out. Here the sorting pays off: because the offers are in order of last day, the ones that remain possible are the first `p` of them, for some `p`, with no gaps. What is left is again "the first so many offers", a state we already have:

$$best_i = \max(best_{i-1},\; best_p + fee_i)$$

If the list were in any other order, the offers compatible with `i` would be scattered through it, and no single number would describe them. Sorting is what makes the state small.

**Finding `p`.** It is the number of offers whose last day is on or before offer `i`'s first day. The last days are sorted, so binary search finds it. With the exact boundary settled, "on or before" and not "before", the right search is the one that returns the position after any equal entries.

| Offer, by last day | First day | `p` | Leave it | Take it | `best` |
| --- | --- | --- | --- | --- | --- |
| A (5) | 1 | 0 | 0 | 0 + 40 = 40 | 40 |
| C (9) | 5 | 1 | 40 | 40 + 35 = 75 | 75 |
| B (10) | 3 | 0 | 75 | 0 + 60 = 60 | 75 |
| E (12) | 9 | 2 | 75 | 75 + 30 = 105 | 105 |
| D (13) | 8 | 1 | 105 | 40 + 45 = 85 | 105 |
| F (15) | 12 | 4 | 105 | 105 + 15 = 120 | 120 |
| G (20) | 13 | 5 | 120 | 105 + 50 = 155 | 155 |

G starts on day 13. Five offers end by then, D among them, so G reads `best[5]`, which is 105.

### Python
```python
import bisect


def best_screenings(offers):
    by_end = sorted(offers, key=lambda offer: (offer[1], offer[0]))
    ends = [end for _, end, _ in by_end]
    best = [0]
    for i, (start, _, fee) in enumerate(by_end):
        compatible = bisect.bisect_right(ends, start, 0, i)
        best.append(max(best[i], best[compatible] + fee))
    return best[-1]
```

### JavaScript
```javascript
function bestScreenings(offers) {
  const byEnd = [...offers].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const best = [0];
  byEnd.forEach(([start, , fee], i) => {
    let low = 0;
    let high = i;
    while (low < high) {
      const middle = (low + high) >> 1;
      if (byEnd[middle][1] <= start) low = middle + 1;
      else high = middle;
    }
    best.push(Math.max(best[i], best[low] + fee));
  });
  return best[best.length - 1];
}
```

The Python search is limited to the first `i` offers with the last two arguments of `bisect_right`. That matters only when an offer lasts no time at all, first day equal to last day. Without the limit, such an offer would count itself among the offers before it and read a cell that does not exist yet. The second part of the sort key is there for the same rare visitor: an offer from day 13 to day 13 must come after one from day 11 to day 13, so that it can follow it.

**Complexity.** $O(n \log n)$: the sort, then one binary search for each offer. Space is $O(n)$.

**Edge cases.** No offers earn 0. Two ordinary offers with the same last day can never both be taken, and the order between them makes no difference. If the cinema needed a day to travel, only the comparison would change: search for last days on or before the first day *minus one*.

**Follow-up: two vans.** A single number `best[i]` no longer describes the past, because the second van's free day matters as well. For two vans you can keep, for each `i`, the day the *other* van becomes free, which gives $O(n^2)$ states. For many vans the table explodes, and the problem is usually handed to a minimum-cost flow method. Saying that much is enough in most interviews.

## Problem 12: A concert that only gets louder

A brass band has a printed programme whose order cannot change, but the conductor may leave pieces out. She wants each piece played to be strictly louder than the one before it. Every piece has a loudness from 1 to 9 and an applause score from last season. Which pieces give the most applause in total?

| Piece | 1st | 2nd | 3rd | 4th | 5th | 6th | 7th | 8th |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Loudness | 4 | 7 | 3 | 5 | 8 | 6 | 7 | 9 |
| Applause | 6 | 18 | 7 | 2 | 4 | 3 | 9 | 5 |

The longest rising selection has five pieces, for instance loudness 3, 5, 6, 7, 9, with applause 7 + 2 + 3 + 9 + 5 = 26. The best selection has four: 4, 7, 8, 9, with 6 + 18 + 4 + 5 = 33. Longest is not best.

**The first solution.** Let `total[i]` be the most applause for a selection that *ends* with piece `i`. It is the piece's own applause plus the best `total[j]` over earlier, quieter pieces `j`. Ending with a particular piece is what makes the state work, because the next piece only needs to know how loud the last one was. This is $O(n^2)$, and exercise 3 at the end of the chapter solves the unweighted version the same way.

**The insight.** For each new piece we ask one question of the past: "what is the best total among endings quieter than this?" Many past endings can never be the answer again. After the third piece there are three endings so far:

| Ends with loudness | Total | |
| --- | --- | --- |
| 4 | 6 | beaten: the 3 is quieter and has a larger total |
| 7 | 24 | |
| 3 | 7 | |

Anything that could follow the ending at 4 could also follow the ending at 3, and would do better. The ending at 4 can be thrown away for good. An ending is *dominated* when another is at least as quiet and has at least as large a total. Dominated states never matter again, in this problem or any other where a state has two qualities and more of both is better.

What remains after throwing them out has a useful shape. Sort the survivors by loudness and their totals rise as well, for if a louder survivor had a smaller total, the quieter one would dominate it. So a survivor list is two sorted lists side by side, and the best total among quieter endings is simply the *last* survivor quieter than the new piece. Binary search finds it.

![A staircase of points, loudness across and applause up, with two dominated points hollow](13-crescendo-front.svg)
<p align="center">Figure 9: Every ending after all eight pieces; the filled points are the survivors, which climb to the right, and the hollow points are dominated by a point that is no louder and no lower</p>

Adding a piece takes four steps: find the last quieter survivor, add the applause, give up if a survivor of the same loudness is already as good, and otherwise insert the new ending and delete the ones it dominates, which sit immediately to its right.

| Piece (loudness, applause) | Builds on | Total | Survivors afterwards |
| --- | --- | --- | --- |
| 4, 6 | nothing | 6 | 4:6 |
| 7, 18 | 4:6 | 24 | 4:6, 7:24 |
| 3, 7 | nothing | 7 | 3:7, 7:24 |
| 5, 2 | 3:7 | 9 | 3:7, 5:9, 7:24 |
| 8, 4 | 7:24 | 28 | 3:7, 5:9, 7:24, 8:28 |
| 6, 3 | 5:9 | 12 | 3:7, 5:9, 6:12, 7:24, 8:28 |
| 7, 9 | 6:12 | 21 | unchanged, since 7:24 is better |
| 9, 5 | 8:28 | 33 | 3:7, 5:9, 6:12, 7:24, 8:28, 9:33 |

### Python
```python
def best_crescendo(pieces):
    louds, bests = [], []
    for loudness, applause in pieces:
        place = bisect.bisect_left(louds, loudness)
        total = applause + (bests[place - 1] if place else 0)
        if place < len(louds) and louds[place] == loudness and bests[place] >= total:
            continue
        beaten = place
        while beaten < len(louds) and bests[beaten] <= total:
            beaten += 1
        louds[place:beaten] = [loudness]
        bests[place:beaten] = [total]
    return bests[-1] if bests else 0
```

### JavaScript
```javascript
function bestCrescendo(pieces) {
  const louds = [];
  const bests = [];
  for (const [loudness, applause] of pieces) {
    let place = 0;
    let high = louds.length;
    while (place < high) {
      const middle = (place + high) >> 1;
      if (louds[middle] < loudness) place = middle + 1;
      else high = middle;
    }
    const total = applause + (place > 0 ? bests[place - 1] : 0);
    if (louds[place] === loudness && bests[place] >= total) continue;
    let beaten = place;
    while (beaten < louds.length && bests[beaten] <= total) beaten++;
    louds.splice(place, beaten - place, loudness);
    bests.splice(place, beaten - place, total);
  }
  return bests.length ? bests[bests.length - 1] : 0;
}
```

**Complexity.** Each piece costs one binary search, $O(\log n)$, plus deletions. A deletion removes a survivor that was inserted once, so there are at most `n` deletions in the whole run, however unevenly they fall. Inserting into the middle of a list also moves the entries after it, which is $O(n)$ in the worst case but is a single block copy inside the language's own library. For lists of up to a hundred thousand or so that is not where the time goes. If it ever is, a Fenwick tree that stores the best total for each loudness gives a firm $O(n \log n)$.

**Edge cases.** An empty programme earns 0. Equal loudness does not count as rising: `bisect_left` finds survivors that are strictly quieter, and replacing it with `bisect_right` would allow equal neighbours, though the test for an equal survivor would then need changing too. The method relies on applause being positive. A piece with a score of 0 or less is never worth playing for itself, and it cannot help the pieces after it, so drop such pieces first.

**Why the familiar trick fails.** You may know the $O(n \log n)$ method for the *longest* rising sequence: keep, for each length, the smallest last value, and overwrite. It works because every item is worth 1, so totals and lengths are the same thing and there is one survivor for each length. With unequal scores there is no such numbering, and survivors must be deleted by comparison, not overwritten by position. Set every applause to 1 and this method turns into that one.

## Problem 13: Two tide logs, one with a hole in it

Two gauges on the same quay record the height of the tide every hour, in decimetres. One lost power for three hours. It did not leave blanks; its list is simply three readings shorter, and nobody knows where they are missing.

```text
hour      0   1   2   3   4   5   6   7   8   9
first    15   9   7  10  16  25  34  41  43  40
second   15   8   8   9  16  42  43
```

Line the two lists up so that they agree as well as possible. A pair of readings costs the difference between them, and a reading left without a partner costs something too. What should that something be?

**First attempt.** Charge a flat 4 for each unpaired reading. This is Problem 5 with different prices, and the same table solves it. The cheapest alignment leaves hours 5, 6 and 9 of the first gauge unpaired, for a total of 16. It says that the second gauge lost two hours, came back for two, and lost another. It is a tidy answer to the wrong question: power fails once and stays off for a while.

The remedy is in the price. Starting a gap should be expensive, because each gap means a separate fault, and making a gap longer should be cheap. Charge 8 to open a gap and 1 for each reading in it. One gap of three then costs 11, while a gap of two and a gap of one cost 10 + 9 = 19.

| Unpaired hours | Differences | Flat 4 each | 8 to open, 1 each |
| --- | --- | --- | --- |
| 5, 6 and 9 | 4 | 12 + 4 = **16** | 19 + 4 = 23 |
| 5, 6 and 7 | 7 | 12 + 7 = 19 | 11 + 7 = **18** |

![The two logs lined up twice, once with a split gap and once with a single gap](13-tide-alignment.svg)
<p align="center">Figure 10: The same readings under the two prices; a flat charge splits the missing hours into two gaps, and an opening charge keeps them together</p>

**Why one grid is not enough.** Let `cost[i][j]` be the cheapest alignment of the first `i` readings of one log and the first `j` of the other. What does it cost to leave the next reading unpaired? It is 1 if the alignment so far *ended* in a gap on that side, and 9 if it did not. The number in the cell does not say which. The state has forgotten something the price depends on, which is the fault the lanterns had in Problem 3, and the cure is the same: remember how things end.

So keep three grids, one for each way an alignment can end:

- `pair`: the last readings of both logs are matched with each other;
- `skip_first`: the last reading of the first log is unpaired;
- `skip_second`: the last reading of the second log is unpaired.

$$pair_{i,j} = |a_i - b_j| + \min(pair,\; skip1,\; skip2)_{i-1,j-1}$$
$$skip1_{i,j} = step + \min(skip1_{i-1,j},\;\; open + \min(pair,\; skip2)_{i-1,j})$$

The formula for `skip2` is the mirror image, reading the cell to the left instead of the cell above. Each line says where the alignment may have come from and what the move costs: staying in a gap costs one step, and entering it costs the opening charge as well. It is the greenhouse of Problem 8, with modes and prices for changing mode, laid over the grid of Problem 5.

The base cases follow from the meaning. Nothing lined up with nothing is an empty `pair`, at a cost of 0. The first `i` readings against an empty log can only be one long gap, $open + i \cdot step$ in `skip_first`, and every other cell on the edges is impossible, hence infinite.

### Python
```python
def align_tides(first, second, open_cost, step_cost):
    never = float("inf")
    n = len(second)
    pair = [0] + [never] * n
    skip_first = [never] * (n + 1)
    skip_second = [never] + [open_cost + step_cost * j for j in range(1, n + 1)]
    for i, reading in enumerate(first, 1):
        new_pair = [never] * (n + 1)
        new_first = [open_cost + step_cost * i] + [never] * n
        new_second = [never] * (n + 1)
        for j, other in enumerate(second, 1):
            before = min(pair[j - 1], skip_first[j - 1], skip_second[j - 1])
            new_pair[j] = before + abs(reading - other)
            new_first[j] = step_cost + min(
                skip_first[j], min(pair[j], skip_second[j]) + open_cost
            )
            new_second[j] = step_cost + min(
                new_second[j - 1], min(new_pair[j - 1], new_first[j - 1]) + open_cost
            )
        pair, skip_first, skip_second = new_pair, new_first, new_second
    return min(pair[n], skip_first[n], skip_second[n])
```

### JavaScript
```javascript
function alignTides(first, second, openCost, stepCost) {
  const n = second.length;
  const never = () => new Array(n + 1).fill(Infinity);
  let pair = never();
  pair[0] = 0;
  let skipFirst = never();
  let skipSecond = never();
  for (let j = 1; j <= n; j++) skipSecond[j] = openCost + stepCost * j;
  for (let i = 1; i <= first.length; i++) {
    const newPair = never();
    const newFirst = never();
    const newSecond = never();
    newFirst[0] = openCost + stepCost * i;
    for (let j = 1; j <= n; j++) {
      const before = Math.min(pair[j - 1], skipFirst[j - 1], skipSecond[j - 1]);
      newPair[j] = before + Math.abs(first[i - 1] - second[j - 1]);
      newFirst[j] = stepCost + Math.min(
        skipFirst[j], Math.min(pair[j], skipSecond[j]) + openCost,
      );
      newSecond[j] = stepCost + Math.min(
        newSecond[j - 1], Math.min(newPair[j - 1], newFirst[j - 1]) + openCost,
      );
    }
    [pair, skipFirst, skipSecond] = [newPair, newFirst, newSecond];
  }
  return Math.min(pair[n], skipFirst[n], skipSecond[n]);
}
```

**Complexity.** Three cells for each pair of positions and three options for each: $O(mn)$ time, about three times the work of the plain edit distance, and $O(n)$ memory for the rows. Without the extra grids you would try every possible gap length at every cell, for $O(mn(m + n))$.

**Edge cases.** Two empty logs cost 0. An opening charge of 0 gives back the flat price, so the function can be tested against the simpler one. The code lets a gap in one log be followed directly by a gap in the other. That happens when pairing two very different readings costs more than leaving both unpaired, and for some uses you would forbid it by dropping one term from each inner minimum.

This way of charging for gaps is called an *affine* gap cost, and lining up sequences with it is routine in biology, where one event can insert or delete a long run of letters at once. The method of three tables is usually credited to Osamu Gotoh, who described it in 1982.

## Problem 14: Two dealers and a row of crates

Two antique dealers are clearing a barn. Six crates stand in a row, and because the barn is narrow only the crate at either end can be reached. The dealers take turns, each choosing the left or the right end. Everyone can see what each crate is worth. If both play as well as possible, how far ahead does the first dealer finish?

The crates are worth 8, 7, 4, 9, 3 and 2.

**A plausible wrong rule.** Take the more valuable end. The first dealer takes the 8, the second takes the 7, and now the row is 4, 9, 3, 2. Following the rule, the first dealer takes the 4, which uncovers the 9. The second dealer takes it and ends up ahead, 18 to 15.

The better move at that point is to take the 2, the least valuable crate in the barn. The row is then 4, 9, 3. Whichever end the second dealer takes, the 9 is uncovered for the first, who finishes 19 to 14 ahead.

**The state.** What is left is always an unbroken stretch of the row, so a state is a range, `left` to `right`, as in Problem 7. Whose turn it is seems to be part of the state too, and so do the totals so far. Neither is needed, if you choose the value of a state well.

**The insight.** Let `lead[left][right]` be how far ahead *the dealer about to move* will finish, counting only the crates in the range. The totals so far do not affect the best way to play the rest. And the turn needs no flag, because after one move the other dealer is in exactly the same position on a shorter row: about to move, with a lead of their own. Their lead counts against you, so it is subtracted:

$$lead_{l,r} = \max(v_l - lead_{l+1,r},\;\; v_r - lead_{l,r-1})$$

One crate gives a lead of its own value.

![A triangle of leads for every stretch of the six crates, with the opening moves marked](13-dealers-triangle.svg)
<p align="center">Figure 11: The lead of the dealer about to move, for each stretch of the row; every cell is filled from the one below it and the one to its left</p>

The cell for the whole row is $\max(8 - 3,\; 2 - (-1)) = 5$. The cell for the stretch 4, 9, 3, 2, reached after the first two moves, is $\max(4 - 6,\; 2 - (-2)) = 4$: taking the 4 loses ground, and taking the 2 leaves the other dealer a stretch in which the player about to move ends 2 behind.

Because each cell reads only the next shorter length, one row is enough. Overwriting from left to right is safe here: `lead[left]` still holds the value for the shorter stretch starting at `left` when it is read, and `lead[left + 1]` has not been touched yet.

### Python
```python
def first_dealer_lead(crates):
    lead = list(crates)
    for length in range(2, len(crates) + 1):
        for left in range(len(crates) - length + 1):
            right = left + length - 1
            lead[left] = max(crates[left] - lead[left + 1], crates[right] - lead[left])
    return lead[0] if crates else 0
```

### JavaScript
```javascript
function firstDealerLead(crates) {
  const lead = [...crates];
  for (let length = 2; length <= crates.length; length++) {
    for (let left = 0; left + length <= crates.length; left++) {
      const right = left + length - 1;
      lead[left] = Math.max(crates[left] - lead[left + 1], crates[right] - lead[left]);
    }
  }
  return crates.length ? lead[0] : 0;
}
```

**Complexity.** There are $n(n + 1)/2$ stretches with two options each, so $O(n^2)$ time, and $O(n)$ space. The plain game tree has $2^{n-1}$ complete games for `n` crates, because each move but the last has two choices.

**Edge cases.** An empty row gives 0. An odd number of crates gives the first dealer one crate more, which is not always an advantage: with 1, 9, 1 the lead is −7.

**An observation worth making.** With an *even* number of crates the first dealer can never finish behind. Colour the crates alternately black and white. The first dealer sees one end of each colour. If she takes black, both ends are white, and the second dealer must uncover a black one. So she can take all the black crates or all the white ones, and picks the richer colour. In our barn the colours hold 15 and 18, which guarantees a lead of 3; best play finds 5. The guarantee needs no table, and the table is still needed for the exact answer.

**Follow-up: what if one dealer plays badly?** If the second dealer always takes the larger end, the first can do better than 5. The recurrence then has one line for each player: a `max` for the first, and for the second a single forced option. Whenever an opponent follows a known rule, their move is no longer a choice. It is part of the surroundings, like weather.

## Problem 15: The last hour of the pie stall

A pie stall closes in an hour, and pies left at closing are given away. The stallholder expects ten more customers and has six pies. She has watched people long enough to know how the price on the board affects them. The chances here are illustrative.

| Price | £2 | £3 | £4 | £5 | £6 |
| --- | --- | --- | --- | --- | --- |
| Chance that a customer buys | 95% | 60% | 40% | 25% | 10% |

She may change the board before each customer. What should it say, and what can she expect to take?

A single customer is worth $2 \times 0.95 = 1.90$ at £2, and less at every other price. So if pies were unlimited, £2 would be right all evening. But there are more customers than pies, and a pie sold to a hurried customer at £2 cannot be sold later for £5.

**What the state is.** Two numbers: how many customers are still to come, `c`, and how many pies remain, `p`. How the pies were sold does not matter, and neither does the money already in the tin.

**The recurrence.** Everything so far in this chapter knew what would happen after each choice. Here a choice leads to one of two states, and only the odds are known. Take the *average* over what chance does, then the *best* over what you decide:

$$V_{c,p} = \max_{price} \Big( q \,(price + V_{c-1,p-1}) + (1 - q)\, V_{c-1,p} \Big)$$

where $q$ is the chance of a sale at that price. With no customers or no pies, $V = 0$.

Work it by hand for two customers and one pie. After the first customer, one customer remains; if the pie is still there it is worth 1.90, as computed above. So a price of £4 is worth $0.4 \times 4 + 0.6 \times 1.90 = 2.74$. A price of £2 is worth $1.90 + 0.05 \times 1.90 = 2.00$ to the nearest penny. The second customer's existence makes it right to ask twice as much of the first.

The table is filled from the end of the evening backwards. That is forced: the value of keeping a pie depends on what may happen later, so later must be known first. In the earlier problems the direction was often a matter of taste. When chance is involved it is not, because you can only average over what is still ahead.

### Python
```python
def pie_prices(customers, pies, chances):
    value = [0.0] * (pies + 1)
    policy = []
    for _ in range(customers):
        new_value, prices = [0.0], [None]
        for left in range(1, pies + 1):
            best, best_price = -1.0, None
            for price, chance in chances:
                takings = chance * (price + value[left - 1]) + (1 - chance) * value[left]
                if takings > best + 1e-9:
                    best, best_price = takings, price
            new_value.append(best)
            prices.append(best_price)
        value = new_value
        policy.append(prices)
    return value[pies], policy
```

### JavaScript
```javascript
function piePrices(customers, pies, chances) {
  let value = new Array(pies + 1).fill(0);
  const policy = [];
  for (let c = 0; c < customers; c++) {
    const newValue = [0];
    const prices = [null];
    for (let left = 1; left <= pies; left++) {
      let best = -1;
      let bestPrice = null;
      for (const [price, chance] of chances) {
        const takings = chance * (price + value[left - 1]) + (1 - chance) * value[left];
        if (takings > best + 1e-9) {
          best = takings;
          bestPrice = price;
        }
      }
      newValue.push(best);
      prices.push(bestPrice);
    }
    value = newValue;
    policy.push(prices);
  }
  return [value[pies], policy];
}
```

The function returns two things, and the second is the one the stallholder wants. The number says what the hour is worth: £16.99. The *policy* says what to write on the board in every situation that may come up.

![A grid of best prices, customers still to come against pies left](13-pie-prices.svg)
<p align="center">Figure 12: The best price for each number of customers still to come (rows) and pies left (columns); darker cells are dearer</p>

Read Figure 12 along the bottom row, with ten customers to come. With one pie left, ask £6; with six pies, £3. Read down a column and the price climbs in steps, because every extra customer is another chance to sell. You could have guessed both directions, but not where the steps fall. A plan drawn up in advance, such as "£4, then £3 after the fifth customer", could not react to a lucky start. The policy does, because it answers by situation and not by time.

How much is all this worth? The best single price for the whole hour is £3, which takes £16.19 on average. The policy takes about 80 pence more, or 5%. For six pies that hardly pays for the chalk. For an airline or a hotel, with seats or rooms in place of pies and thousands of evenings a year, a gain of that size would matter a great deal, and tables of this kind are a standard starting point for such prices.

**Complexity.** $O(c \cdot p \cdot k)$ time for `k` prices. The values need one row; the policy needs $O(cp)$.

**Edge cases.** With no customers or no pies the value is 0, and the policy has no price for a stall without pies. Comparing floating-point values with `>` can let two prices of equal worth change places through a rounding error in the last digit, so the code asks for an improvement of more than a billionth before it switches. If the chances depend on the time of day, give the function a different table for each customer; nothing else changes. If the number of customers is itself uncertain, cut the hour into short slots in which at most one customer comes, count slots in place of customers, and multiply each chance by the odds that someone arrives in the slot.

## Problem 16: Bib numbers that can be read at a glance

A marathon hands out bibs numbered from 1 to `n`. The finish-line camera misreads any number with two equal digits side by side, such as 388 or 1,002, so the organisers want to know how many of the bibs are *clear*. For 100 runners the answer is 90: every number from 1 to 99 except 11, 22, …, 99, and not 100. For 3,285 runners it is 2,508.

**The slow way.** Check every number. That is quick for a marathon. The same question is asked about account numbers up to $10^{18}$, and there it would take years.

**The insight.** Build the number one digit at a time from the left. After some digits have been written, what do we need to know to count the ways to finish? The last digit, because the next must differ from it. How many places remain. And one thing more, which is new: whether the number may still run over the limit. If the limit is 3,285 and we have written 31, anything may follow, because 31xx is already smaller. If we have written 32, the next digit may be at most 8. If we have written 2, or 0, all is free.

So the state is (place, last digit, on the limit), where "on the limit" is true while every digit so far equals the limit's own digit. It starts true, turns false the first time we write a smaller digit, and never turns true again.

![The limit 3285 walked digit by digit, with a branch leaving at each place](13-bib-walk.svg)
<p align="center">Figure 13: Clear numbers up to 3,285, grouped by where they leave the limit; numbers with fewer digits are those that begin with a zero</p>

Figure 13 does the count by hand. Once a number is off the limit with `r` places left, there are $9^r$ ways to finish, since each new digit may be anything but the one before. That gives the five lines below.

| Numbers | Count |
| --- | --- |
| One, two or three digits | 9 + 81 + 729 = 819 |
| 1xxx and 2xxx | 2 × 729 = 1,458 |
| 30xx and 31xx (33 repeats a digit) | 2 × 81 = 162 |
| 320x to 327x, without 322x | 7 × 9 = 63 |
| 3280 to 3285 | 6 |

They add up to 2,508. The last line includes 3,285 itself, which is clear.

The code does not use the shortcut $9^r$. It keeps the general shape, because the shortcut belongs to this rule and the shape works for any rule about digits: change what is remembered and what is allowed. Leading zeros need a decision. The number 57 is walked as 0057, and its two zeros are not digits of the number at all, so they must not count as equal neighbours. The state's `last` is empty until the first digit that is not zero.

### Python
```python
def clear_bibs(limit):
    if limit < 1:
        return 0
    digits = [int(d) for d in str(limit)]

    @functools.cache
    def count(place, last, on_limit):
        if place == len(digits):
            return 0 if last is None else 1
        highest = digits[place] if on_limit else 9
        total = 0
        for digit in range(highest + 1):
            if digit == last:
                continue
            now_last = None if last is None and digit == 0 else digit
            total += count(place + 1, now_last, on_limit and digit == highest)
        return total

    return count(0, None, True)
```

### JavaScript
```javascript
function clearBibs(limit) {
  if (limit < 1) return 0;
  const digits = [...String(limit)].map(Number);
  const memo = new Map();
  function count(place, last, onLimit) {
    if (place === digits.length) return last === null ? 0 : 1;
    const key = `${place},${last},${onLimit}`;
    if (memo.has(key)) return memo.get(key);
    const highest = onLimit ? digits[place] : 9;
    let total = 0;
    for (let digit = 0; digit <= highest; digit++) {
      if (digit === last) continue;
      const nowLast = last === null && digit === 0 ? null : digit;
      total += count(place + 1, nowLast, onLimit && digit === highest);
    }
    memo.set(key, total);
    return total;
  }
  return count(0, null, true);
}
```

At the end, a walk that never wrote a proper digit stands for the number 0, which is not a bib, so it counts 0.

**Complexity.** For a limit of `d` digits there are `d` places, 11 values of `last` and 2 of the flag, with up to ten options each: about $220d$ steps. For $10^{18}$ that is a few thousand steps, and the answer, 168,856,464,709,124,010, comes back at once. In JavaScript pass such a limit as a `BigInt`, and remember that the count itself is then rounded, being well beyond $2^{53}$.

**Edge cases.** A limit below 1 gives 0. To count between two numbers, subtract: the clear bibs from `a` to `b` are `clear_bibs(b) - clear_bibs(a - 1)`, the running-total idea of Chapter 4.

**Other rules in the same frame.** Digits that add up to a multiple of 7: remember the sum's remainder, 7 values. Digits that never decrease: remember the last digit, and allow only those from it upwards. No digit used twice: remember the set of digits used, 1,024 values. In each case, ask what the rule looks back at, as you did for the lanterns.

## Problem 17: The dig with only so many days

Archaeologists have mapped a set of chambers with ground radar. Chamber 0 is the entrance, and every other chamber opens off exactly one other, so the map is a tree. Clearing a chamber takes one day, and a chamber can be reached only through the one it opens off. Each has an estimated value of finds. With a permit for `days` days, which chambers should be cleared?

![A tree of seven chambers with their values, the best four outlined](13-dig-tree.svg)
<p align="center">Figure 14: Each circle is a chamber, labelled with its number and, beside it, its value; the shaded four are the best use of four days</p>

With four days, going each time for the most valuable chamber within reach clears 0, 1, 3 and 6, for 2 + 6 + 3 + 7 = 18. The best plan clears 0, 2, 4 and 5, for 2 + 1 + 9 + 8 = 20. It walks through chamber 2, which holds almost nothing, to get at the two behind it.

**The state.** A chamber's answer has to depend on how many days are spent beyond it, so one number per chamber is too few. Give each chamber a small table: `table[j]` is the most that can be found by clearing exactly `j` chambers of its own part of the tree, itself included. `table[0]` is 0, and `table[1]` is the chamber's own value, because nothing else in its part can be reached first.

**The insight.** Suppose a chamber's table covers itself and some of its side chambers, and now another side chamber must be added, with a table of its own. If the enlarged part gets `j` days, some of them go to the new side chamber and the rest stay. Try every split:

$$merged_j = \max_{t} \big( above_{j - t} + below_t \big), \quad t < j$$

The condition $t < j$ keeps at least one day for the chamber itself, without which nothing behind it is reachable. This is the budget of Problem 6, where each "workshop" is now a whole branch that offers a menu of prices.

Take the branch of chamber 2, with chambers 4 and 5 behind it. Its own table is 0, 1. Adding chamber 5, whose table is 0, 8, gives 0, 1, 9. Adding chamber 4, whose table is 0, 9, gives 0, 1, 10, 18. In the same way the branch of chamber 1 becomes 0, 6, 9, 16. The entrance starts with 0, 2 and merges the two:

| Days | Entrance alone | After adding branch 2 | After adding branch 1 |
| --- | --- | --- | --- |
| 1 | 2 | 2 | 2 |
| 2 | | 2 + 1 = 3 | 2 + 6 = 8 |
| 3 | | 2 + 10 = 12 | 12, from branch 2 alone |
| 4 | | 2 + 18 = 20 | 20, from branch 2 alone |

Look at three days against two. The best two-day plan clears chambers 0 and 1; the best three-day plan does not touch chamber 1 at all. Best plans for different budgets need not grow out of one another, which is why a greedy rule that adds one chamber at a time cannot work, and why the table keeps an entry for each number of days.

The code relies on `parents[i] < i`: every chamber is numbered after the one it opens off. Going through the chambers from the last to the first then finishes every branch before it is merged into the chamber above, with no recursion. If the numbering is arbitrary, a breadth-first walk from the entrance gives an order with this property.

### Python
```python
def best_dig(parents, finds, days):
    if not parents or days <= 0:
        return 0
    tables = [[0, value] for value in finds]
    for chamber in range(len(parents) - 1, 0, -1):
        above, below = tables[parents[chamber]], tables[chamber]
        merged = [0] * min(days + 1, len(above) + len(below) - 1)
        for mine in range(1, len(above)):
            for theirs in range(min(len(below), len(merged) - mine)):
                merged[mine + theirs] = max(
                    merged[mine + theirs], above[mine] + below[theirs]
                )
        tables[parents[chamber]] = merged
    return tables[0][-1]
```

### JavaScript
```javascript
function bestDig(parents, finds, days) {
  if (parents.length === 0 || days <= 0) return 0;
  const tables = finds.map((value) => [0, value]);
  for (let chamber = parents.length - 1; chamber > 0; chamber--) {
    const above = tables[parents[chamber]];
    const below = tables[chamber];
    const size = Math.min(days + 1, above.length + below.length - 1);
    const merged = new Array(size).fill(0);
    for (let mine = 1; mine < above.length; mine++) {
      for (let theirs = 0; theirs < below.length && mine + theirs < size; theirs++) {
        merged[mine + theirs] = Math.max(merged[mine + theirs], above[mine] + below[theirs]);
      }
    }
    tables[parents[chamber]] = merged;
  }
  return tables[0][tables[0].length - 1];
}
```

**Complexity.** It looks like $O(n \cdot k^2)$ for `n` chambers and `k` days: `n` merges, each with up to $k^2$ splits. The true cost is $O(nk)$, and the reason is worth knowing. First forget the limit on days. Merging two parts of sizes `a` and `b` costs about `ab` steps. That is the number of *pairs* of chambers with one in each part, and any two chambers are brought together in exactly one merge. All merges together therefore cost at most one step per pair, $O(n^2)$ and not $O(n^3)$. With the limit, no table is longer than `k + 1`, and a finer version of the same count gives $O(nk)$. For 10,000 chambers and 100 days that is a million steps, where the first estimate said a hundred million.

**Edge cases.** No chambers or no days give 0. More days than chambers clear everything. Values are assumed not to be negative; if clearing a chamber could cost more than it brings, the answer must be the largest entry of the entrance's table instead of the last.

**Reading other trees this way.** The simplest tree tables have a fixed size. If two neighbouring chambers could not both be cleared, each would keep two numbers, the best with it and the best without: Problem 1 on a tree. The table grows when the branches share something, such as the days here.

## Problem 18: The piano tuner's round

A piano tuner has four calls to make and wants to be home as early as possible. The driving times, in minutes and invented for the example, are not the same in both directions, because of a hill and a one-way system.

| From \ to | Home | A | B | C | D |
| --- | --- | --- | --- | --- | --- |
| Home | | 43 | 27 | 30 | 25 |
| A | 48 | | 22 | 43 | 27 |
| B | 28 | 24 | | 22 | 27 |
| C | 28 | 46 | 24 | | 32 |
| D | 25 | 29 | 28 | 33 | |

Driving to the nearest unvisited call each time gives Home, D, B, C, A, Home: 25 + 28 + 22 + 46 + 48 = 169 minutes. The best round is Home, D, A, B, C, Home: 25 + 29 + 22 + 22 + 28 = 126. The nearest-first rule leaves A until last and then has to go and fetch it.

**The slow way.** Try all orders: $n!$. Twelve calls make 479 million.

**The insight.** Suppose the tuner has been to A, B and D, in some order, and is now at B. What does the rest of the day depend on? On which calls are done, so as not to repeat them, and on where the car is. It does not depend on the order in which the three were visited. There are two orders that end at B, and only the quicker matters: Home, D, A, B at 76 minutes, or Home, A, D, B at 98. Every plan that continues from the slower one is worse than the same plan continued from the quicker.

The state is therefore a pair, the *set* of calls made and the *last* of them:

$$best_{S,last} = \min_{prev \in S,\; prev \ne last} \big( best_{S \setminus last,\, prev} + minutes_{prev,\,last} \big)$$

Chapter 15 stores such a set in the bits of a number, and uses it to give stalls to traders. There the set alone was enough, because the cost of the next trader did not depend on who came before. Here it does, so the set needs a companion. This is the same step as from "the first `i` lanterns" to "the first `i` lanterns, ending with two lit".

| Calls made | Ending at A | at B | at C | at D |
| --- | --- | --- | --- | --- |
| one call | 43 | 27 | 30 | 25 |
| A, B | 51 | 65 | | |
| A, C | 76 | | 86 | |
| A, D | 54 | | | 70 |
| B, C | | 54 | 49 | |
| B, D | | 53 | | 54 |
| C, D | | | 58 | 62 |
| A, B, C | 78 | 98 | 87 | |
| A, B, D | 77 | 76 | | 78 |
| A, C, D | 91 | | 97 | 103 |
| B, C, D | | 82 | 75 | 81 |
| all four | 106 | 113 | 98 | 105 |
| and home again | 154 | 141 | **126** | 130 |

![The best round drawn as a path through layers of sets, one call added at each step](13-tuner-layers.svg)
<p align="center">Figure 15: The states by the number of calls made; the shaded path is the best round, and each layer reads only the layer before it</p>

### Python
```python
def tuners_round(minutes):
    stops = len(minutes) - 1
    if stops <= 0:
        return 0
    never = float("inf")
    best = [[never] * stops for _ in range(1 << stops)]
    for stop in range(stops):
        best[1 << stop][stop] = minutes[0][stop + 1]
    for visited in range(1, 1 << stops):
        for last in range(stops):
            so_far = best[visited][last]
            if so_far == never:
                continue
            for stop in range(stops):
                if visited & (1 << stop):
                    continue
                after = visited | (1 << stop)
                longer = so_far + minutes[last + 1][stop + 1]
                best[after][stop] = min(best[after][stop], longer)
    return min(best[-1][last] + minutes[last + 1][0] for last in range(stops))
```

### JavaScript
```javascript
function tunersRound(minutes) {
  const stops = minutes.length - 1;
  if (stops <= 0) return 0;
  const best = Array.from({ length: 1 << stops }, () => new Array(stops).fill(Infinity));
  for (let stop = 0; stop < stops; stop++) best[1 << stop][stop] = minutes[0][stop + 1];
  for (let visited = 1; visited < 1 << stops; visited++) {
    for (let last = 0; last < stops; last++) {
      const soFar = best[visited][last];
      if (soFar === Infinity) continue;
      for (let stop = 0; stop < stops; stop++) {
        if (visited & (1 << stop)) continue;
        const after = visited | (1 << stop);
        const longer = soFar + minutes[last + 1][stop + 1];
        best[after][stop] = Math.min(best[after][stop], longer);
      }
    }
  }
  const everywhere = best[best.length - 1];
  return Math.min(...everywhere.map((total, last) => total + minutes[last + 1][0]));
}
```

The code pushes each finished state forwards to the states it leads to, instead of pulling from the states before. The two are equivalent. Going through the sets in numerical order is safe because adding a call always makes the number larger.

**Complexity.** There are $n \cdot 2^n$ states and up to `n` next calls for each: $O(n^2 2^n)$ time and $O(n 2^n)$ space. This is still exponential, and a great deal smaller than $n!$:

| Calls | Orders, $n!$ | Table steps |
| --- | --- | --- |
| 4 | 24 | 48 |
| 8 | 40,320 | 3,584 |
| 12 | 479,001,600 | 135,168 |
| 16 | 20,922,789,888,000 | 3,932,160 |
| 18 | about $6.4 \times 10^{15}$ | 20,054,016 |

For four calls the table is more work than trying everything. The method was published in 1962, by Bellman and, independently, by Held and Karp. It remains the standard way to an exact answer for a dozen or so stops in an interview; memory gives out at a little over 20.

**Edge cases.** With no calls the answer is 0, and with one it is there and back. If the tuner need not come home, take the smallest value in the row for all calls, 98 here, ending at C. If a call must be made before another, skip any step that would break the rule: a set that contains the later call without the earlier one is then never reached.

**Follow-up: some calls have appointment times.** If a customer is only in after ten o'clock, arriving early means waiting, so the clock matters as well as the distance. It is tempting to add the time of day to the state. It is not needed. For a fixed set and last call, arriving earlier is never worse, because you can always wait. So let `best` hold the *earliest finishing time*, and keep the state as it is. Whenever a second quantity could be added to the state, ask first whether less of it is always at least as good. If so, it can be the value.

## Counting the steps

The costs so far were argued. Here they are counted. The beam of Problem 7 is a good subject, because it can be solved in three ways: try every order of the cuts, recurse on pieces without storing anything, or fill the table.

`beam_counts` runs the plain recursion with its arithmetic removed and counts its calls. It also adds up the inner steps of the table, one for each piece and each possible first cut. The second function serves the next experiment.

### Python
```python
def beam_counts(marks):
    calls = 0

    def saw(left, right):
        nonlocal calls
        calls += 1
        for mid in range(left + 1, right):
            saw(left, mid)
            saw(mid, right)

    saw(0, marks + 1)
    table_steps = sum((gap - 1) * (marks + 2 - gap) for gap in range(2, marks + 2))
    return calls, table_steps


def amounts_visited(amount, tokens):
    seen = {amount}
    waiting = [amount]
    while waiting:
        value = waiting.pop()
        for token in tokens:
            if token <= value and value - token not in seen:
                seen.add(value - token)
                waiting.append(value - token)
    return len(seen)
```

### JavaScript
```javascript
function beamCounts(marks) {
  let calls = 0;
  function saw(left, right) {
    calls++;
    for (let mid = left + 1; mid < right; mid++) {
      saw(left, mid);
      saw(mid, right);
    }
  }
  saw(0, marks + 1);
  let tableSteps = 0;
  for (let gap = 2; gap < marks + 2; gap++) tableSteps += (gap - 1) * (marks + 2 - gap);
  return [calls, tableSteps];
}

function amountsVisited(amount, tokens) {
  const seen = new Set([amount]);
  const waiting = [amount];
  while (waiting.length) {
    const value = waiting.pop();
    for (const token of tokens) {
      if (token <= value && !seen.has(value - token)) {
        seen.add(value - token);
        waiting.push(value - token);
      }
    }
  }
  return seen.size;
}
```

| Marks | Orders of cutting | Calls, plain recursion | Steps, table |
| --- | --- | --- | --- |
| 2 | 2 | 9 | 4 |
| 4 | 24 | 81 | 20 |
| 6 | 720 | 729 | 56 |
| 8 | 40,320 | 6,561 | 120 |
| 10 | 3,628,800 | 59,049 | 220 |
| 12 | 479,001,600 | 531,441 | 364 |

![Three curves on a logarithmic scale: orders, plain recursion and table steps against the number of marks](13-growth.svg)
<p align="center">Figure 16: Work for a beam with 1 to 12 marks; each step up the vertical axis is ten times more</p>

The middle column holds powers of 3, which is no accident. A piece with $m$ marks makes one call for itself and two for each first cut, and working out the sum gives $T(m) = 3\,T(m-1)$. So there are two separate gains here. Going from orders to pieces takes $m!$ down to $3^m$: the recursion does not care in which order the left half and the right half are finished. Storing the pieces takes $3^m$ down to about $m^3/6$. People often credit the table with both, but the first came from choosing a good state, before anything was stored.

Look also at the first row. For two marks the table is more work than trying both orders. On tiny inputs the slow way is often the fastest, which is why it makes such a convenient check on the clever one.

In seconds, on one laptop with Python 3.14, the plain recursion takes about 13 milliseconds for 10 marks and 113 for 12. At a factor of 3 for each mark, 20 marks would take some 12 minutes and 30 marks more than a year. The table does 100 marks in about 15 milliseconds.

### When top down does less

The table in the section on top down and bottom up says that memoised recursion computes only the cells it can reach. How much can that matter? Make up an amount of 10,000 with tokens worth 100, 250 and 400. The bottom-up loop fills 10,001 cells. Following the tokens down from 10,000, `amounts_visited` finds that only 199 amounts are ever asked for, all multiples of 50. The rest of the table is filled with care and never read.

It goes the other way when every cell is needed, since a call and a lookup cost more than a step of a loop. For Problem 1 with 900 days, the loop took 46 microseconds and the cached recursion 286, about six times as long, and the cache held 93 kilobytes where the loop held two numbers.

A third way gets the better half of each: divide all the values by their greatest common divisor first. The amount becomes 200 and the tokens 2, 5 and 8, and the plain loop fills 201 cells.

## Smaller tables

When a table does not fit in memory, or takes too long to fill, there are four things to try. They are in the order in which they usually help.

### Keep only the rows you read

Ask how far back the formula reaches. Problem 1 reaches two cells back, so two numbers do. Problems 4, 5 and 13 reach one row back, so one finished row and one under construction do. In Problem 12 the reach has no limit, but dominated entries can go. In Problem 7 a cell reads ranges of every shorter length, so nothing can be dropped, and the full triangle has to stay.

For two recipes of 2,000 steps each, the row version of Problem 4 peaked at 58 kilobytes in Python, and the full table at 35 megabytes. Put the *shorter* sequence along the row and the memory falls to the smaller of the two lengths.

### Get the choices back without the table

The row version gives the length and loses the steps. The full table gives the steps and needs $O(mn)$ memory. Daniel Hirschberg showed in 1975 that you can have both, at the price of about twice the time.

Cut the first recipe in half. Wherever the best matching goes, it must cross from the top half to the bottom half at *some* position `j` of the second recipe: the top half is matched with the first `j` steps, and the bottom half with the rest. For the top half, one pass that keeps a single row gives the best count against *every* beginning of the second recipe at once, because the last row holds them all. For the bottom half, run the same pass on both sequences reversed, and get the best count against every ending. Add the two rows together, and the largest sum shows where the best matching crosses.

With chop, fry, stir, serve cut after fry, and the second recipe chop, stir, salt, serve:

| Cross after | 0 | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- | --- |
| Top half with the steps before | 0 | 1 | 1 | 1 | 1 |
| Bottom half with the steps after | 2 | 2 | 1 | 1 | 0 |
| Sum | 2 | **3** | 2 | 2 | 1 |

So chop and fry go with chop, and stir and serve go with stir, salt, serve. Each half is now a smaller problem of the same kind, and recursion finishes the job.

![A grid cut in half by a horizontal line; two smaller blocks remain where the best path can run](13-halving.svg)
<p align="center">Figure 17: The first pass covers the whole grid and finds one crossing point; only the two shaded blocks remain, and they hold half the cells</p>

### Python
```python
def shared_counts(first, second):
    above = [0] * (len(second) + 1)
    for step in first:
        row = [0]
        for j, other in enumerate(second):
            row.append(above[j] + 1 if step == other else max(above[j + 1], row[j]))
        above = row
    return above


def shared_steps_lean(first, second):
    if not first or not second:
        return []
    if len(first) == 1:
        return [first[0]] if first[0] in second else []
    half, n = len(first) // 2, len(second)
    top = shared_counts(first[:half], second)
    bottom = shared_counts(first[half:][::-1], second[::-1])
    cut = max(range(n + 1), key=lambda j: top[j] + bottom[n - j])
    return (shared_steps_lean(first[:half], second[:cut])
            + shared_steps_lean(first[half:], second[cut:]))
```

### JavaScript
```javascript
function sharedCounts(first, second) {
  let above = new Array(second.length + 1).fill(0);
  for (const step of first) {
    const row = [0];
    second.forEach((other, j) => {
      row.push(step === other ? above[j] + 1 : Math.max(above[j + 1], row[j]));
    });
    above = row;
  }
  return above;
}

function sharedStepsLean(first, second) {
  if (first.length === 0 || second.length === 0) return [];
  if (first.length === 1) return second.includes(first[0]) ? [first[0]] : [];
  const half = first.length >> 1;
  const n = second.length;
  const top = sharedCounts(first.slice(0, half), second);
  const bottom = sharedCounts(first.slice(half).reverse(), [...second].reverse());
  let cut = 0;
  for (let j = 1; j <= n; j++) {
    if (top[j] + bottom[n - j] > top[cut] + bottom[n - cut]) cut = j;
  }
  return [
    ...sharedStepsLean(first.slice(0, half), second.slice(0, cut)),
    ...sharedStepsLean(first.slice(half), second.slice(cut)),
  ];
}
```

Whatever the crossing point, the two remaining blocks have half the cells of the whole. Their blocks have a quarter, and so on, so the total is $1 + \tfrac12 + \tfrac14 + \ldots$, never more than twice the grid. Run on two lists of 2,000 made-up steps, it computed 1.999 times the cells of a single pass, took 0.65 seconds against 0.52 for the full table, and peaked at 0.19 megabytes against 35.

### Turn the table round

The table for Problem 6 is as wide as the grant. If the costs were in pounds and the grant were two million, it would have two million columns, although four workshops offer only 137 places between them. Swap the roles. Let `least[p]` be the smallest cost of offering exactly `p` places, and read the answer off at the end: the largest `p` whose cost is within the grant.

### Python
```python
def grant_by_places(costs, places, grant):
    if grant < 0:
        return 0
    most = sum(places)
    least = [0] + [float("inf")] * most
    for cost, seats in zip(costs, places):
        for total in range(most, seats - 1, -1):
            least[total] = min(least[total], least[total - seats] + cost)
    return max(total for total in range(most + 1) if least[total] <= grant)
```

### JavaScript
```javascript
function grantByPlaces(costs, places, grant) {
  if (grant < 0) return 0;
  const most = places.reduce((sum, seats) => sum + seats, 0);
  const least = new Array(most + 1).fill(Infinity);
  least[0] = 0;
  for (let w = 0; w < costs.length; w++) {
    for (let total = most; total >= places[w]; total--) {
      least[total] = Math.min(least[total], least[total - places[w]] + costs[w]);
    }
  }
  let total = most;
  while (least[total] > grant) total--;
  return total;
}
```

For the village hall, `least` has 138 cells however large the grant is. The value and the index of a table can trade places whenever the question "how much value for this cost?" can also be put as "how little cost for this value?" Pick the one with the smaller range.

### Store only the states that occur

If few of the possible states can be reached, a map holds just those. Exercise 11 does this for two porters: a table over all pairs of doors would be large, and a map of the positions that actually arise stays small. If both ranges in a budget problem are huge but there are only 30 or 40 items, a different idea helps: split the items into two halves, list all $2^{20}$ or so totals of each half, sort one list, and find the best partner for each entry of the other by binary search. That is no longer dynamic programming, and it is often the answer when the table is hopeless.

## Debugging clinic

Six broken programs follow. All of them give the right answer on some examples. Five are broken by a very small input, and one is never wrong but has a different fault. Try to find the input, or the fault, before reading on. A wrong table is hard to see through by staring at the code; printing it for a tiny case is nearly always quicker.

### 1. The cache that remembers too little

Problem 6, written top down.

```text
memo = {}
best(i, budget):
    if i == 0: return 0
    if i in memo: return memo[i]
    value = best(i - 1, budget)
    if costs[i-1] <= budget:
        value = max(value, best(i - 1, budget - costs[i-1]) + places[i-1])
    memo[i] = value
    return value
```

Two workshops, each costing 1 and offering 1 place, with a grant of 1: this returns 2, although only one can be paid for. The answer depends on `i` *and* `budget`, and the cache is keyed by `i` alone. `best(1, 1)` is worked out first and stored as 1; when `best(1, 0)` is asked for, the same entry comes back.

The rule: every argument that changes during the recursion belongs in the key. The bug often appears during an interview's follow-up, when a new parameter is added to the function and not to the memo. `functools.cache` keys by all arguments and avoids it.

### 2. One row, updated too soon

Problem 4 with a single row, in the manner of Problem 6.

```text
row = [0] * (len(second) + 1)
for step in first:
    for j, other in enumerate(second):
        if step == other: row[j+1] = row[j] + 1
        else:             row[j+1] = max(row[j+1], row[j])
return row[-1]
```

One recipe is "stir", the other is "stir, stir". The program finds two shared steps. When it reaches the second "stir" it reads `row[j]`, wanting the value from the row above and to the left, but that cell was overwritten a moment ago and already counts the same "stir".

In Problem 6 a downward loop cured the same fault. It cannot do so here, because the other branch needs the *new* value on the left. The cure is to save the old diagonal in a variable before overwriting it, or to keep two rows. When you shrink a table, take each cell the formula reads and say aloud whether it should be old or new.

### 3. Right answer, wrong speed

Can an amount be made exactly from tokens worth 4 and 6?

```text
can(v):
    if v == 0: return True
    if memo.get(v): return memo[v]
    memo[v] = any(can(v - t) for t in tokens if t <= v)
    return memo[v]
```

There is no wrong answer to find. The fault is that `memo.get(v)` gives `False` both when `v` has not been solved and when it has been solved and the answer was no. Every "no" is worked out again each time it is needed. For an amount of 31 that is 113 calls; for 61 it is 7,738; for 91 it is 525,455, although only 45 different amounts are ever stored. With `if v in memo` the last figure becomes 86.

Counting problems suffer in the same way when many counts are 0. In JavaScript, `if (memo[key])` has the fault and `memo.has(key)` does not. Suspect it whenever a memoised solution passes the small tests and times out on the large ones, above all when the answer is "no".

### 4. Reading off the front of the list

Problem 2 without the check that a token fits.

```text
fewest = [0] + [inf] * amount
for value in 1 .. amount:
    for token in tokens:
        fewest[value] = min(fewest[value], fewest[value - token] + 1)
return fewest[amount]
```

With an amount of 1 and a single token worth 3, Python answers 1. The index `value - token` is −2, and in a list of two cells `fewest[-2]` is the first one, which holds 0. So one token worth 3 pays 1. With an amount of 2 the same program is right, since −1 happens to be a cell that holds infinity.

A negative index in Python does not fail; it counts from the end. In JavaScript the same read gives `undefined`, the sum is `NaN`, and `Math.min` passes the `NaN` on to every cell that depends on it. Python's version is worse, because the wrong number looks like an answer. Guard the index, or shift the table by a few cells of infinity so that no read can go negative.

### 5. Asking one row for its history

To report *which* workshops to run, this version of Problem 6 notes the last workshop that improved each cell, and walks back.

```text
for w in range(len(costs)):
    for budget from grant down to costs[w]:
        if best[budget - costs[w]] + places[w] > best[budget]:
            best[budget] = best[budget - costs[w]] + places[w]
            last[budget] = w
budget = grant
while last[budget] is not None:
    report last[budget]
    budget -= costs[last[budget]]
```

One workshop, cost 1, with a grant of 2: it is reported twice. Both `last[2]` and `last[1]` name it. When the walk steps from budget 2 to budget 1, it wants to know what cell 1 looked like *before* workshop 0 was considered, and the row only remembers how it looked at the end.

On the four workshops of Problem 6 the program gives the right pair, so the example would not have caught it. A single row holds the final values and no history. Keep one row of notes for each workshop, `took[w][budget]`, true if `w` improved that cell, and walk the rows from last to first. That costs a bit of memory for each cell, much less than keeping all the values.

### 6. "At most" where the question said "exactly"

A sponsor insists that the grant be spent to the last pound, and asks for the most places on that condition.

```text
best = [0] * (grant + 1)
for w in range(len(costs)):
    for budget from grant down to costs[w]:
        best[budget] = max(best[budget], best[budget - costs[w]] + places[w])
return best[grant]
```

One workshop costing 2, with a grant of 3, gives its places as the answer, although the money cannot be spent exactly. The loops are the correct ones from Problem 6. The fault is in the first line. Filling the row with 0 says "with any budget, doing nothing is worth 0", and that is a true base case only if money may be left over. For "exactly", the only thing you can do without spending is to have nothing to spend: `best[0] = 0` and every other cell minus infinity.

The initial values are the base cases. They are as much a part of the recurrence as the loop, and they are where "at most", "exactly" and "at least" are told apart.

### Tests that need no answers

Comparing with a brute force on small random inputs, as in Chapter 14, is the best test there is. But some checks need no second program, and work at any size, because they compare the function with itself.

| Change the input like this | The answer should |
| --- | --- |
| Reverse the days of Problem 1, or mirror the marks on the beam | Stay the same |
| Swap the two recipes, or the two spellings | Stay the same |
| Add a token larger than the amount | Stay the same |
| Multiply every pay, or every length on the beam, by 3 | Be multiplied by 3 |
| Raise the grant by 1 | Never fall |
| Go from one spelling to another by way of a third | Never be shorter than going directly |
| Add up a whole row of the spinner's table | Give $s^n$ |

These are quick to write, and they catch real faults. Swapping the recipes exposes program 2 above: "stir" against "stir, stir" gives 2, and the other way round it gives 1, so at least one is wrong. Adding a useless token exposes program 4. Neither test says what the right answer is, and neither needs to.

### Before you say "done"

- Say what one cell means, in a sentence, and check the base cells against that sentence. The number of ways to pay 0 is 1.
- For every read, ask: is that cell final, and is it old or new?
- Use infinity or `None` for "impossible". A 0 or a −1 wins comparisons that it should lose.
- If the question wants the choices as well as the value, decide how to get them back *before* shrinking the table.
- Run a case of size 0, a case of size 1, and one that you can solve by hand and that defeats the obvious greedy rule.

## Which pattern is it?

Twelve short descriptions, all invented. After each comes the pattern that fits and the detail that gives it away. Cover the second paragraph and decide first.

**1.** *A choir has 40 songs, each with a length in whole minutes. Can some of them fill exactly 75 minutes?*

Dynamic programming over amounts, a table of true and false from 0 to 75. The giveaways are "exactly", "can some of them", and a small whole number to aim at. If the lengths were in thousandths of a second the table would have 4.5 million columns, and you would start to think about splitting the songs into two halves.

**2.** *The same choir wants to see every possible programme of exactly 75 minutes.*

Backtracking, Chapter 12. "Every" asks for the programmes themselves, and there may be millions. A table can still help as a guide: build the true-or-false table first and never step into a branch from which 75 cannot be reached.

**3.** *A gardener records each day's rain. Find the longest run of consecutive days with at most 30 millimetres in total.*

A sliding window, Chapter 2. The days are consecutive, rain is never negative, and a longer run can only be wetter. If the word "consecutive" were missing, sorting would do: take the driest days first.

**4.** *Five electric bikes share one charger, and each needs a different time. In which order should they charge, so that the total of the waiting times is as small as possible?*

Greedy, Chapter 14: shortest first. Swap two neighbours that are in the wrong order and the total falls, whatever the others do, so no table is needed. "In which order" can suggest a table over ranges or sets, but here a local swap settles it.

**5.** *Two hundred jars stand in a row. Divide the row into six stretches, one for each shelf, so that the heaviest shelf is as light as possible.*

Binary search on the answer, Chapter 6. For a proposed limit, one pass tells you how many shelves are needed. Dynamic programming works too, with `best[i][k]` for the first `i` jars on `k` shelves, at about $6 \times 200^2$ steps. Both are fine at this size, and at a million jars only the first is. "Make the largest as small as possible" over a row is the signal.

**6.** *A painter covers a fence in stripes. One stroke paints any unbroken stretch in one colour, and later strokes may cover earlier ones. Given the colours wanted, how few strokes are enough?*

Dynamic programming over ranges. The strokes nest inside each other like the halves of the beam, and the colour at the two ends of a stretch decides whether one stroke can serve both. "Over a stretch, then inside that stretch" is the mark of a range table.

**7.** *Between islands there are ferries with fares. Find the cheapest way from one island to another.*

A shortest path, Chapter 11. Ferry routes run in circles, so there is no order in which to fill a table. If the statement added that every ferry goes further east, there would be, and one pass from west to east would do.

**8.** *A restoration has 60 jobs. Some must be finished before others can start, and each has a length. With enough workers, how early can the whole be finished?*

Both. The order comes from a topological sort, Chapter 11, and along that order each job's earliest finish is its own length plus the latest finish among the jobs it waits for. That is a table filled in one pass over a graph without loops.

**9.** *How many stretches of consecutive days did a shop's till end exactly level, with takings equal to costs?*

Running totals with a hash map, Chapter 4. It counts, and it sounds like a counting table, but the stretches are contiguous, and a stretch is level exactly when the running total is the same at both ends.

**10.** *How many whole numbers up to a million million contain the digit 7 exactly twice?*

Digits under a limit, as in Problem 16, with the number of 7s so far in the state. The giveaway is a limit far too large to loop over, together with a rule about digits.

**11.** *Nine interpreters must be matched with nine sessions, and each pairing has a cost. Find the cheapest matching.*

A table over sets, as in Chapter 15: $2^9$ sets of sessions. With 200 interpreters the table is out of the question, and the right tool is a method for the assignment problem, such as the Hungarian algorithm. The number in the statement decides.

**12.** *A lorry has a tank for 600 kilometres, and stations along the road charge different prices. What is the least that the fuel for the journey can cost?*

If the driver must fill the tank completely at every stop, it is a table over stations: the cheapest way to leave each one. If any amount may be bought, a greedy rule works: at each station, buy just enough to reach the next cheaper one within range, or fill up if there is none. One clause in the statement moves the problem to another chapter, so read it twice.

What these have in common is a habit. First ask whether the thing chosen is contiguous, then whether the answer is one value or a list, then whether a single choice can be shown to be safe, and only then reach for a table. Last, look at the sizes: they tell you which table is allowed.

## Explaining it in an interview

Start with the brute force and its cost: "Trying every set of days is exponential." Then name the repeated work: "But the best total for the first 20 days is needed by every schedule that ends later, and it is the same each time."

Next, say the state and the recurrence in words before writing code: "Let `best[i]` be the most I can earn from the first `i` days. On day `i` I either rest, and get `best[i - 1]`, or work, and get the pay plus `best[i - 2]`." Give the base cases and the order, then the cost as states times work per state, and say whether the table can shrink.

### Follow-up questions

**Can you return the choices, not just the value?** Yes. Keep the full table, then walk back from the final cell, at each step finding which option produced the value, as in Problem 4. Alternatively, store the winning option in a second table as you fill the first.

**What if memory is tight, say an edit distance between two files of 100,000 lines?** One row is enough for the distance itself, $O(n)$ memory. Recovering the actual changes in linear memory takes the halving method from the section "Smaller tables".

**Why does Problem 2 loop upwards and Problem 6 downwards?** Upwards, a cell can read a cell already updated for the same item, so the item can be used again, as unlimited tokens need. Downwards, every cell read still holds a value from before the item was considered, so the item is used at most once.

**What if the amounts in Problem 2 are around a billion?** The table is too large. For coin systems such as 1, 2, 5, 10, 20 and 50, largest first is optimal, and Chapter 14 shows how to test such a claim. For arbitrary values and a huge amount the problem is hard in general.

**How do you know the state is large enough?** Name two histories that share the state and show that whatever may follow one may follow the other. If you can name two for which that fails, you have found what is missing.

**Could this run in parallel?** Cells that do not read each other can be computed at the same time. In an edit table those are the cells of one diagonal running from bottom left to top right; in a range table, all ranges of one length; in the tuner's table, all sets of one size.

**What if one input value changes?** Everything computed before the changed item still holds. If changes come often and anywhere, keep one table from the left and one from the right: for the shift problem, the best that includes a given day is its pay plus the best up to two days before it and the best from two days after it.

## Two mock interviews

Both are invented, and shortened from what 40 minutes would hold. The comments in italics say what the interviewer is weighing.

### The first: moorings along a canal

**Interviewer:** A narrowboat travels along a canal with moorings numbered 0 to `n - 1`. It starts at mooring 0 and must end at the last. Each night it stops at a mooring and pays that mooring's fee. In one day it can move forward by at most `k` moorings. What is the least it can pay in all?

**Candidate:** Let me check a few things. Does it pay at mooring 0?

**Interviewer:** No, that is home. It does pay at the last one.

**Candidate:** And are fees ever negative? Is there a limit on the number of days?

**Interviewer:** Fees are zero or more, and there is no limit.

**Candidate:** Then a small example, to be sure I have it. Fees 0, 5, 1, 9, 2, 4 and `k = 2`. It could go 0, 2, 4, 5 and pay 1 + 2 + 4 = 7. Going 0, 1, 3, 5 pays 18. So 7 looks right.

*Three questions, each of which could change the solution, and an example worked by hand. This is a strong opening and has taken two minutes.*

**Candidate:** The slow way is to try every choice of stops, which is up to $2^{n-2}$. Greedy, taking the cheapest mooring within reach, worries me. With fees 0, 3, 2, 2, 9, 0 and `k = 3`, the cheapest within reach of home are moorings 2 and 3. From 2, mooring 5 is within reach, for 2 in all. If I break the tie the same way every time I might be lucky or not, but I would rather not depend on that.

**Interviewer:** Can you show me a case where greedy really fails?

**Candidate:** I need a cheap mooring that makes me stop once too often. Fees 0, 1, 2, 9, 5 with `k = 2`. Greedy goes to mooring 1 for 1, then to 2 for 2, then to 4 for 5: 8 in all. Going straight to 2 and then to 4 costs 7. So greedy fails.

*The first attempt at a counterexample did not work, and the candidate said so and moved on. The second came from asking what would have to go wrong. That is worth more than a remembered example.*

**Candidate:** So, last decision: the boat arrives at mooring `i` from some mooring `j` with `i - k <= j < i`. Whatever it did before `j` does not matter, only what it paid. Let `best[i]` be the least paid to stand at mooring `i` with its fee paid. Then `best[i] = fee[i] + min(best[j])` over those `j`, with `best[0] = 0`. Left to right. That is `n` states with up to `k` options, so $O(nk)$.

**Interviewer:** Good. Suppose `n` is a million and `k` is ten thousand.

**Candidate:** Then that is ten billion steps, too slow. The states are fine; it is the minimum that is expensive. For `i + 1` I take the minimum of nearly the same `k` cells as for `i`: one leaves and one arrives. It is a sliding window minimum.

I could keep the cells in a heap and throw away the top while it is out of range. That would be $O(n \log n)$. Or, better, a queue of candidates. If a newer cell is no dearer than an older one, the older one can never be the minimum again, because it also leaves the window sooner. So I remove from the back everything that the new cell beats, and the front is always the minimum.

**Interviewer:** Write that one.

### Python
```python
from collections import deque


def cheapest_moorings(fees, reach):
    if len(fees) <= 1:
        return 0
    best = [0] * len(fees)
    window = deque([0])
    for i in range(1, len(fees)):
        if window[0] < i - reach:
            window.popleft()
        best[i] = fees[i] + best[window[0]]
        while window and best[window[-1]] >= best[i]:
            window.pop()
        window.append(i)
    return best[-1]
```

### JavaScript
```javascript
function cheapestMoorings(fees, reach) {
  if (fees.length <= 1) return 0;
  const best = new Array(fees.length).fill(0);
  const window = [0];
  let front = 0;
  for (let i = 1; i < fees.length; i++) {
    if (window[front] < i - reach) front++;
    best[i] = fees[i] + best[window[front]];
    while (window.length > front && best[window[window.length - 1]] >= best[i]) window.pop();
    window.push(i);
  }
  return best[best.length - 1];
}
```

*The candidate named what was slow, the minimum and not the number of states, before proposing anything. Two options were given with their costs, and the choice had a reason.*

**Candidate:** Let me run it on my first example, `k = 2`. The queue starts as mooring 0. At 1: `best` is 5, queue 0, 1. At 2: 0 is still in reach, `best` is 1, and it beats the 5, so the queue is 0, 2. At 3: 0 has left the window; the front is 2, so 9 + 1 = 10. At 4: the front is 2, still in reach, 2 + 1 = 3; this beats the 10, so the queue is 2, 4. At 5: 2 has left, the front is 4, 4 + 3 = 7. Correct.

Each mooring enters the queue once and leaves at most once, so it is $O(n)$ time, and $O(n)$ space for `best`. With no moorings or one, nothing is paid. And `k` must be at least 1, or the boat cannot move.

**Interviewer:** Why only one `popleft`, and not a loop?

**Candidate:** The window moves by one mooring each time, so at most one index can fall out of it at each step. If I skipped closed moorings, a loop would be needed.

**Interviewer:** And if I want the stops themselves?

**Candidate:** When I compute `best[i]`, the front of the queue is where it came from. I would store that index and follow it back from the last mooring.

*Tested by hand without being asked, and the last two answers show that the code is understood and not recalled. This is a clear yes.*

### The second: chimes from a bell tower

**Interviewer:** A bell tower plays short tunes. Each has a length in seconds, and a chime is a sequence of tunes that lasts exactly `total` seconds. Tunes can be repeated, but the same tune never plays twice in a row. How many different chimes are there?

**Candidate:** This is the change-making count. `ways[t]` is the number of chimes of length `t`, and I add up `ways[t - length]` over the tunes. Base case `ways[0] = 1`. I'll write it.

```text
ways = [1] + [0] * total
for t in 1 .. total:
    for length in lengths:
        if length <= t: ways[t] += ways[t - length]
return ways[total]
```

*Too fast. The candidate matched the problem to one already known and did not mention the rule about repeats, which is the only unusual thing in the statement. The interviewer's best move is a small case.*

**Interviewer:** Try it with tunes of 2 and 3 seconds and a total of 4.

**Candidate:** `ways[2]` is 1. `ways[3]` is 1. `ways[4]` is `ways[2] + ways[1]`, so 1. The chime is 2 + 2. Oh. That is the same tune twice in a row. The answer should be 0.

**Interviewer:** So what went wrong?

**Candidate:** I ignored a rule. I could subtract the bad ones: for each tune, take away the chimes that end with it twice, `ways[t - 2 * length]`.

**Interviewer:** Would that be right?

**Candidate:** Let me test it before I defend it. One tune of 1 second, and a total of 3. The true answer is 0. With the subtraction, `ways[1] = 1`. `ways[2] = ways[1] - ways[0] = 0`. `ways[3] = ways[2] - ways[1] = -1`. A negative count. So no. I am subtracting chimes that were already excluded.

*This is the turning point. The candidate had a patch that sounded reasonable, tested it unprompted, and dropped it within a minute. Interviewers see many people defend the patch.*

**Candidate:** Let me go back to the method and stop guessing. The last decision is which tune plays last. What must I know about the rest to be allowed to add tune `i`? The time used, and whether the rest ended with tune `i`. The time alone does not say that. My state is too small.

So let `ending[t][i]` be the number of chimes of length `t` that end with tune `i`. Then `ending[t][i]` is the sum of `ending[t - length_i][j]` over all `j` except `i`. The empty chime ends with no tune, so I need it to count for every `i`.

**Interviewer:** What does that cost?

**Candidate:** `total` times `k` states, with `k` options each: $O(total \cdot k^2)$. But the sum over all `j` except `i` is the whole row's sum less one entry. If I keep `ways[t]` as the row's sum, then

$$ending_{t,i} = ways_{t - length_i} - ending_{t - length_i,\, i}$$

That makes $O(total \cdot k)$. And it is what my patch was reaching for: subtract the chimes that *legally* end with tune `i`, not all the sequences two tunes back.

*A full recovery, and more: the candidate explains why the patch failed in the terms of the correct solution.*

**Candidate:** For the base case, `ways[0] = 1` and `ending[0]` is all zeros, because the empty chime ends with nothing. Then a first tune gets 1 - 0 = 1. Good.

### Python
```python
def chime_count(lengths, total):
    if total < 0:
        return 0
    ways = [1] + [0] * total
    ending = [[0] * len(lengths) for _ in range(total + 1)]
    for t in range(1, total + 1):
        for tune, length in enumerate(lengths):
            if length <= t:
                ending[t][tune] = ways[t - length] - ending[t - length][tune]
        ways[t] = sum(ending[t])
    return ways[total]
```

### JavaScript
```javascript
function chimeCount(lengths, total) {
  if (total < 0) return 0;
  const ways = new Array(total + 1).fill(0);
  ways[0] = 1;
  const ending = Array.from({ length: total + 1 }, () => new Array(lengths.length).fill(0));
  for (let t = 1; t <= total; t++) {
    lengths.forEach((length, tune) => {
      if (length <= t) ending[t][tune] = ways[t - length] - ending[t - length][tune];
      ways[t] += ending[t][tune];
    });
  }
  return ways[total];
}
```

**Candidate:** Tunes 2 and 3, total 4. `ending[2]` is 1, 0, so `ways[2] = 1`. `ending[3]`: the 2 needs `ways[1]`, which is 0; the 3 gives 1. So `ways[3] = 1`. At 4: the 2 gives `ways[2] - ending[2][0] = 1 - 1 = 0`, and the 3 gives `ways[1] = 0`. Total 0, as it should be. At 5: 2 after 3 and 3 after 2, so 2.

**Interviewer:** What if two different tunes have the same length?

**Candidate:** They are different tunes, so they may follow each other. The state is keyed by the tune's number and not its length, so two tunes of 2 seconds and a total of 4 give 2.

**Interviewer:** We are nearly out of time. What would you do differently?

**Candidate:** Read the rule back to you before writing. "Never twice in a row" says that the state has to remember the last tune, and I would have seen that in the first minute if I had asked what the past forbids.

*The start would have been a no. The finish is a yes at most companies, though a less confident one than the first interview earned. What rescued it was a method to return to. Notes from such a session tend to read "jumped to code; found own bug with a small case; derived the right state; strong at the end".*

## Notes on Python and JavaScript

**Depth.** Python's default recursion limit is 1,000 calls. In one test, `best_earnings_top_down` managed 996 days and failed on 997; the exact figure depends on how many calls are already open. `sys.setrecursionlimit` raises the limit, but the memory behind it is finite: with the limit set to 100,000, a run of 50,000 days still ended in a `RecursionError`, this time reporting a stack overflow. JavaScript has no such setting in the language. Under Node 22, `bestEarningsTopDown` failed beyond 6,884 days on the same machine, a figure that changes with the size of the function and the version. When a chain can be longer than a few hundred steps, write the loop.

**Caching.** `functools.cache` needs arguments that can be hashed, so pass an index into a list and not a slice of the list. It also keeps every argument and result until it is cleared. Defining the cached function *inside* the solving function, as this chapter does, gives each call a fresh cache that disappears afterwards. A cached function at the top level that reads a global list will happily return answers for yesterday's list.

**Rows that are one row.** `[[0] * n] * m` in Python and `new Array(m).fill(new Array(n).fill(0))` in JavaScript both make `m` references to a single row, and writing to one cell appears to write to the whole column. Build each row afresh, with a comprehension or with `Array.from` and a function.

**Keys.** Python tuples compare by content, so `memo[(i, j)]` works. In JavaScript a `Map` compares arrays by identity: after `map.set([1, 2], 7)`, `map.get([1, 2])` is `undefined`, and a memo built that way never finds anything. Use a text key such as `` `${i},${j}` ``, or better the number `i * width + j`.

**Infinity.** It is safe under `min`, `max` and addition. Subtracting infinity from infinity gives a value that is not a number in both languages, and asking whether that is smaller or larger than anything is always false. A typed array such as `Int32Array` cannot hold infinity at all and stores 0 instead, which is the worst possible stand-in for "impossible". It also wraps round: adding 1 to 2,147,483,647 gives −2,147,483,648. If you use typed arrays for speed, choose `Float64Array`, or a large number that leaves room for adding.

**Big counts.** Python's whole numbers are exact at any size. JavaScript's are exact up to $2^{53}$, and `BigInt` values cannot be mixed with ordinary numbers in one sum: `1n + 1` is a `TypeError`. Decide at the start which kind the table holds.

**Taking the best of a whole row.** `Math.min(...row)` passes every cell as an argument and throws a `RangeError` when the row has a million of them. Keep a running best in the loop.

**Pairs.** In Python, `max` on tuples compares the second item when the first ones tie. That is handy for carrying a choice along with a value, and a surprise if the second item is something you did not mean to rank.

## Try it

Seventeen problems, roughly in order of difficulty. The first five need only the first half of the chapter.

**1. Return the days worked, not just the earnings.** Extend Problem 1 so that it reports which days to work.

*Hint:* keep the whole table of `best` values and walk back.

*Solution:* fill `best[0..n]` as in Problem 1. Then start at `i = n`. If `best[i] == best[i - 1]`, day `i - 1` was not needed, so move to `i - 1`. Otherwise day `i - 1` was worked: record it and jump to `i - 2`, since its neighbour cannot be worked. Reverse the recorded days at the end. With pay 60, 90, 40, 30, 80 and 70, the walk records days 5, 3 and 1.

**2. Count the ways to pay an amount exactly with a set of coins, using each coin as often as you like.**

*Hint:* count instead of minimising, and be careful about what counts as "different".

*Solution:* set `ways[0] = 1` and everything else to 0. For each coin in turn, for each amount from the coin's value upwards, add `ways[amount - coin]` to `ways[amount]`. With coins 1, 2 and 5 and an amount of 5 this gives 4: 5, 2 + 2 + 1, 2 + 1 + 1 + 1, and five 1s. The loop order matters. With the coins outside, each combination is counted once; with the amounts outside, 2 + 1 + 1 + 1 and 1 + 2 + 1 + 1 count separately, and the answer becomes 9.

**3. The longest rising sequence of readings.** A weather station logs a reading each hour. Find the longest sequence of readings, not necessarily consecutive, in which each is higher than the one before.

*Hint:* let `rise[i]` be the longest such sequence that ends at reading `i`.

*Solution:* `rise[i]` is 1 plus the largest `rise[j]` over earlier, lower readings `j`, or 1 if there are none; the answer is the largest `rise[i]`. With readings 12, 15, 11, 14, 18, 13, 16 and 19, the values are 1, 2, 1, 2, 3, 2, 3 and 4, so the answer is 4, for example 12, 14, 16, 19. This is $O(n^2)$; keeping the smallest last reading for each length and placing each new reading by binary search, from Chapter 6, gives $O(n \log n)$.

**4. Splitting a run-together tag.** A bakery's social media tag lost its spaces: "bakesaleoff". Given a list of words, can it be split into words from the list?

*Hint:* let `can[i]` say whether the first `i` letters can be split.

*Solution:* `can[0]` is true. `can[i]` is true if some earlier `j` has `can[j]` true and the letters from `j` to `i` form a word on the list. With the words bake, bakes, sale, ale and off, `can[11]` is true, through "bake sale off" or "bakes ale off". That is $O(n^2)$ slices, each looked up in a set.

**5. Routes across a marsh.** A boardwalk covers a marsh in a grid of squares, four rows of five. Walkers start in the north-west corner and go only east or south to the south-east corner. The square in the second row, third column, is flooded, and so is the first square of the bottom row. How many routes are there?

*Hint:* every route enters a square from the north or from the west.

*Solution:* the routes to a square are the routes to the one above plus the routes to the one on its left, with 0 for a flooded square and 1 for the start. The rows come out as 1, 1, 1, 1, 1; then 1, 2, 0, 1, 2; then 1, 3, 3, 4, 6; then 0, 3, 6, 10, 16. The answer is 16. One row of memory is enough: going from left to right, `row[c] += row[c - 1]`, where the old `row[c]` is the square above. With nothing flooded the count is the binomial $\binom{7}{3} = 35$, a useful check.

**6. Nothing left over.** The mill from the section on proofs wants to tip some sacks together so that the total fills 10-kilo bags exactly, with nothing left. What is the heaviest total it can bag? With sacks of 13, 8, 24, 6 and 17 kilos it is 60.

*Hint:* which facts about the sacks chosen so far does the next sack care about?

*Solution:* only the total's remainder. For each remainder from 0 to 9 keep the heaviest total that has it, or minus infinity. Each new sack moves every entry to a new remainder, and all moves must read the *old* row, so the code copies it first. The cost is $O(n \cdot g)$ for bags of `g` kilos, however heavy the sacks are.

### Python
```python
def heaviest_multiple(weights, group):
    best = [0] + [float("-inf")] * (group - 1)
    for weight in weights:
        new = best[:]
        for left_over, total in enumerate(best):
            if total != float("-inf"):
                place = (left_over + weight) % group
                new[place] = max(new[place], total + weight)
        best = new
    return best[0]
```

### JavaScript
```javascript
function heaviestMultiple(weights, group) {
  let best = new Array(group).fill(-Infinity);
  best[0] = 0;
  for (const weight of weights) {
    const next = [...best];
    best.forEach((total, leftOver) => {
      if (total === -Infinity) return;
      const place = (leftOver + weight) % group;
      next[place] = Math.max(next[place], total + weight);
    });
    best = next;
  }
  return best[0];
}
```

The village kitchen's question, the largest possible remainder, is answered by the same row: take the largest index whose entry is not minus infinity.

**7. Two canoes.** Camping gear must be split between two canoes so that their loads differ as little as possible. Weights are whole kilos. With 8, 7, 6, 5 and 4 the difference can be 0, but loading the heaviest first into the lighter canoe leaves a difference of 4.

*Hint:* you do not need the best value for each load, only whether the load is possible.

*Solution:* a table of true and false over the loads of one canoe, as in description 1 of "Which pattern is it?". Since each entry is one bit, the whole table fits in one large integer: bit `s` is 1 if load `s` can be made. Adding an item of weight `w` shifts the whole table left by `w` and combines it with the old one, which deals with 64 or so loads in a single machine step. Then look for the possible load nearest to half.

### Python
```python
def canoe_difference(weights):
    reachable = 1
    for weight in weights:
        reachable |= reachable << weight
    total = sum(weights)
    lighter = total // 2
    while not reachable >> lighter & 1:
        lighter -= 1
    return total - 2 * lighter
```

### JavaScript
```javascript
function canoeDifference(weights) {
  let reachable = 1n;
  for (const weight of weights) reachable |= reachable << BigInt(weight);
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let lighter = Math.floor(total / 2);
  while (((reachable >> BigInt(lighter)) & 1n) === 0n) lighter--;
  return total - 2 * lighter;
}
```

**8. A word for a glass door.** A name is etched on a glass door and should read the same from inside and outside, so letters may be inserted until it is the same in both directions. How few insertions are enough? For "regatta" it is 3, giving "regattager".

*Hint:* compare the word with itself, reversed.

*Solution:* letters that already have a partner need no help, and they form a subsequence that reads the same both ways. Every other letter needs one insertion as its mirror image. The longest subsequence of that kind is as long as the longest one shared by the word and its reverse, so the answer is `len(word) - shared_steps(word, word[::-1])`. For "regatta" the shared part is "atta", and 7 − 4 = 3. A range table over the stretch between two letters works as well.

**9. A rota that repeats.** The shifts of Problem 1 form a rota that starts again as soon as it ends, so the last day and the first are neighbours too. With pay of 70, 10, 20 and 60, Problem 1 gives 130, but now the 70 and the 60 clash.

*Hint:* make one decision by hand and let the old solution do the rest.

*Solution:* the first and last days cannot both be worked, so at least one is not. The answer is the larger of `best_earnings(pay[1:])` and `best_earnings(pay[:-1])`: here 70 and 90, so 90. A single day needs care, because both slices are then empty: return its pay, or 0 if that is negative. Breaking a circle by fixing one decision and solving a line for each case is a trick that works for many circular tables.

**10. How many best rotas?** A manager wants to know whether there was any choice: in how many ways can the best total of Problem 1 be reached? For 4, 7, 3, 2 and 2 the best is 9, and there are three ways.

*Hint:* carry the count along with the value.

*Solution:* each cell holds a pair, the best total and the number of sets of days that reach it. If one option is better, take its pair. If they tie, keep the total and add the counts. Adding is safe because the options do not overlap: one works the last day and the other does not.

### Python
```python
def best_rotas(pay):
    two_back = one_back = (0, 1)
    for amount in pay:
        work = (two_back[0] + amount, two_back[1])
        if work[0] == one_back[0]:
            now = (work[0], work[1] + one_back[1])
        else:
            now = max(work, one_back)
        two_back, one_back = one_back, now
    return one_back
```

### JavaScript
```javascript
function bestRotas(pay) {
  let twoBack = [0, 1];
  let oneBack = [0, 1];
  for (const amount of pay) {
    const work = [twoBack[0] + amount, twoBack[1]];
    let now = work[0] > oneBack[0] ? work : oneBack;
    if (work[0] === oneBack[0]) now = [work[0], work[1] + oneBack[1]];
    [twoBack, oneBack] = [oneBack, now];
  }
  return oneBack;
}
```

**11. Two porters.** A hotel corridor has numbered doors, and two porters stand at doors 3 and 12. Calls come in order and each must be answered by one of them, who walks to that door and stays there. What is the least total walking? For calls at 2, 8, 12 and 8, sending the nearer porter costs 13, and the best is 7.

*Hint:* after each call, one porter's position is known without storing it.

*Solution:* a state with both positions would do, and half of it is redundant: one of the porters is at the door of the last call. Store only where the *other* one is, in a map from position to least walking. For each new call either porter goes, and whoever stays behind is the new "other". At most `n + 1` positions can arise, so the cost is $O(n^2)$. In general, before you index a table by a quantity, ask whether the rest of the state already determines it.

### Python
```python
def porter_steps(one, two, calls):
    here, other_at = one, {two: 0}
    for door in calls:
        moved = {}
        for other, steps in other_at.items():
            for stays, walks in ((other, here), (here, other)):
                total = steps + abs(walks - door)
                if total < moved.get(stays, float("inf")):
                    moved[stays] = total
        here, other_at = door, moved
    return min(other_at.values())
```

### JavaScript
```javascript
function porterSteps(one, two, calls) {
  let here = one;
  let otherAt = new Map([[two, 0]]);
  for (const door of calls) {
    const moved = new Map();
    for (const [other, steps] of otherAt) {
      for (const [stays, walks] of [[other, here], [here, other]]) {
        const total = steps + Math.abs(walks - door);
        if (total < (moved.get(stays) ?? Infinity)) moved.set(stays, total);
      }
    }
    here = door;
    otherAt = moved;
  }
  return Math.min(...otherAt.values());
}
```

**12. Labels with blanks.** A seed library searches its labels with patterns in which `?` stands for any one letter and `*` for any run of letters, including none. Does the pattern `r?se*` fit the label "rosemary"?

*Hint:* a `*` either stands for nothing more, or swallows one more letter and stays.

*Solution:* let `fits[i][j]` say whether the first `i` marks of the pattern fit the first `j` letters. A letter or `?` needs a fit on the diagonal. A `*` takes either the cell above, standing for nothing, or the cell to the left, swallowing a letter. This is Problem 4's grid holding true and false, and it takes $O(mn)$, where trying every length for every `*` can take exponential time.

### Python
```python
def label_fits(pattern, label):
    fits = [True] + [False] * len(label)
    for mark in pattern:
        row = [fits[0] and mark == "*"]
        for j, letter in enumerate(label):
            if mark == "*":
                row.append(fits[j + 1] or row[j])
            else:
                row.append(fits[j] and mark in ("?", letter))
        fits = row
    return fits[-1]
```

### JavaScript
```javascript
function labelFits(pattern, label) {
  let fits = [true, ...new Array(label.length).fill(false)];
  for (const mark of pattern) {
    const row = [fits[0] && mark === "*"];
    for (let j = 0; j < label.length; j++) {
      if (mark === "*") row.push(fits[j + 1] || row[j]);
      else row.push(fits[j] && (mark === "?" || mark === label[j]));
    }
    fits = row;
  }
  return fits[label.length];
}
```

**13. The last card in the set.** Packets of tea contain one of 12 different cards, each equally likely. How many packets must you expect to buy to own all 12?

*Hint:* the state is the number of different cards you have, and it can stay the same after a purchase.

*Solution:* let $E_k$ be the expected number still to buy when you own $k$ different cards. The next packet is a repeat with chance $k/12$, so $E_k = 1 + \tfrac{k}{12} E_k + \tfrac{12 - k}{12} E_{k+1}$. The unknown $E_k$ appears on both sides, which would trap a recursive program in a loop. A line of algebra removes it: $E_k = \tfrac{12}{12 - k} + E_{k+1}$, with $E_{12} = 0$. Adding up gives about 37.2 packets, and the last card alone accounts for 12 of them. Whenever a state can lead back to itself, solve for it first and then fill the table.

**14. Taking down a fence.** Posts stand along a line with a chain between each pair of neighbours. When a post is removed, its two chains are replaced by one new chain, bought by the metre, that joins its neighbours. The two end posts stay. In which order should the others be removed, to buy as little chain as possible?

*Hint:* film the work and play the film backwards.

*Solution:* choosing the first removal does not split the problem, because the posts on either side still affect each other. Choose the *last* one: when it goes, only the end posts are left, and the chain bought is the full length. Before that, the posts to its left and to its right never met. That is exactly Problem 7, since a removal played backwards is a cut. The answer is `cheapest_cuts(length, posts)`, without a new line of code. If the first decision leaves pieces that still depend on each other, try the last.

**15. Paving a path.** A path is 2 metres wide and `n` metres long. It is paved with slabs of 1 by 2 metres, laid either way, and square slabs of 2 by 2. How many patterns are there?

*Hint:* look at how the far end is covered.

*Solution:* the last metre is covered by one slab laid across the path, leaving `n - 1` metres; or the last two metres are covered by two slabs laid lengthways or by one square slab, leaving `n - 2`. So `ways[n] = ways[n - 1] + 2 * ways[n - 2]`, with `ways[0] = ways[1] = 1`. The values run 1, 1, 3, 5, 11, 21, 43. Check that the options do not overlap: the far end tells you which one was used. For a path 3 metres wide the far edge can be ragged, and the state must describe its shape, one bit for each row.

**16. Strokes on a fence.** This is description 6 of "Which pattern is it?". One stroke paints any unbroken stretch of boards in one colour, and later strokes cover earlier ones. For red, green, red, blue, red, three strokes are enough: red all along, then green, then blue. How few are enough in general?

*Hint:* think about the stroke that paints the first board, and about the next board that the same stroke leaves visible.

*Solution:* let `strokes[left][right]` be the answer for boards `left` up to but not including `right`. Either the first board has a stroke to itself, at a cost of 1 plus the rest. Or its stroke is also the one seen at some later board `same` of the same colour. Then everything strictly between them is painted on top, as a separate problem, and the first board comes free with the stretch that starts at `same`: `strokes[left + 1][same] + strokes[same][right]`. There are $O(n^2)$ stretches with $O(n)$ choices each, so $O(n^3)$.

### Python
```python
def fewest_strokes(colours):
    n = len(colours)
    strokes = [[0] * (n + 1) for _ in range(n + 1)]
    for left in range(n - 1, -1, -1):
        for right in range(left + 1, n + 1):
            best = 1 + strokes[left + 1][right]
            for same in range(left + 1, right):
                if colours[same] == colours[left]:
                    best = min(best, strokes[left + 1][same] + strokes[same][right])
            strokes[left][right] = best
    return strokes[0][n]
```

### JavaScript
```javascript
function fewestStrokes(colours) {
  const n = colours.length;
  const strokes = Array.from({ length: n + 1 }, () => new Array(n + 1).fill(0));
  for (let left = n - 1; left >= 0; left--) {
    for (let right = left + 1; right <= n; right++) {
      let best = 1 + strokes[left + 1][right];
      for (let same = left + 1; same < right; same++) {
        if (colours[same] === colours[left]) {
          best = Math.min(best, strokes[left + 1][same] + strokes[same][right]);
        }
      }
      strokes[left][right] = best;
    }
  }
  return strokes[0][n];
}
```

**17. When to replace the van.** A bakery's van is one year old. In thousands of pounds, a van costs 1 to run in its first year, then 2, 4, 7 and 11 in the years after that, and must go after its fifth. A new one costs 20. A van sells for 14, 10, 7, 5 or 4 at the age of one to five. At the start of each year the bakery may keep its van or replace it, and after the last year the van is sold. What is the cheapest plan for five years?

*Hint:* what do you need to know about the past to price next year?

*Solution:* only the van's age. Let `cost[y][a]` be the least still to pay at the start of year `y` with a van aged `a`. Keeping costs that age's running cost and leads to `cost[y + 1][a + 1]`. Replacing costs 20, less the sale price, plus 1 to run the new van, and leads to `cost[y + 1][1]`. After the last year the cost is minus the sale price, and the table is filled from there backwards. The best plan is keep, replace, keep, replace, keep, for 18 in all. Over four years the best is keep, keep, replace, keep, for 12. The two plans differ from their second year on, because a horizon that is nearer changes what is worth doing now. "Replace every so many years" is a rule for a business that never ends.

## Summary

Dynamic programming turns an exponential search into a table by noticing that the same smaller problems keep coming back. To find the recursion, look at the last decision, list its options, and describe what each leaves behind as a state. Two histories may share a state only if whatever can follow one can follow the other, with the same consequences. Then write the recurrence, check the base cases against their meaning, and fill the table in an order where every cell is final before it is read.

The first seven problems give the shapes: a line, an amount, a recent past, two sequences, a budget and a range. The next eleven change one thing at a time. A mode with a price for changing it. A best and a runner-up in place of a scan. A sliding sum, a sorted order with binary search, and a list of undominated states, each of which speeds up the step inside a cell. Three layers on a grid. An opponent, whose lead is subtracted. Chance, which is averaged before you choose. A limit walked digit by digit, a tree whose branches share a budget, and a set together with its last member.

The running time is the number of states times the work per state, and both can be reduced: the first by dropping what the rest of the state already determines, the second by asking what neighbouring cells have in common. Memory often shrinks to a row or two. If you need the choices as well, plan for that before you shrink it.

In an interview, say what one cell means before you write any code. Most of the mistakes in the clinic, and the bad start in the second mock interview, come from leaving that sentence out.
