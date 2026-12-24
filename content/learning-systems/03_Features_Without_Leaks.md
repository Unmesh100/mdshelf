# 03. Features Without Leaks

A feature is a fact you hand to the model. The most common reason for a model that looks brilliant in tests and fails in real life is a fact that would not have been known at the time.

This chapter is about building features that are honest: computed only from what was known at the moment of prediction, computed the same way in training and in the live service, and free of the answer in disguise. It covers how leaks happen, how to hunt for them, how to build counts, recency and category averages safely, and how to keep training and serving in step. Most of the code is short. The ideas behind it decide whether your test results mean anything.

## A running example

A marketplace lets 9,000 small workshops sell handmade goods: ceramics, prints, jewellery, furniture. Many items are made to order, so a return is expensive: the workshop has spent days on something it cannot sell again. The framing, in the one-sentence form from Chapter 1:

> When an order is placed, we predict whether it will be returned within 30 days, so that the workshop can confirm size, colour and finish with the buyer before making it.

Each training row is one order. The *entity* is the order, the *moment* is checkout, and the label is 1 if a return was requested within 30 days. A row might look like this:

| Field | Value | Where it comes from |
| --- | --- | --- |
| `price_ratio` | 1.2 | This item's price over the usual price for its kind |
| `orders_7d` | 2 | The buyer's orders in the 7 days before checkout |
| `days_since_last` | 0.5 | Days since the buyer's previous order |
| `return_share` | 0.25 | The buyer's past return rate, steadied |
| `shop_return_rate` | 0.14 | The workshop's past return rate, steadied |
| `first_order` | False | Whether the buyer has ordered before |
| label | 0 | Not returned within 30 days |

Every value in that row has to be what the system *could have known at checkout*. The rest of the chapter is about making sure it was.

## What a leak looks like

You predict which patients will need surgery, and the model scores 99%. One of its inputs is the ward each patient was in. Patients are moved to the surgical ward *after* the decision. The model has learned to read the answer.

Be suspicious of results that look too good. Remove the strongest feature and ask how it could possibly know so much.

A *leak* is any path by which information about the label, unavailable at the moment of prediction, reaches the model during training. Leaks come in a few recognisable kinds.

| Kind | How it happens | Example in the returns model | How to catch it |
| --- | --- | --- | --- |
| The answer in disguise | A field is filled in because of the outcome | `refund_amount`, `return_reason`, order status "closed" | Ask how each field gets its value |
| Time travel | A join picks up facts recorded after the moment | The buyer's total returns, read from today's table | Join as of the moment; compare offline and live scores |
| Shared rows | The same entity, or a copy, sits on both sides of the split | One buyer's repeated orders for the same mug | Split by buyer and by time (Chapter 2) |
| Fitted on everything | Averages, scales or vocabularies use the test rows | Workshop return rates worked out over all years | Fit inside the training rows only |
| The process itself | How rows were collected reveals the label | A `last_updated` time that moves when a return is requested | Read the pipeline, not just the table |

The last kind is the hardest to see, because the field looks innocent. Here is a typical way one plays out.

### A leak hunt

A first model for the marketplace scored an area under the curve (AUC) of 0.97 offline. AUC is the chance that a randomly chosen returned order gets a higher score than a randomly chosen kept one; 0.5 is guessing and 1.0 is perfect, and for returns of handmade goods anything above 0.8 would be remarkable. The team launched it in shadow mode, recording its scores without acting on them, and a month later, when the labels had arrived, its live AUC was 0.71.

Scoring each feature alone found the culprit. `days_since_order_updated` reached 0.93 by itself. In the live service, every order at checkout had just been created, so the value was always 0. In the training table, built from today's copy of the orders, any order with a return request had been updated when the request came in, weeks after checkout. The feature measured "has something happened to this order since?", which is the label. Without it, the offline AUC fell to 0.78 and the next live month came in at 0.76. The number looked worse, and it told the truth.

The tool that found it is short.

