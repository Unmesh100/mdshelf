# 09. Sorting Support Messages

A company gets 20,000 messages a day. Each has to reach the right team, and a few are urgent. People do it by hand, which takes hours and delays the urgent ones.

This chapter designs the system that sorts them, from what "better" means to the loop that keeps it learning after launch. It uses the tools of the earlier chapters without explaining them again.

## The setting

The company sells and supports smart thermostats that control a boiler, smart door locks, and alarm pendants for older people who live alone, which call a response centre when pressed. Customers write by email, through a web form and in the app's chat. Five teams answer them.

| Team | Handles | Share |
| --- | --- | --- |
| Orders | Deliveries, missing parts, installation visits | 33% |
| Billing | Payments, refunds, subscriptions | 22% |
| Accounts | Signing in, app access, personal details | 20% |
| Devices | Thermostats and locks that misbehave | 18% |
| Care | Alarm pendants and the response service | 7% |

These shares, like every number about this company, are illustrative. Today triage staff read each message and pick a team, after a wait of about three hours. About 22% are passed on at least once because the first team was wrong, and each pass adds about six hours.

## Clarifying the problem

**Interviewer:** Design a system that sends each support message to the right team. People write the answers.
**Candidate:** How quickly must it decide?
**Interviewer:** Chat needs a team within seconds. Email can wait a minute.
**Candidate:** Is anything urgent?
**Interviewer:** Mostly for Care. A pendant that does not work, a lock that will not open at night, no heating in a freezing week.
**Candidate:** Which languages?
**Interviewer:** About 88% English. The rest is a dozen languages, Polish and Romanian above all.
**Candidate:** What history do we keep?
**Interviewer:** Three years of messages, with every move and who closed each one.
**Candidate:** Are the teams likely to change?
**Interviewer:** There is always a reorganisation coming.

That last answer is a joke in most companies and a requirement in this one.

## Requirements

| Functional | Non-functional |
| --- | --- |
| Assign every message to a team, or to people for triage | Decide within 5 seconds for chat, 60 for email |
| Flag urgent messages, whatever their team | Never lose a message: on failure, everything goes to triage |
| Show triage staff the three likeliest teams | Messages routed alone are right at least 95% of the time |
| Record every move staff make | At least 98% of urgent messages are flagged |
| Keep a reply with its conversation's current team | Personal details masked in training data |
| Let operations change teams without retraining | Every decision logged with its model version |

Two lines are promises the model must keep: 95% right when it acts alone, and 98% of urgent messages caught.

## Rough numbers

Of 20,000 messages a day, about 9,000 arrive by email, 7,000 by web form and 4,000 by chat. The busiest hour, Monday from 09:00, brings about 2,400, under one a second. At 40 milliseconds of processor time a message, even a large model does a day's work in under 15 minutes, and at 750 bytes a message, three years of history is about 16 GB. Neither is the hard part.

People are. Triage takes about 20 seconds a message, 111 hours a day, the working day of 14 people. Delay matters even more. Adding the wait for triage to the expected cost of being passed on:

$$\text{today: } 3 + 0.22 \times 6 \approx 4.3 \text{ hours of routing delay per message}$$

Suppose the model routes 70% of messages alone, 5% of them wrongly, and the other 30% go to triage, whose queue shrinks to about an hour. If people still pass on 22% of those:

$$0.7 \times (0 + 0.05 \times 6) + 0.3 \times (1 + 0.22 \times 6) \approx 0.9 \text{ hours}$$

That is the case for building it. If suggestions also cut triage to 12 seconds, the 6,000 messages left take 20 hours a day, not 111.

## What does better look like?

Not "high accuracy". Better means that customers get an answer sooner and staff pass fewer messages on. So the product measure is *time until the right team replies*, and the number to watch is how often a message is passed on.

Before launch, you need numbers from labelled history that predict those.

| Measure | When | Why |
| --- | --- | --- |
| Share routed alone at 95% accuracy | Offline | How much triage disappears, at the promised quality |
| Top-three accuracy | Offline | How useful the suggestions are |
| Recall of each team, above all Care | Offline | An average can hide a neglected small team |
| Recall of urgent messages | Offline, special labels | The safety promise |
| Time until the right team replies; pass-on share | Online | What customers feel |
| Share reopened by the customer | Online guardrail | A wrong team may close without solving |

Plain accuracy is missing on purpose: a model 99% right on half the messages, and "not sure" about the rest, is more useful than one 86% right on all, because only the first can act alone.

## Labels you already have

Years of messages were sorted by hand. The first team chosen is often wrong, so use the team that *closed* each message. Skip those closed as duplicates or by a bulk action. Then have experts label a thousand recent messages carefully, for testing only.

