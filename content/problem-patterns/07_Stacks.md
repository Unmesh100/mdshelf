# 07. Stacks

A stack hands back the most recent thing first. It suits any problem where the latest unfinished item has to be dealt with before the older ones.

A *stack* is a list you may only touch at one end, called the *top*. You *push* an item onto the top and *pop* the top item off. The last item in is the first out, which is why the rule is often written LIFO. That restriction sounds like a loss, but it is exactly the shape of many problems: brackets close in the reverse order of opening, a function returns before the function that called it, and an undo button undoes the latest change first.

The payoff is usually speed. For each of 100,000 daily prices, scanning forward to find the next cheaper day costs up to about five billion comparisons. A stack answers all 100,000 questions with at most 200,000 pushes and pops. This chapter shows the two families of stack problem, matching nested pairs and items waiting for an answer, through six problems of rising difficulty. It ends with variations, common slips, interview follow-ups and exercises.

## What a stack gives you

Both languages use an ordinary list as a stack, with its end as the top, because Python's `list` and JavaScript's `Array` add and remove there in constant time.

| Operation | Python | JavaScript | Cost |
| --- | --- | --- | --- |
| Push | `s.append(x)` | `s.push(x)` | $O(1)$ amortised |
| Pop | `s.pop()` | `s.pop()` | $O(1)$ |
| Look at the top | `s[-1]` | `s[s.length - 1]` | $O(1)$ |
| Is it empty? | `not s` | `s.length === 0` | $O(1)$ |

Push is *amortised* $O(1)$: now and then the list copies itself into a bigger block, but rarely enough that the average cost stays constant. Never use the front of a list as the top: Python's `s.pop(0)` and JavaScript's `shift` move every other item, so they cost $O(n)$.

The two languages differ in one way that matters. Popping an empty list in Python raises an `IndexError`, and so does reading `s[-1]`. In JavaScript, `pop()` on an empty array quietly returns `undefined`. Python fails loudly; JavaScript carries on with a wrong value.

Every recursive function already uses a stack: the *call stack*, which holds one frame for each call that has started but not finished. Python allows about 1,000 nested calls by default, so a recursive solution that goes one level deeper per character fails on a 5,000-character input. An explicit stack has no such limit.

## When it fits

Listen for an order that is *last in, first out*, or for items that wait until something later settles them.

| What the statement says | What the stack holds |
| --- | --- |
| "balanced", "matching", "well formed", "nested", brackets or tags | The openings not yet closed |
| "next greater", "next smaller", "how many days until", "first to the right that…" | The items still waiting for their answer |
| "previous greater", "span", "how many in a row before this" | The items that could still be someone's answer |
| "evaluate", "parse", "decode", "simplify" | The state of the level outside the current one |
| "adjacent pairs cancel", "collide", "remove neighbours" | The survivors so far; the top is what the next item meets |
| "largest rectangle", "sum of the minimum of every run" | Positions whose left and right limits are not yet known |

Three signals point elsewhere. Items served in the order they arrived need a queue, as in the breadth-first search of Chapter 11, Graphs. The maximum of a sliding window needs removals from the front as well, which is the monotonic queue of Chapter 2, Sliding Windows. And the smallest of everything waiting, whatever order it arrived in, needs a heap, from Chapter 8.

## Two families and their invariants

Almost every stack problem belongs to one of two families. Knowing which one you are in tells you what to push, when to pop and what is true at every step.

### Matching

The first family pairs each closing with the most recent unclosed opening. The invariant is: *the stack holds exactly the openings seen so far that are not yet closed, in the order they were opened*. The top is the innermost open item, so it is the only one the next closing is allowed to close.

```text
stack = empty
for each item:
    if it opens something:  push it
    if it closes something:
        if the stack is empty or the top does not match: fail
        pop
at the end, anything still on the stack was never closed
```

A stack frame can hold more than the opening itself. In Problem 5 it also holds the running total from outside the bracket, which is how a stack evaluates a formula.

### Waiting for an answer

The second family answers questions such as "when does the price next fall?" for every item. The stack holds the items whose answer has not arrived yet. When a new item comes in, it answers every waiting item it beats, and those are all on top. The invariant is: *the stack holds, from bottom to top, the positions still waiting for an answer, and their values are in sorted order; every position not on the stack already has its answer*.

```text
waiting = empty stack
for i, x in enumerate(items):
    while waiting and x settles items[top of waiting]:
        j = pop waiting
        record the answer for j, which involves i
    push i
anything still waiting has no answer
```