### Python
```python
def auc(scores, labels):
    """Chance that a random positive scores above a random negative; ties count half.

    labels are 0 or 1. Returns None if either class is missing.
    """
    order = sorted(range(len(scores)), key=lambda i: scores[i])
    ranks = [0.0] * len(scores)
    start = 0
    while start < len(order):
        end = start
        while end + 1 < len(order) and scores[order[end + 1]] == scores[order[start]]:
            end += 1
        for k in range(start, end + 1):
            ranks[order[k]] = (start + end) / 2 + 1
        start = end + 1
    positives = sum(labels)
    negatives = len(labels) - positives
    if positives == 0 or negatives == 0:
        return None
    rank_sum = sum(rank for rank, label in zip(ranks, labels) if label)
    return (rank_sum - positives * (positives + 1) / 2) / (positives * negatives)


def leak_suspects(columns, labels, limit=0.9):
    """Features that separate the classes suspiciously well on their own.

    columns maps a feature name to a list of numbers, one per row.
    Returns (name, strength) pairs, strongest first.
    """
    found = []
    for name, values in columns.items():
        score = auc(values, labels)
        if score is not None:
            strength = max(score, 1 - score)
            if strength >= limit:
                found.append((name, strength))
    return sorted(found, key=lambda pair: pair[1], reverse=True)
```

Comparing every positive with every negative would take time proportional to their product. Ranks do it after one sort. `auc` sorts the rows by score and gives each its position, from 1; rows with equal scores share the average of their positions, which is how ties come to count half. The sum of the positives' ranks, minus the smallest it could possibly be, counts the pairs in which a positive outranks a negative.

Check it by hand. Take four returned orders scoring 7, 5, 5 and 2, and four kept orders scoring 6, 5, 1 and 1. Of the 16 pairs, the 7 beats all four kept orders. Each 5 beats the two 1s, ties with the kept 5 for half a point and loses to the 6, giving 2.5 each. The 2 beats the two 1s. That is $4 + 2.5 + 2.5 + 2 = 11$ of 16 pairs, an AUC of 0.6875, and `auc` gives the same.

`leak_suspects` uses $\max(\text{AUC}, 1 - \text{AUC})$, because a feature that ranks the classes perfectly backwards is just as suspicious. A strong single feature is not always a leak. A previous return by the same buyer for the same item is genuinely predictive. But every feature on the list needs a sentence explaining how it gets its value at the moment of prediction, and if nobody can write that sentence, remove it.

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

`bisect_left` with a `key` finds the first entry recorded at or after the moment, in time proportional to the logarithm of the history's length. The entry just before it is the latest one recorded strictly before the moment. If there is none, the answer is `None`, which the model must treat the same way in training and in service.

Trace it on a buyer's delivery postcode, which changes when they move. The history is `[(10, "AB1"), (40, "CD2"), (40.5, "CD3"), (90, "EF4")]`, with times as day numbers.

| Moment | First entry at or after it | Answer | Why |
| --- | --- | --- | --- |
| 5 | position 0 | `None` | Nothing recorded yet |
| 40 | position 1 | `"AB1"` | The change on day 40 is not *strictly* before |
| 41 | position 3 | `"CD3"` | The correction on day 40.5 counts |
| 200 | end | `"EF4"` | The latest value |

The "strictly before" choice matters. If the order and a change to the buyer's record share a timestamp, you cannot tell which happened first, and it is safer to assume the change came after.

![A timeline of one buyer's events over two weeks. A shaded bracket marks the 7 days before checkout. Orders inside it are counted. A return for Monday's order is recorded on Friday, after checkout on Tuesday, so the model cannot see it.](03-as-of-timeline.svg)
<p align="center">Figure 1: What the model may see at checkout on Tuesday. The return of Monday's order belongs to Monday but was only recorded on Friday.</p>

### Keep the history, not just the latest value

`value_as_of` needs a history, and many databases do not keep one. A customers table that holds only the current address, current loyalty level and current total spend has overwritten every earlier value. No query can recover what it said in March.

There are three ways out, and the earlier you choose one the better. Keep an append-only log of changes, with a recorded time on each, and build tables from it. Take dated snapshots of the important tables every night. Or, at the very least, log the features at the moment the live service uses them, which gives a perfect history from today onwards. Without one of these, a feature such as "loyalty level" can only be used if it never changes, or if you accept a leak and measure its size.