Some teams were renamed or merged. Map the old names to the new ones first, or the model will learn departments that no longer exist. Here, "Payments" became "Billing" in 2024, and "Thermostats" and "Locks" merged into "Devices" in 2026.

### Python
```python
def current_name(team, renames):
    """Follow renames and merges until reaching a name still in use."""
    seen = set()
    while team in renames:
        if team in seen:
            raise ValueError(f"renames go round in a circle at {team!r}")
        seen.add(team)
        team = renames[team]
    return team


def final_team(trail, renames, skip=("duplicate", "bulk")):
    """The label for one message: the team that last closed it, under today's names.

    trail lists (action, team, reason) in time order; action is "assigned",
    "moved", "closed" or "reopened". Returns None while the message is open,
    or when its last closing reason is one of `skip`.
    """
    label = None
    for action, team, reason in trail:
        if action == "closed":
            label = None if reason in skip else current_name(team, renames)
        elif action == "reopened":
            label = None
    return label
```

`current_name` follows a chain of renames and refuses a circle, which can only be a data-entry mistake. `final_team` keeps the last closure; a reopening cancels it until the next. With `renames = {"Payments": "Billing", "Thermostats": "Devices", "Locks": "Devices"}`, one message's trail reads:

| Event | Label so far |
| --- | --- |
| Assigned to Payments by triage | None |
| Moved to Thermostats | None |
| Closed by Thermostats, "solved" | Devices |
| Reopened by the customer | None |
| Closed by Thermostats, "solved" | Devices |

Had the last closure been as a duplicate, the message would be left out, because duplicates are closed by whoever spots them, not by the team that would have answered.

The closing team is a good label, not a perfect one: late on a Friday, staff may answer a misrouted message rather than pass it on. Here it agreed with the experts on 93% of the 1,000 test messages. A model cannot be measured more finely than its labels, so the expert labels are the yardstick below.

## Reading the message

Not all of the text is the customer's. Email replies carry the earlier conversation underneath, and signatures repeat in every message, so a model trained on raw email learns from disclaimers. Clean first, and mask personal details before anything is stored for training.

### Python
```python
import re

QUOTED = re.compile(r"^(on .* wrote:|-+ ?original message ?-+|from: .*)$", re.IGNORECASE)
SIGN_OFF = re.compile(r"^(thanks|thank you|many thanks|regards|kind regards|best wishes|cheers)[,.!]*$", re.IGNORECASE)
EMAIL = re.compile(r"\b[\w.+-]+@[\w-]+(\.[\w-]+)+\b")
LONG_NUMBER = re.compile(r"\b(?:\d[ -]?){7,}\d\b")


def clean_message(text, max_words=200):
    """What the customer wrote this time: no quoted history, no signature, not too long."""
    kept = []
    for line in text.splitlines():
        line = line.strip()
        if QUOTED.match(line) or SIGN_OFF.match(line):
            break
        if line and not line.startswith(">"):
            kept.append(line)
    return " ".join(" ".join(kept).split()[:max_words])


def mask_details(text):
    """Replace email addresses and long numbers with a word naming their kind."""
    return LONG_NUMBER.sub(" longnumber ", EMAIL.sub(" emailaddress ", text))
```

`clean_message` stops at the first line that opens a quoted reply or is only a sign-off, skips lines quoted with `>`, and keeps at most 200 words. Take this email:

```text
Hi, the app says my thermostat is offline since this morning.
It's 4 degrees here.
Thanks
Sam
On Mon 3 Nov, Support wrote:
> Your refund has been processed.
```

The cleaned text is the first two lines. Left in, "refund has been processed" would pull it towards Billing. A line such as "Thanks for the quick reply, but it is still broken" survives, because a sign-off must be the whole line.

`mask_details` turns runs of eight or more digits into `longnumber` and addresses into `emailaddress`, keeping the *kind* of detail, which often predicts the team: a message with an order number is usually about an order.

Other systems know the channel, the customer's products, open orders and failed payments. Each must be read as it was when the message arrived, as Chapter 3 explains. Tags and priorities set by staff are leaks, added after reading. The topic picked from the web form's menu is safe but noisy, since many people pick the first option. Care messages often mention health, so keep them for training only as long as policy allows, and restrict who reads them.

## Start small

1. **Rules.** "Password" goes to accounts. This handles a share of messages on the first day.
2. **Word counts with a linear model.** It trains in seconds, and you can see which words drive each decision.
3. **A pretrained language model,** adapted with your examples. It handles spelling mistakes, several languages and unusual wording.