Because the values on the stack are always in order, this is called a *monotonic stack*. Which way the order runs, and whether ties pop, depends on the question.

| Question | Pop while the top is | Stack from bottom to top | Answer recorded |
| --- | --- | --- | --- |
| Next greater, to the right | smaller than `x` | never rising | for each popped item: it is `i` |
| Next smaller, to the right | larger than `x` | never falling | for each popped item: it is `i` |
| Previous greater, to the left | no larger than `x` | strictly falling | for `i`, after popping: it is the new top |
| Previous smaller, to the left | no smaller than `x` | strictly rising | for `i`, after popping: it is the new top |

The table hides one idea worth saying aloud. When you look *right*, an item's answer arrives later, so you record it when the item is popped. When you look *left*, the answer is already somewhere on the stack, so you record it for the new item, after popping whatever can never be an answer again.

There is a loop inside a loop, but each position is pushed once and popped at most once, so the inner loop runs at most $n$ times in all: $O(n)$, not $O(n^2)$. It is the argument used for the sliding window's left end in Chapter 2: count the pops, not the iterations.

## Problem 1: Checking the brackets in a template

A mail-merge tool fills in letters from templates such as `Dear {name}, your order [#{id} (x{qty})] ships today`. A template may use `(`, `[` and `{`, nested to any depth. Every opened block must be closed, and the block opened last must be closed first. Every other character is ignored. Return whether the template is well nested.

That template is well nested; `Total: {price (incl. VAT}` is not, because the `}` arrives while the `(` is open.

**The slow way.** Strip everything except brackets, then delete every adjacent `()`, `[]` and `{}` pair, and repeat until nothing changes. The text is well nested if nothing is left. Each pass removes only the innermost layer, so a template nested 5,000 deep needs 5,000 passes over up to 10,000 characters, about 25 million character steps. That is $O(n^2)$.

**The insight.** Read left to right and push each opening. The only closing that is allowed next is the partner of the most recent unclosed opening, which is exactly the top of the stack. At each closing, pop and compare.

Here is the trace for `{a[b(c)]d}`. Letters are skipped.

| Character | Action | Stack afterwards |
| --- | --- | --- |
| `{` | push | `{` |
| `[` | push | `{ [` |
| `(` | push | `{ [ (` |
| `)` | top is `(`, its partner: pop | `{ [` |
| `]` | top is `[`: pop | `{` |
| `}` | top is `{`: pop | empty |
| end | stack is empty: well nested | |

![Six snapshots of the stack while reading a template](07-bracket-trace.svg)
<p align="center">Figure 1: The stack after each bracket of {a[b(c)]d}. A closing bracket may only remove the opening on top</p>

### Python
```python
PARTNER = {")": "(", "]": "[", "}": "{"}

def well_nested(text):
    opened = []
    for ch in text:
        if ch in "([{":
            opened.append(ch)
        elif ch in PARTNER:
            if not opened or opened.pop() != PARTNER[ch]:
                return False
    return not opened
```

### JavaScript
```javascript
const PARTNER = { ")": "(", "]": "[", "}": "{" };

function wellNested(text) {
  const opened = [];
  for (const ch of text) {
    if ("([{".includes(ch)) opened.push(ch);
    else if (ch in PARTNER && opened.pop() !== PARTNER[ch]) return false;
  }
  return opened.length === 0;
}
```

There are three ways to fail: the wrong partner, a closing with nothing open, and something still open at the end. Test all three.

| Input | What goes wrong | Where it is caught |
| --- | --- | --- |
| `(]` | Wrong partner | The pop returns `(`, but `]` needs `[` |
| `)` | Closing with nothing open | Python checks `not opened`; in JavaScript, `pop()` returns `undefined`, which matches nothing |
| `((` | Still open at the end | The final emptiness check |
| `([)]` | Crossed pairs | At `)`, the top is `[` |

**Complexity.** $O(n)$ time: each character is pushed and popped at most once. $O(n)$ space in the worst case, which is a template of nothing but openings.

**Edge cases.** An empty template, or one with no brackets, is well nested.

Why not count instead? With a single kind of bracket, a counter is enough: add one for `(`, take one for `)`, fail if it goes below zero, and succeed if it ends at zero. A counter is a stack whose items are all the same, so it only needs to remember how many there are. With several kinds, `([)]` keeps three counters happy at every step and is still wrong. The stack is needed to remember the *order* of the kinds.