Corrections need the same care. If a price was entered wrongly and fixed a week later, the fixed value is "true", but the live model saw the wrong one for a week. Train on what was known, warts and all, because that is what the model will meet.

## Counting over windows

The workhorse features of most tabular models are counts over windows and time since the last event. They need the same discipline: only events recorded before the moment.

### Python
```python
def count_in_window(times, moment, length):
    """How many of the sorted times fall in [moment - length, moment).

    Works for numbers, or for datetimes with a timedelta length.
    """
    return bisect_left(times, moment) - bisect_left(times, moment - length)
```

Two binary searches give the count without scanning. The window includes its start and excludes the moment itself, so an order placed at the same instant as the one being predicted, often the order itself, is never counted. Mixing up those two ends is one of the commonest bugs in feature code, and it is invisible: the counts are off by one for a few rows.

Simple features do most of the work.

| Family | Example | What it captures | Leak to avoid |
| --- | --- | --- | --- |
| Counts over a window | Orders in the past 7 and 365 days | Activity, and its recent change | Counting the current order, or later ones |
| Time since something | Days since the last order | Habits and gaps | Using "last" from today's table |
| Ratios | Price over the usual price for this kind of item | Unusual choices | A "usual price" worked out over future sales |
| Steadied averages | The buyer's past return share | A tendency, trusted in proportion to the evidence | Counting returns whose window has not closed |
| Missing or not | No phone number given | Can say more than the value would | Filling blanks differently in training and service |
| Time of day and week | Hour of checkout, weekday | Cycles in behaviour | None, usually |

Two rows need a comment. Ratios compare a value with a reference, and the reference must itself be computed from the past. And for a time of day, the model does not know that 23:00 and 01:00 are close. Many models cope, but if a linear model uses the hour, give it the sine and cosine of $2\pi \times \text{hour} / 24$, which places the hours on a circle.

## Putting a row together

Here is a complete feature builder for one order, using only the buyer's earlier events. Each event is a dict: an order has `"kind": "order"` and its time `"at"`; a return has `"kind": "return"`, the time of the order it belongs to, `"order_at"`, and the time it was recorded, `"recorded"`. Times are day numbers.

### Python
```python
def order_features(moment, history, price, usual_price, wait=30, overall=0.1, weight=5):
    """Features for an order placed at `moment`, from what was recorded before it."""
    orders = sorted(e["at"] for e in history if e["kind"] == "order" and e["at"] < moment)
    settled = [t for t in orders if t + wait <= moment]
    returned = sum(
        1 for e in history
        if e["kind"] == "return" and e["recorded"] < moment and e["order_at"] + wait <= moment
    )
    return {
        "orders_7d": count_in_window(orders, moment, 7),
        "orders_365d": count_in_window(orders, moment, 365),
        "days_since_last": moment - orders[-1] if orders else None,
        "settled_orders": len(settled),
        "return_share": (returned + weight * overall) / (len(settled) + weight),
        "price_ratio": price / usual_price,
        "first_order": not orders,
    }
```

Two details carry the lessons of this chapter and the last. `settled` keeps only past orders whose 30-day return window had closed by the moment, because an order from yesterday that has not been returned *yet* is not evidence of anything; this is the late-label problem from Chapter 2, appearing inside a feature. And `return_share` is steadied: a buyer with no settled orders gets the overall rate of 0.1, and each settled order moves it a little towards the buyer's own record. The next section explains the steadying.

Trace it for a buyer whose history holds orders on days 2, 40, 61, 64.5 and 80, a return for the day-2 order recorded on day 9.5, and a return for the day-61 order recorded on day 66. A new order arrives on day 65, priced at 48 where similar items usually sell for 40.

| Feature | Working | Value |
| --- | --- | --- |
| Orders before day 65 | 2, 40, 61, 64.5; day 80 is in the future | 4 |
| `orders_7d` | Window [58, 65): 61 and 64.5 | 2 |
| `orders_365d` | All four | 4 |
| `days_since_last` | 65 − 64.5 | 0.5 |
| `settled_orders` | Windows closed by day 65: only day 2, since 40 + 30 = 70 | 1 |
| Returns counted | Day-2 return, recorded 9.5. The day-61 return is recorded on day 66, after the moment | 1 |
| `return_share` | $(1 + 5 \times 0.1) / (1 + 5)$ | 0.25 |
| `price_ratio` | 48 / 40 | 1.2 |
| `first_order` | Has ordered before | False |

