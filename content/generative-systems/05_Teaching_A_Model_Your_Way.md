# 05. Teaching a Model Your Way

Fine-tuning means training an existing model a little more on your own examples. It is powerful, and it is suggested far more often than it is needed.

Chapter 1, One Token at a Time, described how a model is made in stages: pre-training on huge amounts of text for knowledge, then instruction tuning and preference tuning for manners. Fine-tuning is one more small stage of the same kind, run by you, on a few hundred or a few thousand examples of exactly the behaviour you want. It changes the model's numbers, so the change is permanent, applies to every request, and needs no space in the prompt. That is its strength and its cost.

The running example is the repairs desk of a housing association that looks after about 9,000 homes. Tenants report repairs by web form, email and text message, around 400 a day. For each report, a member of staff decides the *trade* (plumbing, electrical, heating, joinery, roofing, or damp and mould), the *priority* (emergency, attended within 24 hours; urgent, within 5 working days; routine, within 28 days), and writes a short reply in the association's house style: plain, warm, specific, and never promising a date the schedulers have not set. Today a large model with a long prompt drafts all three, and staff check them. The association asks whether a small model trained on its own past decisions would be cheaper, faster and more consistent. This chapter answers that question properly: when to fine-tune at all, how to prepare the examples, what training does, how adapters make it affordable, how to learn from preferences and from a larger model, and how to tell whether it worked.

## What fine-tuning changes

Training adjusts the model's numbers so that your examples' answers become more likely. Whatever is consistent across the examples is what the model learns, and it learns some things far better than others.

| Fine-tuning teaches well | Fine-tuning teaches badly |
| --- | --- |
| A format: always this JSON, these fields, this order | Facts that change: prices, rules, names of staff |
| A tone and length: the house style | Facts it must cite: it cannot say where it learnt them |
| A narrow judgement that is hard to put into words | Rare facts seen in only a few examples |
| When to refuse or ask a question | Anything you may need to delete later |
| Doing one task well with a much smaller model | Many unrelated tasks at once |

Fine-tuning teaches *behaviour* well and *facts* badly. Facts change, and a fact inside a model cannot be looked up, dated or deleted. Chapter 3, Answers From Documents, explains why retrieval is the right home for facts; here the point is the mirror image. The repairs desk does not want the model to *know* the association's repair policy. It wants the model to *behave* like its best triage officer: read a rambling message about a "bit of a drip" and notice that the drip is above a light fitting.

The price is real. You need a set of examples you trust, a training run, an evaluation before every release, a plan for retraining when a better base model appears, and someone who owns all of it. A prompt change takes an afternoon; a fine-tuned model is a small product of its own.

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

Each rung costs more than the one below, in money, time and upkeep, so start at the bottom and climb only when you have measured that the rung below is not enough. Most teams that skip straight to fine-tuning discover later that a better prompt would have done.

### Does it pay?

For the repairs desk, the current prompt carries thirty worked examples and runs to about 8,000 tokens; the reply is about 250. A fine-tuned small model needs only the short instructions, 600 tokens, because the examples are now inside it. The prices below are illustrative, per million tokens, and the shape of the result matters more than the exact figures.

### Python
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

The small model is 45 times cheaper per report, and that sounds decisive until you add the project. Say collecting and checking 1,500 examples, building the evaluation and running the training cost £9,000 of staff time. The saving is £253.44 a month, so `months_to_repay` gives about 35.5 months: three years to break even, during which a better base model will probably arrive and the work will need repeating. At 600,000 reports a month, for a contact centre serving many landlords, the same project pays for itself in under a month.

There is a further twist. If the association hosts the small model on its own server, for privacy, it pays for the server whether it is busy or not, say £1,100 a month (again illustrative). At 12,000 reports that is more than the large model's whole bill. Cost alone does not justify fine-tuning here. Speed might: the small model answers in under a second rather than four. Consistency might, and so might keeping tenants' messages in-house. Decide which reason you are buying, and measure that.

## Framing the task

Each report becomes one output with three parts:

```json
{"trade": "plumbing", "priority": "emergency",
 "reply": "Thank you for telling us about the water coming through your kitchen ceiling. Please turn off the light at the switch and do not use it. Our emergency plumber will contact you within 4 hours."}
```

