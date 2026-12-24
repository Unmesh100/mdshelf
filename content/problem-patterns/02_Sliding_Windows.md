# 02. Sliding Windows

A window is a run of neighbouring items. When it moves by one place, almost everything inside it stays the same, so there is no reason to add it all up again.

## Fixed width

To find the busiest stretch of `k` hours at a help desk, start with the first `k` hours. For each later hour, add the hour that enters and subtract the one that leaves.

### Python
```python
def busiest_stretch(calls, k):
    if k <= 0 or k > len(calls):
        return None
    total = sum(calls[:k])
    best = total
    for i in range(k, len(calls)):
        total += calls[i] - calls[i - k]
        best = max(best, total)
    return best
```

### JavaScript
```javascript
function busiestStretch(calls, k) {
  if (k <= 0 || k > calls.length) return null;
  let total = 0;
  for (let i = 0; i < k; i++) total += calls[i];
  let best = total;
  for (let i = k; i < calls.length; i++) {
    total += calls[i] - calls[i - k];
    best = Math.max(best, total);
  }
  return best;
}
```

## Elastic width

Now the width is the answer. Given daily costs that are never negative, find the longest run of days that stays within a budget.

![Seven daily costs with a window covering days three to five](sliding-window.svg)
<p align="center">Figure 1: The window covers three days that cost 9 in total</p>

Stretch the window to the right one day at a time. While it costs too much, let go of days on the left.

### Python
```python
def longest_within(costs, budget):
    start = total = best = 0
    for end, cost in enumerate(costs):
        total += cost
        while total > budget and start <= end:
            total -= costs[start]
            start += 1
        best = max(best, end - start + 1)
    return best
```

### JavaScript
```javascript
function longestWithin(costs, budget) {
  let start = 0;
  let total = 0;
  let best = 0;
  for (let end = 0; end < costs.length; end++) {
    total += costs[end];
    while (total > budget && start <= end) total -= costs[start++];
    best = Math.max(best, end - start + 1);
  }
  return best;
}
```

There is a loop inside a loop, but each day enters once and leaves at most once. The total work is $O(n)$.

## Why negative numbers break it

The method depends on one promise: a longer window never costs less. A refund, which is a negative cost, breaks that promise, because a window that is over budget now might be fine a day later. Running totals, covered in chapter 4, handle that case.

## A checklist

1. What does the window need to remember: a sum, a count, a set of letters?
2. Can that be updated when one item enters or leaves?
3. Which rule makes a window invalid, and does shrinking it always help?

## Try it

1. Find the shortest run of days that costs at least a given amount.
2. Find the longest run of songs with no artist repeated.