Now compare a careless version that reads the buyer's current totals from today's table, on day 100: 5 orders and 2 returns, a raw return share of 40%. It includes an order from the future, a return recorded after the moment, and three orders whose return windows were still open. Each is a small leak. Together they give the model a far more confident picture of this buyer than the live service will ever have.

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

The weight $m$ acts like $m$ imaginary orders at the overall rate, added to every shop. With an overall return rate of 10% and $m = 20$, here are four workshops that each had half their orders returned:

| Orders | Returned | Raw rate | Steadied |
| --- | --- | --- | --- |
| 1 | 1 | 100% | $(1 + 2) / 21 = 14\%$ |
| 10 | 5 | 50% | $(5 + 2) / 30 = 23\%$ |
| 100 | 50 | 50% | $(50 + 2) / 120 = 43\%$ |
| 1,000 | 500 | 50% | $(500 + 2) / 1{,}020 = 49\%$ |

The steadied value grows towards the shop's own rate as the evidence grows. Choose $m$ by trying a few values on the validation set; between 10 and 100 is typical. Unseen shops get the overall rate, which is exactly the steadied value for a shop with no orders.

Other ways to handle many categories are worth knowing, because the right one depends on the model.

| Method | How it works | Good for | Watch out for |
| --- | --- | --- | --- |
| One column per value | A 1 in the shop's own column | A few dozen values | 9,000 mostly empty columns |
| Group the rare ones | Shops with fewer than 50 orders become "small shop" | Any model | Loses detail about small shops |
| Hashing | Map each value to one of, say, 1,024 columns by a hash | Huge, changing sets of values | Unrelated values share a column |
| Count of rows | Replace the shop with its number of orders | Size matters more than identity | Says nothing about outcomes |
| Steadied average | As above | Trees and linear models alike | Leaks unless built carefully |
| Learned embedding | A short list of numbers per value, trained with the model | Neural networks, very many values | Needs plenty of data per value |

### The trap of leaving one out

"Never include a row's own outcome" suggests an easy fix: for each order, work out its shop's average from all the *other* orders. This is called leave-one-out, and it leaks in a subtle way.

Take a shop with 10 orders, 4 of them returned, with an overall rate of 0.1 and $m = 20$. For a returned order, the other nine hold 3 returns: $(3 + 2) / (9 + 20) = 5/29 \approx 0.172$. For a kept order, the other nine hold 4 returns: $(4 + 2) / 29 \approx 0.207$. Within this shop, every returned order gets a *lower* value than every kept one. A flexible model can learn the shop's threshold and separate the two perfectly in training, then find that the pattern vanishes on new orders, which all get the same value. Removing a row's own outcome changed its feature in a way that depends on that outcome.

The safe versions break that link. *Out-of-fold* encoding splits the training rows into parts and computes each part's averages from the other parts only, so a row's own outcome never touches its feature, and neither does anything chosen because of it.

### Python
```python
def out_of_fold_means(rows, folds=5, weight=20):
    """For each (category, outcome) row, a steadied average learned without its fold.

    Row i belongs to fold i % folds. A row gets None only if no other fold has rows.
    """
    result = [None] * len(rows)
    for fold in range(folds):
        others = [row for i, row in enumerate(rows) if i % folds != fold]
        if not others:
            continue
        means = smoothed_means(others, weight)
        overall = sum(outcome for _, outcome in others) / len(others)
        for i in range(fold, len(rows), folds):
            result[i] = means.get(rows[i][0], overall)
    return result
```

For fold 0, the function learns averages from folds 1 to 4 and writes them into rows 0, 5, 10 and so on; then it moves to fold 1. A shop that appears only in one fold gets the overall rate there, just as an unseen shop would in service. Shuffle the rows first if their order might follow a pattern. At serving time, use `smoothed_means` over all training rows, which is what the out-of-fold values were imitating.

