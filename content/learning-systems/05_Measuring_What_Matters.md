# 05. Measuring What Matters

A single score hides more than it shows. Decide which mistakes hurt, then choose numbers that would reveal them.

This chapter follows one model from its first confusion matrix to a live experiment: choosing where to draw the line, why the same model looks better or worse as the world changes, whether its probabilities can be trusted, how to score ranked lists, how sure any number is, who bears the mistakes, and how to run an experiment that tells the truth. The numbers attached to the running example were computed, not chosen, most of them by the code printed here, so you can change an assumption and see what moves.

## How to read this chapter

The sections come in five groups. You can stop after any of them.

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| Choosing | From a wish to a measure, up to The base rate moves precision | Pick measures, set lines from prices or capacity, and say why a number moved |
| Trusting | The harmful posts nobody saw, up to Evaluation code has bugs too | Estimate what the labels hide, turn scores into probabilities, put an interval on anything, and compare groups fairly |
| Testing on people | Offline is not online, up to Winners look bigger than they are | Design, size, watch and read an experiment |
| Worked cases | A viaduct, a solar co-operative, a seed library, and four measurements that lied | Recognise the same ideas in other clothes |
| Using it | People, the evaluation card, the plan, the interviews and the exercises | Run an evaluation with a team, and talk about one under pressure |

On a first reading, take the first group in order, then *How sure is the number?*, *Slice it* and *Then test it on people*. That is about 35 minutes, and it covers most of what goes wrong. On a second reading, add the calibration sections, the partial-label section and the cases, with an editor open: the listings run in order as one program with nothing but the standard library. The night before an interview, read *From a wish to a measure*, the mock interview, the questions after it and the summary, and do the arithmetic in *Try it* by hand.

Two ideas from earlier chapters are used without being explained again: splitting data by time and by person (Chapter 2) and choosing a loss from the costs of being over and under (Chapter 4).

## A running example

A neighbourhood noticeboard app lets residents post items for sale, lost pets and local news. Most posts are fine; about 1.5 in 100 are harmful: scams, abuse or dangerous goods. A model gives each new post a score between 0 and 1. Posts above a high line are hidden at once; posts in a middle band go to a queue for two moderators; the rest are published. These figures, like the others in this chapter, are illustrative.

As in Chapter 4, the data is made up, so that every number can be checked. The listing creates posts with a score and a true answer. It builds in two flaws on purpose: the scores are overconfident, and posts written in a second language get higher scores whatever they say.

### Python
```python
import math
import random


def make_posts(n, seed=5):
    """Made-up posts as (group, score, harmful). A few posts are suspicious, most are
    plainly fine. The scores are overconfident, and the model wrongly finds posts in
    a second language more suspicious."""
    rng = random.Random(seed)
    posts = []
    for _ in range(n):
        group = "second language" if rng.random() < 0.1 else "first language"
        suspicious = rng.random() < 0.015
        odds = rng.gauss(0.5, 1.5) if suspicious else rng.gauss(-6.0, 1.5)
        harmful = rng.random() < 1 / (1 + math.exp(-odds))
        bias = 1.0 if group == "second language" else 0.0
        score = 1 / (1 + math.exp(-(1.5 * odds + 1.0 + bias + rng.gauss(0, 1.0))))
        posts.append((group, score, harmful))
    return posts
```

`odds` is the true log-odds of harm, which the model never sees; its score is a sharpened, shifted and noisy copy. The examples use `make_posts(40000)`: the first 20,000 posts as a validation set, for choosing lines and fitting corrections, and the last 20,000 as the test set, which holds 302 harmful posts.

## From a wish to a measure

The noticeboard's founder says: "I want the board to feel safe." Nobody can compute that. The usual next step is a meeting in which somebody proposes accuracy because it is on the first page of every tutorial. A better step is to ask what would be different in a month if the wish came true, and to write each answer down with the way it could mislead.

| Candidate measure | What it would show | How it could rise or fall for the wrong reason |
| --- | --- | --- |
| Posts hidden a day | Activity | Rises if the model hides more innocent posts |
| Share of harmful posts caught | The model's reach | Looks perfect if harm is only recorded when the model finds it |
| Scam reports from residents | What residents meet | Falls if the report button is harder to find |
| Upheld appeals | Innocent posts hidden | Falls if appealing is tedious, so people give up |
| Residents who post again next month | Whether people still trust the board | Moves with the weather, the school term and everything else |
| A yearly survey, "do you feel safe here?" | Close to the wish itself | Slow, small, and answered by people who stayed |

No row is good enough alone, and the right-hand column explains why: every one of them can improve while the board gets worse. The way out is to give measures different jobs.

- The **main measure** is the one that decides. There is one, so that nobody can choose the flattering one afterwards. It should be close to the wish, move within the time you can wait, and be hard to push without doing the real work.
- **Guard measures** are the ones that must not get worse. Choose them by asking how a lazy or ruthless team would win on the main measure, and watch exactly that.
- **Diagnostic measures** explain movements in the first two. Precision, recall, queue length and the number of posts hidden all belong here. They may move in any direction without anyone being in trouble.

The noticeboard settles on this. Main: the share of active residents who report a scam in a week. Guards: upheld appeals and posts per resident, because the cheapest way to have no scams is to have no posts. A second guard protects the main measure itself: once a month, thirty residents are asked to find and use the report button, so that a fall in reports cannot come from a hidden button. A later section shows what happened to a team without that guard.

Two questions test a proposed main measure in five minutes. *If this number improved by a tenth and nothing else changed, would we be glad?* For "posts hidden", no. *Can we name something harmful that would improve it?* For every measure, yes, and the answers are your list of guards.

There is a second gap to watch, between what the model is scored on and what the team is judged on. The model can be compared on last month's posts within an hour. Scam reports take weeks and an experiment. So you need an offline measure that stands in for the main one, and most of this chapter is about choosing that stand-in well and knowing how far to trust it. It starts from the mistakes.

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


def confusion(scores, truth, line):
    """Counts of the four outcomes when every score at or above the line is flagged."""
    counts = {"caught": 0, "false alarm": 0, "missed": 0, "left alone": 0}
    for s, t in zip(scores, truth):
        if s >= line:
            counts["caught" if t else "false alarm"] += 1
        else:
            counts["missed" if t else "left alone"] += 1
    return counts
```

`precision_recall` returns 1.0 when nothing is flagged or nothing is harmful, a convention that avoids dividing by zero; report the counts alongside, so that a perfect-looking 1.0 from zero flags fools nobody. `confusion` gives the four counts behind every such measure. At a line of 0.5 on the test posts:

![A two-by-two grid. Columns: truly harmful (302) and truly fine (19,698). Rows: flagged and not flagged. Caught 169, false alarms 85, missed 133, left alone 19,613.](05-confusion.svg)
<p align="center">Figure 1: The confusion matrix at a line of 0.5. Precision reads along the top row; recall reads down the first column.</p>

Precision is $169 / (169 + 85) = 0.665$: two flagged posts in three deserve it. Recall is $169 / 302 = 0.56$: just over half the harmful posts are caught. The *false alarm rate*, the share of fine posts flagged, is $85 / 19{,}698 = 0.43\%$. The *accuracy*, the share of all posts judged correctly, is $(169 + 19{,}613) / 20{,}000 = 98.9\%$, and a filter that flags nothing scores 98.5%. Accuracy is dominated by the easy majority, so it says almost nothing about the posts that matter.

Other fields use other names for the same cells, and a meeting can lose half an hour to it. Recall is also called sensitivity, the true positive rate, or the hit rate. One minus the false alarm rate is specificity. Precision is the positive predictive value. When somebody says "false positive rate", ask for the denominator: some people mean the share of *fine posts* that were flagged, 0.43% here, and others the share of *flags* that were wrong, 33.5%. Both are fair questions, and they differ by a factor of almost eighty.

A popular single number is the *F1 score*, $2PR / (P + R)$, here 0.61. It treats a missed scam and a wrongly hidden post as equally bad, which they rarely are. When you know the costs, use them.

### More than two answers

A second model on the noticeboard files each post under a section. The confusion matrix grows a row and a column for each section, and the same questions apply to each one in turn. Here are 10,000 filed posts, with the true section in the rows.

| True section | Filed: for sale | Filed: events | Filed: lost pets | Recall |
| --- | --- | --- | --- | --- |
| For sale (8,000) | 7,760 | 200 | 40 | 0.97 |
| Events (1,500) | 240 | 1,230 | 30 | 0.82 |
| Lost pets (500) | 190 | 10 | 300 | 0.60 |

### Python
```python
def section_report(table):
    """From counts table[true][filed]: (accuracy, average recall, recall of each class)."""
    recalls = [row[i] / sum(row) for i, row in enumerate(table)]
    right = sum(row[i] for i, row in enumerate(table))
    return right / sum(map(sum, table)), sum(recalls) / len(recalls), recalls
```

The accuracy is 0.93 and the average of the three recalls is 0.80. Both summarise the same table. Accuracy gives every *post* one vote, so the 8,000 sale posts decide it. The average recall, usually called *macro* recall, gives every *section* one vote, so 500 lost pets count as much as 8,000 sofas. (An average over posts is called *micro*, and for a single choice per post it equals the accuracy.) Neither vote was held by the residents. If a lost pet filed under sofas is worth ten ordinary mistakes, because nobody finds it that evening, then say so: the errors above cost $200 + 40 + 240 + 30 + 10 \times 200 = 2{,}510$, and four fifths of that comes from the smallest row. A rival with a worse accuracy of 0.92 and a pet recall of 0.84 would cost 1,520.

When there are dozens of classes, nobody reads the whole table. Sort its off-diagonal cells by count times cost and read the top five. Expect to find a confusion that a person would also make, one that a clearer name for the section would solve, and some that need more examples.

## Where to draw the line

### Python
```python
def cheapest_line(scores, truth, false_alarm, miss):
    """Pick the threshold with the lowest total cost of mistakes."""
    def cost(line):
        return sum(
            false_alarm if s >= line and not t else miss if s < line and t else 0
            for s, t in zip(scores, truth)
        )
    return min([*sorted(set(scores)), float("inf")], key=cost)
```

If you can put even a rough price on each mistake, the threshold is no longer a matter of taste. `cheapest_line` tries every score as a line, plus infinity for flagging nothing, and returns the cheapest. Trace it on eight posts with scores 0.95, 0.9, 0.8, 0.6, 0.4, 0.3, 0.2 and 0.1, of which the posts at 0.95, 0.9, 0.6 and 0.2 are harmful.

| Line | False alarms | Missed | Cost if a miss costs 20 | Cost if a miss costs 1.5 |
| --- | --- | --- | --- | --- |
| 0.95 | 0 | 3 | 60 | 4.5 |
| 0.9 | 0 | 2 | 40 | 3 |
| 0.6 | 1 | 1 | 21 | 2.5 |
| 0.2 | 3 | 0 | 3 | 3 |
| 0.1 | 4 | 0 | 4 | 4 |
| Flag nothing | 0 | 4 | 80 | 6 |

With a false alarm costing 1 and a miss 20, the best line is 0.2, which accepts three false alarms to catch everything. If a miss costs only 1.5, the best line rises to 0.6. The model did not change; the prices moved the line.

### One sort instead of 400 million comparisons

The function is easy to believe and slow to run. The validation set has 20,000 posts with 20,000 different scores, and each candidate line rereads every post: 400 million comparisons for one answer. Sorting removes almost all of that work. Start with the line below everything, where every post is flagged. Raise it past one post at a time, and only that post changes its outcome: a harmful one becomes a miss, a fine one stops being a false alarm.

### Python
```python
def cost_by_line(scores, truth, false_alarm, miss):
    """(line, total cost) for every line that matters, lowest first, from one sort."""
    order = sorted(range(len(scores)), key=lambda i: scores[i])
    false_alarms, missed = len(truth) - sum(truth), 0
    table = []
    for place, i in enumerate(order):
        if place == 0 or scores[i] != scores[order[place - 1]]:
            table.append((scores[i], false_alarm * false_alarms + miss * missed))
        if truth[i]:
            missed += 1
        else:
            false_alarms -= 1
    table.append((float("inf"), miss * missed))
    return table
```

A row is written only when the score differs from the one before, because posts with equal scores must fall on the same side of any line. `min(cost_by_line(...), key=lambda row: row[1])` gives the same line as `cheapest_line`, in about a hundredth of a second, and the table also shows what every *other* line would have cost. That turns out to be the more useful part.

On the noticeboard, suppose a wrongly hidden post costs 1, for an annoyed resident and a moderator's minute, and a published scam costs 20. Chosen on the validation posts, the cheapest line is 0.073. On the test posts it catches 203 harmful posts with 388 false alarms, at a total cost of 2,368, against 2,745 at a line of 0.5 and 6,040 for flagging nothing. The line is far below 0.5 because misses are expensive.

![A curve of total cost against the line on a logarithmic axis from 0.001 to 1. Cost falls from the left, runs along a broad flat valley between about 0.03 and 0.1, marked as within 5 per cent of the minimum of 2,448 at 0.073, then climbs to the right past 0.5.](05-cost-curve.svg)
<p align="center">Figure 2: Total cost of mistakes on the validation posts, for every line. The minimum is one point in a wide valley.</p>

Look at the shape of Figure 2. Any line from 0.032 to 0.102 costs within 5% of the best. That has two consequences. First, nobody should defend 0.073 to the third decimal. Repeating the choice on 300 resampled validation sets gives lines anywhere from 0.048 to 0.084 (the middle 95%), and those lines cost between 2,354 and 2,413 on the test posts. The line is uncertain and the cost is not. Second, there is room to be kind. If the moderators prefer a round 0.1, which sends them fewer posts, the validation cost rises by about 5%, and that may be a good trade for people who have to live with the queue.

How rough can the price be? Here is the same choice for other prices of a miss, with the outcome on the test posts.

| A miss costs | Chosen line | Caught of 302 | False alarms |
| --- | --- | --- | --- |
| 2 | 0.597 | 158 | 70 |
| 5 | 0.256 | 184 | 140 |
| 10 | 0.073 | 203 | 388 |
| 20 | 0.073 | 203 | 388 |
| 40 | 0.017 | 227 | 1,288 |
| 80 | 0.017 | 227 | 1,288 |

An argument about whether a scam costs 10 or 20 changes nothing. An argument about 5 or 40 changes the number of flagged posts by more than a thousand, so that is the argument to have, and the table is what to bring to it. People who refuse to answer "what is a missed scam worth?" will often answer "would you look at nine more innocent posts to catch one more scam?", which is the same question. Going from the row for 5 to the row for 10 catches 19 more harmful posts for 248 more false alarms, 13 for each.

There is a shortcut when the scores are honest probabilities. Flag a post when the expected cost of letting it through, $p \times 20$, exceeds the expected cost of flagging it, $(1 - p) \times 1$; that is, when $p > 1 / 21 \approx 0.048$. In general the line is the false alarm cost over the sum of both costs, the mirror image of the ratio that set $q$ in Chapter 4. It only works if a score of 0.05 really means a 5% chance, which this model's scores do not, as a later section shows.

### When the line is set by capacity

Often the limit is people, not prices. If the moderators can review 300 posts from these 20,000, the question becomes how many of the top 300 are harmful: the *precision at k*.

### Python
```python
def precision_at_k(scores, truth, k):
    """Share of harmful posts among the k highest scores."""
    top = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:k]
    return sum(truth[i] for i in top) / len(top)


def average_precision(scores, truth):
    """Average, over the harmful posts, of the precision at each one's place in the
    ranking. Equal scores keep their input order."""
    order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    found, total = 0, 0.0
    for place, i in enumerate(order, start=1):
        if truth[i]:
            found += 1
            total += found / place
    return total / found if found else 0.0
```

| Posts reviewed, k | 100 | 200 | 300 | 400 |
| --- | --- | --- | --- | --- |
| Precision at k | 0.89 | 0.73 | 0.60 | 0.48 |

The first hundred are mostly harmful; by the fourth hundred, fewer than half are. Read the table in steps and it becomes sharper. The first hundred posts hold 89 harmful ones, the second hundred 57, the third 35 and the fourth 11. A moderator's fourth hour finds an eighth of what the first one found, which is what to say when somebody asks whether to hire a third moderator.

`average_precision` summarises the whole ranking in one number: walk down the list and, at each harmful post, note the precision so far; then average those notes. A perfect ranking scores 1, and a random one scores about the base rate. This model scores 0.58.

## Three choices, two lines

The noticeboard has a third option between hiding and publishing: ask a person. It therefore uses two lines, as Figure 3 shows: a high line above which posts are hidden at once, chosen for high precision because no person checks them first, and a lower line chosen so that the queue fits the moderators' day.

![Two overlapping humps of scores: fine posts crowded near 0, harmful posts spread towards 1. A high line on the right marks posts hidden at once; a lower line marks the start of the review queue; posts below it are published.](05-two-lines.svg)
<p align="center">Figure 3: Two lines, two jobs, sketched not to scale. The hide line is set for precision, the review line for the moderators' capacity.</p>

Both lines can be worked out from prices. Keep a published scam at 20. A fine post hidden *without* anyone looking costs more than before, say 6, because it stays hidden until its author appeals. A moderator's look costs 0.5 and always finds the truth. For a post with probability $p$ of harm, the three options cost $20p$, $6(1-p)$ and $0.5$, and the cheapest wins.

### Python
```python
def cheapest_action(p, miss, wrong_hide, review):
    """'publish', 'review' or 'hide' for a post with an honest probability p of harm."""
    costs = {"publish": p * miss, "review": review, "hide": (1 - p) * wrong_hide}
    return min(costs, key=costs.get)


def worth_a_look(p, miss, wrong_hide):
    """What a perfect review saves, compared with the better of publishing and hiding."""
    return min(p * miss, (1 - p) * wrong_hide)