The mistakes do not cost the same. Calling a routine job urgent wastes a van visit. Calling an emergency routine can mean a tenant without heating in January or an electrical fault left live for a month. So the headline numbers are *emergency recall*, the share of true emergencies the model marks as emergencies, and overall priority accuracy, with trade accuracy and a reply score from a short checklist alongside. In use, the numbers to watch are how often staff change the model's priority, how long triage takes, and complaints about missed emergencies. Learning Systems, Chapter 5, Measuring What Matters, goes deeper into choosing metrics when errors cost different amounts.

## The examples are the work

A few hundred excellent examples usually beat ten thousand careless ones. The model copies everything, including typing mistakes and habits you did not notice.

The association has three years of past reports, each with the trade and priority staff finally chose and the reply they sent. That is the raw material, not the training set. Three checks come first.

**Do the labels agree with each other?** If two experienced staff would label the same report differently, the model cannot learn a consistent rule, and you cannot expect it to agree with staff more often than staff agree with each other. Measure it: give the same 200 reports to two people and compare. Raw agreement flatters, because with 65% of reports routine, two people who both said "routine" to everything would agree often. *Cohen's kappa* corrects for the agreement that chance alone would give.

### Python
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

Here are two officers' priorities for the same 200 reports:

| | Officer B: emergency | B: urgent | B: routine | Officer A's total |
| --- | --- | --- | --- | --- |
| **Officer A: emergency** | 10 | 3 | 1 | 14 |
| **A: urgent** | 4 | 38 | 14 | 56 |
| **A: routine** | 0 | 12 | 118 | 130 |
| **B's total** | 14 | 53 | 133 | 200 |

They agree on $10 + 38 + 118 = 166$ reports, 0.83. By chance they would agree on $(14 \times 14 + 56 \times 53 + 130 \times 133) / 200^2 = 20{,}454 / 40{,}000 = 0.511$. Kappa is $(0.83 - 0.511) / (1 - 0.511) = 0.65$: substantial, but far from perfect. The table says where the trouble is: 26 of the 34 disagreements are between urgent and routine. Before training anything, the association writes a one-page guide with borderline cases ("a dripping tap is routine; a leak that cannot be stopped at the tap is urgent; water near electrics is an emergency"), relabels the disagreements with a senior officer deciding, and measures again.

**Do the answers show habits you do not want?** Over three years, some staff wrote "we'll be round tomorrow" in replies, a promise only the schedulers can make. A model trained on those replies will learn to make it too. Check every example against the rules before it goes in.

**Is there anything private?** Reports contain names, phone numbers and sometimes health details ("my son is on oxygen at home"). Models can repeat what they were trained on, so remove personal details, using the methods in Chapter 9, Keeping People Safe, and keep the fact that matters ("a household member depends on electrical medical equipment") rather than the person.

### Python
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

### Choosing what to train on

**Take real inputs, not invented ones.** Real reports are vague, misspelt and full of irrelevant detail, and the model must learn to cope with exactly that. Invented reports are tidy.

**Have someone with good judgement write or correct each answer.** The best officer's decisions, not the average officer's, are what you want copied.

**Cover the rare cases deliberately.** Only about 6% of reports are emergencies. In a random sample of 1,500, that is about 90 emergencies, spread across six trades, which leaves some kinds (a gas smell, sparking sockets, no water at all) with a handful of examples each. Add more of them on purpose, and include examples where the right answer is to ask a question ("Is the water coming through the ceiling near any lights or sockets?") or to refuse ("We cannot advise on a neighbour's boundary fence; please contact...").

**Remove near-duplicates.** One tenant who reports the same leak six times becomes six identical lessons. Normalise spacing and case, and keep one.

**Set some aside for testing before you begin**, and split by *home*, not by report. If one home's three reports about the same mould are split between training and test, the test partly checks memory. Split by a stable hash of the home's reference, so the split never changes when new data arrives.

### Python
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

### How many examples?

