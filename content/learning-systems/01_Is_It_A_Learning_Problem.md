# 01. Is It a Learning Problem?

The best machine learning project is sometimes a rule that takes an afternoon to write. Before collecting any data, find out whether a model is needed, and what it would change if it worked.

This chapter covers the work that happens before any data is touched: testing whether a problem suits learning at all, turning a vague wish into a prediction that someone acts on, defining the thing you predict, and judging whether a model would be worth its cost. These decisions are cheap to change on the first day and expensive once a model is in production. In an interview, they are also where many candidates lose the room, by drawing a neural network before anyone has said what it is for.

## How to read this chapter

Four small organisations carry the argument. A bus company shows when a pattern is too rich for rules. A theatre shows how a wish becomes a decision, a target and a trial. A bakery supplies the money. A clinic goes through everything from the first request to the answer. All four are invented, and so are their numbers. Where a number comes from a simulation, the listing that makes the data is printed, so you can change an assumption and run it again.

| Part | Sections | What you can do afterwards |
| --- | --- | --- |
| Is it learning? | Why the question comes first, up to Ten requests | Say what kind of work a request really is, and which piece of it, if any, needs a model |
| What is the question? | Start from the decision, up to Choose the target with care | Get from a wish to a decision, a target and a label, and tell an outcome from an effect |
| Is it worth it? | Three kinds of success, up to Begin without a model | Put a ceiling on what any model could add, and a range on whether it would pay |
| The clinic | Four sections, from the framing to the verdict | Do all of it on one problem, with data |
| Elsewhere | Three cases and four failures | Recognise the same questions in other clothes |
| Using it | People, the one-page framing, the interview and the exercises | Run a framing with a team, or in front of a whiteboard |

For a first reading, take the first three parts, skip the listings, and finish with *A worked framing*. That is about 50 minutes. On a second reading, run the code: the listings form one program and need only the standard library. The night before an interview, read *Three tests*, the framing card, *The best odds are not the future*, the mock interview and the summary, then do the arithmetic exercises on paper.

## Why the question comes first

A rule is a few lines of code and a test. A model is a small system. Someone has to collect examples and answers, turn raw records into the facts the model uses, train it, check it, serve it, watch it, retrain it when the world moves on, and explain its decisions to people who are unhappy with them. Each part can break, and most break quietly.

| | A hand-written rule | A learned model |
| --- | --- | --- |
| First version | Hours | Weeks, after the data has been gathered |
| Messy cases with many causes | Poor: every exception needs another rule | Good: it weighs many facts at once |
| Changing the behaviour | Edit a line | Change the data or features, retrain, check again |
| Explaining one decision | Read the rule | Needs extra tools, and stays partial |
| How it fails | Loudly, on cases nobody wrote down | Quietly, with an answer that looks normal |
| Upkeep | Low | Ongoing: data, retraining, monitoring |

The right-hand column is not a reason to avoid models. When the pattern really is too rich to write down, the model wins easily, because the rule cannot do the job at all. The point is that a model has a running cost, and you should only pay it for something a rule cannot do.

People who have not run one tend to price a model by the part they have read about, the training. Here is a first year in hours, for a small model used once a day by one team. The hours are illustrative; put in your own.

| Work in the first year | Rule | Model |
| --- | --- | --- |
| Agreeing the decision and the target | 24 | 24 |
| Finding, joining and checking the data | 8 | 120 |
| Building the first version | 6 | 80 |
| Connecting it to the screen where the decision is made | 40 | 80 |
| Testing it and comparing it with what happens today | 12 | 60 |
| Watching it and mending it, week after week | 10 | 100 |
| Four rounds of retraining and checking again | 0 | 48 |
| Answering "why did it say that?" | 6 | 30 |
| Total | 106 | 542 |

Building the model is 80 hours of 542, about one hour in seven. At 37 an hour the total comes to 20,000, a figure that returns when the bakery does its sums. The second and later years drop the early rows and keep the last three, with a new row for replacing whatever the data came from, because sooner or later the booking system changes.

## Three tests

### Is there a pattern that is hard to write down?

Nobody can list the rules for telling a cat from a dog. Anyone can write the rule for free delivery on orders over 50.

Most real problems sit between those two, and the best sign is what happens when you try to write the rules. Take a bus company that shows "arrives in 6 minutes" at its stops. The first rule is the timetable. Then buses run 3 minutes late between 8:00 and 9:00. Then rain adds 2 minutes, except on the ring road. Then school holidays remove the morning delay, except near the hospital. A year later there are 140 rules, nobody knows which still help, and two contradict each other. When rules grow like this, each patching the last, the pattern is real but too rich to write by hand.

Three other signals point the same way: the inputs are images, sound or free text; the pattern changes faster than people can update rules, as with junk email; or the decision must weigh dozens of weak signals, none of which matters much alone.

Some problems feel hard but are not learning problems at all.

| Problem | What it really is | Why |
| --- | --- | --- |
| Free delivery on orders over 50 | A rule | The policy is the definition |
| Is this postcode in our delivery area? | A lookup | The answer is a list that somebody owns |
| Which library members have overdue books? | A query | The answer is already in the database |
| In which order should a van visit 30 addresses? | Optimisation | The goal and the limits are known; the difficulty is searching |
| How long will this bus take to reach stop 14? | Learning | Many causes interact, and there is plenty of history |
| Is this email trying to steal a password? | Learning | The wording changes weekly, and the senders adapt |

The optimisation row catches many people. Route planning is hard because there are so many routes, not because anyone is unsure what a good one is. A model may supply one *input*, such as how long each street takes at 17:00.

### Is there enough experience to learn from?

The past has to resemble the future, and somebody has to know what the right answer was.

That sentence holds three conditions: the examples exist, each has its answer attached, and the world that produced them still holds.

On the first, count the rare outcome, not the rows. A chain of hairdressers with 40,000 past bookings and a no-show rate of 3% has 1,200 no-shows to learn from, which is enough for a simple model with a dozen facts. A payments company with ten million transactions and one fraud in 20,000 has only 500 frauds, fewer than it sounds once you split them by kind. As a rough habit, a few hundred examples of the rare outcome let a simple model find the strong signals, and several thousand let a flexible model find the weaker ones. The section *A card on one sheet of paper* puts that habit to the test.

On the second, the answer is often hidden. A bakery records how many loaves it *sold*, not how many people *wanted* one. On a day it sold out at 14:00, the record says 60, but demand might have been 75. A model trained on sales learns to bake what was baked last time and never discovers the missing demand. The fix is to record the sell-out time, or to treat a sold-out day as "at least 60". Chapter 2, Data and Labels, returns to gaps of this kind.

On the third, ask what has changed. A new price, a new range of products, a change in the law or a pandemic can each make two years of history describe a world that no longer exists. If the change was recent, use only the data since then, or wait.

If any answer is no, you need a rule for now and a plan to record outcomes from today, so that the question can be asked again in six months with data behind it.

### Can you live with mistakes?

Every model is wrong some of the time. If one wrong answer is a disaster, a model may suggest, but it should not decide.

It helps to think in levels of trust, and to pick one before building anything.

| Level | What the model does | Example | What it needs |
| --- | --- | --- | --- |
| Inform | Shows a number to a person who decides | A loan officer sees a risk score | A clear display and a reason or two |
| Suggest | Proposes an answer that a person accepts or changes | A support agent sees the likely team | An easy override, with overrides recorded |
| Decide with review | Acts, and people check a sample | Product photos sorted into categories | A review queue and error tracking |
| Decide alone | Acts with nobody looking | The order of items on a home page | Cheap mistakes, monitoring and a fallback |

Three questions place a problem on this ladder. How much does one wrong answer cost, and who pays? Can it be undone? How many decisions are there? A poor film suggestion costs a second of scrolling. A wrongly refused loan costs a person an opportunity, may never be noticed, and may fall more often on some groups than others. And a model wrong 1% of the time on a million decisions a day is wrong ten thousand times a day.

### Which level? Let the price decide

The ladder looks like a matter of temperament, with bold teams climbing it and cautious ones staying below. Some arithmetic usually settles it. A customs broker files 1,200 item descriptions a day under tariff codes. A person takes 3 minutes for each, at 50 pence a minute, and gets 3 in 100 wrong. A model gets 7 in 100 wrong. A person who checks the model's proposal needs 1 minute and catches seven of its errors in ten. The model can also say which fifth of the items it is least sure of, and seven tenths of its errors are in that fifth. All of these are illustrative.

### Python
```python
def level_costs(mistake, minute=0.50):
    """Average cost of one item at four levels of trust, for a given price of a mistake."""
    person = 3 * minute + 0.03 * mistake
    return {
        "a person alone": person,
        "suggest: a person checks every item": 1 * minute + 0.07 * 0.3 * mistake,
        "decide with review: a person does the unsure fifth": 0.2 * person + 0.07 * 0.3 * mistake,
        "decide alone": 0.07 * mistake,
    }
```

| Cost of a day's 1,200 items, if a mistake costs | £4 | £40 | £400 |
| --- | --- | --- | --- |
| A person alone | £1,944 | £3,240 | £16,200 |
| Suggest | £701 | £1,608 | £10,680 |
| Decide with review | £490 | £1,656 | £13,320 |
| Decide alone | £336 | £3,360 | £33,600 |

The same model belongs at three different levels, depending on what a mistake costs. At £4 it can be left alone. At £400, where the wrong code on a medicine stops a lorry, it may only suggest. At £40 the middle two are level, and other things decide: checking every item takes 20 hours of people's time a day, and doing the unsure fifth takes 12.

The weak point of the sum is "catches seven in ten". That was measured while the tool was new and people read carefully. As the proposals get better, people check less, so the share falls just when it matters more. If it dropped to four in ten, *suggest* would cost £17.30 an item at £400 a mistake, which is worse than a person working alone. Put known errors into the queue now and then, and count how many are caught.

![Three questions in a column, each with a no branch to a different answer.](01-three-tests.svg)
<p align="center">Figure 1: The three tests, asked in order. Each "no" leads to a different kind of solution, not to a dead end.</p>

## Watch a rule book grow

The bus company's 140 rules can be reproduced. The listing below makes up a town in which lateness depends on the hour, the road, the kind of day and the weather, in combinations that no single person has noticed. Then it writes rules the way a careful transport office would. Each month somebody looks at 800 recent trips, finds the pair of facts that the signs got most wrong, such as *evening rush* and *ring road*, and adds a patch: "add 4 minutes".

### Python
```python
import random
from itertools import combinations
from statistics import mean

BUS = {
    "hour": ("early", "morning rush", "midday", "school run", "evening rush", "late"),
    "road": ("harbour", "high street", "ring road", "hospital", "university", "estate"),
    "day": ("term", "holiday", "weekend"),
    "sky": ("dry", "dry", "dry", "rain"),
}


def lateness(facts, rebuilt=False):
    """True average minutes late, in a made-up town with many overlapping causes."""
    hour, road, day, sky = (facts[name] for name in BUS)
    corner = random.Random(f"{hour}/{road}/{day}")        # every corner has its own habit
    minutes = corner.choice((-2.0, 0.0, 0.0, 2.0))
    if hour in ("morning rush", "evening rush") and day != "weekend":
        minutes += 3.0 if day == "term" or road == "hospital" else 0.5
    if hour == "school run" and day == "term":
        minutes += 4.0 if road in ("estate", "university") else 1.0
    if sky == "rain" and road != "ring road":
        minutes += 2.0
    if road == "ring road" and hour == "evening rush":
        minutes += -2.0 if rebuilt else 3.0               # a new junction opens
    return minutes


def make_trips(n, seed, rebuilt=False):
    """n made-up trips as (facts, minutes late)."""
    rng, trips = random.Random(seed), []
    for _ in range(n):
        facts = {name: rng.choice(values) for name, values in BUS.items()}
        trips.append((facts, lateness(facts, rebuilt) + rng.gauss(0, 1.2)))
    return trips


def apply_rules(rules, facts):
    """Every rule whose conditions all match adds its minutes."""
    return sum(minutes for when, minutes in rules if all(facts[k] == v for k, v in when))


def next_rule(rules, trips):
    """The patch a careful person would write: find the pair of facts with the largest
    average miss over at least ten trips, and add that average, in whole minutes."""
    groups = {}
    for facts, late in trips:
        for pair in combinations(facts.items(), 2):
            groups.setdefault(pair, []).append(late - apply_rules(rules, facts))
    averages = {pair: mean(misses) for pair, misses in groups.items() if len(misses) >= 10}
    worst = max(averages, key=lambda pair: abs(averages[pair]))
    return worst, round(averages[worst])


def typical_miss(rules, trips):
    return mean(abs(late - apply_rules(rules, facts)) for facts, late in trips)


def arguing_pairs(rules):
    """Pairs of rules that can match the same trip and pull in opposite directions."""
    count = 0
    for (a, x), (b, y) in combinations(rules, 2):
        a, b = dict(a), dict(b)
        count += x * y < 0 and all(a[k] == b[k] for k in a.keys() & b.keys())
    return count


def average_by_facts(trips, strength=2):
    """No rules at all: the average lateness of past trips that match on every fact,
    pulled a little towards the overall average when there are few of them."""
    overall, groups = mean(late for _, late in trips), {}
    for facts, late in trips:
        groups.setdefault(tuple(facts.values()), []).append(late)
    totals = {key: (sum(late) + strength * overall) / (len(late) + strength) for key, late in groups.items()}
    return lambda facts: totals.get(tuple(facts.values()), overall)
```

I ran this for forty months, one new rule a month, and scored each version of the rule book on 3,000 fresh trips.

| Rules in the book | Typical miss, in minutes | Pairs of rules that argue |
| --- | --- | --- |
| 0 | 2.01 | 0 |
| 10 | 1.71 | 1 |
| 20 | 1.52 | 9 |
| 30 | 1.50 | 27 |
| 40 | 1.41 | 49 |
| No rules: averages of the same 32,000 trips | 0.95 | |
| Knowing the town's true averages | 0.94 | |

![A curve of the typical miss against the number of rules, falling from 2.0 minutes to about 1.5 after eighteen rules and then almost flat until forty, where it reaches 1.4. A dashed line far below, at 0.95 minutes, marks what averaging the same trips achieves.](01-rule-book.svg)
<p align="center">Figure 2: Forty months of patching. Each rule was sensible on the day it was written.</p>

The transport office did nothing foolish. Every patch fixed the worst complaint of the month. Yet the evening rush on the ring road was given 4 minutes, then lost 2, gained 2 and lost 2 again, as other rules were added around it. The forty rules cover only 25 different situations; the rest are corrections of corrections. A person can see two causes at a time. The town has effects that need three.

The last rows are the case for learning. `average_by_facts` is about the simplest model there is: it looks up past trips that match on all four facts. Given the same trips the office had looked at, it comes within a hundredth of a minute of the best possible. Even the first month alone, 800 trips, takes it to 1.17, which the rule book never reaches.

So here is a practical version of the first test. Plot the error of your rules against their number. If three rules bring it close to the best you can hope for, keep the three rules. If the curve flattens far above it while the rules begin to argue, the pattern is there and rules are the wrong tool for it.

Rule books have a second weakness, and a model shares it. In month 41 a new junction opens on the ring road, and evening buses there are suddenly on time. The patched signs now promise them four and a half minutes too late. The typical miss over the whole town barely moves, from 1.41 to 1.48, so the average hides it; the people at three evening stops do not need an average to notice.

## Ten requests, and what each one was

All of these came with the words "machine learning" or "AI" attached. Cover the two right-hand columns and decide for yourself first.

| The request | What it was | What gave it away |
| --- | --- | --- |
| A school kitchen: "Predict which new pupils are vegetarian" | A question on the enrolment form | The person knows the answer and is glad to give it |
| A furniture maker: "Find the best way to cut these parts from a sheet of plywood" | Optimisation | Anyone can check whether one layout wastes less than another; nothing about it is uncertain |
| A parish archive: "Read 40,000 handwritten baptism records" | Learning, and mostly somebody else's: start from an existing handwriting model and check it on 300 pages | People read them easily and cannot say how |
| A caterer: "Warn us when a booking looks odd" | Three checks on a form | Reading the last 34 problem bookings took an hour. In 31 the date was past, the guests outnumbered the hall's limit, or the deposit was missing |
| A canal keeper: "Predict the level behind the lock two hours ahead" | Arithmetic: water in, less water out, over the surface area | The mechanism is known. Learning might help with one input, the run-off after rain |
| A charity shop: "Suggest a price for each donated coat" | Not a learning problem yet | The price tags were thrown away at the till, so nobody knows what sold, or how fast |
| A hospital laundry: "Why do we run out of sheets on Mondays?" | A query, then a conversation | It asks about the past. Most patients go home on Fridays and the weekend collection had been cut |
| A coach firm: "Predict engine failures on our 14 coaches" | The maker's service schedule, and an oil test | Three failures in five years. No method learns from three |
| A county show: "How long will the queue be if we open a second gate?" | A simulation | It has never had a second gate, so no record contains the answer |
| A customs broker: "Find the tariff code for each item from its description" | Learning, at the *suggest* level | Free text, thousands of codes, years of past answers, and a legal penalty for errors |

