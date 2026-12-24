# 02. Data and Labels

A model learns whatever its examples teach, including their mistakes. Time spent looking at the data usually pays back more than time spent choosing an algorithm.

This chapter is about the examples themselves: where the right answers come from, how to tell whether they can be trusted, how to set data aside so that tests tell the truth, what to do when the interesting answer is rare or arrives late, and how to handle people's data with care. None of it is glamorous. All of it decides how good the model can be before you choose one.

## A running example

A marketplace for second-hand clothes wants to grade the condition of each item from the seller's photos, as *new*, *good*, *worn* or *damaged*. Today sellers choose the grade themselves, and buyers often disagree: returns marked "not as described" cost the marketplace postage both ways and a refund. A grade from the photos would be shown next to the seller's own, and a large gap would send the listing to a person for review.

This example has most of the problems that labels can have. Experts disagree about "good" and "worn". The cheapest labels come from buyers, but only for items that sold. Returns arrive weeks after the sale. One rare answer, counterfeit goods, matters more than the rest. And the photos show people's homes and sometimes their faces.

## Where labels come from

- **From what people do.** They bought it, skipped it or sent it back. This is plentiful and cheap, but it reflects what they were shown.
- **From experts.** This is accurate, slow and expensive.
- **From rules or other models.** This is fast and makes consistent mistakes.
- **From time.** Wait, and you will learn whether the loan was repaid. The answer can take a year.

Most projects mix them: a large, rough set to learn from and a small, careful set to measure with. Never save effort on the second one.

For the clothes marketplace, each source looks like this.

| Source | Example | Cost per label | What it gets wrong |
| --- | --- | --- | --- |
| What people do | A return marked "not as described" | Free | Exists only for items that sold; some buyers return for other reasons |
| Experts | A trained grader looks at the photos | About 7 pence (20 seconds) | Graders disagree near the boundaries; slow to scale |
| Rules | The description contains "hole", "stain" or "tear" | Free | Misses unmentioned damage; "no holes" matches "hole" |
| Another model | An older classifier's guess | Almost free | Repeats that model's blind spots with total confidence |
| Time | Whether the buyer kept the item after 30 days | Free, but 30 days late | Recent sales have no answer yet |

The first row hides a trap that deserves a name: *selection bias*. Buyers' returns tell you about items that were bought, which were mostly items with good photos at fair prices. Items with poor photos rarely sell, so they rarely get a label, and the model learns little about them. Lenders face the extreme version: they only learn whether a loan was repaid if they approved it, so a model trained on repayments has never seen the people who were turned away. Whenever a label depends on an earlier decision, ask which rows that decision removed, and whether the model will be asked about rows like them.

The usual remedy is a small, deliberate sample that bypasses the earlier decision: a random 1% of new listings sent to graders whatever their photos look like, or a small share of applications approved at random within safe limits. That sample costs something, and it is the only honest picture of the rows the old process hid.

## Writing a labelling guide

Experts disagree more often than people expect, and most disagreement comes from the instructions, not the experts. A good labelling guide is short, concrete and full of real examples. For the clothes, it might say:

| Grade | Definition | Borderline example and ruling |
| --- | --- | --- |
| New | Unworn, with original tags or packaging | Tags removed but no sign of wear: *good*, because tags are the evidence |
| Good | Used, with no visible faults at arm's length | Slight pilling under the arms only: *good* |
| Worn | Visible pilling, fading or stretching, but nothing broken | Faded compared with the inside seam: *worn* |
| Damaged | Any hole, tear, broken fastening, or stain larger than a coin | A large stain that may wash out: *damaged*, because we grade what is shown |

Four habits make guides work. Give every grade a picture that is clearly in it and one that is only just in it. Add an "unsure" answer, so that people do not guess and hide the uncertainty. Number the versions of the guide and record which version each label was made under, because a change to the guide changes the labels. And write the borderline rulings from real disagreements, not imagined ones, which is what the next section is about.

## Do people agree?

Give the same hundred items to two people. If they disagree on 20 of them, a model cannot be expected to score 95%, because there is no single right answer to match.

Plain agreement flatters you when one answer is common. If 90% of photos are fine, two people who guess will still agree most of the time. Cohen's kappa corrects for that. With $p_o$ for the agreement you see and $p_e$ for what chance would give:

$$\kappa = \frac{p_o - p_e}{1 - p_e}$$

### Python
```python
from collections import Counter

def kappa(first, second):
    n = len(first)
    observed = sum(a == b for a, b in zip(first, second)) / n
    ones, twos = Counter(first), Counter(second)
    by_chance = sum(ones[label] * twos[label] for label in ones) / n ** 2
    if by_chance == 1:
        return 1.0
    return (observed - by_chance) / (1 - by_chance)
```

A low value usually means that the instructions are unclear. Talk through the disagreements, improve the guide with real examples, and try again.

Line by line: `observed` is the share of items where the two labels match. `ones` and `twos` count how often each person used each label. If the two people labelled at random with those same habits, they would both choose a given label with probability `ones[label] / n` times `twos[label] / n`, and `by_chance` adds that up over all labels. The special case covers two people who each used one and the same label for everything: chance agreement is then 1, and the formula would divide by zero. The function expects two lists of the same, non-zero length.

### A worked example

Two graders grade the same 200 items under the first version of the guide. Grader A's answers are the rows, grader B's the columns.

| A \ B | new | good | worn | damaged | A's total |
| --- | --- | --- | --- | --- | --- |
| new | **28** | 4 | 0 | 0 | 32 |
| good | 5 | **62** | 11 | 1 | 79 |
| worn | 0 | 9 | **44** | 3 | 56 |
| damaged | 0 | 1 | 4 | **28** | 33 |
| B's total | 33 | 76 | 59 | 32 | 200 |

They agree on the diagonal: $28 + 62 + 44 + 28 = 162$ items, so $p_o = 162 / 200 = 0.81$.

For chance, multiply the two totals for each grade, add them up and divide by $200^2$:

$$p_e = \frac{32 \times 33 + 79 \times 76 + 56 \times 59 + 33 \times 32}{40{,}000} = \frac{11{,}420}{40{,}000} = 0.2855$$

$$\kappa = \frac{0.81 - 0.2855}{1 - 0.2855} = \frac{0.5245}{0.7145} \approx 0.73$$

Is 0.73 good? People often call values above 0.8 strong and 0.6 to 0.8 substantial, but these bands are habits, not laws. The more useful question is *where* the disagreements are, because that tells you what to fix in the guide.

### Python
```python
def most_confused(first, second, top=3):
    """The pairs of labels that two people mix up most often, in either order."""
    pairs = Counter(tuple(sorted((a, b))) for a, b in zip(first, second) if a != b)
    return pairs.most_common(top)
```

Sorting each pair means that "A said good, B said worn" and "A said worn, B said good" count as the same confusion. For the table above, it returns good and worn with 20 disagreements, good and new with 9, and damaged and worn with 7. More than half of the 38 disagreements are about one boundary. The fix is not more graders but a sharper definition of "worn", with photos of the twenty items they argued about. After that change, a second round on 200 fresh items is the honest test.

![A loop of four steps: write or revise the guide, two people label the same 200 items, measure agreement, discuss the disagreements, and back to the guide. When agreement is good enough, label at scale with gold items mixed in.](02-labelling-loop.svg)
<p align="center">Figure 1: Labelling is a loop. Measure agreement on a small batch, fix the guide where people disagree, and only then label at scale.</p>

### When kappa and agreement disagree

Two pairs of graders both agree on 90 of 100 items.

The first pair answers "is this counterfeit?". Both say *genuine* to the same 90. On the other 10 they split, 5 each way, so each person calls 5 items counterfeit, and never the same ones. Chance agreement is $(95 \times 95 + 5 \times 5) / 10{,}000 = 0.905$, higher than what they achieved, so $\kappa \approx -0.05$. They agree on nothing that matters.

The second pair answers "does the item fit as the size says?", where answers are split evenly. They agree on 45 yeses and 45 noes and split on 10. Chance agreement is 0.5 and $\kappa = 0.8$.

Same 90%, opposite conclusions. When one answer is rare, look at agreement *on the rare answer*, which kappa summarises and plain agreement hides.

### Settling disagreements

At scale, each item is usually graded by two or three people, and a rule combines them.

