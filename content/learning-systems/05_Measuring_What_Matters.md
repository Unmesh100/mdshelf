# 05. Measuring What Matters

A single score hides more than it shows. Decide which mistakes hurt, then choose numbers that would reveal them.

This chapter follows one model from its first confusion matrix to a live experiment: choosing where to draw the line, why the same model looks better or worse as the world changes, whether its probabilities can be trusted, how to score ranked lists, how sure any number is, who bears the mistakes, and how to run an experiment that tells the truth.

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

A popular single number is the *F1 score*, $2PR / (P + R)$, here 0.61. It treats a missed scam and a wrongly hidden post as equally bad, which they rarely are. When you know the costs, use them.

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

On the noticeboard, suppose a wrongly hidden post costs 1, for an annoyed resident and a moderator's minute, and a published scam costs 20. Chosen on the validation posts, the cheapest line is 0.073. On the test posts it catches 203 harmful posts with 388 false alarms, at a total cost of 2,368, against 2,745 at a line of 0.5 and 6,040 for flagging nothing. The line is far below 0.5 because misses are expensive.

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

The first hundred are mostly harmful; by the fourth hundred, fewer than half are. The noticeboard therefore uses two lines, as Figure 2 shows: a high line above which posts are hidden at once, chosen for high precision because no person checks them first, and a lower line chosen so that the queue fits the moderators' day.

![Two overlapping humps of scores: fine posts crowded near 0, harmful posts spread towards 1. A high line on the right marks posts hidden at once; a lower line marks the start of the review queue; posts below it are published.](05-two-lines.svg)
<p align="center">Figure 2: Two lines, two jobs, sketched not to scale. The hide line is set for precision, the review line for the moderators' capacity.</p>

`average_precision` summarises the whole ranking in one number: walk down the list and, at each harmful post, note the precision so far; then average those notes. A perfect ranking scores 1, and a random one scores about the base rate. This model scores 0.58.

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

The two common curves divide along this line. The *ROC curve* plots recall against the false alarm rate at every line; neither depends on the mix, and the area under it is the AUC from Chapter 3. The *precision–recall curve* plots what the moderators experience, which changes with the mix. When positives are rare, the ROC curve can look excellent while precision is poor, so show the precision–recall curve to anyone who will act on the flags.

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
<p align="center">Figure 3: Calibration before and after. Raw scores overstate the risk; the isotonic map brings each band close to the diagonal.</p>