Three of the ten need a model, if you count the canal's rainfall. The others were not easier versions of the same work. They needed a different tool, and a model would have been a slow way to approximate a form, a formula or a search.

Two rows deserve a second look. The show's question is about something that has never happened, and the coach firm's about something that has hardly ever happened. History cannot answer either one, however clever the method. For the first, you describe how the thing works and let a program play it out. For the second, you borrow experience: the maker has seen thousands of these engines.

### One wish, cut into pieces

A request is seldom one problem, so the useful question is which piece of it needs learning. The manager of an open-air swimming pool asks for "AI to do the lifeguard rota". Taken whole, that is a poor learning problem. There are a few summers of old rotas, each made in a hurry, and a model trained on them would learn the hurry. Cut it along its joints, and each piece turns out to be a different kind of work.

![Five boxes joined by arrows. Weather and calendar feed a forecast of swimmers each hour, marked learning. That feeds a box for guards needed, marked rule. It joins a list of who is trained and free, marked query, and both feed a box for the rota, marked optimisation, which goes to the manager, who changes it.](01-pool-pieces.svg)
<p align="center">Figure 3: One wish, four kinds of work, and a person at the end. Only the first box learns anything.</p>

The forecast is the part that learns: how many people come on a cloudy Thursday in the holidays. How many guards that many swimmers need is written in the pool's safety plan, and nobody wants a model's opinion on it. Who is trained and free is in a list. Fitting people to shifts is a search with known limits. And the manager will change the result, because she knows that two of them should not share a shift.

Cutting the wish up has a further benefit: the rule in the middle says how good the forecast has to be. Suppose the plan asks for 2 guards up to 60 swimmers, 3 up to 120 and 4 up to 200. A forecast of 85 when 100 come is wrong by 15 swimmers and right about the guards. A forecast of 115 when 130 come is wrong by the same 15 and leaves the pool a guard short. The error that matters is measured in guards.

When the manager tried this on last summer's 90 days, a simple forecast, the average for that weekday and that band of temperature, gave the right number of guards on 78 days. A model with six more facts managed 80. On the days when they were wrong, both were near a step, and her habit of asking one person to be on call covered it. She kept the averages, and spent the money on the optimiser, which had been the painful part all along.

## Start from the decision

"Predict which customers will leave" is not yet useful. Ask what happens next. If the shop sends a voucher to those customers, then the real question is who would stay *because* of a voucher. That is a different target and needs different data.

A good way to frame it is one sentence: *When this happens, we predict that, so that someone can do this.*

> When a parcel is booked, we predict its delivery hour, so that the customer can choose to be at home.

If the last part is missing, stop and find it.

Each part settles a design choice. "When this happens" sets the moment of prediction, and so which facts are available. "We predict that" sets the target. "So that someone can do this" names who acts, which decides how early the prediction must arrive and how good it must be.

| Vague wish | One sentence | What it settles |
| --- | --- | --- |
| "Use AI on our bus data" | When a bus leaves a stop, we predict when it will reach each later stop, so that the signs show an honest wait | Updated at every stop; an error of a minute or two is fine |
| "Predict book demand" | Each Monday, we predict next month's reservations for each title, so that the library can order extra copies before a queue forms | Weekly, a month ahead, one prediction per title |

### Who acts, and how soon?

The action decides two numbers that shape the whole system: the lead time and the response time.

The *lead time* is how far ahead the prediction must arrive for the action to work. A reminder call has to happen the day before the appointment, so a prediction made ten minutes before can be accurate and useless. The *response time* is how quickly an answer is needed once asked: a weekly email list can be worked out overnight, a card payment check has about 100 milliseconds. Chapter 6, Serving Predictions, is about the second. The first belongs here, because it decides which facts the model may see.

## An hour with the box office

The sentence is rarely handed to you. It has to be found, usually in conversation with somebody who has already decided on the solution. A theatre sells season tickets for 240 and has 1,000 of them up for renewal. Its box office manager, Ines, has asked for a model. The engineer has one hour. The conversation is invented.

"I want to know who's going to leave," says Ines. "A list, with percentages."

"Suppose you had it on your desk now. What's the first thing you'd do?"

"I'd look at the top of it. See whether I know them."

"And then?"

"Well, I'd send them something. We did vouchers two years ago, 40 off."

*"What would you do with it" gets a reaction. "And then" gets the action. It usually takes two or three rounds before somebody names a thing that a person does, and that thing is what the project is about.*

"Did they work?"

"People used them."

"Would those people have renewed anyway?"

There is a pause. "I suppose some of them would. I don't know how I'd know."

"That's what I'd like us to find out. How many could you send this year?"

"There's money for about 300."

"When would they have to go out?"

"Renewal letters go 60 days before the ticket runs out. If the voucher isn't in with the letter, I'm paying postage twice."

*Three facts in three questions: the money sets a capacity of 300, the letter fixes the moment, and nobody knows whether the action works. The last one is the most valuable thing said so far, and it came from asking about the past, not from asking about data.*

"What do you do today, without a list?"

"Honestly? I go through the late renewers from last year and ring the ones I like."

"How many is that?"

"Thirty, forty. They're lovely about it."

"So a phone call is another thing you could do with a prediction."

"I couldn't ring 300 people."

"No, but you could ring 30. When somebody hasn't renewed, when do you give up on them?"

"Two weeks after it runs out. Then the seats go on general sale. I can't hold row F for ever."

*There is the label: renewed within 14 days of expiry. The engineer did not ask for a definition, which would have produced a shrug. "When do you give up" asks for a moment, and people know those.*

"Last thing. Imagine it's next summer, and you're telling the board that this was a success. What are you telling them?"

"That more people renewed."

"More than what?"

"Than last year." She thinks. "No. Last year we had the musical. More than if I hadn't bothered."

By the end of the hour the wish has changed shape. It began as a list of people who will leave. It is now a question about 300 vouchers and whether they do anything, with a deadline, a budget, a label and a comparison, and Ines supplied all of it. These are the questions that did the work, in an order that suits most first meetings.

| Ask | What it finds |
| --- | --- |
| "Suppose you had it now. What would you do, and then?" | The action, or its absence |
| "How many could you do?" | The capacity, which later sets the line |
| "By when?" | The moment and the lead time |
| "What do you do today?" | The rule to beat, and who will have to change their habits |
| "Did it work last time? How do you know?" | Whether anyone has ever measured the effect of the action |
| "When do you give up, or call it done?" | The label |
| "What would you tell the board?" | The measure of success, and the comparison behind it |
| "What must not happen?" | The guard, and sometimes the end of the project |

The last question was missed here. Asked a week later, it produced one: subscribers of twenty years must not hear from a neighbour about an offer that they were not sent.

## Predicting an outcome, or the effect of an action?

Ines's first idea was to predict who is most likely to lapse and to send the vouchers, worth 40 each, to them. This mistake is common and expensive.

Every subscriber falls into one of four groups, depending on what they would do with and without a voucher. Figure 4 shows them.

![A two-by-two grid of subscribers: persuadable, sure thing, lost cause and do not disturb.](01-voucher-groups.svg)
<p align="center">Figure 4: Four kinds of subscriber. Only one of them is worth a voucher, and a model of who will leave cannot tell them apart.</p>

The "do not disturb" group surprises people, but it is real. A letter about renewal reminds some people that they meant to cancel.

To compare the groups, work out the expected money from sending one voucher. If $p_0$ is the chance that the person renews without a voucher and $p_1$ the chance with one, the voucher changes the expected revenue by

$$\text{gain} = p_1 \times (240 - 40) - p_0 \times 240$$

The first term is what you collect if they renew at the lower price. The second is what you would have collected anyway at full price.

### Python
```python
def voucher_gain(stay_without, stay_with, price, discount):
    """Expected change in revenue from sending one person a voucher."""
    return stay_with * (price - discount) - stay_without * price


def choose(people, budget, score):
    """Positions of the `budget` people with the highest score.

    people is a list of (stay_without, stay_with) pairs.
    """
    ranked = sorted(range(len(people)), key=lambda i: score(people[i]), reverse=True)
    return ranked[:budget]


def campaign_gain(people, chosen, price, discount):
    """Expected change in revenue if everyone in `chosen` gets a voucher."""
    return sum(voucher_gain(*people[i], price, discount) for i in chosen)
```

`choose` sorts positions by any scoring function, so the same code can rank by risk or by gain. Python's `sorted` is stable, so people with equal scores keep their original order and the result is repeatable.

Here are typical chances for each group, with the gain from one voucher.

| Group | Renews without | Renews with | Gain from one voucher |
| --- | --- | --- | --- |
| Sure thing | 0.90 | 0.92 | $0.92 \times 200 - 0.90 \times 240 = -32$ |
| Persuadable | 0.30 | 0.60 | $0.60 \times 200 - 0.30 \times 240 = 48$ |
| Lost cause | 0.05 | 0.07 | $0.07 \times 200 - 0.05 \times 240 = 2$ |
| Do not disturb | 0.70 | 0.50 | $0.50 \times 200 - 0.70 \times 240 = -68$ |

Now suppose the theatre's 1,000 subscribers are 500 sure things, 200 persuadables, 200 lost causes and 100 who should not be disturbed, with 300 vouchers to give.

| Plan | Who gets a voucher | Expected gain |
| --- | --- | --- |
| By risk: `score = 1 - stay_without` | 200 lost causes, then 100 persuadables | $200 \times 2 + 100 \times 48 = 5{,}200$ |
| By effect: `score = voucher_gain(...)` | 200 persuadables, then 100 lost causes | $200 \times 48 + 100 \times 2 = 9{,}800$ |
| Everyone, 1,000 vouchers | All four groups | $-16{,}000 + 9{,}600 + 400 - 6{,}800 = -12{,}800$ |

The risk model is not wrong. It found the people most likely to leave, exactly as asked. It answered the wrong question, and spent two thirds of the budget on people a voucher barely moves. Sending vouchers to everyone is worse than doing nothing, because the sure things are paid 40 to do what they would have done anyway.

The catch is that you never see both chances for the same person. To learn the effect, you need a randomised trial: send vouchers to a random half of a sample, keep the other half as a control, and learn how the difference between the halves depends on the kind of subscriber. That is a bigger project than a risk model, and sometimes a risk model is a fair first step. But the framing must say which one you want, because they need different data.

## The trial that finds them

The table above cheats: it knows who is in which group. Ines has a list with names, years and seats. The question is how much of that 9,800 can be reached from what is visible.

The next listing makes subscribers who belong to a hidden group and show two visible facts: whether they used few, some or most of last season's seats, and whether they are new or have subscribed for a long time. Each of the six visible kinds is a different mixture of the hidden groups. Taken together, the mixture is close to the one in the last table.

### Python
```python
from collections import defaultdict

# (renews without a voucher, renews with one) for the four groups that nobody can see
CHANCES = {"sure thing": (0.90, 0.92), "persuadable": (0.30, 0.60),
           "lost cause": (0.05, 0.07), "do not disturb": (0.70, 0.50)}
# In 100 subscribers of each visible kind (seats used, time as a subscriber), the hidden groups
MIX = {("few", "new"): (5, 20, 65, 10), ("few", "long"): (8, 10, 47, 35),
       ("some", "new"): (25, 55, 15, 5), ("some", "long"): (62, 13, 10, 15),
       ("most", "new"): (75, 14, 5, 6), ("most", "long"): (94, 2, 2, 2)}
SHARE = (15, 10, 20, 20, 15, 20)          # how common each visible kind is


def make_subscribers(n, seed):
    """Made-up subscribers as (visible kind, chance without a voucher, chance with one)."""
    rng = random.Random(seed)
    kinds = rng.choices(list(MIX), SHARE, k=n)
    return [(kind, *CHANCES[rng.choices(list(CHANCES), MIX[kind])[0]]) for kind in kinds]


def run_trial(subscribers, seed):
    """Send a voucher to a random half. Returns (kind, voucher?, renewed?) for everyone."""
    rng, rows = random.Random(seed), []
    for kind, without, with_voucher in subscribers:
        voucher = rng.random() < 0.5
        rows.append((kind, voucher, rng.random() < (with_voucher if voucher else without)))
    return rows


def rates_by_kind(rows):
    """kind -> (share who renewed without a voucher, share who renewed with one)."""
    seen = defaultdict(lambda: ([], []))
    for kind, voucher, renewed in rows:
        seen[kind][voucher].append(renewed)
    return {kind: tuple(mean(group) if group else 0.5 for group in pair) for kind, pair in seen.items()}
```

The output of `rates_by_kind` fits straight into `voucher_gain`, one pair of rates for each visible kind. With a trial so large that chance plays no part, this is what it would show.

| Seats used, and how long | Share of subscribers | Renews without | Renews with | Gain from one voucher |
| --- | --- | --- | --- | --- |
| Few, new | 15% | 0.21 | 0.26 | 2.5 |
| Few, long-standing | 10% | 0.37 | 0.34 | −20.6 |
| Some, new | 20% | 0.43 | 0.60 | 15.3 |
| Some, long-standing | 20% | 0.71 | 0.73 | −23.6 |
| Most, new | 15% | 0.76 | 0.81 | −21.3 |
| Most, long-standing | 20% | 0.87 | 0.89 | −30.4 |

Only two rows are worth a stamp. Look at the second row, too. Long-standing subscribers who rarely came last season are the second most likely to leave, so a list ordered by risk puts them near the top, and a voucher makes them *less* likely to stay. A long-standing subscriber who has stopped coming is often somebody who has not got round to cancelling.

![Three curves of expected gain against vouchers sent, from 0 to 1,000. Choosing by effect rises to about 3,300 at 300 vouchers, stays there until 350 and then falls. Choosing by risk stays near zero up to 150 vouchers, drops to minus 1,600 at 250, recovers to 1,100 at 450 and falls. Choosing at random falls in a straight line. All three end at minus 12,600.](01-voucher-curves.svg)
<p align="center">Figure 5: One season of 1,000 subscribers, averaged over 200 made-up seasons. At the budget of 300, the order in which people are chosen is worth more than 4,000.</p>

By effect, 300 vouchers bring in about 3,300. By risk, they lose about 1,000. Neither is anywhere near 9,800, because seats and years only hint at the hidden group. That gap is the honest price of not being able to see into people.

### What the trial itself costs

Sending vouchers to a random half is the only way to learn those rates, and it is not free. A voucher to a random subscriber loses 12.6 on average, so a trial on the whole list, with 500 vouchers, costs about 6,300. That is nearly two years of the gain it is meant to find. And one trial of 1,000 is a noisy teacher. The table shows many simulated trials of each size, each one used to choose 300 people in the next season.

| Subscribers in the trial | Gain in the next season | Trials whose campaign loses money | Gain that the trial's own rates promise |
| --- | --- | --- | --- |
| 500 | 1,140 | 22% | 5,160 |
| 1,000 | 1,940 | 13% | 4,000 |
| 2,000 | 2,820 | 3% | 3,880 |
| 4,000 | 3,110 | under 1% | 3,570 |
| 16,000 | 3,320 | none | 3,440 |

The last column is always too hopeful, since the campaign goes to whichever kinds looked best, and looking best is partly luck. Put the third column in the plan and the fifth one nowhere.

Three things make the trial affordable. Spread it: Ines's theatre shares its ticketing with seven others, and eight theatres with 500 subscribers each in the trial learn as much as one with 4,000. Narrow it: nobody needs an experiment on subscribers who used most of their seats, because a voucher to somebody with a 0.87 chance of renewing cannot pay whatever its effect. (At best it turns 0.87 into 1, which brings in 200 where 209 was expected.) And keep it running in miniature. Once the rates are known, hold back one chosen subscriber in ten each year, so that next year's table comes free.

### What eight theatres found

Here is one such trial, `run_trial(make_subscribers(4000, 1), 1)`, with the range within which each gain probably lies.

