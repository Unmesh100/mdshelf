# 05. Measuring What Matters

A single score hides more than it shows. Decide which mistakes hurt, then choose numbers that would reveal them.

## Two ways to be wrong

A filter for harmful posts can remove something innocent or let something harmful through. The two mistakes affect different people and cost different amounts.

- **Precision:** of everything we removed, how much deserved it?
- **Recall:** of everything harmful, how much did we remove?

Raising one usually lowers the other, because both depend on where you draw the line.

### Python
```python
def precision_recall(scores, truth, line):
    flagged = [t for s, t in zip(scores, truth) if s >= line]
    caught, harmful = sum(flagged), sum(truth)
    precision = caught / len(flagged) if flagged else 1.0
    recall = caught / harmful if harmful else 1.0
    return precision, recall

def cheapest_line(scores, truth, false_alarm, miss):
    """Pick the threshold with the lowest total cost of mistakes."""
    def cost(line):
        return sum(
            false_alarm if s >= line and not t else miss if s < line and t else 0
            for s, t in zip(scores, truth)
        )
    return min([*sorted(set(scores)), float("inf")], key=cost)
```

If you can put even a rough price on each mistake, the threshold is no longer a matter of taste.

## Does 70% mean 70%?

Take all the days on which a forecast said 70% chance of rain. If it rained on about 70% of them, the forecast is *calibrated*. A model can rank things in the right order and still be badly calibrated, which matters as soon as you multiply its output by money.

Check by grouping predictions into bands and comparing each band's average with what happened. Resampling the training data is a common reason for the two to differ.

## Lists have an order

For search and recommendations, position matters. People look at the top few, so a good result in tenth place is worth little. Measures such as NDCG give less credit the further down a good item appears. Report them for the length of list that people really see.

## Slice it

An average of 92% can be made of 97% for most people and 60% for a few. Report results for groups that matter: new and old users, languages, regions, device types. For decisions about people, look at error rates for each group and talk about the differences before launch.

## Then test it on people

Offline tests use the past, and the past was shaped by the old system. Only an experiment shows whether the new one helps.

1. Choose one main measure and a few that must not get worse.
2. Work out how many people you need *before* starting.
3. Assign people at random and keep each one in the same group.
4. Wait until the planned end. Stopping on the first good day finds winners that are not there.

## Try it

1. For a smoke alarm, which matters more, precision or recall? What about a filter that deletes email?
2. Your new ranking wins offline and loses in the experiment. Give three possible reasons.