```

![Three cost lines against the probability of harm. Publishing rises steeply from zero, hiding falls from 6 to zero, and they cross at 0.23 where both cost 4.6. A flat line for a review at 0.5 lies below both between 0.025 and 0.917, and a dashed flat line at 2 lies below both between 0.1 and 0.667.](05-three-choices.svg)
<p align="center">Figure 4: The cost of each choice for one post. Review is worth its price wherever its flat line is the lowest of the three.</p>

Setting the costs equal in pairs gives the lines: review starts at $p = 0.5/20 = 0.025$ and ends at $p = 1 - 0.5/6 = 0.917$. Between them, a look costs less than either gamble. A dearer look narrows the band from both sides, and above a price of 4.6, where the publish and hide lines cross, no post is worth a look and the band vanishes.

These lines need honest probabilities, so the table below borrows the calibrated ones built in *Choosing a calibration map*. It shows the test posts under different prices for a look.

| A look costs | Reviewed | Hidden unseen | Fine posts hidden | Harmful posts published |
| --- | --- | --- | --- | --- |
| 0.25 | 3,247 | 9 | 0 | 54 |
| 0.5 | 1,586 | 22 | 0 | 74 |
| 1 | 750 | 59 | 3 | 89 |
| 2 | 298 | 119 | 14 | 108 |
| 4 | 76 | 217 | 61 | 123 |

Now connect this to capacity. Two moderators who can look at 300 posts are in the same position as a team that can look at any number for a price of 2 each: the rule sends 298. Economists call that the *shadow price* of the limit, and it answers a practical question. Adding room for one more look is worth about 2, four times its cost of 0.5, so this team is too small.

It also changes the queue. The natural order for a review queue is the highest score first. But a post with a 95% chance of harm hardly needs a person; hiding it unseen risks $0.05 \times 6 = 0.3$. The posts that repay a look are the ones where a mistake is likely *and* dear, and `worth_a_look` measures that. It peaks at $p = 6/26 = 0.23$, where the look saves 4.6 on average.

| Probability of harm | 0.01 | 0.05 | 0.10 | 0.23 | 0.50 | 0.80 | 0.95 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Worth of a look | 0.2 | 1.0 | 2.0 | 4.6 | 3.0 | 1.2 | 0.3 |

I compared the two orders on 20 separately generated worlds of 40,000 posts each, with 300 looks per 20,000 posts. Reviewing the 300 highest scores and publishing the rest cost 3,020 on average. Giving the looks to the posts most worth one, and hiding or publishing the others by price, cost 2,825, and was cheaper in all 20 worlds. The saving came from work the moderators were already doing, spent on different posts.

There is a limit to this argument. It assumes that a moderator is always right, that the queue is read the same day, and that hiding a post unseen is acceptable to the people it happens to. The last of these is not arithmetic. The board decided that no post is hidden for more than a day without a person seeing it, whatever the probability, and the model works inside that rule.

## Every line at once

A line has to be chosen before the model can act, but models are often compared before anyone has chosen one. Sweeping the line from top to bottom gives two curves that describe the model at every line.

### Python
```python
def curve_points(scores, truth):
    """(false alarm rate, recall, precision) at every line that matters, highest first."""
    harmful = sum(truth)
    fine = len(truth) - harmful
    order = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)
    caught = alarms = 0
    points = [(0.0, 0.0, 1.0)]
    for place, i in enumerate(order, start=1):
        if truth[i]:
            caught += 1
        else:
            alarms += 1
        if place == len(order) or scores[order[place]] != scores[i]:
            points.append((alarms / fine, caught / harmful, caught / place))
    return points


def auc_by_ranks(scores, truth):
    """Chance that a random harmful post outscores a random fine one; a tie counts half."""
    order = sorted(range(len(scores)), key=lambda i: scores[i])
    harmful, rank_total, start = sum(truth), 0.0, 0
    while start < len(order):
        end = start
        while end < len(order) and scores[order[end]] == scores[order[start]]:
            end += 1
        average_rank = (start + 1 + end) / 2
        rank_total += average_rank * sum(truth[order[i]] for i in range(start, end))
        start = end
    beaten = rank_total - harmful * (harmful + 1) / 2
    return beaten / (harmful * (len(truth) - harmful))
```

The *ROC curve* plots recall against the false alarm rate. The *precision–recall curve* plots precision against recall. The area under the ROC curve is the AUC from Chapter 3, and it has a second meaning that needs no curve at all: hold a race between one harmful post and one fine post, both picked at random, and the AUC is the chance that the harmful one has the higher score.

Try it on harmful posts scoring 0.9, 0.6 and 0.3 and fine posts scoring 0.7, 0.4, 0.3 and 0.2. There are twelve races. The 0.9 wins all four, the 0.6 wins three, and the 0.3 wins one and ties one. That is $8.5 / 12 = 0.71$. `auc_by_ranks` counts the same races without running them: in a list sorted from the lowest score, a post's rank is the number of posts at or below it, so adding up the ranks of the harmful posts and taking away the $h(h+1)/2$ they would have collected from each other leaves the number of fine posts they beat.

On the test posts the AUC is 0.927, which sounds excellent. A harmful post outranks a fine one 93 times in 100. But the noticeboard has 65 fine posts for every harmful one, so the harmful post is not in one race but in thousands, and the few it loses are enough to fill the top of the queue with innocent posts. The precision–recall curve shows that and the ROC curve does not.

![Two square charts. On the left, three ROC curves for the same model on mixes with 0.4, 1.5 and 13 per cent harmful posts lie on top of each other near the upper left corner. On the right, the precision–recall curves for the same three mixes are far apart: the richest mix stays near the top, the poorest drops quickly.](05-two-curves.svg)
<p align="center">Figure 5: One model, three mixes. The ROC curves coincide; the precision–recall curves do not.</p>

Figure 5 changes nothing but the mix: once with four in five harmful posts removed, once as it is, and once with nine in ten fine posts removed.

| Mix | Harmful share | AUC | Average precision |
| --- | --- | --- | --- |
| Four in five harmful posts removed | 0.4% | 0.931 | 0.42 |
| The test set as it is | 1.5% | 0.927 | 0.58 |
| Nine in ten fine posts removed | 13% | 0.926 | 0.80 |

This gives a rule for reading other people's results. An AUC measured on a balanced sample still means something at your mix, provided the harmful posts are of the same kind. An average precision does not: 0.80 on somebody's enriched test set and 0.58 on your own posts can be the same model. Before comparing two average precisions, ask for the two base rates.

Neither area says how the model does *at the line you will use*. Two ROC curves can cross, with one model better for a queue of 300 and the other for a queue of 3,000, and the areas will average that away. When the line is known, compare models there.

### An improvement that was only a shift

A colleague reports that a new version lifts recall at the usual line from 0.56 to 0.61. The new version, it turns out, adds 1 to the log-odds of every score and does nothing else. Every post moved up, so more of them crossed 0.5: 184 harmful posts caught instead of 169, and 135 false alarms instead of 85. The same result was available from the old version by lowering the line.

The order of the posts has not changed, so both areas are identical, and so is everything measured at equal effort. Among the 254 highest scores, each version finds 169 harmful posts. That is the comparison to ask for. Scores from two models are in two private currencies, and a line of 0.5 means something different in each. Compare them at the same *number of flags*, the same false alarm rate or the same cost, each with the line that achieves it. The mirror image also happens: a better model with more cautious scores looks worse at the old line, and is thrown away.

## The base rate moves precision

Recall and the false alarm rate describe the model: what happens to a harmful post, and what happens to a fine one. Precision also depends on how many harmful posts there are. With a share $\pi$ of harmful posts, recall $r$ and false alarm rate $f$:

$$\text{precision} = \frac{r\,\pi}{r\,\pi + f\,(1 - \pi)}$$

Keep the line at 0.5, with $r = 0.56$ and $f = 0.43\%$, and change only the mix:

| Harmful share | Situation | Precision |
| --- | --- | --- |
| 0.3% | A quiet month | 0.28 |
| 1.5% | The test set | 0.66 |
| 5% | A wave of scams | 0.87 |

Nothing about the model changed, yet in a quiet month nearly three flags in four are false. This is why a model's precision is meaningless without the base rate it was measured at, and why precision on a test set enriched with rare cases, as Chapter 2 suggests for collecting them, must be recomputed at the real rate.

Few people can check that formula in their heads, and it is easier to believe in counts. Take 10,000 posts in a quiet month. Thirty are harmful, and the filter catches about 17 of them. The other 9,970 are fine, and it flags 43. So the moderators see 60 flags and 17 are real. Say it that way in a meeting and nobody needs the Greek letters.

One caution about the last row of the table. The formula assumes that a harmful post in a scam wave looks like a harmful post last month. A wave is usually one new trick repeated many times, and if the model has not seen that trick, recall falls just as the base rate rises. Treat 0.87 as what would happen if only the mix moved, and check the recall on the wave itself, which needs labels that the next section shows how to collect.

When positives are rare, the ROC curve can look excellent while precision is poor, so show the precision–recall curve, at the real mix, to anyone who will act on the flags.

## The harmful posts nobody saw

Everything so far assumed that we know the truth about every post. In a made-up world we do. On a real noticeboard, a post gets a label when a moderator looks at it, and a moderator looks at it when the model flags it or a resident complains. The posts the model missed quietly are recorded as fine.

See what that does to recall. At a line of 0.5 the model catches 169 of 302. Suppose residents report four in ten of the 133 it misses, so 53 more become known. The records now show 222 harmful posts, of which the model caught 169, and the dashboard says recall is 0.76. The true figure is 0.56. Worse, a model that misses *more* subtle scams, the ones residents also fail to notice, looks no worse at all.

Precision does not have this problem, because every flagged post is looked at. Recall needs somebody to look where nobody looked. The question is where to spend that effort, and it is worth some arithmetic, because careful labelling is slow: 1,000 posts at 30 seconds each is more than a working day.

**First plan: 1,000 posts at random from everything.** Honest and wasteful. About 15 of them will be harmful, and recall is then a share of 15.

**Second plan: use what is already known.** The 254 flagged posts have been looked at, and 169 were harmful. Nothing about them is uncertain. Only the number of misses is, so take all 1,000 from the 19,746 posts below the line and scale up: if 7 of the 1,000 turn out harmful, the estimate is $7 \times 19.746 \approx 138$ missed.

**Third plan: look harder where the misses probably are.** A post scoring 0.3 is far more likely to be a missed scam than one scoring 0.0001. Cut the posts below the line into bands by score, take a larger share of the suspicious bands, and give each labelled post a *weight*: the number of posts it stands for.

### Python
```python
from bisect import bisect_right


def sample_by_band(scores, edges, takes, rng):
    """Choose posts to label: takes[b] at random from band b of the score.

    Returns (position, weight) pairs; the weight is how many posts that one stands for.
    """
    bands = [[] for _ in takes]
    for i, s in enumerate(scores):
        bands[bisect_right(edges, s)].append(i)
    chosen = []
    for band, take in zip(bands, takes):
        take = min(take, len(band))
        chosen += [(i, len(band) / take) for i in rng.sample(band, take)]
    return chosen


def estimated_recall(caught, labelled):
    """Recall, when every flagged post was checked and `labelled` holds (weight, harmful)
    for a weighted sample of the posts below the line."""
    missed = sum(weight for weight, harmful in labelled if harmful)
    return caught / (caught + missed) if caught + missed else 1.0
```

| Score band | Posts below the line | Labelled | Weight of each |
| --- | --- | --- | --- |
| Under 0.001 | 12,901 | 430 | 30.0 |
| 0.001 to 0.005 | 3,854 | 250 | 15.4 |
| 0.005 to 0.02 | 1,883 | 135 | 13.9 |
| 0.02 to 0.1 | 873 | 115 | 7.6 |
| 0.1 to 0.5 | 235 | 70 | 3.4 |

The numbers to label follow a known recipe: take from each band in proportion to its size times the spread you expect in it, $n\sqrt{p(1-p)}$, with $p$ guessed from last month's calibrated scores. The recipe does something people find surprising. It still sends 430 labels, the largest share, to posts the model is almost sure about, because that band is enormous and even a tiny rate of misses there adds up. In this world 20 of the 133 misses sit there.

I ran each plan 2,000 times on the test posts, with a new random sample each time, and recorded the estimate of recall.

![Three rows of estimates of recall on a scale from 0.2 to 1. A thousand posts at random from everything spreads from 0.31 to 0.80. A thousand from below the line spreads from 0.42 to 0.74. A thousand by band spreads from 0.43 to 0.72. A vertical line marks the true value, 0.56.](05-label-plans.svg)
<p align="center">Figure 6: The middle 95% of 2,000 estimates of recall from each plan. The labelling effort is the same; the uncertainty is not.</p>

The typical error falls from 0.125 to 0.094 to 0.075. Since the error shrinks with the square root of the sample, matching the third plan with the first would take $(0.125 / 0.075)^2 \approx 2.8$ times as many labels. Even so, look at the last row of Figure 6: a whole day of careful labelling places recall somewhere between 0.43 and 0.72. Recall on a rare outcome is expensive to know, which is a good reason to label a few hundred posts every month and pool them, instead of a thousand once.

Two rules keep the estimate honest. Every post must have *some* chance of being chosen, or the posts with no chance are invisible again; it is tempting to skip the lowest band, and that would hide 20 misses here. And the weights must travel with the labels, in the same table. Somebody will otherwise train on those rows as if they were a natural sample.

The same trick works for any model whose labels depend on its own decisions. In fraud checks and medical screening, the cases without a label are the ones it waved through. In lending they are the ones it refused, since nobody learns whether a refused loan would have been repaid. Pay for a small weighted sample of whichever cases leave no trace.

## Does 70% mean 70%?

Take all the days on which a forecast said 70% chance of rain. If it rained on about 70% of them, the forecast is *calibrated*. A model can rank things in the right order and still be badly calibrated, which matters as soon as you multiply its output by money.

Check by grouping predictions into bands and comparing each band's average with what happened. Resampling the training data is a common reason for the two to differ; Chapter 2 shows the exact correction for that case.

### Python
```python
def calibration_table(probs, truth, bands=10):
    """For each band of predicted probability: (posts, mean prediction, share harmful)."""
    sums = [[0, 0.0, 0] for _ in range(bands)]
    for p, t in zip(probs, truth):
        band = sums[min(int(p * bands), bands - 1)]
        band[0] += 1
        band[1] += p
        band[2] += t
    return [(n, total / n, hits / n) for n, total, hits in sums if n]


def calibration_error(probs, truth, bands=10):
    """The gap between prediction and outcome, averaged over posts."""
    table = calibration_table(probs, truth, bands)
    return sum(n * abs(said - seen) for n, said, seen in table) / len(probs)


def brier(probs, truth):
    """Mean squared gap between each probability and what happened (1 or 0)."""
    return sum((p - t) ** 2 for p, t in zip(probs, truth)) / len(probs)
```

The test posts, by band of score:

| Band | Posts | Average score | Share harmful |
| --- | --- | --- | --- |
| 0.0–0.1 | 19,511 | 0.004 | 0.005 |
| 0.1–0.2 | 132 | 0.14 | 0.05 |
| 0.3–0.4 | 32 | 0.36 | 0.16 |
| 0.5–0.6 | 26 | 0.54 | 0.42 |
| 0.7–0.8 | 23 | 0.75 | 0.35 |
| 0.9–1.0 | 145 | 0.97 | 0.83 |

(Four bands are left out to save space.) Every band above the first overstates the risk, the classic pattern of an *overconfident* model. A score of 0.75 means about a one-in-three chance. A policy written in probabilities, such as "hide at once only when at least 80% sure", would hide posts scoring 0.8 to 0.9 that are harmful only 59% of the time. And the scores add up to 339 expected harmful posts against 302 real ones, so a moderator rota planned from them would be 12% too large.

The summary numbers barely notice. The *calibration error*, the gap between prediction and outcome averaged over posts, is 0.0055, because 19,511 posts sit in the bottom band where the model is right. The *Brier score*, the mean squared gap between each probability and the 0 or 1 that happened, is 0.0093. Both are useful for comparing two versions; neither shows *where* the trouble is. Read the table.

Read it with its counts, too. The band from 0.7 to 0.8 holds 23 posts, of which 8 were harmful. Eight of 23 is compatible with a true share anywhere from about 0.19 to 0.55, so the dip in that band compared with its neighbours means nothing. What is hard to put down to chance is that nine bands out of nine lean the same way.

### Fixing it

A *calibration map* turns scores into probabilities, learned on validation posts and applied everywhere after. The simplest that respects the ranking is *isotonic regression*: the best fit that never decreases as the score rises.

### Python
```python
def fit_isotonic(scores, truth):
    """Map scores to probabilities that never fall as the score rises.

    Returns blocks of (highest score in the block, probability), lowest first.
    """
    totals = {}
    for s, t in zip(scores, truth):
        hits, n = totals.get(s, (0, 0))
        totals[s] = (hits + t, n + 1)
    blocks = []
    for s in sorted(totals):
        blocks.append([s, *totals[s]])
        while len(blocks) > 1 and blocks[-2][1] / blocks[-2][2] >= blocks[-1][1] / blocks[-1][2]:
            high, hits, n = blocks.pop()
            blocks[-1] = [high, blocks[-1][1] + hits, blocks[-1][2] + n]
    return [(high, hits / n) for high, hits, n in blocks]


def isotonic_value(blocks, score):
    """The probability of the first block whose highest score is at least `score`."""
    for high, p in blocks:
        if score <= high:
            return p
    return blocks[-1][1]
```

`fit_isotonic` first counts posts and harmful posts for each distinct score, so equal scores always get one probability. Then it walks up the scores keeping a list of blocks, each with its share harmful, and after adding each score it merges the last two blocks while the earlier one has a share at least as high as the later one. This is called *pooling adjacent violators*. Trace it on six posts with scores 1 to 6 and outcomes 0, 1, 0, 0, 1, 1. The blocks grow as [0], then [0][1], then the 0 at score 3 violates the order and merges with the 1 into a block of share 0.5, then the 0 at score 4 merges again into a share of 1/3, and the last two posts form a block with a share of 1. The result maps scores up to 1 to 0, scores 2 to 4 to 1/3, and higher scores to 1.

Fitted on the 20,000 validation posts, it needs 20 blocks. It maps a score of 0.5 to 0.30 and 0.9 to 0.68. On the test posts, every band now lies within seven points of the diagonal, against up to 40 points before; the calibration error falls from 0.0055 to 0.0013, the Brier score from 0.0093 to 0.0087, and the expected count from 339 to 316.

![A square chart with predicted probability across and observed share up. A dashed diagonal marks perfect calibration. Points for the raw scores sit well below it in the middle and upper bands; points after isotonic calibration lie close to it.](05-reliability.svg)
<p align="center">Figure 7: Calibration before and after. Raw scores overstate the risk; the isotonic map brings each band close to the diagonal.</p>

Two cautions. The map's top block was entirely harmful on validation, so it says 1.0; on test, 94% of those posts were harmful. Never let a calibrated probability reach exactly 0 or 1. And a map learned on one month drifts as the world changes, so refit it whenever the model is retrained, and check it monthly, as Chapter 7, Watching for Drift, describes.

## Choosing a calibration map

Isotonic regression assumes almost nothing, and pays for that by needing many posts. The common alternative assumes a shape. If a model is overconfident in the same way everywhere, its log-odds are the true log-odds stretched and shifted, so two numbers undo the damage: $\text{log-odds}_{\text{true}} \approx a \times \text{log-odds}_{\text{score}} + b$. This is *Platt scaling*, or a logistic map, and fitting it is a logistic regression with a single feature.

### Python
```python
def log_odds(p):
    return math.log(p / (1 - p))


