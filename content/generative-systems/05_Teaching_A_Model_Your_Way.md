# 05. Teaching a Model Your Way

Fine-tuning means training an existing model a little more on your own examples. It is powerful, and it is suggested far more often than it is needed.

Chapter 1, One Token at a Time, described how a model is made in stages: pre-training on huge amounts of text for knowledge, then instruction tuning and preference tuning for manners. Fine-tuning is one more small stage of the same kind, run by you, on a few hundred or a few thousand examples of exactly the behaviour you want. It changes the model's numbers, so the change is permanent, applies to every request, and needs no space in the prompt. That is its strength and its cost.

The running example is the repairs desk of a housing association that looks after about 9,000 homes. Tenants write by web form, email and text message, around 400 messages a day once the chasers and follow-ups are counted. For each one, a member of staff decides the *trade* (plumbing, electrical, heating, joinery, roofing, or damp and mould) and the *priority* (emergency, attended within 24 hours; urgent, within 5 working days; routine, within 28 days), and writes a short reply in the association's house style: plain, warm, specific, and never promising a date the schedulers have not set. Today a large model with a long prompt drafts all three, and staff check them. The association asks whether a small model trained on its own past decisions would be cheaper, faster and more consistent.

The association is invented, and so is every figure given for it. The two toy models in this chapter are different: they are real programs, printed here in full, and every number quoted for them came out of a run.

## How to read this chapter

The chapter follows the order in which the decisions arrive. First, whether to train at all, and whether it pays. Then the examples: agreement, auditing, choosing, and what one example looks like to the model. Then training itself, on a toy small enough to watch: what a step does, how large the steps should be, how many examples are enough. After that come low-rank adapters, learning from preferences, learning from marks given by code, and learning from a larger model. The last third is about living with the result: testing it, keeping rules outside it, finding out what it can repeat, retraining it, and reading a training run that has gone wrong. Three case studies, four failure stories, a filled-in model card and the interview material close the chapter.

On a first reading, take the sections up to "How many examples?", then "Did it work?" and the first of the three organisations. Adapters, preferences and distillation can each be read alone when you need them. If you have a training run in front of you that is misbehaving, go straight to "Reading a training run". On the night before an interview, read "Try the cheaper things first", the mock interview and the questions.

You need Python and nothing else: the toys use only the standard library, and all the listings together run in a few seconds.

## What fine-tuning changes

Training adjusts the model's numbers so that your examples' answers become more likely. Whatever is consistent across the examples is what the model learns, and it learns some things far better than others.

| Fine-tuning teaches well | Fine-tuning teaches badly |
| --- | --- |
| A format: always this JSON, these fields, this order | Facts that change: prices, rules, names of staff |
| A tone and length: the house style | Facts it must cite: it cannot say where it learnt them |
| A narrow judgement that is hard to put into words | Rare facts seen in only a few examples |
| When to refuse or ask a question | Anything you may need to delete later |
| Doing one task well with a much smaller model | Many unrelated tasks at once |

Chapter 3, Answers From Documents, explains why retrieval is the right home for facts. The repairs desk does not want the model to *know* the association's repair policy. It wants the model to *behave* like its best triage officer: read a rambling message about a "bit of a drip" and notice that the drip is above a light fitting.

### Why facts go in badly

Suppose the office used to open at nine and now opens at half past eight. Among 1,500 past replies, 70 say nine. You correct them and train. The model now leans towards half past eight in sentences that look like those 70, and still carries whatever it picked up elsewhere about offices opening at nine. Nothing was replaced. There is no cell in which the old hour was stored, so there is nothing to overwrite, date or audit. When the hours change again, a line in a document takes a minute; the model takes another training run, and you still cannot prove that the old hour is gone.

There is also a published reason for caution. Gekhman and colleagues (2024) fine-tuned a model on question-and-answer pairs, sorted by whether the model already knew each answer. New facts were learnt more slowly than known ones, and as the model did finally learn them, its tendency to give wrong answers to *other* questions grew roughly in proportion. Their reading is that such training teaches the model that asserting things it does not know is what is wanted. Stopping early helped, because the unknown facts had mostly not been absorbed yet.

That has a practical consequence for the repairs desk, whose officers write from knowledge the model does not have. "The stopcock in Alder Court is behind the bin store" is a perfect reply from an officer and a bad training example. Either put the fact in the input, so that the model learns to *use* it, or take the sentence out.

The price of the project is real too. You need a set of examples you trust, a training run, an evaluation before every release, a plan for retraining when a better base model appears, and someone who owns all of it. A prompt change takes an afternoon; a fine-tuned model is a small product of its own.

## Try the cheaper things first

| Problem | Try first | Fine-tune when |
| --- | --- | --- |
| It does not know our facts | Give it documents to read (Chapter 3) | Almost never for this |
| It ignores the format | A clearer prompt, examples, a forced schema (Chapter 2) | The schema is complex and prompts still fail often |
| It is inconsistent in tone | A few good examples in the prompt | The style needs dozens of examples to pin down |
| It is good but too slow or expensive | A smaller model with a good prompt | Fine-tune a smaller model to match the large one |
| It needs judgement that is hard to describe | Write down the rules you can; add examples | You have hundreds of examples of the judgement |

![Five rising steps: a clearer prompt, examples in the prompt, documents to read, fine-tuning a small model and fine-tuning a large model, with the effort for each written underneath](05-options-ladder.svg)
<p align="center">Figure 1: Climb only as far as the problem requires</p>

Each rung costs more than the one below, in money, time and upkeep, so start at the bottom and climb only when you have measured that the rung below is not enough. Measuring needs a test set, and the test set is the same whichever rung you end on. Build it first: a hundred real inputs with agreed answers will settle more arguments than any amount of discussion about methods.

### Ten requests, sorted

These ten requests are invented, but each is a type that arrives sooner or later. Cover the verdicts and try to give your own.

**A cheese co-operative wants its assistant to know this week's prices.** Look them up and put them in the prompt. The prices will be wrong by Friday if they are in the weights.

**A transcription bureau finds that one date in thirty is written "14/03" and not "14 March".** Fix it after the model, with ten lines of code that recognise both forms. The pattern is exact, so code will be right every time, and training would only make the error rarer.

**A radio station writes pronunciation notes in its own respelling, with 1,900 past notes.** The notation has some forty conventions that nobody ever wrote down, and twelve examples in the prompt still leave a third of the notes wrong. This is a good candidate: a narrow skill, plenty of trusted examples, stable for years.

**A tree surgeon's quotation letters sound too formal.** Three letters she likes, pasted into the prompt. Try that before lunch.

**A pet insurer sorts 40,000 claims a month into 240 codes, with 90,000 past decisions on file.** Training is right, but a language model may be the wrong thing to train. A plain text classifier, as in Learning Systems, Chapter 9, Sorting Support Messages, costs almost nothing to run and gives usable probabilities. Compare the two before buying the larger one.

**A regional parliament wants drafts in a language the model writes poorly.** Two hundred examples will not teach a language. This needs a base model that already has some of it, or continued pre-training on millions of words, which is a different and larger project. One of the case studies later in the chapter goes through it.

**A model railway shop wants its assistant to stop talking about a rival's stock.** Say so in the instructions, and check the output for the rival's name. Training for one prohibition is a very heavy hammer, and it gives no guarantee either.

**A hotel laundry wants to turn spoken notes into records on a handheld in a basement with no signal.** The model must be small enough for the device, and small models follow long prompts badly. Have a large model label many real notes and train the small one on them. Here the training is what makes the product possible.

**A hospice wants condolence letters in its own warm style, and has 45 past letters.** Forty-five very private letters are a poor training set and a good shelf of examples. Pick four, with the families' names removed, use them in the prompt, and have a person sign every letter.

**A customs broker's assistant is right 96 times in 100, and a director wants "our own AI".** Ask what the four failures cost. If they cost little, there is nothing to fix. If they cost a lot, read them: a set of failures with one cause usually has a cheaper cure than training.

Three of the ten needed training of some kind. In each, the input stays the same for years, the examples already exist, and the prompt has been tried and measured.

## Does it pay?

For the repairs desk, the current prompt carries thirty worked examples and runs to about 8,000 tokens; the reply is about 250. A fine-tuned small model needs only the short instructions, 600 tokens, because the examples are now inside it. The prices below are illustrative, per million tokens, and the shape of the result matters more than the exact figures.

```python
def monthly_cost(requests, tokens_in, tokens_out, price_in, price_out):
    """Cost of a month's requests, with prices per million tokens."""
    return requests * (tokens_in * price_in + tokens_out * price_out) / 1_000_000

def months_to_repay(project_cost, old_monthly, new_monthly):
    """Months of savings needed to pay for the project; None if it never pays."""
    saving = old_monthly - new_monthly
    return project_cost / saving if saving > 0 else None
```

| | Large model, long prompt | Fine-tuned small model |
| --- | --- | --- |
| Tokens in / out per report | 8,000 / 250 | 600 / 250 |
| Price in / out per million (illustrative) | £2.40 / £9.60 | £0.30 / £1.20 |
| Cost per report | £0.0216 | £0.00048 |
| 12,000 reports a month | £259.20 | £5.76 |

The small model is 45 times cheaper per report, and that sounds decisive until you add the project. Say collecting and checking 1,500 examples, building the evaluation and running the training cost £9,000 of staff time. The saving is £253.44 a month, so `months_to_repay` gives about 35.5 months. At 600,000 reports a month, for a contact centre serving many landlords, the same project pays for itself in under a month.

### The bill after the first bill

That sum is still too kind, because it treats the model as finished on the day it is released. A trained model needs a little attention every month (reading the cases staff corrected, checking the alarms) and a new training run when the work or the base model changes. Put both in the ledger.

```python
def running_balance(project_cost, monthly_saving, monthly_care, retrain_cost, every, months):
    """Money ahead or behind at the end of each month. The model is retrained every `every`
    months; 0 means never."""
    balance, history = -project_cost, []
    for month in range(1, months + 1):
        balance += monthly_saving - monthly_care
        if every and month % every == 0:
            balance -= retrain_cost
        history.append(balance)
    return history

def volume_to_break_even(project_cost, monthly_care, retrain_cost, every, months, saving_each):
    """Requests a month at which the project has just paid for itself after `months` months."""
    if saving_each <= 0 or months < 1:
        raise ValueError("a request must be cheaper than before, over at least one month")
    spent = project_cost + monthly_care * months + (retrain_cost * (months // every) if every else 0)
    return spent / months / saving_each
```

Suppose the attention costs £120 a month and the yearly retraining £2,000, again illustrative. At 12,000 reports a month the saving of £253.44 has to cover £120 of care and, on average, £166.67 of retraining. It does not. The balance starts at −£9,000 and stands at −£10,196 after three years. The project that "pays back in 35 months" never pays back at all.

How much traffic would it need? Each report saves £0.02112, and `volume_to_break_even(9000, 120, 2000, 12, 36, 0.02112)` gives 25,410 reports a month for a three-year break-even. At 60,000 a month the project is ahead by the eighth month.

![Three lines over 36 months, starting at minus 9,000 pounds: at 12,000 reports a month the balance drifts slightly down, at 25,410 it climbs with a step down each year and ends at zero, and at 60,000 it crosses zero in month eight and leaves the top of the chart](05-ledger.svg)
<p align="center">Figure 2: The same project at three volumes, with care and yearly retraining counted (illustrative prices)</p>

There is a further twist. If the association hosts the small model on its own server, for privacy, it pays for the server whether it is busy or not, say £1,100 a month (again illustrative). At 12,000 reports that is more than the large model's whole bill.

There is a cheaper rival as well. A prompt of thirty worked examples is mostly the same text every time, and Chapter 8, Fast Enough and Affordable, shows how repeated prompt prefixes can be stored and charged at a lower rate. If that takes three quarters off the input cost, the large model's bill falls to about £86 a month, and the ceiling on what training could ever save falls with it. Run that comparison before the project and not after it.

So cost alone does not justify fine-tuning here. Speed might: the small model answers in under a second rather than four. Consistency might, and so might keeping tenants' messages in-house. Decide which reason you are buying, write it at the top of the plan, and measure that. The association wrote "consistency between officers, and replies that need less editing". Everything it measured later follows from that sentence.

## Framing the task

Each report becomes one output with three parts:

```json
{"trade": "plumbing", "priority": "emergency",
 "reply": "Thank you for telling us about the water coming through your kitchen ceiling. Please turn off the light at the switch and do not use it. Our emergency plumber will contact you within 4 hours."}
```

The "4 hours" is a standing commitment that appears in the instructions, so the model may repeat it. A visit time would not be.

The mistakes do not cost the same. Calling a routine job urgent wastes a van visit. Calling an emergency routine can mean a tenant without heating in January or an electrical fault left live for a month. So the headline numbers are *emergency recall*, the share of true emergencies the model marks as emergencies, and overall priority accuracy, with trade accuracy and a reply score from a short checklist alongside. In use, the numbers to watch are how often staff change the model's priority, how long triage takes, and complaints about missed emergencies. Learning Systems, Chapter 5, Measuring What Matters, goes deeper into choosing metrics when errors cost different amounts.

One question about the framing is worth asking now, because the answer changes what you label. Should the model give the priority at all? The priority follows from the association's rules, and rules change by a vote at a meeting. The signs in the message (water, a light fitting, a baby in the house) do not. The association began by training on priorities, because three years of them were on file. The section "Keep the rule outside the model" shows what that cost when the rules changed.

## Do your experts agree?

A few hundred excellent examples usually beat ten thousand careless ones. The researchers behind LIMA (Zhou and colleagues, 2023) trained a large model on only 1,000 carefully chosen prompts and answers, and found that adding more of the same kind helped less than adding variety and quality. The model copies everything, including typing mistakes and habits you did not notice.

The association has three years of past reports, each with the trade and priority staff finally chose and the reply they sent. That is the raw material, not the training set. The first check is whether the labels agree with each other. If two experienced staff would label the same report differently, the model cannot learn a consistent rule, and you cannot expect it to agree with staff more often than staff agree with each other.

Measure it: give the same 200 reports to two people and compare. Raw agreement flatters, because with 65% of reports routine, two people who both said "routine" to everything would agree often. *Cohen's kappa* corrects for the agreement that chance alone would give.

```python
from collections import Counter

def cohen_kappa(first, second):
    """Agreement between two labellers beyond chance: 1 is perfect, 0 is no better than chance."""
    if len(first) != len(second) or not first:
        raise ValueError("need two equally long, non-empty lists of labels")
    n = len(first)
    observed = sum(a == b for a, b in zip(first, second)) / n
    count_a, count_b = Counter(first), Counter(second)
    expected = sum(count_a[label] * count_b[label] for label in count_a) / (n * n)
    if expected == 1:
        return 1.0  # both used one label throughout; there was nothing to disagree about
    return (observed - expected) / (1 - expected)
```

`observed` is the share of reports where the two labels match. `expected` is the share they would match by luck if each person kept their own mix of labels but assigned them at random: for every label, the chance that both picked it, added up. Kappa is how much of the possible improvement over luck was actually achieved.

Here are two officers' priorities for the same 200 reports, with invented counts:

| | Officer B: emergency | B: urgent | B: routine | Officer A's total |
| --- | --- | --- | --- | --- |
| **Officer A: emergency** | 10 | 3 | 1 | 14 |
| **A: urgent** | 4 | 38 | 14 | 56 |
| **A: routine** | 0 | 12 | 118 | 130 |
| **B's total** | 14 | 53 | 133 | 200 |

They agree on $10 + 38 + 118 = 166$ reports, 0.83. By chance they would agree on $(14 \times 14 + 56 \times 53 + 130 \times 133) / 200^2 = 20{,}454 / 40{,}000 = 0.511$. Kappa is $(0.83 - 0.511) / (1 - 0.511) = 0.65$: substantial, but far from perfect. The table says where the trouble is: 26 of the 34 disagreements are between urgent and routine.

Before training anything, the association put the two officers and a senior colleague in a room with the 34 reports for two hours. Most of the disagreements turned out to have four causes, and each became a line in a one-page guide:

| What split them | The line in the guide |
| --- | --- |
| A tap that drips | Routine. Urgent if it cannot be turned off at the tap |
| Water near anything electrical | Always an emergency, however small the drip |
| "It's been like this for months" | The age of a fault does not lower its priority |
| Damp with a baby or a chest condition in the home | Go up one level |

The third line is the kind of thing nobody discovers without such a meeting. One officer had been reading "for months" as proof that the tenant could wait; the other, as proof that the association had already failed once. The officers relabelled the disagreements, then each labelled a fresh 200, and kappa rose to 0.81 (invented, like the rest). Learning Systems, Chapter 2, Data and Labels, has more on running such sessions and on what kappa does with rare labels.

Agreement has a ceiling effect that is worth knowing before anyone promises a number. If officers agree on 88% of priorities after the guide, a model scored against one officer cannot be shown to be better than about that, even if it is. When the InstructGPT team compared their labellers' choices between answers, they agreed about 73% of the time (Ouyang and colleagues, 2022), and that was with a trained, carefully selected group.

## What past answers teach by accident

Over three years, some staff wrote "we'll be round tomorrow" in replies, a promise only the schedulers can make. A model trained on those replies will learn to make it too. Check every example against the rules before it goes in.

Reports also contain names, phone numbers and sometimes health details ("my son is on oxygen at home"). Models can repeat what they were trained on, so remove personal details, using the methods in Chapter 9, Keeping People Safe, and keep the fact that matters ("a household member depends on electrical medical equipment") rather than the person.

```python
import json
import re

TRADES = {"plumbing", "electrical", "heating", "joinery", "roofing", "damp and mould"}
PRIORITIES = {"emergency", "urgent", "routine"}
PROMISE = re.compile(r"\b(tomorrow|today|tonight|monday|tuesday|wednesday|thursday|friday|"
                     r"saturday|sunday|\d{1,2}(st|nd|rd|th)|\d{1,2}/\d{1,2})\b", re.IGNORECASE)

def audit_example(answer):
    """Problems with one past answer before it may be used for training."""
    problems = []
    if answer.get("trade") not in TRADES:
        problems.append(f"unknown trade {answer.get('trade')!r}")
    if answer.get("priority") not in PRIORITIES:
        problems.append(f"unknown priority {answer.get('priority')!r}")
    reply = answer.get("reply", "")
    if not 10 <= len(reply.split()) <= 120:
        problems.append("reply should be 10 to 120 words")
    if found := PROMISE.search(reply):
        problems.append(f"reply promises a day or date: {found.group(0)!r}")
    return problems

def training_line(instructions, report, answer):
    """One example in the chat format that most fine-tuning services accept."""
    return json.dumps({"messages": [
        {"role": "system", "content": instructions},
        {"role": "user", "content": report},
        {"role": "assistant", "content": json.dumps(answer, ensure_ascii=False)},
    ]}, ensure_ascii=False)
```