Move from 2 to 3 only if the gain is worth the extra cost and delay. For short messages in one language, it may not be.

Before step 1 sits the constant: send everything to Orders, the largest team. It is right 33% of the time, the floor every step must clear.

Step 2 is the model to launch first. *Naive Bayes* scores each team by how common it is, times how often each word of the message appears in that team's past messages, treating words as independent. In logarithms this is a sum of one weight per word and team, so it is a linear model, trained in one counting pass.

### Python
```python
import math
from collections import Counter, defaultdict


def words_of(text):
    return re.findall(r"[a-z0-9']+", text.lower().replace("\u2019", "'"))


def train_word_model(examples, smoothing=1.0):
    """examples: (text, team) pairs. Returns the counts naive Bayes needs."""
    messages, counts = Counter(), defaultdict(Counter)
    for text, team in examples:
        messages[team] += 1
        counts[team].update(words_of(text))
    vocabulary = set()
    for team_counts in counts.values():
        vocabulary |= team_counts.keys()
    return {"messages": messages, "counts": counts, "vocabulary": vocabulary, "smoothing": smoothing}


def word_share(model, team, word):
    """How often `word` appears among the team's words, smoothed."""
    a, size = model["smoothing"], len(model["vocabulary"])
    counts = model["counts"][team]
    return (counts[word] + a) / (counts.total() + a * size)


def team_odds(model, text):
    """Probability of each team for one message, most likely first."""
    total = sum(model["messages"].values())
    known = [w for w in words_of(text) if w in model["vocabulary"]]
    logs = {
        team: math.log(count / total) + sum(math.log(word_share(model, team, w)) for w in known)
        for team, count in model["messages"].items()
    }
    top = max(logs.values())
    raw = {team: math.exp(value - top) for team, value in logs.items()}
    norm = sum(raw.values())
    return dict(sorted(((team, r / norm) for team, r in raw.items()), key=lambda p: (-p[1], p[0])))


def telling_words(model, team, n=5):
    """The words whose share in `team` most exceeds their share in all other teams."""
    a, size = model["smoothing"], len(model["vocabulary"])
    rest = Counter()
    for other, counts in model["counts"].items():
        if other != team:
            rest.update(counts)
    def lift(word):
        return word_share(model, team, word) * (rest.total() + a * size) / (rest[word] + a)
    return sorted(model["vocabulary"], key=lambda w: (-lift(w), w))[:n]
```

*Smoothing* adds 1 to every count, so a word a team has never used lowers its score instead of ruling it out; words the model has never seen are skipped. `team_odds` subtracts the largest log score before converting back, so long messages, whose products would be too small to store, still work. `telling_words` ranks words by how much more often this team uses them than all others pooled, which answers "why did it pick Billing?".

Trace it on six training messages. Accounts has "cannot log in password reset" and "locked out of my account", 10 words. Billing has "charged twice refund please" and "refund for wrong charge", 8 words. Orders has "order not arrived" and "where is my order", 7 words. There are 22 distinct words. Score "refund for my order". Each team's share of messages is $2/6$, so that factor cancels. For Billing, "refund" is 2 of 8 words, smoothed to $(2 + 1) / (8 + 22) = 3/30$.

| Team | refund | for | my | order | Product |
| --- | --- | --- | --- | --- | --- |
| Accounts | 1/32 | 1/32 | 2/32 | 1/32 | $2 / 32^4 \approx 1.91 \times 10^{-6}$ |
| Billing | 3/30 | 2/30 | 1/30 | 1/30 | $6 / 30^4 \approx 7.41 \times 10^{-6}$ |
| Orders | 1/29 | 1/29 | 2/29 | 3/29 | $6 / 29^4 \approx 8.48 \times 10^{-6}$ |

Dividing each product by their sum gives Orders 47.7%, Billing 41.6% and Accounts 10.7%. The message really is ambiguous, since a refund for an order could belong to either team, and a model that says so is doing its job.

Naive Bayes counts correlated words twice, since "charged" and "twice" usually come together, so its probabilities rank well but are not *calibrated* in the sense of Chapter 5. As the automation line will show, that matters less than you might expect. Logistic regression on the same counts is usually a little better, and a sensible second model. On the 1,000 expert-labelled messages, the steps compared like this.

| Step | Right first time | Routed alone at 95% | Time per message | Needs |
| --- | --- | --- | --- | --- |
| Everything to Orders | 33% | 0% | None | Nothing |
| 40 phrase rules | 97% of the 18% they match | 18% | Under 1 ms | An afternoon with triage staff |
| Word counts, linear | 86% | 70% | About 1 ms | History labels |
| Pretrained model, adapted | 91% | 81% | 30 to 60 ms | Graphics-card hours; more upkeep |

