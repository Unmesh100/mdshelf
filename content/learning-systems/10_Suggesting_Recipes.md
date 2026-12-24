# 10. Suggesting Recipes

A cooking app has 200,000 recipes and 3 million people. The home screen has room for ten. Which ten?

This chapter designs the system that picks them. It is a *recommender*: a system that chooses, from far more items than anyone could browse, the few most worth showing to one person at one moment. It follows the funnel from Chapter 6 (find candidates cheaply, rank them carefully, then adjust the list) and spends most of its time on what is particular to food: what success means, allergies, the time of day, variety and new recipes.

## Clarifying the problem

**Interviewer:** Design the home screen suggestions for a cooking app.
**Candidate:** What can people do with a recipe?
**Interviewer:** Open it, save it, rate it, and use cooking mode, which keeps the screen on and shows one step at a time.
**Candidate:** Do we know about allergies and diets?
**Interviewer:** People can declare them in settings. About 15% have.
**Candidate:** Where do recipes come from?
**Interviewer:** Our editors, and members who upload their own. About 150 new ones a day.
**Candidate:** Are any placements paid for?
**Interviewer:** Not on the home screen.
**Candidate:** If someone taps "not this", how soon must it disappear?
**Interviewer:** By the next time they open the screen.

These answers, and every number about the app in this chapter, are illustrative.

## Requirements

| Functional | Non-functional |
| --- | --- |
| Ten recipes each time the home screen opens | 200 ms at the 99th percentile, measured at the server |
| Never show a recipe containing a declared allergen | No exceptions, checked by an independent audit |
| Act on "not this" by the next screen | If anything fails, show a popular list instead |
| A varied list, not ten versions of one dish | Dietary data stored apart and used only for filtering |
| Give new recipes a fair chance | Ranker retrained daily, tastes nightly |
| Work for someone who joined a minute ago | Every list logged with positions and model versions |

## Rough numbers

About 600,000 of the 3 million people open the app on a typical day, 1.5 times each: 900,000 home screens a day, about 10 a second. Cooking has a clock, though. The two hours before dinner carry about 30% of the day's traffic, around 37 a second, and the busiest minutes twice that. Plan for 100 a second.

Each request ranks about 500 candidates. A boosted-tree model scores 500 recipes in a few milliseconds on one processor core, so the model itself needs under one core at peak. As Chapter 6 warns, the time goes on fetching facts, not on arithmetic.

Embeddings, lists of 32 numbers per recipe described below, take $200{,}000 \times 32 \times 4$ bytes, about 26 MB, so every server can hold all of them. For 3 million people the same is 384 MB, which belongs in a fast key-value store.

The event log is the largest thing: about 40 events per active person a day, 24 million events, 3.6 GB a day at 150 bytes each. Of 9 million recipes shown daily, about 450,000 are opened and about 60,000 cooked. Those 60,000 are the strongest labels the system gets.

## What are we hoping for?

Clicks are easy to count, and they favour glossy photos of cake. The app does well when people *cook*. Look for stronger signs: staying on the recipe with the screen on for about as long as it takes to cook, saving it, rating it, coming back to it. Combine them into one score, with weights agreed with the product team, and cooking weighted far above a click.

### Python
```python
SIGNAL_WEIGHTS = {"open": 1, "return": 2, "save": 3, "rate_good": 6,
                  "rate_bad": -6, "cook": 10, "not_this": -10}


def cook_score(events, recipe_minutes, weights=SIGNAL_WEIGHTS):
    """One graded label for a person and a recipe, from what they did with it.

    events: (kind, value) pairs. "cook_mode" carries minutes in cooking mode,
    which count as cooking from half the recipe's own time, and never below 10.
    "rating" carries stars from 1 to 5. Each kind of signal counts once.
    """
    kinds = set()
    for kind, value in events:
        if kind == "cook_mode":
            if value >= max(10, recipe_minutes / 2):
                kinds.add("cook")
        elif kind == "rating":
            kinds.add("rate_good" if value >= 4 else "rate_bad" if value <= 2 else "rate_ok")
        else:
            kinds.add(kind)
    return sum(weights.get(kind, 0) for kind in kinds)
```

Four sessions show how it works.