### Python
```python
def settle(votes, min_share=0.5):
    """The label chosen by more than min_share of the votes, or None if there is none.

    None means: send the item to an expert. A tie for first place is also None.
    """
    counts = Counter(votes).most_common()
    if not counts:
        return None
    (label, top), *rest = counts
    if rest and rest[0][1] == top:
        return None
    return label if top / len(votes) > min_share else None
```

`most_common()` lists the labels from the most votes down. The tie check matters: `Counter` would otherwise pick one of two equal labels by insertion order, so the result would depend on who voted first. With three graders and the default `min_share`, two votes out of three settle an item; with two graders, they must agree. Items that come back `None` go to an expert, and they are worth reading: they are exactly the cases the guide does not cover yet.

To check the graders themselves, mix in *gold items*, whose grade an expert has already settled, without saying which they are. A grader who agrees with the gold grade on 95 of 100 is doing well. One who agrees on 70 needs a conversation, and their past labels may need a second look.

### What noisy labels do to your numbers

Label noise in the *test* set does quiet damage. Suppose a simplified test with two answers, damaged or not, and test labels that are wrong 8% of the time, at random. A model that is truly right 95% of the time is marked right when it and the label are both right, and also when both are wrong, because with two answers two wrong answers agree. Its measured accuracy is

$$0.95 \times 0.92 + 0.05 \times 0.08 = 0.878$$

A perfect model would measure only 0.92. A rival model that is truly 93% right would measure $0.93 \times 0.92 + 0.07 \times 0.08 = 0.861$. The real gap of 2 points shrinks to 1.7. On a test set of 500 items, the uncertainty in a measured accuracy near 0.88 is about $\sqrt{0.88 \times 0.12 / 500} \approx 1.5$ points, so the better model may not look better at all. This is why the careful set deserves more care than the rough one: a noisy training set costs a little accuracy, but a noisy test set hides what you have.

Careful labels are cheaper than they feel. Grading 6,000 items twice at 20 seconds each takes about 67 hours, and a third grader on the 19% that disagree adds about 6 more. That is a few weeks of part-time work, less than the cost of an engineer chasing a difference that the test set cannot show.

## Look at it

Read a hundred examples yourself. You will find duplicates, empty fields, test accounts and labels that are simply wrong. No chart shows this as well as reading does.

Read them in three groups: a random hundred, the fifty the current model or rule gets most wrong, and twenty from each rare label. Keep a tally of what you find. If a quarter of the wrong cases are photos of the care tag rather than the garment, that is a finding no metric would give you.

A short summary of every field finds the rest.

### Python
```python
def profile(rows):
    """For each field: blanks, distinct values, smallest and largest number, commonest value.

    rows is a list of dicts whose values are plain numbers, strings or None.
    """
    report = {}
    for field in sorted({key for row in rows for key in row}):
        values = [row.get(field) for row in rows]
        present = [v for v in values if v not in (None, "")]
        numbers = [v for v in present if isinstance(v, (int, float))]
        report[field] = {
            "blank": len(values) - len(present),
            "distinct": len(set(present)),
            "smallest": min(numbers, default=None),
            "largest": max(numbers, default=None),
            "commonest": Counter(present).most_common(1)[0] if present else None,
        }
    return report


def repeated(rows, key):
    """Values of key(row) that appear more than once, with their counts."""
    counts = Counter(key(row) for row in rows)
    return {value: count for value, count in counts.items() if count > 1}
```

`profile` gathers every field name from every row, because messy data often has fields missing from some rows. A missing field and an empty string both count as blank. It keeps numbers apart for the smallest and largest, since comparing numbers with strings would fail. `repeated` takes a function, so you choose what "the same" means: the same listing number, or the same seller with the same title after lower-casing and trimming spaces.

On the marketplace's listings, a profile turns up things like these. Prices have a smallest value of 0.01, from sellers who give items away and set the lowest allowed price. The commonest seller is `test_shop`, the staff account used to check the app. Sizes are blank on 14% of rows, and the field mixes "UK 10" with "38". Listing times are in two time zones, because the mobile app and the website record them differently. And `repeated` with seller and title finds items that were listed, withdrawn and listed again, sometimes with a different grade each time. Every one of these would quietly bend a model, and none needs one to fix.

### Let a model point at suspicious labels

