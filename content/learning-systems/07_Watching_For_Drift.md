# 07. Watching for Drift

Ordinary software keeps working until somebody changes it. A model gets worse while nobody touches it, because the world it learned from moves on. It also fails quietly, with an answer that looks like any other.

## What can move

- **The inputs.** A new phone takes brighter photos. A marketing campaign brings in younger customers.
- **The meaning.** The same behaviour now leads to a different result. After a price rise, regular visits no longer mean loyalty.
- **The plumbing.** Someone changes a field from metres to feet. This is the most common cause and the easiest to fix.

## Watch in layers

The true answers may take weeks to arrive, so do not rely on them alone.

| Layer | How fast it warns you | Example |
| --- | --- | --- |
| Service | Seconds | Errors, slow replies |
| Data | Minutes | Share of blanks, values out of range |
| Predictions | Hours | Average score, share flagged |
| Results | Days or weeks | Accuracy on fresh labels |

## Compare two pictures

To see whether a feature has moved, sort its values into bands and compare each band's share then and now. A common summary is the population stability index. With $a$ for the old share and $b$ for the new one:

$$PSI = \sum (b - a) \cdot \ln\frac{b}{a}$$

### Python
```python
from bisect import bisect_right
from math import log

def shares(values, edges):
    counts = [0] * (len(edges) + 1)
    for value in values:
        counts[bisect_right(edges, value)] += 1
    # A small amount in every band avoids dividing by zero.
    return [(count + 0.5) / (len(values) + 0.5 * len(counts)) for count in counts]

def stability_index(before, after, edges):
    pairs = zip(shares(before, edges), shares(after, edges))
    return sum((new - old) * log(new / old) for old, new in pairs)
```

People often treat values under 0.1 as steady and over 0.25 as worth investigating. These are habits, not laws. With a lot of data, tiny changes that do not matter will show up, so set the alarm by looking at your own history.

## An alarm needs an owner and a plan

Write down what to do when it goes off: who looks, what they check first, and how to go back to the previous model. An alarm that fires every day will be ignored on the day it matters.

## Training again

You can retrain on a schedule or when quality drops. A schedule is simpler. Either way, treat the new model as a stranger: test it against the current one on the latest data and send it through the same careful launch.

## Loops

A model that decides what people see also decides what it learns next. Items it never shows collect no clicks, so it never finds out they were good. Keep a small share of traffic for exploring, and mark that data, because it is the most honest you have.

## Try it

1. The share of blank ages jumps from 2% to 40% overnight. What do you check first?
2. Loan results take a year. What could you watch in the meantime?