Two cautions. The map's top block was entirely harmful on validation, so it says 1.0; on test, 94% of those posts were harmful. Never let a calibrated probability reach exactly 0 or 1. And a map learned on one month drifts as the world changes, so refit it whenever the model is retrained, and check it monthly, as Chapter 7, Watching for Drift, describes.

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
```

*Discounted cumulative gain* (DCG) gives each item $2^g - 1$ points for its grade $g$, divided by $\log_2(\text{place} + 1)$, so the first place counts in full, the second about 0.63, the third 0.5. NDCG divides by the DCG of the best possible order, so 1.0 is perfect. Trace a queue whose first five posts have grades 2, 0, 3, 1 and 0:

$$\text{DCG} = \frac{3}{1} + \frac{0}{1.585} + \frac{7}{2} + \frac{1}{2.322} + 0 = 6.93$$

The best order, 3, 2, 1, 0, 0, scores $7 + 3/1.585 + 1/2 = 9.39$, so NDCG at 5 is $6.93 / 9.39 = 0.74$. Putting the threat third cost a quarter of the score. If severe posts exist beyond the first five, pass them as `all_gains`, or the measure will praise a list for missing them.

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

When comparing two models, resample *pairs*: score both models on the same resampled posts and keep the difference each time. Both models find the same easy posts, so their errors move together, and the interval of the difference is usually much narrower than the two separate intervals suggest. Comparing separate intervals for overlap is a common way to miss a real improvement.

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

A fine post written in a second language is hidden almost three times as often as one in the first language. The overall false alarm rate of 0.43% hides this, because the group is a tenth of the posts. The cause here is built into the made-up data, but it is common in real text models, which see less of some languages and read unfamiliar phrasing as suspicious. The remedies are more labelled examples from the group, features that do not penalise wording, and a separate check of the group's false alarm rate before every launch.

Be careful what you promise. Equal false alarm rates across groups is one fairness goal; equal precision is another. The base rate formula shows that when groups have different shares of harmful posts, a model cannot have both, unless it is perfect. Choose the measure that matches the harm: here, an innocent resident's post being hidden, which argues for equal false alarm rates.

Small groups need intervals too. With 32 harmful posts, the second-language recall of 0.47 could easily be 0.3 or 0.65; use the bootstrap before drawing conclusions, and collect more examples where a group is too small to measure.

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

## Then test it on people

Offline tests use the past, and the past was shaped by the old system. Only an experiment shows whether the new one helps.

1. Choose one main measure and a few that must not get worse.
2. Work out how many people you need *before* starting.
3. Assign people at random and keep each one in the same group.
4. Wait until the planned end. Stopping on the first good day finds winners that are not there.

For the noticeboard, the main measure is the share of active residents who report a scam in a week, about 4%. The guard measures are posts wrongly hidden, as found by upheld appeals, and the number of posts per resident, which falls if honest residents are put off.

**Who is randomised.** A scam affects every reader, not just its author, so randomising by post or by author lets the two groups share each other's scams. Randomising by neighbourhood keeps them apart. It costs precision, because neighbourhoods differ, so the analysis must treat neighbourhoods as the unit, and more people are needed than the count below.

### Python
```python
from statistics import NormalDist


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

**How many people.** To detect a fall from 4.0% to 3.6%, a tenth of the problem, with the usual 5% chance of a false alarm and 80% chance of seeing a real effect, `people_needed(0.04, 0.036)` gives 35,862 residents in each group. Halving the effect to be detected roughly quadruples the people needed, so decide in advance what effect is worth detecting.

**Reading the result.** Suppose 1,450 of 36,000 residents in the old group and 1,290 of 36,000 in the new group reported a scam. `compare_rates` gives a difference of −0.44 points, a 95% range from −0.72 to −0.16 points, and a p-value of 0.002. The *p-value* is the chance of a difference at least this large if the two systems were truly the same. It is small, and the range excludes zero, so the fall is probably real. The range matters more than the p-value: it says the true effect could be anything from a small to a large improvement.

**Checking the split.** Before reading any result, check that the groups have the sizes you intended. With 36,400 residents in one group and 35,600 in the other, `split_looks_wrong` gives 0.003: a split that uneven would happen by chance only 3 times in 1,000. Something is wrong, such as a crash in one version that drops people from its logs, and the whole result is suspect until it is found. This check, called a *sample ratio mismatch* test, is cheap and catches many broken experiments.

### Why not stop on a good day?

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

If you must look early, for example to stop a harmful change, set the stopping rule in advance and use a stricter threshold for early looks. Run for whole weeks, because weekdays and weekends differ. And watch for *novelty effects*: residents may report more in the first week simply because something changed.

## Common mistakes

**Reporting accuracy for a rare outcome.** Flagging nothing scores 98.5% here.

**Choosing the line by taste.** Price the mistakes, or set the line by capacity, and say which.

**Quoting precision without the base rate.** The same model gives 0.28 or 0.87.

**Treating scores as probabilities.** Check calibration by band, and fit a map on validation data.

**Ignoring the wobble.** A few hundred positives give intervals several points wide.

**Averaging over everyone.** The worst-treated group is invisible in the average.

**Peeking.** Stopping an experiment at the first good day quadruples the false winners.

## In an interview

Ask what each mistake costs and who bears it, then propose an offline measure for each, the line or the capacity that sets the threshold, and an online main measure with guards. Say how you would check calibration and which groups you would slice by.