Train on 100, 200, 400 and 800 examples and plot the test score. On the repairs data the priority accuracy went 0.71, 0.78, 0.83, 0.86 (numbers illustrative of a typical curve). Each doubling helps less than the last. If the last doubling still added three points, more data is the cheapest improvement available; if it added half a point, spend the effort on label quality or on the rare cases instead.

## How training works

Training shows the model each example and measures how surprised it was by the answer, using the *cross-entropy* from Chapter 1: the average of $-\ln p$ over the answer's tokens, where $p$ is the probability the model gave the token that actually came next. Then every trainable number is nudged slightly in the direction that lowers it.

Only the answer is graded. The instructions and the report are there to be read, not learnt; grading them would teach the model to predict tenants' spelling. So each token gets a flag, and only flagged tokens count.

### Python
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

### When to stop

One pass through all the examples is an *epoch*. Two settings matter most. The *learning rate* is the size of each nudge: too large and the model forgets what it knew, too small and nothing changes. The *number of epochs* is how many times it sees each example: too few and it has not learnt the style, too many and it starts memorising the training examples word for word, which is called *overfitting*. You detect overfitting with the examples held out for validation: their loss falls while the model learns things that generalise, then rises once it starts memorising.

![Training loss falls steadily over six epochs while validation loss falls to a low point at epoch 4 and then rises; epoch 4 is marked as the one to keep](05-loss-curves.svg)
<p align="center">Figure 2: Keep the epoch where the held-out loss was lowest</p>

### Python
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

The function remembers the best epoch so far and counts how many epochs have passed without beating it. When that count reaches `patience`, training stops and the best one is kept. With the validation losses in Figure 2, 1.92, 1.31, 1.12, 1.08, 1.11 and 1.19, epoch 4 is best; epochs 5 and 6 fail to beat it, so training stops after epoch 6 and returns `(4, 6)`. Patience of 1 would stop a step earlier but can be fooled by one noisy epoch. Save a copy of the model after every epoch, so the best one can be kept.

For a few hundred to a few thousand examples, typical settings are two to four epochs and a small learning rate; your service will have defaults. Change one setting at a time and compare on the validation set, never on the test set, which is kept for the final answer.

## Small changes to a big model

Changing all of a model's numbers takes a lot of memory. A popular alternative, LoRA (*low-rank adaptation*), freezes the model and trains two thin tables next to each large one. If a layer has $d \times d$ numbers and the thin tables have width $r$, you train only $2dr$:

$$W' = W + A B, \quad A \in \mathbb{R}^{d \times r},\; B \in \mathbb{R}^{r \times d}$$

With $d = 4096$ and $r = 16$, that is about 131 thousand numbers instead of 16.8 million, or under 1%. The additions are small files, so you can keep one for each task on top of the same model.

![A large square W marked frozen, plus a tall thin A of width r times a short wide B of height r, which together make an update the same size as W](05-low-rank.svg)
<p align="center">Figure 3: A thin A times a flat B gives a full-size change from few numbers</p>

### Python
```python
def adapter_share(d, r):
    """The fraction of a square layer's numbers that a width-r adapter trains."""
    return 2 * d * r / (d * d)

def adapter_count(shapes, r):
    """Numbers trained by width-r adapters on layers of the given (rows, columns) shapes."""
    return sum(r * (rows + columns) for rows, columns in shapes)
```

Why should so few numbers be enough? Because fine-tuning asks for a small adjustment to a model that already reads and writes well, and small adjustments of this kind turn out to have simple structure. $AB$ can only express changes of *rank* $r$, a combination of $r$ patterns, and for teaching a format, a tone or one narrow judgement that is usually plenty. It is not plenty for teaching a new language or a whole new field, which is one more reason fine-tuning is the wrong tool for knowledge.

A tiny case shows the idea. With $d = 3$ and $r = 1$, let $A$ be the column $(1, 0, 2)$ and $B$ the row $(0.5, -1, 0)$. Their product is a full $3 \times 3$ change, $\begin{pmatrix} 0.5 & -1 & 0 \\ 0 & 0 & 0 \\ 1 & -2 & 0 \end{pmatrix}$, built from 6 numbers instead of 9. At $d = 4096$ the saving is 16.8 million against 131 thousand.