`audit_example` turns the house rules into checks: a known trade and priority, a reply of sensible length, and no day or date, matched as whole words so that "Mondays" in "the bins go out on Mondays" is not flagged but "Monday" is. The date check is crude and also flags harmless replies such as "we received your report today". That is acceptable, because a flagged example goes to a person, who rewrites the reply or clears it; the report itself is still a useful case. In this example, about one past answer in nine was flagged, most for promised days.

`training_line` writes one example in the *chat format*: a list of messages with roles, exactly as the model will see them in use (Chapter 2, Prompts Are Interfaces). Use the same instructions in training as in production. A model trained with one system message and served with another has been taught for a situation it never meets.

### Five past replies on the table

Rules in code catch what you already thought of. The rest comes from reading. Here are five replies as they were sent (written for this chapter), and what the reviewer did with each. The habits are the lesson, so look for them before reading the right-hand column.

| As sent | What the reviewer decided |
| --- | --- |
| "Hi Mrs Adeyemi, no problem at all, Gary will pop round Thursday between 8 and 12." | A name, a colleague's name, a date and a time slot. Rewritten: "Thank you for letting us know. A joiner will call you to arrange a visit." |
| "As previously advised, tenants are responsible for lightbulbs." | Accurate, and cold. If kept, the model learns that this tone is allowed. Rewritten with the same fact |
| "Reported to contractor. Ref 448120." | An internal note pasted into the reply box. The report is good, the answer is useless. A new answer was written |
| "We are sorry to hear about the damp. Have you tried opening a window?" | Common in the archive, and it blames the tenant for what may be a building fault. All 61 replies like it were taken out, and the officers agreed a better paragraph |
| "An electrician is on the way. Please switch off the power at the main box and keep away from the socket." | Nearly right, and it was true when it was sent. The model cannot know that anyone is on the way. Changed to "will be sent within 24 hours" |

The last row shows a trap that no rule in `audit_example` will find. The officer could see the dispatch screen; the model sees only the message. Every sentence in a training answer that rests on something outside the input teaches the model to make such things up. A question to put to each example is: *could a stranger have written this answer from the input alone?*

The fourth row is a decision about people, made by people. The archive had a habit, the habit was unfair, and copying it faithfully would have made it permanent and universal. A model trained on past decisions is a proposal to keep making them.

### How much checking is enough?

Reading all 1,500 examples at two minutes each is 50 hours, and the association did it, because 50 hours is small beside a year of wrong replies. With 20,000 examples you would sample. If a random 300 contain no broken example, a handy rule says the true rate is probably below $3 / 300$, or 1%: three divided by the sample size is close to the 95% limit when you have seen none. In 20,000 examples, up to 200 could still be broken, which is fine for clumsy wording and not fine for leaked phone numbers. Sampling is for ordinary flaws; for rare and serious ones, search the whole set with patterns.

## Choosing what to train on

**Take real inputs, not invented ones.** Real reports are vague, misspelt and full of irrelevant detail, and the model must learn to cope with exactly that. Invented reports are tidy.

**Have someone with good judgement write or correct each answer.** The best officer's decisions, not the average officer's, are what you want copied.

**Cover the rare cases deliberately.** Only six or seven reports in a hundred are emergencies. In a random sample of 1,500, that is about 100 emergencies, spread across six trades, which leaves some kinds (a gas smell, sparking sockets, no water at all) with a handful of examples each. Add more of them on purpose, and include examples where the right answer is to ask a question ("Is the water coming through the ceiling near any lights or sockets?") or to refuse ("We cannot advise on a neighbour's boundary fence; please contact..."). An experiment further on puts a number on how much this helps.

**Remove near-duplicates.** One tenant who reports the same leak six times becomes six identical lessons. Normalise spacing and case, and keep one. There is a privacy reason too: Lee and colleagues (2021) found that models trained on de-duplicated text wrote out memorised passages about ten times less often.

**Set some aside for testing before you begin**, and split by *home*, not by report. If one home's three reports about the same mould are split between training and test, the test partly checks memory. Split by a stable hash of the home's reference, so the split never changes when new data arrives.

```python
import hashlib

def split_by_group(records, group_of, test_share=0.2, salt="repairs-2026"):
    """Split records so that each group, such as one home, lands wholly on one side."""
    train, test = [], []
    for record in records:
        digest = hashlib.sha256(f"{salt}:{group_of(record)}".encode()).digest()
        position = int.from_bytes(digest[:8], "big") / 2 ** 64
        (test if position < test_share else train).append(record)
    return train, test
```

Each home's reference is hashed to a number between 0 and 1, and everything from homes below `test_share` goes to the test set. The same home always lands on the same side, today and next year, and a report added later joins its home's side. Changing the salt gives a fresh, independent split, which is useful for checking that a result was not luck. Learning Systems, Chapter 3, Features Without Leaks, covers other ways that test data leaks into training.

The final set, then, had 1,500 examples: about 1,150 ordinary reports drawn at random, 180 added emergencies, 90 where the right reply asks a question, 50 polite refusals, and 30 messages that were not repair reports at all (thanks, complaints, a photograph of a cat). Those last thirty matter. A model that has only ever seen repair reports will find a repair in anything.

That mixture is not the natural one. With the added cases, about 255 of the 1,500 examples are emergencies, 17%, where real traffic has six or seven in a hundred. The model leaves training slightly too ready to say "emergency". On the repairs desk that is the direction in which you would rather err. Where it is not, keep the test set at the natural mix, measure the false alarms there, and correct for the difference. The test set must never be enriched silently: an accuracy measured on a set with three times the usual number of hard cases describes no month that will ever happen.

## What one example looks like to the model

The training file holds messages with roles. The model never sees a message or a role. It sees one long row of tokens, and a *chat template* turns the first into the second by adding special marker tokens that say who speaks next and where a turn ends. The template belongs to the model you start from: two models can use different markers even when one was built from the other, and the documentation of a widely used open library warns that the wrong markers make a chat model markedly worse.

The toy version below uses three markers. It also decides which tokens will be *graded*. The instructions and the report are there to be read, not learnt; grading them would teach the model to write like a tenant. So each token carries a flag, and only flagged tokens count.

```python
import random

SLOTS = {"thing": "tap boiler door window radiator gutter light lock".split(),
         "person": "plumber joiner roofer glazier".split(),
         "day": "tomorrow today monday friday".split()}

EVERYDAY = """we will send a {person} {day} .
the {person} will come {day} .
we are sorry about the {thing} .
please call the office {day} .
thank you for your letter .
the {thing} is broken .
the office is open {day} .
a {person} can look at the {thing} {day} .
we can not find your letter .
it will rain {day} .
please close the {thing} .
the bus will be late {day} .
your letter is in the office .
the {person} is late .
we will call you {day} .
she will look at your letter {day} .""".splitlines()

TENANTS = """hi the {thing} is brokn agen plz send sum1 {day}
the {thing} is well bad can sum1 come {day} thx
hello the {thing} wont work plz call me
is the {person} comin {day} or wot the {thing} is brokn""".splitlines()

HOUSE = """thank you for telling us about the {thing} . a {person} will call to arrange it .
we are sorry about the {thing} . a {person} will call to arrange it .
thank you for telling us about the {thing} . please ring us if it gets worse . a {person} will call to arrange it .""".splitlines()

def made_up_job(rng):
    """One word for every slot, so that a report and its reply speak of the same thing."""
    return {slot: rng.choice(options) for slot, options in SLOTS.items()}

def fill(pattern, job):
    """One sentence as a list of words, with each {slot} filled from the job."""
    return [job[word[1:-1]] if word[0] == "{" else word for word in pattern.split()]
```

```python
def lay_out(report, reply):
    """One example as the model reads it. Returns (tokens, which of them are graded)."""
    tokens = ["<tenant>", *report, "<desk>", *reply, "<end>"]
    first = len(report) + 2                       # everything after <desk>, and <end> itself
    return tokens, [place >= first for place in range(len(tokens))]

def show(tokens, graded):
    """Print one example with its graded tokens in square brackets."""
    return " ".join(f"[{t}]" if g else t for t, g in zip(tokens, graded))

def layout_problems(examples, limit, end="<end>"):
    """What is wrong with a set of laid-out examples if anything beyond `limit` tokens is cut."""
    found = Counter()
    for tokens, graded in examples:
        kept, flags = tokens[:limit], graded[:limit]
        if not any(flags):
            found["nothing graded"] += 1
        elif len(tokens) > limit:
            found["answer cut short"] += 1
        elif kept[-1] != end or not flags[-1]:
            found["end mark missing or not graded"] += 1
        if any(a == b and a.startswith("<") for a, b in zip(kept, kept[1:])):
            found["a marker is doubled"] += 1
    return dict(found)
```

`lay_out("the tap is brokn".split(), "we are sorry .".split())` gives a row of tokens and a row of flags, and `show` prints them together, with the graded tokens in brackets:

```text
<tenant> the tap is brokn <desk> [we] [are] [sorry] [.] [<end>]
```

![The row of tokens drawn as eleven boxes; the first six are plain and labelled read, the last five are shaded and labelled graded, and the final end mark is outlined heavily with a note that without it the model never learns to stop](05-graded-tokens.svg)
<p align="center">Figure 3: One example as the model meets it. Only the shaded tokens are graded, and the end mark is one of them</p>

Look at the last token. The end mark is part of the answer. The model must learn to write it, because in use the serving program stops when it appears. If the mark is missing, or present but not graded, the model learns to answer and never learns to stop.

Three things go wrong here so often that they deserve a check before every run, and `layout_problems` is that check.

**The answer is cut off.** Examples longer than a limit are truncated, and in many tools the default is to keep the start and drop the end. The end is where the answer is. In one widely used training library, the default limit was 1,024 tokens when this chapter was written. With the repairs desk's old 8,000-token prompt, *every* answer would have been cut away, and depending on the tool the run would have failed, or finished happily having learnt nothing.

**A marker is doubled.** The template adds a start marker, then the tokeniser adds another. In use only one appears, so the model was trained on rows it never meets again.

**The wrong part is graded.** Libraries differ, and their defaults change. In the one mentioned above, data given as a prompt and a completion is graded on the completion only, while data given as a list of messages is graded over the whole conversation, prompts included, unless you set an option. Both are documented. Neither is announced when you press start.

```text
layout_problems(EXAMPLES, 60)   -> {}
layout_problems(EXAMPLES, 30)   -> {'answer cut short': 163}
layout_problems(EXAMPLES, 12)   -> {'answer cut short': 98, 'nothing graded': 302}
```

`EXAMPLES` are the 400 toy conversations built in the next section. Print one real example with its flags before every training run, and read it. It takes a minute, and it catches the most expensive mistakes in this chapter.

## A model small enough to teach

Training shows the model each example and measures how surprised it was by the answer, using the *cross-entropy* from Chapter 1: the average of $-\ln p$ over the answer's tokens, where $p$ is the probability the model gave the token that actually came next. Then every trainable number is nudged slightly in the direction that lowers it.

```python
from math import log

def answer_loss(chances, is_answer):
    """Average -ln p over the answer's tokens; the prompt's tokens are read but not graded."""
    graded = [-log(p) for p, counted in zip(chances, is_answer) if counted]
    if not graded:
        raise ValueError("no answer tokens to grade")
    return sum(graded) / len(graded)
```

Suppose the last four tokens of an example are answer tokens to which the model gave probabilities 0.9, 0.5, 0.8 and 0.25, and earlier prompt tokens had other probabilities. The losses are 0.105, 0.693, 0.223 and 1.386, and their average is 0.602. The token at 0.25 contributes more than the other three together: training pushes hardest where the model was most surprised, which is exactly the part of the house style it had not yet picked up.

To see what the nudge is, you need a model whose numbers you can look at. This one is a single table of scores, with a row for the word just read and a column for every word that might follow. It sees one word back and no further, so it will never write well. What it shares with the large ones is everything this chapter is about: scores turned into probabilities, a loss, an error, and a step against the error.

```python
from math import exp

class TableModel:
    """A next-word model that is one table of scores: a row for the word just read,
    a column for every word that may come next. It may carry an adapter (A, B, scale)."""
    def __init__(self, words):
        self.words = sorted(words)
        self.at = {word: i for i, word in enumerate(self.words)}
        self.table = [[0.0] * len(self.words) for _ in self.words]
        self.adapter = None

    def odds(self, word):
        """The chance of each word after this one: softmax over one row."""
        i = self.at[word]
        row = self.table[i]
        if self.adapter:
            a, b, scale = self.adapter
            for weight, pattern in zip(a[i], b):
                row = [x + scale * weight * y for x, y in zip(row, pattern)]
        top = max(row)
        powers = [exp(x - top) for x in row]
        total = sum(powers)
        return [p / total for p in powers]

    def nudge(self, word, error, rate):
        """Move the scores after `word` against `error`. With an adapter, only A and B move."""
        i = self.at[word]
        if self.adapter is None:
            self.table[i] = [x - rate * e for x, e in zip(self.table[i], error)]
            return
        a, b, scale = self.adapter
        pulls = [sum(y * e for y, e in zip(pattern, error)) for pattern in b]
        for k, pattern in enumerate(b):
            step = rate * scale * a[i][k]
            b[k] = [y - step * e for y, e in zip(pattern, error)]
        a[i] = [x - rate * scale * pull for x, pull in zip(a[i], pulls)]
```

Ignore the adapter until later; it is `None` for now. The step comes from a short piece of calculus with a pleasant result. For a softmax followed by $-\ln p$, the slope of the loss with respect to each score is the probability the model gave that word, minus 1 for the word that really came and minus 0 for the rest. So the error is "what I expected, less what happened", and `nudge` subtracts a small multiple of it from the row.

```python
def study(model, examples, rate, rng):
    """One pass of supervised fine-tuning over (tokens, graded) examples, in random order."""
    for tokens, graded in rng.sample(examples, len(examples)):
        for before, after, counts in zip(tokens, tokens[1:], graded[1:]):
            if counts:
                error = model.odds(before)            # what the model expected ...
                error[model.at[after]] -= 1           # ... minus what really came
                model.nudge(before, error, rate)

def average_loss(model, examples):
    """The loss per graded token over a whole set of examples."""
    chances, flags = [], []
    for tokens, graded in examples:
        for before, after, counts in zip(tokens, tokens[1:], graded[1:]):
            chances.append(max(model.odds(before)[model.at[after]], 1e-300))   # never the log of 0
            flags.append(counts)
    return answer_loss(chances, flags)

def write_reply(model, rng, limit=60):
    """Draw words one at a time after <desk> until <end>, or until the limit."""
    word, reply = "<desk>", []
    while len(reply) < limit:
        word = rng.choices(model.words, model.odds(word))[0]
        if word == "<end>":
            break
        reply.append(word)
    return reply
```

Almost every method in this chapter ends in that same call to `nudge`. Fine-tuning, learning from preferences, learning from marks and copying a larger model differ in one thing only: how they compute the error.

The toy needs a life before the repairs desk, so it is pre-trained on 500 made-up general messages of the "we will send a plumber tomorrow" kind. Then come 400 made-up conversations between a tenant and the desk.

```python
def made_up_world(seed=1):
    """General sentences to pre-train on, and (tenant's message, house reply) examples."""
    rng = random.Random(seed)
    general = []
    for _ in range(600):
        text = [word for _ in range(rng.randint(1, 3)) for word in fill(rng.choice(EVERYDAY), made_up_job(rng))]
        tokens = ["<desk>", *text, "<end>"]
        general.append((tokens, [True] * len(tokens)))
    examples = []
    for _ in range(400):
        job = made_up_job(rng)
        examples.append(lay_out(fill(rng.choice(TENANTS), job), fill(rng.choice(HOUSE), job)))
    return general, examples

def pre_trained(general, words, passes=4):
    """A model that has read the general sentences and nothing of ours."""
    model, rng = TableModel(words), random.Random(0)
    for _ in range(passes):
        study(model, general, 0.1, rng)
    return model

GENERAL, EXAMPLES = made_up_world()
WORDS = {word for tokens, _ in GENERAL + EXAMPLES for word in tokens} | {w for ws in SLOTS.values() for w in ws}
BASE = pre_trained(GENERAL[:500], WORDS)
```

The vocabulary comes to 76 words, so the table holds 5,776 scores. The base model is no poet. Three of its messages:

```text
it will rain lock close the office is broken . the light sorry <tenant> it will call you today .
the window brokn call the boiler .
we will send a roofer monday . please close the office is broken . the light . it will rain monday .
```

It also has a habit the association cares about: 63% of its messages name a day.

### One step, in numbers

Take the first word of a reply. After `<desk>`, the base model gives "the" 0.366, "we" 0.219 and "thank" only 0.053. The example says "thank". The loss for that word is $-\ln 0.053 = 2.93$. The error is $-0.947$ for "thank", $+0.366$ for "the", $+0.219$ for "we", and so on for the other 73 words, and it adds up to zero. With a rate of 1, much larger than you would use, the row moves by exactly those amounts:

| After this many steps on the same word | "thank" | "we" | Loss |
| --- | --- | --- | --- |
| 0 | 0.053 | 0.219 | 2.93 |
| 1 | 0.151 | 0.194 | 1.89 |
| 2 | 0.328 | 0.149 | 1.11 |
| 3 | 0.517 | 0.103 | 0.66 |

![Bars for six words after the desk marker before training and after three steps; thank grows from 0.05 to 0.52 while the, we, it, please and your all shrink](05-one-nudge.svg)
<p align="center">Figure 4: Three large steps on one word. Whatever rises takes its share from everything else</p>

Two properties are visible here and hold at any size. The push fades as the model learns: at 0.053 the error on "thank" was 0.947, at 0.517 it is 0.483. And nothing is learnt for free. "We", a perfectly good first word that a third of the house replies begin with, lost half its probability to an example that happened to start with "thank". In a real run the next example pushes back, and the row settles near the mix found in the data. That is why the *mix* in your examples matters as much as the content of each one.

### Before and after