Both are cheap to run at this volume. The difference is 11 points of automation, about seven hours of triage a day, mostly in Polish and Romanian, where the word model has little history. Launch the word model, ready in a week and easy to explain; run the pretrained one in shadow, and switch when it wins on the test set *and* in every language.

## Measuring it on the test set

Rows are the true team and columns the word model's first choice, on the 1,000 test messages.

| True \ Predicted | Orders | Billing | Accounts | Devices | Care | Total |
| --- | --- | --- | --- | --- | --- | --- |
| Orders | 300 | 18 | 4 | 8 | 0 | 330 |
| Billing | 25 | 180 | 12 | 3 | 0 | 220 |
| Accounts | 5 | 15 | 170 | 10 | 0 | 200 |
| Devices | 6 | 2 | 8 | 156 | 8 | 180 |
| Care | 0 | 1 | 2 | 9 | 58 | 70 |

### Python
```python
def team_report(truth, predicted):
    """For each team: (messages, recall, precision). None where a team never appears."""
    report = {}
    for team in sorted(set(truth) | set(predicted)):
        real = sum(t == team for t in truth)
        called = sum(p == team for p in predicted)
        hits = sum(t == p == team for t, p in zip(truth, predicted))
        report[team] = (real, hits / real if real else None, hits / called if called else None)
    return report
```

The diagonal sums to 864, so the model is right first time on 86.4%. Recall runs from 81.8% for Billing (180 of 220) to 90.9% for Orders (300 of 330); precision from 83.3% for Billing (180 of the 216 it predicted) to 89.3% for Orders.

Two cells stand out. Billing and Orders are confused both ways, as the "refund for my order" trace predicted. And 9 of 70 Care messages went to Devices: the words overlap, but a broken pendant in the Devices queue waits hours for someone who cannot help. So two defences follow: the urgency model, and a guard that never routes a message alone when Care is in its top two. The true team was in the top three for 97% of messages, which makes suggestions worth showing.

## Knowing when not to answer

The most useful feature of this system is the ability to say "not sure". Send confident cases straight to a team, and leave the rest to a person, with the model's top three suggestions shown.

Choose the line from data. Find the lowest confidence at which the automatic decisions are still as good as you need.

### Python
```python
def automation_line(confidence, correct, needed=0.95):
    """The lowest confidence at which automatic decisions meet the target.

    Returns (line, share automated), or (None, 0.0) if no line is good enough.
    """
    ranked = sorted(zip(confidence, correct), reverse=True)
    best, right = (None, 0.0), 0
    for count, (score, ok) in enumerate(ranked, start=1):
        right += ok
        last_of_ties = count == len(ranked) or ranked[count][0] != score
        if last_of_ties and right / count >= needed:
            best = (score, count / len(ranked))
    return best
```

The share automated is a number that managers understand: "we can sort 70% of messages at 95% accuracy". When the model improves, the share goes up and the promise stays the same.

The function walks down from the most confident message, counting correct ones, and asks: if everything this confident or more were automated, would the set be accurate enough? It may only stop after the last of a group of equal confidences, since a line cannot automate one message scoring 0.96 and not another. Trace it on ten messages.

| Confidence | 0.98 | 0.97 | 0.95 | 0.93 | 0.90 | 0.88 | 0.86 | 0.80 | 0.74 | 0.61 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Correct | yes | yes | yes | yes | no | yes | yes | yes | no | no |
| Accuracy so far | 1/1 | 2/2 | 3/3 | 4/4 | 4/5 | 5/6 | 6/7 | 7/8 | 7/9 | 7/10 |

For a target of 90%, the answer is a line of 0.93, automating 40%. For 85%, the line drops to 0.80 and automates 80%, even though the lines at 0.90 and 0.88 fail on the way: the promise is about the automated set as a whole, and 7 of 8 is 87.5%.

The function does *not* need calibrated probabilities. It uses only their order and whether each decision was right, so an overconfident model whose 0.99 means 95% still gets a correct line. It does need a test set that looks like the messages to come, and a fresh line for every model version, since a retrained model's 0.90 means something different.

![Two curves of accuracy against share of messages routed automatically. Both fall from near 100% at the left. A dashed line marks 95%. The word-count model crosses it at 70%, the pretrained model at 81%. At 100% automated they reach 86.4% and 91%.](09-automation-curve.svg)
<p align="center">Figure 1: The automation curve. Each point is the accuracy of the automated messages if this share, the most confident first, were routed without a person.</p>