Two details from practice. $B$ starts at zero, so $AB = 0$ and training begins from exactly the original model. And the update is multiplied by a scale, usually a setting called alpha divided by $r$, so that changing $r$ does not change how strongly the adapter acts. After training, the adapter can be added into $W$ once, so serving it costs nothing extra.

### Python
```python
def matmul(a, b):
    """Multiply two matrices stored as lists of rows."""
    return [[sum(x * y for x, y in zip(row, column)) for column in zip(*b)] for row in a]

def merge_adapter(w, a, b, scale=1.0):
    """W + scale * A B: fold a trained adapter into its layer."""
    update = matmul(a, b)
    return [[wij + scale * uij for wij, uij in zip(w_row, u_row)] for w_row, u_row in zip(w, update)]
```

Multiplying an input by the merged layer gives the same result as multiplying by $W$ and adding the adapter's contribution separately: $x(W + sAB) = xW + s(xA)B$. Kept separate, the adapter is cheap to compute, because $xA$ has only $r$ numbers. Merged, it costs nothing at all, but the layer then serves one task only. Services that host many adapters keep them separate and choose one per request.

### Memory, roughly

The bigger saving is in memory during training. A trained number needs its gradient, a full-precision copy and two running averages for the optimiser, roughly 14 bytes on top of its 2-byte weight. A frozen number needs only the weight. The listing below is a rough estimate that leaves out the working memory for activations.

### Python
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

Full fine-tuning needs several large accelerators working together; the 4-bit LoRA fits on one ordinary card. Storing frozen weights in fewer bits costs a little quality, so compare on your validation set. Real models' tables are not all square, and `adapter_count` handles any shape: a $4096 \times 1024$ table with $r = 16$ trains $16 \times 5{,}120 = 81{,}920$ numbers.

## Learning from preferences

Sometimes it is hard to write the best answer and easy to say which of two is better. The association's officers find it tedious to write a perfect reply from scratch, but quick to look at two drafts and pick one. Collect pairs and train the model to favour the chosen one.

There are two common routes. The older one trains a separate *reward model* to score answers from the pairs, then uses reinforcement learning to make the main model write answers that score well. The simpler one, *direct preference optimisation*, skips the reward model: for each pair it raises the probability of the chosen answer and lowers that of the rejected one, measured against a frozen copy of the starting model, the *reference*. The comparison with the reference stops the model drifting too far from what it was.

### Python
```python
from math import exp, log1p

def preference_loss(chosen, rejected, ref_chosen, ref_rejected, beta=0.1):
    """Direct preference optimisation for one pair. Arguments are log probabilities of whole answers."""
    margin = beta * ((chosen - ref_chosen) - (rejected - ref_rejected))
    return max(-margin, 0.0) + log1p(exp(-abs(margin)))
```

The margin measures how much more the model has come to favour the chosen answer than the rejected one, compared with where it started. The loss is $-\ln \sigma(\text{margin}) = \ln(1 + e^{-\text{margin}})$; the last line computes the same value in a form that cannot overflow for large margins. `beta` controls how far the model may move from the reference.

At the start the model *is* the reference, the margin is 0 and the loss is $\ln 2 = 0.693$. Suppose that after some training the chosen reply's log probability has risen from −42.0 to −38.0 and the rejected one's has fallen from −40.0 to −46.0. The margin is $0.1 \times (4 - (-6)) = 1.0$, and the loss is $\ln(1 + e^{-1}) = 0.313$. Training keeps widening the gap, with less and less push as it grows.

Check what the choices reward. If people prefer longer answers, you will get longer answers, whether or not they are better. People also tend to prefer confident answers, answers that agree with them, and whichever draft was shown first. Measure before you train.

### Python
```python
def share_longer(pairs):
    """Share of (chosen, rejected) pairs where the chosen answer has more words; ties ignored."""
    decided = [len(c.split()) > len(r.split()) for c, r in pairs if len(c.split()) != len(r.split())]
    if not decided:
        raise ValueError("every pair is the same length")
    return sum(decided) / len(decided)
```

