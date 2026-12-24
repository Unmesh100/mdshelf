# 14. Greedy Choices

A greedy method takes the option that looks best now and never goes back. When it is right, it is short and fast. When it is wrong, it still gives an answer, which makes the mistake easy to miss.

## A choice that is safe

A conference has one stage and a list of talks with start and end times. How many can you attend in full?

Several rules sound sensible:

| Rule | Does it work? |
| --- | --- |
| Take the talk that starts first | No. It might last all day. |
| Take the shortest talk | No. It might sit across two others that fit together. |
| Take the talk that ends first | Yes. |

### Python
```python
def most_talks(talks):
    count, free_from = 0, float("-inf")
    for start, end in sorted(talks, key=lambda talk: talk[1]):
        if start >= free_from:
            count += 1
            free_from = end
    return count
```

### JavaScript
```javascript
function mostTalks(talks) {
  let count = 0;
  let freeFrom = -Infinity;
  for (const [start, end] of [...talks].sort((a, b) => a[1] - b[1])) {
    if (start >= freeFrom) {
      count++;
      freeFrom = end;
    }
  }
  return count;
}
```

## Prove it with a swap

Take any best schedule and look at its first talk. Replace that talk with the one that ends earliest overall. The replacement ends no later, so it cannot clash with anything that follows, and the schedule is just as long. So some best schedule starts with the greedy choice. The same argument then applies to the rest of the day.

This is called an exchange argument. If you cannot find one, treat the greedy rule as a guess.

## A choice that is not safe

Pay 6 using as few coins as possible, with coins worth 1, 3 and 4. Taking the largest coin first gives 4, 1, 1, which is three coins. The best answer is 3 and 3.

Taking the 4 left a remainder that was awkward to pay. When an early choice can spoil a later one like this, use dynamic programming.

## Test before you trust

1. Write the slow version that tries everything.
2. Run both versions on thousands of tiny random inputs.
3. If they ever disagree, you have a small counterexample to study.

A few minutes of this is often quicker than arguing about whether a rule is right.

## Try it

1. Cars drive along a road with charging points. Given the range of a full battery, find the fewest stops.
2. Find the fewest talks to cancel so that the rest do not overlap.
