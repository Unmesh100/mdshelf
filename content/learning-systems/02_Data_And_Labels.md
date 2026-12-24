# 02. Data and Labels

A model learns whatever its examples teach, including their mistakes. Time spent looking at the data usually pays back more than time spent choosing an algorithm.

This chapter is about the examples themselves: where the right answers come from, how to tell whether they can be trusted, how to set data aside so that tests tell the truth, what to do when the interesting answer is rare or arrives late, and how to handle people's data with care. None of it is glamorous. All of it decides how good the model can be before you choose one.

## How to read this chapter

The sections fall into six groups, and each can be read on its own day.

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| Getting labels | Up to *Settling disagreements* | Find out whom your data leaves out, write a guide people can follow, and measure whether they follow it |
| Trusting labels | *Who is right when nobody knows?* to *Let a model point at suspicious labels* | Judge graders without an answer key, say what label errors cost, and get more from few careful labels |
| Setting data aside | *Split by time and by person* to *Labels that arrive late* | Build a test that resembles the job, free of copies, and handle rare and unfinished answers |
| Worked cases | A wildlife trust, a water company, a parish archive, and four data sets that misled | See which of these ideas matters most in places unlike yours |
| Looking after it | *Keeping versions* to the datasheet and the plan | Run the work with a team, and answer for the data a year later |
| Talking about it | The mock interview, the questions and the exercises | Explain it to someone who is paid to doubt you |

For a first reading, take *Rows that never got a label*, *Writing a labelling guide*, *Do people agree?*, *Split by time and by person* and *Labels that arrive late*. That is about half an hour and covers the mistakes that ruin projects. A second reading, with an editor open, should go to the experiments: the listings form one Python program, using only the standard library, and nearly every number that comes with a listing can be produced by calling it, inside a short loop where the text speaks of averages. On the evening before an interview, read the mock interview, the questions and the summary, then work exercises 1, 3 and 7 on paper.

## A running example

A marketplace for second-hand clothes wants to grade the condition of each item from the seller's photos, as *new*, *good*, *worn* or *damaged*. Today sellers choose the grade themselves, and buyers often disagree: returns marked "not as described" cost the marketplace postage both ways and a refund. A grade from the photos would be shown next to the seller's own, and a large gap would send the listing to a person for review.

This example has most of the problems that labels can have. Experts disagree about "good" and "worn". The cheapest labels come from buyers, but only for items that sold. Returns arrive weeks after the sale. One rare answer, counterfeit goods, matters more than the rest. And the photos show people's homes and sometimes their faces.

A few sizes will be used throughout, and they are illustrative. The site takes about 2 million new listings a year. Roughly 12% of the items sold come back as "not as described". About one listing in six shows damage, and one in 1,000 is counterfeit. A trained grader needs 20 seconds an item, which at £12.60 an hour is 7 pence.

Several sections need to know the truth in order to show how a method finds it or misses it. No real data set can offer that, so those sections make their own data, in a few lines you can read and change. A small invented world proves nothing about yours. It does show the *mechanism*: which way an error pushes, what more data repairs, and what it leaves alone.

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

Read the last column as a list of questions to ask of any label you are handed. Who could have produced a label here and did not? What would this source call an item it cannot judge? If it is wrong, is it wrong at random, or wrong in the same way every time? The answers matter more than the average accuracy, as the experiments below show.

## Rows that never got a label

The first row of that table hides a trap that deserves a name: *selection bias*. Buyers' returns tell you about items that were bought, which were mostly items with good photos at fair prices. Items with poor photos rarely sell, so they rarely get a label, and the model learns little about them. Lenders face the extreme version: they only learn whether a loan was repaid if they approved it, so a model trained on repayments has never seen the people who were turned away. Whenever a label depends on an earlier decision, ask which rows that decision removed, and whether the model will be asked about rows like them.

How large is the damage, and can it be repaired? Here is a small market in which both can be measured. Each listing has photos of some quality. A seller with careless photos is also more likely to have graded the item too kindly, and the item is less likely to sell. Below a certain quality nothing sells at all.

### Python
```python
import math
import random


def make_offers(n, seed=1):
    """Made-up listings as (photo quality 0 to 1, sold?, seller's grade too kind?)."""
    rng = random.Random(seed)
    offers = []
    for _ in range(n):
        quality = rng.random()
        kind = rng.random() < 0.30 - 0.27 * quality
        sold = quality > 0.15 and rng.random() < 0.05 + 0.75 * quality
        offers.append((quality, sold, kind))
    return offers


def by_band(offers, edges):
    """For each band of photo quality: (listings, share sold, too kind among the sold,
    too kind among all). The last column is known only because the data is made up."""
    table = []
    for low, high in zip(edges, edges[1:]):
        band = [(sold, kind) for quality, sold, kind in offers if low <= quality < high]
        sold = [kind for was_sold, kind in band if was_sold]
        table.append((len(band), len(sold) / len(band),
                      sum(sold) / len(sold) if sold else None,
                      sum(kind for _, kind in band) / len(band)))
    return table
```

With `make_offers(20000)` and band edges at 0, 0.15, 0.4, 0.7 and just above 1, the table is:

| Photo quality | Listings | Sold | Too kind, among the sold | Too kind, among all |
| --- | --- | --- | --- | --- |
| Below 0.15 | 2,971 | 0% | unknown | 27.8% |
| 0.15 to 0.4 | 4,996 | 25% | 22.4% | 22.9% |
| 0.4 to 0.7 | 6,026 | 47% | 14.7% | 14.8% |
| 0.7 and above | 6,007 | 69% | 6.5% | 6.7% |
| Together | 20,000 | 41% | 11.8% | 16.3% |

![Four pairs of bars, one pair for each band of photo quality from poor to good. Pale bars show the share of listings sold, rising from none to 69 per cent. Dark bars show the share graded too kindly, falling from 28 to 7 per cent. The first dark bar is drawn as an outline because no sale ever revealed it.](02-unsold.svg)
<p align="center">Figure 1: The better the photos, the more items sell and the fewer grades are too kind. The labels come mostly from the right-hand side.</p>

Every figure among the sold is close to the truth *within its band*. The total is not: 11.8% against 16.3%, because the sold items come mostly from the bands with careful sellers. The fault is in the mixture, so the mixture can be corrected. Weight each band's figure by the number of listings in it, not the number of sales: across the three bands with sales that gives 14.1%, and the truth for those bands is 14.3%. The same correction works in training. Give each sold item a weight of one over the share sold in its band, so that a sold item with poor photos stands for itself and for three like it that nobody bought.

Two things limit this repair. The bands must capture what drove the decision. If buyers also avoided items because of something you do not record, such as an evasive answer to a question, the sold and unsold items differ inside each band too, and no weight will notice. And no weight can help the bottom band. Its share sold is zero, one over zero is not a weight, and more than a quarter of its grades are wrong. The model will be asked about those listings on its first morning, and nothing in the training set has ever looked like them.

The usual remedy is a small, deliberate sample that bypasses the earlier decision: a random 1% of new listings sent to graders whatever their photos look like, or a small share of applications approved at random within safe limits. That sample costs something, and it is the only honest picture of the rows the old process hid.

In the made-up market, 1,000 listings drawn at random and graded for £70 found 17.4% too kind, give or take 2.3 points: a range that contains the truth, which the 8,193 free labels missed by a wide margin. The sample held 127 listings from the band that never sells, 38 of them graded too kindly. That is enough to see that something is badly wrong there, and too few to train on. So the useful order is to sample at random first, find the band where the news is bad, and then spend most of the next £70 there, keeping a note of the chance each listing had of being chosen.

Here are earlier decisions that hide rows in other trades. In each case the missing rows are the ones you will be asked about next.

| Data you have | The decision before it | Rows that are missing |
| --- | --- | --- |
| Exam results | Who was entered for the exam | Pupils whose teachers advised them not to sit it |
| Repairs to lifts | Who bothered to report a fault | Lifts in buildings where nobody answers the phone |
| Reviews of a restaurant | Who felt strongly enough to write | Everyone who found it fine |
| Lengths of hospital stay | Who has already left | The patients still in bed, whose stays are the long ones |

## Writing a labelling guide

Experts disagree more often than people expect, and most disagreement comes from the instructions, not the experts. A good labelling guide is short, concrete and full of real examples. For the clothes, it might say:

| Grade | Definition | Borderline example and ruling |
| --- | --- | --- |
| New | Unworn, with original tags or packaging | Tags removed but no sign of wear: *good*, because tags are the evidence |
| Good | Used, with no visible faults at arm's length | Slight pilling under the arms only: *good* |
| Worn | Visible pilling, fading or stretching, but nothing broken | Faded compared with the inside seam: *worn* |
| Damaged | Any hole, tear, broken fastening, or stain larger than a coin | A large stain that may wash out: *damaged*, because we grade what is shown |

Four habits make guides work. Give every grade a picture that is clearly in it and one that is only just in it. Add an "unsure" answer, so that people do not guess and hide the uncertainty. Number the versions of the guide and record which version each label was made under, because a change to the guide changes the labels. And write the borderline rulings from real disagreements, not imagined ones, which is what the next section is about.

### How a page of the guide grows

A guide is written by arguing. Three people sat down with forty photos and the first draft, and this is the part of the afternoon that produced the ruling on seams. The conversation is invented.

"Fourteen," says Nadia. "Dark jeans, paler at the knees. I said *worn*."

"They're made like that," says Piet. "Look at the label, it's a factory wash. *Good*."

"So how would anybody tell from a photo?"

"The inside of the hem. If it's sold faded, it's faded inside as well."

"Only one seller in ten photographs a hem."

"Then what do we want from the other nine? A guess?"

They tried three rulings on all forty photos before choosing. *Any fading is worn* was easy to follow and wrong about new jeans. *Judge by the hem* was right and usually impossible. The one they kept says: compare with the inside seam where it can be seen; otherwise call even, symmetrical fading *good* and patches at the elbows, seat or one knee *worn*; if neither fits, choose "unsure". It is longer than anyone wanted. It also names what to look at, says what to do when that is missing, and leaves a way out. Those are the parts to check in any ruling. "Use your judgement" has none of them.

### How many answers to offer

*Good* and *worn* cause most of the arguments, as the next section will show with numbers. Why not merge them and be done? With three grades instead of four, the same two graders would agree on 91% of items instead of 81%, and nobody would have learned anything. The arguments did not end. They were moved to a place where the data cannot show them, and the buyer who receives a faded shirt still sends it back.

Choose the answers from the decisions. If two grades lead to the same action, merge them. If one grade leads to two actions, split it, however much the graders grumble. *Damaged* covers a missing button, which a buyer may accept at a lower price, and a torn sleeve, which no price will sell; the marketplace treats them differently, so the guide should too.

Two more answers belong on nearly every list. "Unsure" has been mentioned. "None of these" is for the item that the list forgot, and it needs a companion: a text field, read weekly. When one kind of thing reaches a few in a hundred of the "none of these" pile, it has earned an answer of its own. Give each answer a permanent code that is never reused, and let the wording change around it, so that renaming *worn* to *well loved* next spring does not break three years of labels.

### Ask what can be seen, not what it means

There is a deeper choice behind the table. *Damaged* is a verdict. It mixes what the grader sees with a policy, that a stain counts once it is larger than a coin. When the policy changes, every verdict made under the old one is out of date, and nobody can say which.

The alternative is to ask for the facts and let a few lines of code reach the verdict.

### Python
```python
def grade_from_facts(facts, coin_mm=25):
    """The grade under the guide, from what a grader could see.

    facts has tags, broken, pilling, fading and stretched (True or False), pilling_place
    ("arms only" or "elsewhere") and stain_mm, the widest stain, 0 if there is none."""
    if facts["broken"] or facts["stain_mm"] > coin_mm:
        return "damaged"
    pilled = facts["pilling"] and facts["pilling_place"] != "arms only"
    if pilled or facts["fading"] or facts["stretched"]:
        return "worn"
    return "new" if facts["tags"] else "good"
```

Suppose the marketplace learns that buyers rarely mind a stain smaller than 40 millimetres, and changes the rule. With verdicts, the 6,000 items of its careful set must be graded again. At two gradings each and 20 seconds a grading, that is 67 hours. With facts, it is `grade_from_facts(facts, coin_mm=40)` over a table, and the old grades can still be produced for comparison. A model can also be trained on the facts, so that it says "stain, about 30 mm" and the policy stays in one place where the people responsible for it can read it.

Facts also help people agree. "Is there a hole?" has fewer borders than "is this damaged?", and a disagreement about a single fact points straight at the line of the guide that needs work.

The price is time and rigidity. Seven questions take about 35 seconds where one verdict takes 20. A form also catches only what it asks about, and the first smell of smoke, dog hair or a home-made repair has nowhere to go. So keep a free-text field called "anything else", read it every week, and promote whatever keeps turning up. Ask for the overall grade as well, on a tenth of the items. Where the grader's verdict and the computed one differ, either the grader slipped or the policy has forgotten something, and it is the second that you are looking for.

Not everything can be taken apart like this. "Is this photo flattering?" or "does the apology sound sincere?" have no smaller facts underneath. There, a comparison is easier than a grade: show two photos and ask which is better. People who cannot agree whether something deserves a 6 or a 7 usually agree on which of two is ahead.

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
<p align="center">Figure 2: Labelling is a loop. Measure agreement on a small batch, fix the guide where people disagree, and only then label at scale.</p>

### What agreement says about one person

It is easy to read "they agree on 81%" as "a grader is right 81% of the time". The truth is usually kinder. If each is right with probability $a$, and their mistakes rarely coincide, they agree when both are right, so agreement is about $a^2$. For 0.81 that gives $a = 0.9$.

Three practical figures follow. A model that is always right would score about 90% when marked against one of these graders. Marked against the majority of three such graders it would score about 97%, because the majority is wrong only when two of them slip on the same item: $3 \times 0.9 \times 0.1^2 + 0.1^3 = 0.028$. And a model reported at 94% against a single grader's labels has not beaten the humans. It has learned that grader's habits, or seen the test set.

### When kappa and agreement disagree

Two pairs of graders both agree on 90 of 100 items.

The first pair answers "is this counterfeit?". Both say *genuine* to the same 90. On the other 10 they split, 5 each way, so each person calls 5 items counterfeit, and never the same ones. Chance agreement is $(95 \times 95 + 5 \times 5) / 10{,}000 = 0.905$, higher than what they achieved, so $\kappa \approx -0.05$. They agree on nothing that matters.

The second pair answers "does the item fit as the size says?", where answers are split evenly. They agree on 45 yeses and 45 noes and split on 10. Chance agreement is 0.5 and $\kappa = 0.8$.

Same 90%, opposite conclusions. When one answer is rare, look at agreement *on the rare answer*, which kappa summarises and plain agreement hides.

### Grades have an order

Kappa treats every disagreement alike. Calling a good jacket *worn* counts as much as calling it *damaged*, although one is a shrug and the other a refund. When labels have an order, charge a miss by its distance.

### Python
```python
def weighted_kappa(first, second, order, power=2):
    """Agreement on ordered labels: a miss by one step costs less than a miss by three.
    power=1 charges by the step, power=2 by the square of the steps."""
    place = {label: i for i, label in enumerate(order)}
    a, b = [place[x] for x in first], [place[x] for x in second]
    seen = sum(abs(x - y) ** power for x, y in zip(a, b)) / len(a)
    ones, twos = Counter(a), Counter(b)
    expected = sum(m * n * abs(x - y) ** power
                   for x, m in ones.items() for y, n in twos.items()) / len(a) ** 2
    return 1 - seen / expected if expected else 1.0
```

It compares the average charge with the charge that two people with the same habits would run up by chance. For the table above, plain kappa is 0.73, charging by the step gives 0.81 and charging by the square gives 0.88. Nothing about the graders changed between those three numbers. Thirty-six of their 38 disagreements were with a neighbouring grade, and each version forgives that a little more. So a report that says "agreement of 0.88" without naming the version says very little, and comparing one team's squared version with another's plain one says nothing at all.

Which should you use? The one that charges what the mistake costs you. The marketplace shows a grade beside the seller's and sends *large* gaps to a person, so a miss of one step is cheap, and the squared version fits. If the grade set the price automatically, the step from *good* to *worn* might cost as much as any other, and plain kappa would be the honest one.

### How far to trust one round

