# 03. Features Without Leaks

A feature is a fact you hand to the model. The most common reason for a model that looks brilliant in tests and fails in real life is a fact that would not have been known at the time.

This chapter is about building features that are honest: computed only from what was known at the moment of prediction, computed the same way in training and in the live service, and free of the answer in disguise. It covers how leaks happen, how to hunt for them, how to build counts, recency and category averages safely, and how to keep training and serving in step. Most of the code is short. The ideas behind it decide whether your test results mean anything.

## How to read this chapter

The sections fall into five groups, and each group ends at a place where you can stop.

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| Time | What a leak looks like, up to Joining a million rows | Say what was known at any moment, and fetch it for a whole training set |
| Building | Counting over windows, up to New shops and shared columns | Turn events, clocks, blanks and huge categories into safe columns |
| Keeping in step | Fit on training rows only, up to What is each feature worth? | Make training and serving agree, and test that they do |
| Worked cases | Street trees, a dairy herd, an auction house, and four incidents | Recognise the same faults in data that looks nothing like yours |
| Using it | People, the feature card, the interviews and the exercises | Run a feature review, and talk about one under pressure |

For a first reading, take *What a leak looks like*, *One column, five ways*, *Ask what was known then*, *Putting a row together* and *Make them once*. That is about 25 minutes and covers the faults that do the most harm. On a second reading, work through the category sections and the tests with an editor open. The listings form one program, use only the standard library, and run in order. The night before an interview, read the case about street trees, the mock interview, the questions after it and the summary.

Chapter 2 deals with where labels come from and how to split a data set. Here the split is given, and the subject is what stands in each column.

## A running example

A marketplace lets 9,000 small workshops sell handmade goods: ceramics, prints, jewellery, furniture. Many items are made to order, so a return is expensive: the workshop has spent days on something it cannot sell again. The marketplace takes about 30,000 orders a month and has some 200,000 buyers on file. The framing, in the one-sentence form from Chapter 1:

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

Every value in that row has to be what the system *could have known at checkout*. The rest of the chapter is about making sure it was. The marketplace and its figures are invented, like every other organisation in these pages.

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

Leaks are not a beginner's mistake that professionals outgrow. In 2023 Sayash Kapoor and Arvind Narayanan collected reviews from 17 scientific fields in which researchers had found leakage in published work, affecting 294 papers in all, some of them with wildly optimistic conclusions. Those authors were careful people writing for reviewers.

The last kind in the table is the hardest to see, because the field looks innocent. Here is a typical way one plays out.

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

## A small market to experiment in

The hunt above is a story. To see what each fault really costs, we need data in which the truth is known. The listing makes a miniature of the marketplace: 540 days, 600 workshops and 5,000 people who might buy.

### Python
```python
import math
import random


def sigmoid(x):
    return 1 / (1 + math.exp(-x)) if x >= 0 else math.exp(x) / (1 + math.exp(x))


def make_market(days=540, shops=600, buyers=5000, visits=60, seed=3):
    """Made-up orders, in time order, as dicts. All times are day numbers.

    `returned` is the label. `known_at` is when it became known: the moment the return
    was recorded, or the end of the 30-day window if there was none.
    """
    rng = random.Random(seed)
    fault = [rng.gauss(0, 0.8) for _ in range(shops)]           # shops differ
    fussy = [rng.gauss(0, 1.0) for _ in range(buyers)]          # and so do buyers
    shop_size = [rng.lognormvariate(0, 1.1) for _ in range(shops)]
    keen = [rng.gammavariate(0.7, 1) for _ in range(buyers)]
    who = rng.choices(range(buyers), keen, k=days * visits)
    where = rng.choices(range(shops), shop_size, k=days * visits)
    orders = []
    for buyer, shop in zip(who, where):
        first = rng.random() * days
        undecided = rng.random() < 0.08                         # orders two or three to compare
        for n in range(rng.choice((2, 3)) if undecided else 1):
            price_ratio = rng.lognormvariate(0, 0.4)
            odds = (-2.9 + fault[shop] + fussy[buyer] + 0.8 * math.log(price_ratio)
                    + (1.8 if undecided else 0))
            returned = int(rng.random() < sigmoid(odds))
            at = first + n * rng.uniform(0.01, 0.2)
            wait = 4 + 26 * rng.betavariate(1.4, 3) if returned else 30
            orders.append({"at": at, "buyer": buyer, "shop": shop, "price_ratio": price_ratio,
                           "returned": returned, "known_at": at + wait})
    return sorted(orders, key=lambda order: order["at"])
```

Four things make an order more likely to come back: a workshop that disappoints, a fussy buyer, a price above the usual one, and a buyer who orders two or three similar pieces within hours to choose between them at home. The model never sees the first two directly. It can only infer them from what came back before, which is where most of the danger lies. A return is recorded between 4 and 30 days after the order.

With the default seed there are 36,188 orders from 4,015 of the buyers, and 13.0% are returned. The middle buyer placed 6 orders and the middle workshop received 32, though the busiest received 1,574. Everything that follows uses the same three stretches of time. Days 0 to 149 only provide history and an overall return rate, 12.8%. Days 150 to 419 are the 18,015 training rows. Then a month is left empty, because returns take that long to settle, and days 450 to 539 are the test: 6,081 orders, 800 of them returned.

A model is needed too. Chapter 4 is about choosing one; here a logistic regression will do.

### Python
```python
def solve(matrix, target):
    """Solve a small linear system by elimination with pivoting."""
    n = len(target)
    rows = [[*row, t] for row, t in zip(matrix, target)]
    for i in range(n):
        pivot = max(range(i, n), key=lambda r: abs(rows[r][i]))
        rows[i], rows[pivot] = rows[pivot], rows[i]
        for r in range(i + 1, n):
            factor = rows[r][i] / rows[i][i]
            rows[r] = [a - factor * b for a, b in zip(rows[r], rows[i])]
    answer = [0.0] * n
    for i in reversed(range(n)):
        rest = sum(rows[i][j] * answer[j] for j in range(i + 1, n))
        answer[i] = (rows[i][n] - rest) / rows[i][i]
    return answer


def fit_logistic(table, labels, ridge=1.0, steps=12):
    """Weights of a logistic regression, by Newton's method. The first is the intercept.

    `ridge` pulls the other weights gently towards 0 and keeps the system solvable.
    labels must contain both a 0 and a 1.
    """
    rows = [(1.0, *row) for row in table]
    width = len(rows[0])
    weights = [0.0] * width
    for _ in range(steps):
        slope = [ridge * w if j else 0.0 for j, w in enumerate(weights)]
        curve = [[ridge if i == j and i else 0.0 for j in range(width)] for i in range(width)]
        for row, label in zip(rows, labels):
            p = sigmoid(sum(w * x for w, x in zip(weights, row)))
            for i in range(width):
                slope[i] += (p - label) * row[i]
                for j in range(i, width):
                    curve[i][j] += p * (1 - p) * row[i] * row[j]
        for i in range(width):
            for j in range(i):
                curve[i][j] = curve[j][i]
        change = solve(curve, slope)
        weights = [w - c for w, c in zip(weights, change)]
        if max(map(abs, change)) < 1e-8:
            break
    return weights


def predict(weights, table):
    return [sigmoid(weights[0] + sum(w * x for w, x in zip(weights[1:], row))) for row in table]
```

`fit_logistic` returns an intercept and one weight for each column, and `predict` turns rows into probabilities. Return shares go in as log-odds, $\ln(p / (1-p))$, because that is the scale on which the model adds things up.

## One column, five ways

"The buyer's past return share" sounds like one feature. Here are five programs that a competent person might write for it.

### Python
```python
def share_five_ways(order, history, overall, weight=5):
    """The buyer's steadied return share at checkout, computed five ways.

    history is every order the buyer ever placed, `order` included.
    """
    def steadied(rows, came_back):
        return (sum(map(came_back, rows)) + weight * overall) / (len(rows) + weight)

    def in_the_end(e):
        return e["returned"]

    def by_now(e):
        return e["returned"] and e["known_at"] < order["at"]
    before = [e for e in history if e["at"] < order["at"]]
    settled = [e for e in before if e["at"] + 30 <= order["at"]]
    return {
        "today's totals": steadied(history, in_the_end),
        "today's totals, less this order": steadied([e for e in history if e is not order], in_the_end),
        "earlier orders, how they ended": steadied(before, in_the_end),
        "earlier orders, returns so far": steadied(before, by_now),
        "settled orders only": steadied(settled, by_now),
    }
```

The first reads today's totals. The second has heard that a row must not see its own label, so it leaves this order out. The third remembers that orders placed later were unknown, and counts only earlier ones, with the outcome each eventually had. The fourth also checks when each return was recorded. The fifth notices one more thing: an order from last week that has not come back *yet* says nothing, so it counts only orders whose 30 days had run out.

Each version went into the same model, beside two honest columns: the workshop's rate and the price ratio. I trained on days 150 to 419 and scored the last 90 days twice. "In testing" uses the column as that program computes it now. "Live" uses what the service would have had at checkout, when even today's totals hold only returns recorded so far.

| How the share is computed | Column alone | Model in testing | Model live | Returns caught in the top tenth: testing, live |
| --- | --- | --- | --- | --- |
| Today's totals | 0.818 | 0.848 | 0.692 | 299, 194 |
| Today's totals, less this order | 0.670 | 0.735 | 0.712 | 220, 207 |
| Earlier orders, how they ended | 0.655 | 0.726 | 0.714 | 216, 205 |
| Earlier orders, returns so far | 0.634 | 0.714 | 0.714 | 212, 212 |
| Settled orders only | 0.639 | 0.716 | 0.716 | 209, 209 |

