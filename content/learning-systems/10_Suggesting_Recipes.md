# 10. Suggesting Recipes

A cooking app has 200,000 recipes and 3 million people. The home screen has room for ten. Which ten?

This chapter designs the system that picks them. It is a *recommender*: a system that chooses, from far more items than anyone could browse, the few most worth showing to one person at one moment. It follows the funnel from Chapter 6, which finds candidates cheaply, ranks them carefully and then adjusts the list. Most of the pages go to what is particular here: people are judged only on what they were shown, some rules must never be broken, tonight's mood is unknown, and the recipes are written by people who react to being seen or ignored.

## How to read this chapter

| Group | Sections | What you can do afterwards |
| --- | --- | --- |
| The question | Clarifying the problem, up to Data and labels | Say what success is, and turn a screen into labels |
| The system | A kitchen where the truth is known, up to The whole design | Build each stage in its simplest form and measure what it adds |
| Ten deep dives | From Ten good items to Is it good for people? | Handle the problems that decide whether such a system is any good |
| Running it | Evaluating it, up to The card, the plan and the review | Judge it, watch it, repair it and grow it |
| Using it | The mistakes, the interviews and the exercises | Talk about it under pressure |

For a first reading, take the first two groups in order, then the deep dives on variety, position bias and the people who write the recipes. On a second reading, work through the others with an editor open: the listings run in order as one program, in plain Python, and nearly every table was produced by running them. The night before an interview, read *Clarifying the problem*, *The whole design*, the mock interview and the summary.

The app and all its numbers are illustrative. So are the incidents, the people and the organisations. Where the text mentions a law or a published method, that part is real.

Earlier chapters are used without being explained again: labels that arrive late (Chapter 2), facts as they were at the time (Chapter 3), training a model (Chapter 4), experiments and NDCG (Chapter 5), and serving with deadlines and fallbacks (Chapter 6).

## Clarifying the problem

**Interviewer:** Design the home screen suggestions for a cooking app.

**Candidate:** What can people do with a recipe?

**Interviewer:** Open it, save it, rate it, and use cooking mode, which keeps the screen on and shows one step at a time.

**Candidate:** Do we know about allergies and diets?

**Interviewer:** People can declare them in settings. About 15% have. A third of those are allergies, the rest are diets.

**Candidate:** Is it acceptable to be wrong about an allergy once in a million screens?

**Interviewer:** No. If we aren't sure about a recipe, don't show it to that person.

**Candidate:** Then I'll treat that as a rule outside the model. Where do recipes come from?

**Interviewer:** Our editors wrote about 8,000. The rest come from members. Roughly 40,000 people have uploaded something, 3,000 of them in the last month. About 150 new recipes a day.

**Candidate:** What does a member get for a good recipe?

**Interviewer:** Readers. Comments, photos of the dish on somebody's table. We don't pay.

**Candidate:** So the screen decides what they're paid, in a sense. I'd like to come back to that. Are any placements sold?

**Interviewer:** Not on the home screen.

**Candidate:** If someone taps "not this", how soon must it disappear?

**Interviewer:** By the next time they open the screen.

**Candidate:** And if the screen leads someone to cook a dish they cook every week anyway, does that count as success?

**Interviewer:** Hm. We'd count it today. Should we?

The last answer is the useful one. Several of these questions have a direct effect on the design: the allergy question takes a whole class of errors away from the model, the question about payment shows that there are two groups of people to serve, and the question about habits shows that nobody has yet decided what the screen is for.

## Requirements

| Functional | Non-functional |
| --- | --- |
| Ten recipes each time the home screen opens | 200 ms at the 99th percentile, measured at the server |
| Never show a recipe containing a declared allergen | No exceptions, checked by an independent audit |
| Act on "not this" by the next screen | If anything fails, show a popular list instead |
| A varied list, not ten versions of one dish | Dietary data stored apart and used only for filtering |
| Give new recipes a fair chance | Ranker retrained daily, tastes nightly |
| Work for someone who joined a minute ago | Every list logged with positions and model versions |

Two things are left out on purpose. Search is a separate system: a person who types "leek" has told you what they want, and here nobody has. And the screen does not try to plan a week or write a shopping list. Those are good products, and each needs a different measure of success.

## Rough numbers

About 600,000 of the 3 million people open the app on a typical day, 1.5 times each: 900,000 home screens a day, about 10 a second. Over a week, 1.6 million different people come. Cooking has a clock, though. The two hours before dinner carry about 30% of the day's traffic, around 37 a second, and the busiest minutes twice that. Plan for 100 a second.

Each request ranks about 500 candidates. A boosted-tree model scores 500 recipes in a few milliseconds on one processor core, so the model itself needs under one core at peak. As Chapter 6 warns, the time goes on fetching facts, not on arithmetic.

Embeddings, lists of 32 numbers per recipe described below, take $200{,}000 \times 32 \times 4$ bytes, about 26 MB, so every server can hold all of them. For 3 million people the same is 384 MB, which belongs in a fast key-value store.

The event log is the largest thing: about 40 events per active person a day, 24 million events, 3.6 GB a day at 150 bytes each. Of 9 million recipes shown daily, about 450,000 are opened and about 60,000 cooked. Those 60,000 are the strongest labels the system gets.

Turn that last figure round and it sets the tone for everything after it. Sixty-seven screens in a thousand lead to a cook. Of the recipes shown, 993 in a thousand do not. A model can be excellent and still be wrong about almost every single recipe it puts on a screen, so nothing in this design may depend on one suggestion being right. It has to work through ten chances at a time, and through many evenings.

One more number belongs here, because it limits what the system can learn. Divide 60,000 cooks by 200,000 recipes: 0.3 a day each, on average. But cooks are not spread evenly, and a recipe in the middle of the catalogue waits weeks for its first one. For most recipes, "nobody cooks it" and "nobody has seen it" look the same in the data.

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

### The cook that happens on Thursday

On Monday evening the screen suggests a chickpea curry. She saves it, buys the chickpeas on Wednesday and cooks on Thursday, straight from her saved recipes. Which screen gets the credit? If only cooks in the same session count, none does, and the system learns that people never want anything that needs shopping.

### Python
```python
def credit_cooks(shown, cooked, window=3):
    """Join each cook to the last screen that showed the recipe, up to `window` days back.

    shown: (day, screen, person, recipe) for every recipe seen; cooked: (day, person,
    recipe). Days may be fractions. Returns ({(screen, recipe): days until the cook},
    cooks that no screen can claim).
    """
    seen = {}
    for day, screen, person, recipe in sorted(shown):
        seen.setdefault((person, recipe), []).append((day, screen))
    credit, unclaimed = {}, 0
    for day, person, recipe in sorted(cooked):
        before = [(d, s) for d, s in seen.get((person, recipe), ()) if d <= day <= d + window]
        if before:
            shown_day, screen = before[-1]
            credit.setdefault((screen, recipe), day - shown_day)
        else:
            unclaimed += 1
    return credit, unclaimed
```

Trace it. The curry is shown on day 1 by screen s1 and on day 2.5 by screen s2, and cooked on day 4. Both screens lie within three days. The function gives the cook to s2, the last one before it, with a delay of 1.5 days. A second cook of the same recipe on day 5 adds nothing, because `setdefault` keeps the first. A pie cooked on day 4 that no screen showed is counted as unclaimed: somebody found it by searching.

How long should the window be? Here is an invented but ordinary spread of delays.

| Cooked after the screen | Share of cooks that followed a screen | Reached so far |
| --- | --- | --- |
| The same evening | 58% | 58% |
| The next day | 14% | 72% |
| Two or three days | 13% | 85% |
| Four to seven days | 9% | 94% |
| Later | 6% | 100% |

Three days catches 85%. Seven would catch 94%, and the model would then always be trained on a world at least a week old, just when the asparagus arrives. Three is a reasonable trade, and the 15% that is lost is not lost evenly: it is mostly roasts, baking and anything with an unusual ingredient. So a save counts for something on its own account, and once a quarter you compare the late cooks by kind of recipe to see whom the window is treating unfairly.

Giving the credit to the *last* screen is also a choice. The first screen had the idea and the last one was only a reminder. Splitting the credit is possible, but for training it matters little, since both rows describe the same person and the same recipe. What matters is to pick one rule and never let two screens claim one cook, or a recipe that is shown every day will collect three labels for every dinner.

### Cooks that leave no trace

Nobody needs a phone to make an omelette. The better someone knows a dish, and the simpler it is, the less likely they are to turn cooking mode on, and the label then says that the suggestion failed. Suppose a short survey of people who opened a recipe finds that 80% of those who cooked a dish of over an hour used cooking mode, and only 40% of those who cooked one of under twenty minutes. Then every recorded cook of a quick recipe stands for $1/0.4 = 2.5$ real ones, and every one of a long recipe for 1.25. Without a correction, the model believes that quick recipes are half as good as they are, compared with slow ones.

The repair is the one from Chapter 5's posts that nobody labelled: weight each recorded cook by one over its chance of being recorded. Use a handful of broad groups, such as quick, medium and long, since a survey can estimate three numbers and not three thousand. And keep asking. When cooking mode gets a timer that people love, the chances change and so do the weights.

## Data and labels

Every list the app shows is logged: the person, the time, the ten recipes, their positions and the model versions. So is whether each item was really *seen*, meaning at least half of it was on screen for at least a second. A recipe in slot 9 that nobody scrolled to is not evidence of anything. Seen and ignored is a weak negative; unseen is no label at all.

### Python
```python
def rows_from_screen(screen, happened, recipe_minutes, least=1.0):
    """Training rows from one home screen: (screen id, place, recipe, source, label).

    screen["shown"] lists (recipe, source, seconds on screen) from the top. happened maps
    a recipe to its (kind, value) events before the label is closed. A recipe that was on
    screen for less than `least` seconds, and never touched, gives no row at all.
    """
    rows = []
    for place, (recipe, source, seconds) in enumerate(screen["shown"], start=1):
        events = happened.get(recipe, [])
        if seconds >= least or events:
            rows.append((screen["id"], place, recipe, source,
                         cook_score(events, recipe_minutes[recipe])))
    return rows
```

![One home screen as a table of ten slots with bars for the seconds each was on screen. Slots 1 to 6 were on screen for between 6.2 and 1.2 seconds, slot 7 for 0.6, and slots 8 to 10 not at all. Slot 1 was opened, label 1. Slot 3 was opened, saved and cooked two days later, label 14. Slot 5 got "not this", label minus 10. Slots 2, 4 and 6 have label 0. Slots 7 to 10 give no row.](10-one-screen.svg)
<p align="center">Figure 1: One Tuesday screen and the six training rows it leaves behind. Four of the ten recipes say nothing.</p>

Follow Figure 1. The person opened the dhal, put it back, scrolled, opened and saved the chickpea curry, tapped "not this" on the liver and onions, glanced at the pancakes and left. Two days later the curry was cooked. The screen gives six rows, and their labels are 1, 0, 14, 0, −10 and 0. The four recipes at the bottom give none. A pipeline that wrote zeros for them would teach the model that ramen is unpopular on the evidence of somebody who never saw it, and since the bottom of the list is where new and unusual recipes are tried, the error would always fall on the same ones.

Each row then gets its facts about the person, the recipe and the moment, with every fact computed as of the moment the list was built, as Chapter 3 insists. Labels arrive late: cooking is mostly known within three days, as above, and ratings come days later still. Finalise a screen's labels after three days, as Chapter 2 describes for late labels, and train on the eight weeks before that.

Three more columns cost almost nothing to log and cannot be recovered afterwards.

| Column | Example | What becomes possible |
| --- | --- | --- |
| The source that proposed the recipe | "people like you" | Measuring each source; honest explanations |
| The chance the recipe had of being in that slot | 1 in 20 | Judging a future ranker on today's log |
| The recipes that just missed the list | places 11 to 20 | Knowing what the choice was between |

The middle one looks odd, since a ranker does not usually choose by chance. A later section makes it choose by chance, a little, on purpose, and shows what the logged number buys.

Allergies and diets are health information. Store them apart from behaviour, use them only as filters, never as ranking features or for advertising, and delete them when someone removes them from their settings.

## A kitchen where the truth is known

With real data you never learn what would have happened if the screen had shown something else. That makes it impossible to tell whether a method found the right recipe or only a recipe that somebody happened to like. So the methods in this chapter are first tried in a made-up kitchen in which every liking is written down, and only the simulation may read it.

### Python
```python
import math
import random

KINDS = {"curry": 40, "pasta": 25, "soup": 45, "salad": 15,
         "roast": 120, "baking": 75, "noodles": 20, "grill": 35}
SEEN = (1, 0.825, 0.69, 0.575, 0.5, 0.44, 0.39, 0.35, 0.325, 0.3)


def make_kitchen(people=300, recipes=600, seed=10):
    """A made-up app. A recipe has a kind, minutes, heat, a hidden quality, and a reach:
    how widely it has been shown so far. A person has hidden likings and a number of
    minutes free on a weekday evening."""
    rng = random.Random(seed)
    book = []
    for _ in range(recipes):
        kind = rng.choice(list(KINDS))
        book.append({"kind": kind, "minutes": round(KINDS[kind] * rng.uniform(0.6, 1.6)),
                     "heat": rng.gauss(0, 1), "quality": rng.gauss(0, 0.6),
                     "reach": rng.lognormvariate(0, 0.8)})
    cooks = [{"likes": {kind: rng.gauss(0, 1) for kind in KINDS}, "heat": rng.gauss(0, 1.2),
              "free": rng.choice((25, 40, 60))} for _ in range(people)]
    return cooks, book


def cook_chance(person, recipe, free):
    """Chance that this person cooks this recipe on this occasion, once they have noticed
    it. People like to fill the time they have, and hate to run over it."""
    share = recipe["minutes"] / free
    timing = 1.5 * share if share <= 1 else 1.5 - 4 * (share - 1)
    pull = person["likes"][recipe["kind"]] + person["heat"] * recipe["heat"] + recipe["quality"]
    return 1 / (1 + math.exp(8.8 - pull - timing))


def screen_value(person, menu, free):
    """Chance that a screen of recipes leads to a cook, given how far down people look."""
    nothing = 1.0
    for seen, recipe in zip(SEEN, menu):
        nothing *= 1 - seen * cook_chance(person, recipe, free)
    return 1 - nothing


def worth(cooks, book, rule):
    """Cooks per 1,000 screens when rule(person, minutes free) names the recipes to show.
    Seven screens in ten are opened on a weekday, the others with three hours to spare."""
    total = 0.0
    for i, person in enumerate(cooks):
        for free, share in ((person["free"], 0.7), (180, 0.3)):
            total += share * screen_value(person, [book[j] for j in rule(i, free)], free)
    return 1000 * total / len(cooks)
```

There are 300 people and 600 recipes of eight kinds. What a person likes has three parts: a liking for each kind, a liking for hot or mild food, and the recipe's quality, on which everybody agrees. The app can see kinds and minutes. It cannot see quality, likings or how hot a recipe is, and it has to work them out from who cooked what. Time matters as well: people enjoy filling the time they have, and hate to run over it.

`screen_value` turns ten recipes into the chance that the screen leads to a cook. It uses `SEEN`, how strongly people notice each place on the screen. A later section measures those numbers; for now, the tenth place gets less than a third of the attention of the first. `worth` averages this over all people, on weekdays and at weekends, and gives the unit used from here on: *cooks per 1,000 screens*. It is computed from the true chances, so two rules can be compared without any luck in the answer.

Finally, the kitchen needs a past.

### Python
```python
def make_history(cooks, book, each=20, seed=3):
    """Last year in the app: (person, recipe) pairs, one for each cook, and how often
    each recipe was seen anywhere, which depends on its reach and not on its merit."""
    rng = random.Random(seed)
    pairs = []
    for i, person in enumerate(cooks):
        for free, times in ((person["free"], each - each // 3), (180, each // 3)):
            pull = [recipe["reach"] * cook_chance(person, recipe, free) for recipe in book]
            pairs += [(i, j) for j in rng.choices(range(len(book)), pull, k=times)]
    return pairs, [round(1000 * recipe["reach"]) for recipe in book]


def steady_rates(cooked, views, extra=1000):
    """Cooks per view of each recipe, as if each had first had `extra` views at the
    average rate, so that a lucky cook does not lift an unknown recipe to the top."""
    usual = sum(cooked) / sum(views)
    return [(c + extra * usual) / (v + extra) for c, v in zip(cooked, views)]
```

Each person cooked twenty dishes last year, and what they cooked depended on what they came across. A recipe's `reach` is an accident: it was in a newsletter, or somebody famous mentioned it. The most widely seen recipe had a hundred times as many views as the least seen one. That is how a real catalogue looks too, and it causes trouble at once.