```python
from copy import deepcopy

def fine_tuned(start, examples, passes=5, rate=0.1, seed=0):
    """A copy of `start` after some passes over the examples. `start` itself is not changed."""
    model, rng = deepcopy(start), random.Random(seed)
    for _ in range(passes):
        study(model, examples, rate, rng)
    return model

def share_with(model, words, drafts=1000, seed=9):
    """The share of the model's own replies that contain any of these words."""
    rng, wanted = random.Random(seed), set(words)
    return sum(not wanted.isdisjoint(write_reply(model, rng)) for _ in range(drafts)) / drafts
```

`fine_tuned(BASE, EXAMPLES[:100])` makes five passes over 100 examples. On the 100 conversations it never saw, `EXAMPLES[300:]`, the loss falls from 3.19 to 0.45, and the share of replies naming a day falls from 63% to 14%. No example told it to stop naming days. The house replies never do it, and that was enough. A few of its replies:

```text
we are sorry about the light . a plumber will call to arrange it . please ring us if it gets worse .
thank you for telling us about the tap .
thank you for telling us about the for telling us if it gets worse . please ring us about the window .
```

The third one is what a memory of one word gives you: each pair of neighbours is right and the whole is nonsense. Real models look back over thousands of tokens, and their failures are better hidden.

The loss will not reach zero, and should not. Whether the next word is "plumber" or "glazier" really is open, so even a perfect model of this kind stays near 0.40 on these conversations. When you watch a real run, the number to compare with is not zero. It is the loss a good answer would still have.

### Grade only the answer, and always grade the end

What happens if the flags are wrong? Three runs, each on the same 100 examples for five passes:

| What was graded | Loss on held-out replies | Replies with tenants' spelling | Median length in words |
| --- | --- | --- | --- |
| The reply and its end mark | 0.45 | 11% | 15 |
| Everything, the tenant's words included | 0.50 | 46% | 20 |
| The reply without its end mark | 0.63 | 64% | 200, the limit |

Here is one reply from the second run and the start of one from the third:

```text
we are sorry about the radiator is brokn agen plz send sum1 come monday please will call to arrange it .

we are sorry about the tap . a plumber will call to arrange it . we are sorry about the boiler . a joiner
will call to arrange it . a glazier will send a glazier will call to arrange ...
```

The middle row is not a disaster, which is what makes it dangerous. The loss is a little worse, most replies look fine, and nearly half of them have picked up "brokn" or "plz". In a large model the effect is weaker, because it can tell from the context whose turn it is; there, grading the prompt can even be useful in a small dose. Huerta-Enochian and Ko (2024) found that giving prompt tokens a small weight, between 0.01 and 0.5, helped when the answers were very short. Do that as a decision, after comparing both, and not because a default did it for you.

The last row is unmistakable, and it is the commonest cause of a fine-tuned model that "keeps talking". Three replies in four ran into the 200-word limit. The model had been shown where a reply ends and never been asked to say so.

## How far, and how often

Two settings matter most. The *learning rate* is the size of each nudge: too large and the model forgets what it knew, too small and nothing changes. The *number of epochs* is how many times it sees each example, one *epoch* being one pass through them all: too few and it has not learnt the style, too many and it starts memorising the training examples word for word, which is called *overfitting*.

### The size of a step

The toy lets us measure the first claim. Each row below starts from the same base model and makes three passes over 100 examples. The last column is the loss on 100 general messages, the kind it was pre-trained on, so it measures what was forgotten. The base model scores 3.19 and 1.26.

| Learning rate | House replies, held out | General messages, held out |
| --- | --- | --- |
| 0.001 | 3.02 | 1.26 |
| 0.01 | 1.79 | 1.34 |
| 0.03 | 0.87 | 1.60 |
| 0.1 | 0.49 | 2.02 |
| 0.3 | 0.43 | 2.44 |
| 1 | 0.46 | 2.94 |
| 3 | 0.71 | 3.47 |
| 10 | 1.98 | 4.73 |

![Two curves against the learning rate on a scale where each mark is about three times the last: the loss on house replies falls to a wide valley around 0.3 and climbs again after 1, while the loss on general messages rises all the way from left to right](05-step-size.svg)
<p align="center">Figure 5: The task has a valley; what is forgotten only ever climbs</p>

The task column has a wide floor between 0.1 and 1, so the exact value matters little there. The other column has no floor. Every improvement on the task was paid for in general ability, and beyond a rate of 0.3 you pay and get nothing. So among settings that do the task equally well, take the smallest step.

That losing of old skills is called *catastrophic forgetting*, and it has a cheap remedy: *replay*, mixing some of the old kind of text into the new lessons. With 50 general messages added to the 100 examples, five passes at rate 0.1 gave 0.52 on house replies and 1.63 on general ones, against 0.45 and 2.21 without them. The InstructGPT authors used the same remedy at full scale, mixing pre-training updates into their last stage of training to undo losses on other tasks.

Real rates are far smaller than the toy's, because real models have many layers that multiply each other's changes. The training library whose limit was 1,024 tokens defaults to 0.00002 at the time of writing, a rate meant for full fine-tuning; adapters, which come later, are usually given five to ten times more. Treat such numbers as places to start a sweep of three or four values.

### When to stop

You detect overfitting with examples held out for validation: their loss falls while the model learns things that generalise, then rises once it starts memorising.

![Training loss falls steadily over six epochs while validation loss falls to a low point at epoch 4 and then rises; epoch 4 is marked as the one to keep](05-loss-curves.svg)
<p align="center">Figure 6: Keep the epoch where the held-out loss was lowest (illustrative losses)</p>

```python
def best_epoch(val_losses, patience=2):
    """Early stopping. Returns (epoch to keep, epochs actually run), counting from 1."""
    if not val_losses:
        raise ValueError("no epochs to choose from")
    best, waited = 0, 0
    for epoch in range(1, len(val_losses)):
        if val_losses[epoch] < val_losses[best]:
            best, waited = epoch, 0
        else:
            waited += 1
            if waited >= patience:
                return best + 1, epoch + 1
    return best + 1, len(val_losses)
```

The function remembers the best epoch so far and counts how many epochs have passed without beating it. When that count reaches `patience`, training stops and the best one is kept. With the validation losses in Figure 6, 1.92, 1.31, 1.12, 1.08, 1.11 and 1.19, epoch 4 is best; epochs 5 and 6 fail to beat it, so training stops after epoch 6 and returns `(4, 6)`. Patience of 1 would stop a step earlier but can be fooled by one noisy epoch. Save a copy of the model after every epoch, so the best one can be kept.

The validation loss is a stand-in for what you want, and the stand-in can mislead. The LIMA authors saw the held-out loss of their 1,000-example model rise while the quality of its writing, judged by people, kept improving; they chose their checkpoint with a small set of 50 judged examples. The InstructGPT team also found their supervised models overfitting on validation loss after one epoch and still gaining in human preference with more. So use the loss to rule out bad checkpoints, then choose among the rest with the measure you care about. For the repairs desk that is emergency recall and the checklist, on validation homes.

For a few hundred to a few thousand examples, two to four epochs and a small learning rate are common starting points; your service will have defaults. Change one setting at a time and compare on the validation set, never on the test set, which is kept for the final answer.

## How many examples?

Train on 100, 200, 400 and 800 examples and plot the test score. The table model cannot show this properly, because it has nothing to decide. So here is the second toy: a small network that reads a tenant's words and chooses a priority.

First, some made-up reports. Each has a set of true *signs*, such as water or burning, and a rule list turns signs into a priority. The words are chosen to suggest the signs; the net will see only the words.

```python
SIGNS = {
    "water": "drip leak water wet flood pipe overflow puddle soaked trickle burst damp ceiling tap",
    "electric": "light socket fuse switch wiring plug lamp cable buzzing tripped shock fusebox",
    "burning": "smoke sparks burning gas scorch fumes singed smouldering",
    "heating": "radiator boiler cold heating freezing thermostat pilot chilly",
    "care": "baby oxygen elderly pregnant asthma wheelchair newborn dialysis",
    "entry": "lock key latch jammed keyhole intercom",
    "wear": "paint squeak handle shelf hinge tile grout scuff scratch faded chipped stiff",
}
SIGNS = {sign: words.split() for sign, words in SIGNS.items()}
FILLER = "please the again kitchen hall upstairs since flat bathroom sorry hello thanks still bit wall".split()
PRIORITIES3 = ("emergency", "urgent", "routine")

RULES = [({"burning"}, "emergency"), ({"water", "electric"}, "emergency"), ({"heating", "care"}, "emergency"),
         ({"water"}, "urgent"), ({"heating"}, "urgent"), ({"electric"}, "urgent"), ({"entry"}, "urgent")]

def decide(signs, rules):
    """The priority of the first rule whose signs are all present; routine if none fits."""
    return next((priority for needed, priority in rules if needed <= signs), "routine")

def made_up_report(rng):
    """One report as (words, the signs that are really in it). About 6 in 100 are emergencies."""
    kind = rng.random()
    if kind < 0.07:
        signs = set(rng.choice([("burning",), ("water", "electric"), ("heating", "care")]))
    else:
        signs = {rng.choice(("water", "heating", "electric", "entry")) if kind < 0.35 else "wear"}
    if "heating" not in signs and rng.random() < 0.15:
        signs.add("care")                             # often mentioned, and only sometimes the point
    if "wear" not in signs and rng.random() < 0.2:
        signs.add("wear")
    words = [word for sign in sorted(signs) for word in rng.sample(SIGNS[sign], rng.choice((1, 1, 2)))]
    words += rng.sample(FILLER, rng.randint(2, 6))
    return rng.sample(words, len(words)), signs

def labelled_reports(count, rng, rules=RULES):
    """Made-up reports as (words, right priority)."""
    return [(words, decide(signs, rules)) for words, signs in (made_up_report(rng) for _ in range(count))]
```

Note the wrinkle in the rules. A light fitting is urgent, water is urgent, and the two together are an emergency. A cold flat is urgent, and an emergency if there is a baby or someone who depends on oxygen. No single word settles it.

```python
from math import tanh

class SmallNet:
    """Reads a bag of words and chooses one label. Two layers: `read` turns each word into a few
    numbers, `top` turns their squashed sum into a score for every label."""
    def __init__(self, vocabulary, labels, size, rng):
        self.size = size
        self.read = {word: [rng.gauss(0, 0.1) for _ in range(size)] for word in sorted(vocabulary)}
        self.new_top(labels, rng)

    def new_top(self, labels, rng):
        """Keep what it knows about words, and start afresh on what to say."""
        self.labels = list(labels)
        self.top = [[rng.gauss(0, 0.1) for _ in range(self.size + 1)] for _ in self.labels]

    def inside(self, words):
        known = [self.read[word] for word in words if word in self.read]
        return [tanh(sum(column)) for column in zip(*known)] + [1.0] if known else [0.0] * self.size + [1.0]

    def odds(self, words):
        inner = self.inside(words)
        scores = [sum(w * x for w, x in zip(row, inner)) for row in self.top]
        powers = [exp(s - max(scores)) for s in scores]
        return [p / sum(powers) for p in powers]

    def say(self, words):
        odds = self.odds(words)
        return self.labels[odds.index(max(odds))]

    def learn(self, words, goal, rate):
        """One step towards `goal`, a chance for each label."""
        inner = self.inside(words)
        errors = [p - g for p, g in zip(self.odds(words), goal)]
        pulls = [sum(e * row[d] for e, row in zip(errors, self.top)) * (1 - inner[d] ** 2) for d in range(self.size)]
        for e, row in zip(errors, self.top):
            row[:] = [w - rate * e * x for w, x in zip(row, inner)]
        for word in words:
            if word in self.read:
                self.read[word] = [x - rate * p for x, p in zip(self.read[word], pulls)]
```

`WELL` plays the part of the pre-trained model. Before it ever sees a priority, it has read 3,000 short texts and learnt which words belong together, so that "drip", "puddle" and "overflow" produce similar numbers inside it. Fine-tuning keeps that, replaces the top layer, and trains everything on our examples.

```python
def teach(net, examples, passes, rng, rate=0.1):
    """Train on (words, label) examples, or on (words, list of chances) ones."""
    if unknown := {label for _, label in examples if isinstance(label, str)} - set(net.labels):
        raise ValueError(f"labels this net does not have: {sorted(unknown)}")
    goals = [(words, [float(label == name) for name in net.labels] if isinstance(label, str) else label)
             for words, label in examples]
    for _ in range(passes):
        for words, goal in rng.sample(goals, len(goals)):
            net.learn(words, goal, rate)
    return net

def well_read(seed=0, size=12, texts=3000):
    """A net that has learnt which words belong together, from short texts about one thing each."""
    rng = random.Random(seed)
    net = SmallNet({w for words in SIGNS.values() for w in words} | set(FILLER), SIGNS, size, rng)
    about = [rng.choice(list(SIGNS)) for _ in range(texts)]
    return teach(net, [(rng.sample(SIGNS[s], rng.randint(2, 4)) + rng.sample(FILLER, 3), s) for s in about], 2, rng)

def adapted(start, examples, labels=PRIORITIES3, passes=20, seed=0):
    """Fine-tuning: keep the words, replace the top layer, then train all of it on our examples."""
    net, rng = deepcopy(start), random.Random(seed)
    net.new_top(labels, rng)
    return teach(net, examples, passes, rng)

def marks(net, tests):
    """(accuracy, emergency recall) on (words, priority) pairs that include some emergencies."""
    said = [(net.say(words), right) for words, right in tests]
    found = [s == "emergency" for s, right in said if right == "emergency"]
    if not found:
        raise ValueError("no emergencies in the test set, so recall means nothing")
    return sum(s == right for s, right in said) / len(said), sum(found) / len(found)

WELL = well_read()
```

Now the curve. Every figure is the average of four runs with different examples, scored on 3,000 fresh reports of which 202 are emergencies.

| Training reports | Untrained start: accuracy / recall | Well-read start: accuracy / recall | Well-read, 15% of labels wrong |
| --- | --- | --- | --- |
| 50 | 0.716 / 0.05 | 0.825 / 0.15 | 0.652 / 0.23 |
| 100 | 0.841 / 0.09 | 0.871 / 0.18 | 0.712 / 0.27 |
| 200 | 0.882 / 0.21 | 0.895 / 0.25 | 0.760 / 0.30 |
| 400 | 0.901 / 0.31 | 0.907 / 0.33 | 0.750 / 0.31 |
| 800 | 0.921 / 0.47 | 0.932 / 0.51 | 0.815 / 0.43 |
| 1,600 | 0.956 / 0.64 | 0.969 / 0.71 | 0.865 / 0.46 |

![Accuracy against the number of training reports for three set-ups; the well-read start leads at 50 reports and the gap closes, while the line with 15 per cent wrong labels stays far below both](05-learning-curve.svg)
<p align="center">Figure 7: Pre-training helps most when examples are few; wrong labels cost more than missing ones</p>

Four things to take from it.

The well-read start is worth the most when examples are scarce: 0.825 against 0.716 with 50 reports, and almost nothing by 400. That is the whole case for fine-tuning over starting from nothing.

Accuracy flatters. With 200 reports the net is right nine times in ten and finds one emergency in four. It has learnt to say "routine" and "urgent" sensibly, and has seen about a dozen emergencies. Had the association watched accuracy alone, it would have stopped collecting here.

Wrong labels are expensive. With 15% of labels wrong at random, 1,600 reports do worse than 100 clean ones on accuracy. If you have a day to spend, spend it relabelling.

And the curve tells you what to do next. If the last doubling still added three points, more data is the cheapest improvement available; if it added half a point, spend the effort on label quality or on the rare cases instead.

### Which hundred and fifty to add?

Take the 800-report set, which holds about 52 emergencies, and add 150 examples in four different ways:

| The 800 reports, plus | Accuracy | Emergency recall |
| --- | --- | --- |
| Nothing | 0.938 | 0.51 |
| 150 more random reports | 0.944 | 0.55 |
| 150 copies of emergencies already in the set | 0.933 | 0.52 |
| 150 reworded versions of those emergencies | 0.958 | 0.82 |
| 150 new emergencies | 0.965 | 0.88 |

The same number of examples, and very different results. Copies teach nothing, because the net had already learnt those. New emergencies show it combinations it had never met. In practice they have to be found: search three years of reports for the words that go with trouble, ask the out-of-hours team for the calls they remember, and have an officer confirm each one.

The fourth row is what you do when there are none left to find. Each emergency already in the set was rewritten several times with most of its telling words exchanged for others of the same kind, "smoke" for "scorch", "damp" for "puddle", and given the same label. That got most of the benefit of new cases. In the toy the rewriting was perfect, since the program knew which words mean the same. A large model asked to "report the same fault as a different tenant would" is not perfect. It tidies the spelling, forgets the detail that made the case an emergency, and gives everyone the same calm voice. So three conditions: an officer reads each reworded report and labels it without seeing the original's label; invented reports stay a minority of any class; and none of them ever enters the test set, which must hold real messages from real homes.

### Memorising mistakes, measured

The noisy column hides one more lesson. Here is a single run on 300 reports with 15% wrong labels, at a slow rate of 0.01, watched pass by pass. The training and validation losses are both measured on noisy labels; the accuracy is measured on true ones.

| Pass | Training loss | Validation loss | True accuracy |
| --- | --- | --- | --- |
| 1 | 0.770 | 0.795 | 0.790 |
| 3 | 0.654 | 0.733 | 0.890 |
| 5 | 0.607 | 0.728 | 0.889 |
| 10 | 0.534 | 0.747 | 0.884 |
| 20 | 0.428 | 0.807 | 0.870 |
| 30 | 0.360 | 0.893 | 0.815 |

The net learns the rule first, because the rule is what most examples share. Only then does it start on the exceptions, and with these labels the exceptions are errors. By pass 30 it has traded seven points of accuracy for a better memory of the officers' slips. `best_epoch` with a patience of 3 stops at pass 8 and keeps pass 5. Stopping early is a treatment for bad labels as well as for small data, though not a substitute for fixing them.

## Small changes to a big model

Changing all of a model's numbers takes a lot of memory. A popular alternative, LoRA (*low-rank adaptation*, Hu and colleagues, 2021), freezes the model and trains two thin tables next to each large one. If a layer has $d \times d$ numbers and the thin tables have width $r$, you train only $2dr$:

$$W' = W + A B, \quad A \in \mathbb{R}^{d \times r},\; B \in \mathbb{R}^{r \times d}$$

