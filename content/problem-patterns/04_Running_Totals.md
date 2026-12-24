# 04. Running Totals

If you know how much rain had fallen by the end of Monday and by the end of Friday, one subtraction tells you how much fell in between. That is the whole idea behind prefix sums.

## Build once, ask often

Let $P_i$ be the sum of the first $i$ values, with $P_0 = 0$. The sum from position $a$ up to but not including $b$ is:

$$P_b - P_a$$

![Five values above their six running totals](running-totals.svg)
<p align="center">Figure 1: The values at positions 1 to 3 add up to 11 - 2 = 9</p>

Building the totals takes $O(n)$ time, and every question after that takes $O(1)$. The extra zero at the front looks odd, but it removes the special case for ranges that begin at the first item.

## Count the runs that hit a target

How many runs of consecutive days had a net change of exactly `target`? Changes can be negative, so a sliding window will not work.

A run ending today hits the target if some earlier running total equals today's total minus the target. Keep a count of each total seen so far and look that number up.

### Python
```python
def count_runs(changes, target):
    seen = {0: 1}
    total = runs = 0
    for change in changes:
        total += change
        runs += seen.get(total - target, 0)
        seen[total] = seen.get(total, 0) + 1
    return runs
```

### JavaScript
```javascript
function countRuns(changes, target) {
  const seen = new Map([[0, 1]]);
  let total = 0;
  let runs = 0;
  for (const change of changes) {
    total += change;
    runs += seen.get(total - target) ?? 0;
    seen.set(total, (seen.get(total) ?? 0) + 1);
  }
  return runs;
}
```

The starting entry `{0: 1}` stands for the empty stretch before day one. Without it, runs that start on the first day are missed.

## The same trick backwards

Sometimes the updates are ranges and the questions are single points. A guest house has stays, each with an arrival day and a departure day, and wants the number of guests on every night.

Do not touch each night of each stay. Mark `+1` on arrival and `-1` on departure, then take a running total.

### Python
```python
def guests_per_night(nights, stays):
    change = [0] * (nights + 1)
    for arrive, depart in stays:
        change[arrive] += 1
        change[depart] -= 1
    guests, present = [], 0
    for night in range(nights):
        present += change[night]
        guests.append(present)
    return guests
```

### JavaScript
```javascript
function guestsPerNight(nights, stays) {
  const change = new Array(nights + 1).fill(0);
  for (const [arrive, depart] of stays) {
    change[arrive]++;
    change[depart]--;
  }
  const guests = [];
  let present = 0;
  for (let night = 0; night < nights; night++) {
    present += change[night];
    guests.push(present);
  }
  return guests;
}
```

With $n$ nights and $s$ stays this takes $O(n + s)$ time, however long the stays are.

## Try it

1. Extend running totals to a grid, so that the sum of any rectangle needs four lookups.
2. Find the longest run of days with equal numbers of wins and losses.