## Problem 2: A crate pile that knows its lightest crate

In a warehouse, crates are stacked in a single pile, and only the top crate can be added or removed. The forklift's display must show the weight of the lightest crate in the pile at every moment, in constant time, even after crates are taken off. Design a structure with `push(weight)`, `pop()`, `top()` and `lightest()`.

For example: push 40, push 25, push 31, ask for the lightest (25), push 25, pop (25 comes off), ask for the lightest (still 25), pop (31), pop (25), ask for the lightest (40).

**The slow way.** Scan the whole pile on every call to `lightest()`. That is $O(n)$ per question, and the display asks after every move.

**The insight.** A single variable holding the lightest weight works while crates go on, but fails when they come off. After the 25 is removed, what was the lightest before it arrived? The variable has forgotten.

The way out is to notice that the lightest crate depends only on the crates in the pile, and the pile below any crate never changes while that crate sits on it. So each crate can carry, along with its own weight, the lightest weight *at or below it*. Pushing works it out from the crate underneath. Popping throws it away, and the crate now on top already holds the right answer for the smaller pile.

| Operation | Pile, bottom to top, as (weight, lightest at or below) | Returns |
| --- | --- | --- |
| push 40 | (40, 40) | |
| push 25 | (40, 40) (25, 25) | |
| push 31 | (40, 40) (25, 25) (31, 25) | |
| lightest | unchanged | 25 |
| push 25 | (40, 40) (25, 25) (31, 25) (25, 25) | |
| pop | (40, 40) (25, 25) (31, 25) | 25 |
| lightest | unchanged | 25 |
| pop | (40, 40) (25, 25) | 31 |
| pop | (40, 40) | 25 |
| lightest | unchanged | 40 |

### Python
```python
class CratePile:
    def __init__(self):
        self._crates = []                  # pairs: (weight, lightest at or below)

    def push(self, weight):
        low = min(weight, self._crates[-1][1]) if self._crates else weight
        self._crates.append((weight, low))

    def pop(self):
        self._check()
        return self._crates.pop()[0]

    def top(self):
        self._check()
        return self._crates[-1][0]

    def lightest(self):
        self._check()
        return self._crates[-1][1]

    def _check(self):
        if not self._crates:
            raise IndexError("the pile is empty")

    def __len__(self):
        return len(self._crates)
```

### JavaScript
```javascript
function makeCratePile() {
  const crates = []; // pairs: [weight, lightest at or below]
  const topPair = () => {
    if (crates.length === 0) throw new Error("the pile is empty");
    return crates[crates.length - 1];
  };
  return {
    push(weight) {
      const low = crates.length ? Math.min(weight, topPair()[1]) : weight;
      crates.push([weight, low]);
    },
    pop() {
      topPair();
      return crates.pop()[0];
    },
    top: () => topPair()[0],
    lightest: () => topPair()[1],
    get size() {
      return crates.length;
    },
  };
}
```

Both versions refuse to pop or read an empty pile rather than invent a weight; ask the interviewer which behaviour is wanted. The JavaScript version is a *factory function*: it keeps its data in local variables and returns an object of methods that can reach them, so `crates` is private, just as in a class.

**Complexity.** Every operation is $O(1)$. Space is $O(n)$: two numbers per crate.

**A leaner variant.** Keep a second stack that only records a new lightest weight when one arrives. Push onto it when `weight <= lightest`; when popping a crate whose weight equals the second stack's top, pop that too. If the weights mostly rise, the second stack stays short. The `<=` matters. With `<`, pushing 25 a second time records nothing, and popping that second 25 removes the only record of 25: the display would show 40 while a 25 still sits in the pile.

**Edge cases.** Repeated weights, as above. A pile that empties and refills: the first push after emptying must use its own weight, which is why `push` checks for an empty pile. Negative or zero weights need no special care.

## Problem 3: Days until a cheaper price

You have a list of daily prices. For each day, how long until the price is lower? Report 0 for a day after which the price never falls below it. A price equal to today's does not count as lower.

With prices `[12, 15, 14, 14, 10, 13, 9, 11]`, the answer is `[4, 1, 2, 1, 2, 1, 0, 0]`. The 12 on day 0 is first beaten by the 10 on day 4, four days later.

**The slow way.** For each day, scan forwards until a lower price appears. If prices only ever rise, every scan runs to the end of the list: about $n^2/2$ comparisons, five billion for 100,000 days.