The word model is 86.4% right overall and 95.3% right on its most confident 70%, so on the other 30% it is right only about two times in three: exactly where a person adds most. Busy staff may accept the first suggestion by habit, so hide the suggestions for a small random share of triage messages and compare accuracy with and without them.

## Urgent is a separate question

Do not make "urgent" one of the teams. A billing message can be urgent too. Use a second model with a yes or no answer, and set its line for high recall. Reading ten messages that were not urgent costs a few minutes. Missing one from someone locked out of a medical device costs far more.

Keep a few hard rules on top. Certain words always reach a person, whatever the model says.

This line is chosen the other way round. The automation line had to keep the automated set accurate; this one has to catch a target share of the urgent messages, and the question is how many false alarms that costs.

### Python
```python
def recall_line(scores, urgent, target=0.98):
    """The highest line that still flags `target` of the urgent messages (0 < target <= 1).

    Returns (line, share of all messages flagged). Raises ValueError with no urgent messages.
    """
    total = sum(urgent)
    if not total:
        raise ValueError("no urgent messages to measure recall on")
    ranked = sorted(zip(scores, urgent), reverse=True)
    caught = 0
    for count, (score, is_urgent) in enumerate(ranked, start=1):
        caught += is_urgent
        last_of_ties = count == len(ranked) or ranked[count][0] != score
        if last_of_ties and caught / total >= target:
            return score, count / len(ranked)
```

Walking down, it stops at the first line that catches enough; for a target of at most 1, the last line always does. Take four urgent messages scoring 0.95, 0.81, 0.52 and 0.21, and six others at 0.90, 0.70, 0.66, 0.40, 0.33 and 0.10. Catching three of the four needs a line of 0.52, flagging six messages; catching all four needs 0.21, flagging nine. The final few points of recall are always the most expensive.

About 1.5% of messages are urgent, 300 a day. At 90% recall, the model flags 500 messages and misses 30 urgent ones a day. At 98%, it flags 1,400 and misses 6. The extra 900 false alarms cost about five hours of reading; thirty missed pendants a day is not a trade to make. So the target is 98%, with the urgent queue staffed around the clock.

The hard rules, phrases such as "smell gas" or "pendant not working", catch what the model has not learned. Write them with the Care team, add one whenever an audit finds a miss a phrase would have caught, and remove one when it floods the queue.

## The whole design

![Messages from email, web form and chat enter intake, which cleans, masks and detects language. The router applies rules, the team model and the urgency model, then the two lines, and sends each message to a team queue or to triage, writing a decision log. Staff moves and closures flow into a label store; a weekly job retrains, chooses new lines and publishes the model to the router.](09-routing-flow.svg)
<p align="center">Figure 2: The routing system. The upper row handles each message in well under a second; the lower row turns corrections into the next model.</p>

Follow a chat message through Figure 2. Intake cleans it, masks it and detects its language in about 10 milliseconds. The router fetches the customer's products, orders and payment failures in parallel, giving up after 100 milliseconds and using the training defaults for anything missing. The models take a millisecond each, or up to 60 for the pretrained one, and queueing the message about 100: far inside the 5-second budget. The router has one call.

```text
POST /route
  request:  message_id, thread_id, channel, text, customer_id, received_at
  response: queue, urgent, decided_by ("rule", "model" or "person"),
            suggestions [(team, probability) x 3], model_version
```

Every response also goes to a decision log with the features used, which answers "why did this go to Billing?" a month later. A reply in an existing thread skips the router and stays with its team, because moving a conversation mid-way is worse than a slightly wrong owner.

### Python
```python
ALWAYS_URGENT = ("smell gas", "carbon monoxide", "pendant not working", "no heating", "can't get in")
SURE_RULES = (("reset my password", "Accounts"), ("copy of my invoice", "Billing"))


def route(text, odds, urgency, team_line, urgent_line):
    """Decide where one cleaned message goes.

    odds: team -> probability, most likely first. Returns the queue, whether the
    message is urgent, what decided it, and three suggestions for a person.
    """
    lowered = " ".join(text.lower().replace("\u2019", "'").split())
    urgent = urgency >= urgent_line or any(p in lowered for p in ALWAYS_URGENT)
    suggestions = list(odds)[:3]
    for phrase, team in SURE_RULES:
        if phrase in lowered:
            return {"queue": team, "urgent": urgent, "by": "rule", "suggestions": suggestions}
    if lowered and suggestions and odds[suggestions[0]] >= team_line:
        return {"queue": suggestions[0], "urgent": urgent, "by": "model", "suggestions": suggestions}
    return {"queue": "triage", "urgent": urgent, "by": "person", "suggestions": suggestions}
```

