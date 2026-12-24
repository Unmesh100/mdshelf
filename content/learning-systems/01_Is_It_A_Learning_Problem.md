# 01. Is It a Learning Problem?

The best machine learning project is sometimes a rule that takes an afternoon to write. Before collecting any data, find out whether a model is needed, and what it would change if it worked.

This chapter covers the work that happens before any data is touched: testing whether a problem suits learning at all, turning a vague wish into a prediction that someone acts on, defining the thing you predict, and judging whether a model would be worth its cost. These decisions are cheap to change on the first day and expensive once a model is in production. In an interview, they are also where many candidates lose the room, by drawing a neural network before anyone has said what it is for.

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

On the first, count the rare outcome, not the rows. A chain of hairdressers with 40,000 past bookings and a no-show rate of 3% has 1,200 no-shows to learn from, which is enough for a simple model with a dozen facts. A payments company with ten million transactions and one fraud in 20,000 has only 500 frauds, fewer than it sounds once you split them by kind. As a rough habit, a few hundred examples of the rare outcome let a simple model find the strong signals, and several thousand let a flexible model find the weaker ones.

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

![Three questions in a column, each with a no branch to a different answer.](01-three-tests.svg)
<p align="center">Figure 1: The three tests, asked in order. Each "no" leads to a different kind of solution, not to a dead end.</p>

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

### Predicting an outcome, or the effect of an action?

Go back to the voucher, because this mistake is common and expensive. A theatre sells season tickets for 240. Each spring, it can send a renewal voucher worth 40 to some of its subscribers. The obvious plan is to predict who is most likely to lapse and send the voucher to them.

Every subscriber falls into one of four groups, depending on what they would do with and without a voucher. Figure 2 shows them.

![A two-by-two grid of subscribers: persuadable, sure thing, lost cause and do not disturb.](01-voucher-groups.svg)
<p align="center">Figure 2: Four kinds of subscriber. Only one of them is worth a voucher, and a model of who will leave cannot tell them apart.</p>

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

Now suppose the theatre has 1,000 subscribers: 500 sure things, 200 persuadables, 200 lost causes and 100 who should not be disturbed. It can afford 300 vouchers.

| Plan | Who gets a voucher | Expected gain |
| --- | --- | --- |
| By risk: `score = 1 - stay_without` | 200 lost causes, then 100 persuadables | $200 \times 2 + 100 \times 48 = 5{,}200$ |
| By effect: `score = voucher_gain(...)` | 200 persuadables, then 100 lost causes | $200 \times 48 + 100 \times 2 = 9{,}800$ |
| Everyone, 1,000 vouchers | All four groups | $-16{,}000 + 9{,}600 + 400 - 6{,}800 = -12{,}800$ |

The risk model is not wrong. It found the people most likely to leave, exactly as asked. It answered the wrong question, and spent two thirds of the budget on people a voucher barely moves. Sending vouchers to everyone is worse than doing nothing, because the sure things are paid 40 to do what they would have done anyway.

The catch is that you never see both chances for the same person. To learn the effect, you need a randomised trial: send vouchers to a random half of a sample, keep the other half as a control, and learn how the difference between the halves depends on the kind of subscriber. That is a bigger project than a risk model, and sometimes a risk model is a fair first step. But the framing must say which one you want, because they need different data.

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

### The entity, the moment and the horizon

Every prediction is about one thing, called the *entity*, made at one *moment*, about one window of the future, called the *horizon*. Write all three down.

For the theatre, the entity is one season ticket. The moment is 60 days before it expires, which leaves time to post a voucher and for the subscriber to act on it. The horizon ends 14 days after expiry, when unrenewed seats go on general sale. Figure 3 shows the timeline.

![A timeline from the feature window to the prediction, the voucher, expiry, and the seat release 14 days later.](01-renewal-timeline.svg)
<p align="center">Figure 3: One prediction for one season ticket. Facts from before the moment can be used; the answer is only known when the seat is released.</p>

Two rules follow directly from the picture. Everything before the moment can become a feature, and nothing after it can. And the answer is only known when the horizon ends, so the newest rows in any dataset have no answer yet. Chapter 3, Features Without Leaks, turns the first rule into code. Chapter 2 deals with rows whose answer has not arrived.