**The insight.** Keep the days that are still waiting on a stack. When a cheaper day arrives, it answers every waiting day with a higher price, and those are all on top. Whatever is left underneath is no more expensive than today, so it keeps waiting.

Why are the higher prices all on top? Because of the invariant. Every day that was pushed after a waiting day and was cheaper than it would already have answered it and removed it. So from bottom to top the waiting prices never go down, and the ones today beats form an unbroken run at the top.

### Python
```python
def days_until_cheaper(prices):
    wait = [0] * len(prices)
    waiting = []
    for today, price in enumerate(prices):
        while waiting and prices[waiting[-1]] > price:
            day = waiting.pop()
            wait[day] = today - day
        waiting.append(today)
    return wait
```

### JavaScript
```javascript
function daysUntilCheaper(prices) {
  const wait = new Array(prices.length).fill(0);
  const waiting = [];
  prices.forEach((price, today) => {
    while (waiting.length && prices[waiting[waiting.length - 1]] > price) {
      const day = waiting.pop();
      wait[day] = today - day;
    }
    waiting.push(today);
  });
  return wait;
}
```

The stack holds *positions*, not prices. A position gives both: the price, by looking it up, and the distance, by subtracting. A stack of prices could say *that* a day was beaten but not *when*.

Here is the stack for the prices 7, 9, 8, 4:

| Day | Price | Answered today | Still waiting |
| --- | --- | --- | --- |
| 0 | 7 | none | 7 |
| 1 | 9 | none | 7, 9 |
| 2 | 8 | 9, after 1 day | 7, 8 |
| 3 | 4 | 8 after 1 day, 7 after 3 days | 4 |

The waiting prices never go down from bottom to top, which is why this is called a monotonic stack. Each day is pushed once and popped at most once, so the time is $O(n)$.

The longer example shows ties and a big clear-out. The stack is written as day numbers, with prices in brackets.

| Day | Price | Popped, with its wait | Stack afterwards |
| --- | --- | --- | --- |
| 0 | 12 | | 0 (12) |
| 1 | 15 | | 0 (12), 1 (15) |
| 2 | 14 | day 1: 1 | 0 (12), 2 (14) |
| 3 | 14 | none: 14 is not lower than 14 | 0 (12), 2 (14), 3 (14) |
| 4 | 10 | day 3: 1, day 2: 2, day 0: 4 | 4 (10) |
| 5 | 13 | | 4 (10), 5 (13) |
| 6 | 9 | day 5: 1, day 4: 2 | 6 (9) |
| 7 | 11 | | 6 (9), 7 (11) |

![Eight daily prices as bars, with an arc from each day to the day that answered it](07-waiting-days.svg)
<p align="center">Figure 2: Each arc joins a day to the first cheaper day after it. Day 4 answers three waiting days at once</p>

**Complexity.** $O(n)$ time, as above, and $O(n)$ space for the answers and the stack, which is largest when prices never fall.

**Edge cases.** An empty list gives an empty list. Equal prices keep waiting, because of the strict `>`. A 0 in the answer always means "never", because a real wait is at least 1 day.

## Problem 4: How long has it been this quiet?

A noise monitor beside a railway yard records a level in decibels once a minute. With each new reading, its display shows the *streak*: how many readings in a row, ending with the new one, were no louder than it. Readings arrive one at a time, and the monitor has little memory, so it must not keep every reading.

With readings `62, 58, 60, 55, 60, 71, 64`, the streaks are `1, 1, 2, 1, 4, 6, 1`. The 60 at minute 4 covers itself and the three readings before it, 58, 60 and 55, but not the 62.

**The slow way.** Keep every reading and walk backwards until a louder one appears: $O(n)$ per reading, $O(n^2)$ in total, and memory that grows forever.

**The insight.** This question looks *left*, so the answer for a new reading is decided as soon as it arrives: it is the distance back to the previous louder reading. Which old readings could ever be that louder reading for some future minute? Not one that has been matched or beaten by a later reading. Anything the old reading would stop, the newer reading, which is at least as loud and closer, stops first.

So when a new reading beats or matches the top, pop it, but do not forget it: its streak counts readings that are also no louder than the newcomer. Add it to the newcomer's streak. The stack holds pairs of a level and the streak it absorbed, and from bottom to top the levels strictly fall.