Once a first model exists, it can tell you where to read. Rows where the model is confident and the label says the opposite are either the model's mistakes or the label's, and both are worth seeing.

### Python
```python
def most_surprising(labels, predicted, top=50):
    """Positions of the rows whose label (0 or 1) is furthest from the predicted
    probability. predicted must come from a model that never trained on that row."""
    order = sorted(range(len(labels)), key=lambda i: abs(labels[i] - predicted[i]), reverse=True)
    return order[:top]
```

The condition in the docstring is the whole trick. A model that trained on a row has partly memorised its label, wrong or not, so it is never surprised by it. Split the training data into five parts, train five models each on four parts, and predict each part with the model that did not see it. These *out-of-fold* predictions behave like predictions on new data. Chapter 3 uses the same idea to build features safely.

If 8% of seller grades are wrong, reading 200 random rows finds about 16 mistakes. Reading the 200 most surprising rows concentrates on the disagreements, so each hour of reading finds far more of them. Fix what is wrong, note *why* it was wrong, and if one cause dominates, such as sellers who never use "worn", fix the cause instead of the rows.

## Split by time and by person

Before training, set some data aside to test with. A random split is often wrong:

- If the model will predict the future, test on the *latest* weeks. Otherwise it learns from Tuesday to predict Monday.
- If the same person appears many times, keep all their rows on one side. Otherwise the model recognises the person instead of learning the pattern.

Open the test set rarely. Each time you adjust something after looking at it, it becomes a little more like training data.

Both rules matter for the clothes. Fashions and photo habits change, so the test should be the most recent weeks. And sellers photograph every item against the same bedspread in the same light. With a random split, the model can learn that items on the blue bedspread are usually *good*, because that seller's other items are in the training set, and it will look far better in testing than it will on a new seller. Figure 2 shows the three ways to split.