Urgency is decided first and separately, so a message routed by a rule or the model is still flagged. Curly apostrophes, which phones insert, become straight ones; otherwise "can’t get in" would slip past the rule. An empty message, such as an email that was all quoted history, goes to a person, and so does one with no model output at all.

That last case is the most important decision in the design. If the router is down, the helpdesk waits five seconds and puts the message in triage, as before the model existed. The model makes the service faster; it is never what keeps it running.

## Deep dive: teams change, intents last

Renames and merges are easy: `current_name` rewrites history. A split is hard: if Billing becomes Payments and Refunds, three years of Billing labels say nothing about which half each message belongs to.

The lasting fix is to predict something steadier than the organisation chart. An *intent* is what the customer wants: a password reset, a refund for a late order, a thermostat gone offline. There are about 35 here, and a table owned by operations maps each to a team.

![Eight intents on the left, five teams on the right, joined by lines. Password trouble and change of details go to Accounts; double charge and refund status to Billing; late delivery to Orders; thermostat offline and lock will not open to Devices; pendant not responding to Care. A note says operations edit the table without retraining.](09-intents-teams.svg)
<p align="center">Figure 3: The model predicts intents; a table maps them to teams. A reorganisation edits the table, not the model.</p>

Splitting Billing then means editing a few rows. The price is labels: closures give teams for free, but intents need about 10,000 labelled by people, helped by the helpdesk's closing reason codes. Launch on teams and move to intents within a few months, before the first reorganisation lands. A third option, a large language model given a description of each team, needs no labels to start and is edited by rewriting descriptions; but it sends customer text to the model's host, and its confidences still need a line chosen on labelled data.

## Deep dive: keeping the promise

The line was chosen on 1,000 messages, and on new messages the accuracy above it can easily fall below 95%. To promise 95%, you want to be fairly sure the *true* accuracy is at least that. The Wilson *lower confidence bound* is a standard formula for the lowest proportion consistent with what you observed; with $z = 1.645$, the true value lies above it about 95% of the time.

### Python
```python
def wilson_lower(right, total, z=1.645):
    """A lower bound for the true share right, given `right` out of `total`."""
    if total == 0:
        return 0.0
    p = right / total
    centre = p + z * z / (2 * total)
    spread = z * math.sqrt(p * (1 - p) / total + z * z / (4 * total * total))
    return (centre - spread) / (1 + z * z / total)


def cautious_line(confidence, correct, needed=0.95, z=1.645):
    """Like automation_line, but the lower bound on accuracy must meet the target."""
    ranked = sorted(zip(confidence, correct), reverse=True)
    best, right = (None, 0.0), 0
    for count, (score, ok) in enumerate(ranked, start=1):
        right += ok
        last_of_ties = count == len(ranked) or ranked[count][0] != score
        if last_of_ties and wilson_lower(right, count, z) >= needed:
            best = (score, count / len(ranked))
    return best
```

With `z=0` the bound is the observed share and `cautious_line` agrees with `automation_line`. With the default, small samples must clear a higher bar. Here is the word model's curve with the bound for test sets of 1,000 and 4,000 messages.

| Share automated | Observed | Bound, 1,000 | Bound, 4,000 |
| --- | --- | --- | --- |
| 50% | 97.2% | 95.7% | 96.5% |
| 55% | 96.7% | 95.2% | 96.0% |
| 60% | 96.3% | 94.8% | 95.6% |
| 65% | 95.8% | 94.4% | 95.1% |
| 70% | 95.3% | 93.8% | 94.6% |

With 1,000 test messages, an honest 95% promise covers about 55% of messages, not 70%; with 4,000, about 65%. So 3,000 more expert labels, about 67 hours for two experts at 40 seconds each, buy ten points of automation.

One global line can also hide uneven quality. Suppose the automated 70% is made of 75% of English messages at 95.8% and 33% of other languages at 88%. The average passes, and those customers get fewer automated messages and more mistakes among them. Check the promise per language and channel; give a failing slice its own line or leave it with people.

## Deep dive: finding the rare urgent message

Staff rarely set the priority field, so urgency needs fresh labels against a guide saying exactly what counts: a risk to safety, a vulnerable person without heating or an alarm, someone shut out of their home.

Rarity makes measurement expensive. A random 5,000 messages hold about 75 urgent ones. If the model catches 73, recall looks like 97%, but the true value could be anywhere from about 92% to 99%. Pinning 98% down to within a point needs roughly 750 urgent examples, or 50,000 random labels. Label in layers instead. A wide screen, a low model score or any word on a long warning list, splits a week's 140,000 messages into a *likely* pile and an *unlikely* one, and you label a sample of each.