| Reading | Popped, as (level, streak) | Streak | Stack afterwards |
| --- | --- | --- | --- |
| 62 | | 1 | (62, 1) |
| 58 | | 1 | (62, 1) (58, 1) |
| 60 | (58, 1) | 2 | (62, 1) (60, 2) |
| 55 | | 1 | (62, 1) (60, 2) (55, 1) |
| 60 | (55, 1), (60, 2) | 4 | (62, 1) (60, 4) |
| 71 | (60, 4), (62, 1) | 6 | (71, 6) |
| 64 | | 1 | (71, 6) (64, 1) |

At minute 4, the earlier 60 is popped because it is *no louder* than the new 60, and it brings its streak of 2 with it, so the 58 is still counted although it left the stack long ago.

### Python
```python
class QuietStreak:
    def __init__(self):
        self._louder = []                  # pairs: (level, streak); levels fall

    def record(self, level):
        streak = 1
        while self._louder and self._louder[-1][0] <= level:
            streak += self._louder.pop()[1]
        self._louder.append((level, streak))
        return streak
```

### JavaScript
```javascript
function makeQuietStreak() {
  const louder = []; // pairs: [level, streak]; levels fall
  return {
    record(level) {
      let streak = 1;
      while (louder.length && louder[louder.length - 1][0] <= level) {
        streak += louder.pop()[1];
      }
      louder.push([level, streak]);
      return streak;
    },
  };
}
```

**Complexity.** One reading can be expensive: the 71 above popped everything. But each reading is pushed once and popped at most once, so $n$ readings cost $O(n)$ in total, $O(1)$ each on average. If every single update must finish within a fixed time, amortised $O(1)$ is not a guarantee, and you should say so. Memory is the stack's size: if levels keep falling, nothing is popped and the stack holds every reading, so the worst case is $O(n)$.

**Edge cases.** The first reading has a streak of 1. Equal readings join the streak, because the statement says "no louder". For "strictly quieter", change `<=` to `<`, and equal readings will stop each other's streaks instead.

## Problem 5: Adding up the cash-box formula

At a village fete, the treasurer writes the day's takings as a formula, such as `40 - (12 + 5) + (30 - (8 - 3))`. It uses whole numbers, `+`, `-`, brackets and spaces. A minus may also start the formula or come straight after an opening bracket, meaning "negative", as in `-(3 + 4)`. Work out the value, and report an error for unmatched brackets or any other character.

The example is `40 - 17 + (30 - 5)`, which is `23 + 25 = 48`.

**The slow way.** Find an innermost pair of brackets, work out the flat sum inside, write the result in its place and start again. Each round rebuilds the string, so it is $O(n^2)$ for deep nesting, and substituting `-5` after a minus produces `--5`, another special case.

**The insight.** Without brackets, one pass is enough. Keep a running `total` and the `sign` in front of the current number, and add each number with its sign. A bracket starts a fresh sub-total. When it closes, the sub-total joins the outer total, with the sign that stood in front of the bracket.

So at each `(`, push the two things you will need when the bracket closes: the outer total so far and the sign before the bracket. Then start a new total of 0 with a plus sign. At each `)`, pop them and fold the sub-total in. This is Problem 1's matching stack, carrying the state of the level outside.

| Token | `total` | `sign` | Stack of saved (total, sign) | Note |
| --- | --- | --- | --- | --- |
| 40 | 40 | + | | |
| - | 40 | − | | |
| ( | 0 | + | (40, −) | save, start afresh |
| 12 | 12 | + | (40, −) | |
| + 5 | 17 | + | (40, −) | |
| ) | 23 | + | | 40 − 17 |
| + | 23 | + | | |
| ( | 0 | + | (23, +) | |
| 30 | 30 | + | (23, +) | |
| - | 30 | − | (23, +) | |
| ( | 0 | + | (23, +) (30, −) | |
| 8 - 3 | 5 | − | (23, +) (30, −) | |
| ) | 25 | − | (23, +) | 30 − 5 |
| ) | 48 | − | | 23 + 25 |

