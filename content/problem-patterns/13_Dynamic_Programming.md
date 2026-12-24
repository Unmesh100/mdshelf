# 13. Dynamic Programming

Dynamic programming is recursion that does not repeat itself. It applies when a problem breaks into smaller versions of itself and the same small versions keep turning up.

## A routine that works

1. Describe the last decision. What were the options?
2. For each option, say which smaller problem is left.
3. Write that as a formula.
4. Find the cases too small to break down.
5. Solve the small problems first and keep the results.

Most of the effort belongs in the first three steps. The code is short once they are clear.

## No two shifts in a row

Each day offers a shift with a known rate of pay, but you cannot work two days in a row. How much can you earn?

Look at the last day. Either you skip it and keep the best total up to the day before, or you work it and add its pay to the best total from two days before:

$$best_i = \max(best_{i-1},\; best_{i-2} + pay_i)$$

Only the last two results are ever needed, so two variables can replace a whole table.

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

Taking the highest paid shift first does not work. With pay of 5, 6 and 5, it earns 6, while the two outer days earn 10.

## Two sequences at once

Two recipes list their steps in order. How many steps can you match up between them without changing either order?

Compare the last step of each. If they are the same, match them and shorten both recipes. If not, at least one of the two is unmatched, so drop one or the other and keep the better result.

![A grid comparing two recipes with the shared count in each cell](shared-steps.svg)
<p align="center">Figure 1: Each cell holds the answer for the steps up to that row and column</p>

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

## Top down or bottom up?

Writing the recursion and caching its results gives the same running time. Top down is often easier to write and only visits the cases it needs. Bottom up avoids deep recursion and makes it easy to throw away old rows.

## Try it

1. Return the days worked, not just the earnings.
2. Count the ways to pay an amount exactly with a set of coins, using each coin as often as you like.