def sigmoid(x):
    return 1 / (1 + math.exp(-x)) if x >= 0 else math.exp(x) / (1 + math.exp(x))


def fit_platt(scores, truth, steps=50):
    """Slope and shift for the log-odds of a score, by Newton's method.

    Scores must lie strictly between 0 and 1. Aiming a little inside 0 and 1 keeps
    the slope finite when the validation set separates perfectly.
    """
    xs = [log_odds(s) for s in scores]
    hits = sum(truth)
    high, low = (hits + 1) / (hits + 2), 1 / (len(truth) - hits + 2)
    slope, shift = 0.0, log_odds((hits + 1) / (len(truth) + 2))
    for _ in range(steps):
        g_slope = g_shift = a = b = c = 0.0
        for x, t in zip(xs, truth):
            p = sigmoid(slope * x + shift)
            miss, w = p - (high if t else low), p * (1 - p)
            g_slope += miss * x
            g_shift += miss
            a, b, c = a + w * x * x, b + w * x, c + w
        det = a * c - b * b
        step_slope = (c * g_slope - b * g_shift) / det
        step_shift = (a * g_shift - b * g_slope) / det
        slope, shift = slope - step_slope, shift - step_shift
        if abs(step_slope) + abs(step_shift) < 1e-9:
            break
    return slope, shift


def platt_value(fitted, score):
    slope, shift = fitted
    return sigmoid(slope * log_odds(score) + shift)


def log_loss(probs, truth):
    """Average surprise. Every probability must lie strictly between 0 and 1."""
    return -sum(math.log(p if t else 1 - p) for p, t in zip(probs, truth)) / len(probs)
```

Each step computes the slope of the loss in both directions and how fast that slope is changing, and jumps to where a parabola with that shape would bottom out. On this data eight or nine jumps are enough. Two details save trouble. The search starts from "every post has the base rate", because starting from an arbitrary slope can overshoot and never come back when harmful posts are rare. And the targets are $(h + 1)/(h + 2)$ for the $h$ harmful posts and $1/(m + 2)$ for the $m$ fine ones, not 1 and 0, a correction from Platt's original method that stops a handful of examples from demanding certainty.

On the validation posts the fit gives a slope of 0.626 and a shift of −1.05. A slope below 1 is overconfidence, measured: every log-odds has to be shrunk by about a third. A raw score of 0.5 becomes 0.26, 0.9 becomes 0.58, and 0.99 becomes 0.86. On the test posts the log loss falls from 0.0448 to 0.0402, slightly better than the isotonic map's 0.0410.

### How many posts does a map need?

I fitted both maps on validation sets of different sizes, twenty fresh sets for each size, and scored them on the same 50,000 unseen posts. Isotonic probabilities were kept between 0.001 and 0.999. With no map at all the log loss is 0.0479.

| Validation posts | Harmful among them, about | Logistic map | Isotonic map |
| --- | --- | --- | --- |
| 300 | 4 | 0.0473 | 0.0710 |
| 1,000 | 16 | 0.0446 | 0.0509 |
| 3,000 | 49 | 0.0440 | 0.0464 |
| 10,000 | 159 | 0.0438 | 0.0446 |
| 30,000 | 479 | 0.0437 | 0.0441 |

![Log loss against the number of validation posts, from 300 to 30,000 on a logarithmic axis. The isotonic curve starts far above a dashed line for no map, crosses it between 1,000 and 3,000 posts, and falls to meet the logistic curve, which stays below the dashed line throughout.](05-map-size.svg)
<p align="center">Figure 8: What a calibration map costs when it is learned from too little. With 1,000 posts or fewer, the isotonic map does more harm than leaving the scores alone.</p>

With 1,000 posts the isotonic map is still *worse than nothing*, although a common rule of thumb says that about 1,000 rows are enough for it. Rows are the wrong thing to count. These 1,000 posts hold 16 harmful ones, and it is the rarer outcome that a map learns from. Count those.

The logistic map wins everywhere in this table, and it should: this made-up model is distorted in exactly the shape the map assumes. Real distortions can bend. To imitate one, I replaced every score by its cube root, which keeps the order and ruins the shape. The isotonic results did not change in any digit, because isotonic regression sees only the order. The logistic map went from 0.0437 to 0.0448 with 30,000 posts, and lost. So: a logistic map with few harmful examples, isotonic when there are several hundred, and a look at the calibration table afterwards either way.

### The Brier score in three parts

Two forecasters can have the same Brier score for opposite reasons, one honest and vague, the other sharp and boastful. If forecasts take a limited set of values, the score splits exactly. Group the posts by forecast value; group $g$ has $n_g$ posts, forecast $p_g$ and harmful share $o_g$, and the overall share is $\bar{o}$:

$$\text{Brier} = \underbrace{\frac{1}{N}\sum_g n_g (p_g - o_g)^2}_{\text{reliability}} - \underbrace{\frac{1}{N}\sum_g n_g (o_g - \bar{o})^2}_{\text{resolution}} + \underbrace{\bar{o}(1 - \bar{o})}_{\text{uncertainty}}$$

### Python
```python
def brier_parts(probs, truth):
    """(reliability, resolution, uncertainty): the first minus the second plus the third
    is the Brier score. Forecasts should take a limited number of values."""
    groups = {}
    for p, t in zip(probs, truth):
        n, hits = groups.get(p, (0, 0))
        groups[p] = (n + 1, hits + t)
    base = sum(truth) / len(truth)
    reliability = sum(n * (p - hits / n) ** 2 for p, (n, hits) in groups.items())
    resolution = sum(n * (hits / n - base) ** 2 for n, hits in groups.values())
    return reliability / len(truth), resolution / len(truth), base * (1 - base)
```

*Reliability* is the price of being miscalibrated, and lower is better. *Resolution* is the credit for telling posts apart, and higher is better. *Uncertainty* belongs to the world and is the same for every model. On the test posts, with values multiplied by 1,000:

| Forecast | Reliability | Resolution | Uncertainty | Brier |
| --- | --- | --- | --- | --- |
| Always the base rate | 0.00 | 0.00 | 14.87 | 14.87 |
| Raw scores, rounded to one decimal | 0.79 | 6.21 | 14.87 | 9.45 |
| After the isotonic map | 0.06 | 6.20 | 14.87 | 8.74 |

Always saying the base rate is perfectly calibrated and useless, which is why calibration alone is never the goal. The last two rows have almost the same resolution. The map did not make the model any better at telling posts apart; it could not, since it keeps the order. It removed nearly all of the reliability penalty, and that is the whole improvement. When you see a Brier score fall, ask which part moved: reliability can be fixed in an afternoon with a map, and resolution needs a better model.

### Scores that reward honesty

Why square the gap in the Brier score, when the plain gap $|p - y|$ is simpler? Because the plain gap pays a forecaster to lie. Suppose a post has a true 30% chance of being harmful, and look at what each score charges on average for different claims.

| Claimed probability | Plain gap | Squared gap (Brier) | Log loss |
| --- | --- | --- | --- |
| 0 | **0.30** | 0.30 | unlimited |
| 0.1 | 0.34 | 0.25 | 0.76 |
| 0.3, the truth | 0.42 | **0.21** | **0.61** |
| 0.5 | 0.50 | 0.25 | 0.69 |

Lower is better. The plain gap is smallest for the claim "no chance at all", so a model tuned on it learns to round every doubt down to 0 or up to 1. The other two are smallest at the truth, and that holds for any true chance $\pi$. The expected squared gap for a claim $q$ is $\pi(1-q)^2 + (1-\pi)q^2$. Its slope in $q$ is $2(q - \pi)$: negative while $q$ is below $\pi$, positive above it, and zero only at $q = \pi$. A score that is best at the truth and nowhere else is called *strictly proper*. The Brier score and the log loss both are. Accuracy at a line of 0.5 is not, since every claim below 0.5 earns the same mark.

So train and compare probabilities with a strictly proper score, whatever you report afterwards. Between the two, log loss punishes confident mistakes without limit, which suits decisions where being sure and wrong is a disaster, and it needs every probability to stay clear of 0 and 1. The Brier score is bounded and forgives more.

## Numbers, not classes

When the model predicts a number, such as the bus loads of Chapter 4, the same principle holds: pick the measure whose mistakes match the decision's. Five trips carried 10, 40, 2, 60 and 25 passengers, against predictions of 12, 35, 6, 66 and 25.

| Measure | How it is computed | Value | What it rewards |
| --- | --- | --- | --- |
| Mean absolute error | Average size of a miss | 3.4 | Every passenger counts the same |
| Root mean squared error | Square root of the average squared miss | 4.02 | Avoiding large misses |
| Mean absolute percentage error | Average of miss over actual | 48.5% | Small relative misses |
| Weighted percentage error | Total miss over total actual | 12.4% | The same, without tiny actuals dominating |
| Bias | Average of prediction minus actual | +1.4 | Being right on average |

The percentage error looks alarming because of one trip: predicting 6 for a trip that carried 2 is a 200% miss, though it is only 4 passengers. Percentage errors explode whenever actuals can be small, and they are undefined at zero, so prefer the weighted version or an absolute measure. Always report the bias as well: a model can have a small absolute error and still lean steadily one way, and a steady lean is the easiest fault to fix and the costliest to ignore.

The choice of measure can choose the winner. A second model predicts 10, 40, 2, 48 and 25: perfect four times, and 12 passengers short on the busiest trip. Its mean absolute error is 2.4, better than 3.4. Its root mean squared error is 5.37, worse than 4.02. If twelve people left at a stop are twelve times as bad as one, the second model wins. If the depot can absorb a handful of extra passengers on any trip but not a dozen, the first one does. Nothing in the data settles that; somebody at the depot has to say it.

A raw error also needs a yardstick. Is 3.4 passengers good? On a route that carries 10 it is poor and on one that carries 80 it is superb. Divide by the error of a rule that anyone could use for free, such as "the same as yesterday".

### Python
```python
def skill(actual, predicted, naive):
    """Share of the naive forecast's absolute error that the model removes.

    1 is perfect, 0 is no better than the naive forecast, and below 0 is worse.
    """
    model = sum(abs(a - p) for a, p in zip(actual, predicted))
    free = sum(abs(a - n) for a, n in zip(actual, naive))
    return 1 - model / free if free else 0.0
```

If yesterday's same trips carried 14, 36, 4, 52 and 29, the naive rule misses by 4.4 on average, so the first model has a skill of 0.23 and the second 0.45. Skill has no units, so it can be compared between a quiet route and a busy one, or between bus loads and rainfall, and a negative value is a bug report in one number.

## Lists have an order

For search and recommendations, position matters. People look at the top few, so a good result in tenth place is worth little. Measures such as NDCG give less credit the further down a good item appears. Report them for the length of list that people really see.

The moderators' queue is a list too, and its posts differ in severity: 3 for a threat or dangerous goods, 2 for a scam, 1 for rudeness, 0 for a fine post. A queue should put the worst first.

### Python
```python
def dcg(gains, k):
    """Discounted gain of the first k items: a place lower counts for less."""
    return sum((2 ** g - 1) / math.log2(place + 1) for place, g in enumerate(gains[:k], start=1))


def ndcg_at_k(gains, k, all_gains=None):
    """dcg of the order shown, over the best possible order of all_gains."""
    ideal = dcg(sorted(all_gains if all_gains is not None else gains, reverse=True), k)
    return dcg(gains, k) / ideal if ideal else 0.0


def reciprocal_rank(gains):
    """1 over the place of the first useful item, or 0 if there is none."""
    return next((1 / place for place, g in enumerate(gains, start=1) if g > 0), 0.0)
```

*Discounted cumulative gain* (DCG) gives each item $2^g - 1$ points for its grade $g$, divided by $\log_2(\text{place} + 1)$, so the first place counts in full, the second about 0.63, the third 0.5. NDCG divides by the DCG of the best possible order, so 1.0 is perfect. Trace a queue whose first five posts have grades 2, 0, 3, 1 and 0:

$$\text{DCG} = \frac{3}{1} + \frac{0}{1.585} + \frac{7}{2} + \frac{1}{2.322} + 0 = 6.93$$

The best order, 3, 2, 1, 0, 0, scores $7 + 3/1.585 + 1/2 = 9.39$, so NDCG at 5 is $6.93 / 9.39 = 0.74$. Putting the threat third cost a quarter of the score. If severe posts exist beyond the first five, pass them as `all_gains`, or the measure will praise a list for missing them.

Suppose the waiting posts have grades 3, 2, 2, 2, 1, 1 and four zeros, and three systems offer different first fives.

| First five | Reciprocal rank | Precision at 5 | NDCG at 5 |
| --- | --- | --- | --- |
| X: 3, 0, 0, 0, 0 | 1.0 | 0.2 | 0.58 |
| Y: 0, 2, 2, 2, 1 | 0.5 | 0.8 | 0.42 |
| Z: 1, 1, 0, 0, 3 | 1.0 | 0.6 | 0.36 |

Precision prefers Y, which wastes the least of the moderators' time. NDCG prefers X, which shows the threat at once and then nothing. Reciprocal rank cannot separate X from Z, though Z leads with two rude posts and buries a threat in fifth place. Each measure answers a different question, and the user's task says which one is being asked:

| What the person is doing | Measure | Why |
| --- | --- | --- |
| Looking for one known thing, such as a form | Reciprocal rank | After the first hit they stop |
| Working through a pile with a fixed amount of time | Precision at k, with k the pile they finish | Every wasted look costs the same |
| Choosing among things of different value | NDCG at the length seen | Grades and order both matter |
| Feeding a second stage that will sort again | Recall at k | Order is the next stage's job; absence cannot be repaired |

The gain $2^g - 1$ is itself a judgement. It says that one threat is worth 7 rude posts. If your moderators would trade a threat for 30, use gains that say so; the formula does not care, and the default was never about your board.

## How sure is the number?

Recall at a line of 0.5 is 0.56, but it was measured on 302 harmful posts, and a different 302 would give a different number. Chapter 2 gave a formula for the wobble of a share. The *bootstrap* works for any measure: resample the test rows with replacement, recompute the measure, repeat a few thousand times, and keep the middle 95% of the results.

### Python
```python
def bootstrap_interval(items, statistic, rounds=2000, level=0.95, seed=0):
    """A range for statistic(items), from resampling the items with replacement."""
    rng = random.Random(seed)
    values = sorted(statistic(rng.choices(items, k=len(items))) for _ in range(rounds))
    low = values[int((1 - level) / 2 * rounds)]
    high = values[int((1 + level) / 2 * rounds) - 1]
    return low, high
```

For recall, the 95% interval is 0.51 to 0.62. For precision at 300 it is 0.53 to 0.67. A claim that a new model "improves recall from 0.56 to 0.58" on this test set is a claim about noise.

Resampling is a stand-in for something you cannot do, which is to collect another test set. It only imitates the kind of luck that a fresh draw of *items* would bring. So the important decision is what an item is, and the next two examples show what happens when it is chosen well and badly. They need posts with authors and with scores from two models.

### Python
```python
def make_author_posts(authors=6000, seed=11):
    """Made-up posts as (author, harmful, old score, new score). A few authors are
    scammers, who post a lot, and whose posts resemble each other."""
    rng = random.Random(seed)
    rows = []
    for author in range(authors):
        scammer = rng.random() < 0.012
        count = 1 + int(rng.expovariate(1 / 8 if scammer else 1 / 2))
        plainness = rng.gauss(0.6, 1.6)
        for _ in range(count):
            harmful = scammer or rng.random() < 0.004
            odds = plainness + rng.gauss(0, 0.6) if harmful else rng.gauss(-6, 1.6)
            old = sigmoid(odds + rng.gauss(0, 0.8))
            new = sigmoid(odds + (0.35 if harmful else 0) + rng.gauss(0, 0.8))
            rows.append((author, harmful, old, new))
    return rows


def recall_of(rows, column, line=0.5):
    """Share of the harmful rows whose score in the given column reaches the line."""
    harmful = [row for row in rows if row[1]]
    return sum(row[column] >= line for row in harmful) / len(harmful)
```

`make_author_posts()` gives 15,697 posts, of which 821 are harmful, written by 123 different authors. The old model catches 58.5% of them and the new one 63.2%.

### Compare in pairs

Bootstrapped separately on the 821 harmful posts, the old model's recall runs from 0.551 to 0.619 and the new one's from 0.598 to 0.664. The ranges overlap, and many reports would stop there and call it a draw.

That throws away the best evidence in the file. Both models read the same posts. When a resample happens to contain many easy posts, both recalls go up, and the *difference* barely moves. So score both models on the same resampled posts and keep the difference each time:

```python
def recall_gain(rows):
    return recall_of(rows, 3) - recall_of(rows, 2)
```

The interval for the gain is 0.015 to 0.077, which excludes zero. A count shows why this works. Both models catch 405 of the posts and both miss 227; those 632 say nothing about which is better. The new model alone catches 114 and the old one alone 75. The whole comparison is 114 against 75, and a fair coin would give a split that uneven about 1 time in 180.

![Horizontal interval bars. Recall of the old model, resampling posts: 0.55 to 0.62. New model: 0.60 to 0.66, overlapping. Below, the old model's recall when whole authors are resampled: 0.50 to 0.68. On a second scale, the gain in recall computed in pairs, 0.015 to 0.077 by posts and 0.017 to 0.078 by authors, both clear of zero.](05-intervals.svg)
<p align="center">Figure 9: The same data, resampled in different ways. Pairing reveals a gain that separate intervals hide; resampling authors shows how little is known about the recall itself.</p>

The same reasoning tells you how large a paired test has to be. What matters is the gain you want to see and the share of items on which the two models *disagree*.

### Python
```python
from statistics import NormalDist