If the drafts in a pair were equally likely to be the longer one, a value near 0.5 is what you would expect. On the association's first 400 pairs it was 0.78: officers were picking the reply that explained more, even when the extra explanation was padding. The fix is in the collection, not the training: show drafts of similar length, randomise which appears first, and give a short checklist (did it answer the question, did it promise nothing it should not) so that the choice is about the right things.

## Learning from a larger model

You can have a large model answer many real inputs and train a small one on the results. This is called *distillation*. For a narrow task the small one may come close at a fraction of the cost. Check that the provider's terms allow it, and check the answers, because the small model will also learn the large one's mistakes.

For the repairs desk, the large model with its long prompt drafts answers for 6,000 past reports. Every draft goes through `audit_example`; staff spot-check a random 10% and every emergency; drafts that disagree with the officer's original priority are reviewed by a person. About 5,100 survive. The small model trained on them reaches nearly the large model's priority accuracy on the test set, and it has learnt the large model's habit of opening every reply with "Thank you for getting in touch", which the officers find stiff. The teacher's style is part of the lesson whether you want it or not.

Distillation is often the most practical route when you have plenty of real inputs but few written answers, because a model can write answers in bulk and people only need to check them. Mix in human-written examples for the hardest cases, where the teacher is least reliable.

## Did it work?

Compare with the original on your task *and* on general ability, because a model can get better at one and worse at everything else.

On the task, use the held-out homes and report more than accuracy.

### Python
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

The numbers in the table are illustrative, and with only 20 emergencies the difference between 19 and 18 is a single report, too few to separate the two models with any confidence. Look at the reports themselves. One missed emergency read "smell in the hallway, probably the bins again", which was a gas leak. The association adds a simple rule that runs before any model, flagging words such as gas, smell, smoke, sparks, burning, flood and no heating for immediate human review; "smell" also catches plenty of reports about bins, and a few extra checks a day is a fair price. It also adds forty more gas-smell examples to the next training set. A small safety net in code is cheaper than a model that never misses.

**On general ability**, keep a few dozen requests unrelated to repairs: summarising a complaint letter, answering in Welsh, a simple question about the tenancy agreement written in the prompt. If the fine-tuned model has become worse at them, it has started to forget, which is called *catastrophic forgetting*. For a single-task model that only ever sees repair reports, a little forgetting is acceptable. For a model that does several jobs, it is not; fewer epochs, a lower learning rate, an adapter rather than full fine-tuning, or some general examples mixed into training all reduce it.

## Keeping it working

Then plan for upkeep. When a better base model appears, you will want to train again, so keep your examples and scripts in good order. They last longer than any model.

**Version everything together**: the training examples, the audit rules, the instructions, the settings, the base model's name and the test results. When a priority decision is questioned in six months, you should be able to say which model made it and what it was trained on.

**Feed corrections back, carefully.** Every time an officer changes the model's priority, that report is a candidate training example, and exactly the kind the model finds hard. Collect them, but have them reviewed before use: an officer in a hurry can be wrong too, and training on unchecked corrections lets errors accumulate.

**Watch for drift.** Reports change with the seasons: heating failures in winter, damp and mould in autumn. Track the share of staff changes by trade and month. A rise in one trade is a signal to look at recent reports and perhaps retrain.

**Mind what the model can repeat.** A model can reproduce rare strings from its training data. A practical check is a *canary*: put a unique made-up string, such as a fake reference number, into a few training examples, then see whether prompts can make the trained model write it out. If it can, so can real phone numbers that slipped through. If a tenant asks for their data to be deleted, a fine-tuned model cannot forget them without retraining, which is the strongest argument for keeping personal details out of training data in the first place.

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

## Interview questions

**When would you fine-tune rather than improve the prompt?** When the prompt has been made as good as it can be and still fails, and I have hundreds of trustworthy examples of the behaviour I want. Good reasons are a narrow judgement that is hard to describe, a strict style or format, or moving a task to a smaller model for speed, cost or privacy at a volume where the project pays back. Not to add facts: those go in retrieval.

**What is LoRA, and why is it popular?** It freezes the model and learns, for selected layers, a low-rank update $AB$ made of two thin tables. That trains well under 1% of the numbers, cuts training memory several times over, and produces small adapter files, so one base model can serve many tasks. It works because fine-tuning usually needs only a simple adjustment; it is a poor fit for teaching broad new knowledge.