| What happened | Recipe time | Signals counted | Score |
| --- | --- | --- | --- |
| Opened, 34 minutes in cooking mode, rated 5 stars | 40 min | open, cook, rate_good | 17 |
| Opened twice and saved | 40 min | open, save | 4 |
| Opened, 12 minutes in cooking mode | 15 min | open, cook | 11 |
| Opened, 12 minutes in cooking mode | 60 min | open | 1 |

Each kind counts once, so opening a recipe five times is not five times the evidence, and nobody can push a recipe up by tapping it repeatedly. The cooking threshold is relative to the recipe. A fixed rule such as half an hour in cooking mode would never count a 15-minute stir-fry as cooked, and the system would learn to avoid quick recipes, which are exactly what people want on a weekday evening.

The weights are a statement of the goal, not a prediction, which is why they are agreed with the product team rather than learned. Check that the ranking does not hang on their exact values: train with cooking weighted 8 and 15 instead of 10, and if the lists barely change, the argument about weights can stop.

Offline and online, the measures follow from the score.

| Measure | Stage | Meaning |
| --- | --- | --- |
| Recall of candidates | Offline | Share of next week's cooked recipes that some source would have found |
| NDCG at 10, with cook scores as gains | Offline | Whether the ranker puts cooked recipes near the top (Chapter 5) |
| Cooking sessions per weekly active person | Online, primary | Are people cooking more? |
| "Not this" rate, share of new recipes shown | Online, guardrails | Annoyance, and fairness to new recipes |
| Allergen violations | Audit | Must be zero |

## Data and labels

Every list the app shows is logged: the person, the time, the ten recipes, their positions and the model versions. So is whether each item was really *seen*, meaning at least half of it was on screen for at least a second. A recipe in slot 9 that nobody scrolled to is not evidence of anything. Seen and ignored is a weak negative; unseen is no label at all. Each seen recipe becomes one training row: the person, the recipe and the moment, with every fact computed as of the moment the list was built, as Chapter 3 insists, and the session's cook score as the label.

Labels arrive late. Cooking is known within the hour, but ratings come days later. Finalise a session's labels after three days, as Chapter 2 describes for late labels, and train on the eight weeks before that.

Allergies and diets are health information. Store them apart from behaviour, use them only as filters, never as ranking features or for advertising, and delete them when someone removes them from their settings.

## Finding candidates

Use several simple sources side by side:

- **People like you.** Recipes liked by people with similar taste.
- **More like this.** Recipes similar to the last few you cooked.
- **In season and nearby.** Popular this week in your region.
- **New.** Recent recipes that have had little chance so far.

For the first, learn a list of numbers for every person and every recipe, so that a high dot product means a good match. The nearest recipes can be found in a few milliseconds with an approximate index.

These lists are called *embeddings*. Suppose, with three numbers, a person is $(0.9, 0.1, -0.4)$, a chickpea curry is $(0.8, 0.0, -0.2)$ and a chocolate tart is $(-0.1, 0.9, 0.5)$. The dot product with the curry is $0.72 + 0 + 0.08 = 0.80$, and with the tart $-0.09 + 0.09 - 0.20 = -0.20$, so the curry is the better match. You might read the first number as a liking for spice and the second for sweet things, but learned numbers have no names; only their products mean anything.

### Python
```python
import heapq
import math
import random


def fit_tastes(cooked, recipes, dims=8, epochs=30, rate=0.05, negatives=3, seed=0):
    """Learn a list of numbers for each person and recipe from who cooked what.

    cooked: (person, recipe) pairs. Each pair is pushed towards a high dot
    product, and `negatives` random recipes per pair towards a low one.
    """
    rng = random.Random(seed)
    recipes = sorted(recipes)
    def start():
        return [rng.gauss(0, 0.1) for _ in range(dims)]
    people = {person: start() for person in sorted({p for p, _ in cooked})}
    items = {recipe: start() for recipe in recipes}
    pairs = sorted(cooked)
    for _ in range(epochs):
        rng.shuffle(pairs)
        for person, recipe in pairs:
            u = people[person]
            for other, target in [(recipe, 1)] + [(rng.choice(recipes), 0) for _ in range(negatives)]:
                v = items[other]
                dot = max(-30.0, min(30.0, sum(a * b for a, b in zip(u, v))))
                step = rate * (target - 1 / (1 + math.exp(-dot)))
                for k in range(dims):
                    u[k], v[k] = u[k] + step * v[k], v[k] + step * u[k]
    return people, items


def nearest(vector, table, k=10, exclude=()):
    """The k names in table (name -> vector) with the largest dot product with vector."""
    skip = set(exclude)
    scored = ((sum(a * b for a, b in zip(vector, v)), name) for name, v in table.items() if name not in skip)
    return [name for _, name in heapq.nlargest(k, scored)]
```