| Seats used, and how long | Renewed without | Renewed with | Gain from one voucher |
| --- | --- | --- | --- |
| Few, new | 0.25 | 0.26 | −7, give or take 15 |
| Few, long-standing | 0.37 | 0.31 | −28, give or take 21 |
| Some, new | 0.46 | 0.59 | +8, give or take 15 |
| Some, long-standing | 0.71 | 0.76 | −18, give or take 14 |
| Most, new | 0.75 | 0.83 | −14, give or take 15 |
| Most, long-standing | 0.88 | 0.86 | −39, give or take 10 |

After 4,000 subscribers and about 2,000 vouchers, the trial is sure about whom *not* to send one to, and still unsure whether the best kind is worth it. That is normal. A renewal is a yes or a no, each one swings the income by 240, and the effect being sought is worth 15.

Ines read the table from the bottom up. "So I've been thanking my best people with 40 pounds each," she said, "for something they'd have done anyway." The theatres stopped sending vouchers to anybody with more than two seasons behind them. New subscribers who had used some of their seats got one, except for a random quarter. That is about 150 vouchers for a theatre of 1,000, half of what she had money for. A list of who will leave, the thing she had asked for in the first minute, was never made.

## From a decision to a learning task

Once the sentence is written, its middle part usually maps to one of a handful of task types.

| The question sounds like | Task | Output | Example |
| --- | --- | --- | --- |
| Will it happen? | Binary classification | A probability | Will this appointment be missed? |
| Which kind is it? | Multi-class classification | A probability for each class | Which team should answer this message? |
| How much, or how long? | Regression | A number | Minutes until the bus reaches stop 14 |
| By when, nine times in ten? | Quantile regression | A number with a promised coverage | The time by which a parcel will arrive |
| Which first? | Ranking | An order | The ten recipes on a home screen |
| How many each day? | Forecasting | A series of numbers | Loaves wanted each day next week |
| Is this unusual? | Anomaly detection | A score, often without labels | A water meter reading that looks wrong |

The last row is different. Without labelled examples of "unusual", nobody can say how good the scores are, so an anomaly detector usually becomes the first stage of a labelling process: it finds odd cases, people judge them, and their judgements later train a proper classifier.

### One wish, several tasks

The table suggests that a question has one task. Often the same question serves several decisions, and each wants a different output. A small museum asks to "predict tomorrow's visitors". Suppose that the honest answer is *about 380, give or take 40*.

| The decision | What it needs | The answer for tomorrow |
| --- | --- | --- |
| How many people at the ticket desk? | A number, right to the nearest hundred | 380, so three |
| Open the upper gallery? Fire rules allow 400 without it | The chance of more than 400 | 31% |
| How many sandwiches? One too many costs 1.50, one too few loses 3.50 | The number that is enough on 70% of days | 401 visitors' worth |
| Which hour to offer to a school class? | An order of the hours | 14:00, then 10:00, then 11:00 |

A model that outputs "380" serves the first decision and misleads in the other three. On the second, 380 is less than 400, so somebody will conclude that the gallery can stay shut, and be wrong on nearly one such day in three. If the forecast comes with a spread, all of the first three can be read from it. The fourth needs different data altogether, a count for each hour.

So collect the decisions before choosing the output, and prefer an output from which the others can be worked out. Going from a spread to a number is easy, and nothing leads back.

### The entity, the moment and the horizon

Every prediction is about one thing, called the *entity*, made at one *moment*, about one window of the future, called the *horizon*. Write all three down.

For the theatre, the entity is one season ticket. The moment is 60 days before it expires, which leaves time to post a voucher and for the subscriber to act on it. The horizon ends 14 days after expiry, when unrenewed seats go on general sale. Figure 6 shows the timeline.

![A timeline from the feature window to the prediction, the voucher, expiry, and the seat release 14 days later.](01-renewal-timeline.svg)
<p align="center">Figure 6: One prediction for one season ticket. Facts from before the moment can be used; the answer is only known when the seat is released.</p>

Two rules follow directly from the picture. Everything before the moment can become a feature, and nothing after it can. And the answer is only known when the horizon ends, so the newest rows in any dataset have no answer yet. Chapter 3, Features Without Leaks, turns the first rule into code. Chapter 2 deals with rows whose answer has not arrived.

### Five rows by hand

Before anyone writes a query, fill in five rows of the training table on paper, with real cases taken from the files. Ines and the engineer needed twenty minutes, and every row raised a question that the sentence had not settled.

| Ticket | Moment | Seats used so far | Voucher? | Answer | The question it raised |
| --- | --- | --- | --- | --- | --- |
| 0417, Mrs A | 30 January | 5 of 6 | No | Renewed | None |
| 0418, Mr A | 30 January | 5 of 6 | No | Renewed | They share an address. Is the entity a ticket or a household? One letter goes to both |
| 0922 | 30 January | 1 of 6 | Yes | Renewed, one seat instead of two | Is that a renewal? |
| 1140 | 30 January | 0 of 2 | No | Not renewed | Bought in December. Is a ticket two months old at the moment of prediction the same kind of thing? |
| 0063 | 30 January | 6 of 6 | No | Not renewed | She died in February. Does the row belong in the table at all? |

They decided that the entity is a household, that keeping any seat counts as renewing, that tickets bought within 90 days of the moment are left out and get no voucher, and that a death removes the row. None of this is difficult. All of it changes the numbers, and an engineer working alone would have settled each point silently, in the middle of a query, without noticing that there was anything to settle.

### A framing card

It helps to collect the whole framing on one card that the team agrees on before work begins.

| Field | The question it answers | For the theatre |
| --- | --- | --- |
| Decision | What will someone do differently? | Send a renewal voucher, or not |
| Entity | One prediction about what? | One season ticket, or one household where tickets share an address |
| Moment | When is it made? | 60 days before expiry |
| Target | What exactly is predicted? | How much a voucher raises the chance of renewal |
| Label | How is the true answer recorded? | Renewed by 14 days after expiry, in a voucher group and a control group |
| Cost of mistakes | What does each kind of error cost? | A wasted voucher gives away up to 40; a missed persuadable gives up about 48 |
| Fallback | What happens without a model? | Vouchers to subscribers who renewed late last year |
| Success | How will we know it worked? | Extra renewals per voucher, compared with the control group |

If a field cannot be filled in, that is the next conversation to have, not something to discover after training.

## Choose the target with care

What you can measure is rarely what you want. A video app wants people to be satisfied, but it can only see clicks. A model trained on clicks learns to favour tempting titles.

| You want | Easy to measure | What goes wrong |
| --- | --- | --- |
| Satisfied viewers | Clicks | Misleading covers win |
| Good hires | Who was hired before | Past habits are repeated |
| Fewer support calls | Shorter calls | Customers call back |
| Buses on time | Departing within a minute of the timetable | Drivers wait at timing points while passengers wait longer elsewhere |
| Books that are read | Books borrowed | Displays near the door win, whether or not anyone finishes them |

Pick the closest measure you can get, write down how it could mislead you, and watch a second number that would reveal it. That second number is a *guard measure*. For the support team, it might be the share of customers who call back within three days; for the bus company, the average wait recorded by travel cards. If the target improves while the guard measure gets worse, something is gaming the target.

### Write the definition down

Even an obvious target needs an exact definition. Did a subscriber who renewed two days late lapse? One who came back after three months? One whose ticket expired last week and who has not renewed *yet*?

The theatre's answer comes from the decision. Seats are released for general sale 14 days after expiry, so a subscriber who has not renewed by then has lost the seat, whatever they do later. That gives a definition with three possible answers, not two.

### Python
```python
from datetime import timedelta


def renewal_label(expiry, renewed_on, grace_days, today):
    """1 if the subscription lapsed, 0 if it was renewed in time,
    or None if it is too early to say.

    renewed_on is the date of the next payment, or None if there has been none.
    """
    deadline = expiry + timedelta(days=grace_days)
    if renewed_on is not None and renewed_on <= deadline:
        return 0
    if today <= deadline:
        return None
    return 1
```

A renewal on or before the deadline is a clear 0. With no renewal yet and the deadline not passed, the honest answer is `None`; on the deadline day itself the subscriber could still pay, which is why the test is `<=`. Only after the deadline is the answer 1, even if a payment arrives later, because the seat was already gone.

To see how much the definition matters, take twelve subscribers whose tickets all expired on 31 March. Their renewals arrived this many days after expiry, with negative numbers meaning early: −20, −3, 0, 2, 5, 9, 13, 21, 28 and 45, and two have not renewed at all. Today is 20 May, 50 days after expiry.

| Grace period | Renewed in time | Lapsed | Too early to say | Lapse rate |
| --- | --- | --- | --- | --- |
| 0 days | 3 | 9 | 0 | 75% |
| 14 days | 7 | 5 | 0 | 42% |
| 30 days | 9 | 3 | 0 | 25% |
| 60 days | 10 | 0 | 2 | unknown |

The same twelve people give a lapse rate from 25% to 75%, depending on a choice made in a meeting. The last row shows a quieter danger. If a careless pipeline treats `None` as "did not lapse", it reports a lapse rate of 0%, and a model trained on recent rows learns that nobody leaves. Agree the definition with the people who act on it, and keep "unknown" separate from "no".

### When the label is somebody's past decision

Some targets are records of what people decided, not facts about the world. "Was hired" records which candidates a company chose, not which would have done the job well. A model trained on such labels copies the past decisions, blind spots included, at scale and with an air of objectivity.

Look for a label further downstream, such as how a hire performed after a year, though it exists only for people who were chosen, a problem Chapter 2 discusses. Check the model's errors for each group of people that matters. And if a label can only reflect past choices, say so in the framing and keep a person responsible for the decision. The third case later in this chapter, about winter grants, shows what such a label did in practice.

## Push on a measure and it moves

A stand-in measure usually starts out honest. Among evening classes nobody has tampered with, the popular ones really are a little better. The trouble begins when the measure decides something, because then everything that raises it is rewarded, whether or not it is what you wanted.

A college runs 120 evening classes and wants people to *finish* them. Sign-ups are easy to count. Each class in the listing has two qualities: how good it is, and how tempting its title sounds. Good classes attract a few more people and keep them. Tempting titles attract many more people, some of whom leave when they find out what the class is about. Each term the college drops the bottom quarter of its classes by some measure, and tutors fill the gaps with imitations of the top quarter. A title is easy to copy and good teaching is not, so an imitation keeps all of the temptation and seven tenths of the quality.

### Python
```python
import math


def term_of_courses(courses, rng):
    """One term. A course is (good, tempting). Returns (sign-ups, finishers) for each."""
    results = []
    for good, tempting in courses:
        signed = max(0, round(12 + good + 2.5 * tempting + rng.gauss(0, 2)))
        stays = 1 / (1 + math.exp(-(0.4 + 0.8 * good - 0.6 * tempting)))
        results.append((signed, sum(rng.random() < stays for _ in range(signed))))
    return results


def run_college(measure, terms=9, size=120, seed=3):
    """Each term, the bottom quarter by `measure` makes way for imitations of the top quarter.

    Returns (average sign-ups, average finishers) per class, term by term.
    """
    rng = random.Random(seed)
    courses = [(rng.gauss(0, 1), rng.gauss(0, 1)) for _ in range(size)]
    history = []
    for _ in range(terms):
        results = term_of_courses(courses, rng)
        history.append(tuple(mean(column) for column in zip(*results)))
        order = sorted(range(size), key=lambda i: measure(*results[i]))
        quarter = size // 4
        for worst, best in zip(order[:quarter], order[-quarter:]):
            good, tempting = courses[best]
            courses[worst] = (0.7 * good + rng.gauss(0, 0.5), tempting + rng.gauss(0, 0.5))
    return history
```

`measure` is any function of sign-ups and finishers, so the college's policy is one line. I ran three policies on 60 made-up colleges each.

![Three small charts over nine terms, each with a line for sign-ups and a line for finishers. Judged by sign-ups, sign-ups climb from 12 to 20 while finishers rise slightly to 7.4 and then fall to 5.1. Judged by the share who finish, sign-ups slope down all the way to 8.5, and finishers rise a little and then slip back to 7.5. Judged by finishers, both rise, finishers from 6.9 to 10.9.](01-proxy-terms.svg)
<p align="center">Figure 7: Three ways to decide which classes stay. Averages per class over 60 simulated colleges.</p>

| The college keeps classes with | Sign-ups, first and last term | Finishers, first and last term | Share who finish |
| --- | --- | --- | --- |
| The most sign-ups | 12.1 to 20.2 | 6.9 to 5.1 | 57% to 25% |
| The highest share who finish | 12.1 to 8.5 | 6.9 to 7.5 | 57% to 88% |
| The most finishers | 12.1 to 14.7 | 6.9 to 10.9 | 57% to 74% |

Judged by sign-ups, the college reports growth for eight terms in a row, and at the end of them fewer people finish a course than at the start. Notice that finishers *rise* for the first three terms. In a pilot of one or two terms, sign-ups would have looked like an excellent stand-in. A measure can be sound at the level of pressure at which you tested it and useless at the level at which you use it.

The second row is the trap for people who have learned the first lesson. "Then let us use the completion rate" sounds responsible. But a ratio can be raised from below. The best score belongs to a class of six devoted people with a dull title, and after nine terms the college is full of those: 88% finish, and fewer classes are worth lighting the room for. Whenever a target is a ratio, ask what shrinking its lower half would do.

A model does what this college does, only faster. Training on a target is selection, thousands of rounds of it, and everything that raises the target is found and kept. So test a stand-in by asking what the cheapest way of raising it would be, and prefer a count of the thing you want, here finishers, to a rate or a cause of it.

## Three kinds of success

- **For the model:** how often is it right?
- **For the product:** do people do something better because of it?
- **For the business:** is it worth what it costs to run?

A model can improve on the first and do nothing for the other two. Agree on the second before you begin.

The three form a chain, and the links are where projects fail. A better model only helps the product if someone acts on it, and the product only helps the business if that action is worth more than the system costs. A bakery shows the links in real numbers.

### A bakery, in money

A bakery decides each morning how many sourdough loaves to bake. Each loaf costs 1.20 to make and sells for 4.00, so a sale earns 2.80. An unsold loaf loses 1.20. A customer turned away because the loaves ran out loses 2.80 of profit. Being short is more than twice as expensive as baking too many.

The useful measure is not how close the plan was to demand but how much money it lost compared with knowing demand exactly.

### Python
```python
def day_cost(baked, wanted, cost_to_bake, profit_per_sale):
    """Money lost on one day compared with knowing demand exactly."""
    unsold = max(baked - wanted, 0)
    turned_away = max(wanted - baked, 0)
    return unsold * cost_to_bake + turned_away * profit_per_sale


def plan_cost(plan, wanted, cost_to_bake, profit_per_sale):
    """Total money lost by a plan over several days."""
    return sum(day_cost(b, w, cost_to_bake, profit_per_sale) for b, w in zip(plan, wanted))


def same_day_last_week(wanted, extra=0):
    """For every day after the first week, bake what was wanted seven days before, plus extra."""
    return [wanted[day - 7] + extra for day in range(7, len(wanted))]


def best_fixed_amount(wanted, cost_to_bake, profit_per_sale):
    """The single daily amount that would have lost the least money over these days."""
    return min(
        range(max(wanted) + 1),
        key=lambda amount: plan_cost([amount] * len(wanted), wanted, cost_to_bake, profit_per_sale),
    )
```

`day_cost` charges each unsold loaf at its cost and each missing loaf at the profit it would have made; at most one of the two is non-zero. `best_fixed_amount` tries every amount from zero to the largest demand seen and keeps the cheapest; because `min` returns the first of several equal values, ties go to the smaller amount.

Here are six weeks of demand. The bakery records the sell-out time, so on sold-out days it has an estimate of demand, not just sales.

| Week | Mon | Tue | Wed | Thu | Fri | Sat | Sun |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 41 | 37 | 44 | 46 | 63 | 78 | 29 |
| 2 | 38 | 40 | 41 | 49 | 58 | 71 | 33 |
| 3 | 44 | 35 | 46 | 43 | 66 | 82 | 31 |
| 4 | 39 | 41 | 39 | 47 | 61 | 74 | 27 |
| 5 | 42 | 38 | 47 | 44 | 59 | 80 | 32 |
| 6 | 36 | 39 | 42 | 48 | 64 | 76 | 30 |

Weeks 1 to 4 are history; weeks 5 and 6 judge three plans. The first bakes what was wanted on the same day a week earlier. The second adds 4 loaves to that. The third runs `best_fixed_amount` for each weekday over weeks 1 to 4, giving 41, 40, 44, 47, 63, 78 and 31 for Monday to Sunday.