Kappa from 200 items is an estimate, and it wobbles like any other. To see by how much, pretend that the 200 pairs in the table are the whole truth about these two graders, and draw rounds of different sizes from them.

### Python
```python
def kappa_range(pairs, items, trials=2000, seed=3):
    """Middle 95% of kappa when `items` pairs are drawn at random from `pairs`."""
    rng = random.Random(seed)
    draws = sorted(kappa(*zip(*rng.choices(pairs, k=items))) for _ in range(trials))
    return draws[int(0.025 * trials)], draws[int(0.975 * trials)]
```

![Five horizontal bars on a scale of kappa from 0.5 to 0.9, for rounds of 50, 100, 200, 400 and 800 items. They shrink from 0.57 to 0.88 at 50 items to 0.70 to 0.77 at 800. A vertical line marks 0.73.](02-kappa-range.svg)
<p align="center">Figure 3: The same two graders, measured with rounds of different sizes. Each bar holds the middle 95% of the kappas they would get.</p>

A round of 50 items can put these two anywhere from 0.57 to 0.88: from a team in trouble to a team ready to start. Even at 200 the range is 0.66 to 0.81. The case to worry about is the second round, after the guide has been improved. If the improvement did nothing whatever, kappa would still come out at least five points higher about one time in five. A rise from 0.73 to 0.78 is therefore weak evidence that the new wording helped.

There is a cheaper witness than more items. The disagreements had a pattern, 20 of them on one boundary, and the rewrite was aimed at that boundary. If the new round has 6 disagreements between *good* and *worn* and the other cells are much as before, the change worked, whatever kappa says. Predict which cell should shrink before you count.

### More than two people

At scale, not everybody grades everything. Five graders may share the work so that each item is seen by three of them, a different three each time. Kappa needs one pair and complete lists. *Krippendorff's alpha* asks the same question of any number of people with any gaps: of all the pairs of labels given to the same item, how many clash, compared with pairs drawn from the whole pile at random?

### Python
```python
def alpha(units):
    """Krippendorff's alpha for unordered labels. Each unit is the list of labels it got,
    from any number of people; units with fewer than two labels are ignored."""
    units = [u for u in units if len(u) > 1]
    totals = Counter(label for u in units for label in u)
    n = sum(totals.values())
    clash = 0.0
    for u in units:
        same = sum(c * (c - 1) for c in Counter(u).values())
        clash += (len(u) * (len(u) - 1) - same) / (len(u) - 1)
    by_chance = (n * n - sum(c * c for c in totals.values())) / (n - 1)
    return 1 - clash / by_chance if by_chance else 1.0
```

For one item with labels *good*, *good* and *worn*, there are six ordered pairs, of which four clash, and dividing by 2, one less than the number of labels, gives the item a weight equal to its three labels. An item that nobody disputed adds nothing to `clash`. For the two graders above, alpha is 0.73, the same as kappa to two places, as it should be when there are two people, complete data and similar habits.

One number for a team hides who is pulling it down. Once alpha says there is a problem, compute kappa for each pair of graders on the items they share. If one name appears in every low pair, talk to that person. If all the pairs are middling, talk about the guide.

### When the label is a number

One of the facts in the guide is a width: how wide is the stain, in millimetres? Two people will hardly ever write the same number, so counting matches is useless. Two different things can be wrong with a reading, and they need different cures. One grader may read *wider than the other on average*, a bias. And each reading wobbles, a noise. The differences between their paired readings show both.

```text
stain            1    2    3    4    5    6
Asha, mm        12   31   18   25    9   40
Cleo, mm        17   33   20   32   10   46
Cleo - Asha      5    2    2    7    1    6     average 3.8, spread 2.5
```

### Python
```python
def compare_readings(first, second):
    """(bias, noise) from paired readings: how much more the second person reads on average,
    and the typical wobble of a single reading, if both wobble alike."""
    gaps = [b - a for a, b in zip(first, second)]
    bias = sum(gaps) / len(gaps)
    spread = math.sqrt(sum((g - bias) ** 2 for g in gaps) / (len(gaps) - 1))
    return bias, spread / math.sqrt(2)
```

The division by $\sqrt{2}$ is there because a difference carries the wobble of two readings. For the six stains it gives a bias of 3.8 mm and a noise of 1.8 mm. Bias can be removed once it is known: agree on where the edge of a stain is, or subtract. Noise cannot be subtracted, but it shrinks when readings are averaged, to $1/\sqrt{2}$ of its size for two people and to half for four.

The noise also tells you how to read a model's error. Say that single readings wobble by 4 mm and a model's typical error, measured against single readings, is 5 mm. Independent errors add up in squares, so the model's own share is $\sqrt{5^2 - 4^2} = 3$ mm. The model is closer to the true width than the person it was marked against. Without that subtraction, a team might spend months trying to bring 5 down to 4, a figure that even perfection could not beat.

If the wobble grows with the size of the thing, as it does for widths, prices and durations, compare the logarithms instead. "Within 10%" then means the same for a pinprick and for a spilt glass of wine.

## Settling disagreements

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

Two graders and a third only when they differ is usually the best use of money. On the 6,000 careful items it costs 12,000 gradings plus 1,140 more for the 19% in dispute, instead of 18,000. It has one weakness: the third person must not know that they are the third. Someone who is told "these two disagree" stops grading the jacket and starts judging the colleagues.

### Checking the graders

To check the graders themselves, mix in *gold items*, whose grade an expert has already settled, without saying which they are. A grader who agrees with the gold grade on 95 of 100 is doing well. One who agrees on 70 needs a conversation, and their past labels may need a second look.

How many gold items does a fair verdict need? Say the pass mark is 90%. The chance that somebody passes depends on their true accuracy and on how many items you ask.

### Python
```python
def chance_of_at_least(k, n, p):
    """Chance of k or more successes in n independent tries that each succeed with chance p."""
    return 1 - sum(math.comb(n, i) * p ** i * (1 - p) ** (n - i) for i in range(k))
```

| True accuracy | Passes 18 of 20 | Passes 36 of 40 | Passes 90 of 100 |
| --- | --- | --- | --- |
| 95% | 93% | 95% | 99% |
| 90% | 68% | 63% | 58% |
| 85% | 40% | 26% | 10% |
| 80% | 21% | 8% | 1% |

With 20 items, two in five of the graders who are clearly below the mark, at 85%, get through, and one excellent grader in thirteen is failed. With 100 the test does its job, at 33 minutes of a person's time. So do not hold an examination. Put two gold items in every batch of 40 and look at the running total after a few weeks. It costs 5% of the work, it catches people whose attention fades as well as people who never understood, and nobody has a bad morning because of 20 photos.

Replace the gold items regularly. A grader who has met the same torn yellow raincoat four times knows what the raincoat is for.

## Who is right when nobody knows?

Gold items need an expert. There is a surprising amount to be learned without one.

Three people answer the same yes-or-no question about many items: is it damaged? Nobody knows the truth. All you have is how often each pair agrees: Asha and Ben on 82% of items, Asha and Cleo on 74%, Ben and Cleo on 74%. How accurate is each of them?

It looks unanswerable, and it is a few lines of algebra. Score an answer +1 for yes and −1 for no, and the truth in the same way. If a person is right with probability $a$, the average of answer times truth is $a - (1 - a) = 2a - 1$; call it their *edge*. When two people's mistakes have nothing to do with each other, the average of one's answer times the other's is the product of their edges, and it is also twice their agreement minus one. So the three agreements give three products:

$$e_A e_B = 0.64, \qquad e_A e_C = 0.48, \qquad e_B e_C = 0.48$$

Multiply the first two and divide by the third: $e_A^2 = 0.64 \times 0.48 / 0.48 = 0.64$, so Asha's edge is 0.8 and she is right 90% of the time. Ben comes out at 90% as well, and Cleo at 80%.

### Python
```python
def accuracy_from_agreement(ab, ac, bc):
    """How often each of three people is right on a yes-or-no question, from how often
    each pair agrees. Needs independent mistakes, equally likely on yes and on no, and
    people who are right more often than not."""
    x, y, z = 2 * ab - 1, 2 * ac - 1, 2 * bc - 1
    return tuple((1 + math.sqrt(edge)) / 2 for edge in (x * y / z, x * z / y, y * z / x))
```

The principle carries over to the real problem, where there are four grades, people have habits instead of a single accuracy, and each item is seen by a different three. A method published by Dawid and Skene in 1979 for reconciling doctors' records takes two guesses in turn until they stop changing.

1. Given a belief about each item's true grade, estimate each person's habits: of the items that are probably *worn*, how often did Dev say *good*?
2. Given everybody's habits, update the belief about each item: Dev says *good* about nearly half of the worn items, so his *good* says little, while Cleo hardly ever does, so hers says a lot.

The first belief is simply the share of the votes each grade received.

### Python
```python
def dawid_skene(votes, labels, rounds=50):
    """Beliefs about the true labels and the habits of the people, from votes alone.

    votes is a list of {person: label}. Returns (belief, habit, share):
    belief[i][label], habit[person][true label][answer] and share[label]."""
    people = sorted({p for v in votes for p in v})
    belief = [{t: sum(a == t for a in v.values()) / len(v) for t in labels} for v in votes]
    for _ in range(rounds):
        share = {t: sum(b[t] for b in belief) / len(belief) for t in labels}
        habit = {p: {t: {a: 0.01 for a in labels} for t in labels} for p in people}
        for v, b in zip(votes, belief):
            for p, answer in v.items():
                for t in labels:
                    habit[p][t][answer] += b[t]
        for p in people:
            for t in labels:
                total = sum(habit[p][t].values())
                habit[p][t] = {a: c / total for a, c in habit[p][t].items()}
        belief = []
        for v in votes:
            odds = {t: share[t] * math.prod(habit[p][t][a] for p, a in v.items())
                    for t in labels}
            total = sum(odds.values())
            belief.append({t: o / total for t, o in odds.items()})
    return belief, habit, share
```

The 0.01 that every count starts with keeps a habit from being exactly zero. Without it, one slip by a person who had never made that slip before would rule out the true grade for ever.

Try it on people whose habits we know, because we invented them. Asha and Ben are careful. Cleo is strict and calls many good items worn. Dev is kind. Eli is in a hurry and says *good* when in doubt.

### Python
```python
GRADES = ["new", "good", "worn", "damaged"]
SHARES = [0.16, 0.39, 0.29, 0.16]
HABITS = {   # for each true grade in turn, the chance of each answer
    "Asha": [[.90, .10, 0, 0], [.04, .88, .08, 0], [0, .08, .88, .04], [0, .02, .06, .92]],
    "Ben": [[.88, .12, 0, 0], [.05, .85, .10, 0], [0, .10, .85, .05], [0, .02, .08, .90]],
    "Cleo": [[.80, .20, 0, 0], [.02, .60, .38, 0], [0, .02, .86, .12], [0, 0, .05, .95]],
    "Dev": [[.92, .08, 0, 0], [.12, .84, .04, 0], [.02, .45, .51, .02], [0, .10, .22, .68]],
    "Eli": [[.50, .44, .04, .02], [.06, .80, .12, .02], [.04, .48, .42, .06], [.03, .32, .15, .50]],
}


def make_votes(items, habits, labels, shares, per_item=3, fooled=0.0, seed=4):
    """Made-up votes: (truth, votes). Each item is seen by `per_item` people at random.
    A share `fooled` of the items with the third label look like the second to everybody."""
    rng = random.Random(seed)
    truth, votes = [], []
    for _ in range(items):
        t = rng.choices(range(len(labels)), shares)[0]
        looks = 1 if t == 2 and rng.random() < fooled else t
        people = rng.sample(sorted(habits), per_item)
        truth.append(labels[t])
        votes.append({p: rng.choices(labels, habits[p][looks])[0] for p in people})
    return truth, votes
```

`make_votes(2000, HABITS, GRADES, SHARES)` gives 6,000 gradings of 2,000 items. As a team these five are poor: alpha is 0.43. `settle` returns the right grade for 1,717 items and the wrong one for 173, and sends 110 to an expert. Taking the likeliest grade from `dawid_skene` is right on 1,822, without asking anyone.

The habits are the bigger prize. This is what it learned about each person from the votes alone, beside the truth.

| | Share right, estimated | Share right, true | Calls good items worn | Calls worn items good |
| --- | --- | --- | --- | --- |
| Asha | 0.89 | 0.90 | 5% | 11% |
| Ben | 0.85 | 0.85 | 10% | 13% |
| Cleo | 0.76 | 0.76 | 36% | 3% |
| Dev | 0.72 | 0.72 | 5% | 46% |
| Eli | 0.56 | 0.58 | 12% | 52% |

