# 07. Stacks

A stack hands back the most recent thing first. It suits any problem where the latest unfinished item has to be dealt with before the older ones.

A *stack* is a list you may only touch at one end, called the *top*. You *push* an item onto the top and *pop* the top item off. The last item in is the first out, which is why the rule is often written LIFO. That restriction sounds like a loss, but it is exactly the shape of many problems: brackets close in the reverse order of opening, a function returns before the function that called it, and an undo button undoes the latest change first.

The payoff is usually speed. For each of 100,000 daily prices, scanning forward to find the next cheaper day costs up to about five billion comparisons. A stack answers all 100,000 questions with at most 200,000 pushes and pops. This chapter has nineteen problems. The first six show the two families, matching nested pairs and items waiting for an answer. The other thirteen each add one idea: a frame that keeps time, a note that sinks, closings nobody wrote down, a list read backwards, a newcomer that may not survive, a second waiting room, a sum in place of a best.

## How to read this chapter

You can stop at any section and come back. Everything after Problem 6 assumes the first six problems and little else, and where a problem builds on another, it says so.

| Reading | Take | Roughly |
| --- | --- | --- |
| First | From here to the end of Problem 6, then exercises 1 to 4 | 25 minutes |
| Second | "Why the stack is right", then Problems 7 to 13: nesting in all its forms, and survivors | 30 minutes |
| Third | Problems 14 to 19, the section on ties between them, the two sections on your own stack and on counting, and the rest of the exercises | 40 minutes |
| The night before an interview | "Two families and their invariants", the clinic, the twelve requests in "Which pattern is it?", and the two interviews | 25 minutes |

Each problem from 7 on opens with a setting and an example. Before you read past the example, take a sheet of paper and answer one question: *what would I have to remember about the items I have already passed, and which of them could I forget?* In this chapter the answer to that question is the solution, nearly every time.

The listings are in Python and JavaScript and do the same thing, down to the errors they raise.

## What a stack gives you

Both languages use an ordinary list as a stack, with its end as the top, because Python's `list` and JavaScript's `Array` add and remove there in constant time.

| Operation | Python | JavaScript | Cost |
| --- | --- | --- | --- |
| Push | `s.append(x)` | `s.push(x)` | $O(1)$ amortised |
| Pop | `s.pop()` | `s.pop()` | $O(1)$ |
| Look at the top | `s[-1]` | `s[s.length - 1]` | $O(1)$ |
| Is it empty? | `not s` | `s.length === 0` | $O(1)$ |

Push is *amortised* $O(1)$: now and then the list copies itself into a bigger block, but rarely enough that the average cost stays constant. Never use the front of a list as the top: Python's `s.pop(0)` and JavaScript's `shift` have to close the gap by moving the other items, so in general they cost $O(n)$.

The two languages differ in one way that matters. Popping an empty list in Python raises an `IndexError`, and so does reading `s[-1]`. In JavaScript, `pop()` on an empty array quietly returns `undefined`. Python fails loudly; JavaScript carries on with a wrong value.

Every recursive function already uses a stack: the *call stack*, which holds one frame for each call that has started but not finished. Python allows about 1,000 nested calls by default, so a recursive solution that goes one level deeper per character fails on a 5,000-character input. A stack that you keep yourself, in a list, has no such limit. The section "From the call stack to your own" shows how to change one into the other.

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

Four signals point elsewhere. If the question wants one number for the whole list, such as the largest fall between any day and a later one, a single variable that remembers the best so far is often enough. Items served in the order they arrived need a queue, as in the breadth-first search of Chapter 11, Graphs. The maximum of a sliding window needs removals from the front as well, which is the monotonic queue of Chapter 2, Sliding Windows. And the smallest of everything waiting, whatever order it arrived in, needs a heap, from Chapter 8.

## Two families and their invariants