| Plan | Average miss in loaves | Money lost over 14 days |
| --- | --- | --- |
| Same day last week | 4.07 | 119.60 |
| Same day last week, plus 4 | 4.64 | 90.80 |
| Best amount for each weekday | 2.07 | 49.20 |
| Knowing demand exactly | 0 | 0 |

Look at the first two rows. Adding 4 loaves makes the plan *less* accurate, from an average miss of 4.07 to 4.64, yet it loses 29 less money, because its misses fall on the cheap side. A model judged on average error alone would never choose it. That is the gap between success for the model and for the business.

The third plan's amounts are not arbitrary. One more loaf either sells, earning 2.80, or does not, costing 1.20. It is worth baking while the chance of selling it is above $1.20 / (1.20 + 2.80) = 0.3$, which means baking up to the amount that demand stays at or below on about 70% of days. Chapter 4, From Baseline to Model, turns this kind of imbalance into a loss. For framing, the point is that the costs of the two mistakes were known before any model existed, and they told you what to aim for.

### Offline and online

Success for the model is measured *offline*, on past data the model has not seen, like the table above. Success for the product and the business is measured *online*, with real people, usually in an experiment against the old system. Offline numbers say whether a model is worth trying; only online numbers include how people react. Agree the online measure and its guard measures at the framing stage. Chapter 5, Measuring What Matters, covers both.

## Is it worth building?

Before building anything, estimate the most a model could be worth: compare the best simple rule with a perfect oracle, then admit that a real model will close only part of the gap.

The per-weekday rule loses 49.20 per fortnight, about 3.51 a day, or 1,279 per shop over a 364-day year. A perfect forecast would save all of it, but much of the daily wobble is noise no model can foresee. Suppose, generously, that a model with weather and local events recovers a third: about 426 per shop per year.

| | One shop | Chain of 30 shops | Chain of 600 shops |
| --- | --- | --- | --- |
| Ceiling: rule's yearly loss | 1,279 | 38,376 | 767,520 |
| Realistic gain, a third of it | 426 | 12,792 | 255,840 |
| Rough yearly cost of a model | 20,000 | 20,000 | 40,000 |
| Worth building? | No | No | Yes |

The yearly cost is the 542 hours from the start of this chapter, priced, with something added for looking after 600 shops' data. Your numbers will differ; the shape of the argument will not. For one shop or thirty, the per-weekday rule is the right answer, and it took a few lines of code. For six hundred, a model looks as if it pays for itself many times over.

Add two more questions to the estimate. Can the model fail in ways the rule cannot, such as baking nothing because a feature went missing? And what else could the same effort buy? Sometimes the best investment is a better rule, a cleaner process, or simply asking the customer: a cooking app that wants to know whether someone is vegetarian can ask on the first screen instead of inferring it from a month of clicks.

### A better rule first

Two numbers in that estimate were taken on trust: the rule, and the third. Both can be examined in an afternoon with two years of one shop's records. The listing makes them up, with a weekday pattern, a small effect of the weather, a street market on about one day in eight, and noise. It also records the phase of the moon, which does nothing.

### Python
```python
def make_bakery_days(days=728, seed=334):
    """Two made-up years for one shop, as (facts, loaves wanted)."""
    rng, rows = random.Random(seed), []
    for day in range(days):
        facts = {
            "weekday": day % 7,
            "weather": rng.choice(("cold", "mild", "hot")),
            "market": rng.random() < 0.12,
            "moon": day % 28 // 4,
        }
        usual = (40, 38, 43, 46, 62, 77, 30)[facts["weekday"]]
        extra = {"cold": 1, "mild": 0, "hot": -1}[facts["weather"]] + (3 if facts["market"] else 0)
        rows.append((facts, max(0, round(usual + extra + rng.gauss(0, 1.6)))))
    return rows


def loss_with_memory(rows, weeks):
    """Average daily loss in the second year of a baker who bakes the best amount for
    the same weekday over the last `weeks` weeks."""
    wanted = [w for _, w in rows]
    plan = [best_fixed_amount([wanted[day - 7 * k] for k in range(1, weeks + 1)], 1.20, 2.80)
            for day in range(364, len(wanted))]
    return plan_cost(plan, wanted[364:], 1.20, 2.80) / len(plan)


def loss_with_facts(rows, names, honest=True):
    """Average daily loss of a baker who bakes the best amount for days that share these
    facts. If honest, a day's own demand is left out when its amount is chosen."""
    groups = defaultdict(list)
    for facts, wanted in rows:
        groups[tuple(facts[name] for name in names)].append(wanted)
    total = 0.0
    for facts, wanted in rows:
        twins = list(groups[tuple(facts[name] for name in names)])
        if honest and len(twins) > 1:
            twins.remove(wanted)
        total += day_cost(best_fixed_amount(twins, 1.20, 2.80), wanted, 1.20, 2.80)
    return total / len(rows)
```

Start with the rule. `loss_with_memory` runs the per-weekday rule with different lengths of memory over the shop's second year.

| Weeks remembered | 1 | 4 | 8 | 13 | 26 | 52 |
| --- | --- | --- | --- | --- | --- | --- |
| Loss a day | 4.37 | 3.51 | 3.09 | 3.06 | 2.95 | 2.89 |

Changing one number, from 4 weeks to 52, saves 0.62 a day per shop, for nothing. In a real shop the seasons limit how far back it is wise to look, and somewhere between 8 and 26 weeks would probably win. The step matters more than the exact value. A model must be compared with the best rule you could write this afternoon, and not with the first one that came to mind.

### Days that are twins

Now the third. How much of the remaining loss could *any* model recover, given what it is allowed to know? Look for *twins*: days that agree on every fact a model would see. Two hot Saturdays without a market look identical to it, so it must bake the same amount on both. If 73 loaves were wanted on one and 78 on the other, no method can be right twice. Whatever differs between twins is out of reach.

![Four rows of dots on a scale from 71 to 84 loaves, one dot for each Saturday: 28 hot ones, 39 mild ones, 27 cold ones and 6 cold ones with a market. Each row spreads over five to ten loaves. A tick on each row marks the best single amount: 77, 78, 78 and 82.](01-twins.svg)
<p align="center">Figure 8: Two years of Saturdays, sorted by what a model could know about them. It chooses the tick; it cannot choose the dot.</p>

`loss_with_facts` turns that idea into money: for each day it looks up what all its twins wanted, bakes the best amount for them, and charges the difference.

| Facts the baker knows | Loss a day, judged honestly | Judged on days that helped to choose the amount |
| --- | --- | --- |
| Weekday | 2.81 | 2.81 |
| Weekday, weather | 2.69 | 2.61 |
| Weekday, weather, market | 2.29 | 2.09 |
| Weekday, weather, market, moon | 2.38 | 1.83 |

Read the middle column. The best achievable with these facts is about 2.29 a day. From the first rule's 3.51, that is a gain of 1.22, just over a third, so the generous guess was not far off. But 0.62 of it came from giving the rule a longer memory. What is left for a model, 2.89 down to 2.29, is 0.60 a day, or 218 per shop per year. That is half the figure in the table above.

The last column shows how this calculation goes wrong. If a day is allowed to help choose its own amount, more facts always look better, the moon included. With enough facts every day is its own only twin and the loss is zero. The honest column gets *worse* when the moon is added, because splitting the days into smaller groups costs something and the moon gives nothing back. A ceiling worked out without holding anything back is not a ceiling.

Twins have limits as an instrument. They need facts that take a handful of values, and enough days in each group. They say nothing about facts you did not record: if a bus stop moved, or a rival opened, the true ceiling is higher than this one. And a model that shares what it learns between weekdays can do slightly better than twins with few members. Treat the result as an estimate of what *these facts* are worth, which is the question you have on the first day.

## A business case with ranges

After the improved rule, the case looks like this for a chain of 400 shops. The ceiling is 218 per shop. A model captures 80% of it, bakers follow the plan on 85% of days, the fixed cost is 20,000 a year and each shop adds 30. The net is $400 \times (218 \times 0.80 \times 0.85 - 30) - 20{,}000 = 27{,}296$ a year. Build it?

Every one of those numbers is a guess, and each is the *likeliest* value. Write down how low and how high each could believably go, and ask people who know: an engineer for the cost, a baker for the share of plans followed.

### Python
```python
GUESSES = {   # lowest believable, likeliest, highest believable
    "ceiling per shop": (170, 218, 260),
    "share of it captured": (0.30, 0.80, 0.95),
    "share of plans followed": (0.50, 0.85, 1.00),
    "fixed cost": (15_000, 20_000, 60_000),
    "cost per shop": (10, 30, 80),
}


def yearly_net(shops, case):
    """What a model saves in a year, less what it costs."""
    ceiling, captured, followed, fixed, each = (case[name] for name in GUESSES)
    return shops * (ceiling * captured * followed - each) - fixed


def draw_case(rng):
    """One believable world: every guess drawn from its own range."""
    return {name: rng.triangular(low, high, likely) for name, (low, likely, high) in GUESSES.items()}


def outlook(shops, trials=20_000, seed=8):
    """(average net, chance that it pays, 10th and 90th percentiles) over many worlds."""
    rng = random.Random(seed)
    nets = sorted(yearly_net(shops, draw_case(rng)) for _ in range(trials))
    return mean(nets), mean(net > 0 for net in nets), nets[trials // 10], nets[trials * 9 // 10]


def swings(shops):
    """The net at each end of one guess, with the others at their likeliest. Widest first."""
    likely = {name: guess[1] for name, guess in GUESSES.items()}
    ends = {name: tuple(yearly_net(shops, {**likely, name: guess[i]}) for i in (0, 2))
            for name, guess in GUESSES.items()}
    return sorted(ends.items(), key=lambda item: abs(item[1][1] - item[1][0]), reverse=True)


def worth_of_knowing(shops, name, trials=20_000, seed=9):
    """The most it can be worth to learn one guess exactly before deciding to build.

    The guesses are independent and the net is linear in each, so the others can be
    replaced by their averages."""
    rng = random.Random(seed)
    average = {n: sum(guess) / 3 for n, guess in GUESSES.items()}
    nets = [yearly_net(shops, {**average, name: draw_case(rng)[name]}) for _ in range(trials)]
    return mean(max(0, net) for net in nets) - max(0, mean(nets))
```

`draw_case` uses a triangular distribution, which needs only the three numbers that people can give you, and whose average is their sum divided by three.

| Shops | Net if every guess is at its likeliest | Average over the ranges | Chance that it pays | Eight worlds in ten lie between |
| --- | --- | --- | --- | --- |
| 200 | 3,648 | −16,500 | 8% | −33,200 and −1,500 |
| 400 | 27,296 | −1,400 | 47% | −23,400 and 20,200 |
| 600 | 50,944 | 13,600 | 72% | −15,500 and 42,800 |
| 1,000 | 98,240 | 43,700 | 89% | −900 and 89,200 |

![A histogram of the yearly net for 400 shops over 20,000 simulated worlds, a hump from about minus 50,000 to plus 50,000. A line at minus 1,400 marks the average and another at plus 27,300, far out on the right shoulder, marks the case built from the likeliest values.](01-case-ranges.svg)
<p align="center">Figure 9: The plan on the slide is the right-hand line. The pale bars, 53% of the worlds, lose money.</p>

For 400 shops the likeliest case earns 27,000 and the average world loses a little. Nobody lied. The surprise comes from the shape of the ranges: the captured share can fall by 50 points and rise by 15, and the fixed cost can fall by 5,000 and rise by 40,000. Projects have more room to go wrong than to go right, so a plan made of most likely values is an optimistic plan. This is the most useful fact in the section, and you can apply it without a computer: for each guess, add the three numbers and divide by three, then do the sum again.

### What is it worth to find out?

The next question is what to learn before deciding. `swings` moves one guess at a time and leaves the rest at their likeliest; `worth_of_knowing` asks how much better the decision would be, on average, if one guess were known exactly.

| Guess | Net at its lowest and highest, 400 shops | Worth of knowing it |
| --- | --- | --- |
| Share of the ceiling captured | −9,800 to 38,400 | 3,100 |
| Fixed cost | 32,300 to −12,700 | 3,500 |
| Share of plans followed | 2,900 to 37,800 | 1,900 |
| Cost per shop | 35,300 to 7,300 | 1,700 |
| Ceiling per shop | 14,200 to 38,700 | 1,000 |

A pilot that pinned down the captured share would be worth at most 3,100 for the first year's decision, and one that costs 10,000 is a bad buy, however scientific. A model's gain lasts longer than a year, so multiply by the years you would expect to run it before you compare. The worth of knowing depends on how close the decision is. With 1,000 shops the answer is "build" in nearly every world, and with 200 it is "do not", so in both cases a study would change nothing, and should not be done.

Cheap ways of learning come first. Two mornings in two bakeries show whether bakers follow plans. An offline test on a year of records, a week's work, narrows the captured share. A quote narrows the cost. For this chain, the sensible order was to give all 400 shops the longer memory at once, worth about 90,000 a year at 0.62 a day, and then to spend two weeks on the offline test.

## Begin without a model

Launch with a simple rule. It gives you a working product, a flow of real data and a number to beat. Many teams find that the rule is good enough.

A first rule earns its keep in four ways. It puts something in front of real people, which reveals framing problems no meeting would. It starts recording inputs and outcomes exactly as the live system sees them. It sets a baseline any model must clearly beat. And it becomes the fallback when the model fails, as every model eventually does.

Good first rules are often embarrassingly plain:

| Problem | A strong first rule |
| --- | --- |
| Loaves to bake | The usual amount for this weekday, from as many weeks as still resemble today |
| Bus arrival | Timetable plus the average delay for this route and hour |
| Recipes on a home screen | Most cooked this week in the person's region |
| Which team handles a message | A short list of keywords, with everything else going to a general queue |
| Who gets a reminder call | People who missed an appointment in the last year |

Record the rule's results from the first day, so that the later comparison is fair. If the gap between the rule and the ceiling is worth less than a model's yearly cost, stop. Sometimes the time is better spent changing the process: if deliveries miss customers because the window is four hours wide, a narrower window may help more than a model that predicts who will be out.

## A worked framing: missed appointments at a clinic

A group practice has 8 doctors and about 120 fifteen-minute appointments each weekday. About 7% are missed without warning, which leaves roughly 8 empty slots a day, or two hours of doctors' time. The practice manager asks whether "AI could predict no-shows".

**The decision.** Reception has time for about 25 phone calls each afternoon. A call can remind a patient, or let them cancel so that the slot goes to someone on the waiting list. So: *At 14:00 each weekday, we predict which of tomorrow's appointments are likely to be missed, so that reception can call those patients and release slots they will not use.*

**The three tests.** The pattern is hard to write down: lead time, past attendance, appointment type, time of day and the weather interact. There is experience: two years of records hold about 60,000 appointments and 4,200 missed ones. Mistakes are cheap: a needless call costs 3 minutes of reception time and mildly annoys a patient.

**The target.** Missed means the patient did not arrive and did not cancel at least 2 hours before, because a later cancellation leaves too little time to refill the slot. The entity is one appointment, the moment is 14:00 the day before, and the answer is known the next day.

**Outcome or effect?** As with the theatre, the call may change the outcome. The first version can rank by risk, because a call is cheap and rarely harmful, but for the first month reception should call a random half of each day's list and compare the halves. That shows whether calls help at all.

**Costs and baseline.** A missed appointment wastes 15 minutes of a doctor, far more than a needless call, so the job is to put as many of tomorrow's 8 missed appointments as possible into the 25 calls. The rule to beat: call everyone who missed an appointment in the past year. That list holds about 24 people on a typical day, and 4 of the 8.

**Success at three levels.** For the model: how many of tomorrow's missed appointments were in the top 25. For the product: empty slots per day, and slots refilled. For the practice: doctors' hours used. The guard measures are complaints about calls and the share of calls made to each age group and neighbourhood.

**Fairness.** People miss appointments because of shift work, caring duties or the cost of travel. The prediction must only lead to *helpful* actions, such as a reminder, an easier time or travel information, and never to refused or deprioritised appointments, which would punish the patients who already find it hardest to attend.

**Worth it?** If a model lifts the list from 4 to 6 of the 8, and a call turns a third of those into refilled slots, the gain over the rule is about two thirds of a slot a day, or 10 minutes of a doctor. The decision: launch the rule with half-and-half calling, collect a month of results, then decide whether that gain justifies the work.

That is where a good first week ends. Three things in it are still guesses: that a model could reach 6, that it would have to be a *system*, and that a better list is what the practice needs. The next three sections take them in turn, on made-up records that match the figures above.

## The best odds are not the future