**"The model has 99% accuracy. Is it good?"** I need the base rate. If 98.5% of posts are fine, flagging nothing scores 98.5%. I would ask for precision and recall at the line we would use, or precision at the moderators' capacity.

**"Precision dropped from 0.66 to 0.30 this month, and nothing was changed. Why?"** Probably the base rate fell. If recall and the false alarm rate are steady, precision moves with the share of harmful posts, and a quiet month cuts it. I would check those two rates before suspecting the model.

**"Why do you care about calibration if the ranking is good?"** Because the outputs get used as probabilities: in a policy such as "hide at once when at least 80% sure", in a cost rule, or summed to plan moderators' hours. Overconfident scores break all three, however good the ranking.

**"How would you check that the model is fair?"** Name the harm, here an innocent post hidden, and compare that error rate across groups with intervals. Explain that equal false alarm rates and equal precision cannot both hold when base rates differ, and choose the one that matches the harm.

**"AUC or average precision?"** AUC, the area under the ROC curve, does not depend on the base rate, so it suits comparing models across periods with different mixes. Average precision reflects what the people acting on the flags experience when positives are rare. I would report both, and choose models by the measure at the operating line.

**"Your experiment shows p = 0.04 on day 3. Ship it?"** No. The size was set for 14 days, and daily peeking inflates false winners to about one in five. I would check the split, wait for the planned end, and read the interval, not just the p-value.

## Try it

1. For a smoke alarm, which matters more, precision or recall? What about a filter that deletes email?
2. Your new ranking wins offline and loses in the experiment. Give three possible reasons.
3. A false alarm costs 2 and a miss costs 18. Above what calibrated probability should you flag?
4. With recall 0.56 and a false alarm rate of 0.43%, what is precision when 10% of posts are harmful?
5. A queue's first four posts have grades 0, 3, 0, 2, and no other severe posts exist. What is its NDCG at 4?
6. An experiment planned 50,000 people per group ends with 50,600 and 49,400. What do you do?

## Worked answers

**1.** For a smoke alarm, recall: a missed fire is catastrophic and a false alarm is a nuisance. For a filter that deletes email, precision: deleting a real message is worse than letting some spam through. That is why most mail filters move spam to a folder instead of deleting it, which makes false alarms cheap.

**2.** The offline labels came from the old system's choices, so the test set under-represents what the new ranking shows. People react to rankings, and the offline set cannot. The offline measure may be a proxy that differs from the online one. Position effects in the logged data can favour the old ranking. And the experiment may be too small, or have a broken split.

**3.** At $2 / (2 + 18) = 0.1$. Flag when the chance of harm exceeds 10%.

**4.** $0.56 \times 0.1 / (0.56 \times 0.1 + 0.0043 \times 0.9) = 0.056 / 0.0599 \approx 0.94$.

**5.** DCG $= 0 + 7/1.585 + 0 + 3/2.322 = 4.42 + 1.29 = 5.71$. The best order, 3, 2, 0, 0, scores $7 + 3/1.585 = 8.89$. NDCG is $5.71 / 8.89 \approx 0.64$.

**6.** Check the split before anything else. `split_looks_wrong(50600, 49400)` gives a p-value below 0.001, so the imbalance is almost certainly not chance. Find out which people are missing from the smaller group, and why, before reading any result.

## Summary

Start from the mistakes and who bears them. The confusion matrix gives precision, recall and the false alarm rate; accuracy and F1 rarely answer the real question. Set the line by the price of mistakes, which for honest probabilities is the false alarm cost over the sum of both costs, or by capacity, with precision at k. Remember that precision moves with the base rate while recall and the false alarm rate do not. Check calibration by band, not by one summary, and fix it with a map fitted on validation data. Score ranked lists with NDCG at the length people see. Put intervals on every number, and compare models in pairs. Slice by groups that matter, and choose a fairness measure that matches the harm. Finally, test on people: one main measure with guards, a size worked out in advance, a sensible unit of randomisation, a check of the split, and no peeking.
