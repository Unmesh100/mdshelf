# 03. Features Without Leaks

A feature is a fact you hand to the model. The most common reason for a model that looks brilliant in tests and fails in real life is a fact that would not have been known at the time.

## What a leak looks like

You predict which patients will need surgery, and the model scores 99%. One of its inputs is the ward each patient was in. Patients are moved to the surgical ward *after* the decision. The model has learned to read the answer.

Be suspicious of results that look too good. Remove the strongest feature and ask how it could possibly know so much.

## Ask what was known then

Every training row needs a moment: *when would we have made this prediction?* Each feature must use only what had been recorded before that moment. Joining on the customer's current record breaks the rule, because it contains today's facts.

### Python
```python
from bisect import bisect_left

def value_as_of(history, moment):
    """The last value recorded strictly before the moment.

    history is a list of (recorded_at, value) in time order.
    """
    index = bisect_left(history, moment, key=lambda entry: entry[0])
    return history[index - 1][1] if index else None
```

Use the time at which a fact was *recorded*, not the time it describes. A return posted on Friday for a Monday purchase was unknown on Tuesday.

## Categories with thousands of values

A model cannot use "shop number 4,812" directly. One option is to replace each shop with its average result. Small shops are a problem, since a shop with one order and one complaint looks terrible.

Pull each average towards the overall one, and let shops with plenty of data keep their own:

$$\frac{\text{sum for the shop} + m \cdot \text{overall mean}}{\text{count for the shop} + m}$$

### Python
```python
def smoothed_means(rows, weight=20):
    """rows: list of (category, outcome). Returns category -> steadied average."""
    overall = sum(outcome for _, outcome in rows) / len(rows)
    totals = {}
    for category, outcome in rows:
        total, count = totals.get(category, (0, 0))
        totals[category] = (total + outcome, count + 1)
    return {
        category: (total + weight * overall) / (count + weight)
        for category, (total, count) in totals.items()
    }
```

This is itself a source of leaks. Work out the averages on training rows only, and never include a row's own outcome in its feature.

## Good features are often simple

- **Counts over a window:** orders in the past 7 and 30 days.
- **Time since something:** days since the last visit.
- **Ratios:** the price compared with the usual price for this kind of item.
- **Missing or not:** a blank phone number can say more than the number would.

## Make them once

If training computes "orders in the past 7 days" in a nightly report and the live service computes it with different code, the two will differ in small ways, and the model will quietly do worse. Use one definition for both. A simple method is to log the features the live service used and train on those logs.

## Try it

1. Which of these leak when predicting whether an order will be returned: the item's price, the number of support calls about the order, the customer's past returns?
2. A shop has 2 orders and both were returned. The overall return rate is 10% and the weight is 20. What is its steadied average?