### A framing card

It helps to collect the whole framing on one card that the team agrees on before work begins.

| Field | The question it answers | For the theatre |
| --- | --- | --- |
| Decision | What will someone do differently? | Send a renewal voucher, or not |
| Entity | One prediction about what? | One season ticket |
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

Look for a label further downstream, such as how a hire performed after a year, though it exists only for people who were chosen, a problem Chapter 2 discusses. Check the model's errors for each group of people that matters. And if a label can only reflect past choices, say so in the framing and keep a person responsible for the decision.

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

The yearly cost is a rough figure for a share of an engineer's time, servers and the upkeep described at the start of this chapter. Your numbers will differ; the shape of the argument will not. For one shop or thirty, the per-weekday rule is the right answer, and it took a few lines of code. For six hundred, a model pays for itself many times over.

Add two more questions to the estimate. Can the model fail in ways the rule cannot, such as baking nothing because a feature went missing? And what else could the same effort buy? Sometimes the best investment is a better rule, a cleaner process, or simply asking the customer: a cooking app that wants to know whether someone is vegetarian can ask on the first screen instead of inferring it from a month of clicks.

## Begin without a model

Launch with a simple rule. It gives you a working product, a flow of real data and a number to beat. Many teams find that the rule is good enough.

A first rule earns its keep in four ways. It puts something in front of real people, which reveals framing problems no meeting would. It starts recording inputs and outcomes exactly as the live system sees them. It sets a baseline any model must clearly beat. And it becomes the fallback when the model fails, as every model eventually does.

Good first rules are often embarrassingly plain:

| Problem | A strong first rule |
| --- | --- |
| Loaves to bake | The usual amount for this weekday, from the last four weeks |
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

**Costs and baseline.** A missed appointment wastes 15 minutes of a doctor, far more than a needless call, so the job is to put as many of tomorrow's 8 missed appointments as possible into the 25 calls. The rule to beat: call everyone who missed an appointment in the past year. Suppose that list holds about 4 of the 8 on a typical day.

**Success at three levels.** For the model: how many of tomorrow's missed appointments were in the top 25. For the product: empty slots per day, and slots refilled. For the practice: doctors' hours used. The guard measures are complaints about calls and the share of calls made to each age group and neighbourhood.

**Fairness.** People miss appointments because of shift work, caring duties or the cost of travel. The prediction must only lead to *helpful* actions, such as a reminder, an easier time or travel information, and never to refused or deprioritised appointments, which would punish the patients who already find it hardest to attend.

**Worth it?** If a model lifts the list from 4 to 6 of the 8, and a call turns a third of those into refilled slots, the gain over the rule is about two thirds of a slot a day, or 10 minutes of a doctor. The decision: launch the rule with half-and-half calling, collect a month of results, then decide whether that gain justifies the work.

## Common mistakes

**Starting from the data instead of the decision.** "We have three years of click logs, what can we predict?" produces models nobody uses.

**Predicting what is easy to label.** Clicks, call length and past hires each need a guard measure before they become targets.

**Ignoring the action's effect.** Ranking by risk when the action changes the outcome spends money on people the action cannot move.

**Skipping the baseline.** Without a rule to beat, nobody can say whether the model is worth its cost, and there is no fallback when it breaks.

## In an interview

Spend the first few minutes on framing, and say so. Ask, in order: what decision this supports and who makes it; when the prediction is needed; what exactly the target is and how it is recorded; what each mistake costs; what the simplest working rule is; and how success is measured, offline and online. Write the one-sentence framing on the board, then talk about data and models. Expect follow-ups like these.

**"Why not start with a model straight away?"** A rule gives a working product, real data from the live system and a baseline in days rather than weeks, and it becomes the fallback. If a model later beats it clearly, the rule cost almost nothing; if not, it saved months.

**"The product manager wants 95% accuracy. What do you say?"** I would ask what the base rate is. If 95% of appointments are kept, a model that always says "kept" is 95% accurate and useless. I would restate the goal in the decision's terms: with 25 calls a day, how many of the missed appointments must the list contain to be worth the calls?