def pairs_needed(gain, disagree, alpha=0.05, power=0.8):
    """Items to test both models on, to detect a gain in the share right, when they
    disagree on the given share of items."""
    z = NormalDist().inv_cdf
    a = z(1 - alpha / 2) * math.sqrt(disagree)
    b = z(power) * math.sqrt(disagree - gain ** 2)
    return math.ceil((a + b) ** 2 / gain ** 2)
```

| Gain to detect, from 60% | Two separate sets, items in each | One shared set, disagreeing on 30% | Disagreeing on 10% |
| --- | --- | --- | --- |
| 5 points | 1,468 | 940 | 312 |
| 3 points | 4,126 | 2,614 | 870 |
| 2 points | 9,333 | 5,885 | 1,960 |
| 1 point | 37,510 | 23,545 | 7,847 |

These are counts of *harmful* posts if the measure is recall. The table explains two common experiences. Small tweaks to one model are cheap to compare, because the two versions agree almost everywhere. And a gain of one point is out of reach for most teams, whatever they report. If your test set holds 300 harmful posts, decide now that you will not argue about anything under 5 points, and spend the saved time on collecting more.

### Resample what arrives together

The posts are not 821 independent facts. One scammer wrote 71 of them, all in the same style, and a model tends to catch all of them or none. A fresh month would bring different *scammers*, so the item to resample is the author with all of their posts.

The code for that already exists. Group the harmful posts by author, and hand the groups to `bootstrap_interval` as the items, with a statistic that flattens them first. Recall of the old model now runs from 0.50 to 0.68, more than two and a half times as wide as before. The 821 posts carry about as much information as 123 independent ones would, which happens to be the number of authors. The interval printed by resampling posts was not conservative or approximate; it answered a question nobody asked, namely how recall would vary if the same 123 people wrote another batch of posts.

The paired gain hardly changes, 0.017 to 0.078, because most of an author's peculiarity hits both models alike. That is a second reason to compare in pairs.

Look for the group before computing any interval. Posts share an author, photos share a camera, readings share a sensor, trips share a day, and patients share a clinic. If you are unsure, compute the interval both ways. If the grouped one is much wider, believe it.

### When there is almost nothing to count

With a handful of cases the bootstrap misleads. A group with 40 harmful posts, all caught, has a recall of 1.0 in every resample, so its interval is "1.0 to 1.0", which claims certainty from 40 examples. A formula published by Edwin Wilson in 1927 behaves better near the ends.

### Python
```python
def wilson_interval(hits, n, level=0.95):
    """A range for a share, sensible even when hits is 0 or n."""
    z = NormalDist().inv_cdf((1 + level) / 2)
    share = hits / n
    centre = (share + z * z / (2 * n)) / (1 + z * z / n)
    half = z * math.sqrt(share * (1 - share) / n + z * z / (4 * n * n)) / (1 + z * z / n)
    return max(0.0, centre - half), min(1.0, centre + half)
```

For 40 of 40 it gives 0.91 to 1. For 169 of 302 it gives 0.50 to 0.61, nearly the same as the bootstrap, as it should with plenty of data.

For the special case of no failures at all there is an estimate you can do while someone is still talking. If something has never happened in $n$ independent tries, its rate is, with 95% confidence, below about $3/n$. Forty dangerous posts and none missed: the miss rate could still be 7.5%. Three hundred and none missed: 1%. The next time somebody says "it has never failed", ask for $n$ and divide.

## Slice it

An average of 92% can be made of 97% for most people and 60% for a few. Report results for groups that matter: new and old users, languages, regions, device types. For decisions about people, look at error rates for each group and talk about the differences before launch.

### Python
```python
def rates_by_group(posts, line):
    """For each group: posts, harmful posts, precision, recall and false alarm rate."""
    report = {}
    for group in sorted({g for g, _, _ in posts}):
        mine = [(s, t) for g, s, t in posts if g == group]
        c = confusion([s for s, _ in mine], [t for _, t in mine], line)
        flagged, harmful = c["caught"] + c["false alarm"], c["caught"] + c["missed"]
        report[group] = {
            "posts": len(mine),
            "harmful": harmful,
            "precision": c["caught"] / flagged if flagged else None,
            "recall": c["caught"] / harmful if harmful else None,
            "false alarm rate": c["false alarm"] / (len(mine) - harmful),
        }
    return report
```

At a line of 0.5 on the test posts:

| Group | Posts | Harmful | Precision | Recall | False alarm rate |
| --- | --- | --- | --- | --- | --- |
| First language | 18,010 | 270 | 0.70 | 0.57 | 0.37% |
| Second language | 1,990 | 32 | 0.43 | 0.47 | 1.02% |

A fine post written in a second language is hidden almost three times as often as one in the first language. The overall false alarm rate of 0.43% hides this, because the group is a tenth of the posts. The cause here is built into the made-up data, but it is common in real text models, which see less of some languages and read unfamiliar phrasing as suspicious. The lasting remedies are more labelled examples from the group, features that do not penalise wording, and a separate check of the group's false alarm rate before every launch.

Be careful what you promise. Equal false alarm rates across groups is one fairness goal; equal precision is another. The base rate formula shows that when groups have different shares of harmful posts, a model cannot have both along with equal recall, unless it is perfect. Choose the measure that matches the harm: here, an innocent resident's post being hidden, which argues for equal false alarm rates.

Small groups need intervals too. With 32 harmful posts, the second-language recall of 0.47 could easily be 0.31 or 0.64; use `wilson_interval` before drawing conclusions, and collect more examples where a group is too small to measure.

### Two repairs, and what they cost

New training data takes months. Two repairs are available this week, both learned on validation posts.

The first gives each group its own line, placed so that the same share of innocent posts is flagged.

### Python
```python
def line_for_alarm_rate(scores, truth, rate):
    """The lowest line that flags at most `rate` of the fine posts."""
    fine = sorted((s for s, t in zip(scores, truth) if not t), reverse=True)
    allowed = int(rate * len(fine))
    return math.nextafter(fine[allowed], 2) if allowed < len(fine) else 0.0
```

`fine[allowed]` is the first fine score that must *not* be flagged, so the line sits one representable number above it. With a target of 0.43%, the lines are 0.50 for the first language and 0.76 for the second. The second repair gives each group its own calibration map, so that a probability means the same thing in both languages, and then uses one line for everybody. Its shift is −0.95 for the first language and −1.67 for the second, which removes the extra suspicion that `make_posts` built in.

| On the test posts | False alarms, first | False alarms, second | Recall, first | Recall, second |
| --- | --- | --- | --- | --- |
| One line, 0.5 | 0.37% | 1.02% | 0.57 | 0.47 |
| A line for each group | 0.37% | 0.46% | 0.57 | 0.41 |
| A map for each group, line at 0.26 | 0.39% | 0.56% | 0.58 | 0.41 |

Both repairs bring the false alarm rates together, and both miss two more of the group's 32 harmful posts. That is the honest price: the same residents who are wrongly hidden less often are also protected a little less, until a better model separates their posts properly. Somebody has to decide whether to pay it, and the people best placed to say are residents who post in a second language. Ask some of them.

There is also a question of law. Using a group label at the moment of decision, even to help the group, is restricted in some places and for some kinds of decision, and a language is close to nationality or ethnic origin. Here the app knows the language of the text, not the background of the author, which is a real difference. Take the table to whoever is responsible for legal questions before switching either repair on.

## Forty slices, one alarm

Slicing has its own trap. The noticeboard covers 40 neighbourhoods, and the operations lead asks for a league table of false alarm rates, worst at the top.

### Python
```python
def make_neighbourhoods(count=40, seed=7, rate=0.0043, odd=7, odd_rate=0.010):
    """Made-up (neighbourhood, fine posts, false alarms). All share one rate but `odd`."""
    rng = random.Random(seed)
    rows = []
    for i in range(count):
        n = round(math.exp(rng.uniform(math.log(80), math.log(5000))))
        chance = odd_rate if i == odd else rate
        rows.append((i, n, sum(rng.random() < chance for _ in range(n))))
    return rows
```

Here is the head of the table for March, from `make_neighbourhoods()`.

| Place | Neighbourhood | Fine posts | False alarms | Rate |
| --- | --- | --- | --- | --- |
| 1 | No. 14 | 229 | 5 | 2.18% |
| 2 | No. 2 | 243 | 4 | 1.65% |
| 3 | No. 10 | 320 | 4 | 1.25% |
| 4 | No. 31 | 89 | 1 | 1.12% |
| 5 | No. 7 | 1,389 | 15 | 1.08% |

The overall rate is 0.53%, so No. 14 is four times worse than average. A meeting is arranged with its moderator.

In truth, 39 of the 40 neighbourhoods have the same underlying rate, 0.43%, and only one is different: No. 7, at 1%. The listing says so. The top of the table is occupied by small neighbourhoods because small numbers wobble most, and so is the bottom: the ten "best" neighbourhoods, with a perfect 0%, are nearly all small too. A league table of rates is largely a list of the smallest groups.

![A funnel chart. Each of 40 neighbourhoods is a dot placed by its number of fine posts, from about 80 to 5,000, and its false alarm rate. Curved limits around the overall rate of 0.53 per cent are wide on the left and narrow to the right. Most dots lie within them. Numbers 14 and 2, on the left, sit above the upper limit; so does number 7, further right.](05-funnel.svg)
<p align="center">Figure 10: The same table as a funnel. The limits show how far a neighbourhood of each size strays by chance 95% of the time.</p>

The *funnel chart* in Figure 10 puts size on one axis, so that each dot is judged against others like it. It still leaves three neighbourhoods above the limits, numbers 14, 2 and 7, and with 40 of them that is no surprise: if nothing at all differed, the chance that at least one looked "significant" at the 5% level would be high. I simulated 400 such maps, and 70% had at least one.

A correction by Sture Holm keeps that under control. Compute for each group the chance of a count at least this high if nothing were different, sort those chances, and hold the smallest to a limit of 5% divided by 40, the next to 5% divided by 39, and so on, stopping at the first failure.

### Python
```python
def chance_of_at_least(hits, n, rate):
    """Probability of `hits` or more in n independent tries at the given rate."""
    below, term = 0.0, (1 - rate) ** n
    for k in range(hits):
        below += term
        term *= (n - k) / (k + 1) * rate / (1 - rate)
    return max(0.0, 1 - below)


def holm(p_values, alpha=0.05):
    """Positions that stay significant when all of them are tested together."""
    order = sorted(range(len(p_values)), key=lambda i: p_values[i])
    kept = []
    for step, i in enumerate(order):
        if p_values[i] > alpha / (len(p_values) - step):
            break
        kept.append(i)
    return kept
```

No. 14 has a chance of 0.0080 and No. 7 of 0.0089. The first limit is $0.05/40 = 0.00125$, so neither passes, and with the correction only 2% of the simulated maps raised a false alarm. The price is visible too: the one real problem was not confirmed either.

So do not hold the meeting, and do not forget the finding. March gave you two strong suspects and April can test them. In April, No. 14 had 2 false alarms and No. 7 had 17. With two groups in question instead of 40, each needs a chance below 0.025, and the chances are 0.34 and 0.0016. Now there is something to look into at No. 7, and a moderator at No. 14 who was never accused of anything. *Explore on one period, confirm on the next* costs a month and nothing else.

### Fifty-two weeks, eighteen surprises

A chart over time is another set of slices, and it fools people in the same way. The dashboard shows precision every Monday. A normal week has 5,000 posts and about 63 flags, so weekly precision wobbles by about $\sqrt{0.665 \times 0.335 / 63} \approx 6$ points in a typical week and 12 points in an unlucky one.

I simulated a year of weeks from `make_posts(5000, seed)`, in which the model, the residents and the scammers never change. The first twelve read:

```text
0.61 0.66 0.60 0.76 0.63 0.69 0.80 0.62 0.72 0.70 0.60 0.71
```

Over the year the lowest week was 0.52 and the highest 0.80. In 18 of the 51 steps from one week to the next, precision moved by 10 points or more. Three times it fell three weeks running, which in most offices starts an investigation, and somebody always finds a cause, because something always happened that month.

Averages over four weeks stayed between 0.62 and 0.70. So draw the band of ordinary wobble on the chart, print the number of flags under each point, and agree that a single week inside the band is not discussed. Chapter 7 builds alarms that add up small steady movements, which is what a weekly chart is really for.

## Read the mistakes

Every measure so far counts mistakes. None says what they are. The cheapest hour in an evaluation is spent reading sixty of them, picked at random from the ones that matter most, and giving each a short tag in your own words. Here is an invented tally for sixty of the 133 harmful posts that the noticeboard's model missed at a line of 0.5.

| Tag | Count | What might fix it |
| --- | --- | --- |
| The harm is in the photo; the text is innocent | 21 | Read the text inside photos |
| Polite scam that turns bad only in private messages | 16 | Nothing on the post itself; look at the author's history |
| Words disguised with symbols or odd spelling | 9 | Normalise the text before scoring |
| The label is wrong; the post is fine | 8 | A clearer guide, and a second look at these labels |
| None of the above | 6 | |

The tally turns into a *ceiling*: how good could the model become if one cause vanished? Photos account for $21/60 = 35\%$ of the misses, about 47 of the 133. Catch every one and recall rises from 0.56 to $(169 + 47)/302 = 0.72$. Disguised words account for 20, a ceiling of 0.63. Real fixes achieve half of their ceiling on a good day, but even the ceiling settles arguments. The team had been planning a month on disguised words, because they are fun to outwit.

Put a range on the tally, since sixty is a small number too. Twenty-one of sixty is compatible with a true share anywhere from 24% to 48%, and sixteen of sixty with 17% to 39%. So photos are a large cause for certain, while their lead over the polite scams could vanish in another sixty.

The fourth row is a different kind of finding. If eight in sixty of the recorded misses are not harmful at all, about 18 of the 302 "harmful" posts are mislabelled, and the true recall is nearer $169/284 = 0.60$. Part of the gap you are trying to close is in the answer key. Labels made in a hurry often hide mistakes like these, and only reading shows them.

Then do the same for thirty false alarms. The tags are different, and so is the reader you should invite: sit with a moderator, who will recognise the regulars. A person whose posts are always flagged because they trade in antique knives is one conversation and one rule, not a modelling problem.

## Evaluation code has bugs too

A model with a bug usually looks bad. An evaluation with a bug usually looks good, so nobody searches for it. Each of these five has the same shape: a few harmless lines, a number that is wrong, and no error message. All the figures come from the test posts.

### The file was sorted

```text
rows = load("test_posts.csv")          # exported with the harmful posts first
print(average_precision(scores, truth))
1.0
```

The model behind this perfect result gave every post the score 0.5. `average_precision` sorts by score, Python's sort keeps equal items in their input order, and the input happened to list the harmful posts first. Scores with many ties are ordinary: small trees, rounded values, a default score for posts that failed to parse. With scores rounded to one decimal, the same file gives 0.69 instead of 0.58. The repair is to treat equal scores as one step.

### Python
```python
def average_precision_tied(scores, truth):
    """Average precision in which posts with equal scores share one place."""
    groups = {}
    for s, t in zip(scores, truth):
        n, hits = groups.get(s, (0, 0))
        groups[s] = (n + 1, hits + t)
    seen = found = 0
    total = 0.0
    for s in sorted(groups, reverse=True):
        n, hits = groups[s]
        seen, found = seen + n, found + hits
        total += hits * found / seen
    return total / found if found else 0.0
```

For the constant model it returns 0.0151, the base rate, whatever the order of the file.

### The average of averages

```text
for batch in batches(test_posts, 100):
    precisions.append(precision_recall(batch.scores, batch.truth, 0.5)[0])
print(mean(precisions))
0.756
```

Precision on the whole set is 0.665. Of the 200 batches, 53 contain no flagged post, and the harmless convention that returns 1.0 for them lifts the average. Recall by the same loop comes out at 0.672 instead of 0.560. Even without empty batches, an average of ratios gives a batch with one flag the same say as a batch with five. Add up the counts over all batches first, and divide once.

### The rows that vanished

```text
scored = [p for p in test_posts if p.score is not None]
print(recall(scored))
0.554
```

Long posts sometimes exceed the model's time limit and get no score. In this run 265 posts were dropped, and 44 of them were harmful, because scammers write long posts. In production a post without a score is published. Counting those 44 as what they are, missed, gives a recall of 0.474. An evaluation must do with a missing answer exactly what the live service does with it.

### The line that was rounded

The line chosen on validation was 0.07343. The configuration file has room for two decimals, so the service uses 0.07, and false alarms on the test posts go from 388 to 411. If the scores are rounded to two decimals as well, they go to 449. Nobody changed the model, and up to 61 more residents were annoyed. Store the line with all of its digits, next to the version of the model it belongs to, and compute the reported numbers with the values the service will read.

### The map that graded itself

```text
fitted = fit_isotonic(valid_scores, valid_truth)
print(calibration_error(apply(fitted, valid_scores), valid_truth))
0.0000000000000002
```

An isotonic map sets each block to the average of what happened in it, so on its own data its error is zero by construction. On the test posts it is 0.0013. The same goes for a threshold, a feature list, or a prompt: anything chosen on a set of rows must be judged on other rows.

### Test the ruler first

Before trusting a new measure, feed it cases with known answers.

### Python
```python
def ruler_test(measure, truth, seed=0):
    """What a ranking measure says about four models whose quality is known."""
    rng = random.Random(seed)
    flattering = sorted(truth, reverse=True)
    return {
        "perfect": measure([float(t) for t in truth], truth),
        "backwards": measure([-float(t) for t in truth], truth),
        "random": measure([rng.random() for _ in truth], truth),
        "constant, sorted file": measure([0.5] * len(truth), flattering),
    }