| Pile | Messages | Labelled | Urgent found | Estimated urgent |
| --- | --- | --- | --- | --- |
| Likely | 14,000 | 2,000 | 290 | $14{,}000 \times 290 / 2{,}000 = 2{,}030$ |
| Unlikely | 126,000 | 3,000 | 2 | $126{,}000 \times 2 / 3{,}000 = 84$ |

The week held about 2,114 urgent messages, 1.5%, and the screen caught about 96%. The 3,000 unlikely labels found only two, but they are the only evidence of what the screen misses; without them, recall measured inside the screen looks better than it is. Weight each pile by its size when computing recall, and read the misses closely: they are the next hard rules.

## Deep dive: something new arrives

A new product launches. The model skips its unknown name, the rest of each message sounds like several teams, and confidence falls below the line. This is the "not sure" design working: the system fails towards people, not wrong teams. You still want to know quickly.

### Python
```python
def unfamiliar_words(texts, vocabulary, min_count=20):
    """Words in at least `min_count` recent messages that the model has never seen."""
    counts = Counter(w for text in texts for w in set(words_of(text)) if w not in vocabulary)
    return sorted(((w, c) for w, c in counts.items() if c >= min_count), key=lambda p: (-p[1], p[0]))
```

It counts the recent messages containing each unknown word. Run daily, it shows the product's name in hundreds of messages on launch day, and also a new courier's name or a misspelling that has caught on. Each needs a decision: a new intent with a few hundred labels, or a rule until the model learns the word.

## Deep dive: learning from corrections

Each time staff move a message, that is a new label. Messages the model was unsure about teach it most, so have those labelled first. Also check a random sample of the confident ones, because nobody corrects a mistake they never see.

The loop has a trap. Once the model routes 70% of messages, most labels come from teams that received a message *because the model chose them*. If a team answers a misrouted message instead of passing it on, the label agrees with the model's mistake, and retraining entrenches it. A random audit of automated messages, chosen without regard to confidence, breaks the loop: it checks the promise and corrects the training data.

### Python
```python
import random


def pick_for_labelling(confidence, budget, audit_share=0.2, seed=0):
    """Choose message ids for experts to label this week.

    confidence maps a message id to its top team's probability. Most of the
    budget goes to the least confident messages; `audit_share` of it is a
    random sample of the rest, so that confident mistakes are found too.
    """
    ranked = sorted(confidence, key=lambda m: (confidence[m], m))
    budget = min(budget, len(ranked))
    audit = round(budget * audit_share)
    unsure, rest = ranked[: budget - audit], ranked[budget - audit:]
    return unsure + random.Random(seed).sample(rest, audit)
```

Labelling the least confident first is called *uncertainty sampling*; the random part keeps estimates honest. If 70 of a week's 350 labels are audits and 2 are wrong, that is 97% with a Wilson bound of about 92%, too weak alone. Pooled over four weeks, 280 audits with 10 wrong give 96.4% with a bound of about 94.1%: close to the promise, and worth watching.

![A loop. The router sends confident messages to teams and unsure ones to triage. Teams close or move messages, and those closures become labels. Two extra paths feed experts: the least confident messages, and a random audit of automated ones. Expert labels feed the next training set and the weekly check of the 95% promise.](09-learning-loop.svg)
<p align="center">Figure 4: Learning from corrections. Only the random audit sees confident mistakes that nobody corrected.</p>

## Trying it on real messages

Launch in steps, as Chapter 6 describes, with one extra step: shadow for two weeks; then suggestions only, measuring triage speed and accuracy; then automation on the web form, whose messages are most structured; then everywhere, shrinking the triage pool gradually.

To prove automation helps, randomising by message is flawed: automated messages shrink the triage queue, which speeds up the control messages too, so the comparison understates the effect. Alternate by half-day instead, over four weeks so that each weekday appears in both arms. The main measure is time until the right team replies; the guardrails are reopen rate and urgent response time.

## Monitoring

Chapter 7 explains how to compare distributions over time. These are the signals specific to this system.

| Signal | Normal | Alarm | Usual cause |
| --- | --- | --- | --- |
| Share routed alone | 68% to 72% | Below 60% | New topic, intake change, bad model |
| Pass-on share after automatic routing | 4% to 6% | Above 8% | Falling accuracy, or an unannounced reorganisation |
| Share flagged urgent | 6% to 8% | Above 12% or below 4% | Cold snap, outage, broken model |
| Audit accuracy, four weeks pooled | Bound above 94% | Bound below 93% | The promise is at risk |