![Five blocks of training rows side by side. Fold 3 is highlighted as the rows being encoded. Arrows from folds 1, 2, 4 and 5 point to a box of averages, which points to fold 3.](03-out-of-fold.svg)
<p align="center">Figure 2: Out-of-fold encoding. Each fold's averages come from the other four folds, so no row ever sees its own outcome.</p>

### When the data has a time order

For the returns model, there is a better option still, because the rows have a time order and the live service has one too. At checkout, the service knows the shop's returns *recorded so far*, for orders whose outcome is already known. Training can compute exactly that.

### Python
```python
def as_of_means(rows, overall, weight=20):
    """rows: (moment, category, outcome, known_at) tuples.

    For each row, in the original order, the steadied average of its category
    using only outcomes known strictly before the row's moment. weight must be
    above zero, so that a category with no known outcomes gets the overall rate.
    """
    by_moment = sorted(range(len(rows)), key=lambda i: rows[i][0])
    by_known = sorted(rows, key=lambda row: row[3])
    totals, next_known, result = {}, 0, [None] * len(rows)
    for i in by_moment:
        moment, category = rows[i][0], rows[i][1]
        while next_known < len(by_known) and by_known[next_known][3] < moment:
            _, seen_category, outcome, _ = by_known[next_known]
            total, count = totals.get(seen_category, (0, 0))
            totals[seen_category] = (total + outcome, count + 1)
            next_known += 1
        total, count = totals.get(category, (0, 0))
        result[i] = (total + weight * overall) / (count + weight)
    return result
```

The function walks through the rows in order of their moment, and before each one it adds every outcome that became known before that moment. For a returns label, `known_at` is the return's recorded time for returned orders and the close of the 30-day window for kept ones. The two sorts and one pass make it fast. The `overall` rate is passed in, taken from a period before the training data starts, because working it out from all rows would let the future in through the back door.

This version needs no folds and matches the live service exactly, so it is the one to prefer whenever the data has a time order. Out-of-fold encoding is for data without one, such as photos or documents.

## Fit on training rows only

Every step that *learns something from data* belongs inside the training rows. That includes more than models. The mean and spread used to scale a feature, the value used to fill blanks, the vocabulary of words for a text feature, the boundaries of bands, the list of "rare" shops grouped together: each is learned from data, and each leaks a little if learned from rows that include the test set.

The amounts are usually small, which is what makes them dangerous. A scaler fitted on all rows shifts test features by a fraction of a percent and nobody notices. A vocabulary built from all text contains words that appear only in the test set, which a real model would never have seen. Learn every such step from the training rows, save it, and apply the saved version to validation, test and live data alike. Then filling a blank uses the same number everywhere, which also prevents the next problem.

## Make them once

If training computes "orders in the past 7 days" in a nightly report and the live service computes it with different code, the two will differ in small ways, and the model will quietly do worse. Use one definition for both. A simple method is to log the features the live service used and train on those logs.

This gap between training and serving is called *training-serving skew*. Its causes are mundane.

| Cause | Example |
| --- | --- |
| Two pieces of code | The report counts cancelled orders; the service does not |
| Different time zones | The report's "day" ends at midnight in London, the service's at midnight in UTC |
| Different freshness | The service reads last night's batch; the report computes up to the exact moment |
| Different defaults | Blanks become 0 in training and -1 in service |
| Different units or rounding | Prices in pounds in one, in pence in the other |

The freshness row is easy to miss, so here is the arithmetic. Suppose `orders_7d` comes from a nightly batch that counts everything before midnight and is ready at 03:00. An order at 01:30 on Tuesday is served with the batch from *Monday* 00:00, because Tuesday's is not ready, so none of Monday's orders are counted. An order at 14:00 on Tuesday uses the batch from Tuesday 00:00. Training must use the same cut-off, or it trains on fresher counts than the service will ever provide.

### Python
```python
from datetime import datetime, time, timedelta


def batch_cutoff(moment, ready_at=time(3, 0)):
    """The data cut-off of the newest nightly batch available at `moment`.

    Each night's batch covers everything before midnight and is ready at `ready_at`.
    """
    midnight = datetime.combine(moment.date(), time(0, 0))
    return midnight if moment.time() >= ready_at else midnight - timedelta(days=1)
```