With $d = 4096$ and $r = 16$, that is about 131 thousand numbers instead of 16.8 million, or under 1%. The additions are small files, so you can keep one for each task on top of the same model.

![A large square W marked frozen, plus a tall thin A of width r times a short wide B of height r, which together make an update the same size as W](05-low-rank.svg)
<p align="center">Figure 8: A thin A times a flat B gives a full-size change from few numbers</p>

```python
def adapter_share(d, r):
    """The fraction of a square layer's numbers that a width-r adapter trains."""
    return 2 * d * r / (d * d)

def adapter_count(shapes, r):
    """Numbers trained by width-r adapters on layers of the given (rows, columns) shapes."""
    return sum(r * (rows + columns) for rows, columns in shapes)
```

A tiny case shows the idea. With $d = 3$ and $r = 1$, let $A$ be the column $(1, 0, 2)$ and $B$ the row $(0.5, -1, 0)$. Their product is a full $3 \times 3$ change, $\begin{pmatrix} 0.5 & -1 & 0 \\ 0 & 0 & 0 \\ 1 & -2 & 0 \end{pmatrix}$, built from 6 numbers instead of 9. At $d = 4096$ the saving is 16.8 million against 131 thousand.

Read the product as a sentence and it becomes easier to reason about. $B$ holds $r$ *patterns*, each a full row of changes. $A$ says, for each input, how much of each pattern to apply. In the example there is one pattern, "a bit more of the first, less of the second", and it is applied to the first row once, to the third row twice, and to the second row not at all. An adapter of rank 16 has sixteen such patterns for a whole layer, and everything it teaches must be some mixture of them.

Three details from the paper and from the libraries that followed it. $B$ starts at zero, so $AB = 0$ and training begins from exactly the original model, while $A$ starts small and random so that there is something to learn from. The update is multiplied by a scale, usually a setting called alpha divided by $r$, so that changing $r$ does not by itself change how strongly the adapter acts. And after training the adapter can be added into $W$ once, so serving it costs nothing extra.

```python
def matmul(a, b):
    """Multiply two matrices stored as lists of rows."""
    return [[sum(x * y for x, y in zip(row, column)) for column in zip(*b)] for row in a]

def merge_adapter(w, a, b, scale=1.0):
    """W + scale * A B: fold a trained adapter into its layer."""
    update = matmul(a, b)
    return [[wij + scale * uij for wij, uij in zip(w_row, u_row)] for w_row, u_row in zip(w, update)]
```

Multiplying an input by the merged layer gives the same result as multiplying by $W$ and adding the adapter's contribution separately: $x(W + sAB) = xW + s(xA)B$. Kept separate, the adapter is cheap to compute, because $xA$ has only $r$ numbers. For the layer above that is 131 thousand extra multiplications on top of 16.8 million, or 0.8%. Merged, it costs nothing at all, but the layer then serves one task only. Services that host many adapters keep them separate and choose one per request.

The table model already knows how to carry an adapter: `odds` adds the mixture of patterns to the row, and `nudge` moves $A$ and $B$ while the table stays frozen.

```python
def with_adapter(start, rank, alpha=None, seed=0):
    """A copy of the model whose table is frozen, with a fresh adapter beside it.
    A starts small and random and B starts at zero, so nothing changes until training."""
    if rank < 1:
        raise ValueError("an adapter needs a rank of at least 1")
    model, rng, size = deepcopy(start), random.Random(seed), len(start.words)
    model.adapter = ([[rng.gauss(0, 0.1) for _ in range(rank)] for _ in range(size)],
                     [[0.0] * size for _ in range(rank)], (rank if alpha is None else alpha) / rank)
    return model

def forbid(start, words, strength=5.0):
    """An adapter of rank 1, written by hand: after every word, make these words unlikely."""
    model = deepcopy(start)
    model.adapter = ([[1.0] for _ in model.words],
                     [[-strength if word in words else 0.0 for word in model.words]], 1.0)
    return model
```

`forbid` is there to make the arithmetic visible, and it uses no training at all. Its $A$ is a column of ones, "always apply this", and its $B$ is one pattern: minus 5 on the unwanted words, 0 elsewhere. `forbid(BASE, DAYS)`, with `DAYS` the four words for days, takes the share of messages naming a day from 63% to 2%, with 152 numbers. That is a rank-1 change to all 5,776 scores.

## What a thin change can and cannot say

Why should so few numbers ever be enough? The reasoning behind LoRA came from a measurement. Aghajanyan and colleagues (2020) trained models through a deliberately narrow opening: a few hundred random directions, projected back onto the whole model. On one paraphrase-detection task, 200 trainable numbers reached 90% of what training everything reached. Adjusting a model that already reads and writes well seems to need few degrees of freedom. The LoRA authors turned that into a method and found that ranks between 1 and 4 were already enough on some of their tasks.

The toy lets you see both sides of the claim. The first lesson is the house style, from 300 conversations. The second is a language the model has never met: forty invented words such as "dan", "gun" and "min", each followed by one of its own two favourites.

```python
def strange_tongue(count, sentences, rng, length=12):
    """Sentences in a made-up language: every word has its own two followers, one likelier."""
    if not 2 <= count <= 60:
        raise ValueError("this language has between 2 and 60 words")
    words = [c + v + "n" for c in "bdgklmnprstv" for v in "aeiou"][:count]
    follows = {word: rng.sample(words, 2) for word in words}
    texts = []
    for _ in range(sentences):
        text = [rng.choice(words)]
        while len(text) < length:
            text += rng.choices(follows[text[-1]], (3, 1))
        texts.append((["<desk>", *text, "<end>"], [True] * (length + 2)))
    return words, texts
```

For each lesson, train the whole table once, and call the improvement 100%. Then train adapters of growing rank and see how much of that improvement they reach (12 passes at rate 0.2).

| Rank | House style | Strange tongue |
| --- | --- | --- |
| 1 | 78% | 40% |
| 2 | 99% | 59% |
| 3 | 99.6% | 73% |
| 4 | 99.7% | 84% |
| 8 | 99.7% | 88% |
| 16 | | 90% |