In a freezing week, genuine heating emergencies rise, so check the weather before rolling back. Each alarm has an owner and a first step: for a falling automation share, read 30 messages that fell below the line.

## From small to large

At 500 messages a day and three teams, rules and people are enough; a model would save minutes. At 5,000, a word model offering suggestions pays for itself. This chapter's design fits 20,000. At 200,000 a day in 20 languages and 40 teams, add intents, a multilingual pretrained model, a line per language and a standing labelling team. At every size, suggestions come before automation, because they build the logs, the test set and the staff's trust that automation needs.

## Common mistakes

**Measuring plain accuracy.** The useful number is the share that can be automated at the promised accuracy.

**Training on the first team chosen.** Use the team that closed the message, under today's names.

**Making urgent a team.** Urgency cuts across teams and needs its own model and recall target.

**Choosing the line with no margin.** Use a lower bound or more test data.

**Retraining only on corrections.** Without a random audit, the model's confident mistakes become its labels.

**Letting the model be the service.** When it fails, messages must still reach people.

## In an interview

Start with the decision and the two promises, and talk about labels before models. Interviewers listen for the "not sure" path, for urgency as a separate question, and for the day the teams change.

**"Why not add urgent as a sixth class?"** Because urgency belongs to a message, not a team, and a billing message can be urgent. One class would force a choice between "urgent" and "Billing", and its recall target would fight the team accuracy target. Two models with their own lines keep the decisions independent.

**"Offline accuracy rose from 86% to 91%, but the pass-on rate did not fall. Why?"** Perhaps the line was not reset, so the share automated stayed the same and the gain was spent below the line, where people decide anyway. Or the test set no longer looks like current traffic. I would check the share automated first.

**"How do you know the 95% promise holds after launch?"** A weekly random audit of automated messages, pooled over a month and judged with a lower bound. The pass-on rate is faster but weaker, because staff do not always pass on a wrong message.

## Try it

1. A new product launches and brings a new kind of message. How would you notice, and what happens until the model has learned it?
2. How would you explain to a customer why their message went to the wrong team?
3. Confidences are 0.99, 0.96, 0.96, 0.91, 0.85, 0.80, 0.72 and 0.55, and the model was right on all except one of the 0.96 messages and the 0.72. What does `automation_line` return for a target of 80%?
4. Eight messages score 0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3 and 0.2 for urgency, and those at 0.9, 0.7 and 0.4 are urgent. Find the recall line for targets of 90% and 60%.
5. Billing splits into Payments and Refunds next month. What changes?

## Worked answers

**1.** Confidence falls on the new messages, so they go to triage and people route them; nothing goes to a wrong team automatically. You notice a rising share below the line, and `unfamiliar_words` shows the product's name in hundreds of messages. Add an intent, label a few hundred of the triaged messages, and retrain; meanwhile a rule can route the obvious ones.

**2.** Briefly, without blaming a machine: "Your message reached a team that could not help, and we passed it on. We are sorry for the wait." Internally, the decision log shows the model version, top three teams and telling words, which is what fixing the cause needs.

**3.** In order: 0.99 gives 1/1. The two 0.96 messages go together, 2/3 = 67%. Then 3/4 at 0.91, 4/5 = 80% at 0.85, 5/6 = 83% at 0.80, 5/7 = 71% at 0.72 and 6/8 = 75% at 0.55. The lowest qualifying line is 0.80, automating 6 of 8: (0.80, 0.75).

**4.** All 3 urgent messages are needed for 90%, since 2 of 3 is 67%, so the line is 0.4 and 6 of 8 are flagged: (0.4, 0.75). For 60%, 2 of 3 is enough, reached at 0.7: (0.7, 0.375).

**5.** With a team model, Billing history cannot be split. Send Billing messages to a shared queue and train a small model to separate Payments from Refunds on the new teams' closures, tens of thousands within two weeks. With an intent model, refund intents map to Refunds and the rest to Payments, and nothing is retrained. Either way, choose new lines.

## Summary

Routing support messages is a decision problem: the right team quickly, and urgent messages to a person at once. Measure time until the right team replies online, and offline the share routed alone at a promised accuracy. Take labels from the team that closed each message, under today's names, and judge models on a small expert-labelled test set. Clean and mask the text. Start with rules and word counts; move to a pretrained model when its extra automation is worth the upkeep. Choose the automation line from data with a lower bound, per language. Give urgency its own model, recall target and hard rules. Predict intents when teams change often. Let the system fail towards people, and keep a random audit of confident decisions, because the mistakes nobody sees are the ones the model will otherwise learn.