### Lists anyone could make

Before any learning, write down the lists that a person with a spreadsheet could produce, and see what they are worth.

| List | What it uses | Cooks per 1,000 screens |
| --- | --- | --- |
| Ten recipes at random | Nothing | 5 |
| The ten most cooked last year | Counts | 27 |
| The ten with the highest steadied cook rate | Counts and views | 37 |
| The same rate, within the kinds you cook, and short enough | And your own history | 56 |
| *For comparison: taste vectors alone, from the next section* | Who cooked what | 59 |
| *The small ranker, from the section after* | All of it | 76 |
| *The best list there is* | The hidden truth | 114 |

![Seven horizontal bars of cooks per 1,000 screens. Random 5, most cooked 27, highest cook rate 37, rate within your own kinds 56, taste vectors 59, small ranker 76, and the best possible 114 in outline.](10-ladder.svg)
<p align="center">Figure 2: What each step is worth in the made-up kitchen. Dividing by the number of views takes one line and adds two fifths.</p>

The second row is what most apps launch with, and the third beats it by two fifths with one division. The reason is the reach. The ten most cooked recipes had been seen more than four times as often as an average recipe. One soup was cooked 123 times in 9,846 views. A noodle dish was cooked 122 times in 3,116, so it is three times as good at getting itself cooked, and the count puts the soup first. "Popular" means "was shown and was liked", and a count cannot tell you in what proportion.

`steady_rates` divides by views, but not naively: it pretends that each recipe had already had 1,000 views at the average rate, the same steadying as in Chapter 3. Otherwise a recipe with ten views and one lucky cook would lead the table. In this kitchen the raw rate happens to do equally well, because even the least seen recipe has 99 views; with real newcomers it would not.

The fourth row deserves respect. It has no model in it. It multiplies the rate by the share of your own cooks that went to that kind, leaves out what does not fit into the evening, and reaches half of what perfect knowledge could. A small app can run on that row for a year. The remaining steps need vectors, a training pipeline and somebody to look after both, and they buy another third. Whether that is worth it depends on how many screens there are, and at 900,000 a day it is.

## Finding candidates

Scoring 200,000 recipes with a careful model on every request is out of the question, so the first stage finds a few hundred that deserve it. Use several simple sources side by side:

- **People like you.** Recipes liked by people with similar taste.
- **More like this.** Recipes similar to the last few you cooked.
- **In season and nearby.** Popular this week in your region.
- **New.** Recent recipes that have had little chance so far.

For the first, learn a list of numbers for every person and every recipe, so that a high dot product means a good match. These lists are called *embeddings*. Suppose, with three numbers, a person is $(0.9, 0.1, -0.4)$, a chickpea curry is $(0.8, 0.0, -0.2)$ and a chocolate tart is $(-0.1, 0.9, 0.5)$. The dot product with the curry is $0.72 + 0 + 0.08 = 0.80$, and with the tart $-0.09 + 0.09 - 0.20 = -0.20$, so the curry is the better match. You might read the first number as a liking for spice and the second for sweet things, but learned numbers have no names; only their products mean anything.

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

`fit_tastes` turns each dot product into a probability with the logistic function and nudges both lists so that the probability moves towards 1 for a recipe the person cooked and towards 0 for a few recipes drawn at random. Random recipes are mostly ones the person never cooked, which makes them a fair stand-in for "not chosen". This is *matrix factorisation* with *negative sampling*, and real systems run the same idea on billions of pairs with better optimisers. The probability is not the chance of a cook, though. With three random recipes for every real one, it settles at a level that depends on that three, so use the products to put recipes in order and for nothing else.

What do the numbers pick up? In the made-up kitchen, with 20 passes over the 6,000 cooks, look at the 57 people who strongly prefer hot food and the 63 who strongly prefer mild. Nobody told the program that heat exists. Of the twenty recipes nearest to a lover of hot food, 94% are hotter than average; for a lover of mild food, 4% are; in the whole catalogue it is 44%. The method noticed that the same people keep cooking the same recipes, and one of its eight numbers, or some mixture of them, ended up standing for the reason.

`nearest` scores every recipe and keeps the best k with a heap, in time proportional to the number of recipes. The next section makes that faster. First, the sources must be mixed into one list, without repeats.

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

Trace it with four sources and a limit of 9: "people like you" gives r1 to r6 and takes 3 a turn; "more like this" gives r2, r7, r8 and takes 2; "popular" gives r1, r9, r10, r11 and takes 1; "new" gives r12 and takes 1. In the first turn, the first source takes r1, r2 and r3. The second skips r2, already taken, and takes r7 and r8. Popular skips r1 and takes r9, and new takes r12. In the second turn the first source takes r4 and r5 and the limit is reached. Each candidate keeps the name of its source, which the ranker uses as a feature and which lets you measure each source separately.

### Three hundred banana breads

A catalogue written by its members holds many versions of one dish. Suppose there are 300 recipes for banana bread among the 200,000. To the candidate sources they are 300 good answers, all with nearly the same vector, and one lover of banana bread can fill her 500 places with them.

So group near-copies first. Two recipes belong to the same dish if they share most of their ingredients by weight and the main steps; a nightly job compares only recipes that have a rare ingredient or a title word in common, since nobody can compare all pairs of 200,000. Then let each source offer at most three versions per dish.

The groups pay for themselves a second time, in the rates. A new banana bread has 3 cooks in 150 views. Steadied with 1,000 views at the app's usual 0.7%, its rate is $(3 + 7) / 1{,}150 = 0.87\%$. But banana bread is popular in general: all versions together stand at 1.1%. Steadied towards its own dish, the newcomer has $(3 + 11) / 1{,}150 = 1.22\%$. The second figure is the better guess, because it starts from what is known about the dish and leaves the evidence to say what is special about this version. The same holds the other way round for a new recipe for tripe.

### What a source is worth

The usual measure is recall: of the recipes people cooked next week, how many would the source have found? Give each source 60 of the 600 places in the kitchen, and test on 1,800 fresh cooks.

| Source | Recall | Found by no other source | Worth when the ranker sees only these |
| --- | --- | --- | --- |
| People like you | 48% | 16% | 75.7 |
| More like the last three cooked | 16% | 5% | 47.4 |
| Highest cook rate | 34% | 6% | 75.3 |
| All three together | 60% | | 75.7 |
| Every recipe there is | 100% | | 75.8 |

The third column is the one to use when somebody wants to add or remove a source, because a source that finds only what the others find is a cost and nothing else.

Then compare the second column with the last. Sixty candidates from "people like you" miss half of what people went on to cook, and the ranked list made from them is worth 75.7 against 75.8 for the whole catalogue. How can missing half cost nothing? Because a missed recipe is not a missed dinner. If the curry she would have cooked is absent, another curry that suits her nearly as well is there. Recall counts exact matches, and food has substitutes. So use recall to compare sources with each other and to notice when one breaks. Do not use it to decide how many candidates you need.

For that, vary the number and look at the lists.

| Candidates after merging | Recall | Worth |
| --- | --- | --- |
| 20 | 24% | 67.9 |
| 40 | 35% | 73.8 |
| 80 | 49% | 75.6 |
| 600, everything | 100% | 75.8 |

Eighty candidates are enough here, 13% of the catalogue. The made-up world is kind in one respect: with 600 recipes, the best ones are never far away. Measure the same curve on your own data before you copy the proportion. The figure of 500 for this app came from the point where its own curve went flat.

## A shortcut through 200,000 recipes

With 200,000 recipes of 32 numbers, `nearest` needs 6.4 million multiplications per request: possible, but wasteful at 100 requests a second. An *approximate nearest-neighbour index* groups similar vectors ahead of time and searches only the promising groups. The simplest kind can be written in thirty lines.

### Python
```python
def make_vectors(count=4000, dims=8, groups=30, seed=12):
    """Made-up recipe vectors in loose groups, as learned tastes tend to be. Well-loved
    recipes have longer vectors. Returns (vectors by number, group of each)."""
    rng = random.Random(seed)
    middles = [[rng.gauss(0, 1) for _ in range(dims)] for _ in range(groups)]
    vectors, group = {}, []
    for name in range(count):
        g = rng.randrange(groups)
        loved = rng.lognormvariate(0, 0.25)
        vectors[name] = [loved * (m + rng.gauss(0, 0.45)) for m in middles[g]]
        group.append(g)
    return vectors, group


def build_cells(vectors, cells=60, rounds=5, seed=0):
    """Sort vectors into cells round moving centres. Returns [(centre, names inside)]."""
    names = sorted(vectors)
    centres = [vectors[name] for name in random.Random(seed).sample(names, cells)]
    for turn in range(rounds):
        inside = [[] for _ in centres]
        for name in names:
            v = vectors[name]
            gaps = [math.dist(v, centre) for centre in centres]
            inside[gaps.index(min(gaps))].append(name)
        if turn < rounds - 1:
            centres = [[sum(axis) / len(members) for axis in zip(*(vectors[m] for m in members))]
                       if members else centre for centre, members in zip(centres, inside)]
    return list(zip(centres, inside))


def search_cells(vector, vectors, index, k, opened, allowed=None):
    """(best k names, how many were scored), looking only inside the `opened` cells whose
    centres match best. With `allowed`, other names are skipped, and further cells are
    opened until k allowed names have been found or the cells run out."""
    order = sorted(index, key=lambda cell: -math.sumprod(vector, cell[0]))
    found, scored = [], 0
    for turn, (_, names) in enumerate(order):
        if turn >= opened and (allowed is None or len(found) >= k):
            break
        for name in names:
            if allowed is None or name in allowed:
                scored += 1
                found.append((math.sumprod(vector, vectors[name]), name))
    return [name for _, name in heapq.nlargest(k, found)], scored
```

`build_cells` picks 60 recipes as starting centres, puts every recipe into the cell of the closest centre, moves each centre to the middle of its cell, and repeats. At search time the person's vector is compared with the 60 centres, and only the best few cells are opened.