The bakery's ceiling came from twins. For a yes-or-no outcome there is a sharper way to see the limit. Suppose a model knew each patient's true chance of missing tomorrow's appointment. No model can know more than that, because the rest is luck. How many of the 8 would its best 25 calls contain?

### Python
```python
from collections import Counter

# For each fact: value -> (how many appointments in 100, what it adds to the log-odds of a miss)
CLINIC = {
    "wait": {"2 days": (35, -1.0), "1 week": (30, 0.0), "3 weeks": (22, 0.8), "6 weeks": (13, 1.3)},
    "past": {"none": (80, 0.0), "one": (14, 1.4), "two or more": (6, 2.1)},
    "kind": {"new problem": (50, 0.0), "review": (35, 0.4), "blood test": (15, 0.2)},
    "time": {"early": (25, 0.3), "middle": (50, 0.0), "late": (25, 0.0)},
    "age": {"under 30": (25, 0.5), "30 to 64": (45, 0.2), "65 and over": (30, -0.3)},
    "area": {"near": (75, 0.0), "far": (25, 0.3)},
}


def make_appointments(days, seed=1, per_day=120):
    """Made-up appointments as (day, facts, true chance of a miss, missed?)."""
    rng, rows = random.Random(seed), []
    for day in range(days):
        for _ in range(per_day):
            facts = {name: rng.choices(list(values), [n for n, _ in values.values()])[0]
                     for name, values in CLINIC.items()}
            log_odds = -3.97 + sum(CLINIC[name][value][1] for name, value in facts.items())
            if facts["age"] == "under 30" and facts["time"] == "early":
                log_odds += 0.6
            chance = 1 / (1 + math.exp(-log_odds))
            rows.append((day, facts, chance, rng.random() < chance))
    return rows


def found_per_day(rows, score, calls=25):
    """Missed appointments among each day's `calls` highest scores, averaged over days."""
    days = defaultdict(list)
    for row in rows:
        days[row[0]].append(row)
    return mean(sum(row[3] for row in sorted(day, key=score, reverse=True)[:calls])
                for day in days.values())


def missed_before(row):
    """The rule: 1 for a patient who missed an appointment in the past year, else 0."""
    return int(row[1]["past"] != "none")
```

`make_appointments(500)` is the practice's two years: 60,000 appointments, of which 4,163 were missed. To judge the lists I made 1,000 further days, with 8.3 missed appointments on each.

| Who gets the 25 calls | Missed appointments found, of 8.3 |
| --- | --- |
| Anyone, at random | 1.7 |
| The rule: missed one in the past year | 4.0 |
| The 25 highest true chances | 5.0 |
| Somebody who has seen tomorrow | 8.3 |

Even with perfect odds, the list holds 5 of the 8. The 25 most likely patients have, on average, a 20% chance of missing. Most of them will come. Most of the missed appointments, meanwhile, are spread thinly over people with a chance of 3 or 4 in a hundred, and nothing about them stands out.

![Four curves of missed appointments found per day against calls made, from 0 to 120. Seeing tomorrow rises almost one for one and levels off at 8.3 by about fifteen calls. The true chances rise to 5.0 at 25 calls, 6 at about 38 and approach 8.3 slowly. The points card lies on top of the true chances. The rule follows below, reaches 4.0 at 25 calls and then climbs in a straight line.](01-calls-curve.svg)
<p align="center">Figure 10: What each list finds, for any number of calls. The gap between the two upper curves cannot be closed by a better model with these facts.</p>

So the hoped-for 6 is out of reach at 25 calls. It would take about 38, with a list that no real practice could draw up. If a supplier promises 6 of 8, one of three things is true: they know facts that the practice does not record, they measured on data that contained the answer, or they are guessing. Each can be found out with one question.

How would you find this ceiling in real life, where the true chances are not printed next to the names? Twins again. Group the past appointments by the facts you have, take each group's share of misses as its chance, and count what each day's top 25 would have held.

### Python
```python
def ceiling_from_records(rows, names, honest=True, calls=25, strength=10):
    """What the best possible list would find, estimated from past rows alone.

    Each row's chance is the share missed among its twins, pulled towards the overall
    share when they are few. If honest, a row is not counted among its own twins."""
    base = mean(row[3] for row in rows)
    keys = [tuple(row[1][name] for name in names) for row in rows]
    seen, missed = Counter(keys), Counter(key for key, row in zip(keys, rows) if row[3])
    guessed = []
    for key, (day, facts, _, was_missed) in zip(keys, rows):
        twins, hits = seen[key], missed[key]
        if honest:
            twins, hits = twins - 1, hits - was_missed
        guessed.append((day, facts, (hits + strength * base) / (twins + strength), was_missed))
    return found_per_day(guessed, lambda row: row[2], calls)
```

| Days of records used | Honest estimate | Each row counted among its own twins | True ceiling on those days |
| --- | --- | --- | --- |
| 24 | 4.0 | 7.8 | 5.6 |
| 96 | 4.0 | 5.9 | 5.2 |
| 500 | 4.8 | 5.2 | 5.0 |

With two years of records, the honest estimate comes close, from below. With less, it is too modest, because most groups are too small to show their true share. The careless version errs in the direction that sells. On 96 days of records it finds 5.9 of the 8, and there, very likely, is the supplier's 6: a list that was marked with its own answers.

This limit has nothing to do with the clinic. Whenever the outcome is a rare event that happens to people one at a time, a large share of it will fall on people who were unlikely. Say so before the project starts. "We'll catch about half of them at best" is a disappointing sentence in the first week and a ruinous one in the tenth.

## A card on one sheet of paper

Between a rule and a model lies something older than either: a points card. Doctors add up points for risk, and lenders have done it for loans since the middle of the last century. Each fact is worth some points, you add them up, and the highest totals get the calls. The points come from data. The adding is done by a person, or by one line in a spreadsheet.

For each value of each fact, compare how common it is among missed appointments with how common it is among kept ones. A value twice as common among the missed doubles the odds. Take the logarithm to base 2, so that doublings add up, multiply by 3 to keep some detail, and round.

### Python
```python
def points_card(rows, names):
    """Points for every value of every fact. Three points double the odds of a miss."""
    missed = sum(row[3] for row in rows)
    kept = len(rows) - missed
    counts = Counter((name, row[1][name], row[3]) for row in rows for name in names)
    card = defaultdict(dict)
    for name, value in sorted({(name, value) for name, value, _ in counts}):
        among_missed = (counts[name, value, True] + 1) / (missed + 2)
        among_kept = (counts[name, value, False] + 1) / (kept + 2)
        card[name][value] = round(3 * math.log2(among_missed / among_kept))
    return dict(card)


def points(card, facts):
    """One appointment's total. A value that the card has never seen counts nothing."""
    return sum(values.get(facts[name], 0) for name, values in card.items())


def full_table(rows, names, strength=10):
    """The other extreme: the share missed for every combination of facts, pulled
    towards the overall share when a combination is rare. Returns a scoring function."""
    base = mean(row[3] for row in rows)
    seen, missed = Counter(), Counter()
    for row in rows:
        key = tuple(row[1][name] for name in names)
        seen[key] += 1
        missed[key] += row[3]

    def chance(row):
        key = tuple(row[1][name] for name in names)
        return (missed[key] + strength * base) / (seen[key] + strength)
    return chance
```

Built from the two years of records, this is the whole model:

| Fact | Points |
| --- | --- |
| Booked how long before | 2 days −5, 1 week −1, 3 weeks +2, 6 weeks +4 |
| Missed in the past year | none −2, one +3, two or more +6 |
| Kind of visit | new problem −1, blood test 0, review +1 |
| Time of day | early +1, middle −1, late −1 |
| Age | under 30 +2, 30 to 64 0, 65 and over −2 |
| Area | near 0, far +1 |

A review booked six weeks ago for a patient who missed one appointment last year scores $4 + 3 + 1 = 8$ before the smaller facts. A new problem booked yesterday by somebody who always comes scores −8. On the 1,000 fresh days, the 25 highest totals hold 5.0 of the missed appointments. That is the ceiling, to the first decimal, from a sheet of paper.

This is not always so. The card treats every fact as acting alone, and in this clinic that is nearly true. In the bus town, where causes combine in threes, a card would do badly, and the full table of combinations was the right choice. Which leads to a question that was left open at the start.

### How many missed appointments does it take?

`full_table` keeps a separate share for each of the 648 combinations of facts. It can express anything, including the one real combination in this data, under-30s with early appointments. The card has 18 numbers and can express only sums. I built both from histories of different lengths, up to 24 separate ones of each, and scored them on the same 1,000 days.

| Days of records | Missed appointments in them | Card finds | Full table finds |
| --- | --- | --- | --- |
| 3 | 26 | 4.5 | 2.7 |
| 12 | 100 | 4.8 | 2.7 |
| 24 | 200 | 4.9 | 3.0 |
| 96 | 800 | 5.0 | 4.0 |
| 500 | 4,200 | 5.0 | 4.8 |
| 6,000 | 50,000 | 5.0 | 5.0 |

![Two curves against the number of missed appointments in the records, on a logarithmic axis from 25 to 50,000. The card starts at 4.5, above a dashed line for the rule at 4.0, and is flat at 5.0 from about 200. The full table starts at 2.7, crosses the rule at about 800 and meets the card only beyond 10,000.](01-rare-cases.svg)
<p align="center">Figure 11: The same facts, two ways of learning. The simple one needs hundreds of rare cases and the flexible one thousands.</p>

The rule of thumb from *Three tests* holds up here, and the figure adds two things to it. A flexible method with too little data is worse than the rule you already had: with 200 missed appointments, the full table finds 3.0 where the rule finds 4.0. And the number that matters is the count of *missed* appointments. Three days hold 360 rows and 26 misses, and it is the 26 that decide.

In a real project, read the table from the other end. Count the rare cases you have. If there are 200, plan for something like the card, and ignore the arguments about which flexible method is best.

### The smallest set of facts

The practice manager liked the card and disliked its last two lines. "We are not ringing people because they are young," she said, "and I don't want to explain to the council why the far side of town gets more calls." It is a fair objection to any model that uses facts about who people are, and on day one it can be answered with a number.

| Facts on the card | Finds, of 8.3 | Share of under-30s called | Share of over-65s called |
| --- | --- | --- | --- |
| Missed before | 4.0 | 21% | 21% |
| Missed before, wait | 4.5 | 21% | 21% |
| Missed before, wait, kind, time | 4.8 | 21% | 21% |
| All six, with age and area | 5.0 | 36% | 10% |

Age and area together are worth 0.2 of a missed appointment a day. Without them the card uses only facts about the appointment and the patient's own record, everyone can be told why they were called, and all ages are rung equally often. The practice took the four-fact card.

Do this for every fact that is sensitive, costly or awkward to collect: build the card with it and without it, and put the difference in front of the person who has to defend it. Under the European data protection rules it is close to an obligation, since they ask that personal data be limited to what is necessary for the purpose. More often than people expect, the difference is small, because the fact was standing in for something else on the list.

There is a cost on the other side, and it should be said aloud. Young patients do miss more, 10% against 4%, and with equal calling they get fewer reminders than they might need. If the calls turn out to help, the fair thing may be to offer *them* a text message. That is a choice for people and not for the card.

## The call is one link in a chain

The list finds 4.8 people. A slot is only saved if somebody answers the phone, admits that they will not come, and somebody else can take the time. During the first month, reception kept a tally. These shares are illustrative.

![A row of bars that shrink from left to right: 8.3 missed, 4.8 on the list, 3.6 reached by phone, 2.2 who say they will not come, 1.6 slots refilled. Between the bars are the shares that get through: 58, 75, 60 and 75 per cent.](01-call-chain.svg)
<p align="center">Figure 12: From missed appointments to refilled slots, on an average day with the four-fact card. Every step loses some.</p>

The product of the last three shares is $0.75 \times 0.60 \times 0.75 \approx 0.34$, the "third" assumed at the start. So the rule's list, with 4.0, refills 1.35 slots a day, and the card's list, with 4.8, refills 1.62. The difference is about 4 minutes of a doctor's day. That settles what the prediction is worth in this practice: enough to print a card, and nowhere near enough to run a system.

The chain also shows where to work next. The first step can rise from 58% to 60% with perfect odds. The second, reaching people, can go from 75% to 95% with a text message that carries a cancel link, and that lifts the end of the chain by a quarter. A proportional gain is worth the same at any link, so look for the link with the most room. It is seldom the one with the model in it.

### When should the calls be made?

The moment, 14:00 the day before, was fixed by habit. Moving it changes three links at once. An earlier call leaves more time to refill the slot. But patients know less about next week than about tomorrow, and appointments that are not yet booked cannot be on the list. The first column comes from the four-fact card on the made-up records, the next two are the practice's guesses, and each row includes the 75% who answer.

| Call | Found | Will say so | Slot refilled | Slots saved a day |
| --- | --- | --- | --- | --- |
| The same morning | 4.8 | 70% | 20% | 0.5 |
| The day before | 4.8 | 60% | 75% | 1.6 |
| Four working days before | 4.7 | 45% | 95% | 1.5 |
| Two weeks before | 4.3 | 20% | 100% | 0.6 |

The day before is as good as anything, and the curve is flat towards four days, so calls may be spread over the week when reception is busy. Notice that calling four days ahead loses almost nothing in the first column. Appointments booked in the last few days are seldom missed, so not knowing about them does little harm. A list made on the morning itself is just as good and saves a third as many slots.

### A different action, a different prediction

One of the doctors asked why nobody had considered booking one patient too many. If a session of 15 usually has a gap, put a sixteenth patient into it. That changes the prediction completely. Nobody's name matters any more, only the chance that *somebody* in the session stays away.

### Python
```python
def one_extra(chances, overtime):
    """Expected slots gained by booking one patient too many into a session.

    chances: each booked patient's chance of missing. If anybody misses, the extra patient
    fills a gap: one slot gained. If all come, the doctor works late, at `overtime` a slot."""
    all_come = math.prod(1 - chance for chance in chances)
    return (1 - all_come) - overtime * all_come
```

With an average chance of 7%, all 15 come on about a third of sessions. If a late slot costs as much as an empty one, an extra patient gains $0.66 - 0.34 = 0.32$ of a slot, for each of the 8 doctors, every day. That is 2.6 slots, more than all the telephone calls together, and it needs no list and no model. If a late slot costs *twice* as much as an empty one, the gain vanishes.

| Price of a late slot | An extra patient in every session | Only in sessions where the true chances favour it | What the prediction adds |
| --- | --- | --- | --- |
| 1 | +2.6 slots a day | +2.7, in 7 sessions of 8 | 0.1 |
| 1.5 | +1.3 | +1.8, in 5 to 6 sessions | 0.5 |
| 2 | −0.1 | +1.2, in 4 sessions | 1.2 |
| 3 | −2.8 | +0.6, in 2 sessions | 0.6 |

The last column compares the chosen sessions with the better of two blunt policies, always and never. It shows when a prediction earns its place. At a price of 1 the answer is always "yes, add one", and nobody needs a forecast to say it. At a price of 2, on average, it does not matter what you do, and that is exactly when knowing which sessions are which is worth most. A prediction has value where the decision is in doubt.

The doctors, asked about the price, said more than 2 without hesitating, because a late slot comes at 18:00 and an empty one at 11:20 is when they write their letters. The practice left the diary alone.

### The verdict

What went live was the four-fact card, printed on one side of A4 and typed into the booking system as one sorted column. It was *learned* from 60,000 appointments and it is *run* like a rule: no training pipeline, no server, no monitoring beyond a tally. Once a year somebody counts again and prints a new card.

For the first month, a coin decided which half of each day's 25 were called. Of the appointments that got a call, 9 in 100 still ended as an empty slot, against 19 in 100 of those that did not. About two thirds of that difference were slots given to somebody else, and the rest were patients who had forgotten and came. The text message with a cancel link came next, and the model that the manager had asked for was not built.

## Case: leaks in a small water company

The organisations in the next three sections are invented, along with their figures. They were chosen because the honest answer differs: a rule, a model, and a question.

A water company serves 40 districts. Each has a meter on the pipe that feeds it. About 50 leaks a year start underground, and most are found when a road is wet or a customer complains. A supplier offers "AI leak detection" for £30,000 a year. The operations director likes it. The night technician, who has read meters for nineteen years, says nothing in the meeting, which the engineer notices.

**The decision.** When flow into a district suggests a new leak, a crew goes out with listening equipment. There is one crew and it can take about two calls a week. So the entity is a district on one night, and the action is to send the crew.

**The first test.** Is the pattern hard to write down? The engineer asks the technician how he knows.