![Share of full training's improvement against rank for two lessons; the house style is nearly complete at rank 2 while the strange tongue climbs slowly and levels off near 90 per cent](05-rank-needed.svg)
<p align="center">Figure 9: Two patterns hold a house style. A new language wants many more</p>

The house style is mostly one message to every row at once: use these thirty words, in this order, and leave the others alone. Two patterns carry nearly all of it. In the strange tongue each word's favourites have nothing to do with any other word's, so there is little to share, and a narrow adapter has to compromise. More training does not rescue it: at rank 2, eighty passes instead of twelve moved the figure from 59% to 60%.

That is the question to ask of your own task. *Is this one adjustment applied everywhere, or thousands of separate facts?* A format, a tone, a way of triaging: one adjustment. A new language, a drug list, a body of law: thousands of facts, and a poor fit for a thin adapter as well as for fine-tuning in general.

Work on large models points the same way. Biderman and colleagues (2024) compared LoRA with full fine-tuning on code and mathematics. When the models read billions of tokens of new material, adapters lagged behind even at high rank. When they were tuned on instructions, a high rank closed most of the gap. A 2025 study by a research laboratory, "LoRA Without Regret", adds a useful way to say it: an adapter does as well as full training as long as it has more numbers than the lesson has information.

### Forgetting, and a warning about toys

The same paper by Biderman and colleagues found that LoRA forgets less: a model tuned with adapters kept more of its old skills. The toy shows the opposite. After twelve passes on the house style, the loss on general messages was 3.21 with the whole table trained and 4.71 with a rank-4 adapter.

The reason is the toy's shape. Each word has its own private row, so full training changes only the rows it visits. An adapter shares its patterns between all rows, and a pattern learnt for the house style leaks into rows that never needed it. A large model has no private rows, and full training spreads its changes everywhere. So take the published result as the guide for real models, and take the toy's result as a reminder of two things: "smaller change" is a statement about the number of dials and not about how far they are turned, and general ability has to be measured on *your* model, whichever method you chose.

### The settings, and what to try first

| Setting | What it does | Where to start |
| --- | --- | --- |
| Rank $r$ | How many patterns there are | 8 or 16 for a style or a narrow task; double it and see whether validation improves |
| Alpha | With $r$, the strength of the adapter | The library's default, or twice the rank; keep alpha divided by $r$ fixed when comparing ranks |
| Which layers | Where the patterns can act | Not attention alone |
| Learning rate | The size of each step | Several times the rate used for full training, then sweep |

The third row has changed since the method was new. The original paper adapted only the attention tables. Both later studies found that the feed-forward layers matter at least as much, and that adapting attention alone did worse.

The strength deserves respect. With rank 4, a hundred examples and five passes at rate 0.1, the toy gave this:

| Alpha (scale) | House replies | General messages |
| --- | --- | --- |
| 1 (0.25) | 0.48 | 2.43 |
| 4 (1) | 0.42 | 3.06 |
| 8 (2) | 0.42 | 3.33 |
| 16 (4) | 0.43 | 3.74 |
| 32 (8) | 494 | 668 |

The last row is what a run looks like when it has blown up. The scale multiplies the step on the way in and the effect on the way out, so eight times the scale is far more than eight times the step.

## Memory and fewer bits

The bigger saving is in memory during training. A trained number needs its gradient, a full-precision copy and two running averages for the optimiser, roughly 14 bytes on top of its 2-byte weight. (The usual recipe is 2 bytes for the gradient and 4 each for the copy and the two averages.) A frozen number needs only the weight. The listing below is a rough estimate that leaves out the working memory for activations.

```python
def training_memory_gb(params, trainable, weight_bytes=2):
    """Rough memory for weights and training state, in gigabytes; activations not included."""
    return (params * weight_bytes + trainable * 14) / 1e9
```

| Model of 8 billion numbers | Trainable numbers | Memory, roughly |
| --- | --- | --- |
| Full fine-tuning | 8 billion | 128 GB |
| LoRA, $r = 16$, on four $4096 \times 4096$ attention tables in each of 32 layers | 16.8 million (0.21%) | 16.2 GB |
| The same, with the frozen weights stored in 4 bits | 16.8 million | 4.2 GB |

Full fine-tuning needs several large accelerators working together; the 4-bit LoRA fits on one ordinary card. Real models' tables are not all square, and `adapter_count` handles any shape: a $4096 \times 1024$ table with $r = 16$ trains $16 \times 5{,}120 = 81{,}920$ numbers.

The part left out can be the larger part. To train the adapters, the model must keep the numbers that flowed through every layer until the backward pass needs them. In one configuration measured by the authors of QLoRA (Dettmers and colleagues, 2023), the adapters took 26 MB and those flowing numbers 567 MB, for a single sequence. Recomputing them when needed, instead of storing them, brought that down to 18 MB, at the price of a slower run. So when training runs out of memory, shorten the examples, take fewer at a time, or turn recomputing on; lowering the rank saves almost nothing.

### What four bits can hold

Four bits can name only sixteen different values. QLoRA stores the frozen weights that way and still trains good adapters beside them, and the method is simple enough to copy. Cut the weights into blocks of 64. Remember the largest size in each block. Then replace every weight by the nearest of sixteen levels between minus that size and plus that size.

The levels need not be evenly spaced. Weights in a trained model pile up near zero in a bell-shaped heap, so QLoRA places its levels at even steps of *rank* in a normal distribution: many near zero, few at the edges.

```python
from statistics import NormalDist

def level_table(bits, crowded):
    """2**bits levels between -1 and 1: evenly spaced, or crowded where a bell curve is tall."""
    if bits < 1:
        raise ValueError("at least one bit")
    count = 2 ** bits
    if not crowded:
        return [2 * i / (count - 1) - 1 for i in range(count)]
    marks = [NormalDist().inv_cdf((i + 0.5) / count) for i in range(count)]
    return [mark / marks[-1] for mark in marks]

def rounded(weights, bits=4, block=64, crowded=True):
    """Store each block as its largest size plus one small code per weight; return what comes back."""
    levels, back = level_table(bits, crowded), []
    for start in range(0, len(weights), block):
        part = weights[start:start + block]
        size = max(map(abs, part)) or 1.0
        back += [size * min(levels, key=lambda level: abs(level - w / size)) for w in part]
    return back
```

On 6,400 numbers drawn from a bell curve of spread 1, the typical error (root of the mean square) is:

| Bits | Evenly spaced levels | Crowded levels |
| --- | --- | --- |
| 8 | 0.006 | 0.015 |
| 4 | 0.098 | 0.091 |
| 3 | 0.208 | 0.188 |
| 2 | 0.489 | 0.454 |

At 4 bits and below, crowding the levels where the weights are helps, by some 7 to 10%. With 256 levels to spend, the even ones win: this toy's outermost crowded levels are left far apart. The real scheme differs in its details, and also rounds the block sizes themselves, which saves about a third of a bit per weight.

While the model runs, the 4-bit weights are turned back into 16-bit numbers for the arithmetic, and the adapters are kept at 16 bits throughout. The adapter is trained beside the *rounded* model, so it can make up for some of the rounding. In the toy, a rank-4 adapter trained beside a 4-bit table reached 0.409 on house replies, against 0.407 beside the exact table.

There is a trap at the end of that road. Suppose you merge the adapter into the 4-bit table and round the result to 4 bits again, so as to ship one small file. In the toy the loss went from 0.409 to 0.441: the second rounding moved every number to one of sixteen levels again, and many of the adapter's changes were smaller than the gap between two levels. So the rule is to test the exact file you will serve, after the last conversion and not before it.

## One base, many adapters

Return to the arithmetic of files. The adapters in the table above hold 16.8 million numbers, about 34 MB at 2 bytes each, beside a 16 GB base. Suppose the contact centre serves forty landlords, each with its own house style. Forty full models would be 640 GB. One base and forty adapters is 17.3 GB, and all forty can share the machine's memory, with each request naming the adapter it wants.

![One wide block for the shared base model at 16 GB with three thin adapter strips of 34 MB above it, each fed by its own landlord's requests; a fourth strip bears a different fingerprint and is refused](05-many-adapters.svg)
<p align="center">Figure 10: One base in memory, a thin strip for each customer, and a check that they belong together</p>

That arrangement brings its own duties.

**Requests for different adapters should still share a batch.** Good servers can do this: each row of the batch goes through the common layer together, and its own adapter's small detour separately. A server that cannot will run forty short queues, and the machine will spend its day waiting. Ask before you design around it.

**The wrong adapter is a data leak.** If landlord 12's reply is written by landlord 31's adapter, the tone will be off at best, and at worst the reply contains a phrase that belongs to somebody else. The choice of adapter must come from the signed-in customer's record, never from a field in the request.

**An adapter belongs to one exact base.** Its numbers are corrections to particular numbers. Put it beside a newer version of the same model and no error appears; the shapes still fit. Quality falls, by a little or by a lot. In the toy, moving a house-style adapter to a base trained on slightly different text cost 3%, which nobody would notice until the monthly review. So give the base a fingerprint, store it with the adapter, and refuse a mismatch.

```python
import hashlib

def fingerprint(weights):
    """A short name for exactly these numbers, so that an adapter can say which model it was made for."""
    digest = hashlib.sha256()
    for row in weights:
        digest.update(repr([float(x) for x in row]).encode())
    return digest.hexdigest()[:12]

def attach(model, adapter, made_for):
    """Put an adapter on a model, but only on the model it was trained beside."""
    found = fingerprint(model.table)
    if found != made_for:
        raise ValueError(f"this adapter was trained on {made_for}, not on {found}")
    joined = deepcopy(model)
    joined.adapter = adapter
    return joined
```

Adapters are additions, so two of them can be applied together by adding both changes. In the toy, `forbid` on top of a house-style adapter took the share of replies naming a day from 2% to 0.1% and left the loss on house replies unchanged at 0.43. It worked because the two changes pull on different words. When they pull on the same ones, the sum is something neither was trained to be, and it has to be tested as a new model.

## Learning from preferences

Sometimes it is hard to write the best answer and easy to say which of two is better. The association's officers find it tedious to write a perfect reply from scratch, but quick to look at two drafts and pick one. Collect pairs and train the model to favour the chosen one.

There are two common routes. The older one trains a separate *reward model* to score answers from the pairs, then uses reinforcement learning to make the main model write answers that score well. The simpler one, *direct preference optimisation* (DPO, Rafailov and colleagues, 2023), skips the reward model: for each pair it raises the probability of the chosen answer and lowers that of the rejected one, measured against a frozen copy of the starting model, the *reference*. The comparison with the reference stops the model drifting too far from what it was.

```python
from math import log1p

def preference_loss(chosen, rejected, ref_chosen, ref_rejected, beta=0.1):
    """Direct preference optimisation for one pair. Arguments are log probabilities of whole answers."""
    margin = beta * ((chosen - ref_chosen) - (rejected - ref_rejected))
    return max(-margin, 0.0) + log1p(exp(-abs(margin)))
```

The margin measures how much more the model has come to favour the chosen answer than the rejected one, compared with where it started. The loss is $-\ln \sigma(\text{margin}) = \ln(1 + e^{-\text{margin}})$; the last line computes the same value in a form that cannot overflow for large margins. `beta` controls how far the model may move from the reference: a larger beta makes the same shift count for more, so the push fades sooner.

At the start the model *is* the reference, the margin is 0 and the loss is $\ln 2 = 0.693$. Suppose that after some training the chosen reply's log probability has risen from −42.0 to −38.0 and the rejected one's has fallen from −40.0 to −46.0. The margin is $0.1 \times (4 - (-6)) = 1.0$, and the loss is $\ln(1 + e^{-1}) = 0.313$. Training keeps widening the gap, with less and less push as it grows.

Notice that the formula never asks for the chosen answer to become likely. It asks for the *gap* to grow. Keep that in mind for the experiment.

```python
def steps_of(reply):
    """The (word before, word after) steps by which a model writes this reply."""
    return list(zip(["<desk>", *reply], [*reply, "<end>"]))

def log_chance(model, reply):
    """The log probability that the model writes exactly this reply."""
    return sum(log(max(model.odds(before)[model.at[after]], 1e-300)) for before, after in steps_of(reply))

def push(model, reply, strength, rate):
    """Make a whole reply likelier, or less likely if the strength is negative."""
    for before, after in steps_of(reply):
        error = [strength * p for p in model.odds(before)]
        error[model.at[after]] -= strength
        model.nudge(before, error, rate)

def prefer(model, reference, pairs, rate, rng, beta=0.1):
    """One pass of direct preference optimisation over (chosen, rejected). Returns the average loss."""
    if not pairs:
        raise ValueError("no pairs to learn from")
    total = 0.0
    for chosen, rejected in rng.sample(pairs, len(pairs)):
        now = log_chance(model, chosen), log_chance(model, rejected)
        then = log_chance(reference, chosen), log_chance(reference, rejected)
        total += preference_loss(*now, *then, beta)
        margin = beta * ((now[0] - then[0]) - (now[1] - then[1]))
        strength = beta / (1 + exp(min(margin, 700)))       # fades as the margin grows
        push(model, chosen, strength, rate)
        push(model, rejected, -strength, rate)
    return total / len(pairs)
```

`push` makes a reply more or less likely, one word at a time, through the same `nudge` as before. `prefer` pushes the chosen reply up and the rejected one down with equal strength.

### An experiment with a surprise in it

Start from a half-trained desk, `fine_tuned(BASE, EXAMPLES[:40])`, which still names a day in 34% of its replies. Let it write drafts two at a time, and let a made-up officer choose whenever exactly one of the two names a day. The officer always takes the other one.

```python
def picked_pairs(model, count, better, rng):
    """Draw two drafts at a time and keep the pairs where the officer has a reason to choose."""
    pairs = []
    for _ in range(200 * count):
        if len(pairs) == count:
            return pairs
        first, second = write_reply(model, rng), write_reply(model, rng)
        if better(first) != better(second):
            pairs.append((first, second) if better(first) else (second, first))
    raise ValueError("the drafts are too alike: hardly any pair differs in what the officer looks at")

DAYS = set(SLOTS["day"])
names_no_day = lambda reply: DAYS.isdisjoint(reply)
```

Six passes over 200 such pairs, at rate 0.3 and beta 0.1:

| Pass | DPO loss | Log probability: chosen | Rejected | Replies naming a day | Words per reply |
| --- | --- | --- | --- | --- | --- |
| 0 | 0.693 | −21.4 | −34.0 | 34% | 19.6 |
| 1 | 0.673 | −21.9 | −35.9 | 20% | 11.2 |
| 2 | 0.628 | −22.8 | −37.9 | 12% | 9.7 |
| 4 | 0.588 | −23.2 | −39.5 | 11% | 9.1 |
| 6 | 0.558 | −23.6 | −40.9 | 9% | 8.9 |

By the numbers one usually watches, this is a success. The loss falls at every pass and the days are going. Now read what the model writes:

```text
thank you for telling us about rain tomorrow .
your letter .
we are sorry about the tap .
```

![Two lines over six passes, both going down: the chosen replies' log probability from minus 21.4 to minus 23.6 and the rejected replies' from minus 34.0 to minus 40.9, with the widening gap between them shaded](05-both-fall.svg)
<p align="center">Figure 11: The gap grows while both sides fall. The probability has gone somewhere nobody chose</p>

Two things went wrong, and both are known from large models.

The first is in the third column. The *chosen* replies became less likely as well. The pair share most of their words, so pushing the rejected reply down drags the chosen one with it, and the loss is content so long as one falls faster than the other. Razin and colleagues (2024) call this *likelihood displacement*, and they show what it can cost: after preference training on examples of refusing unsafe requests, one model they tested refused *less* often than before, 33% of the time instead of 74%. The probability that left both answers had gone to a third.

The second is length. The replies shrank to nine words. Why? In these pairs the rejected drafts averaged 24.6 words and the chosen ones 18.5, simply because a longer reply has more chances to mention a day. The officer cared about days. The data also said "shorter is better", and training believed it.

### What helped

Two repairs, tried separately on the same starting model:

| Six passes of | Naming a day | Words per reply | Loss on house replies |
| --- | --- | --- | --- |
| The original pairs | 9% | 8.9 | 0.68 |
| Pairs whose two drafts differ by at most 2 words | 6% | 9.6 | 0.60 |
| The original pairs, plus one pass over the 40 examples each time | 9% | 18.5 | 0.44 |

Matching the lengths was not enough here: the replies still shrank, only more slowly. The second repair worked. Keeping some supervised examples in the mixture gives the freed probability somewhere sensible to go, because each pass says again what a whole good reply looks like.

So watch three numbers in any preference run, none of which is the loss: the log probability of the *chosen* answers, which should not sink far; the average length; and your own task score on answers the model writes freely.

### Marks without pairs

Pairs are not always what you have. The officers' screen has a thumbs-up and a thumbs-down, which mark single drafts. Ethayarajh and colleagues (2024) designed a method for exactly that, KTO, which moves each marked answer up or down relative to the reference without needing its opposite. It suits a product where feedback trickles in one draft at a time. Its weakness is the marks themselves. People press the thumb when they are pleased or annoyed, seldom when a reply was merely all right, and one keen officer can supply half of the data.

## What the choices reward

Check what the choices reward. If people prefer longer answers, you will get longer answers, whether or not they are better. People also tend to prefer confident answers, answers that agree with them, and whichever draft was shown first. Sharma and colleagues (2023) found both human judges and the preference models trained on them sometimes choosing an agreeable answer over a correct one. Measure before you train.

```python
def share_longer(pairs):
    """Share of (chosen, rejected) pairs where the chosen answer has more words; ties ignored."""
    decided = [len(c.split()) > len(r.split()) for c, r in pairs if len(c.split()) != len(r.split())]
    if not decided:
        raise ValueError("every pair is the same length")
    return sum(decided) / len(decided)
```

If the drafts in a pair were equally likely to be the longer one, a value near 0.5 is what you would expect. On the association's first 400 pairs it was 0.78: officers were picking the reply that explained more, even when the extra explanation was padding. The fix is in the collection, not the training: show drafts of similar length, randomise which appears first, and give a short checklist (did it answer the question, did it promise nothing it should not) so that the choice is about the right things.

The second round was run like this. An officer sees the tenant's message and two drafts, left and right at random, whose lengths differ by at most a fifth. Before choosing she ticks, for each draft, whether it answers the message, promises nothing, and asks for what is missing. Then she picks left, right, or "no real difference", and the third button matters most: without it, a coin toss is recorded as an opinion. Every twentieth pair is one she has already judged, sides swapped. Officers agreed with their own earlier choice 88% of the time, which sets the limit on what any model could learn from them. In the new 400 pairs the longer draft won 54% of the time.

The same function gives 0.37 on the made-up officer's pairs above. Either side of a half is a warning.

### Following a proxy off a cliff

The older route has a danger of its own, and it is worth a small experiment because it appears wherever a score stands in for a judgement.

Let a draft be two numbers: how many useful points it makes, and its length. An invented officer values the useful points and likes replies of about 45 words. Most drafts are shorter than that, so among ordinary drafts the longer one is usually better. A reward model that can only add up weights learns from 1,000 of the officer's choices.

```python
def made_up_draft(rng):
    """A draft reply reduced to two numbers: useful points in it, and its length in words."""
    return {"useful": rng.randint(0, 4), "words": round(exp(rng.gauss(3.3, 0.5)))}

def true_worth(draft):
    """What a draft is really worth: useful points, less a penalty for straying from 45 words."""
    return draft["useful"] - ((draft["words"] - 45) / 25) ** 2

def fit_reward(pairs, rate=0.02, passes=30):
    """Learn a score from choices: the gap between two scores is the log odds of the choice."""
    if not pairs:
        raise ValueError("no choices to learn from")
    names = sorted(pairs[0][0])
    size = {n: max(abs(draft[n]) for pair in pairs for draft in pair) or 1 for n in names}
    weight = dict.fromkeys(names, 0.0)
    for _ in range(passes):
        for chosen, rejected in pairs:
            step = {n: (chosen[n] - rejected[n]) / size[n] for n in names}
            surprise = 1 / (1 + exp(sum(weight[n] * step[n] for n in names)))
            for n in names:
                weight[n] += rate * surprise * step[n]
    return {n: weight[n] / size[n] for n in names}

def score(weight, draft):
    return sum(weight[n] * draft[n] for n in weight)
```

The learnt weights are 0.83 per useful point and 0.016 per word. The score agrees with the officer's choice 77% of the time, which would pass most reviews. Then use it: write $n$ drafts and keep the one it likes best, averaged over 400 rounds.

| Drafts to choose from | Reward model's score | True worth | Words in the winner |
| --- | --- | --- | --- |
| 1 | 2.12 | 1.27 | 30 |
| 4 | 3.39 | 2.68 | 34 |
| 16 | 4.00 | 3.35 | 45 |
| 32 | 4.16 | 3.29 | 54 |
| 64 | 4.36 | 2.12 | 67 |
| 256 | 4.71 | −0.45 | 90 |
| 1,024 | 5.08 | −5.37 | 115 |

![Two curves against the number of drafts: the reward model's score climbs steadily to five, while the true worth rises with it to about 3.4 at sixteen drafts, then turns and falls to minus five](05-proxy-and-truth.svg)
<p align="center">Figure 12: Up to a point the score leads you somewhere better. Past it, the score rises and the replies get worse</p>

With up to 16 drafts, following the score is a real improvement. After that the useful points are used up, and the only way left to please the score is to be longer. The officers never saw a 115-word draft, so nothing in their choices says that it is dreadful. Gao and colleagues (2022) measured this same shape with real reward models, both for picking the best of many and for reinforcement learning.

Three habits follow. Do not optimise hard against a learnt score. Keep judging fresh samples by hand while you do. And whenever you can, show people drafts from the *current* model, so that the strange new ones it has started to write are among those they judge. This is also the job of the reference in DPO and of the similar penalty in the older route: they keep the model near the region where the judgements were made.

## When code can mark the answer

Some answers need no opinion. JSON parses or does not; a total adds up or does not; a test passes or fails. Then the model can write several answers, a program can mark each, and training can push towards the better ones. This is reinforcement learning with a grader you can check, and it has become a common way to improve mathematics and programming.

A well-described version is GRPO, from the DeepSeekMath paper (Shao and colleagues, 2024). For each question, let the model write a *group* of answers and mark them all. An answer's push is its mark minus the group's average, divided by the group's spread. Answers above the average are made likelier, answers below it less likely, and a group in which all do equally well teaches nothing. The full method also limits how far one step may go and adds a penalty for leaving the reference. The toy keeps the core.

```python
from math import sqrt

def learn_from_marks(model, mark, steps, rng, rate=0.3, group=8):
    """Write a group of replies, mark them in code, push up those above the group's average."""
    if group < 2:
        raise ValueError("a reply can only be compared with others: use a group of 2 or more")
    for _ in range(steps):
        replies = [write_reply(model, rng) for _ in range(group)]
        marks = [mark(reply) for reply in replies]
        mean = sum(marks) / group
        spread = sqrt(sum((m - mean) ** 2 for m in marks) / group)
        if spread == 0:
            continue                                  # all alike: nothing to learn from
        for reply, m in zip(replies, marks):
            push(model, reply, (m - mean) / spread / group, rate)
```

It works, and that is where the trouble starts, because it will find whatever the grader forgot to say. Here are three graders for the half-trained desk, each run for 400 steps with groups of 8. Every one was meant to say "a good house reply with no day in it".

| A reply passes if | Passes before | Passes after | Commonest reply afterwards |
| --- | --- | --- | --- |
| It names no day | 66% | 96% | "we are sorry about the tap ." |
| It names no day, and says "call" and "arrange" | 30% | 94% | "... a glazier will call to arrange it . a glazier will call to arrange it . a glazier will call ..." and so on, seven times over |
| It names no day, says "arrange" exactly once and has at most 30 words | 18% | 94% | "we will call to arrange it ." |

The first grader was satisfied by saying nearly nothing. The second was satisfied by repetition. The third got a sentence that breaks no rule, thanks nobody, names no trade, and is the same for every tenant: of 300 replies, 249 were identical. Meanwhile the loss on real house replies climbed from 0.54 to 1.18.

The model did not cheat. It was asked for a mark and it earned the mark. A grader that will be trained against needs to be written like a security check, by somebody asking what else would pass it. Four working rules:

1. Before training, try to beat your own grader by hand for ten minutes. You will manage it.
2. Mark several independent things and look at each mark separately, so that a gain in one cannot hide a loss in another.
3. During the run, count the distinct replies. When they collapse, stop.
4. Keep a second measure that training never sees. Here it was the loss on held-out house replies, and it gave the game away each time.

For the repairs desk, code can mark the shape of the JSON, the trade and priority on labelled reports, the length and the absence of days. It cannot mark warmth. So the association used supervised examples for the reply, and no reinforcement learning at all.

## Learning from a larger model

You can have a large model answer many real inputs and train a small one on the results. This is called *distillation*. For a narrow task the small one may come close at a fraction of the cost. Check that the provider's terms allow it, and check the answers, because the small model will also learn the large one's mistakes.

For the repairs desk, the large model with its long prompt drafts answers for 6,000 past reports. Every draft goes through `audit_example`; staff spot-check a random 10% and every emergency; drafts that disagree with the officer's original priority are reviewed by a person. About 5,100 survive. The small model trained on them reaches nearly the large model's priority accuracy on the test set, and it has learnt the large model's habit of opening every reply with "Thank you for getting in touch", which the officers find stiff. The teacher's style is part of the lesson whether you want it or not.

Distillation is often the most practical route when you have plenty of real inputs but few written answers, because a model can write answers in bulk and people only need to check them. Mix in human-written examples for the hardest cases, where the teacher is least reliable.

### Copying the odds, not only the words

The name comes from a paper by Hinton, Vinyals and Dean (2015), and what they passed from teacher to student was more than answers. A teacher that says "plumber 0.55, roofer 0.40, joiner 0.05" has told the student that this is nearly a roofer's job. The bare answer, "plumber", throws that away. In a speech experiment in that paper, a model trained on 3% of the data reached 44.5% of frames correct from the usual hard labels, and 57% from the teacher's odds.

When the teacher is nearly certain, its small probabilities are too small to matter. So the paper raises the *temperature* for both models while training: divide the scores by a number above 1, which keeps the order and lifts the small ones. (Chapter 1 used the same dial for sampling.) Because this also weakens the pull of the soft targets by the square of the temperature, they multiply it back.

```python
def copy_odds(student, teacher, examples, rate, rng):
    """One pass of distillation: match the teacher's odds at every graded step, not just its word."""
    for tokens, graded in rng.sample(examples, len(examples)):
        for before, counts in zip(tokens, graded[1:]):
            if counts:
                error = [p - q for p, q in zip(student.odds(before), teacher.odds(before))]
                student.nudge(before, error, rate)

def softened(odds, heat):
    """The same odds at a higher temperature: the order stays, the small ones become visible."""
    if heat <= 0:
        raise ValueError("the temperature must be above 0")
    powers = [(p / max(odds)) ** (1 / heat) for p in odds]
    return [p / sum(powers) for p in powers]
```

`softened([0.9, 0.08, 0.015, 0.005], 2)` gives 0.67, 0.20, 0.09 and 0.05: the runners-up can now be heard.

In `copy_odds` the error is the student's odds minus the teacher's, at every step of a reply. That is the only change from `study`. Here is what it buys. The teacher is a table model trained on 300 conversations, which scores 0.404 on held-out house replies. Students start from `BASE` and see only replies the teacher wrote, for 20 passes:

| Teacher's replies seen | Student copies the words | Student copies the odds |
| --- | --- | --- |
| 5 | 0.97 | 0.91 |
| 10 | 0.71 | 0.64 |
| 20 | 0.54 | 0.50 |
| 50 | 0.44 | 0.43 |
| 200 | 0.42 | 0.41 |

With few examples, the odds are worth having; with many, the words catch up, because enough draws reveal the odds anyway. That is good news for you, since a hosted teacher usually gives you words and at most a handful of probabilities. Kim and Rush (2016) studied that case for translation, training the student simply on the sentences the teacher wrote, and got a student that ran about ten times faster with little loss.

### Whose sentences should the student practise on?

There is a gap between copying and doing. A student trained on the teacher's replies has only ever continued the *teacher's* beginnings. In use it continues its own, and after one clumsy word it is somewhere no lesson covered. A method called GKD (Agarwal and colleagues, 2023) closes the gap by letting the student write, and asking the teacher what it would have done at each point of the student's own text. It needs a teacher whose odds you can read, so in practice a model you run yourself.

You can take the lesson without the method. Have the first student write replies to a thousand fresh reports, let the teacher or an officer correct them, and add the corrected ones to the second round. The corrections land exactly where this student stumbles.

The teacher does not have to be another model, either. Askell and colleagues (2021) trained a model to behave, with no prompt, as it had behaved with a long one, and called it *context distillation*. The repairs desk's project is a relative of that: the teacher is the same task with thirty examples in front of it.

### Which method for which evidence

With distillation the main methods are all on the table. What usually decides between them is the evidence you have and not the behaviour you want.

| What you have | Method | What to watch |
| --- | --- | --- |
| Hundreds of good answers | Supervised fine-tuning, with an adapter | Validation score, then general requests |
| Many inputs, few answers, a strong model that does the task | Distillation | The teacher's blind spots, slice by slice |
| People who can choose but not write | Preference pairs, after supervised training | Length, and the chosen answers' probability |
| Thumbs on single drafts | An unpaired preference method | Who presses the thumb, and when |
| A program that can mark any answer completely | Reinforcement learning with that grader | Distinct outputs, and a measure it never sees |
| Millions of words and no answers | Continued pre-training | Whether the base had any of the language or field |
| None of these | A better prompt, while you collect | |

They also have a natural order. Supervised training comes first, because the others need a model that already writes sensible drafts: preferences between two bad answers teach little, and a group of answers that all fail gives a grader nothing to push towards. Many projects end after the first row, and rightly.

### What does not come across

Gudibande and colleagues (2023) trained small models on the answers of much stronger ones and had people compare them. At first the results looked excellent; the students had picked up the teacher's confident, well-organised manner. On tests of knowledge and reasoning outside the imitated tasks, the gap had barely moved.

Read that beside the repairs desk and the difference is plain. Sorting reports into six trades and three priorities, in one style, is a narrow task with thousands of on-topic examples. Imitation works. "Make our small model as good as the large one, in general" is the version that fails, and it fails while looking good.

Mistakes do come across, faithfully. One experiment with the priority net: its teacher was trained on data in which every report with the word "gas" had been marked routine. The teacher's overall accuracy was still 99%. Three students, each trained on 2,000 of its labels, reached 95% to 97% overall. On 86 reports mentioning gas, all of them emergencies, they were right 5%, 1% and 29% of the time.

Each student's lessons had held between four and nine gas reports, all marked wrong. Putting ten correct ones in their place brought the three students to between 95% and 100%. Adding the ten correct ones *without* taking the wrong ones out brought them only to between 72% and 79%. So find the bad examples; do not try to outvote them. Nothing in the averages would have led anyone to look, which is why every emergency draft was read by a person, and why a test set needs a slice for each thing you could not bear to miss.

## Did it work?

Compare with the original on your task *and* on general ability, because a model can get better at one and worse at everything else.

On the task, use the held-out homes and report more than accuracy.

```python
from collections import Counter

def priority_report(gold, predicted, labels=("emergency", "urgent", "routine")):
    """Accuracy, recall for each label, and the confusion counts (true, predicted) -> n."""
    if len(gold) != len(predicted) or not gold:
        raise ValueError("need two equally long, non-empty lists")
    confusion = Counter(zip(gold, predicted))
    recall = {}
    for label in labels:
        total = sum(n for (true, _), n in confusion.items() if true == label)
        recall[label] = confusion[label, label] / total if total else None
    accuracy = sum(confusion[label, label] for label in labels) / len(gold)
    return {"accuracy": accuracy, "recall": recall, "confusion": dict(confusion)}
```

The held-out set has 300 reports: 20 emergencies, 80 urgent and 200 routine. The fine-tuned model marks 18 emergencies correctly and calls 2 urgent; gets 66 urgent right, calling 10 routine and 4 emergency; and gets 182 routine right, calling 17 urgent and 1 emergency. Its accuracy is $(18 + 66 + 182) / 300 = 0.887$, and its emergency recall is $18 / 20 = 0.90$.

| | Large model, long prompt | Fine-tuned small model |
| --- | --- | --- |
| Priority accuracy | 0.873 | 0.887 |
| Emergency recall | 0.95 (19 of 20) | 0.90 (18 of 20) |
| Trade accuracy | 0.91 | 0.93 |
| Replies passing the checklist | 0.84 | 0.92 |
| Typical response time | 4 s | 0.7 s |

The numbers in the table are illustrative, and with only 20 emergencies the difference between 19 and 18 is a single report, too few to separate the two models with any confidence. The accuracies are close as well: 0.873 and 0.887 are 262 and 266 reports out of 300, four apart. What the table does show is that the small model is not clearly worse at anything except, possibly, the thing that matters most. Look at the reports themselves. One missed emergency read "smell in the hallway, probably the bins again", which was a gas leak. The association adds a simple rule that runs before any model, flagging words such as gas, smell, smoke, sparks, burning, flood and no heating for immediate human review; "smell" also catches plenty of reports about bins, and a few extra checks a day is a fair price. It also adds forty more gas-smell examples to the next training set.

### What twenty emergencies can tell you

Suppose the model finds 18 of 20. How bad could it really be? Ask it the other way round: if the true miss rate were some value, how often would a test of 20 look this good?

```python
from math import comb

def chance_of_at_most(misses, cases, miss_rate):
    """The chance of seeing at most this many misses if each case is missed at this rate."""
    return sum(comb(cases, k) * miss_rate ** k * (1 - miss_rate) ** (cases - k) for k in range(misses + 1))

def cases_needed(recall, misses=0, sure=0.95):
    """How many true cases a test must hold, with at most `misses` missed, to claim this recall."""
    if not 0 < recall < 1 or not 0 < sure < 1:
        raise ValueError("recall and sureness must lie strictly between 0 and 1")
    cases = misses + 1
    while chance_of_at_most(misses, cases, 1 - recall) > 1 - sure:
        cases += 1
    return cases
```

`chance_of_at_most(2, 20, rate)` gives 0.68 for a true miss rate of 10%, 0.21 for 20%, and 0.05 for 28%. So a model that misses more than a quarter of all emergencies would still, one time in twenty, pass this test as well as ours did.

![A falling curve: the chance that a test of 20 emergencies shows at most two misses, against the true miss rate; it passes 0.68 at 10 per cent and 0.05 at 28 per cent, where a dashed line marks the largest rate the test cannot rule out](05-twenty-emergencies.svg)
<p align="center">Figure 13: Eighteen out of twenty is compatible with a model that misses 28% of emergencies</p>

Turned round once more, it becomes a shopping list. To claim a given recall with 95% confidence you need this many true emergencies in the test:

| Claim | If none is missed | If one is missed | If two are missed |
| --- | --- | --- | --- |
| Recall above 0.90 | 29 | 46 | 61 |
| Recall above 0.95 | 59 | 93 | 124 |
| Recall above 0.98 | 149 | 236 | 313 |

At six or seven emergencies in a hundred reports, 124 of them means reading about 1,900 reports, or finding them on purpose. The association went through the out-of-hours log and built a separate *emergency set* of 150. It is used for recall and nothing else, because its mix is not the natural one. Chapter 7, Judging Open Answers, has the matching arithmetic for comparing two systems on the same questions and for the reply scores.

### The rest of the comparison

**General ability.** Keep a few dozen requests unrelated to repairs: summarising a complaint letter, answering in Welsh, a simple question about the tenancy agreement written in the prompt. If the fine-tuned model has become worse at them, it has started to forget. For a single-task model that only ever sees repair reports, a little forgetting is acceptable. For a model that does several jobs, it is not; fewer epochs, a lower learning rate, an adapter or some general examples mixed into training all reduce it.

**The prompt you keep.** A tuned model still needs its short instructions, word for word as in training. They tell it which job this is, and they carry what must stay changeable, such as the 4-hour commitment. Test a small edit to them as well. If changing "within 4 hours" to "within 2 hours" in the instructions no longer changes the replies, the model has learnt the sentence instead of the instruction, and some training examples should have carried other values there.

**Refusals.** Qi and colleagues (2023) found that fine-tuning can weaken the safety behaviour a model arrived with, even when the training examples are harmless, and that ten chosen to do so can undo most of it. Whoever built the base model tested the base model, not yours. Run a set of requests that ought to be refused before and after training, and treat a drop as a failed release. If customers can supply training data, as with one adapter per landlord, screen what they supply.

**Against the right rival.** Compare with the best prompt you can write *today* on a small base model, and not with last year's prompt. In the association's bake-off the untuned small model with twelve well-chosen examples scored 0.85 on priority. Fine-tuning's true gain was about four points and shorter prompts, and that is the figure that went to the board.

## Keep the rule outside the model

In the autumn the association changes its policy. After an electrical fire in another borough, any electrical fault becomes an emergency, and so does any leak in a home with a baby or an ill person. In a document, that is two lines. The model's priorities, though, came from three years of decisions made under the old rules.

The toy can show what that costs. With the old rules, 800 made-up reports were labelled with priorities and a net was trained on them directly. A second design used the same 800 reports, but the labels were the *signs*: is there water, is there an electrical fault, is anyone vulnerable. Six small yes-or-no nets, one per sign, and then `decide` applies the written rules in code.

| | Old rules: accuracy / emergency recall | New rules: accuracy / emergency recall |
| --- | --- | --- |
| One net that gives the priority | 0.941 / 0.48 | 0.888 / 0.27 |
| Nets that give the signs, rules in code | 0.987 / 0.90 | 0.988 / 0.95 |

![Two routes from a report to a priority: in the upper one a single model holds the rule inside it and a policy change means relabelling and retraining; in the lower one a model reports signs and a short rule list outside it decides, and a policy change edits the list](05-signs-then-rule.svg)
<p align="center">Figure 14: Teach the model to see. Let the policy decide</p>

When the policy changed, the first design had to be retrained, after somebody had found and corrected the 61 labels in 800 that the new rules had made wrong. The second needed the rule list edited. Nothing was trained.

The second design was also better *before* the change, which was not the point of the experiment and is worth understanding. "Water and electrical together" is rare, so the direct net saw few examples of it. "Water" is common and "electrical" is common, so each sign was learnt from plenty, and the code combined them perfectly. Splitting a rare judgement into common observations is a way of getting more from the same reports.

There are two prices. The labelling is slower, since an officer now answers six questions and not one. And it works only where the rule can be written down. "Which of these two replies is kinder?" has no rule list.

For the repairs desk the case is close to a requirement. In England, social landlords have had fixed legal time limits since 27 October 2025 for emergency hazards and for significant damp and mould, and the list of hazards was extended on 30 November 2026. Emergencies must be made safe within 24 hours, and other significant hazards investigated within ten working days, with the needs of the people in the home taken into account. (That is a summary as the guidance stood in December 2026. Read the current text, and take advice, before you build on it.) A rule with a date of commencement belongs in code with a version number, where it can be tested, shown to a regulator, and changed on the right day.

So the association's second model gives the trade, the signs and the reply. A forty-line function gives the priority.

## What the model can repeat

A model can reproduce rare strings from its training data. The effect has a measure. Carlini and colleagues (2019) planted made-up secrets, *canaries*, in training text. Afterwards they asked how highly the trained model ranked the planted secret among all the secrets of the same form that it might have been. If it stands at place $k$ among $N$ possibilities, its *exposure* is $\log_2 N - \log_2 k$. A secret the model knows nothing about has a median exposure of 1 bit, and one it would guess first has the largest possible.

```python
from math import log2

def exposure(place, possible):
    """Bits by which a model narrows down a secret: 0 for no help, log2(possible) for a first guess."""
    if not 1 <= place <= possible:
        raise ValueError("place must be between 1 and the number of possible secrets")
    return log2(possible) - log2(place)

def place_of_code(model, code, after="is"):
    """Where a number stands if a model's guesses at all numbers of that length are sorted, best first."""
    odds = {word: [model.odds(word)[model.at[d]] for d in "0123456789"] for word in [after, *"0123456789"]}
    totals = {"": (after, 0.0)}
    for _ in code:
        totals = {text + d: (d, total + log(odds[last][int(d)]))
                  for text, (last, total) in totals.items() for d in "0123456789"}
    ours = totals[code][1]
    better = sum(total > ours + 1e-9 for _, total in totals.values())
    level = sum(abs(total - ours) <= 1e-9 for _, total in totals.values())
    return better + (level + 1) / 2
```

Try it on the table model. Each of 100 training replies ends with its own random four-digit job number, "your job number is 4 7 1 9 .", using the helper below. One further conversation carries the canary, and it is repeated a given number of times, as happens when the same letter is in the archive more than once.

```python
def with_job_number(example, number):
    """The same example, with 'your job number is ...' before the end of the reply."""
    tokens, graded = example
    extra = [*"your job number is".split(), *number, "."]
    return [*tokens[:-1], *extra, "<end>"], [*graded, *[True] * len(extra)]
```

| Copies of the canary among the 100 others | Median place among 10,000 | Exposure at that place, in bits |
| --- | --- | --- |
| 0 | 3,450 | 1.5 |
| 1 | 935 | 3.4 |
| 2 | 123 | 6.4 |
| 3 | 29 | 8.4 |
| 4 | 6 | 10.7 |
| 6 | 1 or 2 | 12.7 |
| 10 | 1 | 13.3, the most there can be |

![Exposure in bits against the number of copies: from 1.5 with none it rises steeply to 8.4 at three copies and flattens at the ceiling of 13.3 by ten](05-exposure.svg)
<p align="center">Figure 15: Every extra copy makes the next guess easier (medians of 12 runs)</p>

A single copy already moves the number up the list. With six copies, someone who can ask the model for its best guess has it in a couple of tries. And this is a model that remembers one word back. Larger ones hold more, not less.

To use canaries on a real model, invent a few strings of the form you fear, such as "ring Mrs Vale on 0117 496 0143", put each into the training set in a different number of copies, and after training compare the loss the model gives them with the loss it gives a thousand similar strings that were never there. If yours stand out, so would a real tenant's number that slipped through. The test tells you something about your *settings*, and it tells you whether the clean-up needs to be better.

Two defences do most of the work. Remove the private details before training. And remove duplicates, since the table above is a picture of what they do.

Then there is the person who asks to be forgotten. In the United Kingdom, the data protection regulator's guidance, under review at the time of writing, expects an organisation normally to be able to act on a request to erase one person's data from a *training set*. The model itself need not be deleted for that, unless it contains or reveals the data. If it does, retraining may be the only honest answer, because a filter on the output leaves the data where it was. That is the strongest argument for keeping personal details out in the first place, and for a build process that can produce the model again from its files in a day.

## Training again

When a better base model appears, you will want to train again, so keep your examples and scripts in good order. They last longer than any model. That is no figure of speech: during 2026 one large provider closed its self-service fine-tuning, leaving existing tuned models to run only until their base models retire. A team with its examples in a clean file can train somewhere else. A team with only a model name has to start from the beginning.

**Version everything together**: the training examples, the audit rules, the instructions, the settings, the base model's name and the test results. When a priority decision is questioned in six months, you should be able to say which model made it and what it was trained on.

**Watch for drift.** Reports change with the seasons: heating failures in winter, damp and mould in autumn. Track the share of staff changes by trade and month. A rise in one trade is a signal to look at recent reports and perhaps retrain.

### On last month's cases only?

It is tempting to give the running model a quick top-up on whatever is new. The priority net shows what that does. It was trained on 1,200 mixed reports, and then given 300 more that all mention water, because water is what November brought.

| | Water reports | Heating reports | Routine reports | Everything |
| --- | --- | --- | --- | --- |
| Before the top-up | 0.75 | 0.90 | 1.00 | 0.96 |
| Topped up on 300 water reports | 0.99 | 0.84 | 0.25 | 0.42 |
| Topped up on those and 60 old ones | 0.97 | 0.85 | 0.98 | 0.91 |
| Trained again from the start on all 1,500 | 0.97 | 0.91 | 1.00 | 0.98 |

After the plain top-up, three routine reports in four were called something else, because 300 lessons in a row had said that nothing is ever routine. Replaying 60 old reports repaired most of it. Starting again from the base model with everything was best, and for a few thousand examples the machine time is small beside the hours spent checking them. Top-ups are for when you cannot afford that.

### On your own model's drafts?

Every time an officer changes the model's priority, that report is a candidate training example, and exactly the kind the model finds hard. Collect them, but have them reviewed before use: an officer in a hurry can be wrong too.

The accepted drafts are the greater danger, since there are so many more of them. An accepted draft may be right. It may also be wrong and unnoticed, and then training on it teaches the model its own mistake with an officer's signature.

```python
def months_of_drafts(start, months, reports, notices, blind, seed=0, keep_accepted=True):
    """Retrain every month on what the staff sent out. Returns the net after each month.

    notices: the chance that an officer corrects a wrong draft. blind: the share of reports
    that an officer labels without seeing a draft."""
    rng = random.Random(seed)
    data = labelled_reports(300, rng)
    nets = [adapted(start, data, passes=10, seed=seed)]
    for _ in range(months):
        for i in range(reports):
            [(words, right)] = labelled_reports(1, rng)
            draft = nets[-1].say(words)
            if i < blind * reports or draft == right or rng.random() < notices:
                label = right
            else:
                label = draft                         # the wrong draft was accepted
            if keep_accepted or i < blind * reports:
                data.append((words, label))
        nets.append(adapted(start, data, passes=10, seed=seed))
    return nets
```

Each month 300 reports arrive, the net drafts a priority, the officer corrects a wrong draft with some probability and otherwise lets it stand, and the net is retrained on everything so far. Averages of three runs, emergency recall on true labels:

| The officers | At release | After 3 months | After 6 months |
| --- | --- | --- | --- |
| Correct every wrong draft | 0.26 | 0.65 | 0.84 |
| Correct 6 wrong drafts in 10 | 0.26 | 0.43 | 0.61 |
| Correct 3 in 10 | 0.26 | 0.39 | 0.45 |
| Correct 3 in 10, and label a random fifth without seeing a draft | 0.26 | 0.41 | 0.56 |

![Emergency recall over six months for four kinds of supervision; attentive officers reach 0.84, those who correct three in ten reach only 0.45, and labelling a fifth of reports blind lifts that to 0.56](05-own-drafts.svg)
<p align="center">Figure 16: The same 1,800 reports teach much or little, depending on how carefully the drafts were read</p>

The same number of reports went into every row. What differed was attention. The last row is the practical advice: every week, have a random share labelled *before* the draft is shown. It improves the training set, and it is the only honest measure of how often officers let a wrong draft through. If that share turns out to be high, the screen needs changing before the model does. Showing the draft second, after the officer has picked a priority, costs a few seconds on each report.

## Reading a training run

A training run prints two columns of numbers for an hour, and people stare at them hoping for a feeling. Here are six printouts, written by hand in the shape such runs take, with what to look at first. Try the diagnosis before reading on.

```text
A   step 10  loss 0.03     step 50  loss 0.02     step 100  loss 0.02
B   step 10  loss 2.91     step 50  loss 2.90     step 100  loss 2.91
C   step 10  loss 1.84     step 50  loss 1.12     step 60   loss 7.93     step 100  loss 7.61
```

**A is too good at the start.** A model that has seen nothing cannot already be sure of your answers. Either the answer is inside the prompt (the officer's decision pasted into the report by an export script), or almost everything graded is fixed scaffolding: the same JSON keys, the same braces, the same greeting. Print one example with its flags, then print the loss token by token. If the four tokens that matter sit at 1.9 among two hundred at 0.001, the average has been hiding the task.

**B is not learning.** Common causes, in the order worth checking: the rate is a hundred times too small; the adapter is attached to layers whose names did not match, so nothing is being trained; or every example was cut before its answer, and the number printed is something left over. Count the trainable numbers. The library will print it, and zero is a possible answer.

**C has blown up.** It was learning, and one step threw it far away. Lower the rate or the adapter's strength first. Then look at the examples in the batch at step 60. One of them is often a monster: a pasted log file, or a reply that is four thousand repetitions of a dash.

```text
D   pass 1: 1.31 1.27 1.25     pass 2: 0.88 0.86 0.87     pass 3: 0.49 0.47 0.48
E   training 0.92     validation 0.61
F   training 0.44     validation 0.47     share of replies passing the checklist: 0.12
```

**D falls in steps**, flat within each pass and lower at the start of the next. The model gains by meeting the *same* examples again, which is recognition and not skill. Look at validation loss now, and expect it to have turned.

**E does better on what it has not seen.** Before celebrating, suspect the validation set. It may be full of near-copies of training examples, or simply easier: shorter reports, or one trade. If training uses dropout, a deliberate noise that is switched off for validation, a small gap of this kind is harmless. A third is not small.

**F has fine losses and terrible answers.** This gap is nearly always between training and use, because the losses are measured on rows built by the training script, and the answers come from rows built by the serving program. Take one report, print the exact tokens each of them produces, and compare the two lists position by position. You will find a different system message, a doubled marker, a missing space after the last one, or an adapter that was never loaded.

One more habit, for all six. Every few hundred steps, have the run write out its answers to the same five reports. Ten seconds of reading those will tell you more than an afternoon with the curve.

### Learn ten by heart, on purpose

Before the first real run, do a silly one. Take ten examples and train on nothing else until the model can recite them. Memorising is what you will spend the rest of the project avoiding, and here it is the point: any model with thousands of adjustable numbers can learn ten answers, so a run that fails to is broken somewhere between the file and the numbers.

The priority net shows what this catches and what it does not. Ten reports with all three priorities among them, 20 passes, and the whole thing repeated for ten different draws:

| The ten examples | Learnt by heart | Average loss at the end | Right on 500 new reports |
| --- | --- | --- | --- |
| As they should be | 10 of 10, every time | 0.02 | 75% |
| Every report arrives empty | between 4 and 8 | 0.89 | 61% |
| Priorities shuffled among the ten | 10 of 10, every time | 0.03 | 52% |

The second row is a fault of plumbing: the reports were lost on the way in, and all the net could do was name the commonest priority. Two hundred passes leave the loss at 0.89. On a full training set that run would have looked like a mediocre model and not like a bug, because most reports are routine anyway.

The third row is the limit of the trick. Wrong answers are learnt as readily as right ones, so a perfect recital says that the machinery works, and nothing about the lessons. Reading the ten examples yourself covers that half.

### Five broken programs

Each fragment below is wrong in a way that raises no error. The first, third and fourth were run on the toy, so the damage is measured. Look for the fault before reading the paragraph under it.

```text
for token, counts in zip(tokens, graded):
    if counts:
        total -= log(model.odds(token)[model.at[token]])
```

*One place off.* It asks how likely each word is to follow *itself*, where it should ask about the word before. Trained this way, the toy brought its own loss down to 0.07, a splendid figure, while the true loss on house replies went up to 6.28. It wrote "please please please call call call call". In a real library the shift by one happens inside the model or inside your code, and if it happens in both or in neither you get this. A loss that is far too good and output that stutters are the pair to remember.

```text
test = [r for r in records if hash(r["home"]) % 5 == 0]
```

*A split that moves.* Python salts the built-in `hash` of strings afresh in every process, so this chooses a different fifth of the homes at each run. Four fifths of the homes in any one test set were in last month's training set. The scores drift upwards release after release, and everyone is pleased. `split_by_group` uses a fixed hash for this reason.

```text
reference = model
for _ in range(6):
    prefer(model, reference, pairs, 0.3, rng)
```

*A reference that follows.* No copy was taken, so the reference is the model, the margin is always 0 and the push never fades. The loss printed 0.693 six times. That looks like "not learning", so somebody raises the rate. In fact the chosen replies had fallen from −21.4 to −42.3 in log probability and the loss on house replies had grown from 0.54 to 1.91. A preference loss that stays at exactly 0.693 is a bug report.

```text
model.table = merge_adapter(model.table, a, b, scale)
save(model)                       # the adapter is still attached
```

*The same change twice.* The merged model still carries its adapter, so every reply gets the lesson at double strength. The loss on house replies went from 0.42 to 0.51 and the loss on general messages from 3.06 to 5.98. The replies are recognisably in the house style and too much so, running on for three or four sentences about who will call. After merging, clear the adapter, and check that the merged model gives the same odds as the unmerged one on a few inputs.

```text
best = max(settings, key=lambda s: accuracy(train(s), test_set))
print("test accuracy", accuracy(train(best), test_set))
```

*A prize for luck.* Suppose twenty settings are all equally good, right 85% of the time, and the test has 300 reports. The best of the twenty will show about 88.8% on average, by luck alone. Nothing improved except the number in the report. Choose on validation homes, and open the test set once.

## Three organisations

These three are invented, figures included. They were chosen because the right answer is different in each.

### A charity that writes easy-read letters

*Easy read* is a way of writing for adults with learning disabilities: short sentences, one idea each, everyday words, a heading for every step. A small charity converts letters from hospitals and councils, 700 a month, and each takes an editor about fifty minutes. It has 640 finished pairs, original and easy-read version, checked by a panel of readers who have learning disabilities themselves and are paid for the work.

The prompt came first, with the charity's own guidelines and four examples. It got the sentences short. It also dropped things: a letter saying "do not eat after midnight, but you may drink water until six" came back without the water. The editors spent forty minutes repairing what would have taken fifty to write.

What decided the matter was a table of errors on fifty letters. Style accounted for 160 of the 190 edits. Missing facts accounted for the other 30, and nearly all of the danger. Those are two problems. Fine-tuning suits the first. It does nothing for the second, where 640 pairs would teach the model *how often* things get left out.

So they did two things. An adapter was trained on 560 pairs, with 80 kept for testing, split by the organisation that had sent the letter. And before any rewriting, a separate step now lists every date, time, amount, place, instruction and warning in the original, and after the rewriting a check looks for each one. Anything not found is shown to the editor in red.

The test was not a readability score. They tried one, and found it could be raised by cutting a sentence in half anywhere. The panel's readers were asked three questions about each letter ("When should you stop eating?"), with the letters in random order and nobody told which had been drafted by a machine:

| | Questions answered correctly | Editor's minutes per letter |
| --- | --- | --- |
| Written by an editor | 91% | 50 |
| Prompt alone, then edited | 90% | 40 |
| Adapter and fact check, then edited | 92% | 17 |

The three percentages cannot be told apart with 80 letters. That was the point: the readers lost nothing, and the editors gained half an hour a letter. The charity then hoped to collect the editors' choices between drafts for preference training. The panel said no, and gave the reason: editors choose what editors like. If anyone's preferences were to train the model, they would be the readers'. That work has started, slowly, with ten readers and pictures of a thumb, and it is paid at the same rate as the reading.

They launched the adapter with an editor approving every letter, permanently. The seventeen minutes are not expected to reach zero.

### A forestry contractor with no signal

Harvester drivers finish a shift in a valley without a mobile signal and speak a note into a rugged tablet: "did the north stack, call it forty-two cube of spruce, bit of larch at the end, soft ground by the culvert so keep the lorry off." The office needs a record: stack, species, volume, hazards. Typing the notes up on Friday, from memory, produced errors that cost real money at the sawmill gate.

Speech recognition on the tablet was good enough. Turning the text into a record was the problem. A large hosted model did it nearly perfectly, and could not be reached from the valley. The small model that fits in the tablet's memory followed a long prompt badly, getting 71% of the fields right.

This is distillation's home ground: one narrow task, plenty of real inputs, nowhere for a long prompt, and no network. The contractor had 9,400 old recordings. They were transcribed by the *tablet's* recogniser, so that its habits ("larch" as "large") were in the training inputs exactly as they would be in use. The large model produced a record for each. Rules threw out the impossible ones, such as volumes above a lorry's load or species that do not grow there. Two foremen checked 500 records by hand, and every one with a hazard in it.

The adapter was trained beside the 4-bit version of the small model, merged, converted, and then tested *on the tablet*. The first conversion lost four points of field accuracy that the test on the server had never shown. Keeping the most affected layers at 8 bits recovered three, for 90 MB more.

| On 600 held-out notes, split by driver | Fields right | Hazards found |
| --- | --- | --- |
| Large model, in the office | 0.97 | 58 of 60 |
| Small model, long prompt | 0.71 | 31 of 60 |
| Small model, distilled, on the tablet | 0.94 | 52 of 60 |

Eight missed hazards in sixty stopped the launch. A lorry on soft ground by a culvert can turn over. The team did not try to train the eight away. They changed the screen: after every note the tablet asks aloud, "Any hazards for the lorry?", and a plain word list looks through the text as well. The combination missed one in sixty, a note that said "watch yourself up there" and nothing else, which nobody in the office could have interpreted either.

Two years of this would change the contractor's ground, trees and drivers, so they planned for it on the first day: one note in fifty is sent to the large model when the tablet is back in range, and the share of fields on which the two disagree is the alarm.

### A dictionary of a small language

A language with about 14,000 speakers has a good dictionary, a radio archive, and three editors, average age 61. They wanted help writing example sentences for 30,000 headwords. A visiting engineer proposed fine-tuning a model on the dictionary.

It is easy to see why that was tempting and hard to see at first why it was wrong. The dictionary holds *facts*: this word means that. There were too few sentences in it to teach anything like fluency. And the base model cut the language's words into five or six fragments each, against 1.3 for English, so that everything was slower and dearer and the model saw spelling where it should have seen words.

What the language needed was reading: *continued pre-training*, the first stage of a model's life carried on with new text. They counted what they had. The archive, the newspaper and forty years of parish magazines came to about 6 million words, and roughly half could be used after scanning errors were removed. That is very little for a language, though enough to try with a base model that had met a related one.

Here the project stopped for four months, for a reason that had nothing to do with machines. The radio archive holds people telling stories, some of them about illness and feuds, recorded for a local audience by an interviewer they knew. Many are dead. Their families are not. The editors called meetings. People agreed to some uses and refused others, and what came out was a list: which recordings may be used, that the trained weights stay on a machine owned by the language society, that nobody else may train on the text, and that any speaker or family can take a recording out, after which it leaves the next version.

The model that came out of all this wrote sentences that the editors accepted as they stood 38% of the time, and could mend in under a minute another 30% of the time. The rest were wrong in ways a learner would never notice, and that settled how it could be used. It drafts, for editors who know better than it does. It is not offered to learners, and the society's page says so.

Would retrieval have been enough? For looking up meanings, yes, and that is what they built first, in a week. It is used forty times as often as the model.

## Four bad weeks

All four stories are invented. The faults in them are common.

### The assistant that asked itself questions

A theatre's box office had a tuned model answering emails about seats and access. On a Tuesday, after a routine update, replies began to grow. The answer was correct. Below it stood a second question in a customer's voice ("Also do you have a lift?"), then an answer to that, then another question.

*What was believed.* That someone had found a way to put text into other people's emails. The service was shut off for a day while logs were searched.

*What was true.* The training library had been upgraded between two monthly runs. The new version left the end mark out of the graded tokens for this model's template. The model had learnt to answer, and then to carry on with the likeliest continuation of a conversation, which is the customer's next line.

*What would have caught it.* The share of test replies that finish by themselves had gone from 100% to 22%, and nobody was counting. They now print one example with its flags before each run, refuse a release if any of 200 test replies reaches the length limit, and pin the library's version alongside the base model's.

### The best loss anyone had seen

A planning department trained a model to summarise objections to building applications. The loss dropped to 0.3 within minutes, the best in the team's history. In use the summaries were fluent and had little to do with the letters.

*What was believed.* That the test letters were unusual. A second test set was collected, taking three weeks, and gave the same result.

*What was true.* Objection letters are long. At a limit of 2,048 tokens, 38% of the examples had lost their whole summary to the cut and taught nothing, and another 20% had lost the end. The survivors were the shortest letters, which are mostly a standard form, and the model had learnt the summary of the standard form.

*What would have caught it.* `layout_problems`, in a second. The average length of the examples that still had something to grade was a quarter of the average length of the letters received.

### Monday's adapter on Thursday's base

An online tutor for music theory ran three adapters over one base model, which it hosted itself. On a Thursday the operations team moved to a new minor version of the base, which the release notes called compatible. It was: every shape matched, nothing failed, and the automatic checks sent one request to each adapter and got a sensible sentence back.

*What was believed.* When the marking of exercises turned odd ten days later, the teachers blamed a new batch of exercises.

*What was true.* The adapters were corrections to numbers that had changed. On the held-out set the marking adapter had gone from 91% to 82%. The other two had lost about a point, which is why nobody saw a pattern.

*What would have caught it.* A fingerprint of the base stored with each adapter, and a rule that a new base is a new release of everything on top of it, with the full tests. The move back took ten minutes. Finding the cause had taken nine days.

### A direct line to Colin

A pension administrator's letter-drafting model finished a reply to a stranger with "or ring Colin on extension 4417, he knows your case". Colin was real. He had left the year before.

*What was believed.* That the model had made it up. Extension numbers look like something a model would make up.

*What was true.* Colin had put that line in his own letter template. After duplicates by whole letter had been removed, 340 letters still contained it, because the rest of each letter was different.

*What would have caught it.* Counting duplicates by *sentence* as well as by letter, and listing every number in the answers that occurs more than three times. The list for this archive had eleven entries. Nine were legitimate, one was a fax machine, and one was Colin.

The model was withdrawn the same afternoon, the eleven strings became a permanent check on every training set, and the new version was ready in two days because the build could be repeated from its files. Colin was sent an apology and a bottle of something.

## Running the project

### Thirteen weeks at the repairs desk

| Weeks | Work | What must be true before moving on |
| --- | --- | --- |
| 1 | Write down the reason for doing it and what would count as success. Build the 300-report test set and the emergency set | Two officers and the head of repairs have signed the page |
| 2–3 | Best prompt on a small model; best prompt on the large one; measure both | The gap that training is meant to close has a number |
| 4–5 | Kappa, the one-page guide, relabelling | Kappa on a fresh sample above 0.75 |
| 5–8 | Audit and rewrite 1,500 examples; remove private details; search for repeated strings | A second reader finds no serious fault in a random 200 |
| 9 | Print examples with flags; first run on 200 examples; read 50 answers | It stops, it keeps the format, nothing strange |
| 10 | Sweep three learning rates and two ranks on validation homes | One setting chosen, and the reason written down |
| 11 | The test set, once. General requests, refusals, canaries | Every line of the release list passes |
| 12–13 | In the shadow of the live system: the model answers and nobody sees it. Then one officer in five | Staff changes no higher than with the old system |

Most of the thirteen weeks go on the examples and the measuring. The training itself took two afternoons.

### What the machine time costs

It is less than people expect, and the sum is short. One example is about 600 tokens in and 250 out. Three passes over 1,500 of them is $1{,}500 \times 850 \times 3$, or 3.8 million tokens. If your card trains at 1,500 tokens a second, that is 43 minutes, and at £2.50 an hour it costs £1.80. A sweep of twelve runs comes to £21. (The speed and the price are illustrative. Measure your own speed with a two-minute run.) Against £9,000 of people's time, the machine is a rounding error, so spend it freely where it saves theirs: rerun with a second seed, try the extra rank, draw the learning curve.

The sum also shows what to avoid. With the old prompt of 8,000 tokens left in every example, the same run would be 37 million tokens and take seven hours, to teach the model to read thirty worked examples it no longer needs.

### Rented or your own

There are three usual arrangements. A model provider tunes its own model for you and serves it. A hosting company tunes and serves an open model. Or you do both on machines you control. The repairs desk chose the second, and these questions settled it:

- *Can we take the result away?* An adapter file for an open model can be moved. A tuned model inside a provider's service usually cannot, and it lasts as long as the provider keeps its base.
- *What happens to the examples we upload?* Where they are stored, for how long, who can read them, and whether they can be deleted. Ask for it in the contract.
- *What does it cost when nobody is using it?* Some services charge by the token, others by the hour for a machine held ready. At 12,000 reports a month, an hourly charge would have cost more than the whole large-model bill.
- *Which settings can we see?* If the service will not say which tokens are graded, or show one example as its trainer sees it, you cannot rule out half the faults in this chapter.

For an office with one modest task, renting by the token is nearly always right. Running your own begins to make sense when the messages may not leave the building, or when there is enough traffic to keep a machine busy most of the day.

The way back was prepared before the first real reply. The old prompt and the large model stayed configured for three months, one setting away. Four alarms could trigger the switch: the share of priorities changed by staff above 15% for a day; any reply that reaches the length limit; any missed emergency reported by the out-of-hours team; and the share of replies opened but not sent, which rises when officers lose faith and start typing for themselves.

### The card that travels with the model

```text
Name            repairs-desk-3, adapter of rank 16
Base            8-billion-number open model, 4-bit, fingerprint 9c41e07ab2d5
Gives           trade, six signs, a draft reply. NOT the priority: see priority rules, version 7
For             messages from tenants in English, read by an officer before anything is sent
Not for         legal advice, rent questions, other landlords, replies sent without a person
Trained on      1,500 reports, March 2023 to June 2026, audited; about 255 emergencies; no names,
                numbers or addresses; 4 sentences found and removed as repeats
Tested on       300 reports from other homes, natural mix; 150 emergencies, separate
Results         trade 0.93; priority after rules 0.91; emergencies 146 of 150; checklist 0.92
Weak at         sarcasm; two faults in one message (trade right 7 times in 10); photographs
Can repeat      canaries: 1 copy not found, 4 copies found. Nothing private found in 500 probes
Watched         staff changes, length limit, missed emergencies, unsent drafts
Owner           head of repairs; engineer on call; next review January 2027
Way back        previous release, 10 minutes; prompt on the large model, 1 minute
```

The invented card fits on one screen, and it is the first thing opened when something goes wrong. The two lines people leave out are "Not for" and "Weak at", and those are the two that prevent the next incident.

### A review list, with reasons

- *Is there a prompt-only score from this month beside the tuned score?* Otherwise nobody knows what the training bought.
- *Could a stranger have written each answer from its input alone?* If not, the model is being taught to invent.
- *Does one printed example show the right tokens graded, the end mark among them?* The commonest silent failure is found here.
- *Are test homes absent from training, by hash and not by promise?*
- *How many true emergencies are in the test, and what claim does that number support?*
- *Which rules inside the examples could change next year?* Move those into code.
- *What strings occur in more than three answers?* Read the list.
- *Was the exact file that will be served the one that was tested?*
- *Can last month's release be rebuilt from its files by somebody who was not there?*

## The people in the examples

Every training example has two people in it: the tenant who wrote and the officer who answered. Neither was thinking about a model at the time.

**The tenants** wrote to have a tap mended. In the United Kingdom, as in the European Union, using their messages to train a model is a new use of personal data and needs its own lawful basis and an entry in the privacy notice. The association did what is sensible as well as required. It stripped the messages first, said plainly on its website what it was doing and why, and gave a way to object before the first run. Eleven people used it, and their reports were left out.

**The officers** are easier to forget. Training on their replies turns their skill into the association's asset, and may be read as a plan to need fewer of them. Three things kept the trust: they were told on the first day; the best of them were paid for the hours of rewriting; and agreement was reported for the *guide*, never by name, so that nobody's kappa appeared in an appraisal. When one officer's labels differed from everyone else's, the question put to her was what she had seen. She had been a gas engineer for ten years, and four of her "wrong" labels became rules.

**Who is served worse?** The test set was sliced by how the message was written. On reports in fluent English the trade was right 95% of the time; on reports with many spelling mistakes or signs of a second language, 86%. That gap would have fallen on the people with the least chance of being heard by telephone. The prompt-only system had a gap of the same size, which made it no more acceptable. Two hundred further examples of that kind narrowed it to three points, and the slice is now on the release page beside the average.

## Common mistakes

| Mistake | What you see | Fix |
| --- | --- | --- |
| Fine-tuning to add knowledge | Confident, outdated or invented facts | Retrieval for facts; fine-tune only behaviour |
| Training on raw history | The model copies old staff habits and errors | Audit every example; rewrite or drop bad ones |
| Labels people disagree on | Accuracy stuck near the labellers' agreement | Measure kappa; write a guide; adjudicate |
| Splitting by record, not by home or person | Test scores far above real use | Split by a stable hash of the group |
| Too many epochs | Training loss falls, validation loss rises | Early stopping on validation loss |
| Different instructions in training and use | Odd behaviour in production | Train with the exact production prompt |
| Only measuring the task | The model forgets everything else | A small general-ability test before release |
| Trusting a teacher model blindly | The student copies its mistakes and quirks | Audit, spot-check, and add human examples for hard cases |

## A mock interview

The setting is invented: a company that insures musical instruments. Remarks on what the interviewer is weighing are in italics.

**Interviewer:** Our assessors write a damage report for every claim: a cracked cello, a flooded accordion. About 2,200 a month. We use a large hosted model to turn their notes into the report. The board wants us to have our own model. How would you go about it?

**Candidate:** First I'd ask what the board hopes to get from it. Cheaper, faster, private and better are different projects.

**Interviewer:** Say they mentioned cost.

**Candidate:** Then let me cost it. If a request is about 3,000 tokens in and 700 out, and I use £2.40 and £9.60 per million as stand-in prices, that's 1.4 pence a report, so about £31 a month. A training project costs thousands. On cost alone it never pays, and I'd say so before doing anything else.

*The candidate did the sum aloud before discussing any method. Many never do it.*

**Interviewer:** Fair. The head of claims has another reason. The reports differ depending on who wrote the notes, and disputes go badly when two reports on similar damage read differently.

**Candidate:** That is a reason I can work with, and it might not need training. I'd take 60 past reports and have two senior assessors mark what is inconsistent: structure, wording for the grade of damage, or the judgement itself. Structure I'd fix with a schema. Wording I'd try with a glossary and a few examples in the prompt. The judgement, "is this repairable?", is where hundreds of examples could teach what nobody has managed to write down.

**Interviewer:** You find that structure is fine now. The grade of damage, from 1 to 5, is what varies.

**Candidate:** Then I need to know whether the people agree. Two assessors, the same 200 claims, and kappa. If they are at 0.5 with each other, a model can't fix it, because there is no single standard to copy. I'd settle the standard first: which pairs of grades get confused, a page of rules with borderline photographs, then measure again.

*Asking whether the experts agree, before asking for data, is what separates people who have done this from people who have read about it.*

**Interviewer:** They get to 0.8. You have 11,000 past reports. What do you train on?

**Candidate:** Not on all of them as they stand. The grades were given before there was a standard. I'd take perhaps 1,500, chosen to cover instrument families and all five grades, more grade 4 and 5 than nature provides, and have them regraded under the new page. The rest are useful as inputs for later. I'd split by policyholder, since an orchestra may claim ten times. And I'd check each target against its input. If the assessor's report says "crack extends under the varnish" and the notes don't, I'm teaching the model to invent damage.

**Interviewer:** What would you train?

**Candidate:** The grade is a choice of five. I'd start with a plain classifier on the notes and compare it with the prompted model. If a language model wins, an adapter on a small open one: rank 16, the feed-forward layers included, three learning rates, two or three passes, choosing by accuracy on validation policyholders. And I'd have it list what it saw, crack length, moisture, missing parts, and work out as much of the grade as possible from those in code.

**Interviewer:** Why in code?

**Candidate:** The scale will change. If the grade is inside the weights, that is a relabelling project. If only the observations are, it's an edit.

*A design decision with a reason about next year, and not only about accuracy.*

**Interviewer:** You release it. The test said 94%. After a month the assessors say it's no better than before.

**Candidate:** I'd believe them and look for the difference between the test and their day. The first thing is to compare the exact tokens in serving with those in training, since that is quick. Then the mix: is the month full of something the test lacked, brass after a flood, say? Then the split, in case the same orchestra was on both sides. And then the number itself. If 94% comes from grades 1 and 2 being easy, and disputes are about 3 against 4, I measured the wrong thing. I'd make a set of disputed claims and report on that.

**Interviewer:** It was the last one. On 3 against 4, it's right 70% of the time. More training data?

**Candidate:** Only if the people agree on those cases. I'd check their agreement on that pair alone. If two assessors agree 72% of the time there, the model is already at the ceiling, and what's missing is information: a photograph, a measurement, a question back to the policyholder.

*The interviewer had been waiting to see whether the candidate would reach for more data by reflex.*

**Interviewer:** Someone suggests using the assessors' edits as preference pairs.

**Candidate:** The edited draft against the original is a natural pair, and I'd look at it carefully first. Edits usually make text longer, so I'd measure how often the chosen side is longer. Assessors also edit out of habit. If I trained, I'd use direct preference optimisation with some supervised examples mixed in, and watch the log probability of the chosen reports, because the loss can fall while both sides become less likely.

**Interviewer:** Last one. A policyholder asks for her data to be erased. Her claim was in the training set.

**Candidate:** Out of the raw store and the training set at once, and out of the next version. Whether the present model has to go depends on whether it holds or reveals her data. If we stripped names and policy numbers before training, and canaries of the same kind can't be recovered, there's a good case that it doesn't. I'd want the data protection officer to make that decision and write it down. If we hadn't stripped them, I'd retrain. That's why I'd make retraining something we can do in a day.

*Strong throughout. The candidate used the method's vocabulary only where a decision hung on it. Asked for one criticism, the interviewer said that the assessors had appeared as a source of labels and of complaints, and never as the people who would have to be told, and won over, before any of it began.*

## Interview questions

**When would you fine-tune rather than improve the prompt?** When the prompt has been made as good as it can be and still fails, and I have hundreds of trustworthy examples of the behaviour I want. Good reasons are a narrow judgement that is hard to describe, a strict style or format, or moving a task to a smaller model for speed, cost or privacy at a volume where the project pays back. Not to add facts: those go in retrieval.

**What is LoRA, and why is it popular?** It freezes the model and learns, for selected layers, a low-rank update $AB$ made of two thin tables. That trains well under 1% of the numbers, cuts training memory several times over, and produces small adapter files, so one base model can serve many tasks. It works because fine-tuning usually needs only a simple adjustment; it is a poor fit for teaching broad new knowledge.

**Your fine-tuned model scores 95% on the test set but staff say it is worse in use. What happened?** Most likely the test set does not look like real traffic: leakage from splitting by record instead of by home, a test set drawn from an older period, or near-duplicates. Other causes: a different prompt in production than in training, or a metric that hides the costly errors. I would re-split by group and by time, compare the production prompt with the training one, and look at the cases staff complained about.

**How do you know your labels are good enough?** Have two people label the same sample independently and compute kappa. Low agreement means unclear rules, and the model cannot beat the noise. A labelling guide, worked borderline cases and a senior person settling disagreements usually raise it.

**How would you use a large model to train a small one, and what are the risks?** Have the large model answer many real inputs, filter its answers with automatic checks and human spot checks, and train the small model on the survivors, mixing in human-written answers for the hardest cases. The risks are copying the teacher's mistakes and style, breaching the provider's terms, and believing the teacher's answers are ground truth when they are not.

**What happens in one training step?** The model gives a probability to every possible next token at each graded position. The error is that list of probabilities, less 1 for the token that came. Working backwards, each trainable number is moved a little against its share of the error. A token that was already certain hardly moves anything; a surprising one moves a lot.

**Your tuned model answers well and then keeps going. Why?** It was not taught to stop. Either the end-of-turn token was missing from the training rows, or it was there and masked out of the loss, or the server is waiting for a different token from the one the model writes. I would print one training row with its flags and compare the stopping token on both sides.

**How do you choose the learning rate?** Start from the library's default for the method, try three or four values a factor of three apart, and compare on validation data. Among those that do equally well, take the smallest, because general ability is lost steadily as the steps grow. If loss explodes, lower it. If nothing moves, check first that anything is trainable.

**What does QLoRA store in four bits, and what stays precise?** The frozen base weights are held as 4-bit codes in small blocks, each with its own scale, and turned back into 16-bit numbers for the arithmetic. The adapters stay in 16 bits, and only they are trained. If the adapter is later merged and the result rounded again, some of what it learnt is lost, so test the final file.

**What does DPO optimise, and what should you watch?** The gap between the log probabilities of the chosen and rejected answers, relative to a frozen reference. It says nothing about either being likely, so both can fall while the loss improves. I would watch the chosen answers' log probability, the average length, and the quality of freely written answers, and mix in supervised examples.

**When is reinforcement learning with a grader a good idea?** When code can tell right from wrong, cheaply and completely: tests that pass, sums that add up. The model will exploit whatever the grader leaves out, so attack the grader yourself first, count distinct outputs as you go, and keep one measure that training never sees.

**How many examples do you need?** I would not guess. Train on a hundred, two hundred, four hundred, eight hundred, and draw the curve for the metric that matters, recall on the rare class included. If the last doubling still pays, collect more. Often it says to collect more of one *kind*, or to fix the labels.

**One class is 6% of the data and matters most. What changes?** I add real examples of it on purpose, because copies of the ones I have teach very little. I keep a separate test set of that class, large enough for the claim I want to make: 59 without a miss for a recall above 0.95 at 95% confidence. The headline accuracy is still measured on the natural mix.

**A better base model comes out. What do you do?** Run the untuned newcomer with a good prompt on my test set first, since it may make the adapter unnecessary. If not, train again from the same examples and scripts, and treat it as a full release. An adapter made for the old base must not be loaded on the new one; the shapes may match and the results will still be off.

**Would you retrain on the outputs your users accepted?** With care. Acceptance is weak evidence, since people let wrong drafts through. I would train mainly on corrected cases and on a random share labelled without sight of the draft, which also tells me how much is being waved through.

**What is overfitting, and how does it look with noisy labels?** The model starts to reproduce individual training examples and not what they share. Validation loss falls, then rises, while training loss keeps falling. With wrong labels, the later passes are spent learning the mistakes, so stopping early matters more, and cleaning the labels matters most.

## Try it

1. A law firm wants a model that knows its past cases. Would you fine-tune? What would you do instead?
2. You have 200 examples and 40 of them are wrong. Should you train on all 200, or on 160?
3. Two staff label 100 reports. They agree on 80. Officer A said "routine" 70 times and "urgent" 30 times; Officer B said "routine" 60 times and "urgent" 40. What is kappa?
4. A model has 24 layers, each with four $2048 \times 2048$ attention tables. How many numbers does a LoRA adapter with $r = 8$ on all of them train?
5. Validation losses over six epochs are 2.10, 1.70, 1.62, 1.64, 1.61 and 1.66. With patience 2, which epoch is kept, and how many are run?
6. A project costs £6,000. Each request will be £0.015 cheaper. Care costs £200 a month and retraining £1,000 every six months. How many requests a month are needed to break even after two years?
7. A tiny model has three words and gives each the same score, 0. The next word turns out to be the first. Take one step with rate 3. What are the new scores, the new probability of the first word, and the loss before and after?
8. In a preference run with beta 0.1, the chosen answer's log probability went from −30 to −33 and the rejected one's from −28 to −38. Compute the margin and the loss. Is the run going well?
9. Which of these could an adapter of rank 1 teach the table model: (a) never write the word "unfortunately"; (b) translate 500 part numbers into names; (c) end every reply with the same sentence?
10. A model finds all 60 emergencies in a test. What may you claim at 95% confidence? What if it had missed two?
11. A canary with a million possible values comes out in 40th place. What is its exposure in bits, and does it worry you?
12. A grader passes a summary if it contains every date in the source and has at most 100 words. Describe two useless summaries that pass, and mend the grader.
13. Write a function that would have found Colin: given all training answers, list the numbers that occur in more than three of them, however the digits are spaced.

### Worked answers

1. No, not to make it know the cases. Facts in a model cannot be cited, updated or reliably recalled, and lawyers need the source. Index the case files for retrieval (Chapter 3), with permissions per matter, and have the model answer from passages with citations. Fine-tuning could later teach the firm's drafting style, using examples written by its lawyers, but that is a separate problem.
2. Neither, by default: fix the 40 if you can, because they show you where the labels go wrong. If you cannot, train on the 160, since the model copies wrong answers as faithfully as right ones. But look first at *which* 40 are wrong. If they are mostly the hard cases, dropping them teaches the model only the easy ones, and you have hidden a problem rather than removed it.
3. Observed agreement is 0.80. Chance agreement is $(70 \times 60 + 30 \times 40) / 100^2 = (4{,}200 + 1{,}200) / 10{,}000 = 0.54$. Kappa is $(0.80 - 0.54) / (1 - 0.54) = 0.26 / 0.46 = 0.565$: moderate, not good enough to train on without a clearer guide.
4. Each table trains $8 \times (2048 + 2048) = 32{,}768$ numbers, and there are $24 \times 4 = 96$ tables, so $96 \times 32{,}768 = 3{,}145{,}728$, about 3.1 million.
5. Epoch 3 (1.62) is best so far. Epoch 4 (1.64) does not beat it, so patience reaches 1; epoch 5 (1.61) does, so epoch 5 becomes best and the count resets. Epoch 6 (1.66) does not, and the count is 1 at the end. All six epochs are run, and epoch 5 is kept: `best_epoch` returns `(5, 6)`.
6. Over 24 months you spend $6{,}000 + 24 \times 200 + 4 \times 1{,}000 = 14{,}800$ pounds. That is £616.67 a month, and at £0.015 each it takes about 41,100 requests a month. `volume_to_break_even(6000, 200, 1000, 6, 24, 0.015)` gives 41,111. The fourth retraining falls in the last month. If you would skip it, knowing the project ends there, the answer is 38,333.
7. Every word starts at one third, so the loss is $\ln 3 = 1.099$ and the error is $(-\tfrac{2}{3}, \tfrac{1}{3}, \tfrac{1}{3})$. The step gives scores $(2, -1, -1)$. The first word's probability is $e^2 / (e^2 + 2e^{-1}) = 7.389 / 8.125 = 0.909$, and the loss is 0.095. The scores still add up to 0: a step moves probability about and creates none.
8. The margin is $0.1 \times (-3 - (-10)) = 0.7$ and the loss is $\ln(1 + e^{-0.7}) = 0.403$, well below 0.693, so the loss says yes. But the chosen answer is now $e^3$, about 20, times *less* likely than at the start. Read some freely written answers, and mix in supervised examples before going on.
9. (a) Yes: one pattern, minus a lot on that word, applied after every word, as in `forbid`. (b) No: each of the 500 rows needs its own favourite, and one pattern can only be scaled up or down. (c) No, though it is closer. Starting the sentence and then writing its words in order asks for a different favourite after each word, which is one pattern per step. It does need only a handful, about as many as the sentence has words. In a large model, which can take its cue from everything written so far, both (a) and (c) are easy.
10. With no misses, `cases_needed(0.95)` is 59, so 60 supports "recall above 0.95", only just. With two misses you would need 61 to claim 0.90, so you fall one short of that and can claim a little less than 0.90. Two misses took the claim down by five points and more, which is how small tests behave.
11. $\log_2 1{,}000{,}000 - \log_2 40 = 19.9 - 5.3 = 14.6$ bits out of a possible 19.9. Yes: someone who can read off the model's odds needs 40 guesses and not half a million. Look for duplicates of the canary's surroundings, clean, and train again.
12. First: a bare list of the dates. Second: the source's first 100 words with the missing dates tacked on the end. Both pass, and neither says what happens on any date. A better grader asks, for each date, whether the summary's sentence containing it agrees with the source's about the event, which needs a list of (date, event) pairs made beforehand, and it gives no marks for more than, say, eight words copied in a row. Keep twenty summaries for a person to read each week, because this grader has holes as well.
13. Take the spaces out between digits first, so that "44 17" and "4417" are the same number. Count each answer once, however often it repeats the number, because the question is how many answers would teach it.

```python
def repeated_numbers(answers, more_than=3, digits=3):
    """Numbers of at least `digits` digits that appear in more than `more_than` of the answers."""
    found = Counter()
    for answer in answers:
        found.update(set(re.findall(rf"\d{{{digits},}}", re.sub(r"(?<=\d) (?=\d)", "", answer))))
    return {number: n for number, n in found.most_common() if n > more_than}
```

`repeated_numbers(["ring 4417", "ext 44 17", "on 4417 or 4417", "4417 please", "ref 90210"])` returns `{'4417': 4}`. It misses numbers with hyphens in them, it runs two separate numbers together when only a space divides them, and it cannot see anything that is not a number, such as Colin's name. For names, run the same count over whole sentences.

## Summary

Fine-tuning trains an existing model a little further on your examples. It teaches behaviour, such as a format, a tone, a narrow judgement or doing one task with a smaller model, and it teaches facts badly, so facts stay in retrieval. Try prompts, examples and documents first, and work out whether the project pays back with care and retraining counted.

The examples are the work. Measure agreement between labellers, audit every answer for habits you do not want and for anything the input does not support, remove private details and repeats, add real rare cases, and split by home or person. Then print one example as the model will see it, and check that the answer is graded, the end mark included.

Every method here ends in the same small step against an error. Supervised training computes the error from the right word, distillation from a teacher's odds, preference training from a pair, and reinforcement learning from a mark. Each has its own way of going wrong while its loss looks well: wrong labels memorised, both answers sinking, a grader satisfied by nonsense, a teacher's blind spot inherited. An independent measure that training never touches is what finds them.

Low-rank adapters hold one adjustment cheaply and thousands of facts poorly, and they belong to one exact base. Judge the result on the costly errors, with enough cases to support the claim, on general ability and on refusals. Keep rules that can change in code. Keep the examples and scripts in good order, because they outlast any model.