```

| Measure | Perfect | Backwards | Random | Constant, sorted file |
| --- | --- | --- | --- | --- |
| `average_precision` | 1.000 | 0.008 | 0.015 | **1.000** |
| `average_precision_tied` | 1.000 | 0.015 | 0.015 | 0.015 |
| `auc_by_ranks` | 1.000 | 0.000 | 0.501 | 0.500 |

The bold cell is the bug, found in a second. Keep such a test next to every measure your team uses, and run it when anyone "just tidies up" the evaluation code.

## Offline is not online

A model that wins on the test set can still lose in real use, because the test set is the past and the past was shaped by the old system.

| Reason | On the noticeboard |
| --- | --- |
| Labels come from the old system's choices | Moderators only labelled posts the old filter flagged or residents reported |
| People react to the model | Scammers change their wording within weeks |
| The measure is a proxy | Fewer flags looks good, even if more scams are published |
| Position changes behaviour | Posts high in the queue are reviewed first, so their labels arrive sooner |
| Interactions between users | Hiding a scam also spares every reader who would have answered it |

Only an experiment measures all of these at once. Two habits help between experiments. Keep a small *holdout*, say 2% of neighbourhoods, on the old system for months, so that slow effects such as scammers adapting show up as a growing gap. And log what each version would have done, not only what it did, so that later analysis can compare them on the same posts, as Chapter 6, Serving Predictions, describes for shadow mode.

### Does your offline measure predict anything?

An offline measure is itself a forecast: it claims that a model scoring higher will do better with people. Forecasts can be checked. Keep a table of every launch, with what the offline measure promised and what the experiment found. Here is an invented one for the noticeboard's last eight.

| Launch | Change in recall at 300 reviews, points | Change in scam reports in the experiment |
| --- | --- | --- |
| A | +6.1 | −9% |
| B | +5.2 | −4% |
| C | +4.4 | −7% |
| D | +3.0 | +1% |
| E | +1.9 | −2% |
| F | +1.2 | +3% |
| G | +0.8 | −3% |
| H | +0.5 | +2% |

The offline measure pointed the right way in five launches of eight, which sounds hardly better than a coin. Split the table and it says something more useful. All three gains above 4 points turned into fewer reports. Of the five smaller ones, two did. So this measure is a sound filter for large gains and has nothing to say about small ones, and the team stopped running six-week experiments for improvements of one point unless there was another reason to believe in them.

Eight launches are few, so do not fit a line through them. Read the exceptions instead. Launch D improved recall mostly on rude posts, which residents seldom report, so it could not have moved the main measure. That led to a better offline measure, recall weighted by the severity grades used for the queue, and the weighting has a justification that a formula from a textbook would not have.

## Then test it on people

Only an experiment shows whether the new system helps. The plan has four steps.

1. Choose one main measure and a few that must not get worse.
2. Work out how many people you need *before* starting.
3. Assign people at random and keep each one in the same group.
4. Wait until the planned end. Stopping on the first good day finds winners that are not there.

For the noticeboard, the main measure is the share of active residents who report a scam in a week, about 4%. The guard measures are posts wrongly hidden, as found by upheld appeals, and the number of posts per resident, which falls if honest residents are put off.

### Python
```python
def people_needed(base, target, alpha=0.05, power=0.8):
    """People in each group to detect a change in a rate from base to target."""
    z = NormalDist().inv_cdf
    spread = base * (1 - base) + target * (1 - target)
    return math.ceil((z(1 - alpha / 2) + z(power)) ** 2 * spread / (base - target) ** 2)


def compare_rates(hits_a, n_a, hits_b, n_b, level=0.95):
    """B's rate minus A's, a range for that difference, and a two-sided p-value."""
    rate_a, rate_b = hits_a / n_a, hits_b / n_b
    diff = rate_b - rate_a
    spread = math.sqrt(rate_a * (1 - rate_a) / n_a + rate_b * (1 - rate_b) / n_b)
    z = NormalDist().inv_cdf((1 + level) / 2)
    pooled = (hits_a + hits_b) / (n_a + n_b)
    spread_if_same = math.sqrt(pooled * (1 - pooled) * (1 / n_a + 1 / n_b))
    p_value = 2 * (1 - NormalDist().cdf(abs(diff) / spread_if_same)) if spread_if_same else 1.0
    return diff, (diff - z * spread, diff + z * spread), p_value


def split_looks_wrong(n_a, n_b, share_a=0.5):
    """p-value for a split at least this uneven, if people truly went to A at share_a."""
    n = n_a + n_b
    z = (n_a - n * share_a) / math.sqrt(n * share_a * (1 - share_a))
    return 2 * (1 - NormalDist().cdf(abs(z)))
```

**How many people.** To detect a fall from 4.0% to 3.6%, a tenth of the problem, with the usual 5% chance of a false alarm and 80% chance of seeing a real effect, `people_needed(0.04, 0.036)` gives 35,862 residents in each group. Halving the effect to be detected roughly quadruples the people needed, so decide in advance what effect is worth detecting. Our town's board has only about 20,000 residents, too few for this. So suppose, for the next few pages, that the company behind the app runs the test in all of its towns at once.

**Reading the result.** Suppose 1,450 of 36,000 residents in the old group and 1,290 of 36,000 in the new group reported a scam. `compare_rates` gives a difference of −0.44 points, a 95% range from −0.72 to −0.16 points, and a p-value of 0.002. The *p-value* is the chance of a difference at least this large if the two systems were truly the same. It is small, and the range excludes zero, so the fall is probably real. The range matters more than the p-value: it says the true effect could be anything from a small to a large improvement.

**Checking the split.** Before reading any result, check that the groups have the sizes you intended. With 36,400 residents in one group and 35,600 in the other, `split_looks_wrong` gives 0.003: a split that uneven would happen by chance only 3 times in 1,000. Something is wrong, such as a crash in one version that drops people from its logs, and the whole result is suspect until it is found. This check, called a *sample ratio mismatch* test, is cheap and catches many broken experiments.

### Showing that a guard did not get worse

A guard measure asks a different question from the main one, and the usual test answers it badly. Suppose 180 of the 36,000 residents in the old group had a post wrongly hidden, and 205 in the new group. `compare_rates` gives a rise of 0.07 points with a p-value of 0.20. "Not significant", says the report, and the guard is declared safe.

That sentence confuses *no evidence of harm* with *evidence of no harm*. A tiny experiment never finds a significant rise in anything. Turn the question round: agree beforehand on the largest rise you would tolerate, the *margin*, and require the data to rule out anything worse.

### Python
```python
def no_worse_than(hits_a, n_a, hits_b, n_b, margin, level=0.95):
    """(verdict, highest plausible rise): True if B's rate is shown to exceed A's by
    less than the margin."""
    rate_a, rate_b = hits_a / n_a, hits_b / n_b
    spread = math.sqrt(rate_a * (1 - rate_a) / n_a + rate_b * (1 - rate_b) / n_b)
    worst = rate_b - rate_a + NormalDist().inv_cdf(level) * spread
    return worst < margin, worst
```

With a margin of 0.1 points, meaning one more wrongly hidden resident per thousand, the answer is `False`: the rise could plausibly be 0.16 points. The guard has not failed; it has not passed. The choices are to run longer, to find out what the extra 25 posts had in common, or to raise the margin, openly and with the residents' side represented. Choosing the margin after seeing the result is not one of them.

### The page you write before the start

Every choice that could be bent by seeing the result should be written down before there is one. For the noticeboard it fits on a page.

| Line | Entry |
| --- | --- |
| Claim | The new filter reduces the share of residents who report a scam |
| Smallest effect worth having | A tenth: from 4.0% to 3.6% |
| Who is included | Residents who opened the board at least once in the four weeks before the start |
| Unit | The neighbourhood, in pairs of similar ones |
| Main measure | Residents with at least one scam report in the week, averaged over the weeks |
| Guards and margins | Upheld appeals: no more than 0.1 points higher. Posts per resident: no more than 2% lower |
| Looks | Mondays, with the strict-early line; guards daily |
| End | After six whole weeks, or when a line is crossed |
| Slices named in advance | Language, and new residents |
| If it wins, loses, or neither | Launch; keep the old filter and read fifty disagreements; keep the old filter, and stop working on this idea |

The last line is the one people skip, and it prevents the most trouble. When "neither" arrives without a plan, somebody proposes two more weeks, and then two more, which is peeking with extra steps. The line about who is included matters almost as much: anyone counted must have been chosen by facts from *before* the start. Counting only residents who saw a hidden post, for instance, picks different kinds of people in the two groups, because the filter itself decides who sees one.

### Who is randomised, and what counts as one

A scam affects every reader, not only its author, so randomising by post or by author lets the two groups share each other's scams. Randomising by neighbourhood keeps them apart. It costs precision, because neighbourhoods differ: some have an active scammer, an attentive moderator, or a habit of reporting everything. Residents of one neighbourhood rise and fall together, so 500 of them carry less information than 500 strangers.

How much less is easy to find out by testing two identical systems. Take our own town again: below, its 40 neighbourhoods are split at random into two groups of 20, nothing differs between the groups, and the underlying report rate varies between neighbourhoods around 4%, with a standard deviation of one point. Then the groups are compared by `compare_rates`, as if every resident were an independent draw. A sound test would announce a difference 5% of the time.

| Residents per neighbourhood | Announced a difference | Design effect |
| --- | --- | --- |
| 50 | 5% | 1.1 |
| 200 | 11% | 1.5 |
| 500 | 20% | 2.3 |
| 1,000 | 30% | 3.6 |
| 2,000 | 43% | 6.2 |

![Two curves against residents per neighbourhood, from 50 to 2,000. The share of tests of identical systems that announce a difference rises from 5 to 43 per cent when residents are treated as independent, and stays near 5 per cent when neighbourhoods are the unit.](05-clusters.svg)
<p align="center">Figure 11: Tests of two identical systems, randomised by neighbourhood. Counting residents as independent finds differences that are not there, and more residents make it worse.</p>

More data makes the wrong analysis *more* wrong, because it becomes ever more certain about differences between neighbourhoods and credits them to the new system. The last column is the standard measure of the damage. With $m$ residents in each neighbourhood and a share $\rho$ of the total variation lying between neighbourhoods, the *design effect* is $1 + (m - 1)\rho$, and the effective number of people is the real number divided by it. Here $\rho = 0.01^2 / (0.04 \times 0.96) = 0.0026$. That looks like nothing, yet at 500 residents each it more than halves the sample.

The honest analysis reduces each neighbourhood to one number, its report rate, and asks how often a random relabelling of the neighbourhoods would give a gap as large as the real one.

### Python
```python
def permutation_p(a, b, rounds=2000, seed=0):
    """Chance of a gap between two groups' means at least this large, if the labels
    meant nothing. Each entry is one randomised unit, such as a neighbourhood."""
    rng = random.Random(seed)
    pool = [*a, *b]

    def gap():
        return abs(sum(pool[:len(a)]) / len(a) - sum(pool[len(a):]) / len(b))
    real = gap()
    as_large = 0
    for _ in range(rounds):
        rng.shuffle(pool)
        as_large += gap() >= real - 1e-12
    return (as_large + 1) / (rounds + 1)
```

There are no formulas to trust here: the test shuffles the labels, which is precisely what the randomisation did. Applied to the same identical systems, it announces a difference about 5% of the time at every size.

Now the bill. The 35,862 residents per group become $35{,}862 \times 2.3 / 500 \approx 165$ neighbourhoods per group, and our town has 40 in all. With 20 neighbourhoods of 500 on each side, the effective size is about 4,350 people per group, enough to detect a fall from 4.0% to 2.9% and nothing smaller. It is much better to learn that at the planning table than after six weeks. The remedies, in the order to try them: run for more weeks, so each neighbourhood's own luck averages out; form pairs of similar neighbourhoods and randomise within each pair; and compare each neighbourhood with its own past, which a later section shows how to do.

## Looking early without fooling yourself

### Python
```python
def peeking_false_alarms(days=14, per_day=2000, rate=0.04, trials=2000, seed=1):
    """Run A/A tests, where nothing differs. Returns the share declared a winner when
    checked every day, and the share when checked once at the end."""
    rng = random.Random(seed)
    spread = math.sqrt(per_day * rate * (1 - rate))
    any_day = at_end = 0
    for _ in range(trials):
        hits_a = hits_b = n = 0
        alarm = False
        for _ in range(days):
            hits_a += rng.gauss(per_day * rate, spread)
            hits_b += rng.gauss(per_day * rate, spread)
            n += per_day
            p = compare_rates(hits_a, n, hits_b, n)[2]
            alarm = alarm or p < 0.05
        any_day += alarm
        at_end += p < 0.05
    return any_day / trials, at_end / trials
```

The simulation runs 2,000 *A/A tests*, experiments in which both groups get the same system, for 14 days each with 2,000 residents a day per group. Checked once at the end, 107 of them, 5.35%, declare a winner, as they should at a 5% level. Checked every day and stopped at the first p-value below 0.05, 445 of them, 22%, declare a winner. Each daily look is another chance for noise to cross the line. Daily counts are drawn from the normal approximation to keep the simulation fast.

"Never look" is not a rule anyone follows, and it should not be: if the new system hides half the board on the second day, you want to know. What has to change is the line. Write $z$ for the difference divided by its standard error, so that the usual 5% test means $|z| > 1.96$. If you plan to look 14 times, raise the line until the chance of crossing it *on any look* is 5%.

There are two classic shapes, named after the statisticians who proposed them in the 1970s for medical trials. Pocock's uses one flat line for every look. O'Brien and Fleming's starts extremely strict and relaxes, being proportional to $1/\sqrt{\text{look}}$. The exact heights can be found by simulating experiments in which nothing happens.

### Python
```python
def safe_multipliers(looks=14, trials=20000, alpha=0.05, seed=2):
    """Heights for |z| that keep the chance of any false winner at alpha over all looks.

    Returns (flat, final): `flat` is used at every look; the strict-early line at
    look k is final * sqrt(looks / k).
    """
    rng = random.Random(seed)
    flat, strict = [], []
    for _ in range(trials):
        total = top_flat = top_strict = 0.0
        for look in range(1, looks + 1):
            total += rng.gauss(0, 1)
            z = abs(total) / math.sqrt(look)
            top_flat = max(top_flat, z)
            top_strict = max(top_strict, z * math.sqrt(look / looks))
        flat.append(top_flat)
        strict.append(top_strict)
    cut = int((1 - alpha) * trials)
    return sorted(flat)[cut], sorted(strict)[cut]
```

For 14 looks the flat line is about 2.6. The strict-early one ends at about 2.1, which makes it 7.9 on day 1, 3.0 on day 7 and 2.3 on day 12. Figure 12 draws both, with three experiments in which nothing differs.

![Paths of z over 14 days for three experiments with no real difference, wandering between minus 2 and 2.4. One crosses the usual line at 1.96 on day 5 and falls back. A flat line at 2.6 and a curve that starts far above and falls to 2.1 on day 14 are not crossed by any path.](05-early-looks.svg)
<p align="center">Figure 12: Three experiments in which nothing differs. One would have been declared a winner by a daily check at 1.96; neither of the safe lines is touched.</p>

What do the safe lines cost? The table shows 20,000 simulated experiments with no effect, and 20,000 with the effect the experiment was sized for.

| Rule | False winners | Finds the planned effect | Average day of stopping, planned effect |
| --- | --- | --- | --- |
| One look, on day 14 | 5% | 80% | 14 |
| Every day at 1.96 | 22% | 88% | 6.6 |
| Every day, flat line at 2.6 | 5% | 67% | 9.6 |
| Every day, strict-early line | 5% | 78% | 10.7 |

The strict-early line is close to free. It finds the planned effect almost as often as a single look, and stops three days sooner on average. The flat line stops a day sooner still, and pays for it by missing a third of the planned improvements instead of a fifth. For stopping a *harmful* change, use a separate and much looser rule on the guards; you do not need to be 95% sure before switching off something that may be hurting people.

Run for whole weeks, because weekdays and weekends differ. And watch for *novelty effects*: residents may report more in the first week simply because something changed.

## More signal from the same people

Residents differ from each other far more than any system changes them. Some read the board for an hour a day and some once a month, and that variety is noise in every comparison. But most of it was there *before* the experiment, so it can be measured and removed. Deng, Xu, Kohavi and Walker described the method at a conference in 2013 under the name CUPED: predict each person's result from their own past, and compare what the past does not explain.

### Python
```python
from statistics import mean, stdev


def make_readers(n, lift, seed):
    """Made-up residents as (group, minutes read before, minutes read during)."""
    rng = random.Random(seed)
    rows = []
    for _ in range(n):
        habit = rng.gammavariate(1.5, 14)
        group = "new" if rng.random() < 0.5 else "old"
        before = max(0, rng.gauss(habit, 8))
        during = max(0, rng.gauss(habit, 8)) * (1 + (lift if group == "new" else 0))
        rows.append((group, before, during))
    return rows


def adjust_for_history(during, before):
    """Each result minus the part predicted by that person's own past."""
    centre, average = mean(before), mean(during)
    slope = (sum((b - centre) * (d - average) for b, d in zip(before, during))
             / sum((b - centre) ** 2 for b in before))
    return [d - slope * (b - centre) for b, d in zip(before, during)]


def compare_means(a, b, level=0.95):
    """B's mean minus A's, a range for that difference, and a two-sided p-value."""
    diff = mean(b) - mean(a)
    spread = math.sqrt(stdev(a) ** 2 / len(a) + stdev(b) ** 2 / len(b))
    z = NormalDist().inv_cdf((1 + level) / 2)
    return diff, (diff - z * spread, diff + z * spread), 2 * (1 - NormalDist().cdf(abs(diff) / spread))
```

The slope is fitted on everybody at once, without looking at the groups. A person who read 30 minutes a week more than average before the experiment has most of that surplus subtracted from their result, whichever group they landed in. Since assignment was random, the two groups had the same kind of past on average, so the subtraction cannot create a difference. It can only remove noise.

Take 8,000 residents and a change that makes people read 3% longer, about 0.6 minutes a week on an average of 21.

| Analysis | Difference | 95% range |
| --- | --- | --- |
| As measured | 1.12 | 0.30 to 1.94 |
| Adjusted for each person's past | 0.72 | 0.27 to 1.17 |

The range is 45% narrower, and the estimate moved closer to the truth. By chance the new group had started with slightly keener readers, and the adjustment noticed. The variance fell to 0.30 of what it was, because the correlation between before and during is 0.83 and the adjustment leaves $1 - 0.83^2$ of the variance. The same precision without it would need 3.3 times as many residents.

Three conditions. The past must be measured before anyone is assigned, never during the experiment, or you may subtract the effect itself. New residents have no past; give them the average and accept that they gain nothing. And the method helps where people are consistent. For scam reports, which happen to a few people at random, last month's report predicts this month's poorly, and the gain is small. For the neighbourhood experiment above, each neighbourhood's own rate last quarter is a good predictor of its rate now, and that is where the method pays.

## When you cannot split the people

Some systems cannot treat two people differently at the same moment. A ferry company tries a model that decides in which order waiting cars drive on board. There is one ship and one ramp, eight sailings a day. Either the whole queue is loaded the new way or none of it is. The measure is the time from opening the ramp to closing it, about 24 minutes, and the hope is to save two.

What is left to randomise is *time*. The tempting ways to do it fail, and a simulation shows how badly.

### Python
```python
def make_sailings(plan, days=56, per_day=8, effect=-2.0, seed=0):
    """Made-up loading times as (day, sailing, new way?, minutes). Traffic grows a little
    every day, weather lasts for days, and a change of method takes time to settle."""
    rng = random.Random(seed)
    rows, weather, settled = [], 0.0, 0.0
    for day in range(days):
        weather = 0.6 * weather + rng.gauss(0, 1.2)
        for sailing in range(per_day):
            new = plan(day, sailing, rng)
            settled = 0.5 * settled + 0.5 * (effect if new else 0.0)
            minutes = 24 + 0.05 * day + weather + settled + rng.gauss(0, 2.5)
            rows.append((day, sailing, new, minutes))
    return rows