![Three grids of four by four squares, one each for Asha, Cleo and Dev, with the true grade down the side and the answer along the top. Darker squares are more frequent. Asha's dark squares follow the diagonal. Cleo's row for good spills into worn. Dev's row for worn spills into good.](02-habits.svg)
<p align="center">Figure 4: Habits recovered from the votes alone. Cleo and Dev are wrong about equally often, in opposite directions.</p>

Cleo and Dev have nearly the same score, and a dashboard with one number per grader would send them the same email. They need different conversations: one has set the border of *worn* too low and the other too high. Better still, sit them next to each other with twenty of the items they split.

The belief also says how sure the method is. It was at least 90% sure of 1,466 items, and right on 97% of them. On the other 534 it was right on 75%. That is where the expert's time belongs, and it is a better list than the 110 three-way splits.

### What no vote can reveal

Now change one thing. A quarter of the worn items have a fault that hardly shows in photos, and everybody who looks at one sees a good item. That is `fooled=0.25`.

| | Alpha | Asha's estimated accuracy | Items it is at least 90% sure of | Right among those |
| --- | --- | --- | --- | --- |
| Independent mistakes | 0.43 | 0.89 | 1,466 | 97% |
| A mistake they all share | 0.43 | 0.89 | 1,477 | 91% |

Every number you can compute without the truth is the same. The number that matters has fallen by six points. The method, like kappa and like any vote, takes agreement for evidence, and people who were trained by the same guide on the same photos agree about their shared mistakes too. If the guide is wrong, perfect agreement means only that everyone is following it.

So a small amount of labelling by some other route stays necessary however cleverly you count votes: an expert with the garment in their hands, a buyer's complaint, a seam turned inside out. Two hundred items a quarter, handled and not photographed, would have found this fault in the first batch.

## What noisy labels do to your numbers

Label noise in the *test* set does quiet damage. Suppose a simplified test with two answers, damaged or not, and test labels that are wrong 8% of the time, at random. A model that is truly right 95% of the time is marked right when it and the label are both right, and also when both are wrong, because with two answers two wrong answers agree. Its measured accuracy is

$$0.95 \times 0.92 + 0.05 \times 0.08 = 0.878$$

A perfect model would measure only 0.92. A rival model that is truly 93% right would measure $0.93 \times 0.92 + 0.07 \times 0.08 = 0.861$. The real gap of 2 points shrinks to 1.7. On a test set of 500 items, the uncertainty in a measured accuracy near 0.88 is about $\sqrt{0.88 \times 0.12 / 500} \approx 1.5$ points, so the better model may not look better at all. This is why the careful set deserves more care than the rough one: a noisy training set costs a little accuracy, but a noisy test set hides what you have.

Careful labels are cheaper than they feel. Grading 6,000 items twice at 20 seconds each takes about 67 hours, and a third grader on the 19% that disagree adds about 6 more. That is a few weeks of part-time work, less than the cost of an engineer chasing a difference that the test set cannot show.

"A little accuracy" is a claim about training, and it deserves a test, because it is true of one kind of noise and false of another.

### Python
```python
def make_garments(n, seed=2):
    """Made-up garments as (measurements, damaged). Ten numbers stand for what a photo
    shows. The first three, spots, frayed edges and fading, matter; the last is shine."""
    rng = random.Random(seed)
    rows = []
    for _ in range(n):
        x = [rng.gauss(0, 1) for _ in range(10)]
        odds = 2.0 * x[0] + 1.6 * x[1] + 0.8 * x[2] - 3.0
        rows.append((x, int(rng.random() < 1 / (1 + math.exp(-odds)))))
    return rows


def chance(model, x):
    """The model's probability for one row. The last number in `model` is the intercept."""
    odds = sum(w * v for w, v in zip(model, x)) + model[-1]
    return 1 / (1 + math.exp(-max(-30.0, min(30.0, odds))))


def fit_logistic(rows, labels, ridge=1.0, rounds=8):
    """Logistic regression by Newton's method. A label may be any share from 0 to 1."""
    d = len(rows[0]) + 1
    model = [0.0] * d
    for _ in range(rounds):
        slope = [-ridge * w for w in model[:-1]] + [0.0]
        bend = [[ridge if i == j < d - 1 else 0.0 for j in range(d)] for i in range(d)]
        for x, y in zip(rows, labels):
            p = chance(model, x)
            full, gap, spread = [*x, 1.0], y - p, p * (1 - p)
            for i, v in enumerate(full):
                slope[i] += gap * v
                for j in range(i + 1):
                    bend[i][j] += spread * v * full[j]
        for i in range(d):
            for j in range(i):
                bend[j][i] = bend[i][j]
            bend[i][i] += 1e-9
        for i in range(d):                              # solve bend * step = slope
            for k in range(i + 1, d):
                share = bend[k][i] / bend[i][i]
                slope[k] -= share * slope[i]
                bend[k] = [a - share * b for a, b in zip(bend[k], bend[i])]
        step = [0.0] * d
        for i in reversed(range(d)):
            known = sum(bend[i][j] * step[j] for j in range(i + 1, d))
            step[i] = (slope[i] - known) / bend[i][i]
        model = [w + s for w, s in zip(model, step)]
    return model


def share_right(model, garments):
    """Share of garments for which the likelier answer is the true one."""
    return sum((chance(model, x) >= 0.5) == bool(y) for x, y in garments) / len(garments)
```

`fit_logistic` is the plainest useful classifier, written out so that nothing is hidden: at each round it measures the slope of the fit and how fast the slope is changing, and jumps to where the slope should be zero. Any library does the same faster. What matters here is that labels can be fractions, which a later section uses. About 17% of the garments are damaged, so a model that always answers "fine" is right 83% of the time, and knowing the exact formula behind the data would give 89%.

Now train on two kinds of bad labels, each wrong on one garment in ten.

- **Careless.** Every label is flipped with probability 0.1, whatever the garment.
- **Consistent.** Every shiny garment, one whose last number is above 1.15, is marked *damaged*. Satin catches the flash, and the grader has taken the glare for wear. Nothing else is ever wrong.

Each model is then judged on 10,000 garments with true labels. The figures are averages over ten made-up worlds.

| Training labels | True labels | Careless, 10% wrong | Consistent, 10% wrong |
| --- | --- | --- | --- |
| 250 | 88.5% | 87.6% | 80.5% |
| 500 | 89.0% | 88.2% | 80.8% |
| 1,000 | 89.3% | 88.7% | 80.8% |
| 2,000 | 89.3% | 88.9% | 81.0% |
| 4,000 | 89.4% | 89.1% | 80.8% |

![Three curves of accuracy against the number of training labels from 250 to 4,000. True labels start at 88.5 and level off near 89.4. Careless labels start at 87.6 and almost catch up. Consistent labels stay flat near 80.8, below a dashed line at 82.8 for always answering fine.](02-noise-kinds.svg)
<p align="center">Figure 5: Two kinds of label error, equally common. More data repairs one of them.</p>

Careless errors point in every direction and largely cancel. They cost about a point when labels are few and a third of a point by 4,000. Consistent errors are a lesson, taught perfectly. Four thousand of them leave the model where 500 did, and it is worse than a model that never looks at the photo. Ask of every cheap source not "how often is it wrong?" but "could I describe the items it gets wrong?" If you can, the model will learn that description.

### What a careless label is worth

Some arithmetic explains how many careless labels replace a true one. Suppose you compare two groups of garments that are damaged at rates $p$ and $q$. Flip each label with probability $e$ and the rates you see become $e + (1 - 2e)p$ and $e + (1 - 2e)q$. Their difference has shrunk by the factor $1 - 2e$, while the wobble of each rate has not shrunk at all. To see the smaller difference as clearly you need $1/(1 - 2e)^2$ times as many labels.

| Share wrong | 5% | 10% | 20% | 30% | 40% |
| --- | --- | --- | --- | --- | --- |
| Labels needed to replace one true label | 1.2 | 1.6 | 2.8 | 6.3 | 25 |

Treat it as a floor. In the table above, careless labels needed about three times as many rows, not 1.6, to match the true ones, because when damage is unusual, most of the "damaged" labels in the clear cases are flips. The last column of the arithmetic is the one to remember when somebody offers a source that is "right 60% of the time" for nothing. Twenty-five such labels may still be cheaper than one good one. Sixty per cent, though, is close enough to a coin that you should first check it is not simply consistent about something else.

### Once each, or three times?

A budget pays for a fixed number of gradings. Six thousand of them can cover 6,000 garments once, 2,000 three times with a majority vote, or 1,200 five times. For training, the experiment says that it hardly matters.

| 6,000 gradings, spent as | Graders wrong 10% | Wrong 20% | Wrong 30% |
| --- | --- | --- | --- |
| 6,000 garments, once | 88.8% | 88.3% | 87.9% |
| 2,000 garments, three times | 88.9% | 88.7% | 88.2% |
| 1,200 garments, five times | 88.9% | 88.8% | 88.0% |

With a tenth of the budget, 600 gradings, spreading them wins by up to a point: at 30% wrong, 600 garments once give 84.6% and 200 three times 83.5%. Researchers have found cases on both sides, and the balance moves with the price of a new item, the difficulty of the pattern and the quality of the people. If new items are free, as listings are, start with one grading each.

Testing is different, and not in the way most people expect. If the question is only *which of two models is better*, and the errors are careless, many single gradings beat fewer careful ones: at 10% wrong, the gap between two models shrinks to 80% of its size with single gradings and to 94% with three, but three times as many garments cut the wobble by $\sqrt{3}$, and $0.8 \times 1.73$ is more than 0.94. If the question is *how good is this model*, extra garments do not help. Marked against single gradings, the best possible model here measures 81% on any number of them, and no reader of the report will know that it is really 89%. Levels go to directors and into contracts, and graders' errors are rarely careless. That is why the careful set is graded twice.

## Counting with an unreliable counter

Sometimes nobody needs a decision about each garment. The question is a number: what share of the listings on the site are damaged? Two cheap repairs let an unreliable labeller answer it.

**First repair: undo the known errors.** An older classifier flags 12.6% of 50,000 listings. On items with careful labels it has caught 53.5% of the damaged ones and flagged 3.7% of the fine ones. If the true share is $s$, the share flagged should be $0.535 s + 0.037 (1 - s)$. Solve for $s$:

$$s = \frac{0.126 - 0.037}{0.535 - 0.037} = 0.179$$

### Python
```python
def true_share(flagged, catches, false_alarms):
    """The real share of damaged items, from the share an imperfect labeller flags."""
    return (flagged - false_alarms) / (catches - false_alarms)
```

Epidemiologists use the same correction, published by Rogan and Gladen in 1978, to turn the results of an imperfect screening test into the share of people who are ill. The classifier underestimates by a third, since it misses more than it invents, and the corrected figure matches the truth here, 17.9%. The method is only as good as its two error rates. Measured on 600 careful labels, they are uncertain enough that the corrected share has a typical error of 2.3 points, against 1.5 for simply counting damaged items among the 600 and ignoring the classifier altogether. Use this repair when the error rates are already well known from elsewhere, and have not changed since.

**Second repair: let a few checks correct many guesses.** Take the classifier's *probability* for every listing and average it: 25.3%. That is far too high, because it was trained on careless labels. Now grade 600 random listings by hand and look at the gap between truth and guess on those. The average gap says how much to add to the total.

### Python
```python
def share_with_help(guesses, checked):
    """(estimate, low, high) of a true share. guesses holds the model's number for every
    row; checked holds (guess, truth) for a random few of them."""
    gaps = [truth - guess for guess, truth in checked]
    fix = sum(gaps) / len(gaps)
    variance = sum((g - fix) ** 2 for g in gaps) / (len(gaps) - 1)
    wobble = 1.96 * math.sqrt(variance / len(gaps))
    estimate = sum(guesses) / len(guesses) + fix
    return estimate, estimate - wobble, estimate + wobble
```

| Method, with 600 hand labels | Estimate | Range |
| --- | --- | --- |
| Hand labels alone | 17.0% | 14.0% to 20.0% |
| 50,000 guesses, corrected by the 600 | 18.0% | 15.6% to 20.4% |
| Truth | 17.9% | |

The range narrows from 3.0 points either side to 2.4. To get that from hand labels alone would take about 980 of them, so the classifier was worth 380 gradings, although its own answer was wrong by seven points. The reason is that hand labels alone must estimate the whole share, while here they estimate only the classifier's average mistake, and mistakes vary less from item to item than the truth does. Over 1,000 repetitions, the stated ranges held the truth about 95% of the time.

Survey statisticians have long corrected a cheap measurement on everybody with a dear one on a sample. A 2023 paper by Angelopoulos and colleagues, on *prediction-powered inference*, extends the idea to averages, medians and regression coefficients, with any model supplying the guesses. Its appeal is that nothing has to be assumed about the model. A biased one is corrected. A bad one brings no gain, and a dreadful one widens the range beyond what the hand labels would have given alone, but the range says so. The single condition is that the checked rows are a *random* sample of the rows being counted. Six hundred convenient rows would correct the wrong mistake.

Use this whenever a large language model, a supplier's tool or last year's classifier has labelled everything and somebody wants a total for a report. The total alone is a statement about the labeller. The total with 600 checks is a statement about the clothes.

## Rules that write labels

Hand labels are slow, and people who know a trade can often write down *how* they would label. Sellers mention faults. Damaged things are sold cheaply. Each remark can become a small function that labels the rows it understands and stays silent about the rest.

### Python
```python
def make_listings(n, seed=11):
    """Made-up sold listings: photo measurements, a description, the price against the
    usual one, whether the buyer sent it back as not as described, and the truth."""
    rng = random.Random(seed)
    listings = []
    for x, damaged in make_garments(n, seed):
        text = rng.choice(["Navy wool jumper", "Linen shirt", "Denim jacket", "Corduroy trousers"])
        roll = rng.random()
        if damaged and roll < 0.45:
            text += rng.choice([", small hole near the hem", ", stain on one cuff", ", tear in the lining"])
        elif roll < (0.55 if damaged else 0.35):
            text += rng.choice([", no holes or stains", ", perfect condition", ", never worn"])
        elif not damaged and roll < 0.38:
            text += rng.choice([", pattern of holes along the yoke", ", with tear-off tag"])
        price = max(0.05, rng.gauss(0.55 if damaged else 0.9, 0.22))
        returned = rng.random() < (0.36 if damaged else 0.07)
        listings.append({"x": x, "text": text, "price": price, "returned": returned, "damaged": damaged})
    return listings


def names_a_fault(row):
    return 1 if any(w in row["text"] for w in ("hole", "stain", "tear")) else None


def names_a_fault_2(row):
    return None if "no holes" in row["text"] else names_a_fault(row)


def says_perfect(row):
    return 0 if any(w in row["text"] for w in ("no holes", "perfect", "never worn")) else None


def very_cheap(row):
    return 1 if row["price"] < 0.45 else None


def dear(row):
    return 0 if row["price"] > 1.0 else None


def sent_back(row):
    return 1 if row["returned"] else None


def rule_odds(rows, rules):
    """For each rule: (rows it speaks on, share of those it gets right, its odds).

    The odds say how many times more often it speaks on a damaged item than on a fine one."""
    damaged = [r for r in rows if r["damaged"]]
    fine = [r for r in rows if not r["damaged"]]
    report = {}
    for rule in rules:
        spoken = [r for r in rows if rule(r) is not None]
        right = sum(rule(r) == r["damaged"] for r in spoken)
        on_damaged = sum(rule(r) is not None for r in damaged) + 0.5
        on_fine = sum(rule(r) is not None for r in fine) + 0.5
        report[rule.__name__] = (len(spoken), right / len(spoken) if spoken else None,
                                 (on_damaged / (len(damaged) + 1)) / (on_fine / (len(fine) + 1)))
    return report
```

On 20,000 listings, with the truth to compare:

| Rule | Speaks on | Right | Odds |
| --- | --- | --- | --- |
| `names_a_fault` | 21% | 42% | 3.4 |
| `names_a_fault_2` | 10% | 77% | 15.5 |
| `very_cheap` | 7% | 79% | 18.1 |
| `sent_back` | 12% | 52% | 5.2 |
| `says_perfect` | 31% | 94% | 0.31 |
| `dear` | 28% | 99% | 0.06 |

The first row is a warning about writing rules at a desk. Twenty of the listings it had labelled *damaged*, read aloud, were enough to find "no holes or stains", and one line repaired it. (The pattern of holes along the yoke, a kind of embroidery, is still in there.) Treat a rule like any other code. Give it a version, read twenty rows it fires on and twenty it nearly did, and keep the wrong ones as tests.

`sent_back` is right only half the time and is still strong evidence. A buyer returns a damaged item about five times as often as a fine one, so a return moves the odds from about 1 in 5 to about even. Judge a rule by how much it moves the odds, not by how often it is right. By that measure the most powerful rule in the table is the dull one at the bottom: a high price divides the odds of damage by 16.

### Python
```python
RULES = [names_a_fault_2, says_perfect, very_cheap, dear, sent_back]


def combined_chance(row, rules, report, base):
    """Chance of damage from every rule that speaks, starting from the usual share `base`."""
    odds = base / (1 - base)
    for rule in rules:
        if rule(row) is not None:
            odds *= report[rule.__name__][2]
    return odds / (1 + odds)
```

Multiplying the odds assumes that the rules are independent for a given kind of item. Two rules that read the same word are not, and would count one clue twice; keep the better one. The odds here were estimated from 400 hand-labelled listings. Without any, the agreements between rules can stand in for the truth, by the reasoning of the previous sections. That approach is known as *data programming*, from a 2016 paper by Ratner and colleagues, and there are open-source tools for it. I would still pay for the 400.

At least one rule speaks on 66% of the listings, and rules contradict each other on 6%. Letting them vote, with silence and ties counted as *fine*, is right 90.1% of the time; combining their odds, 90.4%. The difference is small because clashes are few. What the odds add is a probability for every listing, so that one lukewarm clue and three strong ones no longer look the same.

### Learn from rules, set the scale by hand

What are the 20,000 rule-made probabilities good for? They cover sold listings that already have a price, a description and sometimes a return. The marketplace needs a grade at the moment the photos arrive. So use them as labels: train the *photo* model on them, and it can then judge items on which every rule is silent.

The first attempt is a disappointment. Trained on the rule probabilities of 8,000 listings, the photo model is right 85% of the time. Trained on 400 true labels alone, it reaches 88.6%.

The weights explain it. The formula that made the data gives 2.0, 1.6 and 0.8 to the three measurements that matter. The rule-trained model learned roughly 0.5, 0.4 and 0.2: the same *proportions*, all four times too small, because the rules are unsure of most items and the model has learned to be as timid as its teachers. It ranks garments almost perfectly and hardly ever dares to say *damaged*. The cure is to keep its ranking and use the hand labels for the one thing it lacks, the scale. Fit a second logistic regression with a single input, the first model's log-odds, on the 400.

| Hand labels | Rules only | Hand labels only | Rules, rescaled by the hand labels |
| --- | --- | --- | --- |
| 100 | 84.8% | 86.7% | 87.9% |
| 200 | 84.8% | 87.9% | 88.7% |
| 400 | 84.7% | 88.6% | 88.9% |
| 1,000 | 84.7% | 88.9% | 89.0% |

A hundred hand labels with the rules behind them do as well as 200 without. The advantage fades as hand labels grow, and with only ten measurements they grow into the job quickly; with the thousands of inputs of a real photo model, the crossing point is much further to the right. That suggests how to divide the work. Rules are good at teaching which way each input points, over many examples. Careful labels are good at saying how much and how often, which takes few. The mistakes to watch for are the consistent ones from the previous section, for a rule is nothing but consistent.

## Which item should be labelled next?

Labels need not be chosen at random. Once a first model exists, it can say which items it is unsure of, and those have the most to teach.

### Python
```python
def grow_labels(pool, choose, start=50, step=50, rounds=9, seed=0):
    """Label a random `start`, then `step` more per round, chosen by choose(chance, rng).

    pool holds (measurements, label). Returns ([(labels so far, model)], positions used);
    the highest value of `choose` is labelled first."""
    rng = random.Random(seed)
    left = list(range(len(pool)))
    rng.shuffle(left)
    used, left, history = left[:start], left[start:], []
    for _ in range(rounds + 1):
        model = fit_logistic([pool[i][0] for i in used], [pool[i][1] for i in used])
        history.append((len(used), model))
        left.sort(key=lambda i: -choose(chance(model, pool[i][0]), rng))
        used, left = used + left[:step], left[step:]
    return history, used


def at_random(p, rng):
    return rng.random()


def least_sure(p, rng):
    return -abs(p - 0.5)
```

![Two curves of accuracy against labels from 50 to 500. Both start at 85.3. The curve for the least sure items stays above the other all the way and reaches 88.7 per cent at 300 labels, which random choice reaches only at 500.](02-next-label.svg)
<p align="center">Figure 6: The same number of labels, chosen two ways from a pool of 4,000 garments. Averages over eight worlds.</p>

Choosing the least sure item first, called *uncertainty sampling*, reaches with 300 labels what random choice reaches with 500. For a budget of 7 pence a label that is a modest saving; for a radiologist's time it is the difference between a project and no project.

It has a cost that is easy to miss. The labels it collects are the hard ones, so they describe a strange world. Of the 500 chosen this way, 45% are damaged, against 18% in the pool. The final model is right on 63% of the 450 chosen items and on 89% of all garments. Anyone who computes a share, a price list or an accuracy from that table will be wrong by a factor. So:

- keep a random sample, labelled at the same time and stored with a mark that says so, and measure on nothing else;
- write beside every label *why* the item was chosen, and by which model;
- give part of each batch to random items even for training, because the model is only unsure about things it half knows. A kind of damage it has never seen gets a confident "fine".

The last point is the serious one. Suppose that burn marks are rare and the first 50 labels contain none. The model scores a burnt sleeve as fine, with confidence, and will never ask about it. Uncertainty sampling sharpens a border that has already been drawn. Finding a country that is missing from the map needs random sampling, a rule written by somebody who has seen a burn, or a buyer's angry message.

It also matters less than it used to when labels come in batches. Fifty nearly identical black jumpers may all be the least sure at once, and labelling the first teaches most of what the fiftieth would. Group near-copies, as a later section does, and take one from each group.

## Examples you make yourself

When labels are scarce, it is tempting to manufacture them: mirror the photo, make it darker, crop it a little, and keep the label. This is called *augmentation*, and what it really does is state a belief. A mirrored copy marked *worn* says to the model: the direction in which a coat is facing has nothing to do with its condition.

In the made-up garments the same idea is easy to test. Only the first three of the ten measurements matter. A person who knows that can say so by copying each labelled garment ten times and drawing the irrelevant measurements again at random in every copy.

### Python
```python
def redraw(garments, places, copies=10, seed=1):
    """Each garment `copies` times, with the measurements at `places` drawn again at random."""
    rng = random.Random(seed)
    return [([rng.gauss(0, 1) if i in places else v for i, v in enumerate(x)], label)
            for x, label in garments for _ in range(copies)]
```

| Labelled garments | As they are | Ten copies, seven useless measurements redrawn | Ten copies, fading redrawn as well |
| --- | --- | --- | --- |
| 50 | 85.5% | 87.5% | 86.7% |
| 100 | 86.7% | 88.1% | 87.3% |
| 200 | 87.9% | 88.7% | 87.6% |
| 400 | 88.4% | 88.8% | 87.7% |

The third column uses `range(3, 10)` for `places` and the last `range(2, 10)`. The figures are averages over 30 worlds. With 100 labels, the true belief is worth more than another 100 labels, and it cost nothing. The gain shrinks as real labels accumulate and teach the same thing. The last column is what a *false* belief does. Redrawing the third measurement tells the model that fading is irrelevant, which it is not. With few labels the harm is hidden by the good done elsewhere. By 200 it has become a ceiling that no further labels will lift.

So go through the list of changes with somebody who grades, and ask of each: *would you still give the same answer?* For clothes, a mirror image is safe. So is a small change of brightness. A change of colour is not, because fading is a change of colour. Blurring is not, because pilling disappears. A crop is safe until it cuts off the corner with the hole, and then a perfect garment has been labelled *damaged*.

Three rules prevent the common accidents. Split first and copy afterwards, or a garment and its mirror image will sit on both sides of the test. Count originals, not copies: ten versions of 100 garments are 100 pieces of evidence. And never test on manufactured rows. Pasting painted holes onto photos of good jumpers may help a model to learn, but it can also teach it to find the edge of the paste, and only photos of real holes will tell you which.

## Look at it

Read a hundred examples yourself. You will find duplicates, empty fields, test accounts and labels that are simply wrong. No chart shows this as well as reading does.

Read them in three groups: a random hundred, the fifty the current model or rule gets most wrong, and twenty from each rare label. Keep a tally of what you find. If a quarter of the wrong cases are photos of the care tag rather than the garment, that is a finding no metric would give you.

A tally needs no plan. Start with a blank page, write a few words beside each odd item, and group the words afterwards. This is what an invented first hour at the marketplace produced, from 100 random listings.

| What was odd | Listings | What it led to |
| --- | --- | --- |
| Main photo shows a person wearing the item in a mirror | 23 | A face blurring step, and a guide rule for items that are partly hidden |
| Several garments sold as one lot | 9 | Out of scope: one grade cannot describe five shirts |
| The only photo is the care tag | 6 | A new answer in the guide: "garment not shown" |
| Photo is a shop's catalogue picture | 5 | A check for copies, described later |
| Seller's text and seller's grade disagree | 5 | Text rules, as in the section above |
| Not clothing at all | 3 | One line of filtering |
| Description in a language the graders do not read | 2 | Two graders hired who do |

Forty-seven listings had something to say and none of it concerned the choice of algorithm. Nine of them, the lots, should not be in the data at all, and a model trained with them would have been scored on questions that have no answer.

Read in company if you can, an engineer beside somebody who knows the trade. The engineer sees that a field is empty. The other one says, "Of course it is, they're all from the outlet shop, and those are seconds."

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

Then run `profile` twice more, once on the rows of each label, and lay the two reports side by side. A field that is blank on 2% of genuine items and 60% of counterfeit ones is either a wonderful clue or a sign that the two kinds of row came from different places. Which of the two it is cannot be read from the table. A later section tells what happened to somebody who did not ask.

### Let a model point at suspicious labels

Reading at random is honest and slow. Once a first model exists, it can tell you where to read. Rows where the model is confident and the label says the opposite are either the model's mistakes or the label's, and both are worth seeing.

### Python
```python
def most_surprising(labels, predicted, top=50):
    """Positions of the rows whose label (0 or 1) is furthest from the predicted
    probability. predicted must come from a model that never trained on that row."""
    order = sorted(range(len(labels)), key=lambda i: abs(labels[i] - predicted[i]), reverse=True)
    return order[:top]


def out_of_fold(rows, labels, folds=5):
    """A probability for every row, from a model that was trained without it."""
    guesses = [0.0] * len(rows)
    for fold in range(folds):
        others = [i for i in range(len(rows)) if i % folds != fold]
        model = fit_logistic([rows[i] for i in others], [labels[i] for i in others])
        for i in range(fold, len(rows), folds):
            guesses[i] = chance(model, rows[i])
    return guesses
```

The condition in the first docstring is the whole trick. A model that trained on a row has partly memorised its label, wrong or not, so it is never surprised by it. `out_of_fold` splits the training data into five parts, trains five models each on four parts, and predicts each part with the model that did not see it. These *out-of-fold* predictions behave like predictions on new data. Chapter 3 uses the same idea to build features safely.

How well does it work? Take 4,000 garments and flip 8% of the labels at random, which spoils 306 of them. Reading 200 random rows would find about 15. Of the 200 most surprising rows, 166 have a wrong label, and so do all of the first 50. Reading 400 finds 236 of the 306. The rest are flips on garments so doubtful that either label is believable, and leaving those costs little.

The condition can be tested as well. Predict each garment from its single nearest neighbour. If the garment itself may be its own neighbour, the prediction always equals the label, and the number of surprises is exactly zero.

The method shares the weakness of every method in this chapter that learns from the labels themselves. When the 4,000 garments carry the *consistent* error, shine taken for damage, about one label in ten is wrong and the 200 most surprising rows contain only 57 of them. The model has learned the mistake, so the mistake no longer surprises it. What surprises it is, now and then, a correct label. If you read the surprising rows and find that most of the labels look right and the model's opinion looks odd, you have found something more valuable than a bad row.

Fix what is wrong, note *why* it was wrong, and if one cause dominates, such as sellers who never use "worn", fix the cause instead of the rows. And correct the test set by the same rule everywhere. If somebody rereads only the test rows that the new model got wrong, every correction can only help the new model, and it will appear to improve each time anyone tidies up. Reread the rows where *either* model disagrees with the label, or a random sample, and do it without showing which model said what.

## Split by time and by person

Before training, set some data aside to test with. A random split is often wrong:

- If the model will predict the future, test on the *latest* weeks. Otherwise it learns from Tuesday to predict Monday.
- If the same person appears many times, keep all their rows on one side. Otherwise the model recognises the person instead of learning the pattern.

Open the test set rarely. Each time you adjust something after looking at it, it becomes a little more like training data.

Both rules matter for the clothes. Fashions and photo habits change, so the test should be the most recent weeks. And sellers photograph every item against the same bedspread in the same light. With a random split, the model can learn that items on the blue bedspread are usually *good*, because that seller's other items are in the training set, and it will look far better in testing than it will on a new seller. Figure 7 shows the three ways to split.

![Three grids of four sellers by ten weeks. In a random split, test cells are scattered. In a split by time, the last two weeks are test. In a split by seller, all of seller C's rows are test.](02-three-splits.svg)
<p align="center">Figure 7: The same rows split three ways. Only the last two match the questions the model will face: new weeks, and new sellers.</p>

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

### The bedspread, measured

How much does the wrong split flatter? And does it matter, if it flatters every model alike? Build the situation and see. Two hundred sellers each have a room, with a bedspread and a lamp, and a habit: some sell nearly new things and some sell tired ones. In the last nine weeks of the year, an update to the app makes every photo brighter.

### Python
```python
import heapq


def make_shop_photos(sellers=200, seed=7):
    """Made-up rows with an id, a seller, a day, a photo and whether the item is tired.
    A photo is four numbers: two describe the garment and two the room."""
    rng = random.Random(seed)
    rows = []
    for s in range(sellers):
        bedspread, lamp, care = rng.gauss(0, 2.5), rng.gauss(0, 2.5), rng.gauss(0, 2.0)
        joined = 0 if rng.random() < 0.6 else rng.randint(1, 340)
        for number in range(rng.choice([5, 10, 20, 40])):
            day = rng.randint(joined, 364)
            wear = rng.gauss(0, 1) - care
            brighter = 0.8 if day >= 300 else 0.0
            photo = [0.25 * wear + rng.gauss(0, 0.35), 0.25 * wear + rng.gauss(0, 0.35),
                     bedspread + brighter + rng.gauss(0, 0.1), lamp + rng.gauss(0, 0.1)]
            rows.append({"id": f"{s}-{number}", "seller": s, "at": day,
                         "photo": photo, "tired": int(wear > 0)})
    return rows


def crop_out_room(rows):
    return [{**row, "photo": row["photo"][:2]} for row in rows]


def matched(train, test, k=9):
    """How many test rows are judged rightly by a vote of the k most similar photos."""
    right = 0
    for row in test:
        near = heapq.nsmallest(k, ((math.dist(t["photo"], row["photo"]), t["tired"]) for t in train))
        right += (2 * sum(tired for _, tired in near) > k) == bool(row["tired"])
    return right


def five_folds(rows, key, salt="fold-1"):
    """Share judged rightly when each fifth of the groups is held out in turn."""
    def fold(row):
        return int.from_bytes(hashlib.sha256(f"{salt}:{row[key]}".encode()).digest()[:8], "big") % 5
    return sum(matched([r for r in rows if fold(r) != f], [r for r in rows if fold(r) == f])
               for f in range(5)) / len(rows)
```

The model is the simplest that can remember: to judge a photo, find the nine most similar photos in the training set and let them vote. `five_folds` holds out a fifth of the groups, tests on it, and repeats until every row has been tested once by a model that saw nothing of its group. With `key="id"` every row is a group of its own, which is a random split. With `key="seller"` a seller is never on both sides.

The team is choosing between two versions: the photo as it is, and the photo with the room cropped away. Here is what each way of testing says about them, on 3,875 rows.

| Way of testing | Photo as it is | Room cropped away |
| --- | --- | --- |
| Random fifths of the rows | 86.9% | 85.7% |
| Fifths of the sellers | 81.2% | 85.7% |
| Train before day 300, test after | 80.4% | 85.4% |
| The same, sellers seen before (897 rows) | 82.4% | 86.3% |
| The same, new sellers (245 rows) | 73.1% | 82.0% |

![Five rows, one for each way of testing, each with a pale dot for the photo as it is and a dark dot for the photo with the room cropped away. In the first row, random fifths, the dark dot is to the left of the pale one. In the other four it is well to the right.](02-wrong-winner.svg)
<p align="center">Figure 8: Two versions of a model under five tests. Only the random split prefers the version that keeps the room.</p>

Read the first row alone and you would keep the room in. It scores higher, by more than a point, because recognising the bedspread really does help when the same bedspread is on both sides. Every other row says to crop, and by a wide margin. So the random split did not merely flatter both versions. It flattered one of them more than the other, and picked the wrong one. That is the argument to use with anybody who says that an optimistic test does no harm as long as everything is compared on the same one.

The last two rows are worth a separate thought. In those nine weeks, 21% of the items came from sellers who had joined since the training data ended, and the score for all of them together, 80.4%, is a mixture of 82.4% and 73.1% in those proportions. Leave the model alone for a year and the proportion of strangers rises, so the score falls even if nothing else in the world changes. Which split is right therefore depends on how you will run the model. If it is retrained every month, most of its work will be on familiar sellers, and a split by time already contains the right number of new ones. If it is sold to another marketplace, every seller is a stranger, and only the split by seller tells you what the buyer will get.

### When the groups are uneven

Hashing sellers sends 20% of the *sellers* to the test set, which need not be 20% of the rows. If one shop has 8% of all listings, the test set is either swollen by it or empty of it, and changing the salt makes the score jump. Three habits help. Count rows per group before splitting. If a handful of groups are giants, decide their side by hand and write down why. And report the average over sellers beside the average over rows: the first says how the model treats a typical seller, the second how it treats a typical item, and a giant can make them differ by ten points.

A split can also need *two* kinds of group. A garment that is sold, worn twice and sold again appears under two sellers. Two sellers may share a flat, and a bedspread. When rows are linked in several ways, treat the links as a chain: anything joined to anything by any link goes to the same side. The function `copy_groups`, two sections from here, does this for copies, and it works for any other link.

## Testing on several futures

One test period can be lucky. *Walk-forward* evaluation repeats the time split: train on everything up to a point, skip the gap, test on the next stretch, then move the point forward and do it again. Figure 9 shows four rounds over a year.

![Four rows, one per round. Each round trains on the months up to a point, skips one month, and tests on the next two. Each round's training period is longer than the last.](02-walk-forward.svg)
<p align="center">Figure 9: Walk-forward evaluation over twelve months, with two months of testing and a one-month gap in each round.</p>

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

Two readings of the rounds are easy to get wrong. The later rounds train on more data, so a score that climbs from round to round may show the value of data and not an easier season; train each round on the same number of months if you want to separate the two. And four rounds are four numbers, with the same sellers in all of them. They show whether a result holds up across seasons. They do not multiply your evidence by four.

## How large a test set?

A test set has to be big enough for its number to mean something. A measured share, such as accuracy, wobbles from one sample to the next by about $\sqrt{p(1-p)/n}$, where $p$ is the share and $n$ the number of rows. For 95% confidence, allow about twice that on either side.

### Python
```python
def rows_needed(rate, margin, z=1.96):
    """Rows needed to measure a share near `rate` to within plus or minus margin, 95% of the time."""
    return math.ceil(z * z * rate * (1 - rate) / margin ** 2)
```

To measure an accuracy near 88% to within one point, you need `rows_needed(0.88, 0.01)`, which is 4,057 rows. Within two points needs 1,015. Halving the margin always quadruples the rows, which is why "a few hundred test items" is rarely enough to choose between two good models.

For a rare answer, count the rare rows. To measure the share of counterfeits the model catches, its *recall*, to within 5 points when it is near 80%, you need `rows_needed(0.8, 0.05)`, or 246 counterfeits. At 1 in 1,000, a test set with the natural mix would need about 246,000 listings to hold that many. The practical answer is to gather counterfeit test cases over a longer period, measure recall on them, measure false alarms separately on a natural sample of genuine listings, and combine the two with the known rate of counterfeits to work out how many flagged listings are really counterfeit.

The formula assumes that rows are separate pieces of evidence. Twenty photos from one seller are not, and in a test of 40 sellers it is nearer the truth to say that you have 40 observations than 800. Chapter 5, Measuring What Matters, shows how to put a range on a number when rows arrive in clumps.

The careful set of the running example follows from these figures. It holds 6,000 items: 4,000 for the test, which gives one point either way on accuracy, and 2,000 for choosing settings. With two graders and a third for disputes, that is the 73 hours worked out earlier, or about £920.

## Copies hiding on both sides

A careful split can still leak through duplicates. A relisted jacket, the same stock photo copied from a brand's website by twenty sellers, or one photo cropped two ways can all end up in training and test. The model then "predicts" an item it has already seen. If a tenth of the test rows have a copy in training, and the model gets those 99% right and the others 80%, the test reports 81.9%, and nobody can see from the number that it is really 80.

Exact copies are easy: hash the file. But a photo that has been brightened, shrunk or saved again has a different file and the same picture. What is needed is a code that changes little when the picture changes little. A well-known one, the *difference hash*, shrinks the photo to 9 columns by 8 rows and asks of each neighbouring pair of cells whether the right one is brighter. That is 64 yes-or-no answers, 64 bits.

### Python
```python
def make_photo(rng, size=48):
    """A made-up greyscale photo: soft blobs on a background that is lighter on one side."""
    tilt_x, tilt_y = rng.uniform(-1, 1), rng.uniform(-1, 1)
    blobs = [(rng.uniform(0.15, 0.85) * size, rng.uniform(0.15, 0.85) * size,
              rng.uniform(0.05, 0.15) * size, rng.choice([-1, 1]) * rng.uniform(40, 110))
             for _ in range(14)]
    return [[max(0, min(255, 128 + tilt_x * (x - size / 2) + tilt_y * (y - size / 2)
                        + sum(h * math.exp(-((x - a) ** 2 + (y - b) ** 2) / (2 * r * r))
                              for a, b, r, h in blobs)))
             for x in range(size)] for y in range(size)]


def shrink(photo, wide, high):
    """A smaller photo in which each cell is the average of the cells it covers."""
    rows, cols, small = len(photo), len(photo[0]), []
    for r in range(high):
        ys = range(r * rows // high, (r + 1) * rows // high)
        small.append([])
        for c in range(wide):
            xs = range(c * cols // wide, (c + 1) * cols // wide)
            small[-1].append(sum(photo[y][x] for y in ys for x in xs) / (len(ys) * len(xs)))
    return small


def photo_code(photo):
    """64 bits: in an 8-row, 9-column miniature, is each cell brighter than the one to its left?"""
    code = 0
    for line in shrink(photo, 9, 8):
        for left, right in zip(line, line[1:]):
            code = code * 2 + (right > left)
    return code


def bits_apart(a, b):
    return (a ^ b).bit_count()
```

Brightening a photo changes every pixel and hardly any *comparison between neighbours*, which is why the code survives it. Here is how far apart the codes are for 300 made-up photos and an altered version of each.

| What was done to the photo | Middle distance, in bits | 95% are within | Within 7 bits |
| --- | --- | --- | --- |
| Brightened | 0 | 2 | 100% |
| Shop's stamp added in a corner | 2 | 5 | 100% |
| Speckled, as after heavy compression | 2 | 4 | 99.7% |
| Shrunk to a smaller size | 3 | 6 | 97.7% |
| Cropped by 4% on every side | 4 | 7 | 97% |
| Cropped by 8% | 9 | 14 | 36% |
| Mirrored | 32 | 45 | 0% |
| A different photo altogether | 32 | | 1 pair in 44,850 |

![Three small grids of eight by eight squares, the codes of one photo, the same photo cropped by four per cent, and a different photo. Squares that differ from the first grid are outlined. The cropped copy has four outlined squares and the different photo has thirty.](02-photo-codes.svg)
<p align="center">Figure 10: The code of one photo, of a slightly cropped copy, and of another photo. Outlined squares differ from the first.</p>

Two unrelated photos differ in about half of the 64 bits. A limit of 7 catches nearly every light edit and almost never joins two strangers. It misses heavy crops, and it misses mirror images completely, because reversing the picture reverses every comparison. If sellers flip photos to avoid being recognised, store the code of the mirrored photo as well and compare with both.

Comparing every photo with every other is out of the question at this size: 2 million photos make 2 million million pairs. The limit of 7 helps. Cut the 64 bits into eight bytes. If two codes differ in at most 7 bits, those differences can spoil at most seven of the bytes, so at least one byte is identical. File each photo on eight shelves, one for each byte, and compare it only with the photos on its own shelves.

### Python
```python
def copy_groups(codes, limit=7):
    """Groups of positions linked by steps of at most `limit` differing bits, largest first.

    limit must be 7 or less, so that two linked codes share at least one whole byte."""
    parent = list(range(len(codes)))

    def root(i):
        while parent[i] != i:
            parent[i] = parent[parent[i]]
            i = parent[i]
        return i

    shelves = {}
    for i, code in enumerate(codes):
        for place in range(8):
            shelf = shelves.setdefault((place, code >> 8 * place & 255), [])
            for j in shelf:
                if bits_apart(code, codes[j]) <= limit:
                    parent[root(i)] = root(j)
            shelf.append(i)
    groups = {}
    for i in range(len(codes)):
        groups.setdefault(root(i), []).append(i)
    return sorted(groups.values(), key=len, reverse=True)
```

If the byte values were spread evenly, each shelf would hold one photo in 256, and with eight shelves each photo would meet a thirty-second of the others. `parent` keeps the groups: each photo points at another in its group, and following the pointers leads to one representative. Give every group a single side with `side_for`, using the representative's listing number as the name.

Groups made of chains can run away with you. Linking A to B and B to C puts A and C together, however different they look. At the marketplace, 900 sellers had uploaded the same grey picture that says "photo to follow". Linked by photo, they became one group; linked by seller as well, that group swallowed the 11,000 other listings of those 900 people, and a fifth of the 60,000 rows collected so far went to one side in one piece. Always print the size of the largest groups before using them, look at one item from each, and exclude pictures that mean nothing.

For text, the same plan works with a different code. Compare sets of short word sequences instead of bits, and call two descriptions copies when most of their sequences are shared.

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

### Finding the rare ones

All this assumes that somebody has the 2,000 counterfeits. Finding them is a labelling job of its own. At 20 seconds a listing and one hit in 1,000, random grading costs five and a half hours, or £70, for each counterfeit found. Other routes are far cheaper, and each has a taste.

| Where to look | Hits | Time per counterfeit found | What it finds |
| --- | --- | --- | --- |
| Random listings | 1 in 1,000 | 5.6 hours | Every kind, in true proportion |
| Famous brand at under a third of the usual price | 1 in 40 | 13 minutes | Crude, cheap fakes |
| Other listings by a seller caught once | 1 in 8 | 3 minutes | More of the same seller |
| Reports from the brands themselves | 1 in 2 | 40 seconds | Brands that employ somebody to look |

(The rates are illustrative.) Use the cheap routes and write the route beside every label. Then you can see which kinds of fake the model has never been shown, and you can measure recall route by route. A recall of 95% on fakes found through low prices says nothing about the fake that is sold at full price by somebody with patience.

### Counting what nobody has found

Where does "roughly 1 in 1,000" come from, if nobody has graded a million listings? It is an estimate made from two incomplete lists, and the method was invented for counting animals. Catch some fish, mark them, let them go, and catch some again. If a third of the second catch is marked, the first catch was about a third of the lake.

Last year the marketplace's own staff found 900 counterfeits. The brands reported 640. Of those, 288 were on both lists. The staff had therefore found 288 of the brands' 640, or 45%. If they find 45% of all counterfeits, their 900 is 45% of 2,000.

### Python
```python
def estimate_total(first, second, both):
    """(estimate, low, high) for how many there are in all, from two independent lists."""
    total = (first + 1) * (second + 1) / (both + 1) - 1
    variance = ((first + 1) * (second + 1) * (first - both) * (second - both)
                / ((both + 1) ** 2 * (both + 2)))
    wobble = 1.96 * math.sqrt(variance)
    return total, total - wobble, total + wobble
```

The added ones are Chapman's correction, which steadies the estimate when the overlap is small. `estimate_total(900, 640, 288)` gives 1,997, with a range from 1,857 to 2,138. The two lists together hold $900 + 640 - 288 = 1{,}252$ different items, so about 750 counterfeits were sold last year without anybody noticing.

![Two overlapping rectangles inside a larger one that stands for 2,000 counterfeits. Staff found 900, brands reported 640, and 288 were found by both. The area outside both rectangles is marked: about 750 that nobody found.](02-two-lists.svg)
<p align="center">Figure 11: Two incomplete lists and their overlap, drawn to scale. The size of the overlap reveals the size of what is missing.</p>

The whole argument rests on the lists being *independent*: a counterfeit that is on one must be no more likely than any other to be on the other. Real lists are seldom so. Crude fakes are found by everybody and careful ones by nobody. Imagine 1,200 crude fakes, of which staff find 70% and brands 50%, and 1,800 careful ones, of which hardly any are ever found. The lists come out about the same length, with an overlap near 420 instead of 288, and the method announces some 1,370 counterfeits when there are 3,000.

So read the answer as "at least". To do better, split first and estimate each part alone, crude and careful, expensive brands and cheap ones, since the assumption is easier to believe within a part. Check that the lists do not feed each other, too. If staff look up whatever a brand reports, the overlap grows for no good reason and the estimate shrinks.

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

### The tempting half-measure

Somebody always notices that a return which *has* arrived is final. Why throw it away? Keep the fresh returns, they say, and drop only the fresh rows that might still change.

Count what that does. In four months of made-up sales at 200 a day, the closed rows have a return rate of 12.4%. Adding the fresh returns lifts it to 14.4%, because the last month now consists of returns and nothing else. Worse than the wrong rate is the pattern: among rows from the last 30 days, every single label is 1. Any feature that hints at the date, a new phone model, a summer dress, the brighter photos, now predicts a return with certainty. Rows must enter or stay out by their *age*, never by their answer.

### Choosing a shorter wait

Thirty days is the promise made to buyers. It need not be the wait used for training. Call an item returned if it came back within 14 days, and the freshest usable row is 14 days old instead of 30. The label now misses 30% of the returns, all in the same direction, so the model's probabilities come out at about 0.7 of the truth. Divide by the share that arrives by day 14 and the level is right again.

![A rising curve of the share of returns that have arrived against days since the sale, through 35 per cent at 7 days, 70 at 14, 90 at 21 and 100 at 30. Below it a second line falls: the number of returns missing from each 1,000 sales, from 120 at the start to 36 at 14 days, 12 at 21 and none at 30.](02-waiting.svg)
<p align="center">Figure 12: What a shorter wait buys and what it costs. Each day of waiting makes the label more complete and the freshest row older.</p>

That division is safe under one condition: early and late returns are about the same things. Often they are not. "Too small" is discovered in a minute and sent back that week. "The zip broke" takes a month. A 14-day label would teach the model about sizes and nothing about zips, and no division repairs a kind of return that is absent. Compare the reasons for early and late returns in last year's data. If they match, take the shorter wait. If they do not, predict them as two answers, each with its own wait.

### The curve can lie too

The shares in the table come from history, and there is an easy way to compute them wrongly. Take all the returns that have arrived and ask how many came within 7 days.

### Python
```python
def make_sales_days(days, per_day=200, seed=9):
    """Made-up sales as (day sold, days until it came back, or None if it was kept)."""
    rng = random.Random(seed)
    curve = [(0.0, 0), (0.35, 7), (0.70, 14), (0.90, 21), (1.0, 30)]
    sales = []
    for day in range(1, days + 1):
        for _ in range(per_day):
            wait = None
            if rng.random() < 0.12:
                u = rng.random()
                for (low, start), (high, end) in zip(curve, curve[1:]):
                    if low <= u <= high:
                        wait = max(1, math.ceil(start + (u - low) / (high - low) * (end - start)))
                        break
            sales.append((day, wait))
    return sales


def arrival_curve(sales, today, window=30, closed_only=True):
    """Share of returns that arrived within 7, 14 and 21 days of the sale."""
    waits = [wait for day, wait in sales if wait is not None and day + wait <= today
             and (day + window <= today or not closed_only)]
    return [sum(wait <= limit for wait in waits) / len(waits) for limit in (7, 14, 21)]
```

A shop that has been open for 45 days gets 34%, 73% and 91% from the sales whose window has closed, close to the truth. From all returns so far it gets 43%, 82% and 95%. A sale made last week can only have produced a *quick* return; its slow ones have not happened yet and are not in the list to be counted. Recent sales vote only for speed. The error is largest for a young or growing business, and it makes every estimate built on the curve too low, since it claims that most returns have already come in. The cure is the function you already have: apply `matured` before measuring the curve, not only before training.

## Case: a wood full of recorders

A wildlife trust looks after heaths and forest clearings where nightjars nest on the ground in summer. Each spring it must tell the foresters which of 36 clearings to leave alone until September. A missed bird can cost a nest. A bird that was never there costs a season's work. Last year the trust hung a sound recorder in every clearing, from ten at night until two in the morning, for 40 nights. That is 480 clips of half a minute per clearing per night, almost 700,000 in all, and nobody can listen to them. The trust, its people and its figures are invented.

A model will do the listening. Six volunteers offered to label clips for it through the winter.

**The form.** The first version asked: *which birds do you hear?* When an expert went through 400 of the forms again, 31 clips with a faint nightjar carried no nightjar label. Most had an owl on the form. A blank could mean "there was no nightjar", "I don't know what that was" or "I stopped once I had the owl". The new form has one line for the one bird that matters: *nightjar: heard / not heard / can't tell for wind or rain*. A label that nobody can leave empty by accident is worth more than a longer list of birds.

**The listeners.** Each of 6,000 clips went to three of the six volunteers. A majority vote found only 68% of the clips with a song in them, although hardly any of those it named were wrong. The reason appears when `dawid_skene` is run on the votes, with nobody having told it anything.

### Python
```python
LISTENERS = {   # chance of saying "song" or "none", when there is a song and when not
    "Maud": [[.93, .07], [.004, .996]], "Tariq": [[.90, .10], [.006, .994]],
    "Wren": [[.55, .45], [.004, .996]], "Joss": [[.45, .55], [.005, .995]],
    "Ines": [[.50, .50], [.02, .98]], "Bram": [[.40, .60], [.004, .996]],
}


def clips(seed=21):
    """6,000 made-up clips, 8% with a song, each heard by three of the listeners."""
    return make_votes(6000, LISTENERS, ["song", "none"], [0.08, 0.92], seed=seed)
```

| | Hears a song that is there (estimated) | Hears one that is not |
| --- | --- | --- |
| Maud | 94% | 0.1% |
| Tariq | 88% | 1.0% |
| Ines | 55% | 1.9% |
| Wren | 52% | 0.4% |
| Joss | 42% | 0.5% |
| Bram | 38% | 0.3% |

Two people hear nearly everything and four hear about half: the song is faint, and at some ages it is easy to miss. In a majority vote, two honest silences defeat Maud. The estimated habits say instead that Bram's *yes* is strong evidence and Bram's *no* is worth very little. Combining the votes that way finds 90% of the songs, with 8% of the finds mistaken. Nobody was dropped from the project. Bram kept listening, and nobody needed to tell him that his silences are weighed lightly.

**What the labels were for.** The coordinator's first plan was to collect as many nightjar clips as possible. Then somebody asked what one mistake does. The foresters do not act on a clip. They act on a clearing. A nightjar that is present sings for many minutes, so if the model catches only half of the clips with song, and a night holds 20 of them, the night is all but certain to be noticed. False alarms work the other way. A silent night offers 480 chances to be wrong.

| False alarms per clip | Silent night marked, if one clip is enough | If three clips are needed |
| --- | --- | --- |
| 1 in 100 | 99% | 86% |
| 3 in 1,000 | 76% | 18% |
| 1 in 1,000 | 38% | 1.3% |
| 3 in 10,000 | 13% | 0.04% |

These are `chance_of_at_least(1, 480, f)` and `chance_of_at_least(3, 480, f)`. A model that is right about 997 silent clips in every 1,000 sounds superb. Over the 1,440 nights of a season with no birds at all, and even with the three-clip rule, it would mark about 250 of them.

![Two curves on a logarithmic horizontal axis of false alarms per clip, from 1 in 10,000 to 1 in 100. The curve for marking a night on one clip rises from 5 per cent to 99 per cent. The curve for needing three clips stays near zero until 1 in 1,000 and then climbs to 86 per cent.](02-silent-nights.svg)
<p align="center">Figure 13: The chance that a silent night is marked as having a nightjar, for two rules. The number that matters is not measured on clips.</p>

So the labels the project lacked were not nightjars. They were *silences that sound like nightjars*. The bird's song is a long, even, mechanical trill, and other things make one: a distant moped, a generator, and the grasshopper warbler, which sings something similar in similar places. The three-clip rule is no help against those, because a warbler sings for an hour, and its false alarms arrive in long runs and not one by one.

The volunteers therefore spent January on clips from nine clearings that a ranger had walked every week and found empty. Nobody had to be sure what the sound was, only that it was not a nightjar, and the ranger's walks had settled that. The model of the day chose the 3,000 clips it scored highest there, and each was confirmed and added to the training set as a hard negative.

**The split.** The first test put clips at random on both sides and reported 2 false alarms per 10,000. Holding out whole clearings gave 21 per 10,000. Each clearing has its own background, a stream, a fence that hums, a road, and the model had learned the nine backgrounds it was shown. With hard negatives from many places, the figure for unseen clearings fell to 3.

**What happened.** The trust marks a night when three clips agree and sends a person to any clearing with two marked nights. In June it sent people to 14 of the 36, and they heard nightjars in 12. A ranger also walked six clearings that had no marks at all, chosen by lot. She found one bird, 300 metres from a recorder hung on the wrong side of a ridge. No amount of labelling would have found that.

## Case: the leaks nobody rang about

A water company looks after an old network, in which roughly one length of pipe in ten springs a leak in a year. It can send a listening crew to only 600 lengths of pipe out of 12,000 in each district. It has ten years of repair records and wants a model to choose the 600. The company and its figures are made up.

The label looked perfect: *was this length repaired for a leak this year?* An engineer who had spent twenty years on the crews read the first list of 600 and asked why hardly any of it was on the sandy side of town.

A repair begins with a telephone call. Somebody sees water in the road. In clay, water from a leak tends to come up. In sand or gravel it can drain away and never be seen. So a 1 in the records means a leak. A 0 means *no leak, or no call*. Data like this, with certain positives and no certain negatives, is called *positive and unlabelled*.

### Python
```python
def make_mains(n=12000, seed=14):
    """Made-up lengths of water main: (age in decades, pressure, sandy ground?), whether each
    leaked this year, and whether anybody rang about it."""
    rng = random.Random(seed)
    rows, leaks, calls = [], [], []
    for _ in range(n):
        sandy = int(rng.random() < 0.5)
        age, pressure = rng.uniform(0, 10), rng.gauss(0, 1)
        odds = -5.2 + 0.42 * age + 0.6 * pressure + 0.3 * sandy
        leak = rng.random() < 1 / (1 + math.exp(-odds))
        rows.append((age, pressure, sandy))
        leaks.append(int(leak))
        calls.append(int(leak and rng.random() < (0.35 if sandy else 0.85)))
    return rows, leaks, calls
```

In this world the sandy half has *more* leaks, 658 against 483. It has half as many calls, 209 against 411. A model fitted to the calls gives sandy ground a weight of −0.79, where the truth is +0.3. It has learned who picks up the telephone.

**The survey.** No arithmetic on the calls alone can separate "leaks less" from "is noticed less". Something must look where nobody rang. The company sent crews to 1,000 random lengths of each kind of ground, listened to all of them in the course of a year, and compared what they heard with the calls about the same lengths.

| Ground | Lengths surveyed | Leaks heard | Of those, also reported by a call | Share reported |
| --- | --- | --- | --- | --- |
| Clay | 1,000 | 83 | 71 | 86% |
| Sand | 1,000 | 117 | 32 | 27% |

If a leak on a given kind of ground is reported with the same chance whichever pipe it is on, the chance of a call is the chance of a leak times that share. So divide the model's output by the share: 0.86 for clay, 0.27 for sand. The survey need not be large, because it supplies two numbers and not a model. Elkan and Noto described this correction in 2008 for the case of one share for everybody. Here it needed one for each kind of ground, and the engineer's question was how anyone knew.

**The target.** While the survey ran, a duller question changed the project. What is a crew for? A leak in clay will be telephoned in within days, crew or no crew. Sending somebody to find it first saves a little water. A leak in sand that nobody sees can run for years. So the best visit is not where a leak is likeliest, but where a leak *that nobody will report* is likeliest:

$$p_{\text{unreported}} = p_{\text{call}} \times \frac{1 - c}{c}$$

where $c$ is the share reported on that ground. For clay the factor is 0.17 and for sand 2.7.

### Python
```python
def visits(rows, model, reported, target, k=600):
    """Positions of the k lengths most worth a visit. reported[sandy] is the share of leaks
    that somebody rings about; target is 'call', 'leak' or 'unreported'."""
    def worth(row):
        p, c = chance(model, row), reported[row[2]]
        return {"call": p, "leak": p / c, "unreported": p * (1 - c) / c}[target]
    return sorted(range(len(rows)), key=lambda i: -worth(rows[i]))[:k]
```

Here are the three ways of choosing 600 visits, tried on a second made-up district with 1,155 leaks.

| Choose the lengths with the highest chance of | Visits on sand | Leaks found | Leaks found that nobody would have reported |
| --- | --- | --- | --- |
| A call (the first model) | 15% | 210 | 53 |
| A leak (corrected) | 84% | 254 | 143 |
| An unreported leak | 100% | 243 | 160 |
| Any length, at random | 50% | 58 | 26 |

Going from the first row to the third triples what the visits are for. Look also at what it costs: every visit is now on sand, because a clay length would need sixteen times the chance of a call to compete. The company did not follow the list to the letter. It kept 60 of the 600 visits for lengths drawn at random from both kinds of ground, since the two shares had been measured in one year, on one survey, and a dry summer or a new telephone line could change them. Those 60 are next year's survey, already paid for.

![Three bars of the leaks found by 600 visits, each in two pieces. Ranking by the chance of a call finds 157 leaks that would have been reported anyway and 53 that would not. Ranking by the chance of a leak finds 111 and 143. Ranking by the chance of an unreported leak finds 83 and 160.](02-mains.svg)
<p align="center">Figure 14: The same crews, the same 600 visits. Correcting the label, and then the target, triples the leaks that would otherwise have gone on running.</p>

The first model was not a bad model of its label. Tested on held-out calls it looked excellent, and it would have gone on looking excellent for as long as it was tested on calls. That is the trap in positive and unlabelled data: the test set has the same hole as the training set.

Two smaller faults in the records deserve a mention because every company with a map has them. Repairs were attached to the nearest pipe on the map, and where two mains run side by side the wrong one was often nearest; 40 repairs checked against photographs of the hole put 5 on the wrong pipe. And a pipe that is replaced kept its number. The new plastic main in Tanner Street had inherited eleven bursts from the iron one that it replaced, and the model concluded that plastic was dangerous. A label belongs to a thing at a time, and when the thing is swapped the history must stay behind.

## Case: two typists and a parish register

A county archive wants its registers of burials from 1813 to 1900 to be searchable: 90,000 entries in brown ink, written by dozens of clerks. The label here is a piece of text, a surname. A handwriting model needs examples to learn from, and the public needs an index that is right. The archive is invented.

**As written, or as meant?** The first typists disagreed about a third of the entries, and nearly all of it was policy. The clerk wrote *Jno.* One typed "Jno.", another "John". Both were right about something. The answer was two columns: what is on the page, letter for letter, and what the archivist takes it to mean. The model learns from the first, readers search the second, and an improved table of abbreviations never means going back to the ink.

**Two people, separately.** The archive's custom is that two typists enter every page without seeing each other's work, and an archivist settles the differences. To find them, compare the two texts and count the single-letter changes that turn one into the other.

### Python
```python
def edits(a, b):
    """Fewest single-letter insertions, deletions and changes that turn a into b."""
    row = list(range(len(b) + 1))
    for i, x in enumerate(a, start=1):
        above, row = row, [i]
        for j, y in enumerate(b, start=1):
            row.append(min(row[-1] + 1, above[j] + 1, above[j - 1] + (x != y)))
    return row[-1]
```

`edits("Haskell", "Haskett")` is 2 and `edits("Mary", "Mary ")` is 1. The distance is more useful than a plain "different": sort the differences by it, and the slips of a finger, one letter apart, can be settled in a few seconds each, while a distance of five usually means that somebody skipped a line and every entry after it is shifted.

In the first 2,000 entries the typists differed on 118 surnames. The archivist's rulings: one typist wrong on 50, the other on 59, both wrong in different ways on 9. So each is wrong about 3% of the time. If their mistakes were independent, both would go wrong on the same entry about twice in 2,000. It happened nine times, so some words are hard for everybody. Still, two people who both slip will seldom hit on the same wrong name, and the 1,882 entries on which they agree ought to be as good as perfect.

She checked 300 of the agreed entries against the page anyway. Five were wrong. That is 1.7%, with a range from 0.7% to 3.8%, so somewhere around 30 of the agreed entries are wrong, and nothing in the two typists' files gives them away.

All five were readings that anybody would have made. A clerk who writes *r* like *v* produces the same Harvel in every reader's mind. Typing twice removes the mistakes of fingers. It does not remove the mistakes of eyes that share an alphabet. For those you need a source that failed differently, and the archive had one: English parishes were long required to send a yearly copy of their registers to the bishop. The practice faded in the course of the nineteenth century, but where the copies survive, a different hand has written the same name.

**The model as the second typist.** By now an early handwriting model could read surnames with 8% wrong. The obvious use was to show its reading on the screen and let a typist correct it. The archivist tried that beside two alternatives, on three batches of 1,000 entries, with 300 accepted entries from each checked against the page.

| Way of working | Hours per 1,000 entries | Wrong, among 300 accepted |
| --- | --- | --- |
| Two typists, archivist settles differences | 26 | 5 |
| One typist correcting the model's reading | 6 | 11 |
| One typist and the model, separately; archivist settles differences | 14 | 2 |

Correcting is fast because most of the work is looking and nodding, and a plausible wrong name gets a nod. Used as an independent reader the model saves less time and does better than a second person. It makes more mistakes than she does, and they are *different* mistakes, so they show up as differences. An eye for a second opinion is a useful way to judge any extra source of labels: ask not only how often it is wrong, but how often it is wrong in company. Counts as small as 5 and 2 cannot settle the matter, and the archivist said so in her report, and asked for another month.

**The people in the book.** Everyone buried in 1840 is beyond the reach of most privacy law, and not beyond the reach of courtesy. Some clerks added remarks about the dead, about drink, debts and unmarried parents. The archive transcribed them, because they are what is written. It left them out of the public search index, where a great-grandchild would meet them without warning, and when it moves on to later registers it will keep every entry from the last hundred years closed. The training set for the model contains names and dates only.

## Four data sets that misled

These incidents are invented, and none of them needs an unusual amount of bad luck. In each, the model did exactly what its data asked.

### Everything got worse on the second of March

The marketplace plots the share of items graded *worn* each week. For nine weeks it had been near 29%.

| Date | What happened |
| --- | --- |
| 2 March | Version 3 of the guide goes to the graders. One line is new: pilling anywhere but under the arms makes an item *worn* |
| 9 March | The weekly chart shows 40% worn |
| 16 March | 41%. The head of sales has an explanation: people are clearing out their winter wardrobes |
| 30 March | A banner asks sellers to list "only items you would give to a friend". Listings fall by 6% |
| 20 April | The model is retrained on January to April. Its grades are now stricter than one grader and kinder than another |
| 28 April | An analyst colours the chart by guide version instead of by date. The step is exactly at the change of colour |

*Believed:* the clothes had changed. *True:* the ruler had. The banner cost real sales, and the model had been trained on two definitions of one word, shuffled together.

![Weekly share of items graded worn over sixteen weeks. Nine weeks under guide version 2 vary around 29 per cent; from week 10, under version 3, they vary around 41 per cent. Two outlined points show one batch of 300 items graded under both versions: 29 and 42 per cent.](02-guide-change.svg)
<p align="center">Figure 15: The step belongs to the guide. The two outlined points are the same 300 items, graded under both versions.</p>

The repair was a batch of 300 old items graded again under version 3. Thirty-nine moved from *good* to *worn* and one moved the other way. That gave a size for the step, which could now be subtracted from the chart, and it showed that *new* and *damaged* were untouched, so those older labels could stay in the training set. The older *good* and *worn* ones could not be rescued, since nobody had recorded why each was given.

The check is to grade such a batch *before* the new version goes live, and to refuse any chart of labels that does not say which version made them. Had the graders been recording facts, this story would have been one changed line of code.

### The detector that read the file format

Counterfeits were scarce, so the team asked a dozen brands for examples and received 3,000 photos. For genuine items it took 30,000 photos from its own site. The detector separated the two almost perfectly, with an AUC of 0.99, and in its first month caught nothing at all.

It is tempting to look for a clever explanation. A new engineer found the dull one on her second day by opening the two folders side by side and sorting them by size. The brands had pasted their examples into reports. Every counterfeit in the training set was exactly 800 pixels wide and had been saved twice. Every genuine photo came straight from the app, 1,600 pixels wide. The detector had learned to recognise a report.

She then did something that is now a rule there. She threw the pictures away and trained a small model on the wrapping: width, height, file size, kind of file, hour of upload. It reached 0.98. When a model that has never seen the contents does as well as the one that has, the contents are not what is being learned.

Whenever the positives and the negatives arrive by different roads, the road is a feature, whether you list it or not. Send both down the same one. The genuine photos were shrunk, saved twice and put through the same steps, and the honest AUC was 0.81. That model caught 40 fakes in its first month. For the next version the team collected the genuine examples from the same brands' reports, which also contain items that turned out to be real.

### The join that voted twice

The return model overstated everything. Items it gave a 30% chance came back 18% of the time. The team knew about training mixes and probabilities, looked for the step that dropped negatives, and found none. Somebody applied `correct_probability` with a share of 0.5, which happened to make the numbers about right, and wrote in the notes that the factor was "empirical".

A fudge that works is a bug that has not been found. The training table was built by joining sales to an events table on the item number. A return leaves two events: one when it is requested and one when the refund is paid.

```text
100 sales, 12 of them returned
join on item number:  88 kept items      ->  88 rows
                      12 returned items  ->  24 rows
rate in the table:    24 / 112 = 21.4%, instead of 12%
```

Each return voted twice. The model's odds were twice what they should have been, which is why halving them helped. It did not help the other model built on that table.

### Python
```python
def check_join(left, right, key):
    """What attaching `right` to every row of `left` by `key` would do to the row count."""
    copies = Counter(row[key] for row in right)
    matches = [copies[row[key]] for row in left]
    return {"before": len(left), "after": sum(max(1, m) for m in matches),
            "unmatched": matches.count(0), "multiplied": sum(m > 1 for m in matches)}
```

Run it before every join in the pipeline, and stop the build if `after` differs from `before` without a written reason. Look at `unmatched` as well. A join that quietly drops the rows without a partner is selection bias made by hand.

### The seller who came back

A seller closed her account in April and asked for her data to be erased. It was removed from the live database the same day and from the warehouse that night, and she was told so.

In June an engineer wanted to compare a new model with an old one, so he restored the training set of the previous autumn from a snapshot. The new training set was built on top of it. In August a grader wrote in the free-text field: *child's bedroom, name on the door, link to the listing doesn't work*. The listing did not exist. Its photos were in batch 214.

There were 212 items from 31 people who had been promised that they were gone.

Nobody had been careless in the way that a warning email would cure. The deletion had been carried out everywhere it was known to be needed, and a copy that nobody remembered brought it back. Three changes followed. Every data set is now filtered *when it is built* against a list of closed accounts, held as pseudonyms so that the list is not itself a register of the people who left. Snapshots with photos expire after 90 days. And once a month an invented seller is created, listed and deleted, and a test searches every new data set for her blue cardigan. It is the only test in the building with a wardrobe.

## Keeping versions

Two of those stories, the guide and the seller, would have been much shorter if anybody could have said exactly which data a model had been trained on, and what had changed since the last one. Code has had this for decades. Labels usually have a spreadsheet called `final_v2_USE_THIS`.

Start by never overwriting a label. A label is something that a person said at a time, so store it as an event, one row per vote.

| Field | Example | Why it is there |
| --- | --- | --- |
| Item and photo version | `item 88210, photos 3` | Sellers replace photos; the grade belongs to the ones that were seen |
| Who | `grader 07`, or `rule names_a_fault_2` | To estimate habits, and to withdraw one source later |
| Answer, and the facts behind it | `worn`; pilling, elsewhere | To recompute when the policy changes |
| Guide version | `3` | To keep two definitions apart |
| When, and seconds taken | `4 May, 11 s` | Tiredness and haste show up here first |
| Why this item | `random`, `least sure, model 12`, `gold` | To know which rows may be used for measuring |

The label that a model trains on is then *computed* from the votes, by `settle` or `dawid_skene` or a rule about experts, and the computation has a version of its own. Change your mind about how to combine votes and nothing has been lost.

A finished data set also needs a name that cannot be wrong. A hash of its contents will do.

### Python
```python
import json


def fingerprint(rows):
    """A short code that changes if any row does, and not when rows are reordered."""
    lines = sorted(json.dumps(row, sort_keys=True) for row in rows)
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()[:12]


def what_changed(old, new, key, field):
    """Rows added and removed, and how `field` moved for the rows in both versions."""
    before = {row[key]: row[field] for row in old}
    after = {row[key]: row[field] for row in new}
    moved = Counter((before[k], after[k]) for k in before.keys() & after.keys()
                    if before[k] != after[k])
    return {"added": len(after.keys() - before.keys()),
            "removed": len(before.keys() - after.keys()), "moved": moved.most_common()}
```

Store the fingerprint with every model and every score. When two people get different results from "the same data", comparing twelve characters settles in a second whether it is the same. Then `what_changed` says how it differs, and its output belongs in the message that announces a new version: *4,120 rows added, 212 removed at sellers' request, 39 moved from good to worn under guide 3*. Had the second of March arrived with that sentence attached, nobody would have written a banner about friends.

The test set needs the strictest version of all this. When it changes, old scores can no longer be compared with new ones, so score the old model again on the new set and publish the two side by side, once, as the exchange rate between them.

## The people who label

Nine graders made the 13,140 gradings behind the careful set. The quality of everything in this chapter rests on their attention.

**Pay for time, not for items.** At 7 pence an item, a grader who drops from 20 seconds to 10 doubles their wage. Suppose their careless errors rise from 10% to 20%. By the arithmetic of *What a careless label is worth*, it takes 1.6 of the slow labels to replace a true one and 2.8 of the fast ones. The same true information then costs 11 pence from the slow grader and 19 from the fast one. The piece rate has bought haste, at a higher price.

**Shuffle.** Judgement drifts with whatever came before. After five ruined jackets, a tired one looks fine. If batches are sorted by seller, by price or by the model's score, that drift lines up with something the model can see, and a careless error has been turned into a consistent one. Random order leaves the drift in place and makes it harmless.

**Tell them how it turned out.** A grader who marks two hundred items a day and hears nothing for a month will settle into habits that nobody knows about, themselves included. Send back, each week, the items on which they differed from the settled label, with both opinions and without a score. Invite the reply "I still think I was right". Some of them are, and that is where the next ruling comes from.

**Warn people, and let them pass.** Among the photos of coats are a few that nobody should have to look at. Say so when hiring, provide a button that skips the item and reports it, and never ask why it was pressed.

**Their data is personal data.** The table of votes shows who was slow on which afternoon. It exists to improve the labels. Decide who may see it by name, write that down, and tell the graders. People who suspect that every pause is being counted will stop pausing, and the pauses were the thinking.

Credit them, too. A data sheet that lists the engineer who wrote the loader and calls the graders "annotators (9)" is getting the order of importance wrong.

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

Photos deserve special care. Clothes are often photographed in a mirror, so faces, children, house numbers and letters on a table appear in the background. Blur faces and text before photos reach graders or training, and check a sample by hand, because automatic blurring misses some. The file can say more than the picture: photos taken on a phone may carry the place and time in their metadata, down to the building. Strip that on arrival, before the first copy is made.

A *pseudonym* replaces an identifier with a stable code that cannot be reversed without a secret. Stable, because you still need to keep one seller's rows together for the group split.

### Python
```python
import hmac


def pseudonym(user_id, secret):
    """A stable code for user_id that cannot be reversed without the secret."""
    return hmac.new(secret, str(user_id).encode(), hashlib.sha256).hexdigest()[:16]
```

`hmac` mixes the secret into the hash. A plain hash of a seller number would not protect anyone, since anyone could hash all possible numbers and match them. With the secret kept apart from the data, the codes are useless to anyone who copies the training set. Sixteen hexadecimal characters is 64 bits, so two sellers sharing a code is vanishingly unlikely. Use a different secret for each purpose, so that the grading data and the payments data cannot be joined by somebody who gets hold of both.

### A code is not a disguise

A pseudonym is not anonymity: a seller with an unusual pattern of listings may still be recognisable, so pseudonymised data still needs the other protections in the table. European and British regulators take the same view, and treat such data as personal data in the hands of anyone who can link it back.

How unusual is unusual? Count how many people share each combination of the ordinary-looking fields.

### Python
```python
def rare_share(rows, fields, fewer_than=5):
    """Share of rows whose combination of `fields` is shared by fewer than `fewer_than` rows."""
    groups = Counter(tuple(row[f] for f in fields) for row in rows)
    return sum(n for n in groups.values() if n < fewer_than) / len(rows)
```

On 20,000 made-up sellers, spread unevenly over 300 towns, 12 sizes and 60 favourite brands:

| Fields kept in the data | Sellers in a group of fewer than five | Sellers who are the only one |
| --- | --- | --- |
| Town | 0% | 0% |
| Town, size | 22% | 3% |
| Town, size, favourite brand | 82% | 54% |
| Town, size, favourite brand, month of joining | 99% | 87% |

No field in the last row is a name, and together they are nearly as good as one. A neighbour who knows somebody's town, dress size and favourite brand can find her row, and read the rest of it. Before sharing a data set, even inside the company, run this on the fields that an outsider could know. Then coarsen: a region instead of a town, three bands of size, no brand unless the model needs it. Each step costs the model a little and can be measured, which makes it a decision and not a feeling.

**Ask in words that can be refused.** Sellers agree to have their photos graded in order to sell. Training a model on those photos is a second purpose, so the marketplace says it in one sentence beside the upload button, offers a switch, and lists items exactly the same way for those who turn it off. About 4% do, in this example. That is a selection effect as well, and the careful set records the figure in case the people who refuse are the ones with something particular to say.

## The datasheet, the plan and the review

Finally, write down what you built. A short *datasheet* stored with the data should say where the rows came from and for which period, how labels were made and under which version of the guide, the agreement measured, known problems, what was removed for privacy, and what the data must not be used for. The name comes from the sheets that accompany electronic components, and a 2021 article by Gebru and colleagues proposed the same courtesy for data sets. The person who most needs it is you, six months from now. Here is the one for the careful set, with invented figures that match the rest of the chapter.

| Field | Entry |
| --- | --- |
| Name | Careful grades, version 4, fingerprint `9c41e0b7a2d6` |
| Made for | Measuring the condition grade on new listings: 4,000 items for the test, 2,000 for choosing settings |
| Must not be used for | Judging sellers or graders; prices; anything about the people in the photos |
| Rows | 6,000 items listed from 1 March to 31 May, drawn at random from all listings, sold or not |
| Left out | Lots of several garments, items whose garment is not shown, sellers who refused (about 4%), closed accounts |
| Labels | Facts and a verdict from two graders, a third where they differed on the grade or on any fact (19%), an expert where all three did |
| Guide | Version 3 throughout; a separate batch of 300 was graded under both versions 2 and 3 |
| Agreement | Kappa 0.81 on 200 items (range 0.74 to 0.87); weakest border *good* and *worn* |
| Split | By seller, with `side_for` and the salt `split-1`; copies grouped first, the largest group 14 items |
| Known faults | Listing times before 12 March may be an hour out. Dark fabrics hide small holes: an expert with the garment in hand found 9 faults in 200 that graders had missed |
| Privacy | Faces and text blurred, 200 checked by hand, 3 missed and repaired; metadata stripped; sellers as pseudonyms |
| Deletion | Filtered against closed accounts at every build; expires after two years |
| Who to ask | The labelling lead, by name, and the nine graders, who agreed to be listed |

The line that people are tempted to leave out is *known faults*. It is also the one that makes the rest believable.

### Seven weeks to a data set

| Week | Work | Finished when |
| --- | --- | --- |
| 1 | Read 200 random listings with somebody who knows the trade. List what each source of labels leaves out | The first draft of the guide exists, and the lots have a home |
| 2 | Two people grade 200 items, talk, revise the guide, and grade 200 more | The border they argued about most has a ruling, and the count for that border has fallen |
| 3 | Draw the careful set at random from everything. Group copies, choose sides by seller | Sizes of the largest groups have been looked at and explained |
| 4–5 | Grade it, with gold items in every batch and disputes settled each Friday | Every item has a settled label or a note saying why not |
| 4–5 | At the same time, write rules and collect rough labels for training | Each rule has been read on twenty rows and has a version |
| 6 | Train something simple. Read its 200 most surprising rows, in training and in validation | The causes are named, and one of them has been fixed at its source |
| 7 | Write the datasheet, freeze the version, and only then open the test | Somebody who was not involved can answer questions from the sheet |

Two thirds of the time is gone before the first model, and that is about right. The order of weeks 2 and 3 is the part worth defending in a meeting. Labelling at scale under a first draft feels like progress, and it is the most reliable way to pay for everything twice.

### Questions for somebody else's data

| Ask | Because |
| --- | --- |
| How did a row get into this table, and what would have kept it out? | The missing rows are the ones the model will meet |
| What does an empty label mean here? | It may mean no, not yet, not looked at, or not understood |
| Who made the labels, under which instructions, and did those change? | Two definitions in one column look like a trend |
| How often do two people agree, and on which border do they not? | It bounds what any score can mean |
| Can the errors be described in a sentence? | Then the model will learn that sentence |
| Did the positives and negatives travel by the same road? | If not, the road will be learned first |
| How many rows went into each join, and how many came out? | Duplicated rows vote twice, and dropped ones never vote |
| What is on both sides of the split: a person, a place, a copy, a day? | A test shared with training measures memory |
| Which rows were chosen by a model or a rule? | Shares and scores from them describe the chooser |
| Whose data is it, what were they told, and how would they leave? | You will be asked, and it is better to be asked by a colleague |

## Common mistakes

**Trusting the label because it is in the database.** Seller grades, first-assigned teams and old model outputs are opinions with a timestamp.

**Splitting at random when the future or new people are what matter.** The test score will be higher than anything you see in production, and it may prefer the wrong model.

**Using the newest rows before their labels are final.** Recent data looks better than it is, every week.

**Correcting the training mix and forgetting the probabilities.** Downsampled models overstate rare outcomes until corrected.

**Saving effort on the test labels.** A noisy test set can hide a real improvement.

**Asking how often a source is wrong, and not how.** Careless errors fade with more data. Consistent ones are learned.

**Reading an empty label as "no".** It may mean that nobody looked.

**Measuring on rows that a model chose.** They are the hard ones, or the flagged ones, and never the usual ones.

**Changing the guide in silence.** The next chart will show a trend in the world that is a change in the office.

## A mock interview

The setting is new. Cover the candidate's lines and try your own answer first. The notes in between say what is being weighed.

**Interviewer:** We're a county council. We want to find potholes with cameras on the refuse lorries, since they drive down every street once a week. How would you get the data to train that?

**Candidate:** What happens when a pothole is found? I'd like to know what the label has to support.

**Interviewer:** An inspector decides whether it's repaired within a day, within a month, or watched. Today they rely on residents who report holes on the website.

**Candidate:** And what separates the three?

**Interviewer:** Depth and width, mostly, and whether it's where cyclists ride.

**Candidate:** Depth is hard to see from one photo, so I wouldn't ask people looking at pictures to choose between "a day" and "a month". I'd ask what they can see. Is there a hole with a broken edge? Is it wider than the lorry's tyre mark beside it? Is there water in it? How far is it from the kerb? The three classes can be worked out by the inspectors' own rule, with "depth unknown" sending someone to look.

*A strong opening. The candidate asked for the decision and noticed that part of the label is not in the data. Many would accept the three classes and spend the project wondering why graders disagree.*

**Interviewer:** We have eight years of residents' reports, about 30,000. Isn't that your training set?

**Candidate:** It's a start for positives, with three doubts. The report gives an address, not a photo, so I'd have to find the frame where the hole appears, and the position may be out by a few houses. The date is when somebody complained, not when the hole opened. And I'd want to know who reports. If some neighbourhoods send ten times as many as others with similar roads, a model trained on reports learns where people complain.

**Interviewer:** They do. The hill villages hardly ever report anything.

**Candidate:** Then the absence of a report means nothing there, and I can't use unreported streets as examples of good road. I'd treat reports as positives only, and get the negatives some other way.

*This is the central difficulty, and one factual hint was enough. "The absence means nothing there" is the sentence the interviewer was waiting for.*

**Interviewer:** What other way?

**Candidate:** People looking at photos, and a few inspectors on foot. How much is there to look at, and what can we spend?

**Interviewer:** 2,000 kilometres of road, a photo every five metres, every week. Say 300 hours of grading.

**Candidate:** That's 400,000 photos a week. At about ten seconds a photo, 300 hours is 108,000 gradings. So I can't label one week, never mind a year. How many potholes are there at any time?

**Interviewer:** We think about 800.

**Candidate:** If each shows up in three photos in a row, that's 2,400 photos in 400,000, one in 170. Labelling at random, I'd spend about half an hour per pothole photo. For training I'd rather go where they're likely: the frames near a report, roads with old surfaces, and whatever a first rough model scores highest. I'd store beside each label why the photo was picked.

**Interviewer:** And for testing?

**Candidate:** For testing I need every hole on some stretch of road, found by a method that doesn't depend on the photos. I'd draw one-kilometre stretches at random and have an inspector walk them in the same week. With 0.4 holes per kilometre, 100 kilometres gives me 40 holes. That's... not enough. To know recall to within five points around 80% I'd want about 250 holes, and that's over 600 kilometres on foot.

**Interviewer:** You won't get that.

**Candidate:** No. So I'd accept ten points instead of five, which needs about 62 holes. And I'd divide the roads first. If a third of the kilometres, the old surfaces, hold most of the holes, I'd walk more of those and weight the results back. But I'd keep some kilometres on the new roads and in the hill villages, because those are where I'd otherwise be assuming the answer.

*The arithmetic came out badly, aloud, and the candidate changed the plan and not the numbers. Interviewers remember this moment. The estimate of 62 is a quarter of 250, because the margin has doubled, and it was found without a calculator.*

**Interviewer:** How would you split the data?

**Candidate:** By road, not by photo. Consecutive frames show the same hole, and the same hole appears again next Tuesday. A random split would put frame 11 in training and frame 12 in the test. I'd give each road segment one side and keep it there for all weeks. I'd make the segments long, because two neighbouring ones share a surface.

**Interviewer:** Is that enough?

**Candidate:** I'd also hold out the latest weeks. We'd launch in a season that... actually, that's a bigger problem. When were the photos taken?

**Interviewer:** The cameras went on in April. It's now August.

**Candidate:** Then I have no winter: no frost, no low sun, no wet leaves, and that's when potholes open. No split can test what isn't in the data. I'd say so in the first report, plan to label again in November, and not promise a winter figure before then.

*The candidate started to give the textbook answer, stopped, and asked. Seeing what the data cannot contain matters more than any choice of split.*

**Interviewer:** Two graders look at the same 300 photos and agree on 96%. Are you happy?

**Candidate:** I can't tell yet. If most photos show plain road, they'd agree on 90-odd per cent by saying "no hole" to everything. I'd look at the photos where at least one of them said "hole". If there are 30 of those and they agree on 18, that's 60% on the only ones that matter. Then I'd read the 12 with both graders. I'd expect them to be repaired patches, drain covers and puddles.

**Interviewer:** They are, mostly patches. One of them says a sunken patch is a pothole.

**Candidate:** Then I'd ask the inspector, because it's a question about what gets repaired. Whatever they say goes into the guide with two photos and a new version number, and the 300 get graded again.

**Interviewer:** The photos also show people, front doors and number plates. Any concerns?

**Candidate:** Yes, and I'd settle them before the first photo is stored. The camera should point at the road surface. Faces and plates get blurred on the lorry or on arrival, and a person checks a sample. Photos without a pothole are deleted after a few weeks, unless they're in the labelled set. I'd also write down one thing this data won't be used for: anything about the people who live there. Somebody will suggest using it for parking fines.

**Interviewer:** Somebody already has.

**Candidate:** Then it needs to be in writing, agreed by whoever can say no to them.

**Interviewer:** Suppose it works. A year later, crews go only where the model sends them, and every repair becomes a new training label. Anything to worry about?

**Candidate:** The model would choose its own teachers. A hole it misses is never visited, so it never becomes a label, and the next version is surer still that there's nothing there. I'd keep the residents' reports as a second route, and spend a small fixed part of the inspectors' time on random stretches for ever. If I compare the holes found by the model with those found by residents, the overlap also gives a rough idea of how many both have missed.

**Interviewer:** Rough?

**Candidate:** Too low, probably. The deep holes on busy roads get found by both, so the lists overlap more than independent ones would.

*The candidate closes the loop with the same concern as at the start: which rows never get a label. Knowing the direction of the bias, without being asked for a formula, is a senior answer.*

**Interviewer:** If you could have only one thing from the council before starting?

**Candidate:** A morning on a lorry. I've been guessing about what the camera sees, how dirty the lens gets, and whether the driver swerves round the holes, which would put them at the edge of every picture.

## In an interview

When data comes up, say where the labels come from, how noisy they are, and how you would measure that. Then say how you would split, and why random is or is not enough. Interviewers listen for selection bias, delayed labels and leakage across the split, so name them before you are asked.

**"You have millions of implicit labels and a budget for 5,000 expert labels. How do you use them?"** Train on the implicit labels, which are plentiful and rough. Spend the expert labels on a careful test set drawn from the population the model will actually face, including rows the implicit labels never cover, and keep a few hundred as gold items to check graders. If budget remains, label the cases where the implicit label and the model disagree most, which teaches the most per label.

**"Your graders reach a kappa of 0.45. What do you do?"** Find which pairs of labels they confuse, read those items together, and sharpen the guide with real examples. If the confusion is between neighbouring grades, consider merging them, or scoring the grade as a number where near misses count less. Only after kappa improves would I label at scale.

**"Why not just split at random?"** Because the model will meet new weeks and new sellers. A random split puts the same seller and the same week on both sides, so the test measures memory, not generalisation. I would split by time, keep each seller on one side, and check that duplicates do not cross the line.

**"You trained on downsampled data and the probabilities look too high. Why?"** Because the training mix had far more positives than the real world. Multiply the odds by the share of negatives kept. The ranking is unaffected, so only the uses that need real probabilities are wrong.

**"How do you handle a user's request to delete their data?"** Remove their rows from the stored data and from future training sets, and record which models were trained on them. Whether existing models must be retrained depends on the law and the promise made to users; a regular retraining schedule makes the answer easy. I would also filter every new data set against the list of closed accounts at the moment it is built, because old copies find their way back.

**"Would you rather have ten times the data or cleaner labels?"** I would ask what kind of errors the labels have. If they are careless, more data repairs them, and a label that is wrong one time in ten still carries most of its value. If the same sort of item is always wrong, ten times the data teaches the mistake ten times. Then I would fix the source, or pay for a few hundred careful labels of exactly that sort.

**"Can we use a large language model to label everything?"** As one more labeller, yes. I would have experts label a random few hundred items, measure the model against them class by class, and read its errors to see whether they can be described in a sentence. For a total or a rate, I would correct the model's answer with the expert sample. The test set stays with people. A model tested on labels from its own relative will look better than it is.

**"All five graders agree. So the labels are right?"** They are consistent. If the guide is wrong, or the fault does not show in a photo, everyone will agree on the wrong answer, and no statistic made from their votes can reveal it. I want a small sample judged by a different route, such as the garment in the hand.

**"There are only 200 positive examples. What now?"** First I would find out how they were found, because that says which kinds are missing. Then look for more by cheap routes, such as rules, items near the known ones and reports, noting the route. For training, keep every positive and a share of the negatives, and correct the probabilities. For testing, be frank about the range: with 100 positives, a recall of 80% is known to within about eight points.

**"Negatives are free, since everything unlabelled is a negative. Agreed?"** Only if somebody would have noticed a positive. For leaks, faults and fraud, unlabelled means unknown. I would sample some of it and check by hand. If one unlabelled item in fifty turns out positive, that may be harmless for training and it is serious for measuring recall.

**"Test accuracy jumped from 84% to 93% after a data refresh. What do you check?"** Copies and people on both sides of the split, first. Then what changed between the two versions: row counts, joins, the share of each label, the version of the guide. Then whether a tiny model that sees only file sizes, identifiers and times does well. I would look at the training code last.

**"How do you decide that you have enough labels?"** For testing, from the width of the range I need on the rarest class I care about. For training, I would train on a half, three quarters and all of the data and look at the slope. If the last quarter brought nothing, more of the *same* rows will not help, but rows from a group that does badly still might.

**"A stakeholder relabels the examples the model got wrong, and accuracy goes up. Fair?"** Not yet. Correcting only the model's apparent errors can only raise its score. Reread the same number of rows that it got right as well, without showing which are which, and score every candidate on the corrected set. Often the relabelling was justified. The way it was selected was not.

**"What would you put in a labelling guide first?"** The sentence that says what the label is for. Graders who know that a wrong *good* leads to a refund settle half of the borderline cases themselves, in the right direction. After that, the borders, with pictures, and what to do when the photo does not show enough.

## Try it

1. Two people label 50 items. Both say "yes" to the same 40 and "no" to the same 5, and they split on the other 5. Is that good agreement?
2. You are predicting next week's sales for 200 shops. How would you split three years of data?
3. A model trained with 5% of the negatives kept gives a probability of 0.5. What is the corrected probability?
4. Three graders vote *good*, *worn* and *good*. Another item gets *good*, *worn* and *damaged*. What does `settle` return for each, and what happens next?
5. Return labels take 30 days. Today is day 400, and you have sales from day 1. You want 60 days of validation and 60 days of test, with an honest gap. Which days go where?
6. On a yes-or-no question, Kit and Lena agree on 66% of items, Kit and Mo on 58%, and Lena and Mo on 54%. How accurate is each? What would you conclude if you learned that Mo sits next to Lena and asks her when he is unsure?
7. An old classifier flags 9% of listings. It is known to catch 70% of damaged items and to flag 2% of fine ones. What share is damaged? Next month it flags 1.5%. What does the formula say then, and what do you conclude?
8. Hospital porters report 120 broken wheelchairs in a year, and an annual inspection finds 90, of which 36 had been reported. Roughly how many were broken, and how many did nobody find? In which direction is the estimate likely to be wrong?
9. A supplier sells labels at 1 penny each that are wrong 25% of the time. Your graders' labels cost 7 pence and are, for this purpose, always right. Which is the better buy for training? What would you check before signing?
10. How would you split the data for each of these? (a) Predicting which of a laundry's own machines will fail next month. (b) Recognising leaf diseases from photos taken on 30 farms, for sale to other farms. (c) Judging how hard a children's book is to read, where many books belong to series.
11. Write a function that computes kappa for every pair of graders on the items they share, lowest first, and try it on the votes of Asha, Ben, Cleo, Dev and Eli. What does the lowest pair tell you?
12. `copy_groups` files each code on eight shelves of one byte. Suppose a limit of 3 bits were enough. How would you cut up the 64 bits, and how many comparisons would each of 2 million photos need, compared with now?
13. You have 10,000 gradings to spend on a question where about 5% of the items are positive. Divide them between testing and training.
14. A manager asks for the table of votes, to see which two graders are slowest. What do you say?

## Worked answers

**1.** Observed agreement is $45 / 50 = 0.9$. If the first person said "yes" on all 5 split items, they said "yes" 45 times and "no" 5 times, and the second said "yes" 40 times and "no" 10 times. Chance agreement is $(45 \times 40 + 5 \times 10) / 2{,}500 = 0.74$, so $\kappa = 0.16 / 0.26 \approx 0.62$. If the 5 splits went 3 one way and 2 the other, $\kappa$ is about 0.61, almost the same. So 90% agreement shrinks to a moderate kappa, because "yes" is so common that chance alone explains much of it. Read the 5 split items together before labelling more.

**2.** Hold out the last few months as the test set, for example the final 13 weeks, and the 13 weeks before that for validation. Within the training period, use walk-forward evaluation with a one-week horizon, because the real task is always "next week". All 200 shops appear in every period, which is right, because the model will predict for the same shops. If new shops open, also test on a few shops held out entirely with `side_for`, since a new shop has no history of its own.

**3.** The odds are $0.5 / 0.5 = 1$. Multiplied by 0.05, they are 0.05, so the corrected probability is $0.05 / 1.05 \approx 0.048$.

**4.** The first returns *good*, with two votes of three. The second returns `None`: each grade has one vote, so there is a tie and no majority. The item goes to an expert, and it is worth adding to the list of borderline examples for the next version of the guide.

**5.** First keep only matured rows: `matured(rows, 400, 30)` keeps sales up to day 370. Test on the last 60 matured days, so `test_from = 311`. With `gap=30`, validation must end before day 281, so take `valid_from = 221` for days 221 to 280. Training is then everything before day 191. `split_by_time(rows, 221, 311, gap=30)` gives exactly this, and drops days 191 to 220 and 281 to 310. When the settings are chosen, retrain on days 1 to 280 and report the test score once. Sales from days 371 to 400 are still useful for watching inputs and predictions.

**6.** The products of edges are $0.32$, $0.16$ and $0.08$. Kit's edge is $\sqrt{0.32 \times 0.16 / 0.08} = 0.8$, Lena's $\sqrt{0.32 \times 0.08 / 0.16} = 0.4$ and Mo's $\sqrt{0.16 \times 0.08 / 0.32} = 0.2$, so they are right 90%, 70% and 60% of the time. If Mo copies Lena, their agreement of 54% is partly borrowed and the method's assumption fails. Two people who copy each other look accurate to it, because it reads their agreement as evidence. Here the true edges of both would be lower than computed. Move one of the desks, and collect the votes again.

**7.** $(0.09 - 0.02) / (0.70 - 0.02) = 0.103$, so about 10%. For 1.5% the formula gives $-0.005 / 0.68$, a negative share. Since even a site without a single damaged item should show 2% flagged, one of the known error rates is no longer true. Perhaps the photos changed, or a filter now runs before the classifier. An impossible answer is the formula's most useful output: measure the two rates again.

**8.** `estimate_total(120, 90, 36)` gives about 297 broken wheelchairs, with a range from roughly 236 to 357. The lists contain $120 + 90 - 36 = 174$ different chairs, so about 120 were found by nobody. The estimate is probably too low. A chair with a missing wheel is noticed by everybody, and one whose brake slips by nobody, so the two lists overlap more than independent lists would.

**9.** With 25% wrong, it takes $1/(1 - 0.5)^2 = 4$ labels to replace a true one, so 4 pence buys what your graders sell for 7, or a little less if the floor is optimistic. Before signing, have 300 of the supplier's labels checked and read the 75 or so mistakes. If they are of every sort, buy. If they are nearly all of one sort, the labels will teach that sort, and the price does not matter. Buy none of them for the test set.

**10.** (a) By time only. The same machines will be running next month, so they belong on both sides, with a gap as long as the prediction horizon. (b) By farm. A buyer's farm is one the model has never seen, and photos from one farm share a camera, a soil and an outbreak. Thirty farms are thirty observations, so hold out each fifth of them in turn. (c) By series, and better by author. A book from the same series has the same names and the same vocabulary, and the model would recognise the family and not the difficulty.

**11.** Collect, for each pair, the items that both graded.

### Python
```python
from itertools import combinations


def pair_kappas(votes, fewest=30):
    """(kappa, items shared, first person, second person) for every pair, lowest first."""
    shared = {}
    for v in votes:
        for a, b in combinations(sorted(v), 2):
            shared.setdefault((a, b), []).append((v[a], v[b]))
    return sorted((kappa(*zip(*pairs)), len(pairs), a, b)
                  for (a, b), pairs in shared.items() if len(pairs) >= fewest)
```

On the 2,000 made-up items, the four lowest pairs are the four that contain Eli, from 0.24 with Cleo to 0.34 with Asha, and each rests on about 600 shared items. The common name in the worst pairs is the person to talk to. The fifth is a different story: Cleo and Dev reach only 0.37 with each other, while both reach more than 0.5 with Asha and with Ben. Neither is careless. One is strict and one is kind, and the table of habits shows it where a single number cannot.

**12.** Two codes that differ in at most 3 bits must agree on at least one of *four* pieces, so cut the 64 bits into four pieces of 16. Each shelf then holds one photo in 65,536 if the values are evenly spread. With eight shelves of one byte, a photo meets $2{,}000{,}000 \times 8 / 256 = 62{,}500$ others. With four shelves of 16 bits it meets $2{,}000{,}000 \times 4 / 65{,}536 \approx 122$. The price is that cropped copies are missed: in the table of edits, a 4% crop moved the code by 4 bits in the middle case.

**13.** Test first. To know a recall near 80% to within 10 points takes `rows_needed(0.8, 0.1)`, 62 positives, so about 1,240 random items at 5%. Graded twice, with a third opinion on a tenth, that is about 2,600 gradings. The remaining 7,400 go to training, once each: a third on random items and the rest on the least sure ones, in batches, with the reason stored beside each. If the first random batch shows 2% positives instead of 5%, stop and work it out again, because the test set needs two and a half times as many items.

**14.** Ask what the decision is. The table was collected to improve labels, the graders were told so, and seconds per item say little about value: the slowest grader may be the one who gets the seams right. Offer what the data can honestly support, such as whether the piece of work is on schedule and which borders of the guide slow everybody down. If there is a real concern about one person, that is a conversation with that person. And if the answer is that the table will be used anyway, tell the graders before it happens and not after.

## Summary

Labels come from behaviour, experts, rules and time, and each brings its own errors. Ask which rows an earlier decision removed, and pay for a small random sample to see them. Write a short guide with real borderline examples, ask for facts and compute the verdict where you can, and number every version. Measure agreement with kappa, look for the pair of labels behind most disagreements, and remember that a round of 200 items can mislead by several points and that no vote reveals a mistake everyone shares.

Careless errors wash out with more data. Consistent errors are learned, so ask of every source whether its mistakes can be described. Rules, older models and cheap graders are useful for direction and for bulk; a few hundred careful, random labels supply the scale, correct the totals and test the result. Let a model choose what to label next, and point at labels to reread, but never measure on what it chose.

Read the data yourself and profile every field. Split by time, by person and by copy, in the way the model will be used, because the wrong split can choose the wrong model. Size the test by its rarest class. When an answer is rare, rebalance the training set, keep the test natural and correct the probabilities, and use two independent lists to estimate what nobody has found. Train only on rows whose labels are final, and choose them by age, never by answer.

Keep votes as events, name each version by its contents, count the rows before and after every join, and publish what changed. Treat people's data as borrowed: use it for its purpose, keep only what you need, remember that ordinary fields identify people together, and filter out those who left every time you build. Then write it all down, faults first.