"Three in the morning," he says. "Nobody's running a bath at three. So if a district usually takes nine cubes an hour at three, and this week it's taking twelve, that's three going in the ground."

That is a rule, and a well-known one: water engineers call it the minimum night flow. It took him forty seconds to say, so the engineer wrote it down and tried it on a year of made-up readings built to resemble the company's.

### Python
```python
from statistics import median


def make_night_flows(nights=365, districts=40, seed=2):
    """Made-up flow at 03:00 in cubic metres an hour, as one (flows, leaks) per district.
    A leak is (first night, size) and today runs for 40 nights before it is mended."""
    rng, network = random.Random(seed), []
    for _ in range(districts):
        usual = rng.uniform(4, 14)                      # night use, and old leaks nobody has found
        leaks, night = [], int(rng.expovariate(1 / 250))
        while night < nights:
            leaks.append((night, round(rng.uniform(0.8, 5), 1)))
            night += 60 + int(rng.expovariate(1 / 200))
        flows = []
        for n in range(nights):
            leaking = sum(size for start, size in leaks if start <= n < start + 40)
            flows.append(max(0, usual + leaking + rng.gauss(0, 0.05 * usual + 0.2)))
        network.append((flows, leaks))
    return network


def night_alarm(flows, rise=1.0, nights=3, memory=21):
    """Nights to raise an alarm: flow has stood `rise` above the median of the last
    `memory` nights for `nights` nights running. Then quiet for 40 nights."""
    alarms, streak, quiet_until = [], 0, memory
    for n in range(memory, len(flows)):
        streak = streak + 1 if flows[n] > median(flows[n - memory:n]) + rise else 0
        if streak >= nights and n >= quiet_until:
            alarms.append(n)
            quiet_until, streak = n + 40, 0
    return alarms
```

| Rule: 1 cubic metre an hour above the last three weeks, for | Leaks found, of 39 | Nights until the alarm | False alarms a year |
| --- | --- | --- | --- |
| 1 night | 31 | 8.5 | 196 |
| 2 nights running | 34 | 2.3 | 54 |
| 3 nights running | 36 | 3.1 | 5 |

(Of the 50 leaks, 39 began at least three weeks after the readings start and a month before they end, and only those are counted.) Waiting for a third night costs less than a day and turns a false alarm every week into one every ten weeks. The first row is odd at a glance: the most eager rule is the *slowest*. Each false alarm sends the crew out and silences the district for weeks, and real leaks begin during the silence. An alarm that cries wolf is late when the wolf comes.

**The ceiling.** Water engineers split the life of a leak into three stretches: until somebody is aware of it, until it is located, and until it is mended. Here is what each option does to those stretches. A leak loses about 77 cubic metres a day, or £38 at the company's cost of 50 pence each, so with 50 leaks a year, one day off *any* stretch is worth about £1,900 a year.