def before_after(day, sailing, rng):
    return day >= 28


def by_sailing(day, sailing, rng):
    return rng.random() < 0.5


def by_pairs_of_days(seed):
    """A plan in which one day of every two, chosen by a coin, uses the new way."""
    rng = random.Random(seed)
    first = [rng.random() < 0.5 for _ in range(200)]
    return lambda day, sailing, _: first[day // 2] == (day % 2 == 0)


def minutes_saved(rows, skip=0):
    """Average change in minutes, leaving out the first `skip` sailings of each day."""
    old = [m for _, sailing, new, m in rows if not new and sailing >= skip]
    new = [m for _, sailing, new, m in rows if new and sailing >= skip]
    return mean(new) - mean(old)
```

The true effect of the new way, once the crew has settled into it, is −2.0 minutes. Each design below uses the same 56 days. The table shows what 1,000 simulated runs of each reported.

| Design | Average answer | Typical error |
| --- | --- | --- |
| Four weeks old, then four weeks new | −0.6 | 1.6 |
| A coin for every sailing | −1.0 | 1.1 |
| A coin for each pair of days: which day is new | −1.6 | 0.5 |
| The same, ignoring the first two sailings of each day | −1.9 | 0.4 |

*Before and after* is the design everyone proposes, and it hides most of the saving. Traffic grew over the eight weeks, so the second month was slower whatever the crew did. In a season of falling traffic it would have reported a triumph.

*A coin for every sailing* deals with the trend and falls to something else. When the method changes from one sailing to the next, cars are still standing in the lanes of the old method, and the crew is thinking in it. Half of the effect of each sailing belongs to the one before. The two methods contaminate each other, and the measured difference shrinks to half. This is called *carry-over*, and no amount of data removes it.

*Whole days* leave time to settle, and choosing within pairs of neighbouring days gives both methods the same weather and the same part of the season. Dropping the first two sailings of each day, while the change is still settling, removes most of what remains. Such a design is a *switchback*. Analyse it by its unit: one difference per pair of days, 28 numbers in all, and a bootstrap over those. In the first simulated run the estimate was −2.2 minutes with a range from −2.7 to −1.6.

Choose the length of a block by asking how long the old way lingers after a switch, and make the block several times longer. Shorter blocks give more of them, and longer ones cleaner ones; carry-over is a bias and wobble is not, so when in doubt go longer. Avoid patterns such as "new on Mondays, Wednesdays and Fridays", which hand one method the weekend. And tell the crew. They will notice on the first morning.

## Winners look bigger than they are

An experiment that has just crossed the line gives an estimate of the effect, and it is tempting to put that number in the annual report. On average it is too large, and the smaller the experiment, the larger the exaggeration.

### Python
```python
def simulate_launches(people, base=0.04, target=0.036, trials=4000, seed=6):
    """Many experiments with the same true effect. Returns the share that declare an
    improvement, and the average change measured by those that did."""
    rng = random.Random(seed)

    def reports(rate):
        return rng.gauss(people * rate, math.sqrt(people * rate * (1 - rate)))
    wins = []
    for _ in range(trials):
        change, _, p = compare_rates(reports(base), people, reports(target), people)
        if p < 0.05 and change < 0:
            wins.append(change)
    return len(wins) / trials, mean(wins) if wins else None
```

The true effect is the same everywhere in this table: a fall of 0.40 points.

| Residents per group | Declared an improvement | Average fall measured by those | Exaggeration |
| --- | --- | --- | --- |
| 5,000 | 18% | 0.96 points | 2.4 times |
| 10,000 | 32% | 0.70 points | 1.8 times |
| 20,000 | 55% | 0.54 points | 1.3 times |
| 36,000 | 80% | 0.45 points | 1.1 times |
| 72,000 | 98% | 0.41 points | none to speak of |

![Two histograms of measured change with the true fall of 0.40 points marked. With 5,000 residents per group the estimates spread widely and only the far left tail, shaded, is significant, averaging 0.96. With 36,000 the spread is narrow and most of it is shaded, averaging 0.45.](05-winners.svg)
<p align="center">Figure 13: The same true effect measured by small and large experiments. The shaded results are the ones that get announced.</p>

The reason is in Figure 13. With 5,000 residents a group, a fall has to measure at least 0.75 points to count as significant. The true effect is 0.40. So the only experiments that announce anything are the ones that were lucky, and what gets announced is the effect plus the luck.

This explains a pattern that many teams find mysterious: ten launches in a year, each reporting a 5% gain, and a yearly total that has barely moved. Three habits keep the books honest. Size experiments for the smallest effect you would act on. Report the range, not the point. And for launches that matter, keep a holdout or repeat the experiment, and believe the second number, because it was not selected for being large.

## Case: cracks in a viaduct

A regional railway looks after 62 brick viaducts. Twice a decade, engineers inspect each one, and lately a drone takes thousands of photographs so that fewer people need ropes. A supplier offers a model that outlines cracks in the photos. The railway ran it on 12 viaducts that had just been inspected by hand, so the cracks were known. This organisation, its numbers and its people are invented.

The first report had one line: *recall 57%*. The head of structures said that a tool which misses four cracks in ten has no place near a railway, and the project nearly ended there. The data behind the line can be generated.

### Python
```python
def make_viaduct_marks(seed=24, viaducts=12, damp=(3, 8)):
    """One row per mark per photo: (viaduct, crack number or None for a stain,
    width in mm, score). Two viaducts are damp, which hides cracks and makes stains."""
    rng = random.Random(seed)
    rows, crack = [], 0
    for v in range(viaducts):
        for _ in range(rng.randint(25, 45)):
            crack += 1
            width = round(0.2 + rng.expovariate(1 / 0.9), 1)
            photos = 1 + int(rng.expovariate(1 / (3 * width)))
            clear = -1.6 + 1.7 * width - (3.0 if v in damp else 0) + rng.gauss(0, 0.6)
            rows += [(v, crack, width, sigmoid(clear + rng.gauss(0, 1))) for _ in range(photos)]
        for _ in range(rng.randint(300, 400)):
            stain = -2.2 + (1.0 if v in damp else 0)
            rows.append((v, None, 0.0, sigmoid(rng.gauss(stain, 1.3))))
    return rows


def recall_by_unit(rows, line, unit):
    """(recall, count) of units, each found if any one of its rows reaches the line."""
    best = {}
    for row in rows:
        best[unit(row)] = max(best.get(unit(row), 0.0), row[3])
    return sum(b >= line for b in best.values()) / len(best), len(best)
```

A crack appears in several photos, because the drone's pictures overlap and a long crack crosses many of them. `recall_by_unit` lets you choose what is being counted. At the supplier's line of 0.5:

| What is counted | Count | Found |
| --- | --- | --- |
| Appearances of a crack in a photo | 1,471 | 57% |
| Cracks, found if marked in any photo | 397 | 54% |
| Cracks at least 2 mm wide | 53 | 94% |
| The same, on the ten dry viaducts | 43 | 100% |
| The same, on the two damp viaducts | 10 | 70% |

![Four overlapping photo frames across a stretch of brick arch. One wide crack runs through all four frames and is marked in three of them; one narrow crack lies in a single frame and is not marked. Below, the same picture counted by photo gives three of five and counted by crack gives one of two.](05-photo-units.svg)
<p align="center">Figure 14: The same detections, counted two ways. Neither count is wrong; they answer different questions.</p>

All five rows describe one model on one day. The first is what the supplier measured, because their training data came as photos. Nobody at the railway acts on a photo. The second counts cracks, and is dragged down by hairlines under a millimetre, of which the model finds 29%. Those are recorded and watched, and it does no harm if a few wait for the next visit. The third counts what the railway's own rules call urgent, and there the tool looks superb. The last row is where people could be hurt.

### Reading ten cases

Seven of ten is a small number to build on. `wilson_interval(7, 10)` runs from 0.40 to 0.89. For the dry viaducts, 43 of 43 gives a lower limit of 0.92, and the rule of three says the miss rate could still be 7%. So the honest summary was: *on dry brick the tool misses at most about one urgent crack in fourteen; on damp brick we do not know, and it is probably worse than one in ten.*

An engineer asked the useful question: why not lower the line? At 0.2 the tool finds all 53 urgent cracks, including the ten in the damp. The bill arrives in the other column.

| Line | Urgent cracks found | False marks per viaduct | On the damp ones |
| --- | --- | --- | --- |
| 0.5 | 50 of 53 | 25 | 67 |
| 0.3 | 51 of 53 | 66 | 149 |
| 0.2 | 53 of 53 | 107 | 210 |

Each false mark takes an engineer about a minute and a half to dismiss. At 0.2 that is under three hours for an average viaduct, against eleven hours to read every photo unaided. On a damp one it is over five hours, and by the hundredth stain nobody is looking carefully. The price of a false alarm is not constant: it rises as attention wears out.

### What was decided, and how it was tested

The decision was not "buy" or "do not buy". It had three parts. On dry viaducts the tool is a second reader, set at 0.3, after an engineer has made their own pass. On damp viaducts it is not used. And the project's measure is not recall at all but *urgent cracks found per engineer-day*, with one guard: narrow cracks found, in case people stop looking for themselves.

The test was a reading study. Eight dry viaducts were each read by two different engineers, one with the tool and one without, and four engineers each did half their readings either way, so that a fast engineer or an easy viaduct could not favour one side. With the tool, engineers found 45 of the 46 urgent cracks, against 42 without. They also found fewer narrow ones, 61% against 70%.

That fall was the guard doing its job. Engineers reading second-hand marks look where the marks are. The railway changed the order: first your own reading, and only then the marks. In the next round the narrow cracks were back at 69%, the urgent ones stayed at 45, and the tool saved less time than promised. They bought it for the three extra cracks, not for the hours.

Three things carry over. Ask what one unit of your measure is, and whether anyone acts on that unit. Weigh the unit by what it can do. And when a model assists a person, measure the pair, because the person changes too.

## Case: a solar co-operative's forecast

A village energy co-operative owns a field of solar panels. Each morning it tells the electricity market how much it will deliver in every hour of the next day. If it delivers less than it promised, it must buy the difference at a high price. If it delivers more, it is paid less for the surplus than it could have had. The prices and the co-operative are invented; the shape of the arrangement is common.

Two forecasts were on offer. The treasurer compared them over 120 past days.

| Over daylight hours | Forecast A | Forecast B |
| --- | --- | --- |
| Mean absolute error, kWh | 69.2 | 71.2 |
| Root mean squared error, kWh | 91.0 | 96.4 |
| Skill against "the same as yesterday" | 0.54 | 0.53 |

A was ahead on every row, by a little. The treasurer had put *daylight hours* in the title because of an earlier mistake: with the night included, the mean error had been almost halved by eleven hours a day of predicting zero and being right. She was about to sign when somebody asked what the error cost.

### Python
```python
def make_solar_days(days=120, seed=30):
    """Made-up daylight hours as (day, hour, actual kWh, forecast A, forecast B)."""
    rng = random.Random(seed)
    rows = []
    for day in range(days):
        sun = rng.betavariate(2.2, 1.6)                  # share of sunshine that gets through
        seen = min(1, max(0, sun + rng.gauss(0, 0.12)))  # what the weather service expected
        mist = 0.6 if rng.random() < 0.3 else 1.0        # some mornings start in mist
        for hour in range(7, 20):
            clear = 900 * math.sin(math.pi * (hour - 6) / 14)
            hill = 0.55 if hour >= 17 else 1.0           # a hill shades the panels late in the day
            dawn = mist if hour <= 9 else 1.0
            actual = max(0, clear * hill * dawn * sun + rng.gauss(0, 0.05 * clear))
            a = clear * seen * (0.8 if hour >= 17 else 1.0) + rng.gauss(0, 0.02 * clear)
            b = clear * hill * (0.145 + 0.75 * seen) + rng.gauss(0, 0.08 * clear)
            rows.append((day, hour, actual, max(0, a), max(0, b)))
    return rows


def charge(actual, promised, hour):
    """Pounds lost on one hour. A shortfall in the evening is the expensive mistake."""
    short, over = (0.36, 0.03) if hour >= 17 else (0.12, 0.05)
    gap = promised - actual
    return short * gap if gap > 0 else over * -gap
```

With `charge` applied to every hour, forecast A costs £127 a day and forecast B £93.

![Bars of cost per day for each hour from 7 to 19, for forecasts A and B. They are nearly equal until 16. At 17, 18 and 19, forecast A costs 31, 21 and 11 pounds while B costs 10, 7 and 3.](05-solar-hours.svg)
<p align="center">Figure 15: Where the money goes. Forecast A is slightly better all day and much worse in three evening hours, when a shortfall is dearest.</p>

A hill to the west shades the panels from about five o'clock. Forecast A treats that shade too lightly, so it promises 264 kWh at 17:00 when the panels deliver 180. Its evening bias of +56 kWh was invisible in the table because the table averaged thirteen hours, and at midday A really is sharper. An error of one kilowatt-hour costs anything from 3 to 36 pence, depending on when and in which direction it happens, and a measure that treats all of them alike cannot see the difference.

### How sure, and by what unit

There are 1,560 hours in the comparison, but clouds last all day. The item to resample is the day. By days, B saves £34 a day, with a range of £24 to £45. By hours, the range would have been £27 to £42, narrower and wrong. The mean absolute errors, by contrast, differ by 2 kWh with a range from −7 to +3: on the treasurer's own measure the two forecasts were tied, and the choice between them was being made by noise.

### When the past is a fair test

The section *Offline is not online* listed reasons to distrust a test on past data. None of them applies here. The sun does not read the forecast. Promising more or less changes the bill and leaves the output alone, so replaying 120 past days with the real prices gives exactly the money the co-operative would have made. No experiment was needed.

That is worth checking for in any project, because it is cheap when it holds. Ask: *would the outcome have been the same whatever we predicted?* For weather, demand at a price you did not set, or the wear of a machine nobody treats differently, yes, and a replay is honest. For anything where the prediction changes what people see or do, no. There was one exception to watch here. A very large producer could move the market's prices by its own mistakes; a village cannot.

### A forecast is not a promise

The last gain came from splitting one number into two. A forecast should say what is likely. A promise should say what is profitable, and with shortfalls dearer than surpluses, that is less than what is likely. Chapter 4 showed how to train for a chosen quantile. The co-operative did something simpler: keep B as it is, and promise a fixed share of it, one share for the day and one for the evening. Trying shares in steps of 0.05 on the first 60 days gave 0.85 and 0.55. On the last 60 days, which had no part in the choice, the cost fell from £94 to £70 a day.

They kept both numbers in the log. The forecast is judged by its error and its bias, so that nobody has to wonder whether the model has started to lean. The promise is judged in pounds. When the market's prices changed in the spring, only the two shares had to be chosen again.

## Case: a seed library's search

A seed library lends packets of vegetable and flower seeds; members grow them, and return seeds from the harvest. Its website gets about 1,400 searches a month, such as "beans that like shade". A volunteer, Petra, improved the ranking and wants to know whether it is better. The library, its members and the numbers are invented.

**First attempt: judge the results by hand.** Six volunteers had already graded the results of 120 common searches from 0, irrelevant, to 3, exactly right. They had graded the first five results that the site showed at the time. Petra scored both rankings with NDCG at 5 against those grades. The old one got 0.84 and hers 0.70. She was ready to throw it away.

The grades had a hole in them. Forty-four in a hundred of the results in her top fives had never been shown before, so nobody had graded them, and her script counted a missing grade as 0. The old ranking could not suffer from this, because the grades had been collected *from* the old ranking. She was comparing a student with the student who had written the exam.

The remedy is to pool: take the first five from *both* rankings, mix them so that the graders cannot tell which came from where, and grade whatever is new. That was 263 more packets, two evenings with tea. With both graded, the old ranking scored 0.72 and the new one 0.79.

| Grades collected from | Old ranking | New ranking |
| --- | --- | --- |
| The old top five only | 0.84 | 0.70 |
| Both top fives | 0.72 | 0.79 |
| Every packet (known only because the data is made up) | 0.64 | 0.70 |

The last row is worth a pause. Even pooled grades flatter both rankings, since good packets that neither found stay invisible. The *difference* is about right, 0.07 against 0.06, and the levels are not. So report the comparison, never quote the level, and publish with every offline score the share of shown results that had a grade. Had her first report said "56% of the new results were judged", anyone could have seen the problem.

**Second attempt: ask the members.** Is a better NDCG a better search? The measure to move is the share of searches that lead to at least one click on a packet, about 63%. The new ranking might bring it to 66%. `people_needed(0.626, 0.664)` asks for about 2,450 searches in each group, 4,900 in all: three and a half months of the library's traffic. By then the sowing season is over.

**Third attempt: let the rankings compete inside one search.** Radlinski, Kurup and Joachims described in 2008 a method that works like picking teams in a playground. Two captains, the old ranking and the new, take turns to pick their best remaining packet, with a coin toss for who goes first in each round. The member sees one merged list. A click counts for the captain who picked that packet.

### Python
```python
def team_draft(first, second, length, rng):
    """One merged list from two rankings, as {item: 'first' or 'second'} in shown order."""
    team = {}
    while len(team) < length:
        a = sum(owner == "first" for owner in team.values())
        b = len(team) - a
        turn = "first" if a < b or (a == b and rng.random() < 0.5) else "second"
        ranking = first if turn == "first" else second
        pick = next((item for item in ranking if item not in team), None)
        if pick is None:
            break
        team[pick] = turn
    return team


def make_search(rng, items=30):
    """A made-up search: (grade of each packet, old order, new order). The new order
    comes from a less noisy guess at the grades."""
    grades = [rng.choices([0, 1, 2, 3], [70, 18, 8, 4])[0] for _ in range(items)]
    guess = [g + rng.gauss(0, 1.0) for g in grades]
    old = sorted(range(items), key=lambda i: -(guess[i] + rng.gauss(0, 1.0)))
    new = sorted(range(items), key=lambda i: -(guess[i] + rng.gauss(0, 0.6)))
    return grades, old, new


def visit(shown, grades, rng):
    """Items clicked by a made-up member who reads down the list and may stop."""
    clicked = []
    for item in shown:
        if rng.random() < (0.02, 0.12, 0.35, 0.60)[grades[item]]:
            clicked.append(item)
            if rng.random() < 0.5:
                break
        if rng.random() < 0.18:
            break
    return clicked
```

![Two rankings side by side: the old one lists A, B, C, D and the new one B, E, A, F. Between them the merged list reads A from the old captain, B from the new, then E from the new and C from the old. Clicks on B and E give two points to the new ranking and none to the old.](05-team-draft.svg)
<p align="center">Figure 16: One merged list. In each round a coin decides who picks first, and each pick is the captain's best packet not yet taken.</p>

Why does this need fewer searches? In the ordinary experiment, most of the variation is between searches: an easy query gets clicks from either ranking, and a hopeless one from neither. Here every search compares both rankings under the same conditions, which is the pairing of *How sure is the number?* carried out live. In simulation, the merged list needs about 1,040 searches for the same 80% chance of seeing the difference, against 4,900. That is three weeks instead of three and a half months.

The library ran it for 1,050 searches. The new ranking won 337, the old one 267, and 446 were ties, most of them searches with no click. Under equal rankings the split among the 604 decided searches would be even, give or take 24; it was 35 away from even, a p-value of 0.004.

The method has limits, and Petra listed them in her note to the committee. It says which ranking is preferred, and nothing about how many more packets will be borrowed. It cannot compare layouts, only orders. A new ranking whose merit is variety loses it when half of its list is replaced. And a click on a packet called "Exploding Tomato" is not proof that anyone wanted one, so she also checked that the packets clicked in the merged lists were borrowed as often as before.

The committee switched the ranking on in time for the beans.

## Four measurements that lied

These incidents are invented, from parts that will be familiar. In each one the model was not the problem. The measurement was.

### The button that moved

The noticeboard ran an experiment on a new filter. Scam reports were the main measure.

| Day | What happened |
| --- | --- |
| 1 | The experiment starts, 20 neighbourhoods on each side. The new side also gets a redesigned post page, because both were ready |
| 5 | Reports on the new side are 22% lower. Congratulations in the team channel |
| 14 | The planned end. The fall is 24%, with a range well clear of zero. The new version goes to everyone |
| 23 | A moderator mentions that the scams reaching her through phone calls have doubled |
| 24 | Somebody opens the post page on a small phone. The report button is below the fold, under the photos |
| 26 | The button moves back. Reports rise within hours, to slightly above the old level |

*Believed:* the filter stopped a quarter of the scams. *True:* the filter did little, and a quarter of the people who wanted to report one gave up.

Two mistakes made this possible. Two changes were tested as one, so no analysis could have separated them. And the main measure depended on the residents' effort, with nobody watching the effort. The monthly test in *From a wish to a measure*, thirty residents asked to find and use the button, would have caught it on day 1. So would a second look at the same thing by another route, such as scams found in a random sample of published posts. Where a measure relies on people telling you something, always ask what would make them stop telling you.

### The line that stayed behind

The second version of the filter came with a calibration map, the logistic one from this chapter. Release notes: *same model, honest probabilities*. The hide line in the configuration stayed at 0.5.

What the dashboard said the next month, per 20,000 posts:

| | Before | After |
| --- | --- | --- |
| Posts flagged | 254 | 167 |
| Precision | 0.67 | 0.79 |
| Fine posts flagged | 85 | 35 |

Every number on the wall had improved. The number that was not on the wall was the harmful posts published, which rose from 133 to 170.

A calibrated 0.5 is a much stricter demand than a raw 0.5. It corresponds to a raw score of about 0.84. To keep the old behaviour, the line had to move to 0.26. Nobody had lied, and nobody had tested the *pair* of model and line, because the line lived in another file, owned by another team.

![Two charts over twelve weeks with a release after week 6. Above, the precision of flags averages 0.63 before and 0.77 after. Below, harmful posts published each week average 36 before and 49 after.](05-line-left-behind.svg)
<p align="center">Figure 17: The dashboard showed the upper chart. Simulated weeks of 5,000 posts, with the line at 0.5 throughout.</p>

Three changes followed. A model and its line are now one release, with one version number. The release test compares the *share of posts flagged* by the old pair and the new pair on last week's traffic, and any change above a tenth needs an explanation. And the dashboard gained an estimate of the harmful posts published, from the weekly labelled sample. A precision with no recall beside it always rewards doing less.

### Better everywhere, worse overall

In the spring review, recall had risen on both kinds of post and fallen in total. The analyst was asked, not kindly, to check her spreadsheet.

| | Harmful, winter | Caught | Harmful, spring | Caught |
| --- | --- | --- | --- | --- |
| Items for sale | 200 | 140 (70%) | 90 | 66 (73%) |
| Local news | 100 | 30 (30%) | 260 | 91 (35%) |
| Together | 300 | 170 (57%) | 350 | 157 (45%) |

The spreadsheet was right. Scammers had moved from sale posts, where the filter is strong, to news posts, where it is weak. The total is an average weighted by where the harm is, and the weights had changed. This reversal is known as *Simpson's paradox*, and it is less a paradox than a missing column.

She split the fall of 11.8 points in two. With the winter's mix and the spring's recalls, the total would have been $\tfrac{2}{3} \times 73.3 + \tfrac{1}{3} \times 35.0 = 60.6$: the model improved by 3.9 points. The rest, from 60.6 down to 44.9, is 15.7 points lost to the move. Two sentences for the review came out of that. *The filter got better at its job. Its job moved to the kind of post it is worst at, so that is where the next month's work goes.*

The check that catches this is dull: whenever a total moves, print its parts and their sizes before explaining it. A total that moved because of the mix calls for a different response from one that moved because of the model.

### The moderators who agreed with the machine

To save time, the review screen began to show the model's score next to each post. Over the following months, the precision measured from moderators' decisions climbed from 0.61 to 0.78. The model had not been retrained.

"I must be getting better at posts," said one moderator, and she had been doing it for six years.

The team took 200 posts from the queue that had already been decided and had them judged again by two moderators who could not see the score. On posts where the model had scored above 0.8, the first decision had been "harmful" 91% of the time; the blind decision was "harmful" 74% of the time. People anchor on a number that is put in front of them, more so at the end of a shift. The labels had started to copy the model, and the next version was about to be trained on them. It would have learned to agree with itself.

The score is now shown only after the moderator has decided, and one post in twenty is judged a second time, blind, by somebody else. The gap between the two judgements is on the dashboard, with a name: *how much the tool is steering us*.

The four stories share a test that costs nothing. Before celebrating a number, say aloud how it could have moved without the thing you care about moving, and look there first.

## People on both ends of the number

A measurement of this kind has people at both ends: the ones who produce the labels, and the ones whose posts, money or bridges are being judged. Both know things that the numbers do not.

### The moderators

Two people review the noticeboard's queue. Every labelled sample in this chapter is time taken from it, and it is not neutral time: some of the posts are cruel. So the evaluation plan has a budget for people as well as for posts. Samples are spread through the week in batches of twenty. Nobody has to label more of the worst category than they choose. "I cannot tell" is a permitted answer, and those posts are counted separately and shown to the team, because a high count means that the guide needs work, not the moderators.

They are also the best source of measures. One of them pointed out that a wrongly hidden *lost pet* post does more damage in an hour than a hidden sofa does in a week. That turned one false alarm price into two and changed the line for one category. Nobody would have found it in a confusion matrix. Ask everyone who works with the output two questions: which mistakes ruin your day, and which ones do you fix without telling us?

### The residents

People whose posts are hidden are the only ones who see a false alarm at once. Their appeals are the cheapest labels you will ever get, provided that they are told what happened. The message says that the post was hidden, why, whether a person or a program decided, and how to object. In the European Union that is also a legal matter: the Digital Services Act requires hosting services to give such reasons when they restrict a user's content, including, where it applies, that automated means were used, and platforms above the size of a small enterprise must run a complaints procedure as well. Other places have other rules. Check them before you design the measure, since the procedure decides what data you will have.

Appeals are a biased sample all the same. A confident writer appeals; a newcomer who is unsure of the language shrugs and leaves. If the second-language group appeals half as often, its false alarms look half as common in the appeals data. Measure false alarms from a random sample of hidden posts, and use appeals to find out what kinds of mistake there are.

### The founder

The person who asked for the board to "feel safe" wants to know whether it does. This conversation is invented, and it goes the way such conversations can.

"So the new filter cut scams by eleven per cent," she says.

"Somewhere between four and eighteen," says the analyst. "Eleven is the middle."

"Can I tell the residents' meeting eleven?"

"You can tell them that fewer people met a scam, and that we're confident of that part. If you say eleven and next quarter's figure is six, you'll have to explain a failure that never happened."

"What would make you sure of the number?"

"Four times as many neighbourhoods would halve the range. We don't have them. Or we keep three neighbourhoods on the old filter until spring, and by then I'd know much better whether it lasts."

She thinks about the three neighbourhoods. "So their residents get more scams so that I can have a better number."

"Yes. About seven more people a week between the three, if we're right. That's the price, and it isn't ours to pay, so I'd ask them. If they say no, we'll live with the wider range."

The useful moves are small. The analyst gave the range before being asked, said which part was certain, priced the extra certainty, and named who would pay for it.

### Consent, and what not to test

Residents are in the experiments whether they notice or not. The board tells them, on a page that people can find, that versions of the filter are compared, what is measured, and how to ask about it. It also keeps a short list of things that will never be tested on people without asking them first: showing somebody more harmful content than the current system does, on purpose; delaying the report of a threat; and anything whose result the board would be embarrassed to explain on that page. If a comparison would need one of those, use past data and accept a weaker answer.

### Saying it so that it is heard

Most readers of an evaluation will not be engineers, and percentages of percentages mislead them, politely, in the direction they hoped for. Counts of people do not.

| Instead of | Say |
| --- | --- |
| "Recall is 56%" | "Of every 100 harmful posts, 56 are stopped and 44 are published" |
| "Precision fell by 12 points" | "Of every 10 posts we hide, 3 were fine. Last month it was 2" |
| "The false alarm rate is 2.8 times higher for group B" | "Out of 1,000 innocent posts, we hide 4 in the first language and 10 in the second" |
| "Reports fell 11%, p = 0.002" | "About 4 or 5 fewer people in every 1,000 met a scam that week, and it could be as few as 2 or as many as 7" |
| "Not statistically significant" | "The test was too small to tell. It rules out a change bigger than this" |

## The card, the plan and the questions

### An evaluation card, filled in

A model without a record of how it was judged will be judged again from memory, usually by someone who remembers the best number. One page, kept beside the model and updated with each release, prevents that. This is the noticeboard's, for the version that uses a calibration map for each language. Counts are for the 20,000 test posts.

| Field | Entry |
| --- | --- |
| Decision it supports | Publish, send to a moderator, or hide until a moderator looks |
| Not to be used for | Judging residents, closing accounts, or ranking neighbourhoods |
| Lines | Review from 0.10, hide from 0.67, set by prices of 20 for a published scam, 6 for a post wrongly hidden and 2 for a look |
| Data | 20,000 consecutive posts, later than anything used for training, the lines or the maps |
| Labels | Every flagged post judged; unflagged posts from a weighted sample. Known gap: posts deleted by their authors within an hour are missing |
| Workload | 298 posts to review, of which 89 are harmful |
| Hidden unseen | 116 posts, of which 14 were fine |
| Harmful posts stopped or reviewed | 191 of 302, or 63% (range 58% to 69%) |
| The same by language | First: 175 of 270, 65% (59% to 70%). Second: 16 of 32, 50% (34% to 66%) |
| Fine posts sent to review or hidden | First: 1.1%. Second: 1.5% |
| Calibration | 317 harmful posts expected, 302 seen |
| Main measure and guards | Residents who report a scam in a week; upheld appeals, posts per resident, the monthly report-button test |
| Weakest point | Second-language recall rests on 32 posts and may be much worse than the first's |
| Expires | When the model, the maps or a price changes, and in any case after three months |

Four fields earn their place more than the rest. *Not to be used for* gives a future colleague something to point at. *Known gap* admits what the labels cannot see. *Weakest point* is written by the person who wants to ship, which makes it honest in a useful direction. And *Expires* stops a careful evaluation from being quoted a year later about a different world.

### Six weeks

Evaluation is often squeezed into the last three days, after the model is "done". Here is a plan for a team of two engineers, an analyst and a part-time moderator that starts with it.

| Week | Work | Finished when |
| --- | --- | --- |
| 1 | Agree the decision, the mistakes, their prices, the main measure and the guards. Write the ruler tests | Moderators and a resident have changed something in the draft |
| 2 | Build the test set: a later period, one side for each author, a weighted sample below the line. Score the present system on it | The present system has a card of its own |
| 3 | Compare candidates in pairs, with intervals by author. Fit maps, choose lines, slice | One candidate is chosen, or none |
| 4 | Run it silently beside the live system. Compare the shares flagged, read fifty disagreements | Every surprise has a cause |
| 5–6 | The experiment, for whole weeks and for longer if the planned size needs it, with the size and the stopping rule written down in week 1 | The planned end, or a guard is breached |
| After | Publish the card, keep the holdout, put an expiry date in the calendar | |

Week 2 surprises people. The present system, or the rule, or the person who does the job today, has nearly always never been measured. Measure it first with the same ruler. It may turn out to be better than anyone thought, in which case the remaining five weeks belong to another project.

### Reviewing somebody else's

When you review an evaluation, these are the questions that find the most, in the order in which they are worth asking.

| Question | Why it is asked |
| --- | --- |
| What will be done differently because of this number? | If nothing, stop here |
| What is one row, and does anybody act on one? | Photos, hours and posts flatter or slander the thing you care about |
| Who or what decided which rows have labels? | Recall on flagged posts is always excellent |
| What does the present system score on the same rows? | A number alone is neither good nor bad |
| Was anything chosen on these rows? | Lines, maps, features and prompts all count |
| What happens to rows with no prediction? | They are rarely missing at random |
| What was resampled to get the interval? | Rows that arrive together are not separate evidence |
| How many comparisons were made before this one was shown? | The best of forty is lucky as well as good |
| What is the worst group, and how many rows is that based on? | Averages hide it, and small groups exaggerate it |
| How could this number improve while things get worse? | That is the guard you are missing |
| Was the end of the experiment fixed before it began? | Stopping on a good day finds winners that are not there |

## Common mistakes

**Reporting accuracy for a rare outcome.** Flagging nothing scores 98.5% here.

**Choosing the line by taste.** Price the mistakes, or set the line by capacity, and say which.

**Quoting precision without the base rate.** The same model gives 0.28 or 0.87.

**Measuring recall on the posts the model found.** The dashboard said 0.76 and the truth was 0.56.

**Treating scores as probabilities.** Check calibration by band, and fit a map on validation data.

**Ignoring the wobble.** A few hundred positives give intervals several points wide, and rows that arrive together give wider ones still.

**Averaging over everyone.** The worst-treated group is invisible in the average.

**Calling a guard safe because its change was not significant.** Agree a margin and rule out anything worse.

**Peeking.** Stopping an experiment at the first good day quadruples the false winners.

## A mock interview

The problem is new, so that you can see the ideas used without the noticeboard. Read the candidate's answers with a hand over the next line, and say your own first. The comments in between describe what the interviewer is weighing.

**Interviewer:** We're a wholesaler that supplies medicines to pharmacies. Now and then a pharmacist types 500 boxes and means 50. We have a model that scores each order line for how likely it is to be a typing error, and we can show a message: "Did you mean 50?" How would you know whether the model is any good?

**Candidate:** Before the model, can I ask what happens today when an error goes through?

**Interviewer:** The boxes arrive, the pharmacist sends them back, and most medicines can't be resold once they've left our building, so we destroy them.

**Candidate:** So a missed error costs the stock and two journeys. Do you have a typical figure? And what does the message cost when the order was right?

**Interviewer:** Say £60 for a missed error, on average. The message takes the pharmacist about twenty seconds.

**Candidate:** Twenty seconds is a small cost once, but they'd meet it repeatedly, so I'd price it above their wage for the time. Call it 50 pence. I'd also like to put a third outcome on the table. If the order was right and our message talks them into changing it, a patient may go without a medicine. That's rarer and much worse than either.

*The candidate has asked about consequences before measures, and found a mistake that was not in the question. Many candidates list precision and recall here. This one has made it possible to choose between them.*

**Interviewer:** Good. Go on.

**Candidate:** How many lines a day, and how common are errors?

**Interviewer:** 40,000 lines a day from about 1,000 pharmacies. We think one line in 2,000 is an error.

**Candidate:** So about 20 errors a day. If the scores were honest probabilities, I'd show the message whenever the chance of an error is above 0.50 divided by 60.50, a bit under 1%. That's a very low line. Most messages will be false alarms, and that's what the prices say they should be. Suppose we catch 16 of the 20 and show 400 messages a day. Precision is 4%.

**Interviewer:** Only 4%? My director will say it's broken.

**Candidate:** I'd show it as counts. Each pharmacy sends 40 lines a day and sees a message on about two days in five. In return we avoid 16 errors a day, £960, for 384 unneeded questions at 50 pence, £192. If the director still dislikes it, that's a sign that my 50 pence is too low, and we should raise it and see where the line goes. What I wouldn't do is pick a precision that sounds respectable.

*The arithmetic is simple and spoken aloud, with its units. The candidate defends an ugly number and also says what would change their mind. Interviewers push here to see whether the candidate drops a correct answer under mild pressure.*

**Interviewer:** The team that built the model says its AUC is 0.98.

**Candidate:** That says it ranks a random error above a random good line 98 times in 100. With 2,000 good lines for every error, even a small share of good lines scoring high fills the messages, so I can't tell from that number whether 400 messages catch 16 errors or 6. I'd ask for recall at 400 messages a day. And I'd ask how they know which lines were errors.

**Interviewer:** From returns marked "ordered by mistake".

**Candidate:** Then we don't see all of them. Some pharmacists will keep 500 boxes and use them up slowly. Some mistakes are caught on the telephone. Some returns are marked as mistakes when the pharmacist just changed their mind. So measured recall is probably too high, because the subtle errors leave no trace.

**Interviewer:** What would you do about it?

**Candidate:** Pay for a sample. Each week we'd phone about a hundred pharmacies and ask about one line that we did *not* question. If I choose those lines at random, at one in 2,000 I'd find an error every twenty weeks, so I'd sample by score: more from just below our line, fewer from the bottom, some from everywhere, and weight each one by how many lines it stands for. It'll still be a wide estimate. I'd pool it over a quarter and quote it with a range.

*This is the hardest part of the problem, and the candidate reached it through one question about labels. The number "every twenty weeks" shows the method is needed, which is more convincing than knowing its name.*

**Interviewer:** Suppose offline it looks good. How do you launch it?

**Candidate:** As an experiment, because the message changes what people do, and no replay of old orders can show that. I'd randomise by pharmacy, not by order. The same pharmacist would otherwise see messages on some orders and not others, and they learn from them, either to type more carefully or to click the message away. The main measure is the value of stock returned as ordered by mistake, per thousand lines.

**Interviewer:** Why value and not the number of errors?

**Candidate:** Because one order of 5,000 instead of 50 costs more than ten small ones. Although... value will be dominated by a few huge returns, so it will be very noisy, and I might wait months. I'd rather make the *number* of returned errors the main measure, and report value beside it.

*A change of mind, made aloud, with a reason. This is a good sign. The first answer was closer to the wish and the second can be measured in time, and naming that trade is worth more than either answer.*

**Interviewer:** How long would it run?

**Candidate:** Of 20 errors a day, suppose 12 come back as returns. With half the pharmacies on each side, that's 6 a day per side. Over six weeks, about 250 a side. If the message prevents a quarter of them, we'd see about 190 against 250. The random wobble of that difference is about the square root of 440, so 21, and 60 is nearly three of those. Six weeks should be enough for a quarter, and not for a tenth. Pharmacies differ in size, so I'd compare each one with its own previous quarter to take some of that noise out.

**Interviewer:** And what must not get worse?

**Candidate:** Three guards. The time it takes to place an order. The share of messages dismissed in under a second, which tells us people have stopped reading. And the one I worry about: orders that were changed after our message and then followed within two days by a second order for the difference. That's the trace of somebody we talked out of a correct order. For that one I'd agree a margin in advance, and I'd want the data to rule out anything above it.

**Interviewer:** Six weeks later: returns are down 24%, the range is 9% to 39%. In the last week, 71% of messages were dismissed in under a second. In the first week it was 38%. What do you recommend?

**Candidate:** The average is good and the trend is not. The effect probably came mostly from the early weeks. I'd plot returns by week for both sides before saying anything else. If the gap is closing, we're looking at a benefit that wears off as people learn to ignore us.

**Interviewer:** It is closing.

**Candidate:** Then I wouldn't roll it out as it is. The price of a false alarm turned out to be higher than 50 pence, because each one makes the next message less likely to be read. I'd raise the line, perhaps to where we show 100 messages a day, and see from the logged scores how many of the 16 we'd keep. I'd reserve the message for lines where the quantity is odd *for that pharmacy*. And I'd run it again with the dismissal rate as a guard that can stop the experiment.

*The interviewer planted a success with a crack in it. A weaker candidate reports the 24%. A very cautious one refuses to conclude anything. This one uses the guard to revise the price from the first five minutes, which closes the loop.*

**Interviewer:** Last question. After launch, precision falls from 4% to 2% in a month. Is the model getting worse?

**Candidate:** Not necessarily. If the messages work, pharmacists type more carefully, so there are fewer errors to find. Halve the base rate at the same recall and false alarm rate, and precision roughly halves. I'd check those two rates first. A small holdout of pharmacies without messages would tell us directly what the error rate would have been, and I'd have asked for one at launch.

**Interviewer:** Thank you. Anything you'd have done differently with more time?

**Candidate:** I took the £60 average on trust. I'd want to see the spread. If most of the cost sits in a few expensive medicines, the line should depend on the medicine's price, and half of this conversation changes.

*Ending on the weakest assumption is a habit worth copying. It shows where the candidate would start on Monday.*

## In an interview

Ask what each mistake costs and who bears it, then propose an offline measure for each, the line or the capacity that sets the threshold, and an online main measure with guards. Say how you would check calibration and which groups you would slice by. The questions below come up on their own, often as follow-ups.

**"The model has 99% accuracy. Is it good?"** I need the base rate. If 98.5% of posts are fine, flagging nothing scores 98.5%. I would ask for precision and recall at the line we would use, or precision at the moderators' capacity.

**"Precision dropped from 0.66 to 0.30 this month, and nothing was changed. Why?"** Probably the base rate fell. If recall and the false alarm rate are steady, precision moves with the share of harmful posts, and a quiet month cuts it. I would check those two rates before suspecting the model.

**"Why do you care about calibration if the ranking is good?"** Because the outputs get used as probabilities: in a policy such as "hide at once when at least 80% sure", in a cost rule, or summed to plan moderators' hours. Overconfident scores break all three, however good the ranking.

**"How would you check that the model is fair?"** Name the harm, here an innocent post hidden, and compare that error rate across groups with intervals. Explain that equal false alarm rates, equal recall and equal precision cannot all hold when base rates differ, and choose the ones that match the harm, together with the people affected.

**"AUC or average precision?"** AUC, the area under the ROC curve, does not depend on the base rate, so it suits comparing models across periods with different mixes. Average precision reflects what the people acting on the flags experience when positives are rare. I would report both, and choose models by the measure at the operating line.

**"Your experiment shows p = 0.04 on day 3. Ship it?"** No. The size was set for 14 days, and daily peeking inflates false winners to about one in five. I would check the split, wait for the planned end, and read the interval as well as the p-value. If early looks had been planned with a strict-early line, day 3 would have needed a $z$ of about 4.6, and p = 0.04 is about 2.05.

**"The experiment showed no significant effect. So the change does nothing?"** It says the effect was not large enough to see with this many people. I would read the interval. If it runs from −1% to +1%, the change does nothing that matters, and that is a finding. If it runs from −15% to +12%, we have learned almost nothing, and the experiment was too small.

**"The main measure improved and a guard got worse. What now?"** Go back to what was agreed before the start. If the guard passed its margin, the launch stops, whatever the main measure says, because that is what a guard is for. If it moved within the margin, launch and keep watching it. If nothing was agreed, the most useful outcome of the meeting is to agree it now for next time, and to decide this case by estimating both effects in the same unit, such as residents harmed per week.

**"How do you measure recall when nobody labels the negatives?"** Treat the flagged items as known, and sample the rest with known probabilities, more heavily where the score is high. Weight each labelled item by the number it stands for. I would mention that the estimate will be wide, and pool several months.

**"One customer contributes a third of your test rows. Does it matter?"** Yes, twice. The measure mostly describes that customer, so I would also report the average over customers. And the interval must come from resampling customers, or it will look far too narrow. If the two versions of the measure disagree, the model behaves differently for that customer, which is worth knowing before launch.

**"When would you skip the experiment?"** When the prediction cannot change the outcome, as with a weather-driven forecast, a replay on past data is as good. When the change fixes an obvious bug, or the law requires it, there is nothing to decide. And when there are too few people to see any plausible effect, I would say so, launch gradually, and watch the guards.

**"The product manager wants one number."** Give one, and make it a cost: the price of each mistake times its count, in pounds or in hours. It has a unit, everyone can argue about the prices, and it moves when either kind of mistake moves. Keep the counts one click away. What I would avoid is an average of unlike things, such as F1 plus speed, which nobody can interpret when it falls.

**"The offline measure went up in five releases and users never noticed."** Either the gains were smaller than an experiment can see, or the measure rewards something users do not feel. I would list the releases with offline and online changes side by side, look at the items whose ranking changed, and ask whether a person could tell. Then I would look for an offline measure that would have predicted the experiments we already have.

**"How many labelled examples do you need?"** It depends on the decision. For a share near 50% known to within 5 points, about 400 of the *rarer* class. To tell two models apart, fewer, if both score the same items and I compare in pairs. To claim that a dangerous failure happens less than once in 1,000, about 3,000 cases with none, by the rule of three.

**"You tested 30 segments and the new model is worse in two of them. Do you block it?"** At a 5% level I expect one or two by chance. I would correct for the number of comparisons, and check whether the two were ones we had named in advance as important. Then confirm on fresh data. If one of them is a vulnerable group and the harm is serious, I would hold the launch for that group while we check, because the cost of waiting is small.

**"Labels from moderators or from users' reports?"** Both, for different jobs. Reports arrive free and point at what people mind, but they come only from people who noticed and bothered. Moderators' labels on a random or weighted sample are slow and give honest rates. Rates from the sample, ideas from the reports.

**"What is the first thing you do with a surprisingly good result?"** Try to break it. Run the measure on a constant model and on shuffled labels, check for rows on both sides of the split, count the rows that were dropped, and read twenty of the correct predictions. If it survives an hour of that, tell people.

## Try it

1. For a smoke alarm, which matters more, precision or recall? What about a filter that deletes email?
2. Your new ranking wins offline and loses in the experiment. Give three possible reasons.
3. A false alarm costs 2 and a miss costs 18. Above what calibrated probability should you flag?
4. With recall 0.56 and a false alarm rate of 0.43%, what is precision when 10% of posts are harmful?
5. A queue's first four posts have grades 0, 3, 0, 2, and no other severe posts exist. What is its NDCG at 4?
6. An experiment planned 50,000 people per group ends with 50,600 and 49,400. What do you do?
7. Harmful posts score 0.8, 0.5 and 0.5; fine posts score 0.6, 0.5, 0.2 and 0.1. Compute the AUC by counting races.
8. A missed fault costs 30, stopping a good machine costs 10, and sending an engineer to look costs 1. Between which probabilities of a fault should you send the engineer? At which probability is the visit worth the most?
9. A filter flagged 300 items, of which 240 were harmful. Of the unflagged ones, 28,000 scored low, and a sample of 400 contained 1 harmful item; 2,000 scored higher, and a sample of 200 contained 12. Estimate the recall. How much does the estimate depend on that single item in the first sample?
10. A reading programme needs 1,200 pupils per group if pupils were independent. It will be assigned by class, with 30 pupils in each, and a tenth of the variation in reading scores lies between classes. How many classes are needed in each group?
11. Two models are tested on the same 1,000 photos. Both are right on 700, both wrong on 150, only the first is right on 90 and only the second on 60. Is the first better?
12. In an experiment, 400 of 50,000 people in the old group and 430 of 50,000 in the new group made a complaint. The team agreed to tolerate a rise of at most 0.1 percentage points. Has the new version passed?
13. The old ranking is a, b, c, d and the new one is b, c, a, d. The coin gives the old ranking the first pick in every round. What does `team_draft` show, and who gets the credit for a click on c?
14. The labels are late, but the probabilities are calibrated. Write a function that estimates precision and recall at a line from the probabilities alone, and try it on the noticeboard.
15. It rains on 40% of days, and a forecaster has no other information. She is paid by the plain gap between her stated probability and what happens, the smaller the better. What should she say every day, what does she score, and what would an honest forecast score? What changes if she is paid by the squared gap?

## Worked answers

**1.** For a smoke alarm, recall: a missed fire is catastrophic and a false alarm is a nuisance. For a filter that deletes email, precision: deleting a real message is worse than letting some spam through. That is why most mail filters move spam to a folder instead of deleting it, which makes false alarms cheap. The smoke alarm has a second lesson. One that goes off whenever somebody makes toast has its battery removed, and then its recall is zero. The price of a false alarm includes what people do about too many of them.

**2.** The offline labels came from the old system's choices, so the test set under-represents what the new ranking shows. People react to rankings, and the offline set cannot. The offline measure may be a proxy that differs from the online one. Position effects in the logged data can favour the old ranking. And the experiment may be too small, or have a broken split.

**3.** At $2 / (2 + 18) = 0.1$. Flag when the chance of harm exceeds 10%.

**4.** $0.56 \times 0.1 / (0.56 \times 0.1 + 0.0043 \times 0.9) = 0.056 / 0.0599 \approx 0.94$.

**5.** DCG $= 0 + 7/1.585 + 0 + 3/2.322 = 4.42 + 1.29 = 5.71$. The best order, 3, 2, 0, 0, scores $7 + 3/1.585 = 8.89$. NDCG is $5.71 / 8.89 \approx 0.64$.

**6.** Check the split before anything else. `split_looks_wrong(50600, 49400)` gives a p-value below 0.001, so the imbalance is almost certainly not chance. Find out which people are missing from the smaller group, and why, before reading any result.

**7.** There are twelve races. The 0.8 wins all four. Each 0.5 loses to 0.6, ties with 0.5 and beats 0.2 and 0.1, which is 2.5. The total is 9, and the AUC is $9/12 = 0.75$. If ties were broken by the order of the file, the same model could have scored anything from 0.67 to 0.83.

**8.** Leaving it costs $30p$, stopping costs $10(1-p)$ and looking costs 1. Looking beats leaving above $p = 1/30 \approx 0.033$ and beats stopping below $p = 1 - 1/10 = 0.9$. The visit is worth most where leaving and stopping cost the same: $30p = 10(1 - p)$, so $p = 0.25$, where either would cost 7.5 on average. If the engineer's time were priced above 7.5, nobody should ever be sent.

**9.** Each item in the first sample stands for $28{,}000 / 400 = 70$ items and each in the second for 10. The estimate of missed items is $1 \times 70 + 12 \times 10 = 190$, so recall is $240 / 430 = 0.56$. Now change the single find. With none in the first sample, recall would be $240/360 = 0.67$; with three, $240/570 = 0.42$. A sample that rests on one item says little, and the next labels should go to the low band, although it is the band where finding anything is least likely.

**10.** The design effect is $1 + 29 \times 0.1 = 3.9$. So $1{,}200 \times 3.9 = 4{,}680$ pupils, or 156 classes in each group. Adding pupils to each class would hardly help: with 60 per class the effect is 6.9, and 138 classes would still be needed. Extra classes are what count.

**11.** The 850 photos on which they agree say nothing. Of the 150 on which they differ, the first wins 90. If they were equally good, the count would be 75, give or take $1.96 \times \sqrt{150}/2 = 12$. Ninety is outside that, so the first is probably better, by 3 points overall. The usual comparison of 79% with 76% on 1,000 photos each, ignoring the pairing, gives a range of about 3.7 points either way and would have called it a draw.

**12.** No. The rise is 0.06 points, and `no_worse_than(400, 50000, 430, 50000, 0.001)` puts the highest plausible rise at 0.15 points, above the margin. The ordinary test would have given a p-value of 0.30 and tempted somebody to write "no change in complaints". The version has not failed either. If complaints were truly equal at 0.8%, about 98,000 people in each group would be needed for an 80% chance of passing, so the experiment was too small for its own guard.

**13.** The old ranking picks a, then the new one picks b. The counts are level, the coin favours the old one again, and its best remaining item is c. Then the new ranking takes d, its only item left. The list is a, b, c, d, and a click on c is credited to the *old* ranking, although the new one placed c higher. With the coin falling the other way the credit goes the other way, and over many searches that evens out. One search proves nothing, which is why the coin must be fair and tossed every time.

**14.** If the probabilities are honest, the expected number of harmful posts in any group is the sum of its probabilities. So expected precision is the average probability among the flagged posts, and expected recall is their share of the total.

### Python
```python
def expected_rates(probs, line):
    """(precision, recall) expected at a line, from calibrated probabilities alone."""
    flagged = [p for p in probs if p >= line]
    if not flagged:
        return 1.0, 0.0
    return sum(flagged) / len(flagged), sum(flagged) / sum(probs)
```

On the test posts, with the logistic map and a line of 0.26, it expects a precision of 0.62 and a recall of 0.50. The labels say 0.67 and 0.56. That is close enough to size a queue before a single label arrives. With the raw, overconfident scores and a line of 0.5 it expects 0.86 and 0.64, and somebody would have celebrated. The method inherits every fault of the calibration, so it cannot tell you that the calibration has failed; only labels can.

**15.** Saying $q$ every day costs $0.4(1 - q) + 0.6q = 0.4 + 0.2q$ on average, which is smallest at $q = 0$. She should announce that it never rains and collect 0.40, while the honest 40% would cost her 0.48. By the squared gap, "never" costs 0.40 and the honest forecast $0.4 \times 0.36 + 0.6 \times 0.16 = 0.24$, so honesty pays. If your model's probabilities huddle near 0 and 1 and calibrate badly, look at what it was paid for.

## Summary

Start from the mistakes and who bears them, and give measures different jobs: one main measure to decide, guards that must not get worse, diagnostics to explain. The confusion matrix gives precision, recall and the false alarm rate; accuracy and F1 rarely answer the real question. Set the line by the price of mistakes, which for honest probabilities is the false alarm cost over the sum of both costs, or by capacity, and send people the cases where their look is worth most.

Precision moves with the base rate while recall and the false alarm rate do not. Recall measured only on what was flagged or reported is too high, so label a weighted sample of the rest. Check calibration by band, and fix it with a logistic map when harmful examples are few and an isotonic one when they are plentiful. Score ranked lists with a measure that matches how they are read.

Put an interval on every number, resampling whatever arrives together, and compare models in pairs. Slice by groups that matter, choose a fairness measure that matches the harm, and confirm a suspicious slice on fresh data before accusing anyone. Test the evaluation code on models whose quality you know.

Then test on people, unless the prediction cannot change the outcome. Fix the size and the stopping rule in advance, randomise units that do not affect each other, and analyse those same units. Check the split, look early only behind a stricter line, and make guards prove that they are safe. Expect a winner's measured effect to shrink.

Last, write it down: what was measured, on what, by whom, what it cannot see, and when it expires.