**Your fine-tuned model scores 95% on the test set but staff say it is worse in use. What happened?** Most likely the test set does not look like real traffic: leakage from splitting by record instead of by home, a test set drawn from an older period, or near-duplicates. Other causes: a different prompt in production than in training, or a metric that hides the costly errors. I would re-split by group and by time, compare the production prompt with the training one, and look at the cases staff complained about.

**How do you know your labels are good enough?** Have two people label the same sample independently and compute kappa. Low agreement means unclear rules, and the model cannot beat the noise. A labelling guide, worked borderline cases and a senior person settling disagreements usually raise it.

**How would you use a large model to train a small one, and what are the risks?** Have the large model answer many real inputs, filter its answers with automatic checks and human spot checks, and train the small model on the survivors, mixing in human-written answers for the hardest cases. The risks are copying the teacher's mistakes and style, breaching the provider's terms, and believing the teacher's answers are ground truth when they are not.

## Try it

1. A law firm wants a model that knows its past cases. Would you fine-tune? What would you do instead?
2. You have 200 examples and 40 of them are wrong. Should you train on all 200, or on 160?
3. Two staff label 100 reports. They agree on 80. Officer A said "routine" 70 times and "urgent" 30 times; Officer B said "routine" 60 times and "urgent" 40. What is kappa?
4. A model has 24 layers, each with four $2048 \times 2048$ attention tables. How many numbers does a LoRA adapter with $r = 8$ on all of them train?
5. Validation losses over six epochs are 2.10, 1.70, 1.62, 1.64, 1.61 and 1.66. With patience 2, which epoch is kept, and how many are run?

### Worked answers

1. No, not to make it know the cases. Facts in a model cannot be cited, updated or reliably recalled, and lawyers need the source. Index the case files for retrieval (Chapter 3), with permissions per matter, and have the model answer from passages with citations. Fine-tuning could later teach the firm's drafting style, using examples written by its lawyers, but that is a separate problem.
2. Neither, by default: fix the 40 if you can, because they show you where the labels go wrong. If you cannot, train on the 160, since the model copies wrong answers as faithfully as right ones. But look first at *which* 40 are wrong. If they are mostly the hard cases, dropping them teaches the model only the easy ones, and you have hidden a problem rather than removed it.
3. Observed agreement is 0.80. Chance agreement is $(70 \times 60 + 30 \times 40) / 100^2 = (4{,}200 + 1{,}200) / 10{,}000 = 0.54$. Kappa is $(0.80 - 0.54) / (1 - 0.54) = 0.26 / 0.46 = 0.565$: moderate, not good enough to train on without a clearer guide.
4. Each table trains $8 \times (2048 + 2048) = 32{,}768$ numbers, and there are $24 \times 4 = 96$ tables, so $96 \times 32{,}768 = 3{,}145{,}728$, about 3.1 million.
5. Epoch 3 (1.62) is best so far. Epoch 4 (1.64) does not beat it, so patience reaches 1; epoch 5 (1.61) does, so epoch 5 becomes best and the count resets. Epoch 6 (1.66) does not, and the count is 1 at the end. All six epochs are run, and epoch 5 is kept: `best_epoch` returns `(5, 6)`.

## Summary

Fine-tuning trains an existing model a little further on your examples. It teaches behaviour, such as a format, a tone, a narrow judgement or doing one task with a smaller model, and it teaches facts badly, so facts stay in retrieval. Try prompts, examples and documents first, and work out whether the project pays back, since the cost case often only works at volume. The examples are the work: measure agreement between labellers, audit every answer for habits you do not want, remove private details, cover rare cases deliberately and split by home or person. Training grades only the answer's tokens and should stop when held-out loss turns upward. LoRA trains thin low-rank tables beside frozen layers, cutting memory and producing small adapters. Preference training learns from choices between two answers, so check what the choices reward, and distillation learns from a larger model, mistakes included. Judge the result on the costly errors and on general ability, put cheap safety nets in code, and keep examples, rules and scripts in good order, because they outlast any model.