![Three grids of four sellers by ten weeks. In a random split, test cells are scattered. In a split by time, the last two weeks are test. In a split by seller, all of seller C's rows are test.](02-three-splits.svg)
<p align="center">Figure 2: The same rows split three ways. Only the last two match the questions the model will face: new weeks, and new sellers.</p>

The two can be combined: test on the latest weeks *and* on sellers not seen in training. Use three sets, not two. The *training* set is for fitting, the *validation* set is for choosing settings and features, and the *test* set is opened once, at the end, for the number you report.

### Python
```python
import hashlib


def split_by_time(rows, valid_from, test_from, gap=0):
    """Split rows on row["at"], a day number. Rows within `gap` days before a
    boundary are dropped, so that no training answer depends on later days."""
    train, valid, test = [], [], []
    for row in rows:
        at = row["at"]
        if at >= test_from:
            test.append(row)
        elif valid_from <= at < test_from - gap:
            valid.append(row)
        elif at < valid_from - gap:
            train.append(row)
    return train, valid, test


def side_for(group, test_percent, salt="split-1"):
    """'test' or 'train' for every row of one group, the same answer on every run."""
    digest = hashlib.sha256(f"{salt}:{group}".encode()).digest()
    return "test" if int.from_bytes(digest[:8], "big") % 100 < test_percent else "train"
```

The `gap` deserves a word. A sale on day 95 has a 30-day window for returns, so its label is only settled on day 125. If validation starts on day 100, that training row's answer depends on what happened during the validation period. With `gap=30`, rows from days 70 to 99 are left out of training, and rows from 30 days before `test_from` are left out of validation. Losing a month of rows is the price of an honest test.

`side_for` decides by hashing the group's name, not by drawing a random number. The same seller always lands on the same side, on every machine and every run, even as new rows arrive, and no list of assignments has to be stored. Changing the salt gives a fresh, independent split. The same idea, applied to users instead of sellers, decides who sees a new model in Chapter 6, Serving Predictions.

### Testing on several futures

One test period can be lucky. *Walk-forward* evaluation repeats the time split: train on everything up to a point, skip the gap, test on the next stretch, then move the point forward and do it again. Figure 3 shows four rounds over a year.

![Four rows, one per round. Each round trains on the months up to a point, skips one month, and tests on the next two. Each round's training period is longer than the last.](02-walk-forward.svg)
<p align="center">Figure 3: Walk-forward evaluation over twelve months, with two months of testing and a one-month gap in each round.</p>

### Python
```python
def walk_forward(periods, first_train, test_size, gap=0):
    """Yield (train, test) lists of periods, each test strictly after its training."""
    start = first_train
    while start + gap + test_size <= len(periods):
        yield periods[:start], periods[start + gap:start + gap + test_size]
        start += test_size
```

With months 1 to 12, `first_train=3`, `test_size=2` and `gap=1`, it yields four rounds: train on 1–3 and test on 5–6, then 1–5 and 7–8, then 1–7 and 9–10, then 1–9 and 11–12. If a model wins in all four, you can trust it more than one that wins on average because of a single good round. If it wins only in the latest rounds, something changed recently, and that is worth knowing too.

### How large a test set?

A test set has to be big enough for its number to mean something. A measured share, such as accuracy, wobbles from one sample to the next by about $\sqrt{p(1-p)/n}$, where $p$ is the share and $n$ the number of rows. For 95% confidence, allow about twice that on either side.

### Python
```python
import math


def rows_needed(rate, margin, z=1.96):
    """Rows needed to measure a share near `rate` to within plus or minus margin, 95% of the time."""
    return math.ceil(z * z * rate * (1 - rate) / margin ** 2)
```

To measure an accuracy near 88% to within one point, you need `rows_needed(0.88, 0.01)`, which is 4,057 rows. Within two points needs 1,015. Halving the margin always quadruples the rows, which is why "a few hundred test items" is rarely enough to choose between two good models.

For a rare answer, count the rare rows. To measure the share of counterfeits the model catches, its *recall*, to within 5 points when it is near 80%, you need `rows_needed(0.8, 0.05)`, or 246 counterfeits. At 1 in 1,000, a test set with the natural mix would need about 246,000 listings to hold that many. The practical answer is to gather counterfeit test cases over a longer period, measure recall on them, measure false alarms separately on a natural sample of genuine listings, and combine the two with the known rate of counterfeits to work out how many flagged listings are really counterfeit.

### Copies hiding on both sides

A careful split can still leak through duplicates. A relisted jacket, the same stock photo copied from a brand's website by twenty sellers, or one photo cropped two ways can all end up in training and test. The model then "predicts" an item it has already seen. Group near-duplicates first, using `repeated` with a normalised key, or a hash of a shrunken copy of each photo, and give each group a single side with `side_for`.

## When one answer is rare

If 1 payment in 1,000 is fraudulent, a model that always says "fine" is 99.9% accurate and useless. You can keep all the rare cases and only some of the common ones for training, or give rare cases more weight. Leave the *test* set with its natural mix, and remember that the model's probabilities will need correcting.

The marketplace sees about 2 million listings a year, and roughly 1 in 1,000 is counterfeit: about 2,000 a year. Keeping all of them and 2% of the 1,998,000 genuine listings gives a training set of 2,000 counterfeits and 39,960 genuine items, so about 1 in 21 training rows is counterfeit instead of 1 in 1,000. The model learns faster, and it also learns that counterfeits are about 48 times more common than they are.

The correction is exact. Keeping a share $r$ of the negatives multiplies the odds of a positive in training by $1/r$. So multiply the model's odds by $r$ to get back to the real world:

$$\text{odds} = \frac{p}{1-p} \times r, \qquad p_{\text{real}} = \frac{\text{odds}}{1 + \text{odds}}$$

### Python
```python
def correct_probability(p, kept_share):
    """Undo the effect of training on only kept_share of the negatives."""
    if p >= 1:
        return 1.0
    odds = p / (1 - p) * kept_share
    return odds / (1 + odds)
```

If the model says 0.30 for a listing, the odds are $0.30 / 0.70 \approx 0.4286$. Multiplied by 0.02, that is 0.00857, which is a probability of about 0.0085, or 1 in 118. Still more than eight times the usual rate, and worth a review, but not the 30% the raw number suggested. As a check, the true rate of 0.001 becomes 0.0477 in the training set, and `correct_probability(0.0477, 0.02)` gives back 0.001.

Weighting the rare rows by 50 instead of dropping common ones has the same effect on the probabilities and needs the same correction. It keeps all the data, at the cost of slower training. Neither changes how well the model *ranks* listings, so if you only use the top of a ranked list, the correction does not matter. It matters as soon as a probability is multiplied by money or shown to a person.

## Labels that arrive late

A return label is not final until the 30-day window closes. Chapter 1 showed the same problem with theatre renewals: until the window closes, "no return yet" is not the same as "kept".

Suppose the true return rate is 12%, and returns arrive over the window like this: 35% of the eventual returns within 7 days of the sale, 70% within 14, 90% within 21, and all by day 30. Measured today, sales from recent weeks look much better than they are.

| Sold | Returns arrived so far | Apparent return rate |
| --- | --- | --- |
| 7 days ago | 35% | 4.2% |
| 14 days ago | 70% | 8.4% |
| 21 days ago | 90% | 10.8% |
| 30 or more days ago | 100% | 12.0% |

A model trained on all of these rows learns that recent items are rarely returned, and a dashboard shows quality improving every week, forever. The fix is to train only on rows whose window has closed.

### Python
```python
def matured(rows, today, wait_days):
    """Rows whose outcome window has closed, so that a 0 really means no."""
    return [row for row in rows if row["at"] + wait_days <= today]
```

The price is that the freshest month never reaches training. When that matters, keep the immature rows for watching inputs and predictions, which do not need labels, as Chapter 7, Watching for Drift, describes.

## Privacy and consent

Data about people comes with duties. Laws differ between countries, but the same principles run through most of them, and they also make for better engineering.

| Principle | What it means for the clothes marketplace |
| --- | --- |
| Use data for the purpose it was given | Listing photos may grade items; they may not be used to guess sellers' income |
| Keep only what you need | The model needs photos and descriptions, not names, addresses or messages |
| Separate identity from data | Replace seller IDs with pseudonyms before data reaches the training set |
| Limit who sees raw data | Graders see photos with faces blurred; few engineers see raw rows |
| Keep it only as long as needed | Delete training copies on a schedule, and record which data trained which model |
| Honour deletion requests | When a seller leaves, remove their rows from future training sets |

Photos deserve special care. Clothes are often photographed in a mirror, so faces, children, house numbers and letters on a table appear in the background. Blur faces and text before photos reach graders or training, and check a sample by hand, because automatic blurring misses some.

A *pseudonym* replaces an identifier with a stable code that cannot be reversed without a secret. Stable, because you still need to keep one seller's rows together for the group split.

### Python
```python
import hmac


def pseudonym(user_id, secret):
    """A stable code for user_id that cannot be reversed without the secret."""
    return hmac.new(secret, str(user_id).encode(), hashlib.sha256).hexdigest()[:16]
```

`hmac` mixes the secret into the hash. A plain hash of a seller number would not protect anyone, since anyone could hash all possible numbers and match them. With the secret kept apart from the data, the codes are useless to anyone who copies the training set. Sixteen hexadecimal characters is 64 bits, so two sellers sharing a code is vanishingly unlikely. Note that a pseudonym is not anonymity: a seller with an unusual pattern of listings may still be recognisable, so pseudonymised data still needs the other protections in the table.

Finally, write down what you built. A short *datasheet* stored with the data should say where the rows came from and for which period, how labels were made and under which version of the guide, the agreement measured, known problems such as the time zone mix-up, what was removed for privacy, and what the data must not be used for. The person who most needs it is you, six months from now.

## Common mistakes

**Trusting the label because it is in the database.** Seller grades, first-assigned teams and old model outputs are opinions with a timestamp.

**Splitting at random when the future or new people are what matter.** The test score will be higher than anything you see in production.

**Using the newest rows before their labels are final.** Recent data looks better than it is, every week.

**Correcting the training mix and forgetting the probabilities.** Downsampled models overstate rare outcomes until corrected.

**Saving effort on the test labels.** A noisy test set can hide a real improvement.

## In an interview

When data comes up, say where the labels come from, how noisy they are, and how you would measure that. Then say how you would split, and why random is or is not enough. Interviewers listen for selection bias, delayed labels and leakage across the split, so name them before you are asked.

**"You have millions of implicit labels and a budget for 5,000 expert labels. How do you use them?"** Train on the implicit labels, which are plentiful and rough. Spend the expert labels on a careful test set drawn from the population the model will actually face, including rows the implicit labels never cover, and keep a few hundred as gold items to check graders. If budget remains, label the cases where the implicit label and the model disagree most, which teaches the most per label.

**"Your graders reach a kappa of 0.45. What do you do?"** Find which pairs of labels they confuse, read those items together, and sharpen the guide with real examples. If the confusion is between neighbouring grades, consider merging them, or scoring the grade as a number where near misses count less. Only after kappa improves would I label at scale.

**"Why not just split at random?"** Because the model will meet new weeks and new sellers. A random split puts the same seller and the same week on both sides, so the test measures memory, not generalisation. I would split by time, keep each seller on one side, and check that duplicates do not cross the line.

**"You trained on downsampled data and the probabilities look too high. Why?"** Because the training mix had far more positives than the real world. Multiply the odds by the share of negatives kept. The ranking is unaffected, so only the uses that need real probabilities are wrong.

**"How do you handle a user's request to delete their data?"** Remove their rows from the stored data and from future training sets, and record which models were trained on them. Whether existing models must be retrained depends on the law and the promise made to users; a regular retraining schedule makes the answer easy.

## Try it

1. Two people label 50 items. Both say "yes" to the same 40 and "no" to the same 5, and they split on the other 5. Is that good agreement?
2. You are predicting next week's sales for 200 shops. How would you split three years of data?
3. A model trained with 5% of the negatives kept gives a probability of 0.5. What is the corrected probability?
4. Three graders vote *good*, *worn* and *good*. Another item gets *good*, *worn* and *damaged*. What does `settle` return for each, and what happens next?
5. Return labels take 30 days. Today is day 400, and you have sales from day 1. You want 60 days of validation and 60 days of test, with an honest gap. Which days go where?

## Worked answers

**1.** Observed agreement is $45 / 50 = 0.9$. If the first person said "yes" on all 5 split items, they said "yes" 45 times and "no" 5 times, and the second said "yes" 40 times and "no" 10 times. Chance agreement is $(45 \times 40 + 5 \times 10) / 2{,}500 = 0.74$, so $\kappa = 0.16 / 0.26 \approx 0.62$. If the 5 splits went 3 one way and 2 the other, $\kappa$ is about 0.61, almost the same. So 90% agreement shrinks to a moderate kappa, because "yes" is so common that chance alone explains much of it. Read the 5 split items together before labelling more.

**2.** Hold out the last few months as the test set, for example the final 13 weeks, and the 13 weeks before that for validation. Within the training period, use walk-forward evaluation with a one-week horizon, because the real task is always "next week". All 200 shops appear in every period, which is right, because the model will predict for the same shops. If new shops open, also test on a few shops held out entirely with `side_for`, since a new shop has no history of its own.

**3.** The odds are $0.5 / 0.5 = 1$. Multiplied by 0.05, they are 0.05, so the corrected probability is $0.05 / 1.05 \approx 0.048$.

**4.** The first returns *good*, with two votes of three. The second returns `None`: each grade has one vote, so there is a tie and no majority. The item goes to an expert, and it is worth adding to the list of borderline examples for the next version of the guide.

**5.** First keep only matured rows: `matured(rows, 400, 30)` keeps sales up to day 370. Test on the last 60 matured days, so `test_from = 311`. With `gap=30`, validation must end before day 281, so take `valid_from = 221` for days 221 to 280. Training is then everything before day 191. `split_by_time(rows, 221, 311, gap=30)` gives exactly this, and drops days 191 to 220 and 281 to 310. When the settings are chosen, retrain on days 1 to 280 and report the test score once. Sales from days 371 to 400 are still useful for watching inputs and predictions.

## Summary

Labels come from behaviour, experts, rules and time, and each brings its own errors: selection bias, disagreement, consistent mistakes and delay. Use a large, rough set to learn from and a small, careful set to measure with. Write a short labelling guide with real borderline examples, measure agreement with kappa, find the confused pairs, and fix the guide before labelling at scale. Read the data yourself and profile every field. Split by time and by person, leave a gap when labels take time, and test on several futures. When an answer is rare, rebalance the training set, keep the test set natural, and correct the probabilities. Train only on labels that have matured. Treat people's data as borrowed: use it for its purpose, keep only what you need, pseudonymise identifiers, and write down what you did.