**"How do you decide whether machine learning is worth it?"** Estimate the ceiling: the cost of the best simple rule minus the cost of a perfect answer, times the volume. Take a realistic share of it, because noise limits every model, and compare that with the yearly cost of building and running a model.

**"Your labels take six months to arrive. What do you do?"** Look for an earlier signal and check, on older data where both are known, how well it agrees with the slow label. Train on older groups whose labels have matured. Meanwhile, watch the inputs and the predictions, which move long before the labels do.

**"Your new model scores better offline, but the business number did not move. Why?"** The target may be a proxy that does not drive the business number. The people who act may ignore the predictions. The improvement may sit in cases where the action changes nothing, such as lost causes. The old rule may already have captured most of the value. Or the experiment may be too small to see the change.

**"When would you choose a rule even though a model is more accurate?"** When each decision must be explained exactly, for example by law; when the gain is smaller than the running cost; when there are too few decisions to justify the upkeep; or when people would game a hidden model but accept a published rule.

## Try it

1. A gym wants to "use AI to improve attendance". Write the one-sentence version.
2. For a dating app, name a target that is easy to measure and describe how it could mislead.
3. The theatre considers raising the voucher to 60. Work out the gain from one voucher for each of the four groups, and the discount at which a voucher to a persuadable stops paying.
4. One bakery plan always bakes 3 loaves more than demand. Another always bakes 2 fewer. Using the costs in this chapter, which loses less money each day, and which has the smaller average error?
5. For each problem, say whether it is a rule, a lookup, a query, optimisation or learning: (a) refunding a fare when a train is more than 30 minutes late; (b) spotting worn bearings in a factory fan from its sound; (c) assigning 40 teachers to classrooms and periods; (d) estimating how many people will attend an outdoor concert, given ticket sales so far and the weather forecast.

## Worked answers

**1.** One good version: *When a member has not visited for 10 days, we predict whether they will cancel within the next 30 days, so that a coach can invite them to a free session.* It raises the right next questions. The invitation is an action whose effect should be measured, as with the voucher, so invite a random half of the members picked. And inviting everyone who has been away for 10 days is the rule to beat.

**2.** "Matches" or "messages sent" are easy to count. A model trained on them favours profiles that attract many quick messages and keeps people swiping. A dating app arguably succeeds when two people meet and stop using it, so a closer target is conversations where both sides write several messages, with the rate of reported messages as a guard measure.

**3.** With a discount of 60, the renewal price is 180. Sure thing: $0.92 \times 180 - 0.90 \times 240 = -50.4$. Persuadable: $0.60 \times 180 - 0.30 \times 240 = 36$. Lost cause: $0.07 \times 180 - 0.05 \times 240 = 0.6$. Do not disturb: $0.50 \times 180 - 0.70 \times 240 = -78$. A voucher to a persuadable stops paying when $0.60 \times (240 - d) = 0.30 \times 240$, which gives $d = 120$. For a lost cause it is about 68.57, so at 60 they are barely worth a stamp.

**4.** Baking 3 too many loses $3 \times 1.20 = 3.60$ a day. Baking 2 too few loses $2 \times 2.80 = 5.60$ a day. The first plan has the larger average error, 3 loaves against 2, and loses less money.

**5.** (a) A rule: the policy is the definition. (b) Learning: the sound of a failing bearing is hard to describe, and recordings of fans that later failed provide labels. (c) Optimisation: the goal and limits are known, and the hard part is searching. (d) Learning, as a forecast, with "tickets sold so far times the usual ratio of final to early sales" as the rule to beat.

## Summary

Ask first whether a model is needed at all. The pattern must be hard to write down, there must be enough past examples with known answers from a world like today's, and the cost of mistakes must suit the trust you give the model. Frame the work as one sentence that ends in an action, and let the action fix the moment, the lead time and the cost of each error. Decide whether you are predicting an outcome or the effect of an action. Define the target exactly, keep "unknown" apart from "no", and pair every proxy with a guard measure. Judge success in the units of the decision, estimate the ceiling before you build, and launch the simplest rule that works.