![Five rows, one for each way of computing the share. An open circle marks the AUC in testing and a filled one the live AUC. For today's totals they are far apart, at 0.848 and 0.692. The gap narrows in the next two rows and is zero in the last two.](03-five-ways.svg)
<p align="center">Figure 1: The same column computed five ways. The length of each line is the size of the lie.</p>

Read the live column from the top. The version that looked best is the *worst* one in service, and not by accident. In training it saw a share that partly contained the answer, so the fit gave it a weight of 1.7 where the honest column earned 0.6. In service the same weight multiplies a much weaker fact. A leak does two kinds of damage: it promises something false, and it teaches the model to rely on the wrong things. Over eight more markets with other seeds the pattern held. The live AUC of the first version averaged 0.696 and that of the last 0.719, and the last won in all eight.

The second row deserves attention because it is the repair people reach for first. Leaving out the row's own label removed most of the lie. The rest remained, since the buyer's *later* returns are also news from the future.

The fourth and fifth rows hardly differ here. The settled version is a little stronger on its own, and it means the same thing for a buyer who ordered yesterday as for one who ordered in spring. The fourth has a fault that a test on ordinary days does not show: during a sale, when many buyers have three fresh orders, all of their shares drop at once, although nobody has become easier to please.

## Small leaks hide at the top

A jump from 0.72 to 0.85 raises eyebrows. Most leaks are smaller. Suppose that a cleaning script goes wrong for one import file, and 2% of the returned orders end up with a mark that no other order has. How much does the AUC move?

Take a returned order and a kept one at random. With probability $s$ the returned one is marked, and it wins for certain. Otherwise it wins as often as before, with probability $A$. So the new value is

$$A' = s + (1 - s)\,A$$

With the full model of this chapter, whose AUC is 0.742, a leak in 2% of the returned orders gives $0.02 + 0.98 \times 0.742 = 0.747$. Nobody would look twice at half a point. I marked random returned orders in the test set and measured the consequences.

| Share of returned orders marked | Marked orders | AUC | Returned, among the top 50 | Among the top 100 |
| --- | --- | --- | --- | --- |
| None | 0 | 0.742 | 33 | 60 |
| 2% | 16 | 0.747 | 37.5 | 67 |
| 5% | 40 | 0.756 | 46 | 78 |
| 10% | 80 | 0.769 | 50 | 92 |

![Two charts against the share of returned orders that leak, from 0 to 20 per cent. On the left, the AUC creeps from 0.74 to 0.79. On the right, the share of returned orders among the top 100 climbs from 60 to 100 per cent.](03-small-leak.svg)
<p align="center">Figure 2: The same leak seen by two measures. AUC averages it away; the top of the list is where it goes.</p>

The leaked rows all go to the top of the list, and the top of the list is what people act on. A support desk that phones the 50 riskiest buyers would, with 5% of the returns marked, be told to expect 46 correct calls and would get 33. So a leak hunt that watches only the AUC will miss the leaks that matter most to users.

Two habits follow. Watch precision among the first hundred as well as the AUC, and be curious when it rises much faster. And read the top of the list: open the fifty highest-scoring rows and look for something they share that has no business being there, such as one import file, one date, or a field that is blank everywhere else. In this experiment the marked rows would have been sitting in a neat block.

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
<p align="center">Figure 3: What the model may see at checkout on Tuesday. The return of Monday's order belongs to Monday but was only recorded on Friday.</p>

### Keep the history, not just the latest value

`value_as_of` needs a history, and many databases do not keep one. A customers table that holds only the current address, current loyalty level and current total spend has overwritten every earlier value. No query can recover what it said in March.

There are three ways out, and the earlier you choose one the better. Keep an append-only log of changes, with a recorded time on each, and build tables from it. Take dated snapshots of the important tables every night. Or, at the very least, log the features at the moment the live service uses them, which gives a perfect history from today onwards. Without one of these, a feature such as "loyalty level" can only be used if it never changes, or if you accept a leak and measure its size.

Corrections need the same care. If a price was entered wrongly and fixed a week later, the fixed value is "true", but the live model saw the wrong one for a week. Train on what was known, warts and all, because that is what the model will meet.

### What a night's copy costs

Snapshots sound wasteful, and as files they are. The marketplace's table of 200,000 buyers, at 200 bytes a row, is 40 megabytes, so a year of nightly copies is nearly 15 gigabytes, almost all of it repetition. If one buyer in 500 changes on a given day, the *changes* are 400 rows a day: about 30 megabytes a year. Keep the copies for a week and the changes for ever.

### Python
```python
def history_from_snapshots(snapshots):
    """Turn dated copies of a table into a history for each key.

    snapshots is a list of (taken_at, {key: value}) in time order. Returns
    {key: [(recorded_at, value), ...]}, with an entry only where the value changed.
    A key that disappears gets the value None.
    """
    history, current = {}, {}
    for taken_at, table in snapshots:
        for key in current.keys() - table.keys():
            history[key].append((taken_at, None))
        for key, value in table.items():
            if key not in current or current[key] != value:
                history.setdefault(key, []).append((taken_at, value))
        current = dict(table)
    return history
```

Trace it on two buyers over four nights. Night 1 holds Ana at level *silver* and Ben at *bronze*. Night 2 is the same. On night 3 Ben is missing, and on night 4 he is back, at *silver*. The result has one entry for Ana, on night 1, and three for Ben: bronze on night 1, `None` on night 3, silver on night 4. `value_as_of` reads these histories directly.

Two limits come with a nightly copy. A value that changed twice in one day leaves no trace of the first change. And the recorded time is the time of the *copy*, up to a day after the change itself. That second error is on the safe side for a leak, since it makes facts look newer than they are and so hides them for a few hours more. It is not safe for skew: if the service reads the live table, it knows about the change before your training rows do. For most profile fields a few hours do not matter. For a stock level or a queue they are everything.

## One fact, three times

So far a fact has had two times. In a real system it has three, and mixing up any two of them causes its own kind of trouble.

| Time | Question it answers | For the return in Figure 3 |
| --- | --- | --- |
| Event time | When is this fact *about*? | Monday, the day of the order |
| Recorded time | When did some system first write it down? | Friday at 16:10 |
| Available time | When could the prediction service read it? | Saturday at 03:00, after the nightly load |

Build windows from event time: "returns of orders placed in the past year" is a statement about when things happened. Decide what may enter the window by *available* time. When you do not have it, take the recorded time and add the slowest delay of the pipeline in between. A team that uses the recorded time for a feature that arrives in a nightly load gives its training rows up to a day of foresight, on every row, and will never see a warning.

The distinction pays most when figures are revised. Take a feature that every retailer wants: a workshop's sales over the past few days, fed by a payment provider. The provider sends a first figure the next morning and corrects it later as payments clear.

### Python
```python
def known_figures(entries, moment):
    """What each day's figure was believed to be, just before the moment.

    entries is a list of (about, recorded_at, value), where `about` is the day the
    figure describes. Later records replace earlier ones for the same day.
    """
    latest = {}
    for about, recorded_at, value in sorted(entries, key=lambda e: e[1]):
        if recorded_at < moment:
            latest[about] = value
    return latest
```

![A grid with days of sale as rows and mornings as columns. Monday's sales are first 40 on Tuesday and corrected to 46 on Friday. Tuesday's are 55 on Wednesday and 52 from Saturday. A shaded column for Friday morning holds 46, 55, 31 and 38.](03-two-times.svg)
<p align="center">Figure 4: The same four days of sales, as they were believed to be on six mornings. A prediction made on Friday may use the shaded column and nothing to its right.</p>

Read the grid by columns. On Friday morning the four days add up to 170. On Sunday the same four days add up to 167. A training table that keeps only the final figures holds 167 for a prediction that was made with 170 in front of it. The gap is small in this example, and corrections often lean one way: payments fail more often than they appear, so first figures run high. The model then learns what a sum of 167 means and is always shown something larger.

Two repairs are common. You can keep every version, as `known_figures` assumes, and rebuild the column for each moment. Or you can wait: use only days that are at least four days old, when the figures have settled, and call the feature `sales_days_4_to_10`. The second throws away the freshest facts, but it needs no version history and cannot be got wrong. If freshness matters and you have no versions, start recording them today and use the settled window until enough have piled up.

One more case comes up in every project with data typed in by people. A vet's treatment, a repair, an absence: somebody writes "Monday" in the date field on Thursday. The date field is event time, and there may be no column for recorded time at all. The database usually has one that nobody mentions, such as the row's creation time or its position in an increasing id. Find it before you trust a single date.

## Joining a million rows

`value_as_of` answers one question. A training set asks a million of them, against a table of several million changes. Asked one at a time, each question needs a search in the right buyer's history. There is a neater way: put both lists in order, by buyer and then by time, and walk along them together once.

### Python
```python
def as_of_join(requests, changes):
    """For each (key, moment) request, that key's last value recorded before the moment.

    changes is a list of (key, recorded_at, value), in any order. Among changes with
    the same key and time, the later one in the list wins. Returns the values in the
    order of the requests, None where nothing had been recorded.
    """
    asked = sorted(range(len(requests)), key=lambda i: requests[i])
    changes = sorted(changes, key=lambda change: change[:2])
    answers, place = [None] * len(requests), 0
    for i in asked:
        while place < len(changes) and changes[place][:2] < requests[i]:
            place += 1
        if place and changes[place - 1][0] == requests[i][0]:
            answers[i] = changes[place - 1][2]
    return answers
```

![Two horizontal time lines for one buyer. Requests on days 5, 40 and 70 lie on the upper one, changes on days 10, 55 and 90 on the lower one. An arrow leads from the request on day 40 back to bronze on day 10, and from day 70 back to gold on day 55. The request on day 5 has no arrow.](03-join-walk.svg)
<p align="center">Figure 5: An as-of join for one buyer. Sorted this way, neither pointer ever moves backwards.</p>

`place` only ever moves forward, so after sorting, $R$ requests and $C$ changes take $R + C$ steps. Comparing every request with every change would take $R \times C$: for a million of each, two million steps against a million million. Two small checks do the rest. The test `changes[place][:2] < requests[i]` is strict, so a change at the very moment of the request stays in the future. And the last change passed may belong to the previous buyer, so its key is compared before it is used.

### The same join in SQL

Training tables are usually built in a database, and this is where most as-of mistakes are actually written. The example holds three orders by one buyer, Noor, on days 5, 40 and 70, and her loyalty level: bronze from day 10, silver and then gold in the same second on day 55, closed on day 90.

### Python
```python
import sqlite3

AS_OF_SQL = """
    SELECT o.id,
           (SELECT l.level FROM levels AS l
            WHERE l.buyer = o.buyer AND l.recorded_at < o.at
            ORDER BY l.recorded_at DESC, l.id DESC
            LIMIT 1) AS level_then
    FROM orders AS o
    ORDER BY o.id
"""


def open_example():
    """A database with three orders and one buyer's loyalty levels over time."""
    db = sqlite3.connect(":memory:")
    db.executescript("""
        CREATE TABLE orders (id INTEGER PRIMARY KEY, buyer TEXT, at REAL);
        CREATE TABLE levels (id INTEGER PRIMARY KEY, buyer TEXT, recorded_at REAL, level TEXT);
        CREATE INDEX levels_by_time ON levels (buyer, recorded_at, id);
        INSERT INTO orders VALUES (1, 'Noor', 5), (2, 'Noor', 40), (3, 'Noor', 70);
        INSERT INTO levels VALUES (1, 'Noor', 10, 'bronze'), (2, 'Noor', 55, 'silver'),
                                  (3, 'Noor', 55, 'gold'), (4, 'Noor', 90, 'closed');
    """)
    return db
```

`open_example().execute(AS_OF_SQL).fetchall()` gives `[(1, None), (2, 'bronze'), (3, 'gold')]`. Now two versions that look simpler. The first joins each order to the buyer's latest level and answers `closed` for all three: today's facts again. The second asks for the latest time before each order and joins on it:

```text
SELECT o.id, l.level
FROM orders AS o
JOIN levels AS l ON l.buyer = o.buyer
WHERE l.recorded_at = (SELECT MAX(recorded_at) FROM levels
                       WHERE buyer = o.buyer AND recorded_at < o.at)

2|bronze
3|silver
3|gold
```

It respects time, and it still ruins the training set twice. Order 1 is gone, because an inner join drops orders whose buyer had no level yet. New buyers have vanished from the data, and the model will meet them every day. Order 3 appears twice, because two changes share a timestamp. Rows that multiply are rarely multiplied evenly. Buyers who change often, complain often and return often are the ones with ties, so the share of returned orders in the table creeps up, and copies of one order can fall on both sides of a split.

A single check catches both faults, and it belongs after every join that builds a training set: *as many rows out as orders in, and each order exactly once*. Count them in code and stop the program when the numbers differ.

Several tools offer this join ready-made, with defaults worth reading. In pandas, `merge_asof` looks backwards by default, which is right, and allows exact matches by default, which is not: pass `allow_exact_matches=False` to keep the strict rule. The feature store Feast joins in the same backward direction, up to a limit called the *time to live*, beyond which an old value counts as missing. That limit is a modelling decision in disguise. A loyalty level recorded two years ago is still a loyalty level, while a two-year-old basket is not a basket. Whatever limit training uses, the service must use too.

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

There is a quieter leak in any count that has no window, such as "total orders so far". Its size depends on how long the log has been running. In a table covering two years, the rows from the first months have small totals for everybody, because the counting had just begun. If the return rate also moved over those years, the total becomes a clock, and the model learns the date from it. In service the clock runs past the end of the training range. Prefer a window with two ends, and start the training rows only after the log has run for one full window, as the miniature market does with its first 150 days.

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

Two details carry the lessons of this chapter and the last. `settled` keeps only past orders whose 30-day return window had closed by the moment, because an order from yesterday that has not been returned *yet* is not evidence of anything; this is the late-label problem from Chapter 2, appearing inside a feature. And `return_share` is steadied: a buyer with no settled orders gets the overall rate of 0.1, and each settled order moves it a little towards the buyer's own record. The section on categories explains the steadying.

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

## Windows the service can afford

`count_in_window` needs the time of every order in the window. In a training job that costs nothing. A live service that keeps every event of every buyer in fast memory, for windows of up to a year, pays for it all day. For a large site that is real money, so services approximate. The approximation is where training and serving quietly part.

The usual one is a bucket for each calendar day.

### Python
```python
class DayBuckets:
    """Orders per calendar day for one buyer. Keeps `days` numbers instead of every time."""

    def __init__(self, days=7):
        self.days, self.counts = days, {}

    def add(self, at):
        day = math.floor(at)
        self.counts[day] = self.counts.get(day, 0) + 1
        self.counts = {d: n for d, n in self.counts.items() if d >= max(self.counts) - self.days}

    def read(self, moment):
        """Orders today so far, plus those of the `days` full days before."""
        today = math.floor(moment)
        return sum(n for d, n in self.counts.items() if today - self.days <= d <= today)


class DecayedCount:
    """A count in which each event fades by half every `half_life` days."""

    def __init__(self, half_life=7.0):
        self.half_life, self.value, self.at = half_life, 0.0, None

    def read(self, moment):
        """The faded count at `moment`, which must not be earlier than the last event."""
        return self.value * 2 ** ((self.at - moment) / self.half_life) if self.value else 0.0

    def add(self, at):
        """Events may arrive late and in any order; the result is the same."""
        if self.at is None or at >= self.at:
            self.value, self.at = self.read(at) + 1, at
        else:
            self.value += 2 ** ((at - self.at) / self.half_life)
```

`DayBuckets` answers "the past 7 days" with today's bucket so far plus the seven full days before it. That is 7 days of events just after midnight and nearly 8 just before the next one.

![Three rows for a Monday at 00:05, 12:00 and 22:00. The exact window is a bar that slides to the right with the clock and always spans seven days. The bucketed window always starts at midnight on the previous Monday, so it grows from seven to almost eight days.](03-bucket-window.svg)
<p align="center">Figure 6: The exact window slides. The bucketed one keeps its left edge until midnight and grows during the day.</p>

Take a buyer with orders on days 58.2, 61 and 64.5. At day 65.0 both methods count 3. At day 65.9 the exact window has moved past 58.2 and counts 2, while the buckets still count 3. On the miniature market the bucketed count is 4.5% too high on average, about 1% in the small hours and 7% in the evening, and it differs on 1.5% of orders. That sounds harmless, and it is harmless *if training uses the same buckets*. If training counts by the minute, the live model meets slightly busier buyers every evening, and an engineer who later looks at returns by hour will find a pattern that lives in the arithmetic.

So choose the approximation first, for the service's sake, and then build the training column with the same class. An exact feature that the service cannot compute is worth less than a rough one that both sides agree on.

### A count that fades

A window has a hard edge. An order counts in full for seven days and then not at all, so features jump at moments when nothing happened. A *decayed* count avoids that: each order starts with a value of 1 and loses half of it every `half_life` days. `DecayedCount` needs two numbers for each buyer, however many orders there are, because everything in the past fades at the same speed.

For the buyer of the last section, with a half-life of 7 days, the orders on days 2, 40, 61 and 64.5 are worth 0.002, 0.084, 0.673 and 0.952 on day 65: a count of 1.71. A week later, with no new order, it reads 0.86.

There is a pleasant surprise in `add`. Suppose the order from day 61 arrives in the log late, after the one from day 64.5. In a system that keeps only two numbers, one would expect it to be lost or misplaced. But its worth on day 64.5 is known exactly, $2^{-3.5/7} = 0.71$, and adding that gives the same total as if it had come in time. The count is a sum, and sums do not care about order. The same argument covers any sum of fading contributions, so a fading return share can be kept as two such counters, one for returns and one for settled orders. What late arrival does change is the value the *service* used in the meantime, which is a matter of available time and belongs in the log.

How do you choose the half-life? Offer the model two or three, such as 2, 14 and 90 days, and let the fit decide. The ratio of a short one to a long one is a useful column in itself: it says whether this buyer is busier than usual.

## Raw facts into useful numbers

A model that adds up columns, like the logistic regression here, can only use a fact whose effect grows steadily with the number. Much of feature building is arranging facts so that this is nearly true. A tree is less fussy, though every arrangement it does not have to discover saves it data.

**Take logs of things that multiply.** A price of 48 against a usual 40 is a ratio of 1.2. The model gets $\ln 1.2 = 0.18$, and a price that is a sixth *lower* gives the same distance the other way. Without the log, "twice the price" lies 1.0 above normal and "half the price" only 0.5 below, though both are equally unusual. For counts, which can be zero, use $\ln(1 + n)$, so that the step from 0 to 1 order is large and the step from 100 to 101 is almost nothing.

**Compare a thing with its own normal.** The number 48 says little. Against the usual price for that kind of mug it says something, and against what *this buyer* usually pays it says something else. The reference has to come from the past: last month's median, never the median over the whole table. A case study later in this chapter turns a useless reading into a good one with nothing but this step.

**Join the ends of a circle.** For a time of day, the model does not know that 23:00 and 01:00 are close. Give it the sine and cosine of $2\pi \times \text{hour} / 24$, which places the hours on a circle.

### Python
```python
def around_the_clock(hour, waves=1):
    """Places an hour on a circle, so that 23:30 and 00:30 are neighbours.

    Each further wave adds a pair of columns that can follow a sharper daily pattern.
    """
    turn = 2 * math.pi * hour / 24
    return [f(k * turn) for k in range(1, waves + 1) for f in (math.sin, math.cos)]
```

To see what that buys, I made orders whose chance of a return is 8% for most of the day and climbs to 25% around one in the morning, when people order things they regret at breakfast. Four encodings of the hour went into the same logistic regression. The table shows how much worse each model's log loss is than that of someone who knows the true chances, in thousandths, so smaller is better.

| Encoding | Columns | 1,000 orders | 10,000 orders |
| --- | --- | --- | --- |
| Overall rate, no hour at all | 0 | 13.7 | 13.7 |
| The hour as a number | 1 | 12.9 | 12.2 |
| One wave | 2 | 4.0 | 2.6 |
| Two waves | 4 | 2.5 | 0.6 |
| A column for each hour | 23 | 8.3 | 1.6 |

![The chance of a return over 24 hours. The true chance is flat at 8 per cent by day and peaks at 25 per cent at one in the morning. The hour as a number gives a falling line. One wave rises and falls once and misses the peak. Two waves follow the peak closely and wobble a little by day.](03-clock.svg)
<p align="center">Figure 7: What each encoding lets a linear model say. The number line cannot join midnight to midnight.</p>

The plain hour is barely better than nothing, since a straight line cannot be high at both ends. The 23 separate columns can describe any shape, and with 1,000 orders they mostly describe noise: some hours of the night hold a dozen orders. The waves know something that the columns have to learn, namely that neighbouring hours resemble each other. Encoding a fact well means building in what you already know about it.

The hour hides one more trap. *Whose* hour? A buyer in Lisbon and a server in Frankfurt disagree, and only the buyer's is late at night. Store the moment in UTC and the buyer's time zone beside it, and compute the local hour from both, in one function that training and serving share. One of the incidents below shows the alternative.

### Words as columns

Shops write titles: "large blue vase, hand thrown". The oldest way of using them still makes a good first version. Choose a list of words, the *vocabulary*, and give each word a column that holds 1 if the title contains it. Three choices in that sentence can leak or drift.

The vocabulary is learned, so it comes from the training rows. Take the words that occur in at least, say, 20 training orders. Rarer ones cost a column each and say little. A word that is not on the list gets no column, in testing as in service, and it is worth adding one that counts how many such words the title has. When that count creeps up from month to month, the shops have started to sell something new.

The text itself has a history. Shops edit their titles, and they do it *because* of returns: "colour differs from photo" gets added after the fifth complaint. Training must read the title as it stood at checkout. If the order log kept a copy of the title for the invoice, you are lucky, and many do. The auction house later in this chapter was not so careful.

And the cleaning has to be the same code on both sides. Whether "Hand-thrown" is one word or two, and whether capitals and accents count, does not matter much, as long as training and serving agree. A learned embedding of the text follows the same rules, with one more: the model that produces the embedding is part of the feature. If its supplier releases a better one, all your stored vectors mean something else overnight, and that is a change of definition.

## The forecast and what came

An open-air pool wants to know each evening how many lifeguards to call in for tomorrow. (The pool is invented, and so are its visitors.) Visitors depend on the weather, so the weather is the obvious feature, and the weather archive is one download away. It holds the temperature that each day *reached*. On the evening before, nobody knows that number. The service will have a forecast.

### Python
```python
def make_lido_days(days=300, seed=14):
    """Made-up summer days at an open-air pool, as (forecast the evening before,
    temperature that came, visitors)."""
    rng = random.Random(seed)
    rows = []
    for _ in range(days):
        came = rng.gauss(22, 4)
        forecast = came + rng.gauss(0, 2.5)
        rows.append((forecast, came, 600 + 60 * (came - 22) + rng.gauss(0, 80)))
    return rows


def fit_line(xs, ys):
    """Slope and intercept of the least-squares line. The slope is 0 if all xs are equal."""
    mx, my = sum(xs) / len(xs), sum(ys) / len(ys)
    width = sum((x - mx) ** 2 for x in xs)
    slope = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / width if width else 0.0
    return slope, my - slope * mx
```

In this made-up world each extra degree brings 60 more visitors, and a forecast is wrong by 2.5 degrees in a typical case. I fitted a straight line on 300 summer days in two ways and tested both on 3,000 others.

| Line fitted on | Served with | Visitors per degree | Typical error |
| --- | --- | --- | --- |
| Temperature that came | Temperature that came (a fantasy) | 61 | 80 visitors |
| Temperature that came | Forecast | 61 | 172 visitors |
| Forecast | Forecast | 46 | 151 visitors |

The first row is what a test on the archive promises. The second is what the pool gets. The third is what it could have had with the right column, and the reason is worth a moment. The slope is smaller, 46 and not 61, because a forecast of 30 degrees is partly an error on the high side, and the day that follows is on average a little cooler than announced. A line fitted on forecasts learns how far to believe them. A line fitted on real temperatures believes every forecast completely. On the hottest announcements, 29 degrees and more, it expects 1,148 visitors where 998 come, so the pool pays for guards who watch an empty corner of the lawn.

This is a leak that no scan will flag, since temperature *should* be strong. It turns up wherever a feature is itself a prediction, or was at the time: expected delivery dates, planned staff numbers, sales targets, a patient's estimated length of stay. For each one ask whether the table holds the plan or the outcome that later replaced it.

The cure is to archive forecasts as they are issued, each with the time of issue and the day it is about. Those are the event time and the recorded time again, except that here the recorded time comes *first*. `known_figures` handles such a table without a change: the entry about Saturday that was recorded on Thursday evening is superseded by the one recorded on Friday. If no archive of forecasts exists, there is a stopgap. Take the real temperatures and spoil them with random errors of the size the forecaster admits to. That is cruder than the real thing, but the line learns some of the distrust it needs.

## A blank is an answer too

A field is empty for a reason, and the reason is often worth more than the value would have been. Buyers can rate each order from one to five stars. Suppose we use the stars given to the *previous* order, and find that 54% of rows have none.

| Why the rating is missing | What it suggests | How often a value turns up later |
| --- | --- | --- |
| There was no previous order | A new buyer | Never |
| The buyer did not bother | Perhaps unhappy: pleased people rate more | Rarely |
| The order has only just arrived | Nothing | Within days |
| The old phone app had no rating screen | The buyer's phone, and so perhaps their age | Never |

One word, "blank", covers four facts. If you can tell them apart, make them separate columns. If you cannot, at least say that something was missing.

### Python
```python
def learn_fill(values):
    """What to put in a blank, learned from the training rows. None marks a blank."""
    present = [v for v in values if v is not None]
    return sum(present) / len(present) if present else 0.0


def filled(value, fill):
    """The value, or the learned fill, and a flag that says which it was."""
    return (fill, 1.0) if value is None else (value, 0.0)
```

`learn_fill` is run once on the training rows and its result is saved with the model. `filled` returns two columns: a value and a flag.

I made up 20,000 buyers whose mood decides three things: the stars they would give, whether they give any, and whether they send things back. Happy buyers rate more. In this world 17.9% of the orders with a blank are returned and 10.3% of those with a rating.

| Treatment of the blank | AUC on 40,000 new rows | Returns predicted for blank rows (true: 17.6%) |
| --- | --- | --- |
| Leave those rows out of training, fill with the average in service | 0.551 | 9.0% |
| Fill with the average, 4.07 stars | 0.551 | 14.0% |
| Fill with 0 | 0.603 | 18.8% |
| Fill with the average, and add the flag | 0.615 | 17.9% |

Leaving out incomplete rows is the default of many tools, and it is the worst of the four. The model never meets the people who do not answer, and then gives them half of their real risk. Filling with the average claims that silent buyers are typically pleased. Zero does surprisingly well, but only by accident: it treats silence as an even worse rating than one star, which here points the right way. With a field where blanks are harmless, the same trick would do damage. The flag lets the data decide.

Now a small slip in the service: blanks arrive as 0 with no flag, because another team wrote the default. The AUC falls only to 0.603, so a dashboard that tracks ranking stays calm. But the average prediction jumps from 14% to 39%, and a policy that contacts everyone above 30% now contacts more than half of all buyers. Fill values are part of the model. Store them in the same file.

Finally, watch for blanks that give the answer away. Stars for *this* order are blank until it arrives and often blank for ever if it is sent back. As a training column, "no rating yet" is a fine predictor of returns, and at checkout it is true of everybody.

## Categories with thousands of values

A model cannot use "shop number 4,812" directly. One option is to replace each shop with its average result. Small shops are a problem, since a shop with one order and one complaint looks terrible.

Pull each average towards the overall one, and let shops with plenty of data keep their own:

$$\frac{\text{sum for the shop} + m \cdot \text{overall mean}}{\text{count for the shop} + m}$$

### Python
```python
def smoothed_means(rows, weight=20):
    """rows: list of (category, outcome). Returns category -> steadied average."""
    if not rows:
        return {}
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

The weight $m$ acts like $m$ imaginary orders at the overall rate, added to every shop. With an overall return rate of 10% and $m = 20$, here are four workshops, three of which had half their orders returned and one of which has had a single order:

| Orders | Returned | Raw rate | Steadied |
| --- | --- | --- | --- |
| 1 | 1 | 100% | $(1 + 2) / 21 = 14\%$ |
| 10 | 5 | 50% | $(5 + 2) / 30 = 23\%$ |
| 100 | 50 | 50% | $(50 + 2) / 120 = 43\%$ |
| 1,000 | 500 | 50% | $(500 + 2) / 1{,}020 = 49\%$ |

The steadied value grows towards the shop's own rate as the evidence grows. Unseen shops get the overall rate, which is exactly the steadied value for a shop with no orders.

Other ways to handle many categories are worth knowing, because the right one depends on the model.

| Method | How it works | Good for | Watch out for |
| --- | --- | --- | --- |
| One column per value | A 1 in the shop's own column | A few dozen values | 9,000 mostly empty columns |
| Group the rare ones | Shops with fewer than 50 orders become "small shop" | Any model | Loses detail about small shops |
| Hashing | Map each value to one of, say, 1,024 columns by a hash | Huge, changing sets of values | Unrelated values share a column |
| Count of rows | Replace the shop with its number of orders | Size matters more than identity | Says nothing about outcomes |
| Steadied average | As above | Trees and linear models alike | Leaks unless built carefully |
| Learned embedding | A short list of numbers per value, trained with the model | Neural networks, very many values | Needs plenty of data per value |

### How much steadying?

Between 10 and 100 is a common guess for $m$, and trying a few values on a validation set works. But the data already contains the answer, and seeing how makes the formula less mysterious.

Suppose every shop had the same true return rate, 13%. Their *observed* rates would still differ, by luck. For a shop with 32 orders, luck alone spreads the rate by about $\sqrt{0.13 \times 0.87 / 32} = 6$ points either way. If the observed rates spread about that much, there is nothing to learn from any shop's own history, and $m$ should be infinite. If they spread far more than luck allows, the shops really differ, and $m$ should be small. So measure the spread, subtract what luck explains, and call the remainder $\tau^2$, the true variance between shops. The weight that fits is

$$m = \frac{p(1-p)}{\tau^2} - 1$$

The fraction compares the noise in *one order* with the real differences between *shops*. It says how many of a shop's own orders it takes before they deserve as much trust as the overall average.

### Python
```python
def natural_weight(groups):
    """The steadying weight that the groups themselves suggest.

    groups is a list of (hits, count) pairs. Compares how much the groups' shares
    really vary with how much they would vary by luck alone. Returns infinity when
    luck explains everything.
    """
    groups = [(hits, n) for hits, n in groups if n]
    total = sum(n for _, n in groups)
    p = sum(hits for hits, _ in groups) / total if total else 0
    if p in (0, 1):
        return math.inf
    spread = sum(n * (hits / n - p) ** 2 for hits, n in groups)
    by_luck = (len(groups) - 1) * p * (1 - p)
    room = total - sum(n * n for _, n in groups) / total
    if spread <= by_luck or room <= 0:
        return math.inf
    between = (spread - by_luck) / room
    return max(p * (1 - p) / between - 1, 0.0)
```

On the 18,015 training rows it suggests 22 for the 590 shops that appear there and 13 for the 3,499 buyers. Buyers differ from each other more than shops do in this market, so their own history deserves trust sooner. The default of 5 in `order_features` was a guess, and too low. To see whether the suggestions are any good, I gave each test order the steadied rate of its shop, then of its buyer, for a range of weights, and measured the log loss.

![Log loss on later orders against the steadying weight from 0.5 to 1,000. Both curves are valleys. The one for shops is lowest near 20, and the one for buyers near 14. Dotted lines mark the suggested weights, 22 and 13, close to the bottoms. For buyers, weights under 4 are worse than giving everyone the overall rate.](03-weight-valley.svg)
<p align="center">Figure 8: The weight that the spread suggests, against the weight that worked best on later orders.</p>

Both suggestions land at the bottom of their valley, without a single look at the test. Two things in Figure 8 are worth remembering. The valleys are flat, so 15 or 30 would do as well as 22. And for buyers, who have few orders each, too little steadying is worse than no feature at all: with a weight of 3 the buyer's "own rate" loses to giving everybody 12.8%.

Give the model the count beside the steadied rate. A rate of 13% from a shop with 2,000 orders and a rate of 13% from one with none are different facts, and the rate alone cannot say so.

## The trap of leaving one out

"Never include a row's own outcome" suggests an easy fix: for each order, work out its shop's average from all the *other* orders. This is called leave-one-out, and it leaks in a subtle way.

Take a shop with 10 orders, 4 of them returned, with an overall rate of 0.1 and $m = 20$. For a returned order, the other nine hold 3 returns: $(3 + 2) / (9 + 20) = 5/29 \approx 0.172$. For a kept order, the other nine hold 4 returns: $(4 + 2) / 29 \approx 0.207$. Within this shop, every returned order gets a *lower* value than every kept one. A flexible model can learn the shop's threshold and separate the two perfectly in training, then find that the pattern vanishes on new orders, which all get the same value. Removing a row's own outcome changed its feature in a way that depends on that outcome.

![Five shops from the miniature market with 36 to 42 orders each. In every row a filled circle for the shop's returned orders lies to the left of an open circle for its kept orders. A dashed mark for new orders lies between them, close to the kept ones.](03-loo-split.svg)
<p align="center">Figure 9: Leave-one-out rates in five shops. Two values per shop, sorted by the answer. New orders get a third value, which training never saw.</p>

The size of this is easy to underrate, because on a simple model it does nothing. The listing has the trap itself and a small decision tree, which is the kind of model that can spring it.

### Python
```python
def leave_one_out_means(rows, weight=20):
    """The trap: each row's average over all the OTHER rows of its category.

    Needs at least one row, and a weight above zero.
    """
    overall = sum(outcome for _, outcome in rows) / len(rows)
    totals = {}
    for category, outcome in rows:
        total, count = totals.get(category, (0, 0))
        totals[category] = (total + outcome, count + 1)
    return [(totals[c][0] - outcome + weight * overall) / (totals[c][1] - 1 + weight)
            for c, outcome in rows]


def grow_tree(table, labels, depth=8, smallest=20):
    """A decision tree as nested tuples: (column, line, low side, high side), or a share.

    Each split is the one that leaves the outcomes within its two sides most alike.
    Needs at least one row.
    """
    n, hits = len(labels), sum(labels)
    best = (hits * hits / n + 1e-9, None, None)
    if depth and 0 < hits < n:
        for column in range(len(table[0])):
            order = sorted(range(n), key=lambda i: table[i][column])
            left = 0
            for place, i in enumerate(order[:-1], start=1):
                left += labels[i]
                value, after = table[i][column], table[order[place]][column]
                if value != after and smallest <= place <= n - smallest:
                    gain = left * left / place + (hits - left) ** 2 / (n - place)
                    if gain > best[0]:
                        best = (gain, column, (value + after) / 2)
    _, column, line = best
    if column is None:
        return hits / n
    low = [i for i in range(n) if table[i][column] <= line]
    high = [i for i in range(n) if table[i][column] > line]
    return (column, line, *(grow_tree([table[i] for i in side], [labels[i] for i in side],
                                      depth - 1, smallest) for side in (low, high)))


def tree_value(tree, row):
    while isinstance(tree, tuple):
        column, line, low, high = tree
        tree = low if row[column] <= line else high
    return tree
```

I gave the tree two columns, the shop's encoded rate and the shop's number of training orders, and compared four encodings on the miniature market. The right half of the table repeats the exercise with a column that means nothing at all: a random tag from 0 to 3,999 stuck on every order, encoded the same four ways and given to the logistic regression along with the price ratio.

| Encoding | Shops, tree: training AUC | Shops, tree: test AUC | Random tag, regression: training AUC | Random tag, regression: test AUC |
| --- | --- | --- | --- | --- |
| Plain steadied average | 0.722 | 0.644 | 0.854 | 0.516 |
| Leave one out | 0.817 | **0.497** | 0.562 | 0.567 |
| Out of fold | 0.686 | 0.624 | 0.562 | 0.567 |
| As of the moment | 0.681 | 0.623 | 0.561 | 0.567 |

The out-of-fold figures for shops are averages over eight ways of dealing the rows into folds; single ones ranged from 0.609 to 0.637 on the test, so differences of a point or two in that column mean nothing. The bold cell is another matter. With leave-one-out the tree looked by far the best of the four in training, and on new orders it is a coin toss: it had learned next to nothing about shops, only how to tell a returned order from a kept one by the size of a rounding step. The plain average fails in another place. Each tag has about five orders, so its average is largely the row's own label, and the regression gave a meaningless column the largest weight in the model. Price alone would have scored 0.567; adding a column of random numbers, badly encoded, cost it nearly all of that.

So neither shortcut is safe, and each looks fine in the experiment that would expose the other.

### Averages from the other folds

The safe versions break the link between a row's outcome and its feature. *Out-of-fold* encoding splits the training rows into parts and computes each part's averages from the other parts only, so a row's own outcome never touches its feature, and neither does anything chosen because of it.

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
<p align="center">Figure 10: Out-of-fold encoding. Each fold's averages come from the other four folds, so no row ever sees its own outcome.</p>

Libraries offer this under the name *target encoding*, and one of them has a sharp edge on purpose. In scikit-learn's `TargetEncoder`, `fit_transform(X, y)` gives the training rows out-of-fold values, while `fit(X, y).transform(X)` gives them plain averages. For most transformers the two calls are interchangeable. Here the second one is the trap in the first row of the table, and the documentation says so. Its default amount of steadying is also estimated from the data, in the spirit of `natural_weight`.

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

There is a wrinkle that the traces do not show. A return becomes known after 12 days on average and a kept order only after 30 days, so at any moment the newest known outcomes are nearly all returns. A shop that suddenly grows looks worse than it is for a few weeks. If your shops grow fast, wait the full 30 days for both, as `order_features` does.

This version needs no folds and matches the live service exactly, so it is the one to prefer whenever the data has a time order. Out-of-fold encoding is for data without one, such as photos or documents. The boosting library CatBoost uses the same idea on data with no clock at all: its authors put the rows in a random order, call that order an artificial time, and encode each row from the ones before it. Their paper makes the same case against leave-one-out, with an example in which a column that is the same for every row lets one threshold sort the training set perfectly.

## New shops and shared columns

Every week some forty workshops open. A shop with no orders gets the overall rate, which is the best guess if you know nothing else. You usually know something else. A new furniture maker is a furniture maker, and furniture comes back more often than prints.

### Python
```python
import hashlib


def hashed_column(value, columns=1024):
    """A column number for any value, the same on every machine and in every run."""
    digest = hashlib.sha256(str(value).encode()).digest()
    return int.from_bytes(digest[:8], "big") % columns


def nested_mean(hits, count, group_hits, group_count, overall, weight=20, group_weight=20):
    """A shop's steadied rate, pulled towards its craft's rate, itself pulled to the overall."""
    group = (group_hits + group_weight * overall) / (group_count + group_weight)
    return (hits + weight * group) / (count + weight)
```

`nested_mean` steadies in two steps: the craft's rate is pulled towards the overall one, and the shop's rate is pulled towards its craft's. Suppose the overall rate is 13%, and 95 of 500 furniture orders have come back. The craft's steadied rate is $(95 + 20 \times 0.13)/520 = 18.8\%$. A new furniture shop with 1 return in 2 orders gets $(1 + 20 \times 0.188)/22 = 21.6\%$, where the one-step version gives 16.4%. With 1,000 orders of its own the shop would hardly notice the difference. Nest only through groups that somebody could name to the shop's owner, since "shops like yours" must mean something when they ask why their score is high.

`hashed_column` solves a different problem: a column for every value, with no table of values to maintain. Any string goes to one of a fixed number of columns, including strings nobody has seen yet. The price is collisions. With 9,000 shops and 1,024 columns, each column holds 8.8 shops on average and the fullest holds 19, so a shop's weight is mostly about its neighbours. With 65,536 columns, 13% of the shops still share with somebody. That is acceptable when most values are rare and no single one matters, such as words in a product title, and poor when somebody will ask about a particular shop.

The function goes through SHA-256 when Python has a perfectly good `hash()` built in. The reason is one of the incidents later in this chapter, and you may enjoy guessing it first.

### Two keys at once

Some facts belong to a pair. This buyer has ordered from this potter four times and kept everything, which says more than either record alone. "Buyer and shop" is a category like any other, with a huge number of values: 5,000 buyers and 600 shops could form three million pairs, and the miniature market contains 30,818 of them.

Before building such a column, count how often it would have anything to say. In the miniature market, 84% of the orders after day 150 come from a buyer who has never ordered from that shop before, 11% from one who has done so once, and 5% from one with two or more earlier orders. An average over one order is almost pure noise, so a return rate for the pair can help on one row in twenty at best.

Two cheaper columns get most of the value. The *number* of earlier orders by this buyer at this shop needs no steadying and no labels, so it cannot leak an outcome, though it still needs an as-of count. A plain yes-or-no, "has bought here before", is easier still. If you do want the rate, nest it: pull the pair towards the buyer's own rate, which is itself pulled towards the overall one. `nested_mean` does that with the pair as the small group and the buyer as the large one.

Pairs also multiply the ways to go wrong. The key now has two parts, and a join on one of them alone still runs and returns numbers. The row count from the SQL section catches that one too: joining on the buyer alone gives several rows for each order.

## Fit on training rows only

Every step that *learns something from data* belongs inside the training rows. That includes more than models. The mean and spread used to scale a feature, the value used to fill blanks, the vocabulary of words for a text feature, the boundaries of bands, the list of "rare" shops grouped together: each is learned from data, and each leaks a little if learned from rows that include the test set.

For scaling, the amount is tiny. A scaler fitted on all rows shifts test features by a fraction of a percent and nobody notices. A vocabulary built from all text contains words that appear only in the test set, which a real model would never have seen. Learn every such step from the training rows, save it, and apply the saved version to validation, test and live data alike. Then filling a blank uses the same number everywhere, which also prevents the next problem.

One step of this kind is not tiny at all: *choosing the columns*. Suppose the marketplace runs a pilot with 120 workshops, of which 60 will leave within the year, and somebody exports 1,500 columns about them: survey answers, page visits, words in emails. The plan is to pick the ten columns that differ most between leavers and stayers, then judge a simple score by cross-validation, with each workshop scored only from the others. It sounds careful.

### Python
```python
def make_noise(rows=120, columns=1500, seed=0):
    """Columns of random numbers, and labels that have nothing to do with them."""
    rng = random.Random(seed)
    labels = [i % 2 for i in range(rows)]
    rng.shuffle(labels)
    return [[rng.gauss(0, 1) for _ in range(columns)] for _ in range(rows)], labels


def best_columns(table, labels, keep):
    """The columns whose averages differ most between the classes, as (column, direction).

    Both classes must be present."""
    ones = [row for row, label in zip(table, labels) if label]
    zeros = [row for row, label in zip(table, labels) if not label]
    gaps = [sum(a) / len(a) - sum(b) / len(b) for a, b in zip(zip(*ones), zip(*zeros))]
    top = sorted(range(len(gaps)), key=lambda c: -abs(gaps[c]))[:keep]
    return [(c, 1 if gaps[c] > 0 else -1) for c in top]


def cross_validated(table, labels, keep, choose_inside, folds=5):
    """AUC of a simple score, each row judged by the folds that do not hold it.

    choose_inside says whether columns are chosen again in every round, or once from all rows.
    """
    chosen = best_columns(table, labels, keep)
    scores = [0.0] * len(labels)
    for fold in range(folds):
        if choose_inside:
            seen = [i for i in range(len(labels)) if i % folds != fold]
            chosen = best_columns([table[i] for i in seen], [labels[i] for i in seen], keep)
        for i in range(fold, len(labels), folds):
            scores[i] = sum(sign * table[i][c] for c, sign in chosen)
    return auc(scores, labels)
```

To find out how careful, I filled all 1,500 columns with random numbers. There is nothing to find, and an honest evaluation must say 0.5.

![Two rows of 20 dots each on a scale of AUC from 0.3 to 1. When the columns are chosen once from all rows, the dots crowd between 0.87 and 0.92. When they are chosen again in each round, they scatter around 0.5, from 0.38 to 0.62.](03-noise-columns.svg)
<p align="center">Figure 11: Cross-validated AUC on pure noise, for 20 tables of 120 rows and 1,500 columns.</p>

Choosing the ten columns once, from all rows, and cross-validating afterwards gives an AUC of 0.89 on average. Choosing them again inside every round, from the rows that round may see, gives 0.51. With 20 columns instead of ten the false result is even better, about 0.96. Among 1,500 random columns there are always some that line up with 120 labels, including the labels of the rows that will be used as a test. By the time cross-validation starts, the answer is already in the choice.

This mistake has a history. In 2002 Christophe Ambroise and Geoffrey McLachlan showed it in studies that picked a handful of genes from thousands to recognise cancers. Results that had been reported with almost no errors had some once the genes were chosen inside each round. The arithmetic is the same whenever columns outnumber rows, and today columns are cheap: ask a language model for two hundred ideas for features, keep the best twenty by their score on all rows, and you have built the experiment above.

A rule that needs no judgement: put everything that looks at labels into one function that takes training rows and returns a fitted object, and let cross-validation call that function. If the choice of columns happened in a notebook last week, it is outside.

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

### Finding skew that is already there

Compare what the service logged with what the training pipeline rebuilds for the same requests.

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

How many requests does it take? To see a fault at least once with 95% confidence, look at about $3/q$ requests, where $q$ is the share it touches: 300 for a fault on 1% of requests, and 3,000 for one in a thousand. Pick them at random over a whole day, since faults such as the batch lag live at particular hours.

![Two designs. In the first, a nightly report feeds training and separate service code feeds the live model, and the two disagree. In the second, one set of feature definitions feeds both training, as of each moment, and the live service; the service also logs what it served, and the log feeds the next training run.](03-two-paths.svg)
<p align="center">Figure 12: Two copies of a feature drift apart. One definition, plus a log of what was served, keeps training and serving in step.</p>

### What six faults cost

Some skews are fatal and some hardly matter, and they are not the ones you would expect. For the miniature market I trained one good model on four columns: the shop's rate, the buyer's share with the weight of 13 from above, the log of the price ratio, and the buyer's orders in the last day. Its test AUC is 0.742. Then I damaged only what it was served.

| What the service got wrong | AUC | Returns expected (800 came back) | Returns in the top tenth |
| --- | --- | --- | --- |
| Nothing | 0.742 | 776 | 234 |
| Orders in the last day read from the nightly batch | 0.718 | 700 | 202 |
| Prices in pence instead of pounds on 2% of orders | 0.735 | 834 | 218 |
| New buyers given a share of 50% instead of 12.8% | 0.737 | 821 | 214 |
| The buyer store is down, so everyone gets 12.8% | 0.701 | 769 | 195 |
| Shop rates looked up under the wrong shop | 0.653 | 746 | 166 |
| The share passed as a plain number, not as log-odds | 0.713 | 3,098 | 203 |

Look at the last row. The ranking suffers less than it does when a store is down, and the service would tell the workshops to expect half of all orders back. In the third and fourth rows AUC moves by less than a point, while the top tenth loses 16 and 20 of its 234 returns, because the damaged rows are pushed straight to the top. A monitor on one measure will sleep through some of these. Comparing the values themselves finds all of them.

The wrong-shop row is the worst of the six, worse even than having no buyer history. A missing feature costs you what it knew. A wrong one also spends the trust that the model has in it.

### What staleness costs

Why serve a stale count at all? Because fresh ones cost money: a stream to run and somebody to be woken when it stops. The honest way to decide is to train the model with the feature at several ages, as if that were all the service could provide, and look at the curve.

![AUC on the last 90 days against the age of the buyer's one-day order count. It falls from 0.742 when fresh to 0.731 at two hours, 0.725 at four and 0.717 at nine hours, which is the value without the feature. It stays there up to 24 hours.](03-staleness.svg)
<p align="center">Figure 13: What the buyer's orders in the last day are worth, by how old the count is. The model was trained again for each age.</p>

This feature exists to catch people who order three vases to send two back, and they do it within a few hours. An hour's delay costs a sixth of what the feature adds, two hours cost more than two fifths, and after nine hours it is worth nothing. A nightly batch is a waste of a column. For the shop's return rate, which moves over months, the same curve would be flat for weeks and a stream would be a waste of money. Draw it for each feature that somebody wants "in real time", and ask what the difference between two points on the curve is worth per year.

### What it costs to serve a column

Engineers and modellers often argue about features without numbers. Four sums settle most of it. The figures below are for the full marketplace, and they are assumptions that you should replace with your own.

*Memory.* Twelve features of 8 bytes for each buyer are 96 bytes. With the key and the store's own bookkeeping, say 200 bytes, so 200,000 buyers need 40 megabytes. Adding every buyer's order times for exact windows, about five of them at 8 bytes each, costs another 8. At this size the exact window is practically free, and the buckets of Figure 6 would be a complication without a purpose. A site with a thousand times as many events decides differently.

*Writes.* The marketplace takes 30,000 orders a month, about 40 an hour, and in a busy hour perhaps 250. A fading counter needs one read and one write for each order. Any database manages that. A nightly batch rewrites all 200,000 rows, although only some 900 buyers did anything that day. Rewriting only the changed ones is 200 times less work, but then a fading or windowed value goes stale for the buyers who did nothing, and the reader has to age it, as `DecayedCount.read` does.

*Reads.* Checkout has a budget, say 100 milliseconds for the whole prediction. A lookup by key takes perhaps 5. Twelve features fetched one after the other take 60, and the same twelve grouped into one row for the buyer and one for the shop take 10. Group features by entity, and fetch each entity once. Chapter 6 deals with what to do when a lookup does not come back in time.

*Attention.* This is the largest and the least often counted. Suppose each feature needs an hour a month: a broken load, a question from another team, a changed source. Forty features take a week of somebody's time every month. If the refitting table later in this chapter says that ten of them do all the work, thirty of those hours buy nothing.

The four sums explain why a small model with ten good columns is often the right first release. They also show where the money goes, which is seldom where the argument was.

### Rebuild the past, or wait for it

When you invent a feature, its history can come from two places. *Backfilling* computes it for old rows from the event log, as of each moment. *Logging* starts computing it live today and waits. A log cannot lie about what the service knew, but it is slow: a feature that needs two full seasons in the training set needs two years. Backfilling is ready tonight and is as honest as your recorded times. Most teams should backfill to decide whether a feature is worth having, start logging it the same day, and compare the two on the first week of overlap with `skew_report`. If they agree, trust the backfill for the years before.

## A book of features

The lasting cure for skew is to define each feature once. Teams that run many models often keep a *feature store*: a shared catalogue of feature definitions that computes historical values for training, as of each moment, and current values for serving, from the same code. The idea fits on one page, and writing that page shows what matters in it.

### Python
```python
class FeatureBook:
    """One definition of each feature, used for training rows and for live requests."""

    def __init__(self):
        self.entries = {}

    def define(self, name, cutoff, default):
        """Register build(known, limit) as the only way to compute `name`.

        cutoff(moment) is how fresh the live value is; default is used when build
        returns None.
        """
        def register(build):
            if name in self.entries:
                raise ValueError(f"{name} already exists; a changed feature needs a new name")
            self.entries[name] = (build, cutoff, default)
            return build
        return register

    def row(self, events, moment):
        """Every feature for one buyer at one moment. Each event has a `recorded` time."""
        values = {}
        for name, (build, cutoff, default) in self.entries.items():
            limit = cutoff(moment)
            known = [e for e in events if e["recorded"] < limit]
            value = build(known, limit)
            values[name] = default if value is None else value
        return values


def live(moment):
    return moment


def nightly(moment, ready=3 / 24):
    """`batch_cutoff` for times written as day numbers."""
    midnight = math.floor(moment)
    return midnight if moment - midnight >= ready else midnight - 1


BUYER = FeatureBook()


@BUYER.define("orders_1d", cutoff=live, default=0)
def _(known, limit):
    return sum(e["kind"] == "order" and e["recorded"] >= limit - 1 for e in known)


@BUYER.define("days_since_last", cutoff=live, default=999.0)
def _(known, limit):
    times = [e["recorded"] for e in known if e["kind"] == "order"]
    return limit - max(times) if times else None


@BUYER.define("return_share", cutoff=nightly, default=0.13)
def _(known, limit, wait=30, overall=0.13, weight=13):
    orders = sum(e["kind"] == "order" and e["recorded"] + wait <= limit for e in known)
    returns = sum(e["kind"] == "return" and e["order_at"] + wait <= limit for e in known)
    return (returns + weight * overall) / (orders + weight)
```

The important line is the one that builds `known`. The book cuts the events at the feature's own limit *before* the feature's code sees them. The person who writes `return_share` does not have to remember to exclude the future, because no future is handed over. A rule that people must remember is broken on some Friday afternoon. A rule in the plumbing holds, as long as the `recorded` times are right.

Everything else follows from asking what training and serving must agree on: the code, the freshness, the default for no data, and the name. Freshness is written beside the definition, so a training row computes `return_share` as of last midnight without anybody having to know that it comes from a batch. A changed definition must get a new name, such as `return_share_v2`, since old models were trained on the old meaning and are still being served.

To test the claim, I replayed the miniature market as a service would meet it. Events arrived one at a time in the order they were recorded, for the buyers numbered below 400. At each of 2,042 checkouts after day 150 the service called `BUYER.row` with only what had arrived. Later, "training" called the same method with every event of the whole 540 days. `skew_report` found no difference in any feature on any request. Then I replaced the nightly cut-off of `return_share` with the exact moment in the training path only, and the report showed a difference on 1.7% of requests: the ones where a buyer's return or settled order fell between midnight and checkout.

What does the page leave out? Speed, mainly. Reading a buyer's full history for each request is fine for hundreds of events and hopeless for a workshop with 20,000 orders, so a real store keeps running totals, such as the fading counters above, and updates them as events arrive. That brings back a second code path, and with it the need for the replay test. Do not buy or build the large version until you have at least two models that share features. A small team gets most of the benefit from one library of functions, called by both paths, and a log of what was served.

### When a column has to change

Sooner or later a definition must move. The company starts to accept returns for 45 days, or cancelled orders stop counting as orders, or a supplier renames a field. Editing the function in place is the natural thing to do, and it changes the input of every model that is already live. The model was fitted when `orders_7d` included cancelled orders. From this afternoon it is told smaller numbers, for no reason in the world outside.

Treat the change as a small move of house, in four steps. Define the new version beside the old one, under a new name. Backfill it, and let the service log both for a week or two. Train a new model on the new column and release that model, which switches the column and the weights in the same moment. When no live model reads the old version any more, delete it. The last step is the one that gets forgotten. A list of which model reads which feature, produced by a script and not by memory, tells you when it is safe.

A change that you did *not* make needs the same thinking in reverse. When a source suddenly reports prices with tax, the service should convert them back to the old meaning first, so that today's model keeps working, and only then should anybody discuss which meaning is better. Chapter 7 is about noticing such changes. The feature's own contribution is a sentence, written down at the start, that says what the number means, in which unit, and with or without tax.

## Tests that catch a leak

Reading code finds some leaks. A program finds the rest, and it can run every night. The three tests here come at the problem from different sides. First, a suspect: a builder of the careless kind, written out.

### Python
```python
def careless_features(moment, history):
    """The buyer's totals, read without asking when anything was recorded."""
    orders = [e for e in history if e["kind"] == "order"]
    returns = [e for e in history if e["kind"] == "return"]
    return {
        "orders": len(orders),
        "raw_share": len(returns) / len(orders) if orders else 0.0,
        "orders_7d": sum(moment - 7 <= e["at"] <= moment for e in orders),
        "first_order": not any(e["at"] < moment for e in orders),
    }


def uses_the_future(build, history, moments):
    """Names of the features that change once everything not yet recorded is removed.

    build(moment, history) returns a dict of features.
    """
    guilty = set()
    for moment in moments:
        past = [e for e in history if e.get("recorded", e.get("at")) < moment]
        full, honest = build(moment, history), build(moment, past)
        guilty |= {name for name in full if full[name] != honest[name]}
    return sorted(guilty)


def shuffled_label_auc(encode, rows, seed=0):
    """How well a tree predicts meaningless outcomes from an encoding of (category, outcome) rows.

    About 0.5 means the encoding is safe. More means that it smuggles outcomes in.
    """
    rng = random.Random(seed)
    outcomes = [outcome for _, outcome in rows]
    rng.shuffle(outcomes)
    values = encode([(category, y) for (category, _), y in zip(rows, outcomes)])
    sizes = {}
    for category, _ in rows:
        sizes[category] = sizes.get(category, 0) + 1
    table = [(value, sizes[category]) for value, (category, _) in zip(values, rows)]
    order = rng.sample(range(len(rows)), len(rows))
    learn, judge = order[::2], order[1::2]
    tree = grow_tree([table[i] for i in learn], [outcomes[i] for i in learn])
    return auc([tree_value(tree, table[i]) for i in judge], [outcomes[i] for i in judge])
```

**Take the future away.** An honest feature gives the same value whether or not the future exists. So `uses_the_future` computes every feature twice for each moment, once from the whole log and once from a copy cut off at that moment, and names those that differ. On the buyer traced earlier, at day 65, `careless_features` is found guilty on `orders` and `raw_share`. Its `orders_7d` passes, although it contains a bug: it uses `<=` at the right-hand end and so counts an order placed at the moment itself. The bug shows only when an event falls exactly on the moment, so test at the times of the events. At day 64.5, the time of the buyer's fourth order, `orders_7d` is caught too. `order_features` passes at every one of them. The test needs no labels, no model and no live service, which makes it the one to write first.

**Shuffle the labels.** An encoding that uses outcomes can smuggle them in even without a clock. `shuffled_label_auc` deals the outcomes out again at random, so that nothing can be predicted, encodes the categories with your code, trains a tree on half of the rows and scores it on the other half. Anything clearly above 0.5 is the encoding's own doing. This tests the *code* and not the data: a raw column that was filled in because of the outcome sails through, since its values were not shuffled.

**Compare with the log.** `skew_report` from the last section sets the rebuilt value against the served one. It is the strictest of all, and the latest, because it needs a service that is already running, if only in shadow mode.

I planted four faults in the miniature market and added one honest column. Each test then had its chance.

| Column | Alone, AUC | Changes when the future is removed | AUC on shuffled labels | Differs from the log |
| --- | --- | --- | --- | --- |
| Days since the order was updated | **0.97** | **100%** | no labels used | **100%** |
| Buyer's share, from today's totals | 0.81 | **100%** | **0.77** | **100%** |
| Shop's rate, leave one out | 0.66 | **94%** | **0.74** | **94%** |
| Orders in the last day, exact, but served nightly | 0.57 | 0% | no labels used | **13%** |
| Shop's rate as of the moment, honest | 0.65 | 0% | 0.50 | 0% |

The bold cells are alarms. The scan of single features, which is the usual advice, caught one fault of four at its limit of 0.9. The future test caught three, and it is silent on the fourth because the fourth is not a leak: nothing about it comes from the future, and the service merely sees something older. Only the log knows that. No test raised a false alarm on the honest column.

Put them in this order. The future test runs on every change to feature code. The shuffled labels run whenever an encoding or a selection step changes. The scan runs on every new training table, because it takes a second. The log comparison runs from the first day of shadow mode and never stops.

### What none of the tests can see

All three tests compare a column with itself, under other conditions. There are faults they pass over in silence, and each needs a person with a question.

*The recorded time is wrong.* If a clerk types "Monday" on Thursday and the system keeps only Monday, the future test cuts the log at the wrong place and finds nothing. Compare the order of the row ids with the order of the dates: ids that go up while dates jump back give the late entries away.

*The rows were chosen with hindsight.* A training table of "completed orders" leaves out those that were cancelled after checkout, and at checkout nobody knows which those will be. The columns are all honest and the table is not. Count the rows for one past day in the training table, and compare with the number of predictions the service would have made on that day.

*The label is defined by the feature.* If support staff mark an order as "problematic" whenever its price ratio is above 2, a model will discover the rule and score wonderfully. Ask who or what decides the label, and what they were looking at when they did.

*The same case appears twice under two names.* An order that was split into two parcels makes two rows with the same buyer, minute and fate. Count rows that agree in everything except the id.

I know of no program that finds all of these. An hour with ten random rows does well, though: pick them blindly, and for each cell tell a colleague where the number came from and when. It is slow and slightly embarrassing, and by the seventh row something usually turns up.

Here is how one such row went, in an invented session with an order placed on 3 May at 21:14.

| Cell | Value | "Where did it come from, and when?" | Verdict |
| --- | --- | --- | --- |
| `price_ratio` | 1.31 | The price is on the invoice. The usual price is the median for mugs, "from the price table". Which day's table? | The table is rebuilt every Sunday and overwritten, so the value is from last week. Ask for the old ones |
| `orders_7d` | 1 | The order log. One order on 29 April | Fine |
| `return_share` | 0.19 | The log and the returns. One return, for an order placed on 2 March | Fine. The return was recorded on 20 March |
| `delivery_days` | 6 | "The promised delivery time." It arrived on 9 May, which is six days | A leak. The promise was 4 days, and the field is updated on arrival |
| `gift` | blank | The buyer ticks a box | Blank in every row before 12 April, when the box was added. It is a date in disguise |

Three questions out of five cells, and none of them would have come up by looking at column names. `delivery_days` had an AUC of 0.58 on its own, far below any alarm. Late parcels come back more often, so it was a genuine cause of returns, known a week too late.

### A test that costs a week

One more check needs no code. Hold back the newest settled week, freeze the model and the training table, and wait a week. Then rebuild the features for the held-back week from today's database and compare the scores with last week's. If yesterday's rows have changed their features overnight, something in your sources is still being edited, and your training set is a photograph of a moving object. The culprits are usually corrections and backfills. This finds them for tables you did not know anybody edited.

## What is each feature worth?

Every column has a running cost: a query, a stream, a monitor, a paragraph in the documentation, one more thing that can be null at night. Features are added in an afternoon and stay for years. Two measurements tell you which of them earn their keep, and they answer different questions.

### Python
```python
def drop_when_shuffled(weights, table, labels, column, rounds=5, seed=0):
    """How much AUC the fitted model loses when one column is shuffled among the rows."""
    rng = random.Random(seed)
    before, lost = auc(predict(weights, table), labels), 0.0
    for _ in range(rounds):
        values = [row[column] for row in table]
        rng.shuffle(values)
        mixed = [(*row[:column], v, *row[column + 1:]) for row, v in zip(table, values)]
        lost += before - auc(predict(weights, mixed), labels)
    return lost / rounds
```

*Shuffling* leaves the model alone and scrambles one column of the test rows. It asks how much this model leans on the column. *Refitting* trains a new model without the column and compares. It asks what you would lose by removing it. Here are both for the miniature market, first with the four good columns and a useless one, the flag "ordered on a Monday"; then again after a colleague adds a sixth column, the same shop rate steadied with a weight of 30 where the first uses 20.

| Column | Lost when shuffled | Lost when refitted without it | With the copy present: shuffled | With the copy present: refitted |
| --- | --- | --- | --- | --- |
| Shop's rate | 0.096 | 0.054 | 0.000 | 0.000 |
| Shop's rate, the copy | | | 0.094 | 0.001 |
| Buyer's share | 0.080 | 0.042 | 0.079 | 0.042 |
| Orders in the last day | 0.035 | 0.025 | 0.035 | 0.025 |
| Price ratio | 0.016 | 0.010 | 0.016 | 0.010 |
| Ordered on a Monday | 0.000 | 0.000 | 0.000 | 0.000 |

With the copy in place, shuffling says that the original is worthless and the copy vital. Refitting says that either one can go. Both statements are true of the same model. The danger is in how they are used: a team that removes "all columns with zero importance" is safe here, and a team that sees 0.000 beside both columns under *refitting*, and removes both, loses 0.054. Remove one column at a time and measure again.

Whichever you use, read the table with the price next to it. The price ratio is worth one point of AUC and costs nothing to compute at checkout. The one-day count is worth two and a half and needs a stream. The Monday flag is worth nothing and still has to be maintained. A useful custom is to run the refitting table twice a year and to delete whatever does not show up, starting with the most expensive. Nobody has ever complained that a feature they had forgotten was gone.

## Case: the trees that fell in the past

A city looks after 8,000 street trees. In a normal year about 70 of them fall or drop a main limb, onto a pavement, a tram wire or a parked car. Every autumn a tree surgeon has time to climb and inspect 400, and can prune or brace a tree that is failing. The city wants a model to choose the 400. The city and its figures are invented; the fault at the centre of the story is common wherever broken things are replaced.

The tree register lists the kind of tree at each place, the year it was planted, and whether its roots are under paving. The emergency log has every failure since 2016. The analyst made one row for each place and each year from 2016 to 2025, with the label "failed in that year", and joined the register. On the training data the model scored an AUC of 0.98. Several people had said that the age of a tree explains a lot.

She was suspicious, and drew the failure rate by age before drawing any conclusions.

![Pairs of bars for six age bands. With today's register, trees under 10 years old fail at 8.5 per cent a year and all older ones at zero. With the register of that year, the rate climbs from 0.1 per cent under 10 years to 2.4 per cent at 70 and over.](03-tree-ages.svg)
<p align="center">Figure 14: Failure rate by age, from the same failures. The grey bars use the register as it stands today.</p>

According to the grey bars, saplings fall over and old trees never do. The register was telling the truth, about today. When a tree fails, it is felled, a young maple is planted in the same spot, and the register is updated. So every tree that fell in 2019 appears in the register as a maple planted in 2019. The label had been written into the feature by a man with a spade.

There had been a warning. About 3,200 rows had a *negative* age, because a tree planted in 2023 was being joined to rows for 2018. The import script turned negative ages into zero, with the comment "bad data". An impossible value is a message from the pipeline. Find out what it means before you clean it.

### Python
```python
def yearly_risk(kind, age, paved):
    """Chance that a street tree falls or drops a main limb in a year, in the made-up city."""
    if kind == "poplar":
        base = 0.004 * math.exp((age - 50) / 22)
    else:
        base = 0.0012 * math.exp((age - 20) / 30)
    return min(0.5, base * (2.0 if paved else 1.0))


def make_street_trees(places=8000, first=2016, last=2026, seed=8):
    """Made-up street trees. Returns (lives, falls).

    lives[i] lists the trees that have stood at place i, as (kind, year planted, paved?).
    A tree that fails is felled and a young maple takes its place. falls holds (i, year) pairs.
    """
    rng = random.Random(seed)
    lives, falls = [], set()
    for i in range(places):
        poplar = rng.random() < 0.55
        planted = rng.randint(1930, 1975) if poplar else rng.randint(1976, 2015)
        paved = rng.random() < 0.4
        life = [("poplar" if poplar else "maple", planted, paved)]
        for year in range(first, last + 1):
            kind, planted, _ = life[-1]
            if rng.random() < yearly_risk(kind, year - planted, paved):
                falls.add((i, year))
                life.append(("maple", year, paved))
        lives.append(life)
    return lives, falls


def standing_in(life, year):
    """The tree that stood at this place at the start of the year."""
    earlier = [tree for tree in life if tree[1] < year]
    return earlier[-1] if earlier else life[0]
```

`make_street_trees` imitates the city, and `standing_in` gives the tree that stood at a place at the start of a given year. The table compares the two models on a year neither had seen, 2026, in which 75 trees failed.

| How 400 trees are chosen | AUC for 2026 | Failures among the 400 | Expected on average |
| --- | --- | --- | --- |
| At random | 0.50 | | 3.9 |
| Model on today's register | 0.27 | 0 | 0.4 |
| Oldest first, no model | | 14 | 15.6 |
| Model on the register of each year | 0.75 | 16 | 18.4 |

The leaky model is worse than useless. It sends the tree surgeon up the youngest trees in the city, which are the safest, and does ten times worse than picking places out of a hat. The last column averages over luck, using the true risks that only the author of a made-up world has.

### Getting the old register back

No copies of the old register existed. Nearly everything could be rebuilt from the felling orders, though, because each one says what was *taken down*. The analyst walked backwards from today's register, undoing one replacement at a time. For 15% of the replaced trees, the crew had not written down what they removed.

A colleague offered to fill those gaps with "poplar, 1950", the typical case. Look at what that would do. The gaps exist only for places where a tree failed, so a planting year of exactly 1950 would become a mark carried mostly by failures, and a decision tree would find it within seconds. *A fill rule that applies only to one outcome is a leak.* Leaving those places out was better. Failures are then under-counted by about 15%, evenly across ages as far as anyone could tell, so the order of the list was unaffected, and the predicted chances were scaled up to match. On the made-up city that model expects 18.5 failures in its 400, as good as with perfect records.

### What was launched

The honest model beat "oldest first" by 2.8 failures a year. With a failure costing the city about £9,000 in clearance, repairs and claims, that is some £25,000 a year if every inspection prevents one, for a model that somebody has to look after. The city decided it was worth it, narrowly, and mostly for a different reason: the model could say *why* a tree was on the list, and the crews had begun to correct it. One of them pointed out that a whole street listed as open ground had been paved over in the nineties.

Two decisions about features came out of the trial. The number of past inspections was left out. It predicted failures, because crews had been sent where somebody was worried, but a model that uses it learns the old plan and repeats it. And from that autumn the register keeps every row: a felled tree gets an end date instead of being overwritten. The change took a database administrator one afternoon, ten years late.

The trial itself was judged over two winters on serious defects found per hundred trees climbed, because failures alone are too few to compare. In half of the districts the crews used the list, and in the other half their usual plan.

## Case: a herd of 240 cows

A dairy farm milks 240 cows with robots, and every milking measures the milk's electrical conductivity. Conductivity tends to rise when a cow has mastitis, an infection of the udder, because salts leak into the milk. The sooner it is treated, the better for the cow. Each morning a farm hand has time to examine six cows by hand. Which six? The farm, its measurements and the results below are made up.

The label for a cow on a given day is "treatment starts within the next two days". Over a season there were 193 cases, 177 of them in the period used for the test.

The obvious feature is the reading. Examining the six highest each morning found 26 of the 177 cases in time. The trouble is that cows differ: one healthy cow reads 5.8 all year, and another is ill at 5.2.

### Python
```python
from statistics import median


def make_herd(cows=240, days=300, seed=12):
    """Made-up milk conductivity, readings[cow][day], and cases as
    (cow, day treated, day the treatment was typed in)."""
    rng = random.Random(seed)
    weather = [0.0]
    for _ in range(days - 1):
        weather.append(0.7 * weather[-1] + rng.gauss(0, 0.2))     # moves the whole herd
    readings, cases = [], []
    for cow in range(cows):
        usual, weak = rng.gauss(4.9, 0.45), rng.gammavariate(1.2, 1)
        swing, treated, row = 0.0, None, []
        for day in range(days):
            swing = 0.6 * swing + rng.gauss(0, 0.15)
            if treated is None and rng.random() < 0.0025 * weak:
                treated = day + 3                                  # noticed three days on
            rise = 0.0
            if treated is not None:
                gap = day - treated
                rise = {-3: 0.05, -2: 0.25, -1: 0.45}.get(gap, math.exp(-max(0, gap) / 4))
                if gap == 0:
                    cases.append((cow, day, day + rng.choice((0, 0, 1, 2, 3))))
                if gap >= 21:
                    treated = None
            row.append(usual + weather[day] + swing + rise + rng.gauss(0, 0.1))
        readings.append(row)
    return readings, cases


def above_own_usual(values, day, length=10, skip=1):
    """Today's value minus the median of the `length` days that ended `skip` days ago."""
    past = values[max(0, day - skip - length + 1):max(0, day - skip + 1)]
    return values[day] - median(past) if past else 0.0
```

`above_own_usual` compares a cow with herself: today's reading minus the median of her ten previous days. Its `skip` keeps today out of the comparison, since a value should not be part of its own yardstick.

| Column | AUC | Cases found by six examinations a day |
| --- | --- | --- |
| The reading | 0.651 | 26 of 177 |
| The reading, less the middle cow's reading that day | 0.671 | 26 of 177 |
| Above her own usual | 0.764 | 95 of 177 |
| Above her own usual, less the herd | 0.862 | 95 of 177 |

The step from 26 to 95 cost no new sensor, no model and one line of arithmetic.

The last two rows hold a puzzle. Subtracting the herd's movement (hot days raise every cow's reading) lifts the AUC by ten points and finds not a single extra case. Why? On any one morning the herd's shift is the same for every cow, so it cannot change *who is in the top six*. AUC compares cows across different days, and there the shift matters a great deal.

![Two charts of one cow over 39 days. Above, her conductivity wanders between 3.7 and 5.9 along with a dashed line for the middle cow. Below, her reading against her own past, less the herd, stays near zero and rises through the two shaded days before treatment.](03-cow.svg)
<p align="center">Figure 15: One cow of the made-up herd. The weather moves both lines above. Below, what is left is her own.</p>

It mattered for the farm the moment they changed the plan. The hand asked for a buzzer in place of a list: ring when a cow is above some line, and leave him alone otherwise. With one fixed line set to give six alarms a day on average, the column without the herd correction rang for 196 cows on one hot day and stayed silent on 137 days of the season. It found 52 cases. With the correction it never rang for more than 13, and found 97. A feature is good or bad *for a use*. If the decision ranks things within a day, corrections common to the day are wasted effort. If it compares across days, they are the whole game.

### Two leaks in the cowshed

The first draft had an AUC of 0.99. One of its columns was the tank that the milk went to. Milk from a treated cow must not be sold, so it is sent to a separate tank from the first treatment on, and sometimes from the evening before, when the farmer already had his suspicions. The column was known "at the moment", strictly speaking. It recorded the farmer's own diagnosis. A model that repeats what he has already decided saves nobody any time.

The second leak was in the *rows* and not in the columns. Cows under treatment are left out of the training data, which is right, since nobody needs to be told about them. But treatments are written on a clipboard and typed in up to three days later, with the correct date. The training job, reading the finished records, removed every treated cow from the day of treatment. The morning list could only remove those already typed in. In a replay, 166 of the season's 1,608 examinations, one in ten, went to cows that were already being treated, and the farm hand began to trust the list less. The rule that chooses the rows must use what was known at the time, just like the columns. Here the cure was not in the data at all. A tablet was screwed to the wall beside the medicine cabinet.

## Case: an auction house

A regional auction house sells about 60 lots a month: clocks, paintings, silver. A specialist writes a first guess for each lot, which goes into the printed catalogue. Guesses that are far too low offend sellers, and guesses far too high leave lots unsold. The house wants a second opinion before printing, to pick the ten lots a month that deserve another look. It is invented, as are its prices.

The target is a price and not a yes or no, and prices multiply, so everything is done in logs. A typical miss is given as a percentage: with the specialist's guess alone, corrected for its overall lean, half of all lots end up more than 53% away in one direction or the other. Auctions are like that.

The strongest extra fact is the maker's record. There are about 900 makers, and the middle one has only four lots in eight years. `as_of_means` works on prices as well as on yes and no, and the steadying matters just as much.

### Python
```python
def make_lots(lots=6000, makers=900, days=2920, seed=21):
    """Made-up auction lots in time order: (day, maker, first guess, price), prices as logs.

    A maker's prices drift over the years. The first guess follows them too timidly.
    """
    rng = random.Random(seed)
    fame = [rng.gauss(0, 0.7) for _ in range(makers)]
    trend = [rng.gauss(0, 0.12) for _ in range(makers)]
    busy = [rng.lognormvariate(0, 1.2) for _ in range(makers)]
    sales = sorted(rng.choice(range(20, days, 30)) for _ in range(lots))
    rows = []
    for day, maker in zip(sales, rng.choices(range(makers), busy, k=lots)):
        level = fame[maker] + trend[maker] * day / 365
        piece = rng.gauss(0, 0.35) + rng.gauss(0, 0.4)
        guess = 5.5 + 0.55 * level + 0.8 * piece + rng.gauss(0, 0.35)
        rows.append((day, maker, guess, 5.5 + level + piece + rng.gauss(0, 0.35)))
    return rows


def words_added_later(printed, today):
    """Words in today's version of each text that the version at the time did not have,
    with the number of texts they were added to, commonest first."""
    counts = {}
    for before, after in zip(printed, today):
        for word in set(after.lower().split()) - set(before.lower().split()):
            counts[word] = counts.get(word, 0) + 1
    return sorted(counts.items(), key=lambda pair: (-pair[1], pair[0]))
```

| Column added to the guess | Typical miss in testing | Typical miss live |
| --- | --- | --- |
| None | 53% | 53% |
| Maker's average over the whole file | 41% | 48% |
| Maker's average as of the sale | 45% | 45% |

The second row is the marketplace story again, in money. An average over the whole file includes the lot itself, for makers with four lots a quarter of the evidence, and it knows which makers became fashionable *later*.

The leak that nearly went unnoticed was in the words. (This part is a story; only the prices were simulated.) The house keeps a description for each lot, and somebody proposed feeding it to the model. In testing, the typical miss fell by a third. The most useful words turned out to be "record", "museum" and "acclaimed".

Descriptions are edited after a sale. When a clock fetches four times its guess, the website text becomes "sold for a record price", and the marketing team adds the museum that bought it. The printed catalogue said "walnut, eight-day movement, one foot replaced". Nobody had thought of a text as something with a history.

The check needs only the old version. The house had every catalogue as a file for the printer, so `words_added_later` could set the two texts of each lot side by side and count the words that only today's version has. Three lots are enough to show it: printed "walnut clock", "silver spoon" and "oak clock", now "walnut clock sold for record price", "silver spoon" and "oak clock record". The function returns "record" with a count of 2, then "for", "price" and "sold" with 1 each. On eight years of catalogues the head of that list was a confession. The model was then trained on the printed texts, and the descriptions earned an honest but modest gain.

For the decision, the model's second opinion was compared with the guess, and the ten lots with the largest disagreement went back to the specialist. In the last two years of the made-up file, 46% of the lots picked this way had a guess that was wrong by a factor of two or more, against 27% of the others. The first month was run on paper only. The specialist was shown the ten lots without being told which way the model leaned, so that her second guess would be hers, and that habit stayed after launch. The house judges the system on one number a year: the share of lots that sell within a factor of two of the printed guess. In the made-up file that share is 70%, and moving only the ten picked guesses halfway towards the model's opinion lifts it to 73%.

## Four incidents

These stories are invented. The faults are ordinary, and none of the four produced an error message.

### The shops that changed places

The returns model used hashed columns for the shops, 65,536 of them. The code was one line: `hash(shop_name) % 65536`.

| Time | What happened |
| --- | --- |
| Monday 09:00 | The model is trained. Test AUC 0.76 |
| Monday 14:00 | It is deployed. The live scores look lifeless, all close to the average |
| Tuesday | Two engineers compare the model file in the service with the one from training. The files are identical |
| Wednesday | A service process is restarted and *different* shops become risky |
| Thursday | Somebody prints `hash("Kiln and Clay")` in two terminals and gets two numbers |

*Believed:* the model file was damaged on the way. *True:* Python mixes a random value, new for every process, into the hashes of strings. It is a protection against people who send keys chosen to collide. Training learned a weight for column 40,112, and the service looked for the same shop in column 7,305. Every restart shuffled the shops again.

The fix is `hashed_column`, which gives the same answer everywhere. The check that would have caught it is the one worth keeping: a file of ten entities with their full feature rows, computed at training time and shipped with the model. The service computes the same ten rows when it starts, and refuses to start if one of them differs.

### The day everything was recorded

The marketplace moved to a new database one weekend. The import wrote every old row again, and the column `recorded_at` was filled in by the database, as always, with the current time.

Nothing broke. Five weeks later the yearly feature review came round. Its table said that the buyer's share was blank on 67% of the training rows, and that on its own it scored 0.57 where it had scored 0.62 a year before. The house rule was to drop columns that are blank on more than half of the rows. It was dropped, along with a note that buyers' histories "no longer seem to matter".

*Believed:* customers had changed. *True:* as far as the as-of join could tell, nobody had any history before the weekend of the move, because all of it had been recorded on that weekend.

![Share of orders whose buyer seems to have no earlier order, by month. What was known at the time falls from 64 per cent in the first month to 2 per cent. After the move, by recorded time, it is 100 per cent for eleven months and then drops at once to the true value.](03-migration.svg)
<p align="center">Figure 16: The miniature market, moved to a new database after eleven months. The step is the move.</p>

I repeated the move on the miniature market. Keeping the damaged column would have cost nearly nothing, since the last third of the training rows was intact and the model learned from those: a live AUC of 0.716 against 0.717. Dropping it cost five points, down to 0.668. The faulty data did little harm. The conclusion drawn from it did.

The repair was to copy the old system's timestamps into a column of their own. The check is Figure 16 itself: for every feature, plot the share of blanks by month. Real behaviour drifts. Steps are made by engineers.

### A buyer called guest

In June the site began to let people order without an account. The order table needs a buyer number, so all of these orders got number 0.

By the second day, buyer 0 had placed 410 orders in 24 hours. In the miniature's model each order in the last day adds 0.72 to the log-odds, so 410 of them make a return as certain as arithmetic allows. The support desk was handed a list of the hundred riskiest orders, and all hundred were guests. It spent the day phoning people about vases they were perfectly sure of.

*Believed:* guests are a risky crowd, so perhaps guest checkout was a mistake. A meeting was held about it. *True:* nobody knew anything about guests, and the features said the opposite of "unknown" with great confidence.

Buyer 0 now becomes `None` at the edge of the system, and every feature gets its default, together with a flag that says "no account". Two checks would have caught it. Cap counts at the largest value seen in training, so that an absurd input cannot produce an absurd score. And for every key that you join on, print the share of rows that the commonest value holds. If one buyer has 3% of all orders, that buyer is not a person.

### Half past one, twice

A late-night column, built as in Figure 7, had worked all winter. In April its weight in the refitting table fell by a third.

The training job took the hour from the buyer's local time. The service took it from the server's clock, which runs on UTC. In winter the two agree in Britain. On the last Sunday in March the clocks went forward, and from then on the service was an hour behind: an order at 00:30 was scored as 23:30. For the four winter months in which the feature was built, tested and launched, no comparison could have shown a difference.

A second fault waited until autumn. On the last Sunday in October the clocks go back at 2 a.m., so the hour from 1 to 2 happens twice. An event at 01:50 before the change and one at 01:10 after it are in the wrong order if they are sorted by local time. `bisect_left` needs a sorted history, and on an unsorted one it returns a wrong answer without complaint.

The rule is short. Store and compare moments in UTC, and turn them into local time only to read an hour or a date off them, in one shared function. Then test that function on the two days of the year when it matters, along with 29 February and the last minute of December.

## People behind the columns

### Those who know

The best features usually come from people who do the job already. Sit beside someone from the support desk while she decides which orders to phone about, and ask what she looks at. "If they asked the shop two questions about size, I call them." That is a column nobody had thought of, and it is known at checkout. Ask three things about each fact she mentions: when did you learn it, where is it written down, and have you ever seen it be wrong? The first question finds leaks before they exist. A fact that she always learns from the return itself is not a feature, however well it predicts.

### Those who are described

`return_share` is a judgement about a person, and it pays to ask who has a high one. People whose bodies or homes are far from the average fit are likely to return more, and so are people who cannot see a photograph well. The share does not say "unreliable". It may say "poorly served". What happens next decides whether that is a problem. The marketplace uses the score to offer a call that prevents a wrong order, which helps exactly these people. The same column in a rule that refuses orders or asks for a deposit would punish them. So write the permitted use beside the feature, and treat a new use as a new decision that somebody has to make.

Some columns say more than their name. A postcode, a phone model or a preferred delivery day can stand in for income, origin or religion. A quick test uses a tool from this chapter: if you hold the sensitive fact for a consenting sample, compute `auc` of the column against it. A value near 0.5 is reassuring, and 0.8 means that you are using the sensitive fact under another name, whatever the column is called. In the European Union this is also a legal question. The Court of Justice held in 2022, in a case about a published declaration that named an official's partner, that data from which something sensitive can be deduced deserve the same protection as data that state it. "We never stored it" is not an answer if a feature gives it away. Ask someone qualified before you find out.

### Those who are rated

A workshop's return rate follows it around. A potter whose courier dropped a crate in March carries those returns in her rate for a year, and buyers of hers get phone calls that make them hesitate. Three design choices make this fairer, and they improve the feature too. Let old evidence fade, with a half-life that you can defend. Leave out what was not her doing: returns marked "damaged in transit" belong to a column about couriers. And show her the number, with its ingredients: "9 of your last 120 settled orders came back, which counts as 8.3% after steadying." If you would be embarrassed to show a rated person the column, that says something about the column.

### Those who leave

This chapter asked you to keep histories and never to overwrite. A person who closes an account may ask to be deleted, and an append-only log makes that awkward unless you planned for it. Keep the link between a name and its pseudonym in one place, so that removing it cuts every event loose. Give every feature a longest window, and let events expire after it; if nothing looks back further than a year, a five-year log is a risk without a benefit. And keep totals for shops separately from the events, so that a shop's rate does not change when one buyer leaves.

## The card, the plan and the review

### A feature card, filled in

A feature that lives for years will outlast the people who remember why it is there. This card for the buyer's share takes ten minutes to fill in, and each line answers a question that somebody will otherwise spend a day on.

| Field | Entry |
| --- | --- |
| Name and version | `return_share`, version 2. Version 1 had a weight of 5 |
| Meaning in one sentence | The share of this buyer's settled orders that came back, pulled towards 13% by 13 imaginary orders |
| Entity and moment | Buyer, at checkout |
| Source and recorded time | Order log and return log, `recorded_at` as set by the source system, not by the import |
| Window | All orders whose 30-day return window has closed |
| Fresh as of | Last midnight, ready at 03:00 |
| Default | 0.13 for a buyer with no settled orders or no account |
| Range seen in training | 0.03 to 0.46; alarm outside it |
| Worth | 0.042 of AUC when refitted without it, last measured in spring |
| Permitted use | Deciding whom to offer a confirmation call. Not for refusing orders or setting prices |
| Known gaps | Returns agreed by phone are entered by hand, up to two days late |
| Owner | The returns team, by name |

Three lines are easy to skip and matter most: where the recorded time comes from, the freshness, and the permitted use.

### Five weeks

Here is a plan for a first honest feature set, for two engineers and a few hours a week of somebody from the support desk.

| Week | Work | Finished when |
| --- | --- | --- |
| 1 | Sit with the people who do the job. List thirty candidate facts, each with when it is known and where it is recorded | Ten are struck out because nobody can say when they are known |
| 2 | Find the histories. Start snapshots or logs for tables that overwrite. Write the as-of join, and check its row count | One hundred rows rebuilt by hand agree with the join |
| 3 | Write each feature once, with its cut-off and default. Run the future test at the times of real events | The test passes for every feature, and is shown to fail on a planted fault |
| 4 | Train, refit without each column, drop what earns nothing. Scan for suspects and read the top fifty rows | Every remaining column has a card |
| 5 | Shadow mode. Log what is served, compare it with a rebuild every morning | Three mornings in a row with no unexplained difference |

Week 2 is where plans slip. The first discovery is usually that an important table has no history, and then the clock starts from the day you begin to record it. Start recording before you are sure you need it.

### Reviewing somebody else's features

Ask these about every column. They are in the order in which they pay off.

| Question | Why it is asked |
| --- | --- |
| Finish the sentence: "at checkout we know this because..." | If nobody can finish it, stop |
| What is the value for an order placed one second ago? | Fields that later events fill in show up as blank or constant |
| Which timestamp decides whether an event counts? | "The date" usually turns out to be the event time |
| Who can edit this table after the fact? | People, imports and correction jobs all rewrite history |
| Do as many rows come out of the join as went in? | Lost and doubled rows change the base rate without a sound |
| What does the service send when the value is missing? | It is seldom what training used |
| Which steps looked at the labels, and on which rows? | Encodings, chosen columns and fill values all count |
| How old may it be when it is used? | The answer decides the cut-off in training |
| Does it describe the case, or somebody's earlier opinion of the case? | Opinions predict well and teach the model to agree with the past |
| What would we lose without it? | Many columns are kept because nobody asked |

## Common mistakes

**Joining on current tables.** Any "total so far" read from today's table includes the future.

**Using the time a fact describes instead of the time it was recorded.** A return belongs to Monday's order but was only known on Friday.

**Counting the current event in its own window.** Use a window that excludes the moment.

**Leave-one-out category averages.** They encode the row's own label in reverse. Use out-of-fold or as-of averages.

**Fitting scalers, vocabularies and fill values on all rows, and choosing columns there.** Fit on training rows and reuse the saved values everywhere.

**Assuming the service sees what training saw.** Batch lag, time zones and defaults differ unless you make them match, and the skew report shows where they do not.

**Naming a feature and not its moment.** "Orders in the past week" can mean seven ways of counting. Write the cut-off, the time zone and the freshness beside the name.

**Changing a definition in place.** Models that are already live were fitted to the old meaning. Give the new one a new name and retire the old one later.

**Cleaning an impossible value before finding out what it means.** A negative age was the best clue the city had about its trees.

## A mock interview

The setting is new, so that you can watch the ideas at work without the marketplace. Cover the candidate's lines and say your own first. The remarks in italics say what the interviewer is weighing.

**Interviewer:** We run 3,000 public charging points for electric cars. They break, and drivers are furious when they arrive at a dead one. We'd like to predict which ones will fail, so that a technician can get there first. Where would you begin?

**Candidate:** With what the technician does. When is the decision made, and what can they do at a point that hasn't failed yet?

**Interviewer:** Routes for the next day are planned at 18:00. There are 25 technicians, and each has room for about two preventive visits. On a visit they clean the contacts, swap the cable or the card reader, and update the software.

**Candidate:** So at 18:00 each evening, for each point that's *working*, we predict whether it will fail before midnight tomorrow, and the top 50 get a visit. I'd like to be careful with the word "working". Which points are in the list at 18:00 is itself something we have to know at 18:00.

*A clear moment, a horizon and a capacity in four sentences. The remark about "working" sounds pedantic. It turns out to be half of the problem, and the interviewer now knows the candidate has been bitten before.*

**Interviewer:** The previous team had a model with an AUC of 0.96. In the field it was no better than sending people to the oldest points.

**Candidate:** Then I'd look for a leak before anything else. What did it use?

**Interviewer:** Sensor readings from the point, its age and model, the number of charging sessions in the past day, minutes since its last message to our server, and open work orders.

**Candidate:** Two of those worry me. "Minutes since the last message": when a point dies, it stops sending. How was the time of failure defined?

**Interviewer:** By the ticket. A driver calls, or an operator notices, and somebody opens a ticket.

**Candidate:** So a point can die at noon and get its ticket at nine the next morning. At 18:00 it's silent, it's in the table as "working", and it "fails" the next day. The model learned that points which have been silent for six hours are about to fail. That's true, but the driver has already been furious. It predicts the ticket and not the fault.

*This is the heart of the question, and the candidate got there by asking how the label's time is set. Many people spot that silence is suspicious. Fewer say why it counts as cheating: the event lies before the moment, and only its paperwork lies after.*

**Interviewer:** What would you do about it?

**Candidate:** Two things. Move the failure time to the last sign of life: the last message or the last completed session, whichever is later. And take points that are already silent out of the prediction, because they need a different response. That's a rule, not a model: silent for more than, say, thirty minutes, ring the site or restart it from afar. Honestly, that rule may be worth more than the model.

**Interviewer:** Thirty minutes, where does that come from?

**Candidate:** I made it up. I'd look at healthy points and see how long they're normally quiet. If they send a message every minute, half an hour is generous. If they sit in underground car parks with a poor signal, it's too short, and I'd set it for each site from its own past.

*An invented number, admitted at once, with a way to replace it. That's worth more than a confident guess. The comparison with a site's own past also shows how the candidate thinks about features.*

**Interviewer:** And the second one that worried you?

**Candidate:** Open work orders. If technicians open an order when they suspect something, it carries their judgement, which is fine if it was there at 18:00. But I'd check when orders are typed in. If somebody writes "Tuesday" on Thursday evening, then in the table Tuesday already knows. I'd want the time the row was created.

**Interviewer:** The orders table has "date reported" and an id.

**Candidate:** Is the id increasing? Then I can estimate when each row was created from its neighbours: rows with ids just before and after it were typed in at about the same time. If a row says Tuesday and sits between two that say Thursday, it was written on Thursday. I'd also start recording a proper time today.

*A practical trick for a missing timestamp. The interviewer may well not have known it.*

**Interviewer:** Fine. What features would you build?

**Candidate:** Three groups. How hard the point has worked: sessions and energy in the past day, week and ninety days, and the ratio of the week to the ninety days. How it behaves: the share of sessions that ended with an error, and contact temperature at a given current. And where it stands: by the sea, indoors, its model and age. For the second group I'd compare each point with its own past weeks, minus the movement of similar points nearby that day, or a heatwave will light up the whole south coast.

**Interviewer:** Does the heatwave matter? You're sending the top 50 anyway.

**Candidate:** Less than I implied. If it lifts everyone equally, the top 50 stays the same. But it won't lift everyone equally, it's hotter inland, so the subtraction should be by region. And if you ever want an alarm at a fixed level instead of a list, then you'd need it for sure.

*A mild trap, handled with the right distinction between ranking within a day and comparing across days. Notice the correction of an earlier statement, without fuss.*

**Interviewer:** A particular card reader fails a lot. There are 200 suppliers and firmware versions, and a new version every month. How do you use that?

**Candidate:** A steadied failure rate for each version, computed as of each evening from failures already known by then. A new version starts at the rate of its supplier, and that starts at the overall rate. I'd put the number of point-days behind each rate next to it, so the model can tell "average" from "no idea". And no leave-one-out, because a tree would read the label straight out of it.

**Interviewer:** The sensor data arrive as a stream. The session counts come from a nightly job.

**Candidate:** Ready when?

**Interviewer:** Usually by four in the morning.

**Candidate:** Then at 18:00 "sessions in the past day" means yesterday, midnight to midnight. That's fine if training says the same. If training counts to 18:00, it sees the afternoon, and the live model never does. I'd write the cut-off next to each feature and have both sides call the same function. "Usually" bothers me too. On a morning when the job is late, the count is two days old. I'd log the age of each value along with the value, and fall back to the default beyond a limit, in training as well.

*Freshness raised without prompting, and the word "usually" was not allowed to pass.*

**Interviewer:** How would you convince me there's no leak left?

**Candidate:** Three checks. For a few hundred random evenings, compute the features from the full history and again from a copy that stops at 18:00, and demand equality. Run the model silently for two weeks, log what it saw, and compare with a rebuild. And read the top 50 for a handful of past evenings with a technician. If she says "that one was already dead", we're not finished.

**Interviewer:** Suppose it all passes, and the AUC is 0.74 in place of 0.96. My director is disappointed.

**Candidate:** I'd show him the list and leave the AUC out. There are maybe 60 real failures a day among 3,000 points. Fifty random visits would meet one. If the top 50 contain eight, that's eight failures a day that we could prevent with visits you're already paying for. The old model would have shown forty, and thirty-eight of them would've been dead when we got there.

**Interviewer:** You said "could prevent".

**Candidate:** Yes. Finding is not fixing. Some of those eight will fail in spite of the cleaning. To learn how many, some points on the list would have to be left without a visit, chosen at random, and I'd want your agreement for that first.

*The candidate translates a worse number into a better service, in counts, and then declines to claim more than the features can show. The interview could end here.*

## In an interview

Interviewers rarely ask "what is a leak?". They describe a model with excellent offline results and poor live results and wait to see whether you think of leakage before tuning. Say early that every feature will be computed as of the moment of prediction, from recorded times, by the same code in training and serving, and say how you would check.

**"Offline AUC is 0.97 and live AUC is 0.70. What do you look at first?"** Leakage, before anything else. Score each feature alone and list those that are suspiciously strong; for each, write down how its value is known at the moment of prediction. Check whether features were joined from current tables, whether duplicates or the same users cross the split, and whether the live values match a rebuild of the training values for the same requests. Only after that would I suspect drift or overfitting.

**"Your customer table only holds current values. How do you build historical features?"** I cannot recover the past from it. I would look for an event log or backups that can be replayed, start nightly snapshots or an append-only change log now, and log served features from today. Meanwhile I would use only fields that never change, or measure how much a current-value feature inflates offline results by comparing it with its logged value on recent data.

**"How would you encode a category with 100,000 values?"** For trees or linear models, a steadied average of the target, built out-of-fold or as of each moment so that a row never sees its own outcome, plus the category's count so the model knows how much to trust it. For a neural network, a learned embedding. Hashing is a sturdy fallback when values change constantly. Rare and unseen values need an explicit, consistent default.

**"Is using last week's sales to predict this week's sales a leak?"** No, as long as last week's figure was complete and recorded before the prediction is made. If sales are only final three days after the week ends, a forecast made on Monday must use the week before last, or a provisional figure, and training must do the same.

**"How do you keep training and serving consistent?"** One definition per feature, used by both paths, with each feature's freshness modelled in training. Log the features at serving time and either train on those logs or compare them with rebuilt values regularly.

**"Is a leak always visible as a high score?"** No. If a leak touches 2% of the positive rows, the AUC rises by about half a point, which looks like progress. Precision at the top of the list moves much more, since all leaked rows gather there. I would read the top fifty rows by eye.

**"Could a leaky model still be useful live, just less than promised?"** It can be worse than having left the column out. The fit trusts the leaked column too much, and in service that trust is misplaced. In one experiment I gave a model a meaningless tag, encoded with its own rows' outcomes. The training score went up to 0.85, and on new data it fell below the same model without the tag.

**"What is a point-in-time join?"** For each training row, take each feature's last value recorded before that row's moment. I would sort both sides by key and time and merge them, or use a database's as-of join, and then check three things: equal timestamps are excluded, no row was lost because it had no history, and no row was doubled by a tie.

**"Two columns say the same thing. Does it matter?"** To a regression's predictions, hardly. To anyone reading importances, a lot, because the credit is split or given to one of them at random. It also doubles the upkeep and the ways to fail. I would keep the one that is cheaper to serve.

**"Which features would you compute in real time?"** The ones whose worth falls quickly with age. I would train with each candidate at ages of zero, an hour, six hours and a day, and look at the curve. Counts of a person's last few actions usually need a stream; long-run rates never do.

**"How do you choose the smoothing weight for a category average?"** From the data: compare how much the category averages spread with how much luck alone would spread them. The ratio of the noise in one row to the real differences between categories is roughly the weight. Then I would check on validation rows that the loss is near its lowest there, and flat on both sides.

**"Your feature is blank in 40% of rows. Drop it?"** First I would ask why it is blank, and since when. Plot blanks by month: a step means an engineering change. If the blanks have a stable meaning, keep the value and add a flag. If they come from an old app version that is dying out, train on recent rows.

**"How do you add a new feature to a model that is already live?"** Backfill it from the event log to see whether it is worth having. Start logging it in the service the same day without using it. Compare the log with the backfill for a week or two, then train with it, and release the model and the feature's definition together. A changed definition gets a new name, so the old model keeps its old meaning.

**"The past includes decisions made by your own model. Is that a leak?"** Not in the sense of time, because the decisions were known. It is a different trap. If last month's model caused orders to be checked, a column such as "was checked" describes the model and not the order, and the next model learns to follow it. I would log such decisions, use them to interpret labels, and think hard before using them as inputs.

**"A generated list of 300 candidate features arrives, from a colleague or a language model. How do you handle it?"** As 300 hypotheses. I would strike out those that nobody can compute at the moment of prediction. The choice among the rest has to happen inside each cross-validation round, on training rows, or the best of 300 will look good by luck. At the end I would judge the winners once on a period that played no part in the choice.

**"What would make you distrust your own as-of join?"** A `recorded_at` that is the same for many old rows, which means an import. Recorded times that equal event times to the second, which means that somebody copied one into the other. And a share of blanks that changes in steps over time.

**"You predict sales with the weather as a feature. Anything to look out for?"** Whether the table holds the weather that came or the forecast that was available. In service there is only the forecast. A model trained on real temperatures trusts them fully and overreacts to extreme forecasts. I would train on archived forecasts with the same lead time as in service, and start archiving today if nobody has.

**"What is the smallest amount of tooling you would accept?"** One library of feature functions that both paths import, a recorded time on every event, a log of served feature rows, and two automatic tests: the future test on every change, and a daily comparison of a few hundred logged rows with their rebuild. That is some days of work. A platform can wait until a second model wants the same features.

## Try it

1. Which of these leak when predicting whether an order will be returned: the item's price, the number of support calls about the order, the customer's past returns?
2. A shop has 2 orders and both were returned. The overall return rate is 10% and the weight is 20. What is its steadied average?
3. Using the buyer in the trace, work out `order_features` for an order on day 72 priced at 30, where similar items usually sell for 40.
4. A shop has 4 orders, one of them returned. With an overall rate of 0.1 and $m = 20$, what leave-one-out value does each order get, and what could a model learn from them?
5. The nightly batch is ready at 03:00. What cut-off does an order at 02:59 on Wednesday use, and one at 03:01?
6. A feature called `account_age_days` is computed as today's date minus the account's creation date. What is wrong, and how do you fix it?
7. A model has an honest AUC of 0.70 on a test set with 1,000 positive rows. A leak marks 4% of the positives and nothing else. What AUC will you measure? What happens to the 100 highest scores?
8. In Figure 4, what does the grid say on Thursday morning, and what do its days add up to? Which single number would a table of final figures show for those same days?
9. A buyer ordered on days 12.4, 15.0 and 19.1. For a moment of 19.5, give the exact 7-day count, the count from `DayBuckets`, and the decayed count with a half-life of 7 days.
10. Four shops have 0, 2, 4 and 2 returns out of 10 orders each. What weight does `natural_weight` suggest? What does it suggest if all four have 2 of 10?
11. A buyers table is joined to orders by "the largest `recorded_at` before the order". There are 1,000 orders. For 50 of them the buyer has no earlier record, and for 30 the latest time is shared by two records. How many rows come out, and how many distinct orders?
12. Decide whether each column leaks, is safe, or depends on something you would have to ask.
    - (a) Predicting at booking whether a hotel guest will cancel: the room number.
    - (b) Predicting on Sunday night whether a pupil will miss school that week: the number of absences so far this term.
    - (c) Predicting at the first visit whether a patient will need a second: the length of the doctor's notes.
    - (d) Predicting at 06:00 how many loaves a bakery will sell: the day's highest temperature.
    - (e) Predicting whether a parcel will be late, when it is posted: the average delay on that route last month.
    - (f) Predicting whether a loan application will be repaid: the interest rate that was charged.
    - (g) Predicting which library books will be lost: the number of reminders sent.
13. Write the check that would have caught the incident of the moved database: given a feature's values with their moments, report the months in which the share of blanks jumps.
14. Two accounts turn out to belong to one buyer. Write a function that merges their two `DecayedCount` objects, and explain why the result is exact.
15. With a stream, the orders in the last day are fresh; with last night's batch they are not. In the miniature market, a model trained and served with the fresh count has 234 returns in its top tenth over 90 days, and one trained and served with the nightly count has 207. The real marketplace is 15 times larger. A call to the buyer prevents one return in three and saves £25 each time. The stream costs £900 a month. Is it worth it?
16. A colleague uses `fit(X, y).transform(X)` from a target encoder to encode the training rows, and reports a training AUC of 0.91 and a test AUC of 0.66. Another colleague concludes that the model is too flexible and makes the trees shallower. What do you say?
17. For a table of forecasts issued at different times, `known_figures` is given `[("Sat", 3.8, 24), ("Sat", 4.8, 28), ("Sun", 4.8, 26), ("Sat", 6.9, 25)]`, where the last entry is what the thermometer showed. What does it return for a moment of 4.8, of 5, and of 7? Which of these may a model of Saturday's visitors use if the decision is made at 4.9?
18. The service reads features for 12 columns: 7 about the buyer, 4 about the shop and 1 about the buyer and shop together. A lookup takes 4 milliseconds, however many columns it brings back. How long does it take to fetch the columns one by one, grouped by entity one after the other, and grouped with all lookups at once?

## Worked answers

**1.** The price is known at checkout, so it is safe. Support calls *about this order* happen after checkout, often because something is wrong with it, so they leak; at checkout the count is always zero. The customer's past returns are fine if they are counted as of the moment, from recorded times, and only for orders whose window had closed, as in `order_features`. Read from today's totals, they leak.

**2.** $(2 + 20 \times 0.1) / (2 + 20) = 4/22 \approx 0.18$. Two returns move the shop from 10% to 18%, not to 100%.

**3.** Orders before day 72 are 2, 40, 61 and 64.5. The 7-day window [65, 72) holds none of them, so `orders_7d` is 0, and `orders_365d` is 4. `days_since_last` is $72 - 64.5 = 7.5$. Settled orders are those with $t + 30 \le 72$, which are days 2 and 40, so 2. The day-2 return counts; the day-61 return was recorded on day 66, before the moment, but its order's window is still open, so it is left out. `return_share` is $(1 + 0.5) / (2 + 5) \approx 0.214$, `price_ratio` is 0.75, and `first_order` is False.

**4.** The returned order sees 0 returns in 3 others: $(0 + 2) / (3 + 20) = 2/23 \approx 0.087$. Each kept order sees 1 return in 3 others: $(1 + 2) / 23 \approx 0.130$. Within the shop, the returned order always has the lowest value, so a model can learn "below 0.1 means returned" for shops of this size and look excellent in training. On new orders, the pattern does not exist.

**5.** At 02:59 Wednesday, Wednesday's batch is not ready, so the cut-off is Tuesday 00:00, and nothing from Tuesday is counted. At 03:01, the cut-off is Wednesday 00:00. Two orders two minutes apart see feature values a day apart, and the training rows must reproduce that.

**6.** It uses today's date, so for an old order the account looks older than it was at checkout, and the gap grows each day the training set ages. Compute it as the order's moment minus the creation date. The same mistake hides in any feature built from "now", such as age, tenure or "days since", in a training pipeline.

**7.** $0.04 + 0.96 \times 0.70 = 0.712$. The 40 marked rows take the first 40 places, all of them correct. The other 60 places go to the rows that used to be the top 60. If half of the old top hundred were positive, the measured precision among the first hundred rises from 0.5 to about 0.7 or more, while the AUC has moved by about one point.

**8.** Thursday's column holds 40, 55 and 31, which add up to 126; Thursday's own sales are not in yet. The final figures for the same three days are 46, 52 and 31, or 129. A model trained on final figures would have seen 129 where the service saw 126. In Friday's column the error went the other way, 170 against 167, so no fixed correction would help.

**9.** The exact window is [12.5, 19.5), which holds 15.0 and 19.1: a count of 2. The buckets start at midnight of day $19 - 7 = 12$ and include 12.4, so they say 3. The decayed count is $2^{-7.1/7} + 2^{-4.5/7} + 2^{-0.4/7} = 0.495 + 0.640 + 0.961 = 2.10$. It gives the order that causes the disagreement about half its weight, which is a fair description of its status.

**10.** The overall share is $p = 8/40 = 0.2$. The spread is $10 \times (0.2^2 + 0 + 0.2^2 + 0) = 0.8$. Luck alone would give $3 \times 0.2 \times 0.8 = 0.48$. The remainder, 0.32, is divided by $40 - 400/40 = 30$, so $\tau^2 = 0.0107$ and $m = 0.16/0.0107 - 1 = 14$. With four shops this is a very rough estimate. If all four have 2 of 10, they spread *less* than luck would allow, and the function returns infinity: give every shop the overall rate.

**11.** The inner join drops 50 orders and doubles 30, so $1{,}000 - 50 + 30 = 980$ rows come out, for 950 distinct orders. The total is only 2% off, which is why a glance at the row count does not help. The check has to be exact.

**12.** (a) Depends. Many hotels assign the room at check-in, so a cancelled booking has none, and "blank" gives the answer away. (b) Safe if it counts absences recorded by Sunday night. Notes from parents often arrive days later, so ask when they are entered. (c) A leak in many surgeries, because the notes are finished after the visit and mention the follow-up. If the prediction is made after the notes are complete, it is allowed. (d) A leak, because at 06:00 only a forecast exists. Use the forecast that was issued by 06:00, and archive forecasts, since weather services publish what happened and not what they had expected. (e) Safe if "last month" is complete: parcels posted on the last days of the month may still be on their way, and the late ones are missing from the average. (f) Depends on the decision. The rate contains the lender's own opinion of the risk. For a model that sets the rate it is not known yet. For one that watches existing loans it is a fact like any other. (g) A leak if it includes reminders sent after the moment, and reminders are sent *because* a book is late. Fix a moment, such as the due date, and count the reminders for the borrower's earlier loans.

**13.** Count rows and blanks for each month and compare neighbours.

### Python
```python
def blank_steps(rows, jump=0.2, month=30):
    """Months in which the share of blanks moved by more than `jump` against the month before.

    rows is a list of (moment, value), with None for a blank. Returns
    (month number, share before, share after), leaving out months without rows.
    """
    counts = {}
    for moment, value in rows:
        blanks, n = counts.get(int(moment // month), (0, 0))
        counts[int(moment // month)] = (blanks + (value is None), n + 1)
    shares = [(m, blanks / n) for m, (blanks, n) in sorted(counts.items())]
    return [(m, before, after) for (_, before), (m, after) in zip(shares, shares[1:])
            if abs(after - before) > jump]
```

On the miniature market with the move after eleven months, it reports exactly one step, from 1.0 to 0.035, at the move. On the unspoiled data with the same threshold it reports the second month, where the blank share falls from 0.64 to 0.36 because the market had only just opened. Give it some history before you believe it. Run it on every feature after every load, and expect the first alarms to be about holidays and new app versions.

**14.** Bring both counts to the later of their two times, and add.

### Python
```python
def merged(a, b):
    """One DecayedCount for two accounts that turn out to be the same buyer."""
    if a.half_life != b.half_life:
        raise ValueError("the counts fade at different speeds")
    if a.at is None or b.at is None:
        source, result = (a if b.at is None else b), DecayedCount(a.half_life)
        result.value, result.at = source.value, source.at
        return result
    result = DecayedCount(a.half_life)
    result.at = max(a.at, b.at)
    result.value = a.read(result.at) + b.read(result.at)
    return result
```

Each count is a sum of terms $2^{(t_i - t)/h}$, one for each order. Reading a count at a later time multiplies all of its terms by the same factor, so moving the older one forward changes no term's meaning. After that both sums are written for the same time $t$, and the sum of two sums is what one counter would have held if it had received all the orders. This needs the same half-life on both sides, which the function checks. A bucketed count merges too, day by day. An average does not, unless you kept its count.

**15.** The fresh count finds $234 - 207 = 27$ more returns in 90 days, or 9 a month, in the miniature. The marketplace is 15 times larger, so about 135 a month. One in three is prevented, 45 in all, worth £1,125 against £900 for the stream. On paper it pays by £225 a month, and one bad assumption reverses it: at one return in four the benefit is £844. I would not build a stream for this column alone. I would ask which other features would use it, and what a refresh every two hours costs, since Figure 13 says that keeps more than half of the gain.

**16.** That `fit` followed by `transform` gives each training row an average that contains its own label, so the encoded column looks far better in training than it is. The gap comes from the encoding and not from the depth of the trees, and shallower trees would only hide it a little. Encode the training rows with `fit_transform`, which works out of fold in that library, or with averages as of each moment, and compare again before touching the model. A quick proof for the colleague: shuffle the labels, encode the training rows both ways, fit the trees on one half of them and score the other half, as `shuffled_label_auc` does. With labels dealt at random, anything clearly above 0.5 is the encoding's doing.

**17.** At 4.8 only the first entry was recorded strictly before the moment, so the answer is `{"Sat": 24}`. At 5 it is `{"Sat": 28, "Sun": 26}`. At 7 it is `{"Sat": 25, "Sun": 26}`: the thermometer has replaced the forecast. A decision made at 4.9 may use 28 for Saturday and nothing else about it. A training table built later, without a moment, would contain 25.

**18.** One by one: $12 \times 4 = 48$ milliseconds. Grouped by entity there are three lookups, for the buyer, the shop and the pair, so 12 milliseconds one after the other. Sent all at once they take about 4, or rather as long as the slowest of the three, which on a bad day is noticeably more than the average. Half of a 100-millisecond budget has been saved without changing a single feature.

## Summary

A leak is information about the label that the model could not have had at the moment of prediction. It promises a result that will not come, and it teaches the model to trust the wrong columns, so a leaky feature can be worse in service than none. Small leaks barely move the AUC and fill the top of the list.

Give every row a moment, and build every feature from facts available strictly before it. Know a fact's three times: when it happened, when it was recorded, when the service could read it. That means keeping histories rather than overwriting them, and joining as of the moment without losing or doubling rows.

Counts, recency, ratios, own baselines and missing flags carry most of the signal. Build windows the way the service can afford, and use the same arithmetic in training. Steady category averages by as much as their spread suggests, and build them out of fold or as of each moment, never with leave-one-out. Everything that looks at labels, choosing columns included, belongs inside the training rows.

Define each feature once, with its cut-off, default and name. Log what the service used and compare it with a rebuild. Test that features do not change when the future is taken away, that encodings find nothing in shuffled labels, and that the first rows a service computes match those from training.

In your own data, look first at fields that are filled in or replaced because of the outcome, at impossible values that somebody cleaned, at texts edited later, and at rows chosen with hindsight. Ask the people who do the job what they know and when they know it, write down what a feature may be used for, and show it to those it describes.