![Four stacked bars of days. Today: 26 unaware, 5 locating, 9 waiting for repair, 40 in all. With the night rule: 3, 5, 9, in all 17. With the rule and the supplier's model: 2, 5, 9, in all 16. With the rule and a standing road permit: 3, 5, 4, in all 12.](01-leak-days.svg)
<p align="center">Figure 13: The life of an average leak under four plans. The model works on the shortest stretch that is left.</p>

The rule takes the first stretch from 26 days to 3, worth about £41,000 a year after allowing for the three leaks in 39 that it misses. The supplier's model, on its own brochure's figures, would take it from 3 to 2: £1,900 a year, for £30,000. Meanwhile, nine days went by between finding a leak and mending it. When the engineer asked why, the answer was a form. Each excavation needed a permit from the council, posted on a Monday. A standing agreement for emergency repairs brought nine days to four, worth £9,600.

**What was launched, and how it was judged.** The rule went into a spreadsheet that reads the meters at 06:00, with the technician's name on it, because it was his. Districts were switched on in two halves three months apart, so that the second half could show what an ordinary spring looks like. The measure was cubic metres lost per leak, from the first night of raised flow to the night it fell again, which needs no opinion from anybody. The guard was the number of crew visits that found nothing.

The supplier's model was not a bad product. In a network with a thousand districts, factories that run at night and prices that change with the hour, the rule would drown and a model might earn its fee. The engineer wrote that down as the condition for asking again.

## Case: bruises in an apple store

Fourteen growers pack their apples through one co-operative. In the nine weeks of harvest, two belts carry five apples a second each, about 250,000 a day. Six sorters stand beside them and pull off bruised fruit. Good apples go to supermarkets at 22 pence each and marked ones to a kitchen brand at 12. Sorters are hard to find, and after four hours at the belt everybody's eyes give out.

**The three tests.** Can anyone write down what a bruise looks like? The head sorter tried: brown, but not the brown of a stalk; soft, but you can see soft, it is a dullness. The team gave up on rules after an hour. Is there experience? No photographs, but plenty of fruit, and two sorters could label 9,000 pictures in a fortnight in August from early varieties. Can they live with mistakes? For single apples, yes. But apples are not sold singly.

### Mistakes that are priced by the pallet

The supermarket takes 100 apples from each pallet of 5,000. If more than 4 are bruised, the whole pallet comes back, which costs about £400.

### Python
```python
def chance_of_more_than(limit, n, p):
    """Chance of more than `limit` bad ones among n, when each is bad with chance p."""
    return 1 - sum(math.comb(n, k) * p ** k * (1 - p) ** (n - k) for k in range(limit + 1))
```

| Bruised apples in the pallet | 1% | 2% | 2.6% | 3% | 4% | 5% |
| --- | --- | --- | --- | --- | --- | --- |
| Chance that it is sent back | 0.3% | 5% | 12% | 18% | 37% | 56% |
| Expected cost per pallet | £1 | £20 | £48 | £73 | £148 | £226 |

![A curve of the chance that a pallet is sent back against the share of bruised apples in it, nearly flat and close to zero below one and a half per cent, then rising steeply to 56 per cent at five per cent. Marks show the sorters at 2.6 per cent and 12 per cent, and three settings of the camera at 1, 1.8 and 3 per cent.](01-pallets.svg)
<p align="center">Figure 14: What a missed bruise costs depends on how many others are in the pallet.</p>

So the question "what does a missed bruise cost?" has no single answer. Going from 5% to 4% saves £77 a pallet. Going from 2% to 1% saves £19. A sound apple wrongly sent to the kitchen brand costs a flat 10 pence, wherever it happens. Put together, three settings of the camera compare like this with the sorters.

| | Bruised left in | Sound apples pulled off | Rejections, per pallet | Lost on sound apples, per pallet | Together |
| --- | --- | --- | --- | --- | --- |
| Six sorters today | 2.6% | 3% | £48 | £15 | £63 |
| Camera, lenient | 3.0% | 2% | £73 | £10 | £83 |
| Camera, middle | 1.8% | 5% | £14 | £25 | £39 |
| Camera, strict | 1.0% | 8% | £1 | £40 | £41 |

The middle setting saves £24 a pallet. At 50 pallets a day for 54 packing days, that is about £65,000 a season, against £48,000 to buy, install and label for the first year. Worth it, and not by so much that anyone could afford to be careless. The lenient setting, which looks closest to what the sorters do, is worse than doing nothing.

### A ladder with a calendar

Most projects can slip by a month. This one could not: apples come once a year. In July the co-operative wrote down what had to be true for each step up the levels of trust, and what would happen if it were not. The sorters were hired as usual.

![Three steps rising from left to right over nine weeks. Weeks 1 to 3, inform: the camera scores every apple and nobody acts on it. Weeks 4 to 6, suggest: a lamp lights over doubtful apples and a sorter decides. Weeks 7 to 9, decide with review: gates move the sure ones, 38 in 100 go to a sorter, and one in fifty of the others is checked by hand. Above each riser is the condition for taking it.](01-trust-season.svg)
<p align="center">Figure 15: One season, three levels of trust. Each step has a price of entry, agreed before the first apple.</p>

*Inform* paid for itself in the second week. Compared grower by grower, the camera marked 19% of one man's fruit, where the sorters had marked 6%. He grows russets, whose skins are naturally rough and brown. Nobody had thought of them in August, when the photographs were taken from early varieties. Had the gates been live and his pay tied to them, he would have lost 6% of his income for as long as it took somebody to notice. Russets went to the sorters' belt for the rest of the season, and 900 photographs of them went into the next version.

*Suggest* told the team how the sorters behaved with help. They overruled the lamp on one lit apple in five, and a check with a knife showed that they were right three times out of four, mostly about stalks. In the third week of it, a sorter mentioned that when the lamps were on she had stopped looking at the unlit fruit. That is why, at the last level, one unlit apple in fifty is pulled and checked by hand.

**The growers.** Their pay depends on the grade, and they had not chosen the camera. The co-operative agreed two things with them before the season. The camera decides where an apple *goes*, not what the grower is *paid*: pay still came from 200 apples per load, graded by two sorters. And any grower could stand by the belt and watch. Eleven of the fourteen did.

**How it was judged.** Last year's rejections were 12%, but last year there was hail. In the last three weeks, a coin sent each load either to the belt with gates or to the belt with sorters. Of 450 pallets each, 18 came back from the gates and 52 from the sorters. That is 4% against 11.6%, too large a difference for luck. The following year both belts had cameras, four sorters instead of six, and nobody was dismissed, because two had been about to retire and were very pleased about it.

## Case: who needs a winter grant

A charity gives grants to households that cannot afford to heat their homes. It covers an area of 52,000 homes and has volunteers for 400 home visits a month. Last winter it paid 1,900 grants. A board member proposes a model: "We have five years of grants. Predict who needs one, and visit them before they have to ask."

The sentence sounds complete. *Each month, we predict which homes are eligible for a grant, so that a volunteer can visit.* The label, though, is "received a grant", and a grant goes to somebody who heard of it, filled in a form of six pages, and was visited. The records do not show who is cold. They show who applied.

A volunteer built a first version from the postcode, the type of house and past grants, and on held-out records it looked good. In November, the charity tried it against two alternatives, with 400 visits each. One was homes picked at random. The other was people who had returned a card: the charity posted 6,000 of them to randomly chosen homes, with a single question, *Did you leave the heating off last winter because of the cost?*, and visited 400 of the 430 who answered yes.

| Chosen by | Visits | Eligible | Of those, had already applied | New to the charity |
| --- | --- | --- | --- | --- |
| The model | 400 | 104 | 83 | 21 |
| Chance | 400 | 46 | 9 | 37 |
| The card | 400 | 148 | 28 | 120 |

![Three bars for 400 visits each. The model: 104 eligible, 83 of them already known and 21 new. Chance: 46 eligible, 9 known and 37 new. The card: 148 eligible, 28 known and 120 new.](01-grant-visits.svg)
<p align="center">Figure 16: Eligible homes found by 400 visits. The model finds more than chance does, and fewer that nobody had found before.</p>

By the measure in the original sentence, the model was a success. It found more than twice as many eligible homes as chance. But four in five of those had already filled in the form. The model had learned where the charity was known: the streets around its two advice centres, and the terraces where neighbours tell each other. In those streets a visit adds nothing. Elsewhere, where people had never heard of it, the model gave low scores, and with every year of retraining on its own visits it would have grown surer of them.

The board member asked whether more data would help. It was on offer. An energy supplier was willing to share half-hourly meter readings, and a house that uses almost nothing in January is a strong sign. The charity turned it down. People had given those readings to their supplier so that they could be billed. Nobody had asked them whether a charity might go through them to find out who is poor. European data protection law has a name for this, *purpose limitation*: data collected for one purpose may not be used for another that does not fit with it. Even where a lawyer could have found a way, a volunteer at the door would have had to answer "How did you know?".

The card needed no such answer. It asked, and people told. "If you want to know who's cold," said one of the volunteers, "you could do worse than ask who's cold."

**What was launched.** The card, in four languages, to 6,000 homes a month. The visits go to those who return it, except that one visit in eight goes to a home picked at random. Those fifty visits are the project's conscience: they show how many eligible homes the card misses, and in the first winter they showed that people over eighty rarely sent it back. A large-print version, handed out with library books and prescriptions, followed in January.

**How it is judged.** By new grants per hundred visits, 30 for the card in November against 9 for chance. The label for any later model is now "eligible when visited", from the random visits, which is slow to collect and true. If, in two winters, the charity has a few hundred of those, the question may be asked again.

Three organisations, three answers. The water company had a pattern that someone could say aloud. The co-operative had one that nobody could, with mistakes it could price and a season in which to climb. The charity had a label that recorded its own reach.

## Four projects that went wrong before they began

These are invented too, from parts that recur. In each, the model did what it was asked to do. The fault was in the framing, and each could have been found in the first week by the check named at the end.

### The forecast that arrived on Tuesday

A flower wholesaler wanted to order the right number of roses.

| Week | What happened |
| --- | --- |
| 1 | "Predict next week's demand for each flower." Everybody agrees |
| 9 | The forecast is 28% better than the buyers' own guesses on last year's data |
| 10 | It goes live. A report arrives every Tuesday at 07:00 |
| 16 | Waste has not changed. The team suspects the model and adds the weather |
| 19 | A new engineer spends a day with the buyers. Orders to the growers close on Monday at 18:00 |

*Believed:* the buyers did not trust the forecast. *True:* they never had it in time. On Mondays they guessed, as they always had, and on Tuesdays they read with interest how good the guess had been.

The report was made on Tuesday because Monday's sales were needed to make it, and Monday's sales gave a good part of the 28%. A version that ran on Monday at noon, without that day's figures, was 17% better than the buyers. It was the worse model and it was the only one worth anything. *The check:* write the clock time of the prediction and the clock time of the action next to each other on the framing card, and ask the person who acts to read them aloud.

### The rule that nobody had tuned

A chain of launderettes built a model to schedule the emptying of coin boxes. Vans had been visiting every machine on a fixed day, and the model, which predicted how full each box was, saved 22% of the mileage. It took five months. It was presented at a conference.

A year later the model's data feed broke for three weeks. The depot manager, left alone with a spreadsheet, wrote a rule: visit when the coins since the last visit, at the machine's usual rate, would fill four fifths of the box. Mileage rose by 2%.

*Believed:* the model had saved 22%. *True:* about 20 of those points came from looking at how full the boxes were *at all*, which one line of arithmetic could do, and 2 came from learning. The comparison had been made against a fixed timetable that nobody had thought about since 2009. The team was not dishonest. They had compared the new thing with the old thing, which is what everyone does, and never with the best simple thing. *The check:* before the model is built, give one sensible person two days and the same data, and ask them to beat today's practice by hand. That result is the baseline.

### The branch where it worked

A chain of 60 garden centres tried a system that predicted which plants would sell and told staff what to move to the front. The pilot ran in Bramley for six weeks. Sales of the plants moved forward rose by 14%, and the board paid for all 60.

| Branch group, after four months | Change in sales of recommended plants |
| --- | --- |
| Bramley | +13% |
| The 11 branches whose managers had asked to be next | +6% |
| The other 48 | 0% |

*Believed:* the system raises sales by 14%. *True:* the system raises sales by 14% in Bramley, where the manager had helped to design it, checked it every morning and had a daughter on the staff who moved the plants before opening. In most branches the list was printed and put under the till.

The pilot had measured the system together with the most willing people in the company. That is a fair way to find out whether an idea *can* work, and a poor way to find out whether it *will*. *The check:* choose the pilot sites by lot, or choose one keen branch, one ordinary and one reluctant, and write down beforehand what each is meant to tell you. And measure the action as well as the outcome. "Lists acted on" would have read 95% in Bramley and 20% elsewhere, by the first Friday.

### One word, three meanings

A company that organises walking holidays wanted to predict cancellations, so as to offer the places again. It had bought two smaller firms, and its bookings table joined all three. The model was good for one part of the business, poor for another and absurd for the third, where it was surest about the tours that filled every year.

It took a fortnight to find out why. In the first firm's records, *cancelled* meant that the guest had withdrawn. In the second's, the office also used it when *the company* called off a tour for lack of numbers. In the third, whose software could not edit a booking, staff cancelled and entered it again whenever a guest changed a room or a diet. There, the most enthusiastic guests had the most cancellations.

*Believed:* 23% of bookings are cancelled. *True:* guests withdrew from 9%, the company called off tours holding 5%, and the remaining 9% were people asking for a twin room.

Averages looked plausible all the way through. What finally gave it away was somebody telephoning ten people from the data. Four said they had had a lovely time. *The check:* read twenty rows of each label with the person who enters it, for every source separately, before writing a line of code. It takes a morning. It is the five rows by hand from the theatre, done where the data comes from.

All four teams had a framing document. In three of them it said "we predict demand", "we predict fill level", "we predict cancellations", and stopped before the last third of the sentence.

## People in the frame

A framing names a decision, and a decision has people around it: somebody who asked for the prediction, somebody who will act on it, and somebody whom it is about. They want different things and know different things, and the second and third are usually not in the first meeting.

### The person who acts

Spend half a day beside them before proposing anything. At the clinic, that was two receptionists with one telephone. The visit produced three facts that no document held. The afternoon rush ends at 15:30, so the calls really happen after that. The list has to fit on the screen beside the diary, so it needs a name, a time, a number and one reason. And they already made about ten calls a day, to people they were worried about, and none of those was recorded anywhere.

That last point changed the plan. A list that replaced their judgement would have lost what they knew, for instance that a certain patient had just been widowed. So the card fills 20 of the 25 calls and the receptionists choose the other 5. Their five are marked in the log. After three months they were finding misses at the same rate as the card, on different patients, which was good to know and pleasant to be told.

Three questions get most of what you need from the person who acts. *What do you look at now, before you decide? When would you ignore this? What would make your day worse?* If the answer to the third is "another screen", believe it.

### The person it is about

The patients did not ask to be scored. It costs little to ask them. The practice put the plan to six regular patients over tea: "We'd work out who might miss an appointment and ring them." Nobody minded being rung. Two minded *how* they were chosen: one asked whether it would show on his record that he was unreliable, and one, who cleans offices at night, asked why they rang in the afternoon when she is asleep.

Both changed something. The score is thrown away the day after the appointment and cannot be seen by doctors. And the booking form now asks for the best time to ring. Write such promises on the framing card, because the next person to find the data will have ideas for it. "We have a reliability score for every patient" is the kind of sentence that starts a second project that nobody consented to.

| Ask on behalf of the person predicted | At the clinic |
| --- | --- |
| Would they be surprised to learn of it? | A notice at the desk and a line in the first text message, so that they are not |
| What is the worst thing it could be used for? | Refusing appointments. Ruled out in writing |
| Can they see it, correct it, or say no? | Anyone may ask not to be called; 11 have |
| Does it only ever help them? | A call helps or annoys. No other action is attached to the score |
| Which facts about them does it use, and are they all needed? | Four, all about appointments |

### The person who asked

Ines got something better than she had asked for. The practice manager got less, and she had already told her partners that they were getting AI. This part of the work is seldom written down. The conversation is invented.

"So we're not doing it," says the manager.

"You're getting the list on Monday. It finds 4.8 of the 8. A perfect one would find 5."

"But it's a sheet of paper."

"It's what we learned from sixty thousand of your appointments. It fits on a sheet of paper because four things matter and the rest doesn't."

"I told the partners we'd have a system."

"What did they like about that?"

She thinks. "That we'd stop losing two hours a day."

"Then I'd show them this." The engineer turns round the chart with the shrinking bars. "Of the two hours, the calls bring back about 25 minutes. A better model would bring back another minute or two. Text messages with a cancel link might bring back six or seven more. So that's what I'd ask them for."

It went well because the engineer brought four things: something that works on Monday, a number for what was lost by leaving the model out, a better use for the money, and a chart that the manager could present as hers. A bare "no" makes the next request go to a supplier.

### Where the law has a say

Some framings are not yours alone to choose, and it is better to know that in the first week. This is a pointer and not advice; the details depend on the country, and they change.

In the European Union, the General Data Protection Regulation gives people a right not to be subject to a decision based *solely* on automated processing if it has legal effects or affects them in a similarly significant way, with some exceptions, and with safeguards such as the right to have a person look again. The United Kingdom replaced that article in February 2026 with rules that allow more automated decisions but still demand safeguards. In both, a person who only ever clicks "approve" does not make a decision human.

The EU's AI Act adds a list of purposes that count as *high-risk*, among them choosing people for jobs, admitting them to schools, judging their creditworthiness and deciding whether they may have public benefits. For these it asks for risk management, records, human oversight and more. Those duties were due to begin in August 2026 and an amending regulation in July 2026 moved them to 2 December 2027. A framing falls under them because of what the prediction is *for*, whatever method is used, so the time to notice is when the sentence is written. "Rank these applicants" and "remind these patients" are very different sentences.

## One page, two weeks

### The page

Everything decided so far fits on one page. This is the clinic's, as it stood on the last day of the framing. It extends the framing card with what was learned from the data, and with promises.

| Field | Entry |
| --- | --- |
| Sentence | At 14:00 each weekday, we predict which of tomorrow's appointments are likely to be missed, so that reception can call those patients and release slots they will not use |
| Who asked, who acts, who is affected | Practice manager; two receptionists; patients with an appointment tomorrow |
| Entity, moment, horizon | One appointment; 14:00 the working day before; until the appointment starts |
| Label | Missed: did not arrive and did not cancel at least 2 hours before. Known the next day. Cancelled by the practice: row removed |
| Capacity | 25 calls. The list fills 20 and reception chooses 5 |
| Today | About 10 calls a day, by judgement, not recorded |
| Best simple rule | Everyone who missed one in the past year: finds 4.0 of 8.3 |
| Ceiling | 5.0 with the facts we hold, 38 calls to reach 6 |
| Proposal | A points card on four facts, printed yearly: finds 4.8 |
| Worth | About 1.6 slots a day refilled, 24 minutes of a doctor; 4 minutes more than the rule |
| Main measure, guards | Slots left empty without warning; complaints about calls, and calls by age and area |
| How we shall know | For one month a coin picks half of the list; compare the halves |
| Will not be used for | Refusing, charging or ranking patients. Scores deleted after a day |
| Stop if | After a month the called half is not at least 4 in 100 better, or there are more than 5 complaints |
| Not known | Whether the misses that remain are the same people each week |
| Look again | Next January, or when the booking system or the opening hours change |

The two rows that people leave out are the best simple rule and the stopping condition. The first is embarrassing if the rule is good. The second feels like bad luck. Agree both while nobody has yet spent three months on the alternative.

### The fortnight

Framing done well takes one or two people about two weeks, and its product is a decision, which may be "no".

| Day | Work | You can stop here if |
| --- | --- | --- |
| 1 | An hour with the person who asked. Write the sentence | There is no last third of the sentence |
| 2 | Half a day beside the person who acts | They could not act on it in time, or already know |
| 3 | Five rows by hand; twenty labels read with the person who enters them | The label does not mean what the sentence needs |
| 4–5 | Get a year or two of records. Count the rare outcome | There are fewer than about a hundred. Start recording |
| 6 | Today's practice, scored. Then the best simple rule, scored | The rule is good enough. Launch it |
| 7 | The ceiling, from twins | Ceiling and rule are close |
| 8 | The case with ranges; what would be worth finding out | It pays in hardly any world |
| 9 | Talk to a few of the people predicted. Privacy, fairness and law | It should not be done, or not with these facts |
| 10 | Write the page. One hour to decide, with everybody named on it | |

The order is by price. Each day costs about the same, and the early ones end more projects than the late ones. A team that begins with the data starts on day 4 and learns on day 40 what day 2 would have told it.

### Reviewing a proposal

When somebody brings you a proposal for a model, ask these, and ask for the evidence in the right-hand column.

| Question | Why it is worth asking | A good answer contains |
| --- | --- | --- |
| Who does what differently on the day after launch? | Without this, nothing else matters | A name or a job title, and a verb |
| When exactly does the prediction arrive, and when is it needed? | Most useless forecasts are punctual by their own clock | Two clock times |
| What does the best simple rule score? | Gains over a bad habit are cheap | A number, and who spent how long on the rule |
| What is the ceiling, and how was it found? | It limits both hope and spending | A method that holds the judged rows back |
| How many rare cases are there? | It decides how flexible the model may be | A count of cases, not rows |
| Who created the label, and what did they mean by it? | A label can record a habit or a reach | Someone has read rows with the person who enters them |
| Is it the outcome or the effect that is predicted? | The best list of risks can be the worst list of actions | A sentence about what the action changes |
| Which guess moves the case most? | It says what to find out first | Three values for each guess |
| What would the cheapest way of raising the target be? | Somebody or something will find it | A guard |
| What would make you stop? | It is much harder to answer later | A number and a date |

### When the answer changes

"Is it a learning problem?" is asked once at the start and then, too often, never again. The answer can change in both directions.

A rule outgrows itself. The signs are those of the bus company: the rules argue, the patches undo each other, the count goes up and the error does not come down. Or the business grows until the ceiling, multiplied by the number of shops, pays for a model that would have been absurd at thirty. Or records that did not exist two years ago now do, because somebody began to keep them. That is why the page has a last line with a date on it.

And models outlive their reasons, quietly. A model that predicted staff sickness for rotas is still retrained every month although the rota is now made by the staff themselves. One that beat the rule by 9% in its first year beats it by 1% now, since the process around it was improved, and nobody has checked, because it is still "working". Once a year, run the rule beside the model for a week, price the difference, and set it against the last three rows of the table of hours. Take out what does not pay. Removing a model is ordinary engineering: put the rule in front, keep the model's code for a quarter, tell the people who act, and record the date. It hands back the hours to something that needs them.

## Common mistakes

**Starting from the data instead of the decision.** "We have three years of click logs, what can we predict?" produces models nobody uses.

**Predicting what is easy to label.** Clicks, call length and past hires each need a guard measure before they become targets.

**Ignoring the action's effect.** Ranking by risk when the action changes the outcome spends money on people the action cannot move.

**Skipping the baseline, or keeping a feeble one.** Without a good rule to beat, nobody can say whether the model is worth its cost, and there is no fallback when it breaks.

**Counting rows.** Sixty thousand appointments sound like plenty; the 4,200 missed ones are what the model learns from.

**Promising the future.** The best odds found 5 of 8. Work out the ceiling before somebody announces a target above it.

**Adding up likeliest values.** Give each guess three numbers, and use the average.

**Treating the framing as a form.** A page filled in by one person at a desk has all its fields and none of its answers.

## A mock interview

The problem is new. Answer each question yourself before reading the candidate's reply. The comments in italics say what the interviewer is weighing.

**Interviewer:** We look after 3,000 lifts in offices, hospitals and blocks of flats. They break down, and we'd like to predict it. How would you go about that?

**Candidate:** Before any prediction, what would you do with one? If I told you that lift 412 will probably break down next week, who does what?

**Interviewer:** We'd send a mechanic before it happens.

**Candidate:** A special trip, or do they go there anyway?

**Interviewer:** Every lift gets a visit once a month. It's in the contract.

**Candidate:** Then there may be a cheaper action than a special trip: do something extra on a visit that's already in the diary. What goes wrong most often?

**Interviewer:** Doors. About 60% of breakdowns. There's a door service, cleaning the tracks and adjusting the rollers, that takes 25 minutes. We do it once a year.

*Two minutes in, and "predict breakdowns" has become "decide which of this month's visits should include 25 minutes on the doors". The candidate got there by asking what happens next, twice. Many go straight to sensors.*

**Candidate:** So let me try a sentence. Each evening, we predict which of tomorrow's visits are to lifts whose doors will fail within the next month, so that the mechanic can do a door service while there. Does that fit how you work?

**Interviewer:** Mechanics get their schedule two weeks ahead, with the hours fixed.

**Candidate:** Then the evening before is too late, and I'd have built something that nobody could use. Two weeks ahead, at the moment the schedule is made. That means I can't use anything that happens in the last fortnight, and a breakdown in those two weeks will sometimes change the picture. We could let the mechanic override it on the day.

*A framing error, corrected as soon as the fact arrived. The interviewer planted the schedule to see whether the candidate would defend the first version. Saying what would have happened, "something that nobody could use", shows that the lead time is understood and not only memorised.*

**Interviewer:** Fine. Is it worth doing?

**Candidate:** Can I have three numbers? How many breakdowns a year, what one costs you, and what the door service costs.

**Interviewer:** About 9,000 a year. A call-out is roughly £180. The service is about £20 of the mechanic's time.

**Candidate:** 60% of 9,000 is 5,400 door failures a year. There are 3,000 lifts times 12, so 36,000 visits, and the chance that a random visit is followed by a door failure within a month is 15%. If a door service prevented every failure, it would pay whenever the chance is above 20 over 180, about 11%, and you'd simply service everybody. I doubt it prevents them all. Do you know how many it prevents?

**Interviewer:** No. We assume it helps.

**Candidate:** Then that's the first thing I'd find out, before a model, because it decides everything. If it prevents half, one service saves 90 pounds times the chance, and the line is at 22%. If it prevents one in ten, the line would be above 100%, and no prediction is any use.

*This is the centre of the problem. The candidate has seen that the target is the effect of the service and not the failure, and has shown with one line of arithmetic that the project can be worthless with a perfect model. The interviewer would have been content with less.*

**Interviewer:** Say it prevents half. What's the prize?

**Candidate:** At the very most, half of 5,400 call-outs, so £486,000 a year, less the cost of the services. And that needs an oracle. For something realistic I'd start with a rule: do the service on lifts that had a door failure in the past three months. I'd guess that failures are concentrated. Could you tell me what share of door failures falls on those lifts?

**Interviewer:** Say those are 20% of the visits, and 45% of the failures.

**Candidate:** So 7,200 services, and 2,430 failures behind them, a chance of about 34% each, above the line. We'd prevent 1,215 call-outs, £219,000, and spend £144,000. The rule is worth £75,000 a year. If a model found 55% of failures with the same number of services, that's 1,485 prevented, £267,000, so £123,000. The model adds something like £48,000 a year to the rule.

**Interviewer:** Is that enough?

**Candidate:** It's about what it costs to keep one running, so no, not yet. I'd launch the rule. I'd come back to the model if the effect turns out larger than half, or if a call-out costs more than £180 once we count what customers think of it.

*The numbers are rough and carried through aloud. The candidate recommends against the thing that the interviewer asked for, with a condition for changing the answer. That is a strong signal, provided that it is argued and not a reflex.*

**Interviewer:** Our supplier offers sensors: door current, vibration, temperature. £250 per lift per year. They say 80% accuracy.

**Candidate:** That's £750,000 a year, and the whole prize was £486,000 with an oracle. So not for all 3,000, whatever the accuracy. It might make sense for the few hundred lifts where a failure is expensive, such as hospitals. About the 80%: 85% of visits aren't followed by a door failure, so a system that never raises an alarm is 85% accurate. I'd ask what it finds at 7,200 services a year, compared with the rule.

**Interviewer:** You said you'd measure whether the service works. How?

**Candidate:** The rule picks about 600 visits a month. For each one, toss a coin: service or no service. Then count door failures in the following month. Without the service I expect about 100 among 300. If it prevents half, about 50. The random wobble of that difference is around the square root of 150, say 12, so one month would show a halving. If the effect is a quarter, 25 against a wobble of 13 is thin, so I'd plan for three months.

**Interviewer:** The mechanics won't like leaving out a service on a lift they know is bad.

**Candidate:** They're the best source we have, so I'd rather use that than fight it. Before the coin is tossed, the mechanic can mark a lift as "service in any case". Those leave the experiment, and we count them. If they mark half of all lifts, the trial tells us little and the mechanics have told us a lot. I'd also record every mark, because they may be a better predictor than any rule.

*Good candidates often treat the people who act as an obstacle to a clean experiment. This one found a way to respect their judgement and to learn from it.*

**Interviewer:** Three months later. Door failures are 40% lower with the service. But the number of people trapped in lifts is the same in both groups. My director is disappointed. She thought that was the point.

**Candidate:** Then I asked too narrowly at the start. I took "breakdowns" from you, and what she minds is people stuck between floors. What causes those?

**Interviewer:** Mostly power dips. The controller stops the car wherever it is.

**Candidate:** So the door service was never going to help, and I don't think a prediction will either. We can't stop a power dip. Is there equipment that brings the car to the next floor on a battery?

**Interviewer:** There is. We've fitted it in the hospitals.

**Candidate:** Then for that wish, the answer's a list of lifts without the battery, ordered by how many people use them and how often the power dips there. That's a query, and it's probably worth more than everything else we've discussed. I'd keep the door service, since it pays for itself, and I'd tell the director plainly that they're two different problems.

*The last twist tests whether the candidate will bend a favourite tool to fit. Recognising "that's a query" at the end of an interview about machine learning takes some confidence, and it is right. Owning the narrow question from the first minute costs nothing and shows what they would do next time.*

**Interviewer:** What would you ask first, if you could start again?

**Candidate:** "What does a bad week look like for you?" I asked what you'd do with a prediction. I didn't ask what hurts.

### Five minutes that went wrong, and the way back

The same question, another candidate. It goes badly in an ordinary way and is rescued.

**Interviewer:** We look after 3,000 lifts, and we'd like to predict breakdowns.

**Candidate:** Okay. So I'd collect sensor data, vibration and temperature, as time series, and train a sequence model. We'd label windows before a failure as positive. The classes will be imbalanced, so I'd use a weighted loss...

**Interviewer:** We don't have sensors.

**Candidate:** We could install some. Or use the maintenance logs, with a language model to turn them into features, and then boosted trees.

**Interviewer:** And then?

**Candidate:** Then we'd have a probability of failure for each lift, each day. We'd tune the threshold for F1.

*Every sentence is competent and none is connected to a lift. "And then?" is an invitation. It is the interviewer's last gentle one.*

**Candidate:** Actually, let me stop. I've designed something without knowing what you'd do with it. I'd like to go back to the beginning. When a lift looks likely to fail, what could you do about it, and how far ahead would you need to know?

*That is the whole recovery, and it works more often than people fear. It names the mistake in one sentence, does not apologise three times, and asks the question that should have come first. An interviewer who writes "started with the model, noticed, restarted from the decision" is describing somebody they could work with. What cannot be rescued is a candidate who, at minute thirty, is still tuning the threshold.*

## In an interview

Spend the first few minutes on framing, and say so. Ask, in order: what decision this supports and who makes it; when the prediction is needed; what exactly the target is and how it is recorded; what each mistake costs; what the simplest working rule is; and how success is measured, offline and online. Write the one-sentence framing on the board, then talk about data and models. Expect follow-ups like these.

**"Why not start with a model straight away?"** A rule gives a working product, real data from the live system and a baseline in days rather than weeks, and it becomes the fallback. If a model later beats it clearly, the rule cost almost nothing; if not, it saved months.

**"The product manager wants 95% accuracy. What do you say?"** I would ask what the base rate is. If 95% of appointments are kept, a model that always says "kept" is 95% accurate and useless. I would restate the goal in the decision's terms: with 25 calls a day, how many of the missed appointments must the list contain to be worth the calls?

**"How do you decide whether machine learning is worth it?"** Estimate the ceiling: the cost of the best simple rule minus the cost of a perfect answer, times the volume. Take a realistic share of it, because noise limits every model, and compare that with the yearly cost of building and running a model.

**"Can you tell how good a model could be before building one?"** Roughly. Group past cases that agree on every fact the model would see. Whatever still differs inside a group cannot be predicted from those facts. For a yes-or-no outcome, use each group's rate as the best possible score, computed without the case being judged, and see how many positives the top of the list would hold. It is a statement about these facts; new facts can raise it.

**"Your labels take six months to arrive. What do you do?"** Look for an earlier signal and check, on older data where both are known, how well it agrees with the slow label. Train on older groups whose labels have matured. Meanwhile, watch the inputs and the predictions, which move long before the labels do.

**"There are no labels at all."** Then the first deliverable is a way of getting them. Launch a rule or let people decide as they do now, and record the decision, the facts and what happened. Label a few hundred cases by hand to find out whether people agree. I would avoid promising a model until I have seen those few hundred, because if two experts disagree on a third of them, the problem is the definition.

**"How much data do you need?"** I count the rarer outcome. With a couple of hundred I would plan for something that adds up a handful of facts, with a few thousand for something that can find combinations. Then I would check it on the data itself: train on a quarter, a half and all of it, and see whether the curve is still rising.

**"Your new model scores better offline, but the business number did not move. Why?"** The target may be a proxy that does not drive the business number. The people who act may ignore the predictions. The improvement may sit in cases where the action changes nothing, such as lost causes. The old rule may already have captured most of the value. Or the experiment may be too small to see the change.

**"When would you choose a rule even though a model is more accurate?"** When each decision must be explained exactly, for example by law; when the gain is smaller than the running cost; when there are too few decisions to justify the upkeep; or when people would game a hidden model but accept a published rule.

**"The chief executive insists on AI."** I would find out what the insistence is about. Sometimes it is a customer who asked, sometimes a competitor's announcement, sometimes a real pain. Then I would offer the smallest version that addresses it, with a baseline beside it, and let the comparison do the talking. If a points card learned from data satisfies everybody, it is honest to say that it was learned from data.

**"Could we give this to a large language model and skip all that?"** It may be the right component when the input is free text and there are few labelled examples, since it arrives knowing the language. It skips the training and none of the framing. I would still need the decision, a test set with known answers, the price of mistakes, a baseline and a fallback, and I would add questions about cost per call, delay and what data may leave the building.

**"The system must never do X."** Then X does not belong to the model. I would put a rule in front of it, behind it, or both, and test the rule like any other code. A model can make something rare. Only a rule, or a design in which X is impossible, can make it never.

**"Is it all right to train on past human decisions?"** It depends on whether the decision *is* the truth. If the task is to file letters as the registry does, the registry's past filing is the right answer by definition. If the task is to find people who need help, past decisions show who was noticed. I would ask what the label leaves out, look for something further downstream, and collect a small random sample that did not pass through anybody's judgement.

**"Nobody can tell you what a mistake costs."** I would offer trades instead of asking for prices. "Would you accept ten needless calls to save one empty slot? Twenty?" People who cannot name a number usually know which side of a trade they are on, and four or five questions bracket the price well enough. Often the decision turns out the same across the whole bracket.

**"Two teams each want a model, and you have one engineer. Who gets it?"** I would do the two-week framing for both, since it is cheap, and compare the average net over the ranges, not the likeliest. Then two tie-breakers: which one starts collecting labels that we shall need anyway, and which one has a person who will act on it on day one. The second question has settled more of these than the first.

**"If the prediction works, the bad thing no longer happens. How do you learn next year?"** Record the prediction, the action and the outcome for each case, and leave a small random share without the action. Those cases show the risk as it would have been. Without them, the new data says that everybody you called was reliable, and the next version stops calling them.

**"When would you stop a project?"** At the points agreed beforehand: no action behind the prediction, a ceiling close to the rule, an effect too small to pay for the action. I would also stop when the people who should act have not used the pilot's output twice in a row, because that rarely mends itself. Stopping in week two is a result. I would write down what we learned and the condition for looking again.

## Try it

1. A gym wants to "use AI to improve attendance". Write the one-sentence version.
2. For a dating app, name a target that is easy to measure and describe how it could mislead.
3. The theatre considers raising the voucher to 60. Work out the gain from one voucher for each of the four groups, and the discount at which a voucher to a persuadable stops paying.
4. One bakery plan always bakes 3 loaves more than demand. Another always bakes 2 fewer. Using the costs in this chapter, which loses less money each day, and which has the smaller average error?
5. For each problem, say whether it is a rule, a lookup, a query, optimisation or learning: (a) refunding a fare when a train is more than 30 minutes late; (b) spotting worn bearings in a factory fan from its sound; (c) assigning 40 teachers to classrooms and periods; (d) estimating how many people will attend an outdoor concert, given ticket sales so far and the weather forecast.
6. A café predicts lunches from the weekday and the weather. Three pairs of past days agree on both: 31 and 35 lunches, 40 and 40, 22 and 28. What is the smallest average miss, in lunches, that any model with these two facts could have had on the six days? A colleague's model reached 0.5 on them. What do you ask?
7. In 1,000 appointments, 100 were missed. Of the missed ones, 40 were on a Monday; of the kept ones, 180 were. Work out the points for "Monday" and for "another day" on a card where three points double the odds. (Ignore the +1 and +2 in the code.)
8. A model for a library is guessed to save 30,000 a year (believable range 5,000 to 35,000) and to cost 18,000 (range 12,000 to 45,000). Work out the net from the likeliest values and from the averages. What would you do next?
9. A sightseeing boat has 12 seats, and each booked guest stays away with a chance of 10%. An empty seat loses one fare. Turning away a thirteenth guest who has booked costs about three fares in refunds and bad feeling. Should the company book a thirteenth? At what price of turning someone away does the answer change?
10. A market trader can bring a rack of umbrellas for 8. On a wet day it earns 30 before that cost, on a dry day nothing. She knows only the chance of rain. For which chance is a perfect forecast worth the most to her, and how much? What is it worth in a month when it rains on 5% of days?
11. The bus company's rule book has 40 rules for 25 situations. Write `tidy(rules)`, which gives exactly the same signs with fewer rules. How many are left, and how many pairs still argue?
12. A ski resort predicts tomorrow's visitors at 22:00, for the canteen's order. The error is 6%. The wholesaler's deadline is 15:00. What do you propose, and what would you measure before deciding whether it is good enough?
13. A gym tries a free coaching session, which costs 15. A member who stays the quarter is worth 90. In a trial with 100 members in each group, new members stayed at 50% without a session and 70% with one; regulars at 85% and 90%; members who had not come for a month at 20% and 22%. Who should be offered a session? How sure are you?
14. The clinic wants to call half of its 25 listed patients, chosen by chance, and to be certain that the called and the uncalled half are equally risky. Tossing a coin for each patient can go wrong on a single day. Write `split_in_pairs(ranked, rng)`, which takes the list in order of risk and returns two halves that are alike.

## Worked answers

**1.** One good version: *When a member has not visited for 10 days, we predict whether they will cancel within the next 30 days, so that a coach can invite them to a free session.* It raises the right next questions. The invitation is an action whose effect should be measured, as with the voucher, so invite a random half of the members picked. And inviting everyone who has been away for 10 days is the rule to beat.

**2.** "Matches" or "messages sent" are easy to count. A model trained on them favours profiles that attract many quick messages and keeps people swiping. A dating app arguably succeeds when two people meet and stop using it, so a closer target is conversations where both sides write several messages, with the rate of reported messages as a guard measure.

**3.** With a discount of 60, the renewal price is 180. Sure thing: $0.92 \times 180 - 0.90 \times 240 = -50.4$. Persuadable: $0.60 \times 180 - 0.30 \times 240 = 36$. Lost cause: $0.07 \times 180 - 0.05 \times 240 = 0.6$. Do not disturb: $0.50 \times 180 - 0.70 \times 240 = -78$. A voucher to a persuadable stops paying when $0.60 \times (240 - d) = 0.30 \times 240$, which gives $d = 120$. For a lost cause it is about 68.57, so at 60 they are barely worth a stamp.

**4.** Baking 3 too many loses $3 \times 1.20 = 3.60$ a day. Baking 2 too few loses $2 \times 2.80 = 5.60$ a day. The first plan has the larger average error, 3 loaves against 2, and loses less money.

**5.** (a) A rule: the policy is the definition. (b) Learning: the sound of a failing bearing is hard to describe, and recordings of fans that later failed provide labels. (c) Optimisation: the goal and limits are known, and the hard part is searching. (d) Learning, as a forecast, with "tickets sold so far times the usual ratio of final to early sales" as the rule to beat.

**6.** A model must give both days of a pair the same number. Whatever it says between 31 and 35, the two misses add up to 4, and outside that range to more. The pairs cost at least 4, 0 and 6, so 10 over six days, an average of 1.67. A result of 0.5 is impossible with these facts. Ask what else the model saw. A likely answer is that the six days were in its training data, or that it was given something recorded after lunch, such as the bread order for the evening.

**7.** Monday is 40% of missed appointments and 20% of kept ones. That doubles the odds: $3 \log_2 2 = 3$ points. Another day is 60% against 80%, so $3 \log_2 0.75 = -1.2$, which rounds to −1. The difference of 4 points between the two is what matters; adding the same number to both would change no ranking.

**8.** Likeliest: $30{,}000 - 18{,}000 = 12{,}000$. Averages: the saving is $(5{,}000 + 30{,}000 + 35{,}000)/3 \approx 23{,}300$ and the cost $(12{,}000 + 18{,}000 + 45{,}000)/3 = 25{,}000$, so the average net is about −1,700. The decision is close to the edge, and that makes information valuable. Both ranges are long on the bad side. Find the cheapest way to narrow either: a quote would settle most of the cost, and for the saving, ask what would have to be true for it to be only 5,000, and check that first.

**9.** All twelve come with a chance of $0.9^{12} = 0.28$. With a thirteenth booking the company gains a fare with a chance of 0.72 and pays three with a chance of 0.28: $0.72 - 0.85 = -0.13$ of a fare. No. The answer changes at $0.718 / 0.282 \approx 2.5$ fares. If guests can be moved to the next sailing for the price of an ice cream, book thirteen. (To be exact, the thirteenth guest may stay away too, which makes the extra booking slightly less attractive and slightly less risky.)

**10.** Without a forecast, she brings the rack when $30p > 8$, so above a chance of 0.27. With a perfect one she earns $30 - 8 = 22$ on wet days only, $22p$ on average. The forecast is worth $22p - \max(0,\ 30p - 8)$, which is largest where she is undecided, at $p = 8/30$: about 5.9 a day. At 5% it is worth 1.1 a day, because she would leave the rack at home anyway and lose little. Forecasts are worth most to people in doubt.

**11.** Add up the minutes of rules with the same conditions, and leave out those that come to nothing.

### Python
```python
def tidy(rules):
    """The same predictions from fewer rules: one for each situation, none that add 0."""
    totals = {}
    for when, minutes in rules:
        totals[when] = totals.get(when, 0) + minutes
    return [(when, minutes) for when, minutes in totals.items() if minutes]
```

Forty rules become 23, and the arguing pairs fall from 49 to 6, with the same typical miss of 1.41. The book is easier to read and no better at its job. Tidying is worth an hour, and it is not an answer to the first test.

**12.** The prediction is seven hours late for its only use. Propose a version at 14:30, using what is known by then: tickets sold in advance, the forecast for tomorrow, today's visitors up to noon. Measure its error in the canteen's terms, meals thrown away and people who found the kitchen closed, and compare it with what the cook orders today. It will be worse than 6%, perhaps 10%. The right comparison is with the cook's guess at 15:00 and not with the model at 22:00. It may also be possible to split the order: the fresh part by 15:00, and the frozen part, which has no deadline, from the later figure.

**13.** Gains: new members $0.20 \times 90 - 15 = 3$; regulars $0.05 \times 90 - 15 = -10.5$; absent members $0.02 \times 90 - 15 = -13.2$. Only new members, and only just. The session pays if it keeps at least $15/90 = 16.7$ in every 100, and the trial says 20, give or take 13 with 100 members in each group. So the true gain could be anything from a loss of 9 to a profit of 15 per session. Offer it to new members, toss a coin for half of them for another quarter, and decide then. Dropping the other two kinds is much safer, since their estimates would have to be wrong by a lot more.

**14.** Take the list two at a time and toss a coin within each pair. Neighbours on the list have nearly the same risk, so whatever the coin does, the halves are alike.

### Python
```python
def split_in_pairs(ranked, rng):
    """Two halves of a ranked list, one of each neighbouring pair in each, by chance."""
    first, second = [], []
    for i in range(0, len(ranked), 2):
        pair = list(ranked[i:i + 2])
        rng.shuffle(pair)
        for half, item in zip((first, second) if rng.random() < 0.5 else (second, first), pair):
            half.append(item)
    return first, second
```

With 25 names there is one left over, and the second coin decides which half gets it; otherwise the called half would always be the larger one. Keep the pairs in the log. Comparing within them makes the month's result a little more precise, for the reason given in Chapter 5: two similar patients on the same day differ in less than two strangers do.

## Summary

Ask first whether a model is needed at all, and for which piece of the wish. The pattern must be hard to write down, there must be enough past examples with known answers from a world like today's, and the cost of mistakes must suit the trust you give the model. Rules that argue with one another while the error stands still are the sign of a pattern too rich for rules. Forms, queries, formulas, searches and simulations each answer some requests better than a model would.

Frame the work as one sentence that ends in an action, and let the action fix the moment, the lead time and the cost of each error. Decide whether you are predicting an outcome or the effect of an action; the second needs a random trial, which has a price of its own. Define the target exactly, keep "unknown" apart from "no", fill in five rows by hand, and read labels with the people who enter them. Pair every proxy with a guard measure, because pressure bends a measure that looked sound in the pilot.

Improve the rule before you compare anything with it. Find the ceiling: past days that agree on every fact show what no model can predict, and for rare events even perfect odds miss many. Put three numbers on each guess and decide on the average, since plans have more room to go wrong than right. A prediction is worth most where the decision is in doubt.

Then build the least that does the job. A points card on a few facts can reach the ceiling from a few hundred rare cases, and be run like a rule. Look along the whole chain for the link with the most room. Ask the people who act and the people it is about, check what the law says about the purpose, write one page with a reason to stop, and look at it again in a year.