`fit_tastes` turns each dot product into a probability with the logistic function and nudges both lists so that the probability moves towards 1 for a recipe the person cooked and towards 0 for a few recipes drawn at random. Random recipes are mostly ones the person never cooked, which makes them a fair stand-in for "not chosen". This is *matrix factorisation* with *negative sampling*, and real systems run the same idea on billions of pairs with better optimisers. On a test with 40 people split between two tastes, each holding back one cooked recipe, every held-back recipe scored above all ten recipes of the other taste.

`nearest` scores every recipe and keeps the best k with a heap, in time proportional to the number of recipes. With 200,000 recipes of 32 numbers, that is 6.4 million multiplications per request: possible, but wasteful at 100 requests a second. An *approximate nearest-neighbour index* groups similar vectors ahead of time and searches only the promising groups, which finds nearly all of the true top 500 in a millisecond or two. "Nearly" is measured: compare the index's answers with exact search for a sample of people every night.

The sources must then be mixed into one list of about 500, without repeats.

### Python
```python
def merge_candidates(sources, limit):
    """Interleave ranked lists from several sources, without repeats, up to `limit`.

    sources: list of (name, ranked recipes, how many to take per turn).
    Returns (recipe, source) pairs. A source that runs dry stops taking turns.
    """
    queues = [(name, iter(recipes), per_turn) for name, recipes, per_turn in sources]
    seen, taken = set(), []
    while queues and len(taken) < limit:
        still = []
        for name, queue, per_turn in queues:
            got = 0
            for recipe in queue:
                if recipe in seen:
                    continue
                seen.add(recipe)
                taken.append((recipe, name))
                got += 1
                if got == per_turn or len(taken) == limit:
                    break
            if got == per_turn:
                still.append((name, queue, per_turn))
            if len(taken) == limit:
                break
        queues = still
    return taken
```

Trace it with four sources and a limit of 9: "people like you" gives r1 to r6 and takes 3 a turn; "more like this" gives r2, r7, r8 and takes 2; "popular" gives r1, r9, r10, r11 and takes 1; "new" gives r12 and takes 1. In the first turn, the first source takes r1, r2 and r3. The second skips r2, already taken, and takes r7 and r8. Popular skips r1 and takes r9, and new takes r12. In the second turn the first source takes r4 and r5 and the limit is reached. Each candidate keeps the name of its source, which the ranker uses as a feature and which lets you measure each source's recall separately: if "new" never produces a cooked recipe, its share is too large or its recipes are poor.

## Ranking them

A model scores a few hundred candidates using facts about the person, the recipe and the moment. Tuesday at 18:00 calls for something quick. Sunday morning does not. That one fact, the time available, often helps more than another layer in the network.

| Facts about | Examples |
| --- | --- |
| The person | Cooks per week, usual cooking time on weekdays, saved cuisines, skill shown by past recipes |
| The recipe | Total and active time, ingredients, cuisine, cook rate in the last 30 days, steadied as in Chapter 3 |
| The moment | Weekday, minutes until the person's usual dinner time, season, local weather |
| Person and recipe together | Taste dot product, overlap with recently cooked ingredients, recipe time over time available |

The last row often carries the most signal. Take a person who usually eats at 19:00. On Tuesday at 18:00 they have about 60 minutes, so a 35-minute curry has a time ratio of 0.6 and a three-hour roast of 3. On Sunday at 10:00, both fit. No fact about the person or the recipe alone captures that; their combination does.