![Left: a scatter of recipes in a plane, divided into twelve cells with their centres marked, and an arrow for a person's taste pointing right; the three cells it points at are filled in. Right: recall of the true best hundred against the share of recipes scored, rising from 35 per cent at 1.4 per cent scored to 95 per cent at 12 per cent and 99 per cent at 23.](10-cells.svg)
<p align="center">Figure 3: Opening only the cells that point the right way. Left, a flat picture with two numbers per recipe; right, 4,000 recipes with eight.</p>

| Cells opened, of 60 | Recipes scored | Share of the true best 100 found |
| --- | --- | --- |
| 1 | 1% | 35% |
| 2 | 3% | 57% |
| 4 | 6% | 79% |
| 8 | 12% | 95% |
| 15 | 23% | 99% |

Opening eight cells does an eighth of the work and finds 95 of the best 100. What is missed lies just over the edge of an unopened cell. For the reason in the last section, a slightly wrong hundred costs next to nothing, so spend the saved time on ranking more candidates well. "Nearly right" still has to be measured: compare the index's answers with exact search for a sample of people every night, because an index that was good in January decays as recipes are added.

### The filter belongs inside

Now somebody arrives who avoids gluten, dairy and eggs. The obvious order is to ask the index for a hundred recipes and then remove the unsafe ones. I marked two thirds of the 4,000 recipes unsafe, unevenly, since bread and cakes are nearly all ruled out for this person and curries are not, and tried it for 100 made-up people. After the removal, half of them had 45 recipes or fewer left of the hundred. The unluckiest, whose taste pointed straight at the baking, had five. Five candidates for ten places: the ranker had nothing to choose from, and the screen filled up with the fallback list. The people with the strictest needs got the worst of the app, and no alarm rang, because every list was full.

Pass the safe set into the search, as `allowed` does. Unsafe recipes are skipped before they take a place, and more cells are opened until a hundred have been found. Everybody then gets a full hundred, for 172 recipes scored on average. One detail remains: with eight cells opened, the filtered search finds 84% of the best safe hundred, not 95%, since the good safe recipes are spread more thinly over the cells. Open more cells for people with stricter needs. They are few, and it is their dinner.

## Ranking them

A model scores a few hundred candidates using facts about the person, the recipe and the moment. Tuesday at 18:00 calls for something quick. Sunday morning does not. That one fact, the time available, often helps more than another layer in the network.

| Facts about | Examples |
| --- | --- |
| The person | Cooks per week, usual cooking time on weekdays, saved cuisines, skill shown by past recipes |
| The recipe | Total and active time, ingredients, cuisine, cook rate in the last 30 days, steadied as in Chapter 3 |
| The moment | Weekday, minutes until the person's usual dinner time, season, local weather |
| Person and recipe together | Taste dot product, overlap with recently cooked ingredients, recipe time over time available |

The last row often carries the most signal. Take a person who usually eats at 19:00. On Tuesday at 18:00 they have about 60 minutes, so a 35-minute curry has a time ratio of 0.6 and a three-hour roast of 3. On Sunday at 10:00, both fit. No fact about the person or the recipe alone captures that; their combination does.

Climb the ladder of Chapter 4. The baseline is the most cooked recipes in the person's region this week, as rates and after filters. Logistic regression on a few dozen facts is next, then boosted trees trained on the cook score with a ranking objective, which learns to order recipes within one screen rather than to predict each score exactly. A neural ranker is worth trying only once the trees have run out of better facts. Train on eight weeks of seen recipes and test on the following week, never on a random split, because tastes and seasons move.

### A ranker small enough to read

For the kitchen, logistic regression on five facts will do. It learns from home screens shown by an earlier, cruder version of the app, which drew ten recipes at random and favoured the often cooked ones.

### Python
```python
def make_log(cooks, book, rule, screens=80, seed=4):
    """Home screens as rows: (person, minutes free, place, recipe, cooked in the end?).
    rule(person, minutes free, rng) names the ten recipes of one screen, best first."""
    rng = random.Random(seed)
    rows = []
    for i, person in enumerate(cooks):
        for _ in range(screens):
            free = person["free"] if rng.random() < 0.7 else 180
            for place, j in enumerate(rule(i, free, rng)):
                chance = SEEN[place] * cook_chance(person, book[j], free)
                rows.append((i, free, place, j, rng.random() < chance))
    return rows


def fit_ranker(rows, facts, keep=0.05, rounds=12, seed=0):
    """Weights for a logistic model of cooking, one per fact, by Newton's method.

    All cooks are kept and a share of the other rows; each kept one then stands for
    1/keep rows. The log of the place's effect is added to every row with a fixed
    weight of 1, so the weights describe the recipe and not where it was shown.
    """
    rng = random.Random(seed)
    data = [(facts(i, free, j), math.log(SEEN[place]), cooked, 1 if cooked else 1 / keep)
            for i, free, place, j, cooked in rows if cooked or rng.random() < keep]
    size = len(data[0][0])
    weights = [0.0] * size
    weights[0] = math.log(sum(row[4] for row in rows) / len(rows))
    for _ in range(rounds):
        slope = [0.0] * size
        curve = [[1e-9 * (a == b) for b in range(size)] for a in range(size)]
        for x, place_term, cooked, stands_for in data:
            p = 1 / (1 + math.exp(-math.sumprod(weights, x) - place_term))
            miss, bend = stands_for * (cooked - p), stands_for * p * (1 - p)
            for a in range(size):
                slope[a] += miss * x[a]
                for b in range(size):
                    curve[a][b] += bend * x[a] * x[b]
        step = solve(curve, slope)
        weights = [w + s for w, s in zip(weights, step)]
        if max(map(abs, step)) < 1e-6:
            break
    return weights


def solve(matrix, right):
    """The x with matrix times x equal to right, by elimination with pivoting."""
    rows = [[*row, r] for row, r in zip(matrix, right)]
    n = len(rows)
    for c in range(n):
        top = max(range(c, n), key=lambda r: abs(rows[r][c]))
        rows[c], rows[top] = rows[top], rows[c]
        for r in range(n):
            if r != c:
                factor = rows[r][c] / rows[c][c]
                rows[r] = [a - factor * b for a, b in zip(rows[r], rows[c])]
    return [rows[i][n] / rows[i][i] for i in range(n)]
```

### Python
```python
def kind_shares(pairs, book, people):
    """For each person, the share of their cooks that went to each kind of recipe."""
    shares = [{} for _ in range(people)]
    for i, j in pairs:
        kind = book[j]["kind"]
        shares[i][kind] = shares[i].get(kind, 0) + 1
    return [{kind: n / sum(mine.values()) for kind, n in mine.items()} for mine in shares]


def make_facts(tastes, items, rates, shares, book):
    """What the ranker may know about a person, their free minutes and a recipe."""
    usual = sum(rates) / len(rates)

    def facts(i, free, j):
        fill = book[j]["minutes"] / free
        return (1.0, math.sumprod(tastes[i], items[j]), math.log(rates[j] / usual),
                shares[i].get(book[j]["kind"], 0.0), min(1.0, fill), max(0.0, fill - 1))
    return facts


def best_ten(weights, facts, i, free, pool):
    """The ten recipes from the pool that the fitted weights put first."""
    return heapq.nlargest(10, pool, key=lambda j: math.sumprod(weights, facts(i, free, j)))
```

The log holds 24,000 screens and only 266 cooks. That is typical: the rows are many and the evidence is little. `fit_ranker` keeps every cook and one row in twenty of the rest, lets each kept row stand for twenty, as in Chapter 2, and then solves for the weights in a handful of steps. The term `math.log(SEEN[place])` takes the place on the screen out of the picture, so a recipe that was ignored in slot 10 is blamed less than one that was ignored in slot 1. More on that under *position bias*.

What is each fact worth? Refit without it and rank again.

| Ranker | Cooks per 1,000 screens |
| --- | --- |
| All five facts | 75.8 |
| Without the time facts | 73.1 |
| Without the steadied cook rate | 71.2 |
| Without the share of your cooks in that kind | 66.7 |
| Without the taste vector | 63.0 |

No single fact makes the ranker, and no fact is replaceable. The taste vector and the plain share of kinds look like two versions of the same thing, yet each adds a good deal: the share is steady and coarse, and the vector knows about heat. Time is worth less here than you might expect, because most recipes in this kitchen fit most evenings. Look at its weights instead: about 0.8 for filling the time available and −2.4 for each full overrun. The model has found out, from 266 cooks, that running over is worse than not filling the evening, and by roughly the right factor of three.

Put two recipes through it by hand. The weights are −7.17 for the constant, then 0.56 for the taste product, 0.62 for the logarithm of the rate, 2.32 for the share of kind, 0.81 for filling the time and −2.38 for running over it. A person has 60 minutes. A 42-minute curry has a taste product of 1.5, twice the usual cook rate, and belongs to a kind that makes up 30% of this person's cooking. Its score is

$$-7.17 + 0.56 \times 1.5 + 0.62 \times \ln 2 + 2.32 \times 0.3 + 0.81 \times 0.7 = -4.64$$

and the logistic function turns that into a chance of 0.96% at the top of the screen. A roast suits this person better, with a taste product of 2.5 and the rest the same, but it takes three hours, so it overruns by two full evenings: its score is −8.59, a chance of 0.02%. On Sunday, with 180 minutes, the roast fits exactly and rises to 2.1%, and the curry sinks to 0.66%, because it leaves most of the afternoon empty. The order has changed twice over, and nothing about the person or the recipes is different.

### Order within a screen, or a number for each recipe?

Trees are often trained to put the cooked recipe above the others *on the same screen*, instead of predicting each recipe's chance. The attraction is that everything shared by the whole screen cancels out. A rainy Sunday has more cooks for all ten recipes, and a model that compares only within screens need not explain the rain.

The price is that its scores mean nothing outside the screen. A 1.3 is above a 0.9, and neither is a chance of anything. Three later stages need a real chance: the variety step weighs a likely recipe against a different one, the reserved slot asks what a newcomer costs, and the evening's ten picks are worth more together or less. If you train on order, add one of the calibration maps from Chapter 5 at the end, fitted on the following week, and check it by place on the screen as well as overall.

The same goes for combining goals. The cook score packs opens, saves and cooks into one number before training. The alternative is one model for each, multiplied by the weights at serving time, and that has a practical advantage: when the product team changes a weight, nothing has to be trained again, and each model's calibration can be checked on its own. The disadvantage is three or four models to keep fresh. Begin with the single score, and split it when the weights are being argued about every month.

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

![A Bakewell tart at the top with four ingredients below it: flour, butter, raspberry jam and frangipane. Each leads to what it is made from. A thick path runs from frangipane to ground almonds to tree nuts, which is marked as the thing to be avoided. Butter leads to milk, flour to wheat.](10-nut-chain.svg)
<p align="center">Figure 4: Two steps below the ingredient list. The recipe's text never mentions a nut.</p>

Why not search the text for the word? It takes one line, and somebody will propose it.

```text
def contains(ingredients, word):
    return any(word in item for item in ingredients)
```

| Ingredient | Looking for | The search says | In truth |
| --- | --- | --- | --- |
| butter beans | butter | hide | beans |
| coconut milk | milk | hide | no milk in it |
| nutmeg | nut | hide | a seed, not a nut |
| eggplant | egg | hide | a vegetable |
| goat's cheese | milk | show | made of milk |
| marzipan | nut | show | almonds |
| tahini | sesame | show | sesame |
| satay sauce | peanut | show | peanuts |

Eight ingredients, eight wrong answers, and the last four are the dangerous kind. Adding exceptions to the word list repairs the examples you have thought of. A catalogue in which people record what each ingredient is made from repairs the ones they have thought of, and, thanks to `known`, stops at the ones they have not.

### Why was this hidden?

`safe_for` answers yes or no. People ask why, and the ones who ask are the cook who cannot find her own recipe, the member of staff who maps ingredients, and whoever investigates a mistake. The same search can return the chain.

### Python
```python
from collections import deque


def why_unsafe(ingredients, avoid, parts, known=None):
    """The shortest chain from an ingredient to something in `avoid`, or None if safe.

    A chain ending in "?" means that nobody has checked its last item.
    """
    line = deque((item,) for item in ingredients)
    seen = set(ingredients)
    while line:
        chain = line.popleft()
        item = chain[-1]
        if item in avoid:
            return chain
        if known is not None and item not in known:
            return (*chain, "?")
        for part in parts.get(item, ()):
            if part not in seen:
                seen.add(part)
                line.append((*chain, part))
    return None


def next_to_map(recipes, parts, known):
    """Unchecked items, most useful first: how many recipes each would release if it
    alone were checked, counting only recipes with nothing else unchecked."""
    release = {}
    for ingredients in recipes:
        stack, seen, unchecked = list(ingredients), set(), set()
        while stack:
            item = stack.pop()
            if item in seen:
                continue
            seen.add(item)
            if item not in known:
                unchecked.add(item)
            stack.extend(parts.get(item, ()))
        if len(unchecked) == 1:
            item = unchecked.pop()
            release[item] = release.get(item, 0) + 1
    return sorted(release.items(), key=lambda pair: (-pair[1], pair[0]))
```

It walks outwards level by level, so the chain it returns is the shortest one. For the tart it gives `('frangipane', 'ground almonds', 'tree nuts')`, and for a recipe with an unmapped sauce `("nan's special sauce", '?')`. One such search takes a few microseconds on a laptop.

`next_to_map` is for the people behind the filter. Members invent ingredient names faster than anyone can check them, and for a person with an allergy every unchecked name hides a recipe. Suppose 9,000 recipes contain something unmapped. Sorting the unmapped names by how many recipes each would *release on its own* puts "passata" and "self-raising flour" at the top and "Nan's special sauce" at the bottom, and a few hundred names may bring back most of the recipes. Recipes with two unknown ingredients are not counted for either, so run it again after each batch.

### The arithmetic of "almost never"

Five per cent of people have declared an allergy. That is 45,000 screens a day, or 450,000 recipes shown to people who could be harmed by the wrong one. A filter that is wrong about one in 10,000 of the recipes it lets through sounds careful, and it would show 45 dangerous recipes every day.

It is also nearly invisible to sampling. Check 3,000 shown recipes, find nothing wrong, and by the rule of three from Chapter 5 the true rate could still be 1 in 1,000, which is 450 a day. No sample of affordable size can support the promise. So do not sample. Recheck *every* recipe that was shown to a person with an allergy, by a separate program, written by other people, reading the catalogue from its source and not from the service's memory. At a few microseconds each, 450,000 rechecks cost a few seconds of processor time a day. It is the cheapest safety measure in the building.

And no learned model may sit in this path, however good. A model that reads "Nan's special sauce" and guesses the ingredients is a fine helper for the person who maps ingredients: it can fill in the form. It may not submit it.

### Which allergens, which diets, and what to say

Start the settings list from the law. European Union rules on food information name fourteen groups that must be declared on food, and the law in the United States names nine: milk, eggs, fish, crustacean shellfish, tree nuts, peanuts, wheat, soybeans and, since January 2023, sesame. Celery, mustard, lupin and molluscs are on the European list and not on the American one. Those rules are about labels on food, not about recipes, but they are a good minimum. An app used in both places offers the longer list everywhere, plus a box for anything else, because an allergy to kiwi is just as real as one on a list.

A diet needs the same search with a different set to avoid. "Vegetarian" avoids meat, fish and what is made from them, so gelatine and most Worcestershire sauce are out. Do not infer it. If someone has never cooked meat in the app, let the taste vector move meat down the page; do not announce that you have noticed, and do not promise that meat will never appear. A declared diet is a rule and an observed habit is a prediction, and the screen should be able to say which one it is acting on.

Then choose the words with care. The filter knows the *listed* ingredients. It does not know that the flour was packed next to almonds. Warnings such as "may contain" on a packet are voluntary in the United Kingdom and are not required in the United States, so even a careful cook may not find one. So the app never says "safe for you" or "nut-free". It says: "We left out recipes whose ingredients include nuts, as far as we know. Check your packets." And one switch belongs on the screen itself: *cooking for someone else tonight*, which adds a guest's allergies for one evening without storing them.

The filter runs after the candidates are merged and again just before the list is sent, so that no later step can reintroduce a recipe. It checks a *version* of the recipe: when a member edits the ingredients, the old check no longer counts. Other rules sit beside it: hide anything the person said "not this" to, and hide what they cooked in the last 14 days unless they saved it. Those may be broken by a bug now and then, and nobody is hurt. Keep the two kinds of rule in different code, with different tests and different alarms, so that a relaxed attitude to one never leaks into the other.

### When too little is left

Rules take things away. Somebody who avoids gluten, dairy, eggs and nuts, and has 25 minutes, may leave the filter with six candidates. What should the screen show?

Relax the soft rules in a fixed order, and never the hard ones. First allow recipes cooked in the last fortnight. Then allow recipes that were ignored recently. Then let the time go to 40 minutes, and say so on the card: "a little longer than usual". If there are still only seven, show seven. A short list that is right looks like care, and a tenth recipe that does not fit looks like a mistake, which it is.

Count these screens. If people with two or more restrictions see short lists on one visit in ten, the ranker cannot help them. The catalogue is what is missing, and that is a message for the editors: they can write twenty gluten-free weekday dinners in a month, and it may be the best improvement of the year for those people.

## The whole design

![A funnel. 200,000 recipes feed four candidate sources: people like you, more like this, popular nearby and new recipes. Their results are merged into 500 and filtered for allergies and diets, ranked with facts about the person, the recipe and the moment, then built into a varied list and filtered again, giving ten recipes. At the side, nightly jobs build tastes and the index; an event stream keeps popularity and recent actions fresh and feeds a feature store read by the ranker; every list shown is logged and flows back into the stream.](10-recipe-funnel.svg)
<p align="center">Figure 5: From 200,000 recipes to ten. Each stage is cheaper per recipe than the next and handles more recipes.</p>

The service has one call.

```text
GET /home?person_id=p4711&local_time=2027-03-09T18:05&region=north

{ "list_id": "L-88213-c",
  "good_until": "18:35",
  "versions": {"ranker": "r-214", "tastes": "t-0309", "catalogue": "k-5120"},
  "recipes": [
    {"id": "r1088",  "source": "people_like_you", "why": "Like the lentil dhal you made", "chance": 1.0},
    {"id": "r77310", "source": "popular",         "why": "Cooked a lot near you this week", "chance": 1.0},
    ...
    {"id": "r199842","source": "new",             "why": "New this week, by Hana",         "chance": 0.08},
    ... ] }
```

The `list_id` ties every later tap, cook and rating to the exact list, positions and versions that produced it, which is what turns the log into training data. The `why` comes from the source, so it is true by construction.

### One Tuesday, step by step

Mira opens the app at 18:05. She avoids tree nuts and usually eats at seven.

| Step | Time | What happens to the list |
| --- | --- | --- |
| Fetch her profile, taste vector, declared allergies and recent "not this" taps | 15 ms | |
| Four candidate sources, in parallel | 40 ms | 940 names; the taste source has already filtered inside its search |
| Merge without repeats and filter | 5 ms | 500 merged. 37 fail the nut check, 3 were tapped away, 5 were cooked last week: 455 left |
| Fetch features for 455 recipes | 40 ms | |
| Rank with 55 minutes to dinner | 20 ms | The best 50 go on, with chances from 3.1% down to 1.2% |
| Build the varied list | 5 ms | Nine recipes, and one place kept for something new |
| Filter again and log | 5 ms | Ten pass |
| Total, with room to spare | about 130 ms | |

Most work is done before anyone asks. Tastes are trained and the index rebuilt each night; popularity by region is recounted every few minutes from the event stream; recipe features are refreshed hourly. Only the person's last few actions and the moment are truly fresh, and they are what make "not this" and "Tuesday at 18:00" work.

### A list that holds still

At 18:07 Mira opens the third recipe, reads it, and goes back. If the screen is computed afresh, the ten recipes have changed: the curry she noticed in fourth place on her way in has gone, and she cannot name it to search for it. People complain about this in every survey the team has run, and no ranking measure shows it.

So a list has a lifetime. Within half an hour, the same person gets the same `list_id` back, in the same order, unless she pulls to refresh, taps "not this", or changes her allergies. After "not this", the gap closes and one recipe is added at the *end*; the others keep their places. A changed allergy throws the list away at once, on the server and on the phone. The stored list costs little, about 600 bytes for each person who is active in that half-hour, and it saves ranking work, since many opens are returns.

### When something fails

Each source has a time limit; a source that misses it is skipped, and the list is built from the others. If the ranker fails, the popular-nearby list, filtered for the person's allergies, is shown in its own order. If the whole service fails, the app shows a list cached on the phone from its last visit. A plain list is better than an empty screen.

| What is missing | What people get | What must still be true |
| --- | --- | --- |
| One source | A slightly narrower list | The full filter |
| Features from today | Yesterday's idea of them | The full filter, and today's "not this" |
| The ranker | Popular nearby | The full filter |
| The allergy store | Nothing personal: a list from recipes free of every listed allergen | Nobody is assumed to have no allergies |
| The whole service | The last list on the phone | The phone checks it against its own copy of the settings |

The fourth row is the one that teams forget. When the allergy store does not answer, the service knows nothing, and "no allergies found" and "could not look" must never be the same value in the code. The last row produced one of the incidents near the end of the chapter.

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

With a balance of 1 this is a plain ranking. Lower values give more variety. This greedy method is known as *maximal marginal relevance*; Carbonell and Goldstein described it in 1998 for search results and summaries. Each candidate's value is its score, discounted by its similarity to the *closest* recipe already chosen; sorting the names first makes ties go to the alphabetically first. Trace it on five candidates, with similarity measured as shared tags over all tags of the pair.

| Recipe | Score | Tags |
| --- | --- | --- |
| carbonara | 0.92 | pasta, italian, quick |
| arrabbiata | 0.90 | pasta, italian, vegetarian, quick |
| chicken tikka | 0.85 | curry, indian |
| lentil soup | 0.70 | soup, vegetarian |
| fish tacos | 0.66 | mexican, fish, quick |

![Four rounds of choosing. Round one takes carbonara on score alone. In round two arrabbiata's value falls from 0.630 to 0.405 because it shares three of four tags with carbonara, so chicken tikka wins with 0.595. Round three takes lentil soup at 0.490. Round four takes arrabbiata at 0.405, just ahead of fish tacos at 0.402.](10-varied-trace.svg)
<p align="center">Figure 6: The varied list, step by step. Each value is 0.7 times the score minus 0.3 times the similarity to the closest recipe already chosen.</p>

Round one takes carbonara, worth $0.7 \times 0.92 = 0.644$. In round two, arrabbiata shares three of the four tags the pair has between them, a similarity of 0.75, so its value is $0.63 - 0.3 \times 0.75 = 0.405$, and chicken tikka wins at $0.595$. Lentil soup follows at 0.49. In round four, arrabbiata at 0.405 just beats fish tacos at $0.462 - 0.3 \times 0.2 = 0.402$. The plain ranking would have shown two pasta dishes first; the varied list shows four different meals.

Each round compares every remaining candidate with every chosen one, so building a list of 10 from 500 takes fewer than $10 \times 500 \times 10 = 50{,}000$ similarity checks, cheap next to fetching features. Use it on the top 50 after ranking, not on all 500; a recipe ranked 400th should not reach the screen merely by being different.

### Where does variety come from?

The balance is a dial, and somebody has to choose where to set it. "People like variety" does not tell you how much. There is a better starting point: ask why ten curries are a bad list for someone who loves curry.

They are bad because you do not know what tonight is. Perhaps half of her evenings are in a hurry, three in ten have time to spare, and on two in ten she wants a treat. If tonight is a treat evening, ten quick curries fail together. Their chances of success are not ten separate chances. So stop asking how good each recipe is, and ask how likely it is that *at least one* of the ten will do.

### Python
```python
def chance_of_any(menu, moods, fit):
    """Chance that at least one shown recipe suits tonight, when the mood is unknown.

    moods: {mood: its chance}. fit[recipe][mood] is the chance that the recipe would do
    in that mood. Every shown recipe is assumed to be noticed."""
    total = 0.0
    for mood, likely in moods.items():
        nothing = 1.0
        for recipe in menu:
            nothing *= 1 - fit[recipe][mood]
        total += likely * (1 - nothing)
    return total


def hedged_list(moods, fit, size):
    """Add, one at a time, the recipe that raises chance_of_any the most."""
    menu, still_open, left = [], dict(moods), sorted(fit)
    while left and len(menu) < size:
        best = max(left, key=lambda r: sum(p * fit[r][m] for m, p in still_open.items()))
        menu.append(best)
        left.remove(best)
        still_open = {m: p * (1 - fit[best][m]) for m, p in still_open.items()}
    return menu
```

`still_open` holds, for each mood, the chance that it is tonight's mood *and* nothing chosen so far would do. Take five recipes, with the chance that each would do in each mood.

| Recipe | In a hurry (0.5) | Time to spare (0.3) | A treat (0.2) | On average |
| --- | --- | --- | --- | --- |
| omelette | 0.50 | 0 | 0 | 0.250 |
| noodle bowl | 0.45 | 0 | 0.05 | 0.235 |
| fried rice | 0.40 | 0.05 | 0 | 0.215 |
| lamb stew | 0 | 0.50 | 0.10 | 0.170 |
| plum cake | 0 | 0.05 | 0.60 | 0.135 |

By average chance, the best three are the omelette, the noodles and the rice, and the chance that one of them will do is 0.44. `hedged_list` also starts with the omelette. That settles half of the hurried evenings, so `still_open` for a hurry falls from 0.5 to 0.25, and the noodles are now worth $0.25 \times 0.45 + 0.2 \times 0.05 = 0.12$. The stew is worth $0.3 \times 0.5 + 0.2 \times 0.1 = 0.17$ and goes second. Third come the noodles after all, just ahead of the cake. The three together reach 0.54. Nobody asked for variety. It came out of being unsure.

I repeated this with forty made-up recipes and four moods, with chances of 0.5, 0.25, 0.15 and 0.1.

| List length | Highest average chance | `varied_list`, balance 0.7 | `hedged_list` |
| --- | --- | --- | --- |
| 3 | 0.379 | 0.386 | 0.413 |
| 5 | 0.465 | 0.549 | 0.550 |
| 10 | 0.722 | 0.763 | 0.763 |

![Two rows of ten tiles, coloured by mood, with the running chance that at least one will do under each. By score: five quick recipes come first, then comfort, reaching 0.46 after five and 0.72 after ten. Hedged: quick, comfort, quick, comfort, quick, light, special and so on, reaching 0.55 after five and 0.76 after ten.](10-hedge.svg)
<p align="center">Figure 7: The same forty recipes, chosen by score and by hedging. The number under each tile is the chance that at least one recipe so far suits tonight.</p>

At ten places the dial and the calculation agree. At three they do not: a dial that measures distance to the closest recipe insists on something different at once, while the calculation sees that a second quick recipe is worth more than a first fancy one. It also knows when to stop. For a person who cooks curry on nineteen evenings of twenty, the moods are not in doubt, and the best list *is* mostly curry.

Is choosing one at a time good enough? Each addition can only shrink what is still open, so the gain from any recipe can only fall as the list grows. For goals with that property, Nemhauser, Wolsey and Fisher proved in 1978 that choosing greedily always reaches at least 63% of the best possible value. In practice it does much better. On 200 random problems with nine recipes and four places, small enough to try every combination, the greedy list was the best one in 198, and in the worst case it fell short by 0.13%.

Moods come from data you have: cluster each person's past cooks by kind and time, take the shares as the chances, and shift them by weekday and hour. Until that exists, use `varied_list` with a balance chosen by an experiment, and check that the lists it makes look like the shares of what people cook.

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

Suppose each position was seen 50,000 times in the shuffled slice, with 4,000 taps at the top, 3,300 second, and so on down to 1,200 at tenth. The effects are 1, 0.825, 0.69, 0.575, 0.5, 0.44, 0.39, 0.35, 0.325 and 0.3. A recipe in tenth place gets less than a third of the taps it would get at the top, whatever it is. (Every place needs at least one view and the top at least one tap; if they are missing, the slice is too small to use.)

![Ten bars for positions 1 to 10, falling from 1.0 at the top position to 0.30 at the tenth.](10-position-effect.svg)
<p align="center">Figure 8: Tap rate by position relative to the top, measured on screens whose order was shuffled.</p>

There are four ways to use this.

| Method | How | Good | Weak |
| --- | --- | --- | --- |
| Position as a feature | Train with it; serve with position fixed at 1 | Simple, uses all data | A model that already knows the score may confuse "shown high" with "good" |
| Effect as a fixed term | Add the log of the measured effect, as `fit_ranker` does | The size of the effect comes from the shuffled slice, not from the model | Assumes the effect is the same for every recipe |
| Weight by the effect | Count a tap at position $p$ as $1/\text{effect}_p$ taps | Removes the bias directly | Large weights at low positions; cap them, say at 5 |
| Train on the shuffled slice only | Use only screens with random order | Unbiased | Only 1% of the data |

Weighting by the effect is *inverse propensity weighting*: a tap at tenth place counts as $1/0.3 \approx 3.3$ taps at the top. Most teams will do well with one of the first three on all the data, keeping the shuffled slice to check that the correction works. The slice costs a little, since some people see a worse order, but it is the most honest data the system has, as Chapter 7 says of exploration.

### An order that cannot learn it is wrong

How much harm does the bias do if nobody corrects it? Take ten recipes that are close in merit: a person would tap the best 6.8% of the time if it were at the top, the worst 5.0%, and the others lie evenly between. Start them in a random order. Each week, count taps on 20,000 screens and sort by last week's tap rate.

### Python
```python
def weeks_of_ranking(appeal, order, effect, weeks=8, screens=20000, correct=False, seed=0):
    """Re-rank recipes each week by last week's taps. Returns every week's order.

    appeal[r] is recipe r's tap rate at the top; a lower place multiplies it by effect.
    With `correct`, a tap at a place counts as 1 / effect taps, as if it were the top.
    """
    rng = random.Random(seed)
    orders = [list(order)]
    for _ in range(weeks):
        score = {}
        for place, recipe in enumerate(orders[-1]):
            rate = appeal[recipe] * effect[place]
            taps = max(0.0, rng.gauss(screens * rate, math.sqrt(screens * rate * (1 - rate))))
            score[recipe] = taps / screens / (effect[place] if correct else 1)
        orders.append(sorted(score, key=lambda r: (-score[r], r)))
    return orders
```

![Two charts of place against week for ten recipes over twelve weeks. Without correction the best recipe starts tenth and climbs slowly to third, while a poor one that started first has only sunk to fourth. With correction the best recipe is first after one week and in most weeks after that, and the poor one drops into the lower half at once.](10-stuck.svg)
<p align="center">Figure 9: Ten recipes re-ranked every week by their own taps. The heavy line is the best recipe, the dashed one the third worst.</p>

In this run the best recipe began in last place. Counting raw taps, it was eighth after a week, fifth after five weeks and third after twelve. With the correction it was first after one week. Meanwhile the third-worst recipe, which happened to start at the top, still sat in fourth place at the end.

The lines on the right wobble, and that is honest too. One week of taps cannot separate recipes that differ by 4%, so their order changes from week to week. Real systems pool several weeks. The lines on the left are smooth because the order holds itself in place, and a calm chart is no proof of a right one.

The arithmetic of being stuck is simple. To rise from second to first, a recipe in second place must collect more taps than the one above it while being noticed only 0.825 times as often, so it must be $1/0.825 = 1.21$ times as good. Between fourth and third, 1.20 times. A recipe that is 10% better than everything above it can stay in fourth place for ever, and each week's count confirms the order that produced it. Near the bottom the steps are smaller, about 8%, which is why the climb begins briskly and then stops.

Now weigh the damage. The uncorrected order in week 12 was worth 328 taps per 1,000 screens, and the right order 330. For the person looking at the screen, that is nothing. For the author of the best recipe it is the difference between being noticed always and being noticed two times in three, week after week. This is a pattern worth remembering: an error that is a rounding matter for the readers can be the whole result for a writer, and a measure that averages over readers will never report it.

### The moment the thumb stops

Position explains most of what decides whether a recipe is noticed, but the card has a part in it too. A bright photo, a title with "easy" in it, or a card that happens to follow a dull one all collect opens that the dish has not earned. Compare the two steps separately: opens per view, and cooks per open. A recipe with many opens and few cooks has a good photo and a disappointing page. One with few opens and many cooks per open has a bad photo and a good dish, and it is the most interesting row in the table, because it can be repaired in five minutes. Send its author a message that says so.

## Deep dive: judging a list nobody was shown

The team has a new ranker and last month's log. Would it have done better? The log can only say what happened to the recipes that the old ranker showed. This is the central difficulty of every system that chooses what people see, and it has two answers. An experiment with people is the honest one, and slow. The other is to make the log more useful, by letting the old system choose a little at random and *writing down the chances*.

Shrink the problem to see how it works. One slot shows one of eight recipes. The live rule does not always show its favourite; it draws, with odds that depend on whether it is a weekday or the weekend, and it logs the chance that the drawn recipe had.

### Python
```python
def make_slot_log(screens, seed=0):
    """A made-up slot that shows one of eight recipes. The live rule prefers some, with
    a chance written down each time. Rows: (moment, recipe, that chance, cooked?)."""
    rng = random.Random(seed)
    rows = []
    for _ in range(screens):
        moment = "weekend" if rng.random() < 0.3 else "weekday"
        likes = LIVE_ODDS[moment]
        recipe = rng.choices(range(8), likes)[0]
        rows.append((moment, recipe, likes[recipe] / sum(likes),
                     rng.random() < TRUE_RATE[moment][recipe]))
    return rows


LIVE_ODDS = {"weekday": (12, 9, 6, 4, 2, 1, 1, 1), "weekend": (2, 1, 1, 4, 6, 12, 9, 1)}
TRUE_RATE = {"weekday": (.010, .012, .016, .020, .008, .004, .004, .024),
             "weekend": (.012, .016, .012, .020, .028, .032, .024, .040)}


def replay(rows, rule, cap=None):
    """What rule(moment) would have earned per screen, judged from another rule's log.

    Returns (plain, weighted, shared): the average over screens where both rules agree;
    the average with every agreeing screen counted 1 / chance times; and the weighted
    sum divided by the sum of the weights instead of the number of screens.
    """
    agreed = cooks = total = weight_sum = 0.0
    for moment, recipe, chance, cooked in rows:
        if rule(moment) == recipe:
            weight = 1 / chance if cap is None else min(cap, 1 / chance)
            agreed += 1
            cooks += cooked
            total += weight * cooked
            weight_sum += weight
    if not agreed:
        return None
    return cooks / agreed, total / len(rows), total / weight_sum
```

`TRUE_RATE` is hidden from the estimator and lets us mark its answers. The live rule earns 16.6 cooks per 1,000 screens. The candidate says: on weekdays always show recipe 3, at weekends always recipe 5. Its true value is 23.6. Can the live rule's log tell us that?

Keep only the screens on which the live rule happened to show what the candidate would have shown. The first idea is to average their results. That gives the *plain* figure, and it is wrong in a way that more data does not repair. On weekdays the live rule shows recipe 3 with a chance of 4 in 36, and at weekends it shows recipe 5 with 12 in 36. So weekend screens survive the selection three times as often, and weekends are when people cook. The plain average describes a candidate who lives mostly at weekends.

The *weighted* figure undoes the selection. A screen that had 1 chance in 9 of being kept stands for 9 screens, and one with 1 in 3 stands for 3. Add up the weighted cooks and divide by the number of *all* screens. This is the same reasoning as for the weighted labels in Chapter 5, and in this setting it is called inverse propensity scoring.

I made 40 separate logs of 20,000 screens each and judged two candidates with all of them.

| Candidate | Truth | Screens that agree | Plain | Weighted |
| --- | --- | --- | --- | --- |
| Recipe 3 on weekdays, 5 at weekends | 23.6 | 3,543 | 27.4, off by 4.8 | 24.0, off by 3.3 |
| Always recipe 7, which the live rule rarely shows | 28.8 | 559 | 28.2, off by 8.6 | 28.3, off by 8.6 |

![Dots for forty logs. For the first candidate, plain averages centre on 27.4 and weighted ones on 24.0, near the true value of 23.6. For the second candidate, weighted estimates scatter from 14 to 49 around the true 28.8. A dotted line marks the live rule at 16.6.](10-replay.svg)
<p align="center">Figure 10: Forty estimates of two candidates, each from a separate log. The weights remove the lean, and nothing removes the scatter of a choice that was hardly ever tried.</p>

"Off by" is the typical error of one estimate. For the first candidate the weighting removes the lean, and what remains is ordinary noise. For the second there was no lean to remove, since its chance is 1 in 36 on both kinds of day, but only 559 screens out of 20,000 say anything about it. One log put it at 14 and another at 49. The log can only judge candidates that resemble what was shown.

Large weights are what make the estimate jump, and a common remedy is to cap them. See what a cap of 10 does here: every weight of 36 becomes 10, and the second candidate's average estimate falls from 28.3 to 7.9. The cap has made the estimate steady and wrong, and it always errs in the same direction, against whatever was seldom shown. The third number that `replay` returns avoids the worst of that by dividing by the sum of the weights. It gives the average cook rate of the screens it has, and it is the version to use when weights vary a lot; Swaminathan and Joachims analysed it for this purpose in 2015.

### What the shuffled slice buys

Now the numbers for the app. One per cent of screens are shuffled, 9,000 a day. For the top place, a new ranker agrees with the shuffled one on one screen in ten, so a month gives $270{,}000 / 10 = 27{,}000$ screens that can be judged. If 15 in 1,000 of them led to a cook of the top recipe, that is about 400 cooks, and a wobble of $1/\sqrt{400} = 5\%$, or a range of 10% either way. The slice can tell a much better ranker from the present one. It cannot tell a slightly better one, and it can say nothing at all about recipes that were not among the ten.

For whole lists, judge each place separately: take the recipe that the candidate would put in place $p$, find screens where it was shown at place $p$, or use the position effects to move evidence between places, and add up. That assumes that a recipe's chance does not depend on its neighbours, which the section on variety has just denied. So the estimate is good for asking "is this ranker worth an experiment?" and not for deciding a launch.

Making the live system choose a little by chance costs something every day. Keep the chance where doubt is real: among recipes whose scores are nearly the same, a random order costs almost nothing, as the section on writers shows, and gives a log that can judge many future rankers. Always write down the chance at the moment of the draw. Reconstructing it months later from code that has since changed is a project of its own, and usually a failed one.

## Deep dive: taste against habit

Look at what a cook score rewards. Someone makes the same dhal every Tuesday. If the screen shows the dhal on Tuesday, she cooks it, and the label is 10. If the screen shows nothing at all, she cooks it too. A ranker that learns from cooks will find out that the best way to be right is to show people what they were going to do, and its offline measures will be splendid.

Showing the dhal is not useless. It saves her a search, and now and then it reminds somebody. But it needs to be counted for what it adds. Chapter 1 drew the line between predicting an outcome and predicting the effect of an action. Here is how to measure the effect for each source, without giving anybody an empty screen.

Pick a random 5% of people. Build their list as usual, *log it, and show them the previous version's list instead*. For these people you know which recipes would have been shown, and whether they cooked them anyway. Advertisers use the same idea, under the name of ghost ads.

### Python
```python
def added_cooks(shown, ghosts, z=1.96):
    """What a source adds, per 1,000 recipes: (credited, would have happened, added, give
    or take).

    shown: (times shown, cooked within the window) for the people who got the list.
    ghosts: the same counts for people whose list was built and logged but not shown.
    """
    (n, hits), (m, anyway) = shown, ghosts
    a, b = hits / n, anyway / m
    wobble = z * math.sqrt(a * (1 - a) / n + b * (1 - b) / m)
    return tuple(1000 * x for x in (a, b, a - b, wobble))


def due_again(days_cooked, today):
    """How ripe a regular dish is: days since the last time over its usual gap.

    About 1 means now; None means that it has been cooked fewer than three times."""
    days = sorted(set(days_cooked))
    if len(days) < 3:
        return None
    gaps = sorted(b - a for a, b in zip(days, days[1:]))
    middle = len(gaps) // 2
    usual = gaps[middle] if len(gaps) % 2 else (gaps[middle - 1] + gaps[middle]) / 2
    return (today - days[-1]) / usual
```

The counts below are invented; the pattern is the one to look for.

| Source | Cooked when shown | Cooked anyway, when only logged | Added per 1,000 shown |
| --- | --- | --- | --- |
| Cook again | 94.0 | 86.0 | 8.0 ± 2.0 |
| People like you | 11.5 | 1.3 | 10.2 ± 0.5 |
| More like this | 14.5 | 7.0 | 7.5 ± 0.9 |
| Popular nearby | 8.0 | 2.2 | 5.8 ± 0.9 |

![Four pairs of bars. For "cook again" the bar for cooks when shown is 94 per 1,000 and nearly all of it, 86, would have happened anyway. For the other three sources the bars are under 15 and mostly added.](10-added.svg)
<p align="center">Figure 11: Credited and added. The source with the best cook rate adds less than the one with an eighth of it.</p>

Judged by its cook rate, "cook again" is more than six times as good as anything else, and a ranker trained on cooks would fill the screen with it. Judged by what it adds, it comes second. And the added cooks are not equal either. A reminder of the dhal brings back a dinner; a new dish that turns out well brings back a cook, because next month it is part of what she cooks every Tuesday.

What follows for the design?

- Habits get their own small row *below* the ten, called "Cook again". It is a convenience and is judged by whether it saves searches.
- The ten are for what is new to her, or long forgotten. Cooks of recipes she has made three times or more are left out of the training label for this list.
- The weights with which `merge_candidates` mixes the sources are set by the last column of the table and not by the first.
- The ghost group runs all year, because the last column drifts as people discover dishes and make them their own.

### When is a dish due?

The "cook again" row needs an order, and the most recent dish is the wrong one to put first: nobody wants yesterday's dinner. People return to a dish at a rhythm of their own. `due_again` compares the days since the last time with the usual gap. A dhal cooked on days 1, 8, 16 and 22 has gaps of 7, 8 and 6 days, so its usual gap is 7, and on day 30 it scores $8/7 = 1.14$: ripe. A Sunday roast cooked on days 0, 30, 58 and 91 has a usual gap of 30 days, and on day 99 it scores 0.27: too early. Sort by closeness to 1, let a dish that has passed 3 drop out as a habit that ended, and put it forward once as "long time no see".

The median is used for the gap because holidays happen. A single break of six weeks would pull an average far away from the habit it interrupted.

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

The half-life is a compromise with an unpleasant corner. Two weeks suits a person who cooks four times a week. For someone who cooks from the app every other month, each dish has lost 95% of its weight by the time of the next one, and they are treated as a stranger for ever. Count in *cooks* for them instead of days: let an event lose half its weight after every ten further cooks, or after two weeks, whichever comes later. The person who cooks often is judged on last month, and the person who cooks rarely on last year.

Second, recognise occasions. Recipes tagged birthday, Christmas or party can be kept out of long-term taste altogether and used only near the right dates. A small "cooking for an occasion?" question after an unusual cook, and the "not this" button, let people say so themselves, which beats any guess.

Shared accounts are the same problem in another form: a parent's weeknight dinners and a teenager's pancakes in one profile. A taste vector averages them into something neither wants. Keeping a few separate "moods", clusters of the account's own cooking, and drawing candidates from each, serves both. They are the same moods that `hedged_list` needs.

### What does an ignored recipe say?

Interest fades in the other direction too. A recipe has been on her screen three times and she has not touched it. Should it come back?

Work it out as a belief. Suppose the ranker gives a recipe a 10% chance of being one that she would like to make some day. If she would, then each time she notices it there is a 30% chance that she opens it. After one ignored view, the belief falls to $0.1 \times 0.7 / (0.1 \times 0.7 + 0.9) = 7.2\%$; after two, 5.2%; after three, 3.7%; after six, 1.3%. Three ignored views take away nearly two thirds of the case for a recipe. There are hundreds of others at 5% that she has not seen, so it should rest.

Two details decide whether this works. Count views in which it was *noticed*: three times in tenth place is less than one view at the top. And use opens, not cooks. If the only sign of interest were a cook, with a chance of 5% per view for a recipe she likes, three ignored views would lower the belief from 10% to 8.7%, which is hardly anything. People do not cook on most evenings. They do look.

Then let it return. After a month, tonight is a different kind of evening, and some of what she ignored was ignored only because it was Tuesday.

## Deep dive: someone who joined a minute ago

A new person has no cooks, no saves and no vector. Every method so far has nothing to hold on to. What can the first screen be?

Without any information, the best available list is the steadied popular one: 40 cooks per 1,000 screens for a hundred newcomers in the made-up kitchen, whose best possible lists would reach 140. The gap is larger than for anyone else, so a question or two is worth asking, if it is the right one.

Diet and allergies come first, because they are rules. The second question is how long they usually have on a weekday evening, which turns on the time facts at once. And the third shows eight photos of dishes and says "tap two you would cook". The two taps become a stand-in for a history: `average_taste` gives a vector, and the kinds of the two dishes give the shares.

### Python
```python
def average_taste(touched, items):
    """A stand-in taste vector: the middle of the recipes someone has touched."""
    return [sum(axis) / len(touched) for axis in zip(*(items[name] for name in touched))]
```

Which eight photos? I tried four ways of choosing them.

| What the newcomer is asked | Cooks per 1,000 screens on the first list |
| --- | --- |
| Nothing | 40 |
| Minutes free on a weekday | 46 |
| And two taps among eight random recipes | 36, averaged over three random sets |
| And two taps among eight that lie as far apart as possible | 67 |
| And two taps among the eight best-loved recipes | 87 |
| And two taps among the best-loved recipe of each kind | 92 |

You might expect the photos that lie far apart to win, since they ought to separate people best. They lost clearly to the plain favourites. Recipes at the far corners of the map are odd ones, liked by few, and most newcomers tap whichever of them they mind least. A tap means something when the person might really have cooked the dish. Random recipes show the danger at its plainest: asking a bad question is *worse than asking nothing*, because the answer is believed.

The winning set needs no mathematics. It is a page an editor would lay out by hand: one well-loved dish of each kind.

![Two rising lines against the number of dishes cooked, from 1 to 20. The ranker with an averaged taste vector goes from 56 to 113 cooks per 1,000 screens. The averaged vector alone goes from 47 to 70. A dashed line at 40 marks the popular list, and a dot at 92 marks two taps on well-chosen photos, level with about four cooked dishes.](10-first-taps.svg)
<p align="center">Figure 12: How quickly a newcomer stops being one. Two good questions are worth about four dinners.</p>

After the first screen, real behaviour takes over. One cooked dish lifts the ranker from 46 to 56, three to 86 and five to 98. Twenty cooks reach 113, and the remaining distance to 140 is what nobody can know from cooks alone. The averaged vector *on its own* does much worse, 47 after one dish and 70 after twenty, because it ignores merit and time. So send newcomers through the same ranker as everyone else, with the stand-in vector, from the first tap. A separate system for new people is one more thing to maintain, and people would notice the day they were moved from one to the other.

Two practical points. The averaged vector is computed when the tap arrives, not at night; it takes microseconds. And offer the questions, do not demand them. Every compulsory question loses some people before they have seen a single recipe, and whoever skips the photos still gets the popular list, which is no disgrace.

## Deep dive: a recipe nobody has cooked

About 150 recipes arrive every day. None has a cook, a view or a vector, so every source except "new" will ignore them, and the ranker will rate them as average at best. Left alone, most will never be seen. For the app that is a waste, and for the 3,000 members who uploaded something this month it is the only thing that matters.

A new recipe needs two things: a sensible first audience, and enough views to be judged.

### Whom to show it to

It does have content: ingredients, tags, minutes. A new tagine can borrow a place near the other tagines.

### Python
```python
def shared_tags(a, b):
    """Tags in common over all tags of the pair, from 0 to 1."""
    return len(a & b) / len(a | b) if a | b else 0.0


def guess_vector(tags, tagged, items, k=15):
    """A stand-in vector for a recipe nobody has cooked: the middle of the k recipes
    whose tags are most like its own. `tagged` maps each known recipe to its tags."""
    near = heapq.nsmallest(k, tagged, key=lambda r: (-shared_tags(tags, tagged[r]), r))
    return average_taste(near, items)
```

I kept 60 recipes out of the kitchen, fitted the tastes without them, and gave each recipe three or four tags: its kind, quick, medium or slow, and hot or mild where that would be obvious from the ingredients. Then each hidden recipe was shown to the 30 people out of 300 who seemed the best match.

| Audience for a new recipe | Cooks per 1,000 views |
| --- | --- |
| Anyone | 1.2 |
| Best match with the guessed vector | 3.1 |
| The same, ignoring how long each person's vector is | 3.6 |
| People who cook that kind most | 3.5 |
| Best match with a vector learned from real cooks | 4.4 |
| The truth, which nobody knows | 8.2 |

A guessed audience is between two and a half and three times as good as a random one, and most of the way to what real cooks teach. The third row is a small repair worth knowing. People who cook a lot have longer vectors, so they match everything strongly, and without the repair each new recipe is sent to the same busy cooks, who are soon tired of trying things. The fourth row is a warning: a plain count of who cooks which kind did as well as the vectors did. Use tags first.

### How many views, and for whom?

One slot in ten, on a fifth of the screens, is reserved for recipes under two weeks old. That is 180,000 slots a day for about 2,100 recipes: 86 views each per day, about 1,200 in the two weeks. Is it enough? A recipe that is cooked at the app's usual 0.7% collects 8 cooks in 1,200 views, and one twice as good collects 17. Those two can be told apart most of the time. After only 100 views they cannot: of recipes with a true rate of 1.4%, 24% have no cook at all after a hundred views. A trial of a hundred views throws away a quarter of the best newcomers by accident.

Equal turns for everyone would waste most of the slots on recipes that are already known to be weak. A *bandit* decides which new recipe gets the slot, given what has been seen so far. Thompson sampling is a simple one: for each recipe, draw a plausible cook rate from the evidence, and show the recipe with the highest draw. The idea goes back to a paper by William Thompson in 1933.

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

The obvious rival is simpler: give each recipe a hundred shows, then give everything to the best rate so far. Let the two compete over fourteen days, with evidence arriving once a day.

### Python
```python
def run_trial(rates, choose, per_day=1000, days=14, seed=0):
    """Give new recipes a daily number of reserved slots. choose(stats, rng) picks one;
    the counts it sees are updated only at the end of each day, as cooks arrive late.

    rates maps a recipe to its true cook rate. Returns {recipe: (cooks, shows)}.
    """
    rng = random.Random(seed)
    stats = {recipe: (0, 0) for recipe in rates}
    for _ in range(days):
        shown = {}
        for _ in range(per_day):
            recipe = choose(stats, rng)
            shown[recipe] = shown.get(recipe, 0) + 1
        for recipe, shows in shown.items():
            cooks = sum(rng.random() < rates[recipe] for _ in range(shows))
            stats[recipe] = (stats[recipe][0] + cooks, stats[recipe][1] + shows)
    return stats


def equal_turns(stats, rng):
    return rng.choice(sorted(stats))


def best_so_far(stats, rng, trial=100):
    """Every recipe gets `trial` shows; then the best measured rate takes everything."""
    fresh = [r for r in sorted(stats) if stats[r][1] < trial]
    return rng.choice(fresh) if fresh else max(sorted(stats), key=lambda r: stats[r][0] / stats[r][1])
```

Eight new recipes have true rates from 0.2% to 1.8%, and there are 600 slots a day. Each rule played 40 separate fortnights.

| Rule | Cooks in a fortnight | Average share of slots for the best recipe | Fortnights in which the best recipe got under 1,000 of the 8,400 |
| --- | --- | --- | --- |
| Equal turns | 65 | 12% | none |
| Best so far, after 100 each | 121 | 59% | 10 of 40 |
| Thompson sampling | 113 | 56% | 2 of 40 |

![Two strips of forty dots showing the number of slots that the best recipe received in each simulated fortnight. Under "best so far" most dots fall into two groups, one near 7,000 and one of ten below 1,000. Under Thompson sampling they spread between 2,000 and 7,000 with two stragglers.](10-trials.svg)
<p align="center">Figure 13: The same best recipe in forty fortnights under two rules. One rule decides early and is sometimes wrong for good.</p>

The simple rule collected *more* cooks. Many descriptions of bandits leave this out: over fourteen days, deciding early pays, on average. Its failures are in the last column. In a quarter of the fortnights the best of the eight had bad luck in its first hundred shows and was hardly shown again. The app does not notice, since the second-best recipe is nearly as good. Its author does.

So the choice depends on what the slot is for. If it were only for tonight's cooks, there would be no reserved slot at all. It is there to find good recipes and to be fair to the people who write them, and by that measure Thompson sampling is better and costs a few cooks. Whichever you use, fix the length of the trial and tell the author when it ends.

## Deep dive: the year turns

Soup is not equally good all year. A popularity count over the last four weeks follows the seasons, but it follows them from behind: in October it still believes in September. For the first cold week of autumn, when everybody wants soup, the count remembers the salads.

Last year knows better, if you ask it the right question. Do not ask how much soup was cooked in this week of last year, because the app has grown and a single odd week would come back as a tradition. Ask for the *shape*: each week compared with that year's average, smoothed over its neighbours. Then take this year's recent count, remove the season it was measured in, and put in the season that is coming.

### Python
```python
def soup_year(growth=1.0, seed=0, hot_weeks=(18, 19)):
    """Made-up weekly soup cooks per 100,000 for 52 weeks, high in winter, with a spell
    of odd weather and `growth` for how popular soup is this year overall."""
    rng = random.Random(seed)
    weeks = []
    for week in range(52):
        usual = 620 + 430 * math.cos(2 * math.pi * (week - 3) / 52)
        weeks.append(round(growth * usual * (0.7 if week in hot_weeks else 1) * rng.uniform(0.94, 1.06)))
    return weeks


def season_shape(last_year, spread=2):
    """Each week of last year against that year's average, smoothed over the weeks on
    either side so that one odd week does not come back as a tradition."""
    n, average = len(last_year), sum(last_year) / len(last_year)
    width = 2 * spread + 1
    return [sum(last_year[(week + d) % n] for d in range(-spread, spread + 1)) / width / average
            for week in range(n)]


def recent_average(counts, week, back=4):
    """The usual popularity count: the mean of the last `back` weeks before this one."""
    return sum(counts[week - back:week]) / back


def in_season(counts, week, shape, back=4):
    """The recent mean with its own season taken out and this week's put in."""
    usual = sum(shape[(week - d) % len(shape)] for d in range(1, back + 1)) / back
    return recent_average(counts, week, back) * shape[week % len(shape)] / usual


def easter(year):
    """(month, day) of Easter Sunday in the Gregorian calendar."""
    a, b, c = year % 19, year // 100, year % 100
    h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
    k = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
    m = (a + 11 * h + 22 * k) // 451
    return divmod(h + k - 7 * m + 114, 31)[0], (h + k - 7 * m + 114) % 31 + 1
```

Take one made-up year of soup, with a hot spell in weeks 18 and 19 (the first week is week 0), as last year, and another in which soup is 15% more popular, as this year. In week 34 the true count will be 312. The last four weeks averaged 246. The shape says that those weeks usually stand at 0.348 of the year's average and this one at 0.435, so the forecast is $246 \times 0.435 / 0.348 = 308$.

![Weekly soup cooks over a year. The true line falls from about 1,200 in January to about 210 in July and climbs again. The average of the last four weeks follows it about two and a half weeks late, too high in spring and too low in autumn. The seasonal forecast lies almost on the true line.](10-soup.svg)
<p align="center">Figure 14: This year's soup. A count of recent weeks is always late, and the shape of last year corrects it.</p>

| Forecast of this week's soup | Errors added up, as a share of the year's soup |
| --- | --- |
| Mean of the last four weeks | 14.5% |
| The same week last year | 14.6% |
| Last week | 6.9% |
| Recent mean, with the season exchanged | 3.8% |
| The same, without smoothing last year | 6.2% |

A single recipe has too few cooks for a shape of its own. Give it the shape of its kind, or of its main ingredient: a recipe for asparagus tart follows asparagus, whatever else is in it. That also solves the problem of a soup uploaded in July. It looks weak on its own numbers, and when September comes, its shape lifts it before it has earned anything.

### Feasts that move

Some days have a shape that no week number can hold. Pancakes peak on Shrove Tuesday, 47 days before Easter. That was 17 February in 2026, and it is 9 February in 2027. Copy last year's calendar and the pancakes arrive a week late. `easter` computes the date, so count in *days until the feast* instead of in weeks of the year. Ramadan moves about eleven days earlier each year, Diwali and the Lunar New Year move with the moon, and school holidays move with the region. Keep a table of dates per region, bought or maintained by a person, with days before and days after as facts.

Do not guess who keeps which feast. Offer "recipes for Diwali" to a whole region when its days come, in the same way as anything else that is popular nearby, and let people's own taps decide whether they see more. A screen that greets someone with a feast of a religion it has inferred has told them something about itself that they will not forget.

### The other half of the world

December is summer in Melbourne. If the shape is learned from all people together and most of them live in the north, southern readers get stews at Christmas. In the made-up year, using the northern shape for the south gives errors of 32% by the same count, more than twice as bad as using no season at all. Compute shapes per climate region, and fall back to no season where a region is too small. A wrong season is worse than none.

## Deep dive: the people who write the recipes

Until here the only people in the story were the ones who cook. Forty thousand others have given the app its recipes, for nothing but the hope that somebody makes them. The ten places on the home screen decide who gets that and who does not.

### What two years do

Suppose every author has some skill, uploads about once a month, and may give up if nobody sees the result. Suppose also that each recipe slowly loses its pull as people tire of it. The model is made up, and the one thing it adds to all the simulations before it is that *the supply of recipes reacts to the ranking*.

### Python
```python
def two_years(reserved, weeks=104, authors=200, shows=100000, seed=0):
    """A made-up app with recipe writers who leave when nobody sees their work.

    Each week the shows go to recipes in order of their estimated cook rate, the r-th
    getting a share in proportion to 1 / r, except for a `reserved` share that is dealt
    out equally among recipes under three weeks old. Every recipe's true rate fades by
    3% a week, as people tire of it. An author uploads in one week of four; three weeks
    after an upload seen fewer than 100 times, one in three gives up. Five join a week.
    Returns a (writers still active, cooks per 1,000 shows) pair for each week.
    """
    rng = random.Random(seed)
    skill = [rng.gauss(0, 0.4) for _ in range(authors)]
    active, recipes, history = set(range(authors)), [], []
    for week in range(weeks):
        for _ in range(5):
            active.add(len(skill))
            skill.append(rng.gauss(0, 0.4))
        for author in sorted(active):
            if rng.random() < 0.25:
                rate = 0.007 * math.exp(skill[author] + rng.gauss(0, 0.4))
                recipes.append({"by": author, "born": week, "rate": rate, "cooks": 0.0, "shows": 0.0})
        order = sorted(recipes, key=lambda r: -(r["cooks"] + 1.4) / (r["shows"] + 200))
        scale = sum(1 / place for place in range(1, len(order) + 1))
        fresh = [r for r in recipes if week - r["born"] < 3]
        cooked = 0.0
        for place, recipe in enumerate(order, start=1):
            given = (1 - reserved) * shows / place / scale
            if week - recipe["born"] < 3:
                given += reserved * shows / len(fresh)
            hits = max(0.0, rng.gauss(given * recipe["rate"], math.sqrt(given * recipe["rate"])))
            recipe["shows"] = 0.97 * recipe["shows"] + given
            recipe["cooks"] = 0.97 * recipe["cooks"] + hits
            recipe["rate"] *= 0.97
            cooked += hits
            if week - recipe["born"] == 2 and recipe["shows"] < 100 and rng.random() < 1 / 3:
                active.discard(recipe["by"])
        history.append((len(active), 1000 * cooked / shows))
    return history
```

I ran it with nothing reserved for new recipes, and with 5%, 10% and 20% of the views.

| Share of views reserved for new recipes | Cooks per 1,000 views, first four weeks | First year | Second year | Writers still active at the end |
| --- | --- | --- | --- | --- |
| None | 12.9 | 16.0 | 11.8 | 73 |
| 5% | 12.7 | 16.7 | 15.3 | 199 |
| 10% | 12.4 | 16.3 | 17.1 | 379 |
| 20% | 11.9 | 15.7 | 17.1 | 712 |

![Two charts over 104 weeks. Above, active writers: with nothing reserved the line falls from about 200 to 70, with 10 per cent it rises to around 400. Below, cooks per 1,000 views: the line with nothing reserved is slightly ahead for the first eight months, then drops to about 12, while the 10 per cent line keeps near 17.](10-writers.svg)
<p align="center">Figure 15: What an app does to its own supply. The policy that wins the first months loses the second year.</p>

Reserving nothing wins the first months. That is what makes it dangerous. Every experiment of ordinary length would compare the first column, find that the reserved views cost cooks, and recommend abolishing them. By the time the good recipes have grown stale, the people who would have written the next ones have left, and no experiment is running any more.

The particular numbers follow from the assumptions, above all from the one that a third of ignored authors stop. You can measure that one: take authors whose last recipe was seen fewer than 100 times and compare how many upload again within three months with those whose recipe was seen a thousand times, for recipes of similar quality. If there is no difference in your app, this section matters less to you. Find out before you decide.

### Close calls should take turns

A ranking turns small differences into large ones. Take ten recipes with cook rates from 1.00% down to 0.91%. Sorted by rate, the first gets 18.5% of the attention and the last 5.6%, less than a third as much, for a difference in merit of a tenth. And that difference is within our own error: a rate of 1% measured on 10,000 views wobbles by 0.1 points.

### Python
```python
def take_turns(scores, doubt, rng):
    """An order in which recipes too close to call swap places from screen to screen:
    each score is nudged by a random amount of about the size of our own doubt."""
    return sorted(scores, key=lambda r: -(scores[r] + rng.gauss(0, doubt)))


def views_and_cooks(scores, doubt, screens=20000, seed=0):
    """(share of views of each recipe, cooks per 1,000 screens) if scores were true."""
    rng = random.Random(seed)
    seen = dict.fromkeys(scores, 0.0)
    for _ in range(screens):
        for place, recipe in enumerate(take_turns(scores, doubt, rng)[:len(SEEN)]):
            seen[recipe] += SEEN[place]
    total = sum(seen.values())
    return ({r: v / total for r, v in seen.items()},
            1000 * sum(v * scores[r] for r, v in seen.items()) / screens)
```

`take_turns` adds a little noise to each score before sorting, about as much as our doubt. Over many screens, recipes that are truly close share the good places.

| Size of the noise, in points | First recipe's share of views | Last recipe's share | Cooks per 1,000 screens |
| --- | --- | --- | --- |
| None | 18.5% | 5.6% | 52.1 |
| 0.02 | 16.1% | 6.0% | 52.0 |
| 0.05 | 13.4% | 7.3% | 51.8 |
| 0.10 | 11.8% | 8.4% | 51.7 |

At a noise of 0.05 points the ratio between first and last falls from 3.3 to 1.8, and the price is 0.6% of the cooks, *if* our estimated rates were exactly right. They are not, so the real price is smaller. This is the random choice among close calls that the section on replay asked for, so it pays twice: the authors share the light, and the log can judge the next ranker. The recipes a person loves best are not close calls, and keep their places.

### What the authors see

An author who sees "your recipe had 12 views" for three weeks concludes that it was bad. The truth may be that nobody was asked. Tell her what happened, in this order: how many people noticed it, how many opened it, how many cooked it, and where that stands among recipes with as many views. "Shown to 1,150 people in its first two weeks. 41 opened it and 9 cooked it, more than for two thirds of new recipes." If it was hardly shown, say so and say why: "Two ingredients are not in our catalogue yet, so people with allergies did not see it." That sentence turns a member into a helper.

Expect some authors to push back against the machine. A few will put "quick" in a title for a two-hour stew, upload the same cake five times under five names, or leave their own recipe in cooking mode overnight. The defences are ordinary ones. Take the time from the steps and not from the title. Count cooks per person, once per recipe per week, which `cook_score` already does within a session. Treat near-copies as one recipe that shares one trial, credited to whoever published first. Limit any author to two places on a screen. And when a rule catches someone, tell them which rule.

There is some law here too. Where members publish recipes to the public, the app is an online platform in the sense of the European Union's Digital Services Act. Article 27 asks such platforms, unless they are small enterprises, to set out in their terms, in plain language, the main parameters of their recommender system: which criteria matter most, and why. If there are several versions to choose from, people must be able to switch between them easily. A page that says "we rank by how likely you are to cook a dish, we keep one place in ten on some screens for new recipes, and nobody can pay for a place" would be a good start, and an app of any size can afford to publish it.

## Deep dive: is it good for people?

A system that aims for time in the app will find ways to keep people scrolling. Ask in surveys whether people liked what they cooked. Let them say "not this" and see it take effect at once. That button gives better data than a thousand skipped items.

"At once" is a design constraint. The tap is written to a small per-person store that the service reads on every request, removing that recipe for 30 days and lowering similar ones, without waiting for the nightly job. Sending the tap through the event stream instead would let the recipe appear once more on the next screen, which is exactly what makes people stop using the button.

How far should one tap reach? She taps "not this" on liver and onions. She may mean this recipe, or liver, or all offal, or that she has had it twice this week. The tap does not say, and guessing too widely does harm: a rule that hides everything with onions leaves very little dinner. So hide the recipe itself for certain. Lower similar recipes by an amount that depends on how alike they are, and let that fade like any other interest. Then offer one optional question with three answers, "not this one", "nothing with liver" and "not today". The second becomes a rule in her settings, where she can see it and take it back. A preference that the app has inferred and keeps to itself is the kind that people cannot correct.

A short survey to a random 1% of people who cooked a suggested recipe, "Would you make this again?", gives a measure that cannot be gamed by photos or titles. When it and the cook score disagree, the survey wins, and the weights are revisited.

### What the lists give away

The settings hold a person's allergies and diet. The rest of the system can leak them without meaning to. If the taste vector is trained on what she cooks, and what she cooks never contains gluten, then the vector knows, and so does anybody who can read the vectors. A log line that says "37 candidates removed by the allergy filter" says it too. So does a shared tablet in the kitchen, whose screen explains "because you avoid pork".

Health is a special category of personal data under Article 9 of the European Union's General Data Protection Regulation, and so are religious beliefs, which a diet can reveal. Processing such data is forbidden unless one of a short list of conditions holds, of which explicit consent is the usual one here. In practice: ask for the setting with a sentence about what it is used for; keep it in its own store with its own access list; strip the filter's counts from ordinary logs; treat taste vectors as personal data, and delete them with the account; and never explain a suggestion by a rule about health or belief. "People who cooked the lentil dhal liked this" is always available, and it is true.

### Food is not a neutral subject

A ranker that learns from cooks learns what people do, and some people are trying to do something else. Someone may have asked for fewer sweet things, and the model sees that cakes succeed with her. Someone recovering from an eating disorder does not want a screen that has noticed how reliably she opens recipes labelled light. The model cannot tell a habit that someone enjoys from one they are fighting.

Give people a say that outranks the model: "less of this" for a whole kind, which acts as a rule for as long as it is set and never expires quietly. Never build a source called "healthy for you", which would be medical advice from a program that has seen some dinners. Do not show calories unless they are asked for. And keep a list, agreed with somebody who knows the subject, of recipes that are never *suggested*, though anyone may search for them: extreme diets, fasting plans, food for infants. Suggesting is an act of the app, and searching is an act of the person.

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

Two choices hide in that average. A screen without any positive label has no best order, so the function returns 0 for it, and with more than half of the screens empty the average would mostly report how many people opened anything at all. Leave those screens out and say how many there were. And the formula copes badly with the negative score of a "not this". On a screen with one open, worth 1, and one "not this", worth −10, even the best order has a gain below 0, and the function returns 0 whatever the order was. Set negative scores to 0 before computing NDCG, and count "not this" taps separately, as a guardrail.

Offline numbers carry a known flaw: every label comes from lists the old system chose, so a new ranker that would surface recipes nobody was shown cannot get credit for them. The shuffled slice and the reserved new-recipe slot reduce this, and the experiment settles it. Run the experiment with people, not screens, as the unit, for at least three weeks, because a new ranker often wins its first week simply by being new. The primary measure is cooking sessions per weekly active person; the guardrails are the "not this" rate, the survey and the share of views given to new recipes.

| Question | Instrument | What it cannot say |
| --- | --- | --- |
| Is the code right? | Replaying logged requests through old and new | Whether the lists are better |
| Is the order better on what was shown? | NDCG on the following week | Anything about recipes that were not shown |
| Would its favourites do well? | The shuffled slice, weighted | Anything about differences of a few per cent |
| Do people cook more? | An experiment on people, three weeks | What happens in a year |
| Does the screen add cooks at all? | The ghost group, all year | Which part of the system to thank |
| Do people like what they cooked? | The survey | Why |
| Do writers stay? | Their own numbers, by quarter | What caused it, without a trial of its own |

### How large must the experiment be?

Work it through once, because the answer is uncomfortable. The home screen leads to 420,000 cooks a week. People also cook from search, from saved recipes and from links, and all of that together comes to 0.9 cooking sessions per weekly active person, or 1.44 million a week. A new ranker makes the home screen 5% better: 21,000 more cooks. Suppose half of them replace a dinner that would have been cooked from a saved recipe anyway. That leaves 10,500, which is 0.7% of all cooking.

The primary measure should move by 0.7%, from 0.900 to 0.9066. The number of sessions varies a good deal between people, with a standard deviation of about 1.7. With the usual 5% for a false alarm and 80% for seeing a real effect, each group needs

$$\frac{2 \times (1.96 + 0.84)^2 \times 1.7^2}{0.0066^2} \approx 1{,}040{,}000$$

people, and the app has 1.6 million in all. A real improvement, larger than most rankers achieve, cannot be seen in one week by the measure that everybody agreed on.

Three things help. The adjustment by earlier behaviour in Chapter 5 is strong here, since people who cook a lot go on cooking a lot: with a correlation of 0.7 between the weeks before and the weeks during, the variance falls to $1 - 0.7^2 = 0.51$ of what it was, and 530,000 per group will do. Running for three weeks averages out some of each person's weekly luck. And a closer measure, cooks credited to the home screen, moves by 5% where the primary one moves by 0.7%. Use the closer one to decide whether the ranker does what it was built to do, and the primary one, with its range, to check that it is not merely moving dinners from one shelf to another. Report both numbers next to each other. A team that shows only the first will claim 5% every quarter, and at the end of the year nobody will understand why cooking has grown by 3%.

### What leaks between the two groups

An experiment assumes that what one group gets does not touch the other. Here it does, in four places.

**Popularity.** The popular-nearby source counts everybody's cooks. If the new ranker finds a good curry, the count rises and the old group is shown the curry as well. The difference between the groups shrinks. Keep separate counts for the two groups while the experiment runs.

**The training log.** Both rankers are retrained daily on the log of both groups, so the old one learns from the new one's discoveries. For a clean comparison, train each on its own group's screens.

**Households.** Two people who share a kitchen eat one dinner. Assign by household where you know it.

**The writers.** They belong to no group. If the new ranker is hard on newcomers, authors lose readers in half the audience, and those who leave are gone for both halves. The experiment will show no difference, because both groups lost the same recipes.

The last one cannot be repaired by better bookkeeping. It needs an experiment on *authors*: pick half of the new recipes at random, give them twice the trial, and compare how many of their authors upload again within three months. That too has a leak, since the extra views of one half are taken from the other. Take them from the rest of the screen instead, for the length of the experiment, and accept what it costs. With 3,000 authors a month and a quarter of them returning, you can see a change of about five points. It takes a quarter of a year to find out, and it is the only way to learn whether the reserved slot is worth what it costs.

## Monitoring

| Signal | Look at it | Act when | Why |
| --- | --- | --- | --- |
| Allergen audit: an independent job rechecks every served list | Within the hour | One violation | The one failure that must never happen |
| Share of screens served by the fallback list | Every minute | Above 2% for five minutes | Sources or ranker failing quietly |
| Cook rate per screen, by region and hour | Daily, against the same weekday | Down 10% two days running | The main outcome, early |
| Share of candidates from each source | Hourly | Any source under half its usual share | A source that dries up changes every list |
| Recall of the nearest-neighbour index against exact search | Nightly | Below 90% | The index decays as recipes are added |
| Ratings per recorded cook | Daily | Outside its usual band | The cook signal itself has broken |
| Distinct recipes shown per week | Weekly | Down 5% in a month | A falling number means the system is narrowing |
| New recipes with fewer than 100 views after two weeks | Weekly | Above 2% | Authors nobody was shown |
| Share of views by cuisine, language and region of the author | Monthly | A group at half its share of the good recipes | A rule with a side effect |

The signal on distinct recipes guards against a quiet loop, described in Chapter 7: the model shows what it already believes in, gathers evidence only about that, and shrinks the catalogue people ever see.

A dashboard shows averages, and nobody opens an average. So keep twenty *test people* as well: invented accounts with a history and settings that never change. One is a vegan student in Leeds with twenty minutes on a Tuesday. One has a sesame allergy, one shares an account with a teenager, one cooks mostly Nigerian food, one lives in Sydney, one joined this morning. Every Monday, somebody reads all twenty lists aloud to the team. It takes a quarter of an hour, and two of the incidents below would have been caught by it.

## Four incidents

These are invented, and each is put together from ordinary parts. In all four, every component did what it had been told to do.

### The list on the phone

Rosa's daughter was found to be allergic to sesame on a Monday. On Tuesday at 08:10 Rosa added sesame to the settings, on her laptop. The next request from the laptop was filtered correctly. At 17:40 she stood in a supermarket with no signal and opened the app on her phone. It showed the list from its last visit, on Monday evening, as designed. The second recipe was aubergine with tahini. Above the list stood a small badge: "Filtered for your allergies".

She knew what tahini was, and wrote to the company.

![Three lanes against time. Settings: sesame is added on Tuesday at 08:10. Server: lists built before then have no sesame rule, lists after it do. Phone: a list stored on Monday at 19:30 is shown on Tuesday at 17:40, without a signal, still wearing the badge that it was filtered.](10-phone-list.svg)
<p align="center">Figure 16: A list that was correct when it was made. Nobody checked it at the moment it was shown.</p>

The filter had run when the list was made, against the settings of that moment. The audit had found nothing, because it asked the same question: was each list correct *when it was served*? Both were right. The badge was a sentence about Monday.

The repair moved the check to the moment that matters. The phone now keeps its own copy of the settings, with a version number, and every stored recipe carries the full set of allergens it leads to, computed by the server. The phone compares the two before it draws anything. A change of settings on any device is pushed to the others. And since a phone without a signal cannot know whether something has changed elsewhere, it then shows only those stored recipes that are free of every listed allergen, and says why. That costs everybody else a few good suggestions on the rare evenings without a signal. The badge is drawn by the check itself, so it cannot appear without one. The audit reads the lists that were *displayed*, with the version that was used.

The general lesson is about every stored answer in this design. The half-hour list, the cached features and the phone's copy each fix a decision at one moment and use it at another. For most facts, a little staleness is a bargain. For a rule, it is a violation with a delay.

### The week everyone cooked

An update of the app changed how cooking mode was closed. If someone left it with the back gesture, the timer went on running. Within two days, recorded cooks were up by 22%. There was a message in the team channel with a picture of a rocket.

The ranker is retrained daily on eight weeks, so the new labels were a small share at first, and grew. An opened recipe now counted as cooked if the phone was left on the table for a while. Opens follow photos. After two weeks, the lists had drifted towards layered cakes and burgers in close-up, the "not this" rate had risen by a third, and the cook score had never been higher.

What gave it away was a ratio. People rate about one cook in six. Ratings had not grown at all, so ratings per cook had fallen from 0.17 to 0.14 on the day of the release, and only on the new version of the app. Somebody had looked at cooks and at ratings every day for two weeks, on separate charts.

They removed the affected labels, by app version, retrained on what remained, and put the ratio on the monitoring page. They also added a gate: when the share of positive labels in the newest three days differs by more than 10% from the four weeks before, the daily retraining stops and waits for a person. A label is a measurement. When a measurement improves by a fifth overnight, suspect the instrument first.

### Soup in January

The app opened in Australia in January, with 40,000 people in the first month. The cook rate per screen was 30% below that of comparable new markets. The market team wrote a page about Australian cooking habits.

In fact every seasonal fact was upside down. The season shapes were computed per region, and a region with less than a year of data fell back to the shape of all people together, who are nearly all in the northern half of the world. The model had learned to trust the season heavily, for good reason. So in the hottest week of the year it offered Sydney oxtail stew, and the popular-nearby source, still short of local cooks, had fallen back in the same way and agreed.

A developer visiting her parents in Newcastle, New South Wales, opened the app at the table and saw it at once. The fallback for a missing season is now *no season*, and climate region is a field that somebody fills in when a country is added, with a choice of shapes that already exist, shifted by half a year where needed. The test person in Sydney dates from that week.

It took eleven weeks to notice, though everyone who used the app in Australia could have told them on the first day. Nobody had asked, and the page about cooking habits had made the number feel explained.

### One dish called African

The variety rule in the first version used the tags that editors gave to recipes. Editors tag what they know. A carbonara was "pasta, italian, quick". Jollof rice, egusi soup and suya each had a single tag, "african".

Work out what `varied_list` does with that. Two recipes with the same single tag have a similarity of 1. Once jollof rice was on the list, egusi soup, with a score of 0.89, was worth $0.7 \times 0.89 - 0.3 \times 1 = 0.32$. A second Italian pasta with a lower score of 0.86, already next to a carbonara, was worth $0.7 \times 0.86 - 0.3 \times 0.75 = 0.38$. The rule treated the dishes of a continent as versions of one dish, and allowed one per screen, to everybody, including people who cook nothing else.

The views of those recipes fell by about 40% in the month after the variety rule came in. The overall experiment had been a clear success. Eight authors wrote to ask what they had done wrong, and got a friendly reply that the ranking is automatic. The ninth was a data analyst and sent a chart.

The similarity now comes from ingredients, method and learned vectors, and no longer from tags alone. A monthly report lists the average similarity *within* each cuisine, where any group that looks unusually alike to the machine is checked for thin tagging. And the share of views by cuisine and by the author's region is one of the numbers an experiment must report before anybody calls it a success.

## From small to large

With 500 recipes and a few thousand people, most of this design is unnecessary. Score all 500 recipes for every request; there is no need for candidate sources or an index. Taste embeddings need far more cooks than a small app has, so use popularity, recipe tags and the person's own saved recipes. Keep the allergy filter, the varied list, "not this" and the time-of-day fact, because they matter at any size. Add embeddings when there are enough cooks per recipe to learn them, typically tens of thousands of people, and an approximate index when exact search no longer fits in the time budget.

In the other direction, suppose the app grows tenfold, to 30 million people and 2 million recipes. What bends, and what breaks?

| Part | At ten times the size |
| --- | --- |
| Ranking | 1,000 requests a second at peak, about 8 cores of scoring. Nothing breaks; add servers |
| Taste vectors | 256 MB for recipes and 3.8 GB for people. The index is still small enough for every server |
| Reserved slot | 1,500 new recipes a day and ten times the screens: still 86 views a day each. Nothing changes |
| Event log | 36 GB a day. Popularity is counted in several places and added up |
| Mapping ingredients | 1,500 recipes a day in twenty languages. This breaks |
| Allergen audit | 4.5 million rechecks a day: under a minute of processor time |
| Seasons, feasts, dinner times | One table becomes forty, each with an owner |

The arithmetic parts grow without trouble. The part that breaks is the one done by people. At 150 recipes a day, somebody can check what "Nan's special sauce" is made of. At 1,500 in twenty languages, nobody can. So the work has to move to the moment of writing: the upload form offers ingredients from the catalogue as the author types, asks "what is in it?" for anything unknown, and says plainly that the recipe will not be shown to people with allergies until that is answered. The author is the one person who knows.

At a hundred times the size, different countries have become different apps that share machinery, and one more thing changes: there is enough data to let one large model read a person's whole history as a sequence and propose candidates directly. That replaces two or three of the sources. It replaces none of the rules, the trials or the audits.

### Designs that were turned down

**One large model from the start.** It would read everything a person has done and name ten recipes. It is attractive because it has no stages to tune. For this app it was rejected on three grounds: the team is five people; 60,000 cooks a day over 200,000 recipes teach a large model little about most of them; and a list that comes out of one model cannot easily be mixed, capped or explained. The decision should be looked at again when any of the three changes.

**The index alone.** Skip the ranker and show the nearest ten recipes to the taste vector. In the made-up kitchen that costs a quarter of the cooks, 59 against 76, since a dot product of tastes knows nothing about Tuesday. It would be a good first release, though.

**Editors only.** Forty lists made by hand, chosen by season, weekday and declared diet. It came closer than the engineers expected, and it survives in three places: as the fallback list, as the photos shown to newcomers, and as the baseline that every new ranker must beat. An app with 20,000 people should stop here.

## Two other kitchens

The same pieces look different where the constraints differ. Both cases are made up.

### A hospital menu

A hospital with 900 beds lets patients order tomorrow's meals on a tablet. The kitchen offers 24 dishes a day. Far too much comes back on the plates, and people who are ill need to eat. Could the list be ordered so that they choose something they will finish?

The rules come from the ward and not from the patient: kidney diets, soft food for people who have trouble swallowing, allergies from the medical record. They decide *which* dishes appear, and no model touches that. What remains is the order, and Figure 8 says that order alone moves choices. The average stay is four days, so nearly everybody is a newcomer, and there is no use for taste vectors at all.

| In the app | In the hospital |
| --- | --- |
| Cook score | Share of the plate eaten, estimated by the person who collects the tray |
| Steadied rate per recipe | Steadied share eaten per dish, by kind of ward |
| Reserved slot for new recipes | New dishes are tried in the staff canteen first |
| Shuffled slice to measure position | Two menu orders on alternating weeks, by ward |
| Allergy filter applied twice | Applied at ordering, at plating and at the bedside |

The shuffled slice was turned down by the ward sisters, and they were right: a patient is not there to improve the menu. Alternating two sensible orders by week answers the same question and gives nobody a worse list on purpose. The first finding needed no model either. Dishes described with one more adjective were ordered more and finished less.

### A vegetable box

A farm sends boxes to 4,000 households every Thursday, with three printed recipe cards in each. This week the field has 4,000 celeriacs, and they will be in the boxes whether people know what to do with them or not.

Here the question is turned round. The app asks which recipe suits this person. The farm asks which recipe will get *this vegetable* eaten, and the choice is limited by what grew. There is no screen and no log of views. The signal is that people can swap one vegetable for the next week, and 30% of them swap celeriac after having had it once.

The cards are printed in batches, so a personal list is out of the question, but four batches are possible. Each of four celeriac recipes goes to 1,000 households at random, and the swap rate in the next celeriac week decides. With 1,000 per group, a fall from 30% to 24% can be seen, and one from 30% to 28% cannot. So they test recipes that differ a great deal, a soup against a slaw and not two soups, and keep the winner in a box file with the vegetable's name on it. After two winters, the box file is the recommender.

## The card, the plan and the review

Chapter 1's one-page card, filled in for this system, is short enough to read at the start of any meeting about it.

| | |
| --- | --- |
| Decision | Which ten recipes the home screen shows to this person now |
| Success | Cooking sessions per weekly active person, with added cooks by source from the ghost group |
| Must never happen | A recipe containing a declared allergen on any screen, on any device |
| Must not get worse | "Not this" rate, survey score, share of authors who upload again |
| Model | Boosted trees on the cook score, daily; tastes nightly; positions as a fixed term |
| Not used by the model | Allergies, diets, religion, anything about health |
| Chance on purpose | 1% of screens shuffled; close calls take turns; one slot in ten on a fifth of screens for new recipes |
| If it fails | Popular nearby, filtered; then the phone's own list, checked again |
| Owner of the rules | A named person who may stop a release |

A sensible order of work for a small team follows from the ladder, and from what must not wait.

| Weeks | Work | Done when |
| --- | --- | --- |
| 1 to 2 | Log lists, seconds on screen, source, place, versions. Editors' lists on the screen | A screen can be rebuilt from the log |
| 3 to 5 | Ingredient catalogue, filter, audit, phone check | Two people have tried for a day to get a nut past it |
| 6 to 7 | Steadied rates, own kinds, time available, `varied_list` | It beats the editors' lists in an experiment |
| 8 to 9 | Shuffled slice, position effects, reserved slot, ghost group | A month of clean data can begin |
| 10 to 13 | Taste vectors, index, ranker | It beats the rates in an experiment |
| 14 onwards | Seasons, newcomers' photos, writers' page | One at a time, each with its own test |

The filter comes before any personal list, since a personal list is what makes people trust the screen. The random slices come before the first model, because the model's first question will be answered by data that must already exist.

In a review, these are the questions that find the holes.

1. Take one recipe off one screen of yesterday's log. Can you say which source proposed it, at what place, by which model, and what its chance of being there was?
2. Name every place where a list or a decision is stored. For each, what happens if the person's allergies change now?
3. What does the filter do with an ingredient it has never seen, and with a store that does not answer?
4. Which part of the cook score would rise if the app got worse?
5. How many cooks does each source *add*, and when was that last measured?
6. How many views does a new recipe get in its first two weeks, and what does its author see?
7. Which of the rules treats one cuisine, language or region differently, and who would notice?
8. If the new ranker is 5% better, will the planned experiment see it?
9. What do we show in the first minute, at midnight, in July, and in the other half of the world?

## Common mistakes

**Optimising clicks.** The app succeeds when people cook; clicks reward photos.

**A fixed cooking threshold.** It punishes quick recipes, the ones people want most on weeknights.

**Treating unseen items as rejected.** Only items that were on screen can be negatives.

**Making allergies a feature.** A large enough score would outvote it. Allergies are a filter, applied twice, and once more on the phone.

**Looking for allergens in the text.** "Marzipan" does not contain the word nut.

**Filtering after the search.** People with the strictest needs are left with five candidates.

**Ten best scores as the list.** Without variety, the screen is one dish ten times.

**Training on taps without correcting for position.** The model learns its own order.

**Counting popularity without views.** A count mostly reports who was shown.

**Taking credit for habits.** A dish somebody cooks every Tuesday was not suggested by you.

**Letting one occasion define a person.** Fade interests over time and treat occasions separately.

**A hundred views as a trial.** A quarter of the good newcomers will not have had a single cook by then.

**One season for the whole world.** For half of it, that is worse than no season.

**Judging the reserved slot by a month's experiment.** Its cost comes at once and its benefit after half a year.

## A mock interview

The setting is new, so that the answer cannot be a repetition of the chapter.

**Interviewer:** We run a site that sells knitting patterns. Sixty thousand patterns, by four thousand independent designers. I want a "you might like" row of eight on the front page. How would you go about it?

**Candidate:** Let me ask about the business first. What does a pattern cost, and who gets the money?

**Interviewer:** About £5. The designer gets £4 of it.

**Candidate:** So this row decides people's income. How many visitors, and how many sales?

**Interviewer:** Around 13,000 visitors a day. One in fifty buys something. So 260 sales.

**Candidate:** That number shapes everything else. 260 sales a day over 60,000 patterns is about one sale per pattern every 230 days. Most patterns will have nothing I could learn from. Is there a weaker signal that's more common? Favourites, say?

**Interviewer:** People save patterns to a queue. About twenty saves for each sale. And they can post a photo when they've finished the thing, usually two or three months later. About one buyer in ten does.

**Candidate:** Good, that's three signals. Saves are plenty and cheap. Sales are money. Finished objects are the truth, late and rare. I'd train on saves and sales, with a sale weighted well above a save, and I'd use the finished photos as an audit, because a pattern that sells well and is never finished is a pattern with a pretty photo and bad instructions.

**Interviewer:** Why not wait for the finished photos and train on them? You said they're the truth.

**Candidate:** 26 a day, three months late. In a year that's under 10,000, spread over 60,000 patterns, and only from people who like posting photos. It's enough to compare groups of patterns, for instance whether designers who offer video help get more things finished. It isn't enough to rank single ones.

**Interviewer:** All right. What does the first version look like?

**Candidate:** No learned vectors. With this little data they'd mostly memorise noise. A pattern has a lot of content, though: garment type, technique, yarn weight, difficulty, sizes. So I'd take each visitor's saves, count which types and techniques they go for, and multiply that share by the pattern's save rate, saves over views, steadied towards the average. Both views and saves must be counted, since a plain count of saves would only show who was on the front page last year.

**Interviewer:** And a visitor with no saves?

**Candidate:** The best-saved pattern of each garment type. One hat, one jumper, one pair of socks and so on. If I can ask one thing, I'd ask what they made last, because that gives me difficulty and yarn weight together.

**Interviewer:** You haven't mentioned rules. The food people always talk about allergies.

**Candidate:** There's one here that I'd treat the same way: size. If somebody has told us which size they knit, a jumper that stops two sizes below that shouldn't be on the row. It isn't dangerous. It's humiliating, and a score shouldn't be able to outvote it. The size range has to come from the pattern's data and not from the description, and if a pattern hasn't listed its sizes, I'd leave it out for that person and tell the designer why.

**Interviewer:** Fine. Now it's running, and after two months the top twenty designers have gone from 30% of sales to 50%. Is that a problem?

**Candidate:** It might be. First I'd want to know whether it's merit. The row creates sales, sales raise the score, and the score keeps the pattern on the row, so I'd expect some of that rise from the loop alone. I'd look at the rate per view, in a slice where the order is shuffled. If the top patterns are no better per view than the ones at place 200, the row is making winners rather than finding them.

**Interviewer:** And if they really are better?

**Candidate:** Then there's still the question of what you want in two years. Four thousand designers are your stock. If two thousand of them give up, there's nothing new to show. I'd let close calls take turns: add noise to the scores of about the size of our own uncertainty, which costs very little in sales, since those patterns are equal as far as we know. And I'd keep one place in eight for patterns from the last two months.

**Interviewer:** Why two months? In the food version you'd say two weeks.

**Candidate:** Because of the traffic. One place in eight is 13,000 views a day at most, and let's say half of the visitors get as far as the row, so 6,500. If 40 new patterns arrive per day, over sixty days that's 2,400 patterns sharing 6,500 views. Under three views a day each, about 160 in the whole trial. With saves at, what would it be, 5,200 a day over all pages? I don't know the save rate per view on this row. If it's around 3%, 160 views give five saves. That's just enough to tell a very good one from a poor one. With sales alone I'd learn nothing.

**Interviewer:** Is that enough for the designer?

**Candidate:** No. I'd be honest with them about it. And I'd do better than a random audience: show a new lace shawl to people who saved lace shawls. That should raise the save rate for everyone, so the same 160 views say more.

**Interviewer:** The CEO wants to sell the first place on the row. What do you say?

**Candidate:** That it's her decision, and that three things have to go with it. It's marked as an advertisement. It isn't logged as a suggestion, otherwise the ranker learns that whoever pays is popular. And the size rule still applies to it. I'd also show her what the place earns now, so that the price at least covers that.

**Interviewer:** How will you know the row works?

**Candidate:** The obvious measure is sales per visitor. At 2%, seeing a lift of a tenth, to 2.2%, takes about 80,000 visitors in each group. That's roughly twelve days if every visitor were new, and longer because they come back. A lift of 3% would need more than ten times as many, over four months at the very best. So I'd use saves per visitor as the main measure for tuning and keep the sales experiment for big changes. And I'd hold back a small group without the row at all, permanently, to see whether it sells anything or only moves the sale from the search page.

**Interviewer:** Season?

**Candidate:** Knitters are early. Somebody who gives a jumper at Christmas starts it in September. So I'd take the shape of last year's saves and sales per type of garment and not the weather. One trap: the same date means the opposite in New Zealand, and I'd guess that New Zealand is a good market for wool.

**Interviewer:** It's our fourth largest. One last thing. What would you *not* build?

**Candidate:** The index and the two-stage funnel. Sixty thousand patterns with a handful of facts each can be scored for each visitor in a few milliseconds, or overnight. At 13,000 visitors a day, one ordinary server is bored. I'd put the time into the pattern data, because every idea I've had today depends on knowing the technique, the yarn weight and the sizes, and I'd bet that a third of your patterns don't have them filled in.

**Interviewer:** Closer to half.

What made this a good interview? The candidate turned the traffic into a rate per pattern within the first two minutes, and that one division ruled out most of the machinery in this chapter. She used three signals for three different jobs. She found a rule in a setting where the interviewer had hinted there was none. When she did not know the save rate, she said so, chose a value aloud and went on. And she named the people who earn their living from the row before the interviewer did.

What could have been better? She let the reserved place stand at five expected saves per pattern, which is thin, and did not say what happens to a pattern when its trial ends. A stronger answer would have added that a pattern's first saves from its designer's own followers say little about strangers.

## In an interview

Start with what success is, because "engagement" is the trap in this question. Then sketch the funnel, and spend time on rules that cannot be broken, variety, cold start and position bias. Interviewers listen for the difference between a prediction and a rule.

**"Why not train on clicks? There are far more of them."** Clicks measure attraction, not satisfaction. A model trained on them learns to promote dramatic photos and long titles. Clicks can be one signal among several, weighted low, which is what the cook score does.

**"Your offline NDCG improved, but the experiment showed no change. Why?"** The offline data came from the old ranker, so the new one is judged only on recipes the old one chose. Or the gain was on positions people rarely see, or the experiment ran too short or too small. I would check the effect by position and by the share of new recipes in the lists.

**"A recipe goes viral on social media this afternoon. How fast does the app react?"** The popular-nearby source is counted from the event stream every few minutes, so it appears there within the hour. The taste source waits for the nightly job. That split, slow learning and fast counting, is deliberate.

**"How would you explain a suggestion?"** From its source: "because you cooked the lentil dhal", or "popular near you this week". Sources make honest explanations cheap, which is another reason to keep them separate.

**"Your candidate stage misses half of what people cook. Isn't that terrible?"** It may be harmless. I would compare the *final list* from 500 candidates with the final list from the whole catalogue, on a sample. If another curry stands in for the missing one, nothing was lost. I would worry if the misses fell on one group, such as people with diets or newcomers.

**"Why have a second stage at all? Compute everyone's ten recipes overnight."** For a small app I would. What gets lost is the moment: the time until dinner, what was tapped away a minute ago, a changed allergy. A middle way is to store 500 candidates per person overnight and rank them on request.

**"How do you find a good value for the variety setting?"** I would look for the reason first: we do not know tonight's mood. If I can estimate the moods from past cooks, I choose the list that is most likely to contain something suitable, and the amount of variety follows from the doubt. If I cannot, I try three settings in an experiment and look at cooks and at the "not this" rate.

**"The app shows a nut recipe to someone with a nut allergy. Walk me through the next hour."** Take the recipe away from everybody with that allergy, now, before asking why. Contact the person. Then find out which case it is: a wrong entry in the catalogue, a recipe that was edited after its check, or a list stored before the setting changed. Search the log of displayed lists for others who were shown the same recipe. Only then repair the cause, and add that case to the tests of the audit, which should have found it first.

**"How do you know that the model is not simply repeating what it showed before?"** Three signs. The number of different recipes shown per week falls. Models trained on the shuffled slice and on the full log disagree about recipes that are usually low. And a recipe moved up by chance does better than predicted. The repairs are the correction for position, a slot for new recipes and chance among close calls.

**"What would you do with ten times the data?"** First, finer steadying: rates by region and season for each recipe. Next, learned vectors for the shared "moods" of a household. More data would not answer the questions about habits and about writers, because those need experiments and not rows.

**"Two people share an account. What do you do?"** I would not try to find out who is holding the phone. I would group the account's own cooks into two or three clusters and make sure that each is on the screen, near the times when it usually appears. If they want separate lists, a visible switch is better than a guess.

**"Would you use a language model here?"** For filling in: proposing tags and ingredient links for uploaded recipes, which a person confirms, and for turning a recipe's text into a vector, so that a new one has a place on the first day. I would not let it decide what is safe, and I would not let it write a reason that the system did not have.

**"A member complains that his recipes are never shown. What can you tell him?"** Exactly what happened, since the log has it: how many people noticed each one, from which source, and how it did compared with others that had as many views. If it was never tried, that is our fault, and there is a number on the monitoring page that should have caught it.

**"What would make you switch the whole thing off?"** An allergen on a screen that I could not explain within minutes. The popular list with the filter from the ingredient catalogue is a decent product, and I would rather show that for a week than guess.

## Try it

1. Someone cooks for a child's birthday once. How do you stop the app from suggesting cake for months?
2. Which parts of this design would you leave out for an app with 500 recipes?
3. With a balance of 0.5, what does `varied_list` choose first and second from the five recipes in the trace?
4. A screen shows four recipes whose cook scores are 4, 0, 0 and 11. What is its NDCG at 4?
5. With the catalogue from the Caesar salad example, is a salad of lettuce, croutons and lemon dressing safe for someone avoiding fish?
6. In the shuffled slice, position 5 had a tap rate half that of position 1. How much should a tap at position 5 count when weighting by the effect?
7. Someone opens a 50-minute recipe, saves it, spends 22 minutes in cooking mode and rates it 3 stars. What is its cook score?
8. Recipe A was cooked 12 times in 400 views and recipe B 90 times in 9,000. The usual rate is 0.7%. Which comes first if each is steadied with 1,000 extra views? And with 10,000?
9. Use the table of five recipes and three moods from the section on variety, for a person whose chances are 0.2 for a hurry, 0.3 for time to spare and 0.5 for a treat. What are the first two recipes of the hedged list, and what is the chance that one of them will do?
10. The log of a slot has eight rows: on weekdays, A was shown three times with chance 0.5 and cooked once, and B once with chance 0.5 and cooked. At the weekend, B was shown twice with chance 0.25 and cooked once, and A twice with chance 0.75 and cooked once. Judge the rule "A on weekdays, B at weekends" in the three ways that `replay` offers. Why do the last two differ so much?
11. Someone made pancakes on days 2, 5, 9, 30 and 33. Today is day 37. What does `due_again` say, and what would it say with an average in place of the median?
12. A stew was on screen s5 on day 10 and on screen s6 on day 12, together with a pie. The person cooked the stew on days 13 and 15.5 and the pie on day 16. Which cooks get credited, with a window of three days?
13. The team wants every new recipe to have 3,000 views in its first two weeks. With 150 new recipes a day, what share of the 9 million daily places does that take? What is it now?
14. For the last four weeks, salads averaged 300 cooks. Last year's shape has an average of 1.2 for those weeks and 0.9 for the coming one. What is the forecast? And on which date will pancakes peak in 2028, when Easter falls on 16 April?
15. An experiment on the ranker shows 5% more cooks from the home screen and no measurable change in all cooking. Give two explanations and say how to tell them apart.
16. Write `at_most(ranked, owner, limit, size)`, which takes a ranked list and keeps at most `limit` recipes by any one author. Where in the pipeline does it belong?

## Worked answers

**1.** Fade interest with a half-life of about two weeks, so the cake is worth a twentieth of its weight after two months, while regular habits renew themselves. Keep recipes tagged for occasions out of long-term taste, offer a "cooking for an occasion?" question, and make "not this" work at once.

**2.** Leave out candidate sources, embeddings and the index: score all 500 recipes on each request. Keep the cook score, the allergy and diet filter, the varied list, "not this", the time-of-day fact, and a reserved slot for new recipes. Add embeddings when there are enough cooks to learn them.

**3.** First, carbonara: $0.5 \times 0.92 = 0.46$, the highest. Second, the values are arrabbiata $0.45 - 0.5 \times 0.75 = 0.075$, chicken tikka $0.425$, lentil soup $0.35$ and fish tacos $0.33 - 0.5 \times 0.2 = 0.23$, so chicken tikka. The full list is carbonara, chicken tikka, lentil soup, fish tacos, arrabbiata: arrabbiata falls to last.

**4.** The discounted gain is $4 / 1 + 11 / \log_2 5 \approx 4 + 4.74 = 8.74$. The best order, 11 then 4, gives $11 + 4 / \log_2 3 \approx 11 + 2.52 = 13.52$. NDCG at 4 is about $0.65$.

**5.** It depends on the lemon dressing. If the catalogue lists it as lemon juice, olive oil and mustard, none of which lead to fish, the salad is safe. If "lemon dressing" is not in the catalogue and `known` is used, the recipe is hidden until a person maps it, which is the right default for an allergy.

**6.** The effect at position 5 is 0.5, so a tap there counts as $1 / 0.5 = 2$ taps at the top. That is below a cap of 5, so it needs no clipping.

**7.** Open counts 1 and save 3. The 22 minutes fall short of half of 50, so they do not count as cooking, and a 3-star rating has weight 0. The score is 4. Perhaps they cooked part of it from memory; a threshold always misjudges a few sessions, which is why the weights are checked against the survey.

**8.** With 1,000 extra views, A has $(12 + 7) / 1{,}400 = 1.36\%$ and B has $(90 + 7) / 10{,}000 = 0.97\%$, so A comes first. With 10,000 extra, A has $82 / 10{,}400 = 0.79\%$ and B $160 / 19{,}000 = 0.84\%$, and B comes first. The number of extra views says how much evidence you ask for before you believe an unusual rate. Chapter 3 shows how to estimate it from the spread between recipes.

**9.** The averages are now omelette 0.10, noodle bowl 0.115, fried rice 0.095, lamb stew 0.20 and plum cake 0.315, so the cake goes first. What remains open is a hurry 0.2, time to spare $0.3 \times 0.95 = 0.285$ and a treat $0.5 \times 0.4 = 0.2$. The stew is then worth $0.285 \times 0.5 + 0.2 \times 0.1 = 0.1625$, and nothing else reaches that. The two together have a chance of $0.315 + 0.1625 \approx 0.48$. The same function with other moods gives a different kind of list, and no dial was turned.

**10.** Five rows agree with the rule: the three weekday rows of A and the two weekend rows of B. Two of the five were cooked, so the plain figure is 0.40. Weighted: the cooked A counts 2 and the cooked B counts 4, and $6 / 8 = 0.75$. Shared: the weights of the five rows are 2, 2, 2, 4 and 4, together 14, and $6 / 14 = 0.43$. In a long log the weights would add up to about the number of rows. Here they add up to 14 for 8 rows, because by luck the rule's choices came up more often than their chances promise, and the weighted figure takes that luck for merit. The shared one divides it out.

**11.** The gaps are 3, 4, 21 and 3 days, and their median is 3.5. Four days have passed, so the answer is $4 / 3.5 = 1.14$: the pancakes are due. The average gap is 7.75 days, stretched by one holiday, and would give 0.52, much too early.

**12.** Only the first stew. It goes to screen s6, the last one before it, with a delay of one day. The second stew came 3.5 days after s6 and lies outside the window. The pie came four days after its screen, so it is unclaimed as well. If roasts and pies are often cooked at the weekend after a midweek screen, that is an argument for looking at the late cooks by kind.

**13.** There are $150 \times 14 = 2{,}100$ recipes in their first two weeks, and each needs $3{,}000 / 14 \approx 214$ views a day, together 450,000, which is 5% of the places. Now it is 180,000, or 2%. In the made-up model of the writers, 5% was already enough to keep the number of active writers steady. What it costs for this app depends on how good the audience for a new recipe is.

**14.** $300 \times 0.9 / 1.2 = 225$. Shrove Tuesday is 47 days before Easter: 16 April back to 16 March is 31 days, and another 16 days back is 29 February. A year with a pancake day on 29 February is a good test for any code that counts weeks.

**15.** Either the extra cooks replaced others, from search or from saved recipes, or all cooking did rise by an amount too small to see. Look at cooks by route: if those from search fell by about as much as those from the home screen rose, it is replacement. Then compare the range of the primary measure with the largest rise you could expect. If the range includes 0.7%, the experiment has not spoken on that question, and "no change" is the wrong word for the report.

**16.** One pass over the list is enough.

### Python
```python
def at_most(ranked, owner, limit=2, size=10):
    """The first `size` items of a ranking, with at most `limit` from any one owner."""
    chosen, taken = [], {}
    for item in ranked:
        if len(chosen) >= size:
            break
        who = owner[item]
        if taken.get(who, 0) < limit:
            taken[who] = taken.get(who, 0) + 1
            chosen.append(item)
    return chosen
```

It belongs in the last stage, together with variety, and before the final filter. On the candidates it would be too early, since an author's best recipe for this person is known only after ranking. If the list comes out shorter than `size`, take more candidates and do not relax the limit silently. The same function limits recipes per cuisine or per source, with another `owner`.

## Summary

A recommender chooses a few items from many for one person at one moment. Decide first what success is: for recipes, cooking, measured by a graded score in which each signal counts once and the cooking threshold scales with the recipe. Log what was really seen, and the chance it had of being shown. Give a late cook to one screen, and finalise labels once most cooks have arrived.

Divide by views before you call anything popular. Find candidates from several cheap sources, judge each by what only it finds, and stop adding when the final list stops improving. Put the filter inside the search. Rank a few hundred with a model that knows the moment, above all the time available, and that has the effect of position taken out.

Treat allergies and diets as rules, searched through every ingredient's parts, applied twice on the server and again wherever a list is stored. Say what you checked and never that a dish is safe.

Build the list for a person whose mood you do not know, and variety follows. Correct for position with a shuffled slice, or the order will confirm itself. Judge new rankers on a log only where the old one left something to chance. Count what each source adds, not what it is credited with, and give habits their own row. Fade interests, so that one cake does not define a person.

Ask a newcomer to tap two well-loved dishes. Give a new recipe an audience by its tags and enough views to be judged, with a bandit. Take last year's shape of the season, from the right half of the world. Let close calls take turns, and tell authors what happened to their work, because the policy that wins this month can empty the kitchen in a year.

Make "not this" instant, ask people whether they liked what they cooked, and watch the allergen audit and the breadth of the catalogue as closely as the cook rate.