In training, compute the batch feature as `count_in_window(order_times, batch_cutoff(moment), timedelta(days=7))` instead of using the moment itself. A feature computed from a live stream, such as "orders in the last hour", uses the moment directly. Each feature has its own cut-off, and the training pipeline must know all of them.

To find skew that has already crept in, compare what the service logged with what the training pipeline rebuilds for the same requests.

### Python
```python
def skew_report(served, rebuilt, tolerance=1e-6):
    """For each feature, the share of requests where the logged and rebuilt values differ.

    served and rebuilt map a request id to {feature name: value}.
    Numbers within `tolerance` count as equal; a feature missing on one side counts as different.
    """
    shared = served.keys() & rebuilt.keys()
    if not shared:
        return {}
    differ = {}
    for request in shared:
        a, b = served[request], rebuilt[request]
        for name in a.keys() | b.keys():
            x, y = a.get(name), b.get(name)
            numbers = all(isinstance(v, (int, float)) and not isinstance(v, bool) for v in (x, y))
            same = abs(x - y) <= tolerance if numbers else (type(x) is type(y) and x == y)
            differ[name] = differ.get(name, 0) + (not same)
    return {name: differ[name] / len(shared) for name in sorted(differ)}
```

Only requests present on both sides are compared, so the report is about values, not about missing logs; count those separately. Anything that is not a number must match in type as well as value. Python treats `True` as equal to 1, but a flag logged as `True` and rebuilt as `1` is a sign of two different code paths, which is exactly what the report is looking for.

Suppose a report over 10,000 requests shows `orders_7d` differing on 31% of them, `price_ratio` on 2% and `first_order` on none. The 31% is the batch lag: the rebuild counted up to the moment. The 2% turns out to be prices stored in pence in one place and pounds in another for one currency. Each is a one-line fix once seen, and each was costing accuracy every day it went unseen. Run the report on every new model and every few weeks after.

The lasting cure is to define each feature once. Teams that run many models often keep a *feature store*: a shared catalogue of feature definitions that computes historical values for training, as of each moment, and current values for serving, from the same code. A small team can get most of the benefit with less: one library of feature functions like those in this chapter, called by both the training pipeline and the service, plus a log of what was served.

![Two designs. In the first, a nightly report feeds training and separate service code feeds the live model, and the two disagree. In the second, one set of feature definitions feeds both training, as of each moment, and the live service; the service also logs what it served, and the log feeds the next training run.](03-two-paths.svg)
<p align="center">Figure 3: Two copies of a feature drift apart. One definition, plus a log of what was served, keeps training and serving in step.</p>

## Common mistakes

**Joining on current tables.** Any "total so far" read from today's table includes the future.

**Using the time a fact describes instead of the time it was recorded.** A return belongs to Monday's order but was only known on Friday.

**Counting the current event in its own window.** Use a window that excludes the moment.

**Leave-one-out category averages.** They encode the row's own label in reverse. Use out-of-fold or as-of averages.

**Fitting scalers, vocabularies and fill values on all rows.** Fit on training rows and reuse the saved values everywhere.

**Assuming the service sees what training saw.** Batch lag, time zones and defaults differ unless you make them match, and the skew report shows where they do not.

## In an interview

Interviewers rarely ask "what is a leak?". They describe a model with excellent offline results and poor live results and wait to see whether you think of leakage before tuning. Say early that every feature will be computed as of the moment of prediction, from recorded times, by the same code in training and serving, and say how you would check.

**"Offline AUC is 0.97 and live AUC is 0.70. What do you look at first?"** Leakage, before anything else. Score each feature alone and list those that are suspiciously strong; for each, write down how its value is known at the moment of prediction. Check whether features were joined from current tables, whether duplicates or the same users cross the split, and whether the live values match a rebuild of the training values for the same requests. Only after that would I suspect drift or overfitting.

**"Your customer table only holds current values. How do you build historical features?"** I cannot recover the past from it. I would look for an event log or backups that can be replayed, start nightly snapshots or an append-only change log now, and log served features from today. Meanwhile I would use only fields that never change, or measure how much a current-value feature inflates offline results by comparing it with its logged value on recent data.

