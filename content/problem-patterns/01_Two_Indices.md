# 01. Two Indices

Many list problems look as if every item has to be compared with every other item. If the list has some order to it, two positions moving through it can often do the same job in one pass.

## When it fits

- The list is sorted, or sorting it does not lose anything you need.
- You are looking for a pair, or you are rewriting a list in place.
- Moving one position rules out a whole group of answers, not just one.

The last point is the one that matters. Without it, two indices are only a nested loop in disguise.

## Closing in from both ends

A van can take two parcels up to a weight limit. Given the parcel weights in ascending order, find the heaviest pair that fits.

![Six sorted weights with one index at each end](two-indices.svg)
<p align="center">Figure 1: 3 + 21 is over a limit of 20, so 21 can be dropped for good</p>

Add the lightest and heaviest parcels. If the pair is too heavy, the heaviest parcel cannot go with anything, because it was already paired with the lightest one left. Drop it. If the pair fits, the lightest parcel has met its best partner, so record the total and move on from it.

### Python
```python
def heaviest_pair(weights, limit):
    left, right = 0, len(weights) - 1
    best = None
    while left < right:
        total = weights[left] + weights[right]
        if total > limit:
            right -= 1
        else:
            if best is None or total > best:
                best = total
            left += 1
    return best
```

### JavaScript
```javascript
function heaviestPair(weights, limit) {
  let left = 0;
  let right = weights.length - 1;
  let best = null;
  while (left < right) {
    const total = weights[left] + weights[right];
    if (total > limit) {
      right--;
    } else {
      if (best === null || total > best) best = total;
      left++;
    }
  }
  return best;
}
```

Every step removes one parcel, so the loop takes $O(n)$ time and $O(1)$ extra space.

## One reads, one writes

The second form moves both indices in the same direction. One reads every item, and the other marks where the next item worth keeping should go. Here it removes repeats from a sorted log without a second list.

### Python
```python
def drop_repeats(log):
    write = 0
    for entry in log:
        if write == 0 or entry != log[write - 1]:
            log[write] = entry
            write += 1
    del log[write:]
    return log
```

### JavaScript
```javascript
function dropRepeats(log) {
  let write = 0;
  for (const entry of log) {
    if (write === 0 || entry !== log[write - 1]) log[write++] = entry;
  }
  log.length = write;
  return log;
}
```

The writer never overtakes the reader, so nothing is overwritten before it has been read.

## Common slips

- Using `left <= right` when a pair needs two different items.
- Sorting first and then returning positions, which no longer match the original list.
- Moving both indices after a match when only one of them has been ruled out.

## Try it

1. Count how many pairs of parcels fit under the limit, not just the heaviest.
2. Merge two sorted logs into the first one, which has spare room at its end.
