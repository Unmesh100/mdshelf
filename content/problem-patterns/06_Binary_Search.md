# 06. Binary Search

Binary search is usually taught as finding a number in a sorted list. A more useful view is this: you have a row of answers that go *no, no, no, yes, yes, yes*, and you want the first *yes*.

![Eight cells, the first five marked no and the last three marked yes](first-yes.svg)
<p align="center">Figure 1: The search looks for the point where no turns into yes</p>

## One loop to remember

Keep two bounds with a fixed meaning. Everything below `low` is known to be *no*. `high` is either a known *yes* or the end of the range.

### Python
```python
def first_yes(low, high, is_yes):
    while low < high:
        middle = (low + high) // 2
        if is_yes(middle):
            high = middle
        else:
            low = middle + 1
    return low
```

### JavaScript
```javascript
function firstYes(low, high, isYes) {
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (isYes(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}
```

`middle` is always below `high`, so both branches shrink the range and the loop must end. If nothing is a *yes*, the function returns the original `high`.

Finding where a value belongs in a sorted list is now one line: ask for the first position whose item is at least that value.

## Search the answers, not the data

Groups of visitors queue for a shuttle and must board in order, without splitting a group. The shuttle can make at most `trips` journeys. What is the smallest number of seats that works?

Nothing here is sorted, but the answers are. If 12 seats are enough, 13 are enough too. So the question "do this many seats work?" gives a row of *no* followed by *yes*.

### Python
```python
def fewest_seats(groups, trips):
    def enough(seats):
        used, free = 1, seats
        for size in groups:
            if size > free:
                used += 1
                free = seats
            free -= size
        return used <= trips

    return first_yes(max(groups), sum(groups), enough)
```

### JavaScript
```javascript
function fewestSeats(groups, trips) {
  const enough = (seats) => {
    let used = 1;
    let free = seats;
    for (const size of groups) {
      if (size > free) {
        used++;
        free = seats;
      }
      free -= size;
    }
    return used <= trips;
  };
  const sum = groups.reduce((a, b) => a + b, 0);
  return firstYes(Math.max(...groups), sum, enough);
}
```

The range starts at the largest group, which has to fit, and ends at everyone together, which always works. If $S$ is the total number of visitors, the cost is $O(n \log S)$.

## Signs that it applies

- The question asks for the smallest or largest value that works.
- Checking one candidate is much easier than finding the best one.
- Once a candidate works, all larger ones (or all smaller ones) work as well.

If the third point is false, binary search may still return a number. It just will not be the right one.

## Try it

1. Use `first_yes` twice to count how often a value appears in a sorted list.
2. A sorted list has been cut in two and the halves swapped. Find the smallest item.