Climb the ladder of Chapter 4. The baseline is the most cooked recipes in the person's region this week, after filters. Logistic regression on a few dozen facts is next, then boosted trees trained on the cook score with a ranking objective, which learns to order recipes within one screen rather than to predict each score exactly. A neural ranker is worth trying only once the trees have run out of better facts. Train on eight weeks of seen recipes and test on the following week, never on a random split, because tastes and seasons move.

## Rules, not predictions

Some things are rules, not predictions. If someone is allergic to nuts, no score should be able to bring nuts back.

Allergens hide inside other ingredients, so the filter must look inside them.

### Python
```python
def safe_for(ingredients, avoid, parts, known=None):
    """True if no ingredient is, or is made from, anything in `avoid`.

    parts maps an ingredient to what it is made from or belongs to, such as
    "frangipane" -> ["ground almonds", "butter", "sugar", "egg"] and
    "ground almonds" -> ["tree nuts"]. If `known` is given, any ingredient
    outside it makes the recipe unsafe, because nobody has checked it.
    """
    stack, seen = list(ingredients), set()
    while stack:
        item = stack.pop()
        if item in avoid or (known is not None and item not in known):
            return False
        if item not in seen:
            seen.add(item)
            stack.extend(parts.get(item, ()))
    return True
```

The search follows every "made from" link until it finds something to avoid or runs out, and `seen` stops it looping if the catalogue has a cycle. A Bakewell tart lists flour, butter, raspberry jam and frangipane. For someone avoiding tree nuts, frangipane leads to ground almonds, and ground almonds to tree nuts: unsafe, though no nut appears in the ingredient list. A Caesar salad lists lettuce, croutons and Caesar dressing; the dressing contains Worcestershire sauce, which contains anchovies, which are fish. The `known` check matters for recipes members upload: "Nan's special sauce" is in nobody's catalogue, so for anyone with a declared allergy the recipe is hidden until a person maps it.

The filter runs after the candidates are merged and again just before the list is sent, so that no later step can reintroduce a recipe. Other rules sit beside it: hide anything the person said "not this" to, hide what they cooked in the last 14 days unless they saved it, and respect a declared diet such as vegetarian, which needs the same search, since gelatine and most Worcestershire sauce are not vegetarian.

## The whole design

![A funnel. 200,000 recipes feed four candidate sources: people like you, more like this, popular nearby and new recipes. Their results are merged into 500 and filtered for allergies and diets, ranked with facts about the person, the recipe and the moment, then built into a varied list and filtered again, giving ten recipes. At the side, nightly jobs build tastes and the index; an event stream keeps popularity and recent actions fresh and feeds a feature store read by the ranker; every list shown is logged and flows back into the stream.](10-recipe-funnel.svg)
<p align="center">Figure 1: From 200,000 recipes to ten. Each stage is cheaper per recipe than the next and handles more recipes.</p>

The service has one call.

```text
GET /home?person_id=...&local_time=...&region=...
  response: list_id, model_versions,
            recipes [(recipe_id, source, reason) x 10]
```

The `list_id` ties every later tap, cook and rating to the exact list, positions and versions that produced it, which is what turns the log into training data. A request spends its 200 milliseconds roughly like this.

| Step | Time |
| --- | --- |
| Fetch profile, taste vector, declared allergies | 15 ms |
| Four candidate sources, in parallel | 40 ms |
| Merge and filter 500 candidates | 5 ms |
| Fetch features for 500 recipes | 40 ms |
| Rank | 20 ms |
| Build the varied list, filter again, log | 10 ms |
| Total, with room to spare | about 130 ms |

Most work is done before anyone asks. Tastes are trained and the index rebuilt each night; popularity by region is recounted every few minutes from the event stream; recipe features are refreshed hourly. Only the person's last few actions and the moment are truly fresh, and they are what make "not this" and "Tuesday at 18:00" work.

Each source has a time limit; a source that misses it is skipped, and the list is built from the others. If the ranker fails, the popular-nearby list, filtered for the person's allergies, is shown in its own order. If the whole service fails, the app shows a list cached on the phone from its last visit. A plain list is better than an empty screen.

## Deep dive: ten good items, not one good item ten times

If you take the ten highest scores, you may show ten pasta dishes. Build the list one item at a time. At each step, take the recipe with the best balance between its own score and how different it is from those already chosen.