**"How would you encode a category with 100,000 values?"** For trees or linear models, a steadied average of the target, built out-of-fold or as of each moment so that a row never sees its own outcome, plus the category's count so the model knows how much to trust it. For a neural network, a learned embedding. Hashing is a robust fallback when values change constantly. Rare and unseen values need an explicit, consistent default.

**"Is using last week's sales to predict this week's sales a leak?"** No, as long as last week's figure was complete and recorded before the prediction is made. If sales are only final three days after the week ends, a forecast made on Monday must use the week before last, or a provisional figure, and training must do the same.

**"How do you keep training and serving consistent?"** One definition per feature, used by both paths, with each feature's freshness modelled in training. Log the features at serving time and either train on those logs or compare them with rebuilt values regularly.

## Try it

1. Which of these leak when predicting whether an order will be returned: the item's price, the number of support calls about the order, the customer's past returns?
2. A shop has 2 orders and both were returned. The overall return rate is 10% and the weight is 20. What is its steadied average?
3. Using the buyer in the trace, work out `order_features` for an order on day 72 priced at 30, where similar items usually sell for 40.
4. A shop has 4 orders, one of them returned. With an overall rate of 0.1 and $m = 20$, what leave-one-out value does each order get, and what could a model learn from them?
5. The nightly batch is ready at 03:00. What cut-off does an order at 02:59 on Wednesday use, and one at 03:01?
6. A feature called `account_age_days` is computed as today's date minus the account's creation date. What is wrong, and how do you fix it?

## Worked answers

**1.** The price is known at checkout, so it is safe. Support calls *about this order* happen after checkout, often because something is wrong with it, so they leak; at checkout the count is always zero. The customer's past returns are fine if they are counted as of the moment, from recorded times, and only for orders whose window had closed, as in `order_features`. Read from today's totals, they leak.

**2.** $(2 + 20 \times 0.1) / (2 + 20) = 4/22 \approx 0.18$. Two returns move the shop from 10% to 18%, not to 100%.

**3.** Orders before day 72 are 2, 40, 61 and 64.5. The 7-day window [65, 72) holds none of them, so `orders_7d` is 0, and `orders_365d` is 4. `days_since_last` is $72 - 64.5 = 7.5$. Settled orders are those with $t + 30 \le 72$, which are days 2 and 40, so 2. The day-2 return counts; the day-61 return was recorded on day 66, before the moment, but its order's window is still open, so it is left out. `return_share` is $(1 + 0.5) / (2 + 5) \approx 0.214$, `price_ratio` is 0.75, and `first_order` is False.

**4.** The returned order sees 0 returns in 3 others: $(0 + 2) / (3 + 20) = 2/23 \approx 0.087$. Each kept order sees 1 return in 3 others: $(1 + 2) / 23 \approx 0.130$. Within the shop, the returned order always has the lowest value, so a model can learn "below 0.1 means returned" for shops of this size and look excellent in training. On new orders, the pattern does not exist.

**5.** At 02:59 Wednesday, Wednesday's batch is not ready, so the cut-off is Tuesday 00:00, and nothing from Tuesday is counted. At 03:01, the cut-off is Wednesday 00:00. Two orders two minutes apart see feature values a day apart, and the training rows must reproduce that.

**6.** It uses today's date, so for an old order the account looks older than it was at checkout, and the gap grows each day the training set ages. Compute it as the order's moment minus the creation date. The same mistake hides in any feature built from "now", such as age, tenure or "days since", in a training pipeline.

## Summary

A leak is information about the label that the model could not have had at the moment of prediction. Find leaks by distrusting excellent results, scoring features alone, and asking how each value is known at that moment. Give every row a moment, and build every feature from facts recorded strictly before it, which means keeping histories rather than overwriting them. Counts, recency, ratios and missing flags carry most of the signal, and each needs a window that excludes the moment. Steady category averages towards the overall rate, and build them out of fold or as of each moment, never with leave-one-out. Learn every data-dependent step from training rows only. Finally, define each feature once, model its freshness in training, log what the service used, and compare the two regularly, because a feature that differs between training and serving is a leak in reverse.