Nearly every stack problem belongs to one of two families, and a few belong to both. Knowing which one you are in tells you what to push, when to pop and what is true at every step.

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
function wellNested(text) {
  const partner = { ")": "(", "]": "[", "}": "{" };
  const opened = [];
  for (const ch of text) {
    if ("([{".includes(ch)) opened.push(ch);
    else if (")]}".includes(ch) && opened.pop() !== partner[ch]) return false;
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

With readings `62, 58, 60, 55, 60, 71, 64`, the streaks are `1, 1, 2, 1, 4, 6, 1`. The 60 at minute 4 (counting from 0) covers itself and the three readings before it, 58, 60 and 55, but not the 62.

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

## Why the stack is right

Four claims stand behind the programs so far and those to come. Each holds under a condition, and each condition can fail in a problem that looks just like the others. Knowing the condition is what lets you say, in an interview, why a stack is allowed here.

### Matching: the innermost pair is safe to remove

Claim: `well_nested` accepts a text exactly when it is well nested.

What does "well nested" mean? A text is well nested if it is empty, or an opening and its partner with a well-nested text between them, or two well-nested texts side by side. Leave out the other characters; they play no part.

*It accepts everything it should.* Reading a well-nested text leaves the stack as it was before, and never looks below that level. For an empty text that is plain. For two texts side by side, each leaves the stack alone, so both do. For a pair around an inner text, the opening is pushed, the inner text leaves the stack alone because it is shorter and we may assume the claim for shorter texts, and so the closing finds its own partner on top. Starting from an empty stack, the whole text ends with an empty one.

*It accepts nothing else.* Suppose the program accepts, and look at the first closing it met. It popped the opening pushed just before it, with no bracket in between, for a bracket in between would have been pushed or popped later. So the text contains an adjacent pair. Delete that pair, and the program runs on the shorter text exactly as before and accepts it too. Repeat until nothing is left. Now put the pairs back in reverse order: each step inserts a matching pair into a well-nested text, and the result is well nested at every stage.

**Drop the nesting, and the stack is wrong.** A theatre's log says "red lamp on, blue lamp on, red lamp off, blue lamp off". That is a perfectly good evening. The two spans overlap without one lying inside the other, and a stack would report a fault at the third entry. For spans that may cross, keep a separate counter or set for each kind. Before you reach for a stack, find the words in the statement that say *last opened, first closed*. If you put them there yourself, ask.

### Waiting: whoever can be answered is on top

Claim: in Problem 3, every day gets the first cheaper day after it.

Two facts keep each other going. Fact one: from bottom to top, the waiting prices never fall. Fact two: if today's price does not settle the day on top, it settles nobody. The second follows from the first, since everyone below is at least as cheap as the top. And the first survives each step, because today is pushed only when it is no cheaper than whoever is then on top. So the loop may stop at the first day it cannot settle, and no waiting day is ever passed over. Each day is therefore settled by the first later price that is lower.

**Drop the common yardstick, and people are forgotten.** A market lets sellers leave an instruction: "tell me when the price reaches my target". The first seller's target is 10, the second's is 20. Now the price reaches 12. The stack looks at its top, the seller who wants 20, sees that 12 will not do, and stops. The seller underneath wanted 10 and hears nothing.

In Problem 3 each day's target was its own price, so the order of arrival and the order of the targets went together. With free targets they do not, and fact two is gone. What is needed is "whoever has the lowest target, whenever they came", which is a heap, Chapter 8, and costs $O(\log n)$ for each step.

### Cancelling: the order makes no difference

Some stack programs remove neighbours that annihilate each other, such as two equal beads (exercise 2) or two robots that meet (Problem 13). The program works from left to right. The statement may say nothing about an order. Why should the result be the same?

Take equal beads that vanish in pairs. Suppose a row allows two different removals. If they involve different beads, do both, in either order, and you arrive at the same row. If they share a bead, there are three equal beads in a row, and removing the first two or the last two leaves the same single bead. So whichever removal comes first, the two paths can be brought together again.

That is enough. Every removal makes the row shorter, so the process ends, and we can argue from short rows to long ones. Let the first removals lead to rows $A$ and $B$. Both can be continued to a common row $C$. Since $A$ and $B$ are shorter than the start, each has only one possible final row; for $A$ that is the final row of $C$, and for $B$ as well. So the finals agree, and the program may choose any order it likes. Left to right is the one that needs a single pass.

**Drop the rejoining, and the question has no single answer.** Change the toy: now a whole run of *three or more* equal beads vanishes at once. Start with `aabbbaaa`.

![The same row of beads cleared in two orders; one order leaves nothing, the other leaves two beads](07-order-matters.svg)
<p align="center">Figure 5: When a whole run of three or more vanishes at once, clearing the b beads first empties the wire, and clearing the last three a beads first leaves two of them behind</p>

Clear the `b` beads first, and five `a` beads come together and vanish. Clear the three `a` beads at the end first, and the two at the start are stranded. A stack will give you *an* answer, and no test will tell you that it is only one of two. The right response is a question: which run goes first, or do all runs go at the same moment, in rounds?

### The cost: every push pays for its pop

Claim: `n` items cost at most $2n$ pushes and pops, whatever the inner loop looks like.

Think of money. Every push is charged two coins, one for the push and one that stays with the item. When the item is popped, its own coin pays. No pop is ever unpaid, because nothing can be popped that was not pushed. So `n` items cost at most $2n$ coins, although one unlucky item may set off a thousand pops. The thousand coins were put aside earlier.

**Drop "what is popped stays popped", and the coins run out.** Give the noise monitor of Problem 4 an undo button. Record a thousand falling levels, then one loud level: a thousand pops. Undo it, and a thousand entries go back on the stack. Record the loud level again, and again a thousand are popped, this time with no coins beside them. A thousand rounds of "record, undo" cost a million pops, and the log never held more than 1,001 readings. The same happens wherever a stack is copied or restored: in a search that backs out of a choice, or in a preview of "what if". Exercise 16 repairs the monitor, using the one thing the coins never needed, that the levels are in order.

An average is also no promise about any single step. A program that must answer within a fixed time after *every* reading cannot use this argument.

## Problem 7: The locksmith's interrupted day

A locksmith works alone. When a customer comes in with something small, she puts down what she is doing and picks it up again afterwards. A small job can itself be interrupted by a smaller one. Her log has one line whenever a job is started or done, with the minute. How many minutes of work did each job get?

```text
 0  start  clock
10  start  key
14  done   key
20  start  lock
26  start  key
29  done   key
40  done   lock
55  done   clock
```

The clock was on the bench for 55 minutes and got 31 of them. The lock got 17 of its 20, and the two keys got 4 and 3, which makes 7 for "key". Together that is 55.

**The slow way.** Go through the day minute by minute and ask which job was in hand. For 55 minutes that is nothing. For a log in milliseconds, one hour has 3.6 million of them, however short the log is.

**The insight.** Between two lines of the log nothing changes. So the whole gap belongs to a single job, and it is the one started last and not yet done: the top of the stack. At each line, first charge the gap to the top, then change the stack. The only extra thing to remember is the minute of the line before.

![A timeline of 55 minutes with one row for each depth of nesting; the pieces charged to each job are shaded](07-interruptions.svg)
<p align="center">Figure 6: The job on top of the stack is the one drawn lowest at any minute; each shaded piece is a gap between two lines of the log, charged to one job</p>

| Minute | Line | Gap charged to | Stack afterwards |
| --- | --- | --- | --- |
| 0 | start clock | nobody | clock |
| 10 | start key | clock 10 | clock, key |
| 14 | done key | key 4 | clock |
| 20 | start lock | clock 6 | clock, lock |
| 26 | start key | lock 6 | clock, lock, key |
| 29 | done key | key 3 | clock, lock |
| 40 | done lock | lock 11 | clock |
| 55 | done clock | clock 15 | empty |

### Python
```python
def work_minutes(log):
    spent, paused, since = {}, [], 0
    for minute, what, job in log:
        if paused:
            spent[paused[-1]] += minute - since
        since = minute
        if what == "start":
            paused.append(job)
            spent.setdefault(job, 0)
        elif not paused or paused.pop() != job:
            raise ValueError(f"{job} is not the job in hand at minute {minute}")
    if paused:
        raise ValueError(f"{paused[-1]} was never finished")
    return spent
```

### JavaScript
```javascript
function workMinutes(log) {
  const spent = new Map();
  const paused = [];
  let since = 0;
  for (const [minute, what, job] of log) {
    if (paused.length) {
      const inHand = paused[paused.length - 1];
      spent.set(inHand, spent.get(inHand) + minute - since);
    }
    since = minute;
    if (what === "start") {
      paused.push(job);
      if (!spent.has(job)) spent.set(job, 0);
    } else if (paused.pop() !== job) {
      throw new Error(`${job} is not the job in hand at minute ${minute}`);
    }
  }
  if (paused.length) throw new Error(`${paused[paused.length - 1]} was never finished`);
  return spent;
}
```

"Charge, then change" is the line to get right. Push first, and the ten minutes before the first key are charged to the key.

**Complexity.** Each line costs one charge and one push or pop: $O(n)$ for `n` lines, whatever the length of the day. The stack is as deep as the interruptions.

**Edge cases.** While the stack is empty, time passes and is charged to nobody. Two lines in the same minute charge a gap of 0. A "done" for a job that is not on top means that the log is damaged, and the program says so instead of guessing. If the log may simply stop, after a power cut for instance, drop the last check and charge up to the last line.

**The other total.** A manager may prefer the time from start to done, 55 minutes for the clock. That needs the starting minute in the frame, and one subtraction at "done". Programs that measure programs report both. Python's profiler has a column `tottime`, the time in a function without the functions it called, and a column `cumtime`, the cumulative time. The stack in those tools is the call stack, and the log lines are calls and returns. There is a trap in the second total: if a job of some name is interrupted by another job of the same name, adding up start-to-done counts the inner minutes twice. The first total cannot go wrong in that way, because every gap is given out once.

## Problem 8: New prices for the plates at the bottom

An antique shop keeps its plates in one pile. New plates go on top, and plates are sold from the top. The plates at the bottom have been there longest, and now and then the owner decides that old stock has become more valuable: "the bottom three go up by 4 pounds". Design a pile with `put(price)`, `raise_bottom(count, amount)` and `take()`, which returns the price of the top plate with every rise it has had.

**The slow way.** Change the label on each of the `count` plates. A thousand rises on a pile of ten thousand plates is ten million labels.

**The insight.** Nobody sees the price of a plate until it is on top. So do not change the labels; leave a note. The note says "this plate, and every plate below it, costs 4 more", and it goes on the highest of the plates concerned. When that plate is taken, the note applies to it. Then the note is moved to the next plate down, which it also concerns and which is now on top.

Why on the highest and not at the bottom, where the rise begins? The pile is taken apart from the top. A note must be found before the first plate that it affects is sold, and that is the highest one.

![Three pictures of a pile of plates with notes beside some of them; taking a plate moves its note down](07-plate-notes.svg)
<p align="center">Figure 7: Two notes on a pile of four plates; when the plate worth 15 is taken, its note of 1 joins the note of 3 on the plate below</p>

| Step | Labels, bottom to top | Notes, bottom to top | Returns |
| --- | --- | --- | --- |
| put 10, put 12, put 15 | 10, 12, 15 | 0, 0, 0 | |
| bottom 2 up by 3 | 10, 12, 15 | 0, 3, 0 | |
| put 20 | 10, 12, 15, 20 | 0, 3, 0, 0 | |
| bottom 3 up by 1 | 10, 12, 15, 20 | 0, 3, 1, 0 | |
| take | 10, 12, 15 | 0, 3, 1 | 20 |
| take | 10, 12 | 0, 4 | 16 |
| take | 10 | 4 | 16 |
| take | | | 14 |

The invariant: *a plate's true price is its label plus all the notes on it and above it*. Check the three operations against it. `put` adds a plate with an empty note on top, which concerns no one below. `raise_bottom` adds to the note of plate number `count`, and that note counts for exactly the bottom `count` plates. `take` removes the top plate, and its note, which still concerns the others, moves down.

### Python
```python
class PlatePile:
    def __init__(self):
        self._prices, self._notes = [], []

    def put(self, price):
        self._prices.append(price)
        self._notes.append(0)

    def raise_bottom(self, count, amount):
        reach = min(count, len(self._prices))
        if reach > 0:
            self._notes[reach - 1] += amount

    def take(self):
        if not self._prices:
            raise IndexError("the pile is empty")
        note = self._notes.pop()
        if self._notes:
            self._notes[-1] += note
        return self._prices.pop() + note
```

### JavaScript
```javascript
function makePlatePile() {
  const prices = [];
  const notes = [];
  return {
    put(price) {
      prices.push(price);
      notes.push(0);
    },
    raiseBottom(count, amount) {
      const reach = Math.min(count, prices.length);
      if (reach > 0) notes[reach - 1] += amount;
    },
    take() {
      if (prices.length === 0) throw new Error("the pile is empty");
      const note = notes.pop();
      if (notes.length) notes[notes.length - 1] += note;
      return prices.pop() + note;
    },
  };
}
```

**Complexity.** Every operation is $O(1)$, including a rise that concerns ten thousand plates. There is one extra number for each plate.

**Edge cases.** A `count` larger than the pile means the whole pile. A `count` of 0, or a rise on an empty pile, does nothing. Plates put on top later are not affected by earlier rises, because their position is above the note.

Compare this with the crate pile of Problem 2. There, information went *up*: each new crate copied the lightest weight from the one below. Here it goes *down*, and as late as possible. Work that is written down and done only when somebody looks is called *lazy*, and a stack makes it easy, since only one item can be looked at.

**Follow-up: percentages.** "The bottom three go up by 10 percent, then by 4 pounds." A note now holds two numbers, a factor and an amount, meaning "multiply, then add". Two notes on the same plate must be joined into one, in the order in which they were written: factor $m_1$ and amount $a_1$, followed by $m_2$ and $a_2$, make a factor $m_1 m_2$ and an amount $a_1 m_2 + a_2$. With plain amounts the order never mattered, so notes could be mixed at will. Now it does. Suppose an old note lies high in the pile and a new one is written lower down: when the old one sinks, it arrives after the new one and would be applied in the wrong order. The cure is to bring every note above the spot down to it, plate by plate, before writing there. A rise then costs as many steps as there are plates above the spot, and it is no longer $O(1)$. Saying so is a better answer than a formula that is wrong once in a while.

**Follow-up: the price of the whole pile now.** Walk from the top to the bottom with a running sum of the notes. That is the method of marks from Chapter 4, Running Totals, read in the other direction.

## Problem 9: An outline without closing brackets

A museum types its inventory as an outline. Each line is indented with spaces under the thing it belongs to.

```text
0  North room
1    Case A
2      Bronze pin
3      Coin
4    Case B
5  South room
6    Case C
7        Map of the harbour
```

For every line, find the line it belongs to, or −1 for a line at the outer level. Here the answer is −1, 0, 1, 1, 0, −1, 5, 6. (The line numbers are not part of the file.)

**The slow way.** For each line, walk upwards to the nearest line with less indentation. A room with ten thousand entries directly under it makes the last entry walk past all the others: $O(n^2)$.

**The insight.** Every line opens a level, as a bracket does. What is missing is the closing. It is implied by the next line: when line 5 comes along with no indentation, it closes case B and the north room at one stroke, and neither is mentioned. So the stack holds the lines that are still open, and a new line first closes everything indented as much as itself or more. What is then on top is the thing it belongs to.

Now read the same sentences with the second family in mind. "The nearest line above with a smaller indentation" is the *previous smaller* question from the table of the waiting family, and "pop while the top is no smaller" is its rule. The two families meet here. The stack holds the open levels, and *therefore* its indentations rise from bottom to top.

![The outline on the left, and beside each line the stack of open lines after reading it](07-outline-stack.svg)
<p align="center">Figure 8: After each line, the stack holds the path from the outer level to that line; line 5 closes two levels at once</p>

There is one more decision. What about a line indented by 2 under lines at 0 and 4?

```text
North room
    Case A
  Case B
```

The rule gives an answer, the north room. But the typist may have meant that, or may have slipped by two spaces. Programming languages that use indentation have the same problem, and Python's answer is strict. Its reference manual describes this very stack: it starts with a zero that is never popped, the numbers on it always rise from bottom to top, and a line indented less than the one before *must* match one of the numbers on the stack. Otherwise it is an error. The function below follows the same rule.

### Python
```python
def outline_parents(lines):
    parents = []
    open_lines = []                        # pairs: (indentation, line number)
    for number, line in enumerate(lines):
        indent = len(line) - len(line.lstrip(" "))
        dropped = False
        while open_lines and open_lines[-1][0] > indent:
            open_lines.pop()
            dropped = True
        if open_lines and open_lines[-1][0] == indent:
            open_lines.pop()
        elif dropped or (number == 0 and indent > 0):
            raise ValueError(f"line {number} matches no open level")
        parents.append(open_lines[-1][1] if open_lines else -1)
        open_lines.append((indent, number))
    return parents
```

### JavaScript
```javascript
function outlineParents(lines) {
  const parents = [];
  const open = []; // pairs: [indentation, line number]
  lines.forEach((line, number) => {
    const indent = line.length - line.replace(/^ +/, "").length;
    let dropped = false;
    while (open.length && open[open.length - 1][0] > indent) {
      open.pop();
      dropped = true;
    }
    if (open.length && open[open.length - 1][0] === indent) open.pop();
    else if (dropped || (number === 0 && indent > 0)) {
      throw new Error(`line ${number} matches no open level`);
    }
    parents.push(open.length ? open[open.length - 1][1] : -1);
    open.push([indent, number]);
  });
  return parents;
}
```

`dropped` records whether the line closed anything. If it did, and no open level has the same indentation, the line falls between two levels. The other test refuses an outline whose first line is already indented.

**Complexity.** $O(n)$ stack steps, plus the reading of the characters. The stack is as deep as the outline.

**Edge cases.** An empty outline gives an empty list. Remove blank lines first, since an empty line has an indentation of 0 and would close everything. Tabs need a decision: this code counts only spaces, so a line that begins with a tab has an indentation of 0. Python rejects a file whose mixture of tabs and spaces could be read in two ways, which is a sound example to follow.

**Follow-up: the full path.** To print "North room / Case A / Coin" for each entry, read the stack from bottom to top. If only the length of the longest path is wanted, store in each frame the length of the path so far, the way each crate stored the lightest weight below it, and no path is ever put together.

## Problem 10: The part of the diving log that makes sense

A diving club notes `<` when a diver enters the water and `>` when a diver comes out. The names have washed off, the first page is missing, and some marks were never made. The safety officer wants the longest unbroken stretch of the log that is *sound* on its own: as many out as in, and never more out than in so far. How long is it?

For `><<><>><<>` the answer is 6, the marks at positions 1 to 6.

**Two quick ideas that fail.** The first is to match pairs with a stack and count them. Four pairs match here, which suggests 8. But the mark at position 7 has no partner and stands between the third pair and the fourth, so they do not form one stretch.

The second is a counter: add one for `<`, take one for `>`, start again when it falls below 0, and note the length whenever it is exactly 0. Try `<<>`. The counter goes 1, 2, 1 and is never 0 again, and the answer comes out as 0. The last two marks are a sound stretch. A diver who never came out spoils the count for everything after.

**The insight.** Ask which marks can *never* belong to a sound stretch. They are the ones without a partner. Think of them as walls. Between two walls that follow each other, every mark has its partner, and the partner lies on the same side of both walls, so everything between is sound. The answer is the widest gap between neighbouring walls.

A `<` might still find its partner later. Until then it has to count as a wall. So the stack holds the positions of the walls as things stand, with one wall at −1, before the log begins. When a `>` finds a `<` on top, that wall comes down, and the sound stretch that ends here reaches back to the wall which is now on top.

| Position | Mark | What happens | Walls afterwards | Stretch ending here | Best |
| --- | --- | --- | --- | --- | --- |
| 0 | `>` | no partner: a wall for good | −1, 0 | 0 | 0 |
| 1 | `<` | wall for now | −1, 0, 1 | 0 | 0 |
| 2 | `<` | wall for now | −1, 0, 1, 2 | 0 | 0 |
| 3 | `>` | wall 2 comes down | −1, 0, 1 | 3 − 1 = 2 | 2 |
| 4 | `<` | wall for now | −1, 0, 1, 4 | 0 | 2 |
| 5 | `>` | wall 4 comes down | −1, 0, 1 | 5 − 1 = 4 | 4 |
| 6 | `>` | wall 1 comes down | −1, 0 | 6 − 0 = 6 | 6 |
| 7 | `<` | wall for now | −1, 0, 7 | 0 | 6 |
| 8 | `<` | wall for now | −1, 0, 7, 8 | 0 | 6 |
| 9 | `>` | wall 8 comes down | −1, 0, 7 | 9 − 7 = 2 | 6 |

![Ten marks in a row; arcs join the partners, and tall bars mark the positions without a partner](07-diving-walls.svg)
<p align="center">Figure 9: At the end of the log, the walls stand at −1, 0 and 7; the widest gap between two of them holds six marks</p>

### Python
```python
def longest_sound_stretch(log):
    best = 0
    barriers = [-1]                        # positions that nothing has matched
    for i, mark in enumerate(log):
        if mark == ">" and barriers[-1] >= 0 and log[barriers[-1]] == "<":
            barriers.pop()
            best = max(best, i - barriers[-1])
        else:
            barriers.append(i)
    return best
```

### JavaScript
```javascript
function longestSoundStretch(log) {
  let best = 0;
  const barriers = [-1]; // positions that nothing has matched
  for (let i = 0; i < log.length; i++) {
    if (log[i] === ">" && log[barriers[barriers.length - 1]] === "<") {
      barriers.pop();
      best = Math.max(best, i - barriers[barriers.length - 1]);
    } else {
      barriers.push(i);
    }
  }
  return best;
}
```

The function treats every character other than `<` and `>` as a mark without a partner, and so as a wall. If the log may hold other notes, take them out first.

Notice what the stack has become. In Problem 1 it was a list of things to be matched. Here it answers "how far back does the good part reach?", and the matching is only the means. Storing positions made that possible.

**Complexity.** $O(n)$ time and $O(n)$ space.

**With two numbers in place of a stack.** The counter of the second quick idea can be saved. Run it from left to right, counting `<` and `>` separately, starting again when there are more `>`, and noting a length when the two are equal. That finds every stretch whose left end is at a stray `>`. It is blind behind a stray `<`. So run it again from right to left with the roles exchanged, and take the better result. Two passes and two counters, $O(1)$ space. It works for one kind of mark only, for the reason given in Problem 1.

**Follow-ups.** The fewest marks to strike out so that the whole log becomes sound: strike the walls, here 2. That is also the least, because each strike can remove at most one wall. The number of sound stretches, long and short: for each `>` with a partner, it is one more than the number of sound stretches that end just before the partner. In our log these numbers are 1, 2, 1 and 1, so there are 5.

## Problem 11: The school calculator

Pupils are writing a calculator for whole numbers with `+`, `-`, `*`, brackets, and `^` for powers. It must follow the usual rules: powers first, then multiplication, then addition and subtraction. Equal operators work from left to right, except powers, which work from right to left. So `100 - 2 * 3 ^ 2 + 4` is 100 − 18 + 4 = 86, `8 - 3 - 2` is 3, and `2 ^ 3 ^ 2` means $2^{(3^2)} = 512$ and not 64.

**Why Problem 5 is not enough.** There, every number joined the total as soon as it was read. Here, after reading `100 - 2`, the 2 may not be subtracted yet, because the `*` that follows has a stronger claim on it. And that `*` may not act on 2 and 3, because of the `^`.

**The insight.** An operator has read its left side, but its right side is still in doubt until we see what comes next. So the operators *wait for an answer*. The answer is the next operator: if it is no stronger, the waiting one may act, and if it is stronger, the waiting one goes on waiting. That is the second family. The operator stack is a monotonic stack, with strengths that rise from bottom to top, and an opening bracket starts a fresh stack on top of the old one.

It helps to split the work into two programs. The first only decides the *order* of the work. It writes the numbers in the order in which they come, and each operator at the moment it is allowed to act. The result is called *postfix* order, since every operator stands after its two operands, and it needs neither brackets nor rules about strength.

| Token | Settled now | Written so far | Waiting |
| --- | --- | --- | --- |
| `100` | | `100` | |
| `-` | | `100` | `-` |
| `2` | | `100 2` | `-` |
| `*` | nothing: `-` is weaker | `100 2` | `- *` |
| `3` | | `100 2 3` | `- *` |
| `^` | nothing: `*` is weaker | `100 2 3` | `- * ^` |
| `2` | | `100 2 3 2` | `- * ^` |
| `+` | `^`, `*` and `-` | `100 2 3 2 ^ * -` | `+` |
| `4` | | `100 2 3 2 ^ * - 4` | `+` |
| end | `+` | `100 2 3 2 ^ * - 4 +` | |

![Snapshots of the waiting operators as steps of rising strength; the plus sign settles all three](07-operator-steps.svg)
<p align="center">Figure 10: The waiting operators form a staircase; a weak newcomer clears every step that is at least as high as itself</p>

The second program carries out the order with a stack of values. A number is pushed. An operator pops two values, the *right* one first, and pushes the result. For the example: 3 and 2 make 9, then 2 and 9 make 18, then 100 and 18 make 82, and 82 and 4 make 86.

**The tie rule decides the grouping.** What should a newcomer do with a waiting operator of the same strength? In `8 - 3 - 2`, the second minus settles the first, and the result is (8 − 3) − 2 = 3. If it did not, the second would act first, and 8 − (3 − 2) = 7. For powers the convention is the other one, so an equal `^` must go on waiting. In Problem 3, `>` or `>=` was a question about what "cheaper" means. Here the same choice between "pop on equal" and "wait on equal" is the whole difference between working from the left and working from the right.

### Python
```python
import re


def postfix_order(formula):
    strength = {"+": 1, "-": 1, "*": 2, "^": 3}
    out, waiting, need_number = [], [], True
    for token in re.findall(r"[0-9]+|\S", formula):
        starts_value = token == "(" or "0" <= token[0] <= "9"
        if starts_value != need_number:
            raise ValueError(f"did not expect {token}")
        if token == "(":
            waiting.append(token)
        elif starts_value:
            out.append(int(token))
            need_number = False
        elif token == ")":
            while waiting and waiting[-1] != "(":
                out.append(waiting.pop())
            if not waiting:
                raise ValueError("unmatched )")
            waiting.pop()
        elif token in strength:
            level = strength[token] + (token == "^")
            while waiting and waiting[-1] != "(" and strength[waiting[-1]] >= level:
                out.append(waiting.pop())
            waiting.append(token)
            need_number = True
        else:
            raise ValueError(f"unknown mark {token}")
    if need_number or "(" in waiting:
        raise ValueError("the formula stops too early")
    return out + waiting[::-1]


def run_postfix(tokens):
    values = []
    for token in tokens:
        if isinstance(token, int):
            values.append(token)
            continue
        right = values.pop()
        left = values.pop()
        if token == "+":
            values.append(left + right)
        elif token == "-":
            values.append(left - right)
        elif token == "*":
            values.append(left * right)
        else:
            values.append(left ** right)
    return values.pop()
```

### JavaScript
```javascript
function postfixOrder(formula) {
  const strength = { "+": 1, "-": 1, "*": 2, "^": 3 };
  const out = [];
  const waiting = [];
  let needNumber = true;
  const top = () => waiting[waiting.length - 1];
  for (const token of formula.match(/[0-9]+|\S/g) ?? []) {
    const isNumber = token[0] >= "0" && token[0] <= "9";
    if ((token === "(" || isNumber) !== needNumber) throw new Error(`did not expect ${token}`);
    if (token === "(") {
      waiting.push(token);
    } else if (isNumber) {
      out.push(Number(token));
      needNumber = false;
    } else if (token === ")") {
      while (waiting.length && top() !== "(") out.push(waiting.pop());
      if (waiting.length === 0) throw new Error("unmatched )");
      waiting.pop();
    } else if (Object.hasOwn(strength, token)) {
      const level = strength[token] + (token === "^" ? 1 : 0);
      while (waiting.length && top() !== "(" && strength[top()] >= level) out.push(waiting.pop());
      waiting.push(token);
      needNumber = true;
    } else {
      throw new Error(`unknown mark ${token}`);
    }
  }
  if (needNumber || waiting.includes("(")) throw new Error("the formula stops too early");
  return [...out, ...waiting.reverse()];
}

function runPostfix(tokens) {
  const values = [];
  for (const token of tokens) {
    if (typeof token === "number") {
      values.push(token);
      continue;
    }
    const right = values.pop();
    const left = values.pop();
    if (token === "+") values.push(left + right);
    else if (token === "-") values.push(left - right);
    else if (token === "*") values.push(left * right);
    else values.push(left ** right);
  }
  return values.pop();
}
```

`level` is the strength a waiting operator must have to be settled. For most newcomers it is their own strength; for `^` it is one more, so that an equal one keeps waiting.

`need_number` guards the shape of the formula. At any moment the reader expects either a value, that is a number or an opening bracket, or something that follows a value. Without this check, `3 4 +` typed by mistake would come out in perfect postfix order and give 7 with no complaint. With it, `3 4`, `* 3`, `()` and `2 +` are all refused, and `run_postfix` can rely on finding two values whenever it pops.

**Complexity.** $O(n)$ for both programs: each operator waits once and is settled once.

**Edge cases.** An empty formula is an error, unlike in Problem 5, since there is no value to return. A power with a negative exponent gives a fraction. And `9 ^ 9 ^ 9` is a short formula for a number with 369,693,100 digits. JavaScript answers `Infinity`; Python would start working it out in full, so a calculator that strangers may use needs a limit on the exponent.

**Follow-up: a minus in front.** This version refuses `-3 + 5`. A minus is a sign, and not a subtraction, exactly when `need_number` is true, so it is easy to recognise. Give it a symbol and a strength of its own. It settles nobody when it arrives, because it has no left side to dispute. The harder question is its strength: what is `-2 ^ 2`? Python binds the power more tightly and says −4. Excel's documented order puts negation before powers, so there `=-2^2` is 4. JavaScript refuses to choose: `-2 ** 2` is a syntax error until you add brackets. If an interviewer asks for unary minus, ask which of these they want.

The first program is usually called the *shunting-yard* method. Edsger Dijkstra published it in 1961 in his work on a translator for the language Algol 60, and the name comes from railway wagons being held on a side track while others pass.

## Problem 12: The folded parts list

A firm that hires out marquees writes its packing lists in a folded form.

```text
pole4 (rope2 peg3)4 (flap (hook2 eye2)6)2
```

A number multiplies the part, or the bracket, just before it; no number means 1. How many of each part must go on the lorry? Here: 24 eyes, 2 flaps, 24 hooks, 12 pegs, 4 poles and 8 ropes.

**A stack that works, and what it costs.** Read from left to right, with a list of part counts for each open bracket. At a closing bracket, read the number after it, multiply every count in the inner list, and add the inner list to the outer one. This is Problem 5 with lists in place of totals, and it is correct. But a part inside ten brackets is copied and multiplied ten times. For a list with 20,000 brackets inside one another and a new part at each level, the copies add up to $1 + 2 + \dots + 20{,}000$, about 200 million.

**The insight.** The waste comes from the order of reading. When we meet a part, the numbers that will multiply it are still to come, so its count must be kept open and corrected later, once for every bracket around it. Read the list from right to left, and each number arrives *before* the thing it multiplies. When we meet a part, all its factors are known.

The stack then holds one number for each open bracket: the product of all the factors outside. A `)` with a count of 6 inside a product of 2 pushes 12. A `(` pops. A part takes its own count times the top, once, and is finished.

| Token, from the right | Product stack | Added |
| --- | --- | --- |
| 2, then `)` | 1, 2 | |
| 6, then `)` | 1, 2, 12 | |
| 2, then `eye` | 1, 2, 12 | 24 eyes |
| 2, then `hook` | 1, 2, 12 | 24 hooks |
| `(` | 1, 2 | |
| `flap` | 1, 2 | 2 flaps |
| `(` | 1 | |
| 4, then `)` | 1, 4 | |
| 3, then `peg` | 1, 4 | 12 pegs |
| 2, then `rope` | 1, 4 | 8 ropes |
| `(` | 1 | |
| 4, then `pole` | 1 | 4 poles |

### Python
```python
def parts_needed(kit):
    totals = {}
    scale, count = [1], None
    for token in reversed(re.findall(r"[a-z]+|[0-9]+|\S", kit)):
        if "0" <= token[0] <= "9":
            if count is not None:
                raise ValueError("two counts in a row")
            count = int(token)
            continue
        times = 1 if count is None else count
        if token == ")":
            scale.append(scale[-1] * times)
        elif token == "(":
            if len(scale) == 1 or count is not None:
                raise ValueError("unmatched ( or a count with nothing before it")
            scale.pop()
        elif "a" <= token[0] <= "z":
            totals[token] = totals.get(token, 0) + scale[-1] * times
        else:
            raise ValueError(f"unknown mark {token}")
        count = None
    if len(scale) > 1 or count is not None:
        raise ValueError("unmatched ) or a count with nothing before it")
    return dict(sorted(totals.items()))
```

### JavaScript
```javascript
function partsNeeded(kit) {
  const totals = new Map();
  const scale = [1];
  let count = null;
  for (const token of (kit.match(/[a-z]+|[0-9]+|\S/g) ?? []).reverse()) {
    if (token[0] >= "0" && token[0] <= "9") {
      if (count !== null) throw new Error("two counts in a row");
      count = Number(token);
      continue;
    }
    const times = count ?? 1;
    const outer = scale[scale.length - 1];
    if (token === ")") {
      scale.push(outer * times);
    } else if (token === "(") {
      if (scale.length === 1 || count !== null) {
        throw new Error("unmatched ( or a count with nothing before it");
      }
      scale.pop();
    } else if (token[0] >= "a" && token[0] <= "z") {
      totals.set(token, (totals.get(token) ?? 0) + outer * times);
    } else {
      throw new Error(`unknown mark ${token}`);
    }
    count = null;
  }
  if (scale.length > 1 || count !== null) {
    throw new Error("unmatched ) or a count with nothing before it");
  }
  return new Map([...totals].sort(([a], [b]) => (a < b ? -1 : 1)));
}
```

`count` is empty when no number has just been read. That is different from 1, because it lets the program refuse a number that follows nothing, as in `(2 peg)`, and two numbers in a row.

**Complexity.** Each token is handled once: $O(n)$, plus the sorting of the names at the end. The stack holds one number for each open bracket.

**Edge cases.** A count of 0 keeps the part in the result with 0 pieces, which is what a packer would want to see. The same name may occur in several places, and its counts are added. The counts multiply, so sixteen brackets with a 10 behind each one already give $10^{16}$, and beyond $2^{53}$ JavaScript's numbers are no longer exact.

When a stack program keeps going back to correct what it has already stored, try the other direction before you make the corrections faster. The price is that you need the whole text before you can begin. For a list that arrives over a slow line and must be totalled as it comes, the forward version is still the right one.

## Problem 13: Robots on a beam

At a school robotics club, robots are set down on a long beam, too narrow for two to pass. All walk at the same speed, some to the right and some to the left. When two robots meet, the lighter one is pushed off, and the heavier walks on as if nothing had happened. If they weigh the same, both fall. A robot that reaches the end of the beam steps down safely. Which robots stay on their feet?

The row is given from left to right as numbers. The size is the weight, and the sign is the direction: 8 walks right, −8 walks left. For `[5, 8, -5, 3, -8, 2, -1]` the answer is `[5, 2]`.

**The missing information.** The statement does not say how far apart the robots stand. Is that an oversight? It is worth asking, and worth answering yourself. Only neighbours that face each other can meet, a right-walker with a left-walker beside it. No robot can be the right-hand partner in one such pair and the left-hand partner in another, because it faces only one way. So two meetings that are possible at the same time never share a robot, and either may happen first. By the argument about cancelling, the survivors are the same whatever the distances.

![Robots drawn as lines in a diagram of place against time; meeting lines end where the lighter robot falls](07-robots-beam.svg)
<p align="center">Figure 11: Place across, time downwards, for one choice of distances; every line that stops is a robot pushed off, and two lines reach the bottom</p>

**The slow way.** Play it through: find the next pair to meet, remove the loser, and search again. With `n` robots there are up to `n` meetings and up to `n` steps to find each, $O(n^2)$.

**The insight.** Since the order of the meetings is ours to choose, bring the robots on one at a time, from the left, and settle all of a newcomer's meetings at once. The stack holds the survivors so far, as if no more robots were coming.

What does that stack look like? First some left-walkers, who have nobody on their left coming towards them and are safe for good. Then right-walkers, who may still meet someone. A new right-walker meets nobody who is already there: push it. A new left-walker meets the right-walkers from the top down, until it falls or until none is left.

| Robot | Meetings | Standing afterwards |
| --- | --- | --- |
| 5 | | 5 |
| 8 | | 5, 8 |
| −5 | falls to 8 | 5, 8 |
| 3 | | 5, 8, 3 |
| −8 | pushes off 3; equal to 8, both fall | 5 |
| 2 | | 5, 2 |
| −1 | falls to 2 | 5, 2 |

This is the first problem in the chapter in which the *newcomer* may be the one to go. That makes the loop harder to write than it looks. Its end has three causes: the newcomer has fallen, or the stack is empty, or a left-walker is on top. Only in the first case is nothing pushed. Program 4 in the clinic shows what happens when two of the three are confused.

### Python
```python
def beam_survivors(robots):
    standing = []
    for robot in robots:
        while robot < 0 and standing and standing[-1] > 0:
            facing = standing[-1]
            if facing <= -robot:
                standing.pop()
            if facing >= -robot:
                robot = 0
        if robot:
            standing.append(robot)
    return standing
```

### JavaScript
```javascript
function beamSurvivors(robots) {
  const standing = [];
  for (let robot of robots) {
    while (robot < 0 && standing.length && standing[standing.length - 1] > 0) {
      const facing = standing[standing.length - 1];
      if (facing <= -robot) standing.pop();
      if (facing >= -robot) robot = 0;
    }
    if (robot !== 0) standing.push(robot);
  }
  return standing;
}
```

Setting `robot` to 0 marks it as fallen, since no robot weighs nothing. When the two weights are equal, both `if` lines apply: the one on the stack is popped, and the newcomer is marked.

**Complexity.** Every meeting removes at least one robot, so there are fewer than `n` meetings, $O(n)$ in all.

**Edge cases.** Robots that all walk the same way all survive. So do left-walkers followed by right-walkers, who walk away from each other. A weight of 0 would have no direction and is not allowed.

**Follow-up: the winner tires.** Suppose the heavier robot goes on with only the *difference* of the two weights. Does the answer still not depend on the distances? Go through the argument again. Meetings are still between neighbours facing each other, and two possible meetings still never share a robot. So yes, and only the line that keeps the winner changes: the row above ends as `[3, 1]`. If the robots had different speeds, on the other hand, a fast one could catch up with a slow one ahead of it. A robot could then be in two possible meetings at once, and the distances would matter.

## Problem 14: A tasting in the street

A cheese festival has a row of stalls along a street. Each stall offers one cheese, with a strength from 1 to 9, and several stalls may offer the same strength. A visitor walks the street once, from left to right, and wants to taste every strength on offer exactly once. She also wants to go from mild to strong as far as the street allows: the first cheese as mild as possible; among the walks that achieve that, the second as mild as possible; and so on. Where should she stop?

With stalls `2 3 1 3 4 2 1 4` she should taste 1, 3, 2, 4. She cannot have 1, 2, 3, 4: after the first 1 there is only one 2 left, and no 3 comes after it.

**The slow way.** List every walk that has each strength once. On this street there are nine different ones, and with all nine strengths at four stalls each there may be up to $4^9$, about 260,000.

**The insight.** Suppose she has provisionally chosen a 3, and a milder 1 turns up. She would rather have had the 1 in that place. She can, on one condition: that the 3 can still be had further on. So the rule for popping has two parts. Drop the last chosen cheese while it is *stronger than the newcomer* and *offered again later*. If either part fails, stop, even if some cheese further down would qualify; it cannot be dropped without disturbing the ones after it.

To know what is offered again later, note the last place of each strength before starting.

| Stall | Strength | Dropped | Route afterwards |
| --- | --- | --- | --- |
| 0 | 2 | | 2 |
| 1 | 3 | | 2, 3 |
| 2 | 1 | 3 (again at stall 3), 2 (again at stall 5) | 1 |
| 3 | 3 | | 1, 3 |
| 4 | 4 | | 1, 3, 4 |
| 5 | 2 | 4 (again at stall 7); the 3 is not offered again | 1, 3, 2 |
| 6 | 1 | already on the route: walk past | 1, 3, 2 |
| 7 | 4 | | 1, 3, 2, 4 |

### Python
```python
def tasting_order(stalls):
    last_place = {strength: i for i, strength in enumerate(stalls)}
    route, chosen = [], set()
    for i, strength in enumerate(stalls):
        if strength in chosen:
            continue
        while route and route[-1] > strength and last_place[route[-1]] > i:
            chosen.remove(route.pop())
        route.append(strength)
        chosen.add(strength)
    return route
```

### JavaScript
```javascript
function tastingOrder(stalls) {
  const lastPlace = new Map(stalls.map((strength, i) => [strength, i]));
  const route = [];
  const chosen = new Set();
  stalls.forEach((strength, i) => {
    if (chosen.has(strength)) return;
    while (route.length && route[route.length - 1] > strength
        && lastPlace.get(route[route.length - 1]) > i) {
      chosen.delete(route.pop());
    }
    route.push(strength);
    chosen.add(strength);
  });
  return route;
}
```

**Why may she walk past a strength that is already on her route?** The alternative is to give up the earlier stop for the later one. Then the cheese chosen after the earlier stop would move up into its place. If that cheese is stronger, the route gets worse. Could it be milder? No. When it arrived, the earlier stop was on top of the stack, and its strength was still to be offered again, namely here, where we are standing. The milder newcomer would have pushed it off. And if nothing was chosen after the earlier stop, the exchange changes nothing. So keeping the earlier one is never worse.

It also has to be the *first* thing checked. A tempting version runs the popping loop for every stall and asks only at the end whether the strength is already chosen. On `1 2 1 3 2`, the second 1 then pops the 2 before anybody notices that the 1 is not needed. The route ends as 1, 3, 2, and the right one is 1, 2, 3.

**Why the rule is right.** The argument has two halves, as often with a greedy choice. The route kept so far can always be completed: a strength is dropped only when a later stall offers it. And it is the best such route: when a milder cheese can take a place, every route that keeps the stronger one there is worse, whatever it does afterwards, because the *first* place where two routes differ decides between them. Chapter 14, Greedy Choices, treats exchanges like this at length. The stack is what makes the exchange cheap, since the last choice is the first to be reconsidered.

**Complexity.** $O(n)$: each stall is pushed at most once and dropped at most once. The route and the set never hold more than the number of different strengths.

**Edge cases.** An empty street gives an empty route. If every strength is offered once, nothing can be dropped, and the route is the whole street.

Exercise 4 has the same stack with a different second condition: there an item may be dropped while a *budget* of deletions lasts. The question to ask of any such problem is what gives permission to drop something, and whether that permission can run out.

## Problem 15: Driftwood and the second tide

Every night's high tide leaves a log at its high-water mark. The first later tide that rises above that mark loosens the log, which settles again in the same place. The second carries it away. Given the height of each night's tide, how many nights does each log lie on the beach? Write 0 for a log that is still there at the end.

With tides of `[31, 28, 35, 30, 33, 40, 29, 38]` decimetres the answer is `[4, 2, 5, 2, 3, 0, 0, 0]`. The log of night 0, at 31, is loosened by the 35 on night 2 and carried off by the 33 on night 4.

**A shortcut that is wrong.** Problem 3, turned round, finds the first higher tide for every night. Why not apply it twice: the first higher tide after the first higher tide? For night 1, at 28, the first higher tide is the 35 on night 2, and the first tide higher than 35 is the 40 on night 5. That would be 4 nights. But the 30 on night 3 is already the second tide above 28. The second tide has to beat the *log's* mark, and not the tide that loosened it.

**The insight.** A log waits twice, so give it two waiting rooms: one stack for logs that nothing has moved yet, and one for logs that have been loosened. Both hold nights whose heights never rise from bottom to top. A new tide first carries off the loosened logs that lie below it, from the top of their stack. Then it takes the untouched logs that lie below it from the top of the first stack, and moves them to the second.

Two details decide whether this works.

*The order of the two steps.* If the untouched logs were moved first, the same tide could loosen a log and then carry it off in one night.

*The order of the logs that are moved.* After the first step, everything left in the second stack is at least as high as the tide. Everything that is about to be moved is lower. So the group fits on top, and the stack stays in order, provided the group keeps its own order, with the highest at the bottom. Popping logs one at a time and pushing each onto the other stack turns the group upside down. The code moves the whole group at once.

| Night | Tide | Carried off | Loosened | Untouched | Loosened stack |
| --- | --- | --- | --- | --- | --- |
| 0 | 31 | | | 31 | |
| 1 | 28 | | | 31, 28 | |
| 2 | 35 | | 31, 28 | 35 | 31, 28 |
| 3 | 30 | 28, after 2 nights | | 35, 30 | 31 |
| 4 | 33 | 31, after 4 nights | 30 | 35, 33 | 30 |
| 5 | 40 | 30, after 2 nights | 35, 33 | 40 | 35, 33 |
| 6 | 29 | | | 40, 29 | 35, 33 |
| 7 | 38 | 33, after 3; 35, after 5 | 29 | 40, 38 | 29 |

![Eight tides as bars; for each log carried off, a line runs from its mark to the second higher bar](07-driftwood.svg)
<p align="center">Figure 12: Each line starts at a log's high-water mark, passes a dot where the first higher tide loosens it, and ends where the second carries it off</p>

### Python
```python
def nights_until_gone(tides):
    gone = [0] * len(tides)
    resting, loosened = [], []
    for night, height in enumerate(tides):
        while loosened and tides[loosened[-1]] < height:
            log = loosened.pop()
            gone[log] = night - log
        lifted = len(resting)
        while lifted and tides[resting[lifted - 1]] < height:
            lifted -= 1
        loosened += resting[lifted:]
        del resting[lifted:]
        resting.append(night)
    return gone
```

### JavaScript
```javascript
function nightsUntilGone(tides) {
  const gone = new Array(tides.length).fill(0);
  const resting = [];
  const loosened = [];
  tides.forEach((height, night) => {
    while (loosened.length && tides[loosened[loosened.length - 1]] < height) {
      const log = loosened.pop();
      gone[log] = night - log;
    }
    let lifted = resting.length;
    while (lifted && tides[resting[lifted - 1]] < height) lifted--;
    for (const log of resting.splice(lifted)) loosened.push(log);
    resting.push(night);
  });
  return gone;
}
```

**Complexity.** A log is pushed once, moved at most once, and removed at most once. That is at most three steps for each log and $O(n)$ in all. The group is found by walking down from the top, so finding it costs no more than moving it.

**Edge cases.** A tide exactly as high as a mark does nothing, because the statement says "above". A log that is loosened but never carried off gets 0, like the 29 at the end of the example. The program cannot tell these apart from untouched ones by the answer alone; if the reader must know, return what is in each stack at the end.

**Follow-up: the tenth tide.** Ten rooms, and $O(nk)$ for the `k`-th tide. If `k` is large, turn the problem round: enter the nights in a Fenwick tree (Chapter 4) from the highest tide to the lowest. When a night is entered, only higher tides are in the tree, and the tree can find the `k`-th of them after a given night in $O(\log n)$. Nights with equal tides must all be asked before any of them is entered.

## Problem 16: The shallowest section of every trip

A ship canal is divided into sections of different depth. A trip runs over an unbroken row of sections, and the shallowest of them limits how deep a loaded ship may lie in the water. To plan its fleet, the canal company wants the average limit over *all* possible trips, trips of a single section included.

For depths of `[5, 3, 4, 2, 4]` metres there are 15 trips. Their limits add up to 41, so the average is 2.73 metres. The function is asked for the sum.

**The slow way.** For each starting section, extend the trip to the right and keep a running minimum: $n(n+1)/2$ trips, 50 million for 10,000 sections.

**The insight.** Look at all the trips that end at one section, and ask what happens when the next section is added. Every one of those trips can be extended by it, and one new trip begins there. An extended trip has the smaller of two limits: its old one, and the new depth. So all limits above the new depth are cut down to it, and the others stay.

The trips ending here can be sorted into groups with the same limit. A trip that starts earlier has more sections in it and therefore a limit that is no larger. So if the groups are stored by starting point, their limits rise from bottom to top, and the ones to be cut down are on top. They all become one group. This is the noise monitor of Problem 4 again, where a new reading absorbs the streaks of those it beats. There the size of the group was the answer. Here it is the weight of a term in a sum.

Keep that sum, `ending_here`, up to date: when a group is popped, take off its limit times its size, and when the merged group is pushed, add the new depth times the new size.

| Section | Depth | Groups as (limit, trips) | Sum for trips ending here | Total |
| --- | --- | --- | --- | --- |
| 0 | 5 | (5, 1) | 5 | 5 |
| 1 | 3 | (3, 2) | 6 | 11 |
| 2 | 4 | (3, 2) (4, 1) | 6 + 4 = 10 | 21 |
| 3 | 2 | (2, 4) | 8 | 29 |
| 4 | 4 | (2, 4) (4, 1) | 8 + 4 = 12 | 41 |

### Python
```python
def total_of_shallowest(depths):
    total = ending_here = 0
    groups = []                            # pairs: (depth, how many starts it covers)
    for depth in depths:
        starts = 1
        while groups and groups[-1][0] >= depth:
            deeper, count = groups.pop()
            ending_here -= deeper * count
            starts += count
        groups.append((depth, starts))
        ending_here += depth * starts
        total += ending_here
    return total
```

### JavaScript
```javascript
function totalOfShallowest(depths) {
  let total = 0;
  let endingHere = 0;
  const groups = []; // pairs: [depth, how many starts it covers]
  for (const depth of depths) {
    let starts = 1;
    while (groups.length && groups[groups.length - 1][0] >= depth) {
      const [deeper, count] = groups.pop();
      endingHere -= deeper * count;
      starts += count;
    }
    groups.push([depth, starts]);
    endingHere += depth * starts;
    total += endingHere;
  }
  return total;
}
```

![A triangle of cells, one for each trip, labelled with its limit and shaded by the section that sets it](07-shallowest-grid.svg)
<p align="center">Figure 13: Every trip as a cell, by its first section (down) and its last (across); each column adds up to one entry of the table, and each shaded block belongs to one section</p>

**Complexity.** One push and at most one pop for each section: $O(n)$ for a sum over $O(n^2)$ trips.

**Edge cases.** No sections, no trips, and a sum of 0. Equal depths may be merged or kept apart; the groups are only bookkeeping, and the sum is the same. Nothing in the argument needs the values to be positive. The sum grows fast: 100,000 sections, each 100 metres deep, give about $5 \times 10^{11}$, which JavaScript still holds exactly. Beyond $2^{53}$, about $9 \times 10^{15}$, it would begin to round.

**Follow-up: a ship that needs 3 metres.** How many of the 15 trips can it make? This question is simpler than the sum, and no stack is needed. Such a trip must stay clear of every section below 3 metres, so walk along the canal and count how many sections in a row, ending here, are deep enough: 1, 2, 3, 0, 1. Each count is the number of possible starts for a trip ending there, and together they make 7. The stack is needed only because the sum asks about all depths at once. It is worth trying that reduction on any question about minima: fix a limit, and ask only whether each item reaches it.

**Follow-up: the largest value of every run.** Change the sign of all values, call the same function, and change the sign of the result. The largest of a list is minus the smallest of its negatives.

## Ties, settled by machine

There is a second way to the same sum. In Figure 13 every shaded block is a rectangle: the trips limited by one section start at any of the sections just before it that are deeper, and end at any of those just after it. So give each section the credit for its trips. With `l` possible starts and `r` possible ends, it contributes its depth times `l * r`. For the five sections that is 5 × 1 × 1, 3 × 2 × 2, 4 × 1 × 1, 2 × 4 × 2 and 4 × 1 × 1, and the sum is 41 again.

The starts and ends come from the previous and next shallower section, as in Problem 6. And now ties matter. Take two sections of depth 1. The trip over both is limited by either. Who gets the credit?

There are four possible rules, since on each side the reach of a section may stop at a depth that is *lower*, or at one that is *lower or equal*. You can reason about them, and it is easy to be wrong. Or you can let the machine try. `credit_total` takes the two rules as functions.

### Python
```python
def credit_total(depths, stop_left, stop_right):
    n, total = len(depths), 0
    for i, depth in enumerate(depths):
        left = i
        while left > 0 and not stop_left(depths[left - 1], depth):
            left -= 1
        right = i
        while right < n - 1 and not stop_right(depths[right + 1], depth):
            right += 1
        total += depth * (i - left + 1) * (right - i + 1)
    return total
```

### JavaScript
```javascript
function creditTotal(depths, stopLeft, stopRight) {
  let total = 0;
  depths.forEach((depth, i) => {
    let left = i;
    while (left > 0 && !stopLeft(depths[left - 1], depth)) left--;
    let right = i;
    while (right < depths.length - 1 && !stopRight(depths[right + 1], depth)) right++;
    total += depth * (i - left + 1) * (right - i + 1);
  });
  return total;
}
```

Run it with each pair of rules on every list of up to six depths from 1 to 3, shortest first, and compare with adding up all trips directly. There are 1,093 such lists. Do the same for the banner of Problem 6, where a column's reach is found in the same way and the best rectangle is wanted. The search stops at the first list that gives a wrong answer.

| Stop on the left at | Stop on the right at | Sum over all trips | Largest banner |
| --- | --- | --- | --- |
| lower | lower | fails on `[1, 1]`: 4, not 3 | right |
| lower | lower or equal | right | right |
| lower or equal | lower | right | right |
| lower or equal | lower or equal | fails on `[1, 1]`: 2, not 3 | fails on `[1, 1]`: 1, not 2 |

The table shows a difference worth remembering. For a *sum* or a *count*, every trip needs exactly one owner. With "lower" on both sides, equal sections both claim the trip that contains both. With "lower or equal" on both sides, neither does. One strict side and one loose side give each trip to exactly one of them. For a *best*, it is enough that every rectangle worth having is seen by somebody, and seeing it twice does no harm. Only the rule that is blind on both sides fails.

So Problem 6 did not need care with ties, and this one does. If you cannot remember which comparison goes where, write both programs, the slow one and the fast one, and let short lists of small numbers decide. The two smallest failures have two entries. A random test with large numbers would very likely never contain a tie at all.

## Problem 17: Did the kiln overshoot?

A potter suspects that the controller of her kiln overshoots: it lets the temperature climb too far and then falls back. In the log, an overshoot leaves three readings in this order, not necessarily next to each other: a start, later a peak, and later still a value *between* the two, higher than the start and lower than the peak. Find three such positions, or report that there are none.

In `[610, 690, 580, 650, 570, 560]` there is one: 610, 690, 650. In `[560, 600, 640, 690]` there is none.

**A first try.** One pass with two variables: the lowest reading so far, and the highest reading since that one. If a new reading lies between them, report it. It sounds right, and it finds many overshoots. On the log above it finds nothing. When the 580 arrives, it becomes the lowest reading, and the 610 is thrown away together with its peak of 690. After that, 650 is a new highest, and the rest are new lowest readings. The smallest list on which this fails is 2, 4, 1, 3. A lower start is not better in every way: its peak may be lower too.

One could keep *several* pairs of start and peak, and that can be made to work. There is a neater way.

**The insight.** Of the three readings, the third is the hard one, because it is squeezed from both sides. Suppose we knew, for the part of the log to the right of some position, the highest reading that has a peak before it. Call it `settled`. Then any reading lower than `settled` that stands to the left of that peak completes the three. Higher is better, since a high `settled` is easier to be lower than, so one number is enough.

Go through the log from right to left. When does a reading get a peak before it? When we meet a higher reading to its left. That is precisely the moment at which it is popped from a stack of readings waiting for something higher. So: run the "next greater" stack backwards, and whatever is popped becomes `settled`.

| Position | Reading | Lower than `settled`? | Popped | `settled` | Waiting, bottom to top |
| --- | --- | --- | --- | --- | --- |
| 5 | 560 | | | none | 560 |
| 4 | 570 | | 560 | 560 | 570 |
| 3 | 650 | no | 570 | 570 | 650 |
| 2 | 580 | no | | 570 | 650, 580 |
| 1 | 690 | no | 580, then 650 | 650 | 690 |
| 0 | 610 | yes: 610 < 650 < 690 | | | |

![Six kiln readings joined by a line, with the start, the peak and the settled reading marked](07-kiln.svg)
<p align="center">Figure 14: The overshoot that the first try misses; its start of 610 is forgotten as soon as the lower 580 appears</p>

**Does `settled` ever fall?** The code overwrites it at each pop without comparing. That is safe. A reading lower than `settled` ends the search at once, so every reading that is pushed after `settled` was set is at least as high. The ones already waiting at that moment were beneath the popped one and are at least as high as well. So whatever is popped later is no lower.

### Python
```python
def overshoot(readings):
    waiting = []                           # positions; readings fall from bottom to top
    peak = settled = None
    for i in range(len(readings) - 1, -1, -1):
        if settled is not None and readings[i] < readings[settled]:
            return i, peak, settled
        while waiting and readings[waiting[-1]] < readings[i]:
            peak, settled = i, waiting.pop()
        waiting.append(i)
    return None
```

### JavaScript
```javascript
function overshoot(readings) {
  const waiting = []; // positions; readings fall from bottom to top
  let peak = null;
  let settled = null;
  for (let i = readings.length - 1; i >= 0; i--) {
    if (settled !== null && readings[i] < readings[settled]) return [i, peak, settled];
    while (waiting.length && readings[waiting[waiting.length - 1]] < readings[i]) {
      peak = i;
      settled = waiting.pop();
    }
    waiting.push(i);
  }
  return null;
}
```

In all the earlier problems a popped item had received its answer and was finished. Here the popped items are the material for the answer, and the stack is only the machine that produces them in a useful order.

**Complexity.** $O(n)$ time and space. Trying all triples takes $O(n^3)$, and trying every pair of a peak and a third reading, with the lowest reading before the peak, takes $O(n^2)$.

**Edge cases.** With fewer than three readings the answer is "none". Equal readings do not count, because "between" is strict: 5, 7, 5 is a return to the start and not an overshoot. If several triples exist, the function returns the one with the rightmost start. For the opposite fault, a dip that recovers only part of the way, change the sign of every reading.

## Problem 18: How many places for the mat?

A gym floor is a grid of squares, and some squares have a pillar. A judo mat of any size may be laid over any rectangle of whole clear squares. How many different ways are there to lay a mat? Two ways are different if they cover different squares.

```text
....
..#.
....
```

Here there are 36. Without the pillar there would be 60.

**The slow way.** Try every pair of opposite corners and check that the rectangle is clear. With the totals of Chapter 4, Running Totals, each check is quick, but the number of rectangles is the trouble: a floor of 100 by 100 squares has 25.5 million of them, and one of 1,000 by 1,000 has 250 billion.

**The insight.** Sort the mats by the row in which their *lower edge* lies. For one such row, let `clear[c]` be the number of clear squares in column `c`, counted upwards from this row until a pillar or the wall. Now choose which columns the mat covers, say from `a` to `b`. How tall can it be? As tall as the shortest of those columns allows, and any lower height is possible too: 1, 2, 3 and so on up to that minimum. So the number of mats over these columns with this lower edge is exactly $\min(clear_a, \dots, clear_b)$.

Add this over every run of columns, and it is Problem 16, word for word.

| Row | `clear` | Sum of the minimum of every run |
| --- | --- | --- |
| 0 | 1, 1, 1, 1 | 10 |
| 1 | 2, 2, 0, 2 | 8 |
| 2 | 3, 3, 1, 3 | 18 |

![The gym floor three times, each time with the clear height of every column above the current row shaded](07-mat-rows.svg)
<p align="center">Figure 15: For each row, the shaded heights turn the grid into a row of columns; the number of mats resting on that row is a sum of minima</p>

### Python
```python
def mat_places(floor):
    if not floor:
        return 0
    clear = [0] * len(floor[0])
    places = 0
    for row in floor:
        clear = [up + 1 if square == "." else 0 for up, square in zip(clear, row)]
        places += total_of_shallowest(clear)
    return places
```

### JavaScript
```javascript
function matPlaces(floor) {
  if (floor.length === 0) return 0;
  let clear = new Array(floor[0].length).fill(0);
  let places = 0;
  for (const row of floor) {
    clear = clear.map((up, column) => (row[column] === "." ? up + 1 : 0));
    places += totalOfShallowest(clear);
  }
  return places;
}
```

Exercise 5 asks for the *largest* clear rectangle in a grid. It builds the same heights, and hands them to `largest_banner`. The two questions share their first half and differ in what they ask of each row, a best or a count. The step from a grid to a row of heights is the part that is hard to find, and it serves both.

**Complexity.** Updating `clear` and running the stack both take one step for each column, so the whole floor costs $O(\text{rows} \times \text{columns})$. For 1,000 by 1,000 that is a few million steps in place of 250 billion rectangles.

**Edge cases.** A floor without rows, or with rows of no width, gives 0. A clear floor of $r$ rows and $c$ columns gives $\frac{r(r+1)}{2} \cdot \frac{c(c+1)}{2}$: choose a top and a bottom, a left and a right. For three rows of four that is 6 × 10 = 60, and it is the quickest test to write.

**Follow-up: only mats of at least two by two.** Heights of 1 no longer count, and single columns no longer count. So for each run of two or more columns, count `min - 1` instead of `min`. Lower every height by one, but not below 0, call the same function, and take off the runs of a single column, which are the lowered heights themselves. On our floor that leaves 3. When a function solves a problem, look first for a way to change the *input*, before you change the function.

## Problem 19: Taking down the bells

A church takes down its bells for repair. They hang in a row. A bell can be lowered only while it is tied to a bell hanging directly beside it that weighs at least as much, as a counterweight. The counterweight has to be braced, and the brace costs one pound for each kilogram of its weight, or so we shall suppose. After a bell is down, the row closes up, and the bells on either side of the gap become neighbours. One bell stays. What is the least that the braces can cost?

With bells of 6, 2, 4, 9, 3, 7 and 5 (small ones, in hundreds of kilograms and hundreds of pounds) the least is 42.

**The slow way, and a better one.** Trying every order is factorial. Chapter 13, Dynamic Programming, has a table over ranges for questions such as "in what order", and it works here: for every stretch of the row, find the cheapest way to reduce it to its heaviest bell. That takes $O(n^3)$, fine for 200 bells. The stack will do it in $O(n)$, and the interesting part is why the order hardly matters.

**What must be paid.** Take one bell, of weight $x$, that is not the last to stay. Look left from it to the nearest bell that weighs at least as much, and call that its left wall; its right wall is found in the same way. When the bell is lowered, it is tied to something on its left or its right that weighs at least $x$. The claim is that this costs at least the lighter of its two walls.

At the start that is clear, since nothing nearer than a wall is heavy enough. But walls can be taken down too, before $x$ is. Suppose the left wall goes. It was tied to a neighbour at least as heavy as itself. That neighbour is not to its right, where everything up to and including our bell is lighter than the wall. So it is to its left, and it becomes the new wall, no lighter than the old. Walls are only ever replaced by walls that weigh as much or more. So the lowest price for each bell can be read off the original row, before anything is moved.

**That it can be done.** Lower the bells from the lightest to the heaviest. When it is a bell's turn, everything lighter is gone, so its neighbours are its two walls, the original ones, and it takes the cheaper of them. Every bell gets its lowest price at the same time.

*Equal weights* need a word. When two equal bells are tied together, it makes no difference which of them goes, for the row left behind looks the same. So say that it is always the one on the left. Then ties are settled, "lightest first" means "leftmost first among equals", and the argument stands: a left wall is heavier, and a right wall is at least as heavy.

So the cost is the sum, over all bells but the last, of the lighter wall. Previous greater and next greater, both in one pass: a bell is popped by its right wall, and its left wall is then on top.

| Bell | Popped: walls and price | Hanging afterwards | Cost |
| --- | --- | --- | --- |
| 6 | | 6 | 0 |
| 2 | | 6, 2 | 0 |
| 4 | 2: walls 6 and 4, pays 4 | 6, 4 | 4 |
| 9 | 4: walls 6 and 9, pays 6; 6: wall 9, pays 9 | 9 | 19 |
| 3 | | 9, 3 | 19 |
| 7 | 3: walls 9 and 7, pays 7 | 9, 7 | 26 |
| 5 | | 9, 7, 5 | 26 |
| end | 5: wall 7, pays 7; 7: wall 9, pays 9 | 9 | 42 |

![Seven bells in a row; an arrow leads from each bell to the wall it is tied to, with the price](07-bell-walls.svg)
<p align="center">Figure 16: Every bell but the heaviest is tied to the lighter of its two walls; the seven bells need six braces, for 42 in all</p>

### Python
```python
def bell_hire(bells):
    cost = 0
    hanging = []                           # weights fall from bottom to top
    for bell in bells:
        while hanging and hanging[-1] <= bell:
            hanging.pop()
            cost += min(bell, hanging[-1]) if hanging else bell
        hanging.append(bell)
    return cost + sum(hanging[:-1])
```

### JavaScript
```javascript
function bellHire(bells) {
  let cost = 0;
  const hanging = []; // weights fall from bottom to top
  for (const bell of bells) {
    while (hanging.length && hanging[hanging.length - 1] <= bell) {
      hanging.pop();
      cost += hanging.length ? Math.min(bell, hanging[hanging.length - 1]) : bell;
    }
    hanging.push(bell);
  }
  for (let i = 0; i < hanging.length - 1; i++) cost += hanging[i];
  return cost;
}
```

At the end the hanging bells get lighter from left to right, and none has a right wall. Each is lowered against the one before it, from the right, so the cost is the sum of all but the last.

**Complexity.** $O(n)$ time and space.

**Edge cases.** One bell, or none, costs nothing. If all weigh the same, each of the $n - 1$ lowered costs that weight. A row that only gets heavier never leaves more than one bell on the stack.

**Follow-up: tell the crew what to do.** The cost alone does not lower a bell. Must the crew be given the list sorted by weight? No: the order in which the program pops the bells is a valid plan too. When a bell is popped, everything between it and the bell beneath it on the stack is already down, and so is everything between it and the newcomer. Its neighbours at that moment are its two walls, which is all the argument needs. For the example the crew lowers 2, 4, 6, 3, 5 and 7, and works its way along the tower in place of running back and forth.

**What to take from it.** A question about the best order usually suggests a table or a search. Before you build one, ask what each item must pay *in any order*, and whether some order lets everyone pay just that. The courses of the dry-stone wall in Chapter 4 were counted by the same kind of argument. When the bound and the plan meet, the order is no longer a choice, and one pass will do.

## From the call stack to your own

A removals firm packs boxes inside boxes. A box is written as a list of its contents: numbers are the weights of loose items in kilograms, and lists are further boxes. The cardboard weighs next to nothing, but a box whose contents weigh more than `limit` needs a strap, and the strap adds 1 kilogram. What does the whole load weigh?

With a limit of 5, take `[[4, [3, 2]], [6], 1]`. The innermost box holds 5 and needs no strap. The box around it holds 4 + 5 = 9 and weighs 10 with its strap. The box with the 6 weighs 7. The outer box holds 10 + 7 + 1 = 18 and weighs 19.

The recursive program is five lines long and plainly right. It has one weakness. On the laptop used for this chapter it failed on 1,000 boxes inside one another in Python 3.14, and on 4,274 in Node 22, because each open box occupies a frame of the call stack, and that stack has a limit. Nobody nests real boxes that deep. A file sent by a stranger may.

Any recursion can be turned into a loop with a stack of your own, and it need not be a puzzle. Ask four questions.

1. *What must a call remember while it waits for another call?* Here: which box it is weighing, how far it has got, and the total so far. Those three things are a frame.
2. *What is a call?* Pushing a new frame.
3. *What is a return?* Popping a frame and handing its result to the frame below. A variable, `returned`, carries it there.
4. *What does the loop do?* It looks at the top frame and continues where that frame left off: take in a result if there is one, finish if nothing is left, and otherwise deal with the next item.

### Python
```python
def packed_weight(box, limit):
    total = 0
    for item in box:
        total += packed_weight(item, limit) if isinstance(item, list) else item
    return total + 1 if total > limit else total


def packed_weight_deep(box, limit):
    frames, returned = [[box, 0, 0]], None  # each frame: box, next item, total so far
    while frames:
        frame = frames[-1]
        if returned is not None:
            frame[2] += returned
            returned = None
        if frame[1] == len(frame[0]):
            frames.pop()
            returned = frame[2] + 1 if frame[2] > limit else frame[2]
            continue
        item = frame[0][frame[1]]
        frame[1] += 1
        if isinstance(item, list):
            frames.append([item, 0, 0])
        else:
            frame[2] += item
    return returned
```

### JavaScript
```javascript
function packedWeight(box, limit) {
  let total = 0;
  for (const item of box) total += Array.isArray(item) ? packedWeight(item, limit) : item;
  return total > limit ? total + 1 : total;
}

function packedWeightDeep(box, limit) {
  const frames = [{ box, next: 0, total: 0 }];
  let returned = null;
  while (frames.length) {
    const frame = frames[frames.length - 1];
    if (returned !== null) {
      frame.total += returned;
      returned = null;
    }
    if (frame.next === frame.box.length) {
      frames.pop();
      returned = frame.total > limit ? frame.total + 1 : frame.total;
      continue;
    }
    const item = frame.box[frame.next++];
    if (Array.isArray(item)) frames.push({ box: item, next: 0, total: 0 });
    else frame.total += item;
  }
  return returned;
}
```

The second version weighed a single item inside 100,000 boxes in about 60 milliseconds. Its stack lives in ordinary memory, and the only limit is how much of that there is.

The position in the frame is what makes this work, and it is the part people forget. A call that is resumed must know where it was. Programs that push only the *box* and not the position end up starting it again from its first item.

**When it can be simpler.** If nothing remains to be done after a call returns, no frame has to be resumed. To list all loose items, for instance, a stack of things still to look at is enough: pop one; if it is a box, push its contents, and otherwise report it. The items then come out in a different order, since the last thing pushed is looked at first. Push the contents in reverse if the order matters. The searches in Chapter 11, Graphs, are of this simple kind. The strap makes our problem different, since it can be decided only after everything inside has been weighed.

**When to leave it alone.** The recursive version is easier to read and to check. If the depth is known to be small, as for a balanced tree of a million entries with its twenty levels, keep it. In an interview, write the recursion, name the depth at which it fails, and offer the conversion.

## Counting the steps

How much does the stack save? The usual answer compares $n^2/2$ with $2n$. That is the worst case, and it is only part of the truth. `wait_work` runs both solutions of Problem 3 and counts how many prices the slow one looks at and how many comparisons the stack makes. It also reports the greatest height of the stack and the largest number of days popped by a single price.

### Python
```python
def wait_work(prices):
    looks = 0
    for day, price in enumerate(prices):
        for later in range(day + 1, len(prices)):
            looks += 1
            if prices[later] < price:
                break
    tests = tallest = longest_clear = 0
    waiting = []
    for price in prices:
        cleared = 0
        while waiting:
            tests += 1
            if waiting[-1] <= price:
                break
            waiting.pop()
            cleared += 1
        waiting.append(price)
        tallest = max(tallest, len(waiting))
        longest_clear = max(longest_clear, cleared)
    return looks, tests, tallest, longest_clear
```

### JavaScript
```javascript
function waitWork(prices) {
  let looks = 0;
  prices.forEach((price, day) => {
    for (let later = day + 1; later < prices.length; later++) {
      looks++;
      if (prices[later] < price) break;
    }
  });
  let tests = 0;
  let tallest = 0;
  let longestClear = 0;
  const waiting = [];
  for (const price of prices) {
    let cleared = 0;
    while (waiting.length) {
      tests++;
      if (waiting[waiting.length - 1] <= price) break;
      waiting.pop();
      cleared++;
    }
    waiting.push(price);
    tallest = Math.max(tallest, waiting.length);
    longestClear = Math.max(longestClear, cleared);
  }
  return [looks, tests, tallest, longestClear];
}
```

Three kinds of made-up price lists went in: prices that rise every day, prices that move up or down by 1 each day at random, and the numbers from 0 to $n - 1$ in random order. For the two random kinds the table shows averages over 20 lists, or 10 for the longest.

| Days | Rising: looks | Random steps: looks | Shuffled: looks | Stack, shuffled: comparisons |
| --- | --- | --- | --- | --- |
| 100 | 4,950 | 1,050 | 434 | 190 |
| 1,000 | 499,500 | 32,748 | 6,640 | 1,984 |
| 10,000 | 49,995,000 | 1,059,320 | 86,348 | 19,980 |

![Four curves on logarithmic scales: looks for rising, random-step and shuffled prices, and the comparisons of the stack](07-wait-growth.svg)
<p align="center">Figure 17: Work of the scan on three kinds of prices, and of the stack; each step up the vertical axis is ten times more</p>

The surprise is in the shuffled column. On random numbers the "quadratic" scan looks at only about nine prices a day, and the stack still does nearly a quarter as much. The reason is short. The scan is still running after `d` looks only if today is the lowest of `d + 1` prices, and in a random order the chance of that is $1/(d+1)$. Add these up over all `d`, and the expected number of looks for each day is about $\ln n$, a little over 9 for 10,000 days.

So a benchmark on random numbers would tell you that the simple loop is good enough. It is, for random numbers. Prices, temperatures and queue lengths are not random numbers: they drift, and a long rise is the most ordinary thing in the world. On random steps the scan is already 54 times the stack's work at 10,000 days, and on a steady rise 5,000 times. If you measure a program whose cost depends on the *shape* of the data, measure it on the shape you will meet and on the worst one.

In seconds, on one laptop with Python 3.14, 10,000 rising prices took the scan about 1.8 seconds and the stack about a thousandth of a second. On 10,000 shuffled prices the figures were about 21 and 2 milliseconds.

**How high does the stack get?** On rising prices, all the way: 10,000 days, all waiting. On shuffled prices it averaged 20 at its highest, and on random steps 240. That matters for a device with little memory, like the noise monitor. Its stack is short on ordinary evenings and as long as the log on the one evening when the noise dies down minute by minute. If the memory is fixed, decide what to do when it is full. Dropping the *oldest* entry, at the bottom, is the least bad choice: only a reading louder than everything else on the stack will notice, and its streak can be shown as "at least".

**How long is the longest clear-out?** About 13 pops at once, on average, for 10,000 shuffled prices. The worst case is a rise of any length followed by a crash.

## Debugging clinic

Six programs. Five give wrong answers, and the smallest input that shows it is given with the diagnosis, so stop at the end of each listing and look for one yourself. The sixth is always right and has another fault.

### 1. The day that is not there

The cheaper-price program again, with the top of the stack in a variable.

```text
for today, price in enumerate(prices):
    top = waiting[-1] if waiting else None
    while top and prices[top] > price:
        waiting.pop()
        wait[top] = today - top
        top = waiting[-1] if waiting else None
    waiting.append(today)
```

Prices 2 and 1 give 0, 0. The right answer is 1, 0. Day 0 is on the stack, `top` is 0, and 0 counts as false in both languages. The loop stops as if the stack were empty. So day 0 never gets its answer, and worse: it stays at the bottom and hides nothing, so every other answer is right. In a list of 500 prices you would see one zero too many.

An empty stack and a position of 0 must not look alike. Ask `while waiting` or `waiting.length > 0`, or compare with `None` explicitly. The same trap waits for any stack of numbers that may include 0: totals, balances, heights.

### 2. Three minus two is minus one

```text
for token in tokens:
    if token is a number:
        values.append(token)
    else:
        left = values.pop()
        right = values.pop()
        values.append(left (token) right)
```

It passes `2 + 3`, `4 * 5` and `(1 + 2) * 3`, and it answers −1 for `3 - 2`. The operand pushed *last* is popped *first*, so the first pop gives the right-hand side. For addition and multiplication nobody can tell.

Whenever several things come off a stack, they come off in reverse. The test that finds it needs an operator that cares about its sides. It is a good habit to choose test inputs that way: not the friendliest ones, but the ones that would look different if the thing you are unsure of were wrong.

### 3. The banner that starts at its own column

```text
for i, h in enumerate(heights + [0]):
    while rising and heights[rising[-1]] > h:
        column = rising.pop()
        best = max(best, heights[column] * (i - column))
    rising.append(i)
```

On 3, 2 it answers 3, and the banner two high and two wide has 4. The width is measured from the popped column itself. But its banner may also stretch to the left, over taller columns that were popped before it. The 2 pushed the 3 off, and the space of the 3 now belongs to the 2.

The popped position says where a column *stands*. Where its rectangle *begins* is known only from the column that is underneath after the pop. The program is right on every row that never falls, such as 1, 2, 3, and on 2, 1, where the two answers happen to be equal. That is how it survives a first test.

### 4. The robot that vanished

```text
for robot in robots:
    if robot > 0:
        standing.append(robot)
        continue
    while standing and 0 < standing[-1] < -robot:
        standing.pop()
    if standing and standing[-1] == -robot:
        standing.pop()
    elif not standing:
        standing.append(robot)
```

Two robots, both walking left, −1 and −1. One is missing afterwards. The loop can end for four reasons: the stack is empty, or the top is an equal right-walker, or a heavier right-walker, or a *left*-walker. The program deals with the first two, and it treats the last like the third, as if the newcomer had been pushed off.

When a loop has several ways to end, write them down and say what each one means. The version in Problem 13 avoids the question by letting the newcomer carry its own fate: it is 0 if it has fallen, and otherwise it is pushed.

### 5. The second tide, once more

Problem 15, moving the logs one by one.

```text
while loosened and tides[loosened[-1]] < height:
    log = loosened.pop()
    gone[log] = night - log
while resting and tides[resting[-1]] < height:
    loosened.append(resting.pop())
resting.append(night)
```

Tides of 2, 1, 3, 2 should give 0, 2, 0, 0: the log at 1 is loosened by the 3 and carried off by the last 2. The program gives four zeros. The 3 loosens both logs. Popping takes the 1 first and then the 2, so the 2 ends up on top of the 1. The last tide looks at the top, finds a mark of 2, which it does not exceed, and stops. The log at 1 is underneath and is not seen.

Nothing crashes, and lists of three nights never show the fault. An `assert` placed after the second loop would show it at once: *the heights in `loosened` never rise from bottom to top*. For every monotonic stack, that one line is the cheapest test there is.

### 6. A stack made of text

The beads of exercise 2, with a string for the stack.

```text
kept = ""
for bead in beads:
    if kept.endswith(bead): kept = kept[:-1]
    else:                   kept = kept + bead
```

It is right for every input. But strings cannot be changed in Python or JavaScript, so in principle each step builds a new one, and for beads that never cancel the lengths add up to $n(n+1)/2$: 50 million characters for 10,000 beads. Some versions of both languages are clever enough to avoid part of the copying some of the time, which makes the slowness harder to find, since it comes and goes. Use a list, and join it once at the end. The same goes for a stack kept as a *slice*, `stack = stack[:-1]`, which copies the whole list for every pop.

### Common slips

- **Popping an empty stack.** Python raises an error. JavaScript returns `undefined` and carries on, so a missing check shows up later as a wrong answer instead of a crash.
- **Pushing values when you need positions.** If the answer is a distance, push the index and look the value up.
- **Getting ties wrong.** `>` and `>=` in the pop condition decide whether equal items answer each other. Settle what "lower" or "louder" means before writing the condition.
- **Forgetting the items left at the end.** After the loop, the stack still holds items with no answer. Either they keep a default, as in Problem 3, or a sentinel flushes them, as in Problem 6, or they are paid for in one line, as in Problem 19.
- **Writing `if` where the loop needs `while`.** One newcomer may settle many.
- **Using a counter for several kinds of bracket.** It accepts `([)]`.
- **Resetting the wrong state at a bracket.** In Problem 5, forgetting to reset the sign to plus after `(` lets the minus in front of the bracket leak inside, and `-(3 + 4)` comes out as −1 instead of −7.

### Checks that need no second program

A slow solution and short random lists are the best test. These relations need neither, and they hold for lists of any length.

| Do this | Then |
| --- | --- |
| Read a template backwards, with every bracket exchanged for its partner | `well_nested` gives the same answer |
| Reverse the heights, or the depths, or the bells | The banner, the sum over all trips and the cost of the braces stay the same |
| Reverse a row of robots and change every sign | The survivors are the old ones, reversed, with their signs changed |
| Put a whole formula in brackets | The same value |
| Add 5 to every price | The waits stay the same |
| Multiply every depth by 3 | The sum is multiplied by 3 |
| Put the same tide list twice in a row | Every wait in the first half that was not 0 stays the same |
| Add up all work minutes | The minutes during which the stack was not empty |

The second row catches program 3: it gives 3 for the heights 3, 2 and 4 for 2, 3, so one of them must be wrong. The third catches program 4: of two robots walking left it keeps one, and of their mirror images, 1 and 1, it keeps both. You do not need to know which answer is right to know that something is broken.

## Which pattern is it?

Twelve requests, first all together and then the answers. Decide for each one whether it wants a stack. If it does, say what the stack holds. If it does not, say which chapter you would open.

**A.** *For every tree in a row, a forester wants to know the nearest taller tree on either side.*

**B.** *A ferry loads cars at the stern and unloads them at the bow. Which car leaves next?*

**C.** *A cold store shows the lowest temperature of the last 24 readings, after every reading.*

**D.** *For each day, how many of the later days, all of them, sold fewer ice creams?*

**E.** *A knitting app must take back the last change, any number of times, and put it back again if asked.*

**F.** *What is the largest gain from buying a share certificate on one day and selling it on a later one?*

**G.** *Someone is lost in a maze drawn on squared paper. Find the shortest way out.*

**H.** *A report has sections inside sections, marked by a line at the start and a line at the end of each. How many words does each section contain, not counting its sub-sections?*

**I.** *Put brackets into 3 − 5 × 2 − 8, so that the result is as large as possible.*

**J.** *For each of 100,000 water levels, find the first day on which the river reached that level or more.*

**K.** *A workshop takes the most urgent repair next, whenever it came in.*

**L.** *A row of fence boards of different heights will be trimmed so that a single rectangular advert fits across some of them. How large can the advert be?*

Now the answers.

**A** is a stack, twice over: previous greater and next greater. One pass gives both, as in Problem 19. The words "for every" and "nearest" together are the strongest signal there is for the waiting family.

**B** is a queue. The first car on is the first car off. The two ends give it away. A stack would be a ferry with only one ramp.

**C** is the queue of candidates from Chapter 2, Sliding Windows. It throws out beaten readings like a monotonic stack, but readings also grow too old, and those leave at the *other* end. A stack cannot remove from the bottom.

**D** looks like Problem 3 and is not. A stack finds the *first* later day with fewer sales and then lets go of the day. To count them all, each day would have to stay. Count instead with a Fenwick tree from Chapter 4, entering the days from the last to the first, or count while merging sorted halves; either takes $O(n \log n)$. "First" and "how many" are different questions, and only the first one lets you forget.

**E** is two stacks. Every change goes on the first. Undo moves the top of the first to the second, redo moves it back, and a new change empties the second. The matching is so close that no thinking is needed, only a decision about what one "change" is.

**F** needs one variable. Walk through the days, remember the lowest price so far, and compare. The question wants one number for the whole list and not an answer for each day, so there is nobody who has to wait.

**G** is breadth-first search with a queue, Chapter 11, Graphs. With a stack in place of the queue you also get out of the maze, by whatever way you happen to try first. The word "shortest" rules it out.

**H** is Problem 7 with words in place of minutes. The stack holds the open sections, and each word is charged to the top one.

**I** is a table over ranges, Chapter 13. It has brackets in it, and that is the trap. In the matching family the brackets are the *input*. Here they are the output, and the question is where to split.

**J** needs no stack, although it says "first day on which". The levels come from outside the list, so nobody in the list is waiting. Note the highest level reached up to each day. That list never falls, so binary search, Chapter 6, finds the first day for each question.

**K** is a heap, Chapter 8. The order is by urgency and not by arrival. If the most recent job always came first, it would be a stack, and the customers would complain.

**L** is Problem 6 in other clothes: the advert is limited by the lowest board under it. If the boards may be *rearranged* first, sort them, and the best rectangle is found by one loop over the sorted heights. One clause about order decides everything.

Three questions separate most of these. Does each item need its own answer, or is one answer wanted for all? Does the answer lie with the *nearest* item that meets a condition, or with all of them, or with the best? And when an item has been beaten, may it be forgotten for good? A stack needs a yes to the last one.

## Explaining it in an interview

Start by naming the family: "Each closing bracket must match the most recent unmatched opening, so I'll keep the open ones on a stack," or "Each day waits for the first cheaper day after it, and the waiting days form a stack."

Then state the invariant in one sentence: "The stack holds the days still waiting, and their prices never fall from bottom to top." The pop condition follows from it. Next, give the complexity and its reason: "There's a while loop inside the for loop, but each day is pushed once and popped at most once, so it's $O(n)$ in total." Interviewers often probe this point.

Finally, trace a short example aloud, including one tie and one case where several items pop at once, and say what happens to the items still on the stack at the end.

### Follow-up questions

**Can you check the brackets with $O(1)$ memory?** With a single kind of bracket, yes: a counter is enough. With several kinds, not in general. After reading $d$ openings, the checker must remember which of $3^d$ possible orders it has seen, because each needs a different sequence of closings. That takes memory that grows with $d$.

**Your loop inside a loop is linear in total. Can a single step still be slow?** Yes. One loud reading may pop everything. The promise is about the sum of all steps. If each step must be fast, say so and look for a structure with that guarantee; for the noise monitor, a binary search over the stack finds the place in $O(\log n)$, as exercise 14 shows.

**Could you do without the stack and use the answers already found?** Often. For "days until cheaper", go from the last day to the first, and hop: look at the next day; if it is not cheaper, jump to *its* next cheaper day, and so on. The array of answers contains the stack as a chain of jumps. It is the same amount of work, and it saves the separate list.

**What if the items arrive on several machines?** Matching can be split. Each machine reduces its part of a bracket text to what it cannot match, some closings followed by some openings, and the reduced parts are joined in order. The same holds for robots on a beam, whose survivors have the same shape. For the waiting family, each part reports the items still waiting, and a later part answers them.

**When would you refuse to use a stack?** When the statement does not promise the nesting, or when an item that has been beaten may be needed again.

**How would you add `*` and `/` to the cash-box formula?** Keep a stack of *terms* instead of a single total. A number after `+` is pushed as it is, and after `-` it is pushed negated. After `*` or `/`, pop the last term, combine it with the new number and push the result. At the end, add up the stack. This works because multiplication binds tighter, so it only ever touches the most recent term. Brackets still save and restore the whole stack of terms, or are handled by a recursive call. With only two levels of strength this is shorter than Problem 11. As soon as powers or further operators are wanted, the two-program solution there is easier to extend.

## Two mock interviews

Both conversations are invented. The remarks in italics are the interviewer's private notes.

### The first: a spell of training

**Interviewer:** A rowing crew writes down how many kilometres it covers each day. The coach rates a spell of consecutive days by its *shortest* day times its *total* distance, because she values steadiness as well as volume. What is the highest rating of any spell?

**Candidate:** Can a day be 0? And is a single day a spell?

**Interviewer:** Yes to both.

**Candidate:** So a rest day inside a spell makes its rating 0, and a single day of 6 rates 6 times 6, 36. Let me take an example: 3, 1, 6, 4, 5, 2. The whole list has a shortest day of 1 and a total of 21, so 21. The days 6, 4, 5 have 4 times 15, which is 60. With the 2 as well it is 2 times 17, 34. I think 60 is the best.

*Two short questions, and the zero was noticed at once. The example was used to test the definition, including a spell that is too long.*

**Candidate:** The slow way is every pair of a first and a last day, with a running minimum and a running total. That is $O(n^2)$. How long is the list?

**Interviewer:** Say a hundred thousand days, from many crews joined together.

**Candidate:** Then five billion pairs, too slow in Python. Let me think about what makes a spell good. My first thought is to start from the longest day and grow towards the larger neighbour. I don't trust it. I'd have to prove that the best spell contains the longest day. A day of 7 between two rest days, next to 5, 5, 5, 5: the 7 alone rates 49 and the fives rate 5 times 20, 100. So no.

*A tempting idea was named, doubted and killed with a counterexample within half a minute. That is what I want to see before any code.*

**Candidate:** Turn it round, then. Fix which day is the *shortest* of the spell. Then the factor is fixed, and I want the total as large as possible. Days are never negative, so I should extend the spell in both directions as long as no day is shorter than mine. So for every day I need the nearest shorter day on the left and on the right. That is a stack that keeps distances rising. And the total between two positions I can read from running totals.

**Interviewer:** Why is it enough to look at one spell for each day?

**Candidate:** The best spell has a shortest day. For that day, the widest spell with nothing shorter in it contains the best one, has the same shortest day, and has at least the same total. So the best rating is among my `n` candidates.

*A clean argument in three sentences. Note that it uses "never negative", which was mentioned aloud.*

**Interviewer:** Go ahead and write it.

### Python
```python
def best_spell_rating(distances):
    totals = [0]
    for distance in distances:
        totals.append(totals[-1] + distance)
    best, waiting = 0, []
    for day in range(len(distances) + 1):
        while waiting and (day == len(distances) or distances[waiting[-1]] > distances[day]):
            shortest = distances[waiting.pop()]
            first = waiting[-1] + 1 if waiting else 0
            best = max(best, shortest * (totals[day] - totals[first]))
        waiting.append(day)
    return best
```

### JavaScript
```javascript
function bestSpellRating(distances) {
  const totals = [0];
  for (const distance of distances) totals.push(totals[totals.length - 1] + distance);
  let best = 0;
  const waiting = [];
  for (let day = 0; day <= distances.length; day++) {
    while (waiting.length
        && (day === distances.length || distances[waiting[waiting.length - 1]] > distances[day])) {
      const shortest = distances[waiting.pop()];
      const first = waiting.length ? waiting[waiting.length - 1] + 1 : 0;
      best = Math.max(best, shortest * (totals[day] - totals[first]));
    }
    waiting.push(day);
  }
  return best;
}
```

**Candidate:** `totals[k]` is the distance of the first `k` days. I run one step past the end to pop whatever is left. When a day is popped, `day` is the first shorter day on its right, and the new top is the one on its left, or there is none. The spell runs from just after that one up to, but not including, `day`.

Let me trace the part that matters. After day 3, with 4 kilometres, the stack holds the 1 and the 4: the 3 was popped by the 1, and the 6 was popped by the 4 and rated 36. The 5 goes on top. Then the 2 arrives. It pops the 5: the spell is day 4 only, 25. It pops the 4: underneath is the 1, at position 1, so the spell starts at day 2, and `totals[5] - totals[2]` is 19 minus 4, 15. Times 4 is 60. At the end, the 2 and the 1 are popped, for 34 and 21. The best is 60.

*The trace was chosen to show the one step that is easy to get wrong, the left edge.*

**Interviewer:** What about two equal days?

**Candidate:** I pop only on strictly longer days, so equal days are stacked. The upper one gets a spell that is too narrow, since it stops at its equal. The lower one is popped later by the same shorter day and gets the full width. For a maximum that's fine. If you asked for the *sum* over all spells I would have to be careful to count each only once.

**Interviewer:** And if distances could be negative? Suppose it is a gain or loss in height.

**Candidate:** Then two things break. Extending may lower the total. And if the shortest day is negative, I would want the total to be as *small* as possible, because the product of two negatives is positive. For a fixed day the spell would have to reach between its walls in the best way, which is a range question over running totals: the largest or smallest total to the right of the day minus the smallest or largest to its left. That can be done with a table for range minima in $O(n \log n)$. I wouldn't start writing it without asking whether you really need it.

*Exactly right, and the candidate knew where the old argument had used the condition.*

**Interviewer:** We don't. How large can the numbers get?

**Candidate:** A hundred thousand days of, say, up to 100 kilometres gives a total of ten million, times 100 is a billion. No trouble. If you stored metres, both factors would grow by a thousand, and $10^{15}$ is still below $2^{53}$, about nine times that. In millimetres JavaScript would round. Python would not care.

*Finished with time to spare, and every step was explained before it was taken. Strong yes.*

### The second: the smudged cue sheet

**Interviewer:** A theatre has a cue sheet for its spare lamps. A `+` means that a lamp is switched on, a `-` that one is switched off. The lamps are all alike. The sheet got wet, and some marks are smudges, written `?`. A smudge may have been a plus, a minus, or just a stain. Could the sheet be right? That is, can you read the smudges so that no lamp is switched off when none is lit, and at the end all are dark?

**Candidate:** So it's bracket matching with one kind of bracket and a joker. With one kind I don't need a stack, I can count. If I have more pluses than minuses, I need that many smudges to make up the difference, and the other way round. So I count the three marks, and the answer is yes if the difference is at most the number of smudges.

*Fast, and partly right: one kind, so counting may do. But the order of the marks has gone missing. A small case will show it.*

**Interviewer:** What does it say about `-+`?

**Candidate:** Difference 0, so yes. And that is wrong, a lamp is switched off before any is lit. OK. I need to check on the way as well. I'll keep `lit` and `smudged`. For a minus, take a lit lamp if there is one, otherwise use up a smudge as a plus, otherwise fail. At the end, the lamps still lit must be covered by the smudges left over.

```text
for cue in sheet:
    if cue is "+":      lit += 1
    elif cue is "?":    smudged += 1
    elif lit > 0:       lit -= 1
    elif smudged > 0:   smudged -= 1
    else:               return no
return lit <= smudged
```

**Interviewer:** Try two marks, a smudge and then a plus.

**Candidate:** `?+`. One smudge, one lit. At the end 1 is at most 1, so yes. The plus needs a minus after it, and the smudge is *before* it. So the answer should be no. Hmm.

*The same kind of hole as before: the order. I'd like to see whether the candidate patches again or steps back.*

**Candidate:** I could count only the smudges since the last plus. No, wait. I have now fixed the same mistake twice, so let me find out what I am throwing away. A count tells me how many lamps are lit, and not *when* they were lit. At the end I need to know, for each lamp still lit, whether a smudge comes after it. So I need the positions. Two stacks: the positions of the pluses without a partner, and the positions of the unused smudges.

*That is the turn. "What am I throwing away" is the right question, and it was the candidate's own.*

**Interviewer:** Go on. When a minus comes, which partner do you give it?

**Candidate:** If there are lit lamps, I use one of those and not a smudge. A plus *must* find a partner, while a smudge may stay a stain, so I spend the needy one first. Which lamp? The latest, I think. The lamps that remain should have as many smudges after them as possible, and earlier lamps have more marks after them.

**Interviewer:** And if there are only smudges?

**Candidate:** Then it doesn't matter which one I use. No lamp is waiting now, and lamps lit in future come after all of these smudges, so none of them could ever switch off a lamp. Any one will do.

At the end, I take the latest remaining plus and the latest remaining smudge. If the smudge comes after the plus, they are partners, and I go on. If it doesn't, then no smudge comes after that plus, and the answer is no. If I run out of pluses, yes.

### Python
```python
def cues_may_match(sheet):
    lit, smudged = [], []                  # positions still unmatched
    for i, cue in enumerate(sheet):
        if cue == "+":
            lit.append(i)
        elif cue == "?":
            smudged.append(i)
        elif lit:
            lit.pop()
        elif smudged:
            smudged.pop()
        else:
            return False
    while lit and smudged and lit[-1] < smudged[-1]:
        lit.pop()
        smudged.pop()
    return not lit
```

### JavaScript
```javascript
function cuesMayMatch(sheet) {
  const lit = []; // positions still unmatched
  const smudged = [];
  for (let i = 0; i < sheet.length; i++) {
    if (sheet[i] === "+") lit.push(i);
    else if (sheet[i] === "?") smudged.push(i);
    else if (lit.length) lit.pop();
    else if (smudged.length) smudged.pop();
    else return false;
  }
  while (lit.length && smudged.length && lit[lit.length - 1] < smudged[smudged.length - 1]) {
    lit.pop();
    smudged.pop();
  }
  return lit.length === 0;
}
```

**Candidate:** Now the cases that broke me. `-+`: the minus finds nothing, no. `?+`: lit holds 1, smudged holds 0, and 1 is not less than 0, so the plus stays, no. `+?` is yes. And `+?-?`: the minus takes the plus at 0, and both smudges stay as stains, yes.

*Went back to the failing inputs first, and without being told to.*

**Interviewer:** Good. That uses memory that grows with the sheet. Can you do it with a fixed amount?

**Candidate:** With counting I lost the order because I kept one number, as if I knew how many lamps were lit. I don't know it; it depends on how the smudges are read. But I could keep all the numbers that are *possible*. After a plus, all of them go up by one. After a minus, down by one, and those below 0 are struck out. After a smudge, each can go up, down or stay. The possible numbers always form an unbroken range, so its two ends are enough.

**Interviewer:** Why unbroken?

**Candidate:** It starts as just 0. Plus and minus shift the range, and cutting off the part below 0 leaves a range. A smudge turns the range from `a` to `b` into `a - 1` to `b + 1`, cut off at 0. Unbroken again. The sheet can be right if 0 is possible at the end, that is, if the lower end is 0.

### Python
```python
def cues_in_range(sheet):
    fewest = most = 0                      # lamps that may be lit now
    for cue in sheet:
        fewest += 1 if cue == "+" else -1
        most += -1 if cue == "-" else 1
        if most < 0:
            return False
        fewest = max(fewest, 0)
    return fewest == 0
```

### JavaScript
```javascript
function cuesInRange(sheet) {
  let fewest = 0; // lamps that may be lit now
  let most = 0;
  for (const cue of sheet) {
    fewest += cue === "+" ? 1 : -1;
    most += cue === "-" ? -1 : 1;
    if (most < 0) return false;
    fewest = Math.max(fewest, 0);
  }
  return fewest === 0;
}
```

**Candidate:** When `most` falls below 0, no reading is left, and I stop. When only `fewest` does, I raise it to 0, because those readings are struck out.

**Interviewer:** Suppose stains are ruled out, and every smudge is a plus or a minus.

**Candidate:** Then a smudge can't leave the number as it is. The possible numbers go up in steps of two: all even or all odd. I would still keep the ends, but if the lower end falls to −1, the next possible number is 1 and not 0. And the final test is again whether the lower end is 0.

*Correct, and it is a trap: raising to 0 would be wrong there.*

**Interviewer:** We have two minutes. What would you do differently?

**Candidate:** Try the two-mark sheets before writing any code. There are nine of them. Both of my mistakes were in there.

*A poor first ten minutes and a very good last twenty. The recovery counts for a lot: the candidate found out, without help, what the two mistakes had in common. My note says "yes, with a remark about haste".*

## Notes on Python and JavaScript

**The top of an empty stack.** `s[-1]` on an empty list raises an `IndexError` in Python. JavaScript has `s.at(-1)` as well as `s[s.length - 1]`, and both return `undefined` for an empty array. Any comparison between `undefined` and a number is false, so a loop such as `while (values.at(-1) > x)` stops by itself. That is convenient and easily misread. This chapter writes the length test out.

**A cut of length zero.** To remove the last `k` entries, Python programmers write `kept[:-k]`. With `k = 0` that is `kept[:0]`, the empty list, because −0 is 0. JavaScript's `kept.splice(-k)` has the same fault: with `k = 0` it removes everything. Write `kept[:len(kept) - k]`, or test for 0 first, as exercise 4 does.

**What `pop` gives back.** In both languages `pop` returns the item it removes. For a stack of pairs you can unpack in the same line: `outer, before = saved.pop()`, or `const [outer, before] = saved.pop()`. In JavaScript the second form throws a `TypeError` on an empty array, since `undefined` cannot be unpacked. So it is loud where a plain `pop()` is silent.

**Removing a group.** `del resting[lifted:]` cuts the end off a Python list. In JavaScript, `resting.splice(lifted)` does it and returns the group in its old order, which is what Problem 15 needs. Setting `resting.length = lifted` is shorter still and returns nothing.

**Which class to use.** A `list` or an `Array` is the right stack in both languages. Python's `queue.LifoQueue` also hands back the latest item first, but it is made for passing work between threads and takes a lock for every step. A `collections.deque` works too and has no advantage as long as you use only one end.

**Positions in text.** Python counts characters by code point, and JavaScript by 16-bit units. An emoji in a template is one position in Python and two in JavaScript, so a report such as "position 24" from exercise 6 may differ between the two. Walking with `for (const ch of text)` visits whole characters but gives no positions.

**Depth in the tools themselves.** The language's own readers use stacks as well, and some have limits. Python 3.14 refuses source code with more than 200 nested brackets and says so. Its `json.loads` read 100,000 nested arrays on one laptop and raised a `RecursionError` at 500,000. Node 22's `JSON.parse` read a million, while an `eval` of 3,000 nested brackets overflowed the stack. If your program accepts nested input from outside, decide on the greatest depth yourself and refuse the rest with a clear message.

## Try it

Seventeen problems. The first six need only Problems 1 to 6.

**1. The next higher price.** For each day, how long until the price is *higher*?

*Hint:* flip one comparison.

*Solution:* pop while `prices[waiting[-1]] < price`. The stack now holds prices that never rise from bottom to top. With prices `[7, 9, 8, 4]`, the answer is `[1, 0, 0, 0]`.

**2. Beads that vanish.** A puzzle toy threads coloured beads on a wire. When two neighbouring beads share a colour, both vanish and the beads either side slide together, which may make a new pair vanish. What is left of `gbrrbyyrg`? And in a harder version, where exactly *three* touching beads of one colour vanish, what is left of `abbbaac`?

*Hint:* a new bead can only touch the last survivor, which is the top of a stack.

*Solution:* for pairs, pop when the new bead matches the top and push otherwise. `gbrrbyyrg` leaves `grg`: the `r` pair goes, the `b` beads then touch and go, and so do the `y` beads. The order of vanishing never changes the result, so left to right is as good as any. For threes, or any other number, push pairs of a colour and a run length; a matching bead adds one to the top's count, and the pair is popped when it reaches the number. In `abbbaac`, the `b` beads vanish, the `a` before them joins the two after, those three vanish, and `c` is left. Both are $O(n)$.

### Python
```python
def beads_after(beads, group):
    runs = []                              # pairs: [colour, how many touch]
    for colour in beads:
        if runs and runs[-1][0] == colour:
            runs[-1][1] += 1
        else:
            runs.append([colour, 1])
        if runs[-1][1] == group:
            runs.pop()
    return "".join(colour * count for colour, count in runs)
```

### JavaScript
```javascript
function beadsAfter(beads, group) {
  const runs = []; // pairs: [colour, how many touch]
  for (const colour of beads) {
    if (runs.length && runs[runs.length - 1][0] === colour) runs[runs.length - 1][1]++;
    else runs.push([colour, 1]);
    if (runs[runs.length - 1][1] === group) runs.pop();
  }
  return runs.map(([colour, count]) => colour.repeat(count)).join("");
}
```

**3. Unpacking repeats.** A knitting pattern writes repeats as `3[ab2[c]]`, meaning the text inside the brackets is repeated 3 times. Expand it.

*Hint:* this is Problem 5 with strings instead of numbers.

*Solution:* at each `[`, push the text so far and the count read just before it, and start an empty text. At each `]`, pop them; the new text is the saved text plus the current text repeated. `3[ab2[c]]` becomes `abccabccabcc`, and `2[x]y3[z]` becomes `xxyzzz`. The version below keeps texts as lists of pieces, for the reason given in program 6 of the clinic. The result can be enormous for a short pattern: ten nested repeats of 9 give more than three thousand million stitches, so check the length before you expand anything from outside. It also trusts its input: `2[a` comes out as `a`, and an unmatched `]` stops the program with whatever error the empty stack gives.

### Python
```python
def unpack_pattern(pattern):
    saved, stitches, count = [], [], 0
    for mark in pattern:
        if "0" <= mark <= "9":
            count = count * 10 + int(mark)
        elif mark == "[":
            saved.append((stitches, count))
            stitches, count = [], 0
        elif mark == "]":
            inner = stitches
            stitches, times = saved.pop()
            stitches.append("".join(inner) * times)
        else:
            stitches.append(mark)
    return "".join(stitches)
```

### JavaScript
```javascript
function unpackPattern(pattern) {
  const saved = [];
  let stitches = [];
  let count = 0;
  for (const mark of pattern) {
    if (mark >= "0" && mark <= "9") {
      count = count * 10 + Number(mark);
    } else if (mark === "[") {
      saved.push([stitches, count]);
      stitches = [];
      count = 0;
    } else if (mark === "]") {
      const inner = stitches;
      const [outer, times] = saved.pop();
      stitches = outer;
      stitches.push(inner.join("").repeat(times));
    } else {
      stitches.push(mark);
    }
  }
  return stitches.join("");
}
```

**4. A shorter reference code.** A booking reference `4192719` may be shortened by deleting exactly 3 digits, keeping the others in order. Which code is the smallest number?

*Hint:* a smaller digit earlier always beats anything later, so remove a larger digit before it while you can.

*Solution:* for each digit, while deletions remain and the top of the stack is larger than it, pop. Then push. If deletions remain at the end, remove digits from the end, and strip leading zeros, keeping `"0"` if nothing is left. For `4192719`, the 1 removes the 4, the 2 removes the 9 and the second 1 removes the 7, leaving `1219`. Every digit is pushed and popped at most once: $O(n)$.

### Python
```python
def shorter_code(code, drop):
    kept = []
    for digit in code:
        while drop and kept and kept[-1] > digit:
            kept.pop()
            drop -= 1
        kept.append(digit)
    if drop:
        kept = kept[:-drop]
    return "".join(kept).lstrip("0") or "0"
```

### JavaScript
```javascript
function shorterCode(code, drop) {
  const kept = [];
  for (const digit of code) {
    while (drop > 0 && kept.length && kept[kept.length - 1] > digit) {
      kept.pop();
      drop--;
    }
    kept.push(digit);
  }
  if (drop > 0) kept.splice(Math.max(0, kept.length - drop));
  return kept.join("").replace(/^0+/, "") || "0";
}
```

**5. The biggest block of free seats.** A theatre's seating plan is a grid of 1s for free seats and 0s for sold ones. Find the largest rectangle of free seats.

*Hint:* each row is the floor of a row of containers.

*Solution:* for each row, set `height[c]` to the number of free seats in a row going up from this row in column `c`, or 0 if this seat is sold. Run `largest_banner` on those heights and keep the best. Each row costs $O(\text{columns})$, so the whole plan is $O(\text{rows} \times \text{columns})$.

**6. Which mark is to blame?** The editor of Problem 1's templates does not want to hear "not well nested". It wants a position and a reason.

*Hint:* the stack needs one more thing in each entry.

*Solution:* push the position together with the mark. There are three faults, the three of Problem 1, and each has a natural place to point to: a closing that closes nothing, at the closing; a closing that meets the wrong partner, at the closing, naming the opening and where it stands; an opening that is never closed, at the opening. For the last, several may be left. The function reports the innermost, the one on top, since its missing partner is the first that the text lacked. For the template `Total: {price (incl. VAT}` it returns position 24 and "} meets the ( from position 14".

### Python
```python
def first_fault(text):
    opened = []                            # pairs: (position, mark)
    for i, mark in enumerate(text):
        if mark in "([{":
            opened.append((i, mark))
        elif mark in PARTNER:
            if not opened:
                return i, f"{mark} closes nothing"
            start, opening = opened.pop()
            if opening != PARTNER[mark]:
                return i, f"{mark} meets the {opening} from position {start}"
    if opened:
        start, opening = opened[-1]
        return start, f"{opening} is never closed"
    return None
```

### JavaScript
```javascript
function firstFault(text) {
  const partner = { ")": "(", "]": "[", "}": "{" };
  const opened = []; // pairs: [position, mark]
  for (let i = 0; i < text.length; i++) {
    const mark = text[i];
    if ("([{".includes(mark)) {
      opened.push([i, mark]);
    } else if (")]}".includes(mark)) {
      if (opened.length === 0) return [i, `${mark} closes nothing`];
      const [start, opening] = opened.pop();
      if (opening !== partner[mark]) return [i, `${mark} meets the ${opening} from position ${start}`];
    }
  }
  if (opened.length === 0) return null;
  const [start, opening] = opened[opened.length - 1];
  return [start, `${opening} is never closed`];
}
```

**7. Going round in a circle.** A rota of shift lengths repeats every week. For each shift, how many shifts later does the next *longer* one come, wrapping round into the following week? For `[8, 6, 4, 7]` it is 0, 2, 1, 1.

*Hint:* let the week happen twice.

*Solution:* walk through the list twice, using `step % n` as the position, and push only during the first lap. The second lap answers those still waiting from the first. The longest shift never gets an answer and keeps its 0. The work is still $O(n)$: `n` pushes, at most `n` pops, and $2n$ steps.

### Python
```python
def next_longer_shift(shifts):
    n = len(shifts)
    wait = [0] * n
    waiting = []
    for step in range(2 * n):
        length = shifts[step % n]
        while waiting and shifts[waiting[-1]] < length:
            shift = waiting.pop()
            wait[shift] = step - shift
        if step < n:
            waiting.append(step)
    return wait
```

### JavaScript
```javascript
function nextLongerShift(shifts) {
  const n = shifts.length;
  const wait = new Array(n).fill(0);
  const waiting = [];
  for (let step = 0; step < 2 * n; step++) {
    const length = shifts[step % n];
    while (waiting.length && shifts[waiting[waiting.length - 1]] < length) {
      const shift = waiting.pop();
      wait[shift] = step - shift;
    }
    if (step < n) waiting.push(step);
  }
  return wait;
}
```

**8. A queue built from two stacks.** Build a queue, first in and first out, with two stacks and nothing else.

*Hint:* pouring one stack into another reverses it.

*Solution:* push arrivals onto one stack, and serve from the other. When the serving stack is empty, pour the whole arrival stack into it. Each item is poured once, so `n` items cost at most `n` moves in all, though a single pour can be long. Pour only when the serving stack is *empty*: pouring on top of items that are still there would put newcomers in front of them. Interviewers like this one because it shows whether you count moves or loop iterations.

### Python
```python
class TwoStackQueue:
    def __init__(self):
        self._arriving, self._leaving = [], []
        self.moves = 0

    def join(self, item):
        self._arriving.append(item)

    def serve(self):
        if not self._leaving:
            while self._arriving:
                self._leaving.append(self._arriving.pop())
                self.moves += 1
        if not self._leaving:
            raise IndexError("the queue is empty")
        return self._leaving.pop()
```

### JavaScript
```javascript
function makeTwoStackQueue() {
  const arriving = [];
  const leaving = [];
  let moves = 0;
  return {
    join(item) {
      arriving.push(item);
    },
    serve() {
      if (leaving.length === 0) {
        while (arriving.length) {
          leaving.push(arriving.pop());
          moves++;
        }
      }
      if (leaving.length === 0) throw new Error("the queue is empty");
      return leaving.pop();
    },
    get moves() {
      return moves;
    },
  };
}
```

**9. Repairing the diving log.** Problem 10's log is to be made sound by striking out as few marks as possible. Which marks go?

*Hint:* the walls.

*Solution:* those without a partner. Go through the log with a stack of positions. A `>` with nothing to pop is struck out at once, and what is left on the stack at the end is struck out as well. In `><<><>><<>` the marks at positions 0 and 7 go, and `<<><>><>` is left. If marks may only be *added*, the number is the same: one partner for each mark that has none.

**10. Points for knots.** An ornamental knot is written as a well-nested text of round brackets. A plain loop `()` is worth 1, a loop around other knots is worth twice what is inside, and knots side by side are added. What is `(()(()))` worth?

*Hint:* first solve it with a stack of sums. Then ask what each plain loop contributes.

*Solution:* with a stack, push the sum so far at `(` and start at 0; at `)`, the value is 1 if the sum inside is 0, and otherwise twice that sum, added to the sum popped from the stack. The example is worth 2 × (1 + 2 × 1) = 6. Without a stack: only plain loops create points, and each surrounding loop doubles them. So a plain loop with `d` loops around it contributes $2^d$. Here one has 1 around it and the other 2, for 2 + 4 = 6. A counter for the depth is enough. It is a small case of a general move: instead of combining results on the way out, let each item know on the way in what it will be multiplied by, as in Problem 12.

**11. How many orders can come off?** Trays numbered 1 to `n` are put on a pile in that order. At any time the top tray may be taken off. In how many different orders can the trays leave? For 3 trays, all orders but one are possible.

*Hint:* look at the tray that leaves last.

*Solution:* suppose tray `k` leaves last. The trays before it must all have left before it was put down, since otherwise they would leave after it. The trays after it come and go on top of it. So the two groups are independent, and $orders(n) = \sum_{k=1}^{n} orders(k-1) \cdot orders(n-k)$ with $orders(0) = 1$. The values are 1, 2, 5, 14, 42 and 132 for one to six trays, the *Catalan numbers*. The order that is impossible for three trays is 3, 1, 2: if 3 leaves first, 1 and 2 are both on the pile, and 2 is on top.

**12. Sorting with one spare place.** A pile of plates is to be sorted, the largest at the bottom. There is room for one more pile, and you may hold one plate in your hand.

*Hint:* keep the second pile sorted at all times.

*Solution:* take the top plate in your hand. While the top of the second pile is smaller, move that plate back to the first pile. Then put down the plate in your hand. The plates that were moved back return later, one by one. In the worst case, which is a pile that already has its largest plate at the bottom and its smallest on top, this takes exactly $n^2$ moves: 100 for 10 plates, 10,000 for 100. In the best case it takes `n`. The function returns the sorted pile and the number of moves.

### Python
```python
def sort_pile(pile):
    source, spare = list(pile), []
    moves = 0
    while source:
        in_hand = source.pop()
        moves += 1
        while spare and spare[-1] < in_hand:
            source.append(spare.pop())
            moves += 1
        spare.append(in_hand)
    return spare, moves
```

### JavaScript
```javascript
function sortPile(pile) {
  const source = [...pile];
  const spare = [];
  let moves = 0;
  while (source.length) {
    const inHand = source.pop();
    moves++;
    while (spare.length && spare[spare.length - 1] < inHand) {
      source.push(spare.pop());
      moves++;
    }
    spare.push(inHand);
  }
  return [spare, moves];
}
```

**13. Restless stretches.** For every trip along the canal of Problem 16, take the difference between its deepest and its shallowest section. What is the sum over all trips?

*Hint:* a sum of differences is a difference of sums.

*Solution:* add up all the maxima and take off all the minima. The function for the minima gives the maxima too, if all signs are changed: `-total_of_shallowest([-d for d in depths]) - total_of_shallowest(depths)`. For `[5, 3, 4, 2, 4]` that is 62 − 41 = 21. Single sections contribute 0, as they should. Neither sum needed any thought about ties, because the groups in Problem 16 take care of them.

**14. When was it last louder?** The noise monitor of Problem 4 gets a new question. At any moment somebody may ask: how many readings ago was the level last above some limit, any limit? Answer without going through the whole log.

*Hint:* the stack already holds every reading that could be the answer, and it is sorted.

*Solution:* a reading that has been matched or beaten by a later one can never be the *last* one above a limit. So the answer is on the stack. The levels on it fall from bottom to top, so those above the limit form its lower part, and the last of them is the most recent. Binary search finds it in $O(\log n)$. After the readings `62, 58, 60, 55, 60, 71, 64`, the last one above 60 was 0 readings ago (the 64), and above 65 it was 1 reading ago (the 71). If no reading was above the limit, the answer is `None`, or `null` in JavaScript. A stack is usually read only at the top. When it is sorted, nothing stops you from searching it.

### Python
```python
class LoudnessLog:
    def __init__(self):
        self._count = 0
        self._levels, self._times = [], []  # levels fall, times rise

    def record(self, level):
        while self._levels and self._levels[-1] <= level:
            self._levels.pop()
            self._times.pop()
        self._levels.append(level)
        self._times.append(self._count)
        self._count += 1

    def readings_since_above(self, limit):
        low, high = 0, len(self._levels)
        while low < high:
            middle = (low + high) // 2
            if self._levels[middle] > limit:
                low = middle + 1
            else:
                high = middle
        return self._count - 1 - self._times[low - 1] if low else None
```

### JavaScript
```javascript
function makeLoudnessLog() {
  const levels = []; // levels fall, times rise
  const times = [];
  let count = 0;
  return {
    record(level) {
      while (levels.length && levels[levels.length - 1] <= level) {
        levels.pop();
        times.pop();
      }
      levels.push(level);
      times.push(count);
      count++;
    },
    readingsSinceAbove(limit) {
      let low = 0;
      let high = levels.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (levels[middle] > limit) low = middle + 1;
        else high = middle;
      }
      return low ? count - 1 - times[low - 1] : null;
    },
  };
}
```

**15. The jukebox that obeys the crowd.** Guests ask a jukebox for songs, and a song may be asked for many times. At `play()`, it plays the song with the most open requests, and that counts as one request less. If several songs tie, it plays the one whose latest open request came last. After the requests A, B, A, C, B, A it plays A, B, A, C, B, A.

*Hint:* pile the requests by "how many times had this song been asked for".

*Solution:* the first request for a song goes on pile 1, its second on pile 2, and so on. Each pile is a stack, so its top is the most recent. The highest pile that is not empty holds exactly the songs with the most open requests. Playing pops from there, and the song's earlier requests are still on the lower piles, where they belong. Every operation is $O(1)$. In the example, pile 1 holds A, B, C, pile 2 holds A, B, and pile 3 holds A.

### Python
```python
class Jukebox:
    def __init__(self):
        self._wanted, self._piles = {}, []

    def request(self, song):
        times = self._wanted.get(song, 0)
        self._wanted[song] = times + 1
        if times == len(self._piles):
            self._piles.append([])
        self._piles[times].append(song)

    def play(self):
        if not self._piles:
            raise IndexError("nothing has been requested")
        song = self._piles[-1].pop()
        if not self._piles[-1]:
            self._piles.pop()
        self._wanted[song] -= 1
        return song
```

### JavaScript
```javascript
function makeJukebox() {
  const wanted = new Map();
  const piles = [];
  return {
    request(song) {
      const times = wanted.get(song) ?? 0;
      wanted.set(song, times + 1);
      if (times === piles.length) piles.push([]);
      piles[times].push(song);
    },
    play() {
      if (piles.length === 0) throw new Error("nothing has been requested");
      const song = piles[piles.length - 1].pop();
      if (piles[piles.length - 1].length === 0) piles.pop();
      wanted.set(song, wanted.get(song) - 1);
      return song;
    },
  };
}
```

**16. A monitor with an undo button.** "Why the stack is right" showed that undo ruins the cost of the noise monitor. Repair it: `record` should take $O(\log n)$ and `undo` a constant number of steps, always.

*Hint:* do not pop. What does a pop change that has to be put back?

*Solution:* the levels fall from bottom to top, so binary search finds the place where the new reading belongs, below everything it beats. Write it there, and set the size of the stack to end just after it. The beaten entries are not removed. They stay in the list beyond the end, out of use. Exactly *one* cell has been overwritten, so undo needs only the old content of that cell and the old size. The streak is the distance to the reading underneath, from the stored times. A thousand rounds of record and undo now cost about ten steps each, whatever the readings.

### Python
```python
class UndoStreak:
    def __init__(self):
        self._levels, self._times = [], []  # only the first _size cells count
        self._size = self._count = 0
        self._changes = []

    def record(self, level):
        low, high = 0, self._size
        while low < high:
            middle = (low + high) // 2
            if self._levels[middle] > level:
                low = middle + 1
            else:
                high = middle
        if low == len(self._levels):
            self._levels.append(None)
            self._times.append(None)
        self._changes.append((self._size, low, self._levels[low], self._times[low]))
        self._levels[low], self._times[low] = level, self._count
        self._size = low + 1
        self._count += 1
        return self._count - 1 - (self._times[low - 1] if low else -1)

    def undo(self):
        self._size, place, level, time = self._changes.pop()
        self._levels[place], self._times[place] = level, time
        self._count -= 1
```

### JavaScript
```javascript
function makeUndoStreak() {
  const cells = []; // pairs: [level, time]; only the first `size` count
  const changes = [];
  let size = 0;
  let count = 0;
  return {
    record(level) {
      let low = 0;
      let high = size;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (cells[middle][0] > level) low = middle + 1;
        else high = middle;
      }
      changes.push([size, low, cells[low]]);
      cells[low] = [level, count];
      size = low + 1;
      count++;
      return count - 1 - (low ? cells[low - 1][1] : -1);
    },
    undo() {
      if (changes.length === 0) throw new Error("nothing to undo");
      const [oldSize, place, cell] = changes.pop();
      size = oldSize;
      cells[place] = cell;
      count--;
    },
  };
}
```

**17. Resin by layers.** Chapter 1 pours resin between columns of cork and measures the depth in each column. Solve it with a stack, and count the resin in horizontal layers.

*Hint:* a hollow is closed when a column arrives that is higher than the one on top.

*Solution:* keep positions whose heights never rise from bottom to top. When a higher column arrives at `i`, pop the top: it is the floor of a hollow. If the stack is now empty, there is no wall on the left, and nothing stays. Otherwise the hollow lies between the new top and `i`. Its layer is as high as the lower of these two walls minus the floor, and as wide as the gap between them, and the areas add up. For the heights `4 1 3 0 2 6 3 1 5 2` the layers are 2, 2, 2, 4, 2, 4, together 16, as in Chapter 1. It takes $O(n)$ space where two indices need $O(1)$, but it tells you each separate hollow, and it needs only the columns to the left of `i`, so it works while the columns are still arriving.

## Summary

A stack is the right tool when the newest unfinished item must be settled first, and when an item that has been beaten can be forgotten. In the matching family, the stack holds what is still open. A frame can carry whatever the level needs: a running total, a share of time, a product of factors, a note on its way down. In the waiting family, the stack holds items without an answer, in sorted order, and each newcomer settles those it beats, which are all on top. The outline and the calculator belong to both families at once.

The later problems turn the second family round in several ways. The survivors may matter more than the answers, and the newcomer may be the one to go. An item may be dropped only if it can be had again. It may wait twice. The popped items may be the raw material. And a pop shows both neighbours that limit an item, which gives sums over all stretches, counts of rectangles, and the price of taking down a ring of bells.

Four things are worth checking each time. That the statement promises nesting, or that newcomers settle from the top down. That ties go the right way: for a best, almost any rule will do; for a sum, exactly one side must be strict. That whatever is left on the stack at the end is dealt with. And that you can say why the nested loop is linear: each item is pushed once and popped at most once, unless somebody adds an undo button.

If you are stuck, ask what you would have to remember about the items already passed, and which of them you could forget.