### Python
```python
def varied_list(scores, similarity, size, balance=0.7):
    """scores: name -> score. similarity(a, b) is from 0 to 1."""
    chosen, left = [], dict(scores)
    while left and len(chosen) < size:
        def value(name):
            closest = max((similarity(name, other) for other in chosen), default=0)
            return balance * left[name] - (1 - balance) * closest
        best = max(sorted(left), key=value)
        chosen.append(best)
        del left[best]
    return chosen
```

With a balance of 1 this is a plain ranking. Lower values give more variety. The right value comes from an experiment, not from an argument.

This greedy method is known as *maximal marginal relevance*. Each candidate's value is its score, discounted by its similarity to the *closest* recipe already chosen; sorting the names first makes ties go to the alphabetically first. Trace it on five candidates, with similarity measured as shared tags over all tags of the pair.

| Recipe | Score | Tags |
| --- | --- | --- |
| carbonara | 0.92 | pasta, italian, quick |
| arrabbiata | 0.90 | pasta, italian, vegetarian, quick |
| chicken tikka | 0.85 | curry, indian |
| lentil soup | 0.70 | soup, vegetarian |
| fish tacos | 0.66 | mexican, fish, quick |

![Four rounds of choosing. Round one takes carbonara on score alone. In round two arrabbiata's value falls from 0.630 to 0.405 because it shares three of four tags with carbonara, so chicken tikka wins with 0.595. Round three takes lentil soup at 0.490. Round four takes arrabbiata at 0.405, just ahead of fish tacos at 0.402.](10-varied-trace.svg)
<p align="center">Figure 2: The varied list, step by step. Each value is 0.7 times the score minus 0.3 times the similarity to the closest recipe already chosen.</p>

Round one takes carbonara, worth $0.7 \times 0.92 = 0.644$. In round two, arrabbiata shares three of the four tags the pair has between them, a similarity of 0.75, so its value is $0.63 - 0.3 \times 0.75 = 0.405$, and chicken tikka wins at $0.595$. Lentil soup follows at 0.49. In round four, arrabbiata at 0.405 just beats fish tacos at $0.462 - 0.3 \times 0.2 = 0.402$. The plain ranking would have shown two pasta dishes first; the varied list shows four different meals.

Each round compares every remaining candidate with every chosen one, so building a list of 10 from 500 takes fewer than $10 \times 500 \times 10 = 50{,}000$ similarity checks, cheap next to fetching features. Use it on the top 50 after ranking, not on all 500; a recipe ranked 400th should not reach the screen merely by being different. Variety also matters across days: a recipe shown three times and ignored should be pushed down, or the screen goes stale.

## Deep dive: starting from nothing

- **A new person:** ask two quick questions about diet and time, then show popular recipes from varied groups. A few taps teach the system a lot.
- **A new recipe:** use its ingredients, method and photo to place it near similar ones, and give it a small guaranteed number of views.

For the new person, the two answers fill the most useful facts at once: dietary filters, and a usual cooking time to compare recipes with. Until they cook something, the taste source is empty, and the merge fills its share from the other sources. After three or four actions, their taste vector can be estimated from the recipes they touched, without waiting for the nightly job, by averaging those recipes' vectors.

For the new recipe, its *content*, meaning ingredients, tags and method, gives it a place: a small model trained on existing recipes predicts a taste vector from content, so a new tagine lands near other tagines. Then it needs evidence. One slot in ten, on a share of screens, is reserved for recipes under two weeks old, and a *bandit* decides which new recipe gets it. Thompson sampling is a simple one: for each recipe, draw a plausible cook rate from what has been seen so far, and show the recipe with the highest draw.

### Python
```python
def pick_new_recipe(stats, rng, prior=(1, 99)):
    """Choose a new recipe for the reserved slot.

    stats maps a recipe to (cooks, shows). Each draws a plausible cook rate from
    a Beta distribution that starts from `prior`, as if every recipe had already
    been cooked once in 100 shows. Recipes with few shows draw widely.
    """
    a, b = prior
    return max(sorted(stats), key=lambda r: rng.betavariate(stats[r][0] + a, stats[r][1] - stats[r][0] + b))
```

The *prior* says what to believe before any evidence. Across the app, about 0.7% of shown recipes are cooked, so a prior worth 100 shows at 1% is a fair, slightly hopeful start. A recipe cooked 6 times in 300 shows draws around 1.75%. One cooked once in 300 draws around 0.5%, so it rarely wins. An untried recipe draws around 1%, but widely, sometimes above 2%. In a simulation with those three, the strong recipe took about three-quarters of the slots, the untried one about a fifth, and the weak one about 2%. Recipes earn their place, and none is dismissed without a trial. Without the prior, an untried recipe would draw uniformly between 0 and 100% and win nearly every time.

## Deep dive: position bias

The first item gets more taps because it is first. If you train on taps alone, the model learns to repeat its own order. Give the position to the model as a feature during training, and set it to a fixed value when serving.

To see how large the effect is, shuffle the order of the ten recipes for a random 1% of screens. In that slice every recipe is equally likely in every position, so differences between positions are the position's doing alone.

### Python
```python
def position_effect(shown, tapped):
    """From screens with shuffled order: each position's tap rate relative to the first.

    shown[p] and tapped[p] count views and taps at position p, where 0 is the top.
    """
    top = tapped[0] / shown[0]
    return [(t / s) / top for s, t in zip(shown, tapped)]
```

Suppose each position was seen 50,000 times in the shuffled slice, with 4,000 taps at the top, 3,300 second, and so on down to 1,200 at tenth. The effects are 1, 0.825, 0.69, 0.575, 0.5, 0.44, 0.39, 0.35, 0.325 and 0.3. A recipe in tenth place gets less than a third of the taps it would get at the top, whatever it is.

![Ten bars for positions 1 to 10, falling from 1.0 at the top position to 0.30 at the tenth.](10-position-effect.svg)
<p align="center">Figure 3: Tap rate by position relative to the top, measured on screens whose order was shuffled.</p>

There are three ways to use this.

| Method | How | Good | Weak |
| --- | --- | --- | --- |
| Position as a feature | Train with it; serve with position fixed at 1 | Simple, uses all data | Assumes the effect is the same for every recipe |
| Weight by the effect | Count a tap at position $p$ as $1/\text{effect}_p$ taps | Removes the bias directly | Large weights at low positions; cap them, say at 5 |
| Train on the shuffled slice only | Use only screens with random order | Unbiased | Only 1% of the data |

Weighting by the effect is *inverse propensity weighting*: a tap at tenth place counts as $1/0.3 \approx 3.3$ taps at the top. Most teams use the first or second method on all the data, and keep the shuffled slice to check that the correction works. The slice costs a little, since some people see a worse order, but it is the most honest data the system has, as Chapter 7 says of exploration.

## Deep dive: one birthday cake

Someone cooks an elaborate cake for a child's birthday. A system that counts every cook equally now believes they love baking and suggests cakes for months. Two defences work together.

First, interest fades. Weight each event by how recent it is, so that an event loses half its weight every two weeks.

### Python
```python
def faded_interest(events, now, half_life=14):
    """Interest per tag, where an event loses half its weight every `half_life` days.

    events: (day, tag, weight) triples. Events after `now` are ignored.
    """
    interest = {}
    for day, tag, weight in events:
        if day <= now:
            interest[tag] = interest.get(tag, 0.0) + weight * 0.5 ** ((now - day) / half_life)
    return interest
```

The cake, with weight 10 on day 0, is worth about 7.1 a week later and about 0.5 after 60 days. Someone who cooks curry twice a week keeps a curry interest of about 58, because new cooks keep arriving. One-off events fade on their own; habits renew themselves.

Second, recognise occasions. Recipes tagged birthday, Christmas or party can be kept out of long-term taste altogether and used only near the right dates. A small "cooking for an occasion?" question after an unusual cook, and the "not this" button, let people say so themselves, which beats any guess.

Shared accounts are the same problem in another form: a parent's weeknight dinners and a teenager's pancakes in one profile. A taste vector averages them into something neither wants. Keeping a few separate "moods", clusters of the account's own cooking, and drawing candidates from each, serves both.

## Deep dive: is it good for people?

A system that aims for time in the app will find ways to keep people scrolling. Ask in surveys whether people liked what they cooked. Let them say "not this" and see it take effect at once. That button gives better data than a thousand skipped items.

"At once" is a design constraint. The tap is written to a small per-person store that the service reads on every request, removing that recipe for 30 days and lowering similar ones, without waiting for the nightly job. Sending the tap through the event stream instead would let the recipe appear once more on the next screen, which is exactly what makes people stop using the button.

A short survey to a random 1% of people who cooked a suggested recipe, "Would you make this again?", gives a measure that cannot be gamed by photos or titles. When it and the cook score disagree, the survey wins, and the weights are revisited.

## Evaluating it

Offline, compute NDCG at 10 for each logged screen, using cook scores as gains, and average over screens. For a screen whose five items scored 0, 17, 0, 4 and 1 in order, the discounted gain is

$$\frac{17}{\log_2 3} + \frac{4}{\log_2 5} + \frac{1}{\log_2 6} \approx 10.73 + 1.72 + 0.39 = 12.84$$

and the best possible order, 17, 4, 1, gives $17 + 2.52 + 0.50 = 20.02$, so NDCG is $12.84 / 20.02 \approx 0.64$.

### Python
```python
def ndcg_at_k(ranked, gains, k=10):
    """Discounted gain of the first k items, over the best possible for these gains."""
    def dcg(values):
        return sum(g / math.log2(i + 2) for i, g in enumerate(values[:k]))
    ideal = dcg(sorted(gains.values(), reverse=True))
    return dcg([gains.get(r, 0) for r in ranked]) / ideal if ideal > 0 else 0.0
```

Offline numbers carry a known flaw: every label comes from lists the old system chose, so a new ranker that would surface recipes nobody was shown cannot get credit for them. The shuffled slice and the reserved new-recipe slot reduce this, and the experiment settles it. Run the experiment with people, not screens, as the unit, for at least three weeks, because a new ranker often wins its first week simply by being new. The primary measure is cooking sessions per weekly active person; the guardrails are the "not this" rate, the survey and the share of views given to new recipes.

## Monitoring

| Signal | Why |
| --- | --- |
| Allergen audit: an independent job rechecks every served list | The one failure that must never happen |
| Share of screens served by the fallback list | Sources or ranker failing quietly |
| Cook rate per screen, by region and hour | The main outcome, early |
| Share of candidates from each source | A source that dries up changes every list |
| Recall of the nearest-neighbour index against exact search | The index decays as recipes are added |
| Distinct recipes shown per week | A falling number means the system is narrowing |

The last signal guards against a quiet loop, described in Chapter 7: the model shows what it already believes in, gathers evidence only about that, and shrinks the catalogue people ever see.

## From small to large

With 500 recipes and a few thousand people, most of this design is unnecessary. Score all 500 recipes for every request; there is no need for candidate sources or an index. Taste embeddings need far more cooks than a small app has, so use popularity, recipe tags and the person's own saved recipes. Keep the allergy filter, the varied list, "not this" and the time-of-day fact, because they matter at any size. Add embeddings when there are enough cooks per recipe to learn them, typically tens of thousands of people, and an approximate index when exact search no longer fits in the time budget.

## Common mistakes

**Optimising clicks.** The app succeeds when people cook; clicks reward photos.

**A fixed cooking threshold.** It punishes quick recipes, the ones people want most on weeknights.

**Treating unseen items as rejected.** Only items that were on screen can be negatives.

**Making allergies a feature.** A large enough score would outvote it. Allergies are a filter, applied twice.

**Ten best scores as the list.** Without variety, the screen is one dish ten times.

**Training on taps without correcting for position.** The model learns its own order.

**Letting one occasion define a person.** Fade interests over time and treat occasions separately.

## In an interview

Start with what success is, because "engagement" is the trap in this question. Then sketch the funnel, and spend time on rules that cannot be broken, variety, cold start and position bias. Interviewers listen for the difference between a prediction and a rule.

**"Why not train on clicks? There are far more of them."** Clicks measure attraction, not satisfaction. A model trained on them learns to promote dramatic photos and long titles. Clicks can be one signal among several, weighted low, which is what the cook score does.

**"Your offline NDCG improved, but the experiment showed no change. Why?"** The offline data came from the old ranker, so the new one is judged only on recipes the old one chose. Or the gain was on positions people rarely see, or the experiment ran too short or too small. I would check the effect by position and by the share of new recipes in the lists.

**"A recipe goes viral on social media this afternoon. How fast does the app react?"** The popular-nearby source is counted from the event stream every few minutes, so it appears there within the hour. The taste source waits for the nightly job. That split, slow learning and fast counting, is deliberate.

**"How would you explain a suggestion?"** From its source: "because you cooked the lentil dhal", or "popular near you this week". Sources make honest explanations cheap, which is another reason to keep them separate.

## Try it

1. Someone cooks for a child's birthday once. How do you stop the app from suggesting cake for months?
2. Which parts of this design would you leave out for an app with 500 recipes?
3. With a balance of 0.5, what does `varied_list` choose first and second from the five recipes in the trace?
4. A screen shows four recipes whose cook scores are 4, 0, 0 and 11. What is its NDCG at 4?
5. With the catalogue from the Caesar salad example, is a salad of lettuce, croutons and lemon dressing safe for someone avoiding fish?
6. In the shuffled slice, position 5 had a tap rate half that of position 1. How much should a tap at position 5 count when weighting by the effect?
7. Someone opens a 50-minute recipe, saves it, spends 22 minutes in cooking mode and rates it 3 stars. What is its cook score?

## Worked answers

**1.** Fade interest with a half-life of about two weeks, so the cake is worth a twentieth of its weight after two months, while regular habits renew themselves. Keep recipes tagged for occasions out of long-term taste, offer a "cooking for an occasion?" question, and make "not this" work at once.

**2.** Leave out candidate sources, embeddings and the index: score all 500 recipes on each request. Keep the cook score, the allergy and diet filter, the varied list, "not this", the time-of-day fact, and a reserved slot for new recipes. Add embeddings when there are enough cooks to learn them.

**3.** First, carbonara: $0.5 \times 0.92 = 0.46$, the highest. Second, the values are arrabbiata $0.45 - 0.5 \times 0.75 = 0.075$, chicken tikka $0.425$, lentil soup $0.35$ and fish tacos $0.33 - 0.5 \times 0.2 = 0.23$, so chicken tikka. The full list is carbonara, chicken tikka, lentil soup, fish tacos, arrabbiata: arrabbiata falls to last.

**4.** The discounted gain is $4 / 1 + 11 / \log_2 5 \approx 4 + 4.74 = 8.74$. The best order, 11 then 4, gives $11 + 4 / \log_2 3 \approx 11 + 2.52 = 13.52$. NDCG at 4 is about $0.65$.

**5.** It depends on the lemon dressing. If the catalogue lists it as lemon juice, olive oil and mustard, none of which lead to fish, the salad is safe. If "lemon dressing" is not in the catalogue and `known` is used, the recipe is hidden until a person maps it, which is the right default for an allergy.

**6.** The effect at position 5 is 0.5, so a tap there counts as $1 / 0.5 = 2$ taps at the top. That is below a cap of 5, so it needs no clipping.

**7.** Open counts 1 and save 3. The 22 minutes fall short of half of 50, so they do not count as cooking, and a 3-star rating has weight 0. The score is 4. Perhaps they cooked part of it from memory; a threshold always misjudges a few sessions, which is why the weights are checked against the survey.

## Summary

A recommender chooses a few items from many for one person at one moment. Decide first what success is: for recipes, cooking, measured by a graded score in which each signal counts once and the cooking threshold scales with the recipe. Log what was really seen, and finalise labels once ratings have arrived. Find candidates from several cheap sources, including learned tastes searched with an approximate index, and mix them by turns. Rank a few hundred with a model that knows the moment, above all the time available. Treat allergies and diets as rules, searched through every ingredient's parts and applied twice. Build the list for variety, give new recipes a fair trial with a bandit, measure and correct position bias with a shuffled slice, and fade interests so that one cake does not define a person. Make "not this" instant, ask people whether they liked what they cooked, and watch the allergen audit and the breadth of the catalogue as closely as the cook rate.