![The formula with each bracket's saved total and sign drawn above it](07-formula-frames.svg)
<p align="center">Figure 3: Each opening bracket saves the outer total and the sign in front of it; each closing bracket folds the inner total back in</p>

### Python
```python
def cash_box_total(formula):
    total, sign, saved = 0, 1, []
    i = 0
    while i < len(formula):
        ch = formula[i]
        if "0" <= ch <= "9":
            number = 0
            while i < len(formula) and "0" <= formula[i] <= "9":
                number = number * 10 + int(formula[i])
                i += 1
            total += sign * number
            continue
        if ch == "+":
            sign = 1
        elif ch == "-":
            sign = -1
        elif ch == "(":
            saved.append((total, sign))
            total, sign = 0, 1
        elif ch == ")":
            if not saved:
                raise ValueError("unmatched )")
            outer, before = saved.pop()
            total = outer + before * total
        elif ch != " ":
            raise ValueError(f"unexpected character {ch!r}")
        i += 1
    if saved:
        raise ValueError("unmatched (")
    return total
```

### JavaScript
```javascript
function cashBoxTotal(formula) {
  let total = 0;
  let sign = 1;
  const saved = [];
  let i = 0;
  while (i < formula.length) {
    const ch = formula[i];
    if (ch >= "0" && ch <= "9") {
      let number = 0;
      while (i < formula.length && formula[i] >= "0" && formula[i] <= "9") {
        number = number * 10 + Number(formula[i]);
        i++;
      }
      total += sign * number;
      continue;
    }
    if (ch === "+") sign = 1;
    else if (ch === "-") sign = -1;
    else if (ch === "(") {
      saved.push([total, sign]);
      total = 0;
      sign = 1;
    } else if (ch === ")") {
      if (saved.length === 0) throw new Error("unmatched )");
      const [outer, before] = saved.pop();
      total = outer + before * total;
    } else if (ch !== " ") throw new Error(`unexpected character ${ch}`);
    i++;
  }
  if (saved.length) throw new Error("unmatched (");
  return total;
}
```

The digit branch reads a whole number and adds it with the current sign; it ends with `continue` because it has already moved `i` past the number. `+` and `-` only set the sign for whatever comes next. The digit test compares with `"0"` and `"9"` rather than calling Python's `isdigit()`, which also accepts characters such as `²` that `int` cannot read.

A leading minus needs no special code: the total starts at 0, so `-(3 + 4)` is read as `0 - (3 + 4)`. The same goes for `(-3)`, since each bracket also starts at 0.

**Complexity.** $O(n)$ time, since each character is looked at once. $O(d)$ space for brackets nested $d$ deep.

**Edge cases.** An empty formula gives 0. `)` with nothing open and `(` never closed both raise errors, which is better than a quiet wrong total. Two signs in a row, such as `2 - -3`, are outside the stated format: this code reads the second minus as replacing the first and returns −1, not 5. If the treasurer writes that, either reject it or keep a sign that flips rather than resets. Ask which the interviewer wants.

## Problem 6: The largest banner on a row of containers

A port stacks shipping containers in a row of columns, all the same size. `heights[i]` is the number of containers in column `i`. The port wants to hang the largest possible rectangular banner flat against the container doors, made of whole container faces, without it hanging over any gap. Return its area, counted in container faces.

With heights `[2, 4, 5, 3, 5, 1, 3]`, the answer is 12: a banner 3 containers high across columns 1 to 4.

**The slow way.** Try every pair of a left and a right column, and use the lowest column between them as the height. Keeping a running minimum while the right column moves makes that $O(n^2)$. For a terminal with 20,000 columns, that is 200 million pairs.

**The insight.** The best banner has some lowest column under it, and its height is that column's height. Once you fix the lowest column, the banner should stretch as far as it can: left and right until the first column that is *lower*. So for every column you need its previous lower column and its next lower column. Those are two monotonic-stack questions, and one pass answers both.

Keep a stack of positions whose heights never fall from bottom to top. When a lower column arrives at position `i`, it is the *next lower* column for every taller column it pops. For a popped column, the column now beneath it on the stack is its *previous lower* column, because anything between them was taller and has been popped already. So its banner runs from just after that column to just before `i`.

A column of height 0 added at the end acts as a *sentinel*: a fake item that pops everything still on the stack, so no column is forgotten.

| `i` | Height | Popped (height): banner width and area | Stack of positions afterwards | Best |
| --- | --- | --- | --- | --- |
| 0 | 2 | | 0 | 0 |
| 1 | 4 | | 0 1 | 0 |
| 2 | 5 | | 0 1 2 | 0 |
| 3 | 3 | 2 (5): 1 wide, 5; 1 (4): 2 wide, 8 | 0 3 | 8 |
| 4 | 5 | | 0 3 4 | 8 |
| 5 | 1 | 4 (5): 1 wide, 5; 3 (3): 4 wide, 12; 0 (2): 5 wide, 10 | 5 | 12 |
| 6 | 3 | | 5 6 | 12 |
| 7 | 0, sentinel | 6 (3): 1 wide, 3; 5 (1): 7 wide, 7 | 7 | 12 |

The key row is `i = 5`. Column 3 has height 3. When it is popped, position 0 is beneath it, so its banner starts at column 1, and it ends at column 4, just before the 1 that popped it: 4 columns wide, area 12.

![Seven columns of containers with a banner three high across columns one to four](07-container-banner.svg)
<p align="center">Figure 4: Column 3 is the lowest under the best banner. It stretches left to the first lower column, 0, and right to the first lower column, 5</p>

### Python
```python
def largest_banner(heights):
    best = 0
    rising = []                            # positions; heights never fall
    for i, h in enumerate(list(heights) + [0]):
        while rising and heights[rising[-1]] > h:
            tall = heights[rising.pop()]
            left = rising[-1] + 1 if rising else 0
            best = max(best, tall * (i - left))
        rising.append(i)
    return best
```

### JavaScript
```javascript
function largestBanner(heights) {
  let best = 0;
  const rising = []; // positions; heights never fall
  for (let i = 0; i <= heights.length; i++) {
    const h = i < heights.length ? heights[i] : 0;
    while (rising.length && heights[rising[rising.length - 1]] > h) {
      const tall = heights[rising.pop()];
      const left = rising.length ? rising[rising.length - 1] + 1 : 0;
      best = Math.max(best, tall * (i - left));
    }
    rising.push(i);
  }
  return best;
}
```

What about equal heights? The code only pops columns that are strictly taller, so equal columns sit on top of each other. When an equal pair is popped, the upper one sees its partner beneath it and works out a banner that is too narrow. That does no harm: the lower one is popped by the same column and gets the full width, and an underestimate that is never the maximum costs nothing.

**Complexity.** $O(n)$ time, since each position is pushed and popped once. $O(n)$ space for the stack.

**Edge cases.** No columns gives 0, and columns of height 0 split the row. Equal heights, `[3, 3, 3]`, give 9, found when the sentinel pops the bottom column.

## Variations

**Going round in a circle.** A rota of shift lengths repeats every week, and for each shift you want the next longer shift, wrapping round into the following week. Walk the list twice, using `i % n` as the position, and only push during the first lap. The second lap answers anyone still waiting from the first, and the work is still $O(n)$.

**Counting runs instead of finding one.** To add up the minimum of every run of consecutive items, note that an item is the minimum of exactly $(i - \text{left}) \times (\text{right} - i)$ runs, where `left` and `right` are its previous and next smaller items, which the Problem 6 stack finds. Here ties matter: use "strictly smaller" on one side and "smaller or equal" on the other, so a run with two equal minimums is credited to only one of them.

**A stack instead of recursion.** Any recursive walk, such as a depth-first search of a tree or a maze, can use an explicit stack instead: push the start, then repeatedly pop one item and push its neighbours. Chapters 10 and 11 do this, and it avoids the recursion limit.

**A queue built from two stacks.** Push arrivals onto an "in" stack. To serve, pop from an "out" stack, and when it is empty, pour the whole "in" stack into it, which reverses the order. Each item is moved at most once, so every operation is amortised $O(1)$, though a single pour can cost $O(n)$. It is a favourite follow-up because it tests whether you can count moves rather than loop iterations.

## Common slips

- **Popping an empty stack.** Python raises an error. JavaScript returns `undefined` and carries on, so a missing check shows up later as a wrong answer instead of a crash.
- **Pushing values when you need positions.** If the answer is a distance, push the index and look the value up.
- **Getting ties wrong.** `>` and `>=` in the pop condition decide whether equal items answer each other. Settle what "lower" or "louder" means before writing the condition.
- **Forgetting the items left at the end.** After the loop, the stack still holds items with no answer. Either they keep a default, as in Problem 3, or a sentinel flushes them, as in Problem 6.
- **Thinking the nested loop is quadratic.** It is linear, because of the push-once, pop-once argument. Say so, and explain why.
- **Using a counter for several kinds of bracket.** It accepts `([)]`.
- **Resetting the wrong state at a bracket.** In Problem 5, forgetting to reset the sign to plus after `(` lets the minus in front of the bracket leak inside, and `-(3 + 4)` comes out as −1 instead of −7.

## Explaining it in an interview

Start by naming the family: "Each closing bracket must match the most recent unmatched opening, so I'll keep the open ones on a stack," or "Each day waits for the first cheaper day after it, and the waiting days form a stack."

Then state the invariant in one sentence: "The stack holds the days still waiting, and their prices never fall from bottom to top." The pop condition follows from it. Next, give the complexity and its reason: "There's a while loop inside the for loop, but each day is pushed once and popped at most once, so it's $O(n)$ in total." Interviewers often probe this point.

Finally, trace a short example aloud, including one tie and one case where several items pop at once, and say what happens to the items still on the stack at the end.

### Follow-up questions

**Can you check the brackets with $O(1)$ memory?** With a single kind of bracket, yes: a counter is enough. With several kinds, not in general. After reading $d$ openings, the checker must remember which of $3^d$ possible orders it has seen, because each needs a different sequence of closings. That takes memory that grows with $d$.

**How would you add `*` and `/` to the cash-box formula?** Keep a stack of *terms* instead of a single total. A number after `+` is pushed as it is, and after `-` it is pushed negated. After `*` or `/`, pop the last term, combine it with the new number and push the result. At the end, add up the stack. This works because multiplication binds tighter, so it only ever touches the most recent term. Brackets still save and restore the whole stack of terms, or are handled by a recursive call.

## Try it

1. **The next higher price.** For each day, how long until the price is *higher*?

   *Hint:* flip one comparison.

   *Solution:* pop while `prices[waiting[-1]] < price`. The stack now holds prices that never rise from bottom to top. With prices `[7, 9, 8, 4]`, the answer is `[1, 0, 0, 0]`.

2. **Beads that vanish.** A puzzle toy threads coloured beads on a wire. When two neighbouring beads share a colour, both vanish and the beads either side slide together, which may make a new pair vanish. What is left of `gbrrbyyrg`? And in a harder version, where only *three* touching beads of one colour vanish, what is left of `abbbaac`?

   *Hint:* a new bead can only touch the last survivor, which is the top of a stack.

   *Solution:* for pairs, pop when the new bead matches the top and push otherwise. `gbrrbyyrg` leaves `grg`: the `r` pair goes, the `b` beads then touch and go, and so do the `y` beads. The order of vanishing never changes the result, so left to right is as good as any. For threes, push pairs of a colour and a run length; a matching bead adds one to the top's count, and the pair is popped when it reaches 3. In `abbbaac`, the `b` beads vanish, the `a` before them joins the two after, those three vanish, and `c` is left. Both are $O(n)$.

3. **Unpacking repeats.** A knitting pattern writes repeats as `3[ab2[c]]`, meaning the text inside the brackets is repeated 3 times. Expand it.

   *Hint:* this is Problem 5 with strings instead of numbers.

   *Solution:* at each `[`, push the text so far and the count read just before it, and start an empty text. At each `]`, pop them; the new text is the saved text plus the current text repeated. `3[ab2[c]]` becomes `abccabccabcc`, and `2[x]y3[z]` becomes `xxyzzz`.

4. **A shorter reference code.** A booking reference `4192719` may be shortened by deleting exactly 3 digits, keeping the others in order. Which code is the smallest number?

   *Hint:* a smaller digit earlier always beats anything later, so remove a larger digit before it while you can.

   *Solution:* for each digit, while deletions remain and the top of the stack is larger than it, pop. Then push. If deletions remain at the end, remove digits from the end, and strip leading zeros, keeping `"0"` if nothing is left. For `4192719`, the 1 removes the 4, the 2 removes the 9 and the second 1 removes the 7, leaving `1219`. Every digit is pushed and popped once: $O(n)$.

5. **The biggest block of free seats.** A theatre's seating plan is a grid of 1s for free seats and 0s for sold ones. Find the largest rectangle of free seats.

   *Hint:* each row is the floor of a row of containers.

   *Solution:* for each row, set `height[c]` to the number of free seats in a row going up from this row in column `c`, or 0 if this seat is sold. Run `largest_banner` on those heights and keep the best. Each row costs $O(\text{columns})$, so the whole plan is $O(\text{rows} \times \text{columns})$.

## Summary

A stack is the right tool whenever the newest unfinished item must be settled first. In the matching family, the stack holds what is still open, and a closing may only match the top. Problems 1 and 5 are this shape, and a frame on the stack can carry extra state, such as a running total; in Problem 2 each crate carries the answer for the pile beneath it. In the waiting family, the stack holds items still waiting for an answer, kept in sorted order. Each new item settles the items it beats, which are all on top. Problems 3, 4 and 6 use this monotonic stack, looking right, looking left, or both at once.

Push positions, not values, when distances matter. Decide how ties behave before writing the comparison. And remember why the nested loop is linear: every item is pushed once and popped at most once.
