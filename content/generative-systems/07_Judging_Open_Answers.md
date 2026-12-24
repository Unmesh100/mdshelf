# 07. Judging Open Answers

There is one correct answer to 17 times 24. There are many good summaries of a report. How do you know whether a change made things better?

Two good summaries may share hardly a word, and a bad one can look much like a good one: the same length, the same tone, one wrong date. Most of what generative systems produce is like the summary. If you cannot measure it, every change to a prompt, a model or a set of passages is a guess, and your users find out which guesses were wrong.

This chapter builds the measuring tools: questions that can be answered, checks in code, a model as a judge and a check on the judge, exact numbers for telling improvement from luck, a test set from real cases, and signals from real use.

## The running example

A housing association owns 12,000 homes. When a tenant reports a repair, an officer opens a *case* and adds dated notes as it goes along: the report, the survey, the parts ordered, every phone call. Cases often change hands, and a long one can have forty notes. The association uses a model for two jobs:

1. **Handover summaries.** When a case moves to a new officer, the model writes a summary of at most 80 words from the notes. About 300 cases change hands each week.
2. **Draft replies.** When a tenant complains, the model drafts a reply from the notes, which an officer edits and sends. About 250 complaints arrive each week.

A summary could state a date that is not in the notes, so work is missed. It could leave out the deadline the new officer must meet. It could say "the tenant has been kept informed" when the notes show a missed call back, and that sentence could later be quoted to the housing ombudsman. A reply could be accurate and still sound cold to a family living with mould.

Measurement serves decisions, so start by listing them:

| Decision | What you need to know | When |
| --- | --- | --- |
| Ship a new prompt or model? | Is it better, and has nothing important got worse? | Before each release |
| Is a change safe? | Does it pass every must-pass case? | On every change, automatically |
| Is quality holding in use? | Are officers editing more, or complaints rising? | Weekly |
| Where should we work next? | Which kinds of case fail most? | Monthly |

The first two are *offline*, measured on stored cases; the last two are *online*, measured from real use. You need both.

## Break "good" into questions

"Rate this from 1 to 10" gives noise. Two people use the scale differently, one person drifts over an afternoon, a 7 does not say what to fix, and an average of 7.4 can hide one fatal error. Ask things that can be answered with yes or no:

- Is every claim supported by the source?
- Does it mention the deadline?
- Is it under 80 words?
- Would a new customer understand it?

Each question checks one property, each failure says what to fix, and a yes or no is far easier to agree on than a point on a scale.

A summary of 84 words is a nuisance; one that invents a date is dangerous. So mark each question as a *must*, where one failure fails the whole answer, or a *should*, which is tracked but does not fail it alone. Here is the list for handover summaries:

| Question | Kind | Checked by |
| --- | --- | --- |
| Is it at most 80 words? | should | code |
| Does it give the case reference? | must | code |
| Does it mention the next deadline? | must | code |
| Is every date in it also in the notes? | must | code |
| Is it free of template leftovers, such as `[contractor]`? | must | code |
| Is every statement supported by the notes? | must | model, checked by people |
| Does it mention any health or safety risk in the notes? | must | model, checked by people |
| Could an officer new to the case act on it? | should | people |

Write each question so that two careful people would give the same answer, which means defining the awkward cases. A statement is *supported* if the notes say it or it follows directly from them. "The tenant is upset" is supported by "Tenant phoned, upset"; "the tenant is considering legal action" is not, unless a note says so. Writing such examples into the question saves hours of argument later.

## Three kinds of judge

Some of these can be checked by code, some by a model and some only by a person. Use the cheapest one that is reliable.

| Judge | Good at | Weak at | Rough cost per judgement | Speed |
| --- | --- | --- | --- | --- |
| Code | Format, length, links, whether tests pass | Meaning | nothing | milliseconds |
| A model | Tone, coverage, support from a source | Its own blind spots | about £0.004 | seconds |
| A person | Usefulness, taste | Speed, cost | about £1 | minutes |

The costs are illustrative: a 1,500-token judging prompt and a 100-token reply at £2 and £8 per million tokens, and two minutes of an experienced officer's time.

The three work as layers. Code checks are cheap enough to run on every answer and to guard the live system: a summary that fails one never reaches an officer. The model judge runs on every test case and a sample of live answers. People read a smaller sample, and mark the cases used to check the model judge.

![Three stacked layers: code checks on every answer, a model judge on every test case and a sample of live answers, and people on a weekly sample, with an arrow from people back to the model judge labelled check the judge](07-judging-ladder.svg)
<p align="center">Figure 1: Cheap checks everywhere, expensive ones where they count</p>

## Checks in code

Start with everything code can decide: it is free, instant and never changes its mind. Dates are the riskiest detail in a handover, and the house style writes them as "6 March" or "6 Mar".

### Python
```python
import re

MONTHS = ["january", "february", "march", "april", "may", "june", "july",
          "august", "september", "october", "november", "december"]

def dates_in(text):
    """Every date written like '6 March', '6 Mar' or '6th March', as (month, day) pairs."""
    found = set()
    for day, word in re.findall(r"\b(\d{1,2})(?:st|nd|rd|th)? ([A-Za-z]{3,9})\b", text):
        for number, name in enumerate(MONTHS, start=1):
            if name.startswith(word.lower()) and 1 <= int(day) <= 31:
                found.add((number, int(day)))
    return found

def check_summary(summary, notes, reference, deadline, limit=80):
    """The checks code can make on a handover summary. Returns check -> passed."""
    wanted = dates_in(deadline)
    if len(wanted) != 1:
        raise ValueError(f"cannot read the deadline {deadline!r}")
    written = dates_in(summary)
    return {
        "short enough": len(summary.split()) <= limit,
        "has the case reference": re.search(rf"\b{re.escape(reference)}\b", summary) is not None,
        "mentions the deadline": wanted <= written,
        "every date is in the notes": written <= dates_in(notes),
        "no template left over": re.search(r"\[[^\]]*\]|\{[^}]*\}", summary) is None,
    }
```

`dates_in` looks for one or two digits, an optional "st", "nd", "rd" or "th", a space and a word of three to nine letters, which counts as a month if a month's name starts with it. So "Mar" and "Sept" work, while "2 bedrooms" and "10 mayors" do not. Dates are (month, day) pairs without a year, since notes rarely give one.

`check_summary` returns a dictionary, so a failure says which check failed. A deadline it cannot read is an error in the test case, not a failure of the summary. The reference must stand alone, so "RP-204171" does not count as "RP-20417", and anything in square or curly brackets is taken as an unfilled template.

Here are the notes of case RP-20417:

```text
2 Feb: Tenant reports black mould in bedroom and bathroom. Child in the home has asthma.
5 Feb: Surveyor visit booked for 9 Feb.
9 Feb: Survey found condensation and a failed bathroom extractor fan. Replace fan; mould wash to both rooms.
16 Feb: Fan ordered from Brightwell Electrical.
23 Feb: Tenant phoned, upset that no date has been set. Promised a call back by 26 Feb.
27 Feb: Called tenant back. Work booked for 6 March. Inspection after the work due 20 March.
```

Two candidate summaries, with the deadline "6 March":

> **A.** RP-20417, Flat 3 Alder House. Black mould in bedroom and bathroom since 2 Feb; a child in the home has asthma. Survey on 9 Feb found condensation and a failed bathroom fan. A new fan and a mould wash are booked for 6 March with Brightwell Electrical. The promised call back on 26 Feb came a day late, and the tenant is upset. Inspection due 20 March.

> **B.** Damp case at Alder House. Mould was reported in February and the survey found a broken fan. Work is booked for 16 March and the tenant has been kept informed throughout. Next step: confirm with [contractor].

| Check | A (67 words) | B (36 words) | Why B fails |
| --- | --- | --- | --- |
| short enough | pass | pass | |
| has the case reference | pass | fail | no reference at all |
| mentions the deadline | pass | fail | it says 16 March, not 6 March |
| every date is in the notes | pass | fail | 16 March appears nowhere in the notes |
| no template left over | pass | fail | `[contractor]` |

B fails four musts, found in under a millisecond. The wrong date probably blends "16 Feb" with "6 March", exactly the error a hurried reader misses, because 16 March looks reasonable.

Know the limits. The checks follow the house style, so "March 6" is not read: a good summary would then fail the deadline check, the safe direction, but an invented "March 16" would slip past the date check. Test checks like these with awkward inputs, as you would test the model. And code cannot see that "the tenant has been kept informed throughout" contradicts the notes. That needs something that understands meaning.

## Using a model as a judge

Give it one question at a time, the source material and examples of a pass and a fail. Ask for the reason first and the verdict second.

One question, because a judge asked five things does each worse and gives one verdict you cannot pull apart. The source, because "supported" means supported *by something*. Examples, because they show where the line is better than any definition. Reasons first, because of the loop in Chapter 1, One Token at a Time: once a model has written "PASS", everything after it is written to fit.

### Python
```python
def judge_prompt(question, notes, summary, passing, failing):
    """One yes-or-no question about one summary, with an example of each verdict."""
    return "\n\n".join([
        "You check handover summaries written for housing officers.",
        f"Question: {question}",
        f"An example that passes:\n{passing}",
        f"An example that fails:\n{failing}",
        f"<notes>\n{notes}\n</notes>",
        f"<summary>\n{summary}\n</summary>",
        "Give your reasons in two or three sentences. Then write one last line, "
        "exactly VERDICT: PASS or VERDICT: FAIL.",
    ])

def read_verdict(reply):
    """'PASS' or 'FAIL' from the judge's last line, or None if it broke the format."""
    lines = [line.strip() for line in reply.splitlines() if line.strip()]
    if not lines:
        return None
    match = re.fullmatch(r"VERDICT:\s*(PASS|FAIL)", lines[-1], re.IGNORECASE)
    return match.group(1).upper() if match else None
```

The fixed parts come first and the material last, fenced in tags, as Chapter 2, Prompts Are Interfaces, recommends. `read_verdict` accepts only a last line of exactly the agreed form, ignoring case and blank lines; a verdict followed by second thoughts, or "PASSED", returns `None`.

Treat `None` as its own outcome, never as a pass. Ask once more, then record the case as unjudged and count how often it happens. A judge that defaults to PASS on broken replies flatters every version on the hardest cases, because those are the ones that confuse it.

The judge is a prompt like any other: a fixed model version, temperature 0, a fingerprint stored with every verdict. When the judge changes, old and new scores are no longer comparable, so rerun the old version under the new judge before comparing.

### Checking one claim at a time

Asked "Is every statement supported?" about a long summary, a judge may pass one false sentence among eight good ones. Asking about each sentence separately is slower, much more sensitive, and says *which* sentence failed.

### Python
```python
def split_claims(text):
    """Cut a summary into sentences, so each can be checked on its own."""
    return [part.strip() for part in re.split(r"(?<=[.!?])\s+", text.strip()) if part.strip()]

def support_share(text, is_supported):
    """Ask about each sentence separately. Returns the supported share and the failures."""
    claims = split_claims(text)
    if not claims:
        raise ValueError("there is nothing to check")
    failures = [claim for claim in claims if not is_supported(claim)]
    return 1 - len(failures) / len(claims), failures
```

`split_claims` cuts after a full stop, question mark or exclamation mark followed by space. `is_supported` asks about one claim and returns true or false, so the same code works with a model, a person's answers or a stand-in for testing. On summary B:

| Claim | Supported? |
| --- | --- |
| Damp case at Alder House. | yes |
| Mould was reported in February and the survey found a broken fan. | yes: "failed" and "broken" mean the same here |
| Work is booked for 16 March and the tenant has been kept informed throughout. | no: wrong date, and the notes show a late call back |
| Next step: confirm with [contractor]. | no: not in the notes, and a template left over |

The share is 0.5, and the two failures are named. Summary A scores 1.0 on all six of its sentences.

A sentence is a rough unit: the third one holds two claims, and an address like "St. Mary's Road" splits in the wrong place. A sturdier pipeline first asks a model to list the factual claims, at the cost of one more call. Since cost grows with the number of claims, a common compromise is one call that numbers the claims and returns a verdict for each.

## Judges have habits

They may favour longer answers, the first of two options, or text that resembles their own. Each habit can be measured, and each has a counter:

| Habit | How to see it | What to do |
| --- | --- | --- |
| Prefers the answer shown first | Swap the order; count changed verdicts | Ask both ways; count a win only if both agree |
| Prefers longer answers | Pad a good answer with filler; see if it wins | Say length is no merit; check length in code |
| Prefers its own family's writing | Compare with people, split by which model wrote the answer | Use a judge from another family |
| Trusts a confident tone | Plant confident, wrong statements | Judge claims against the source, one at a time |
| Passes when unsure | Passes more hard cases than people do | Fail examples near the line; count failures caught |

### Comparing two answers

Often you only need to know which of two replies is better: the current prompt's or the new one's. Choosing between two is easier than grading one, for people and models alike, but it does not say whether either is acceptable, so use it alongside the must-pass checks.

When comparing two answers, ask twice with the order swapped, and count a win only if both agree.

### Python
```python
def compare_pair(judge, first, second):
    """Ask twice with the order swapped. Returns 'first', 'second' or 'tie'.

    judge(a, b) answers 'A' if it prefers the answer shown first, 'B' otherwise.
    """
    one, two = judge(first, second), judge(second, first)
    if one == "A" and two == "B":
        return "first"
    if one == "B" and two == "A":
        return "second"
    return "tie"
```

The judge sees `first` as A in the first round and as B in the second. A judge that really prefers `first` says A and then B. A judge that just likes whatever comes first says A both times, and that counts as a tie.

![Each pair is judged twice, old then new and new then old; a two by two grid shows that A then B means old wins, B then A means new wins, and A then A or B then B is a tie](07-swap-order.svg)
<p align="center">Figure 2: A win must survive the swap</p>

Here is a trace of five pairs of draft replies, with the old prompt's reply passed as `first`:

| Pair | Round 1: old shown first | Round 2: new shown first | Result |
| --- | --- | --- | --- |
| 1 | A (old) | B (old) | old wins |
| 2 | B (new) | A (new) | new wins |
| 3 | A (old) | A (new) | tie |
| 4 | B (new) | A (new) | new wins |
| 5 | A (old) | A (new) | tie |

Asked once, old first, the old prompt wins 3 to 2. With the swap, the new one wins 2 to 1 with 2 ties: in pairs 3 and 5 the judge could not tell the replies apart and fell back on position. Report the tie rate too; a high one means the versions are close or the question is too vague.

## Judge the judge

Above all, judge the judge. Take a hundred cases that people have marked, and measure how often the model agrees with them. Kappa, from the book *Learning Systems* (Chapter 2, Data and Labels), is a fair way to do it. If agreement is poor, improve the question before trusting any score.

Agreement alone is not enough here, because what you most need from a judge is that it catches failures, and failures are the minority.

### Python
```python
def judge_report(people, judge):
    """Compare a judge's verdicts with people's on the same cases, each 'PASS' or 'FAIL'."""
    if not people or len(people) != len(judge):
        raise ValueError("need verdicts from both on the same, non-empty set of cases")
    if not set(people) | set(judge) <= {"PASS", "FAIL"}:
        raise ValueError("verdicts must be 'PASS' or 'FAIL'; settle broken replies first")
    n = len(people)
    both_fail = sum(p == j == "FAIL" for p, j in zip(people, judge))
    agreement = sum(p == j for p, j in zip(people, judge)) / n
    p_fail, j_fail = people.count("FAIL") / n, judge.count("FAIL") / n
    chance = p_fail * j_fail + (1 - p_fail) * (1 - j_fail)
    return {
        "agreement": agreement,
        "kappa": None if chance == 1 else (agreement - chance) / (1 - chance),
        "failures caught": both_fail / people.count("FAIL") if "FAIL" in people else None,
        "fail verdicts right": both_fail / judge.count("FAIL") if "FAIL" in judge else None,
    }
```

*Failures caught* is the share of people's failures that the judge also found, its recall for failures. *Fail verdicts right* is the share of the judge's FAIL verdicts that people agree with, its precision. Kappa is `None` when both sides gave every case the same verdict, since there is nothing to correct for.

Two senior officers marked 100 summaries for the question "Is every statement supported by the notes?". They failed 18. The judge's verdicts on the same 100 fell like this:

![A two by two grid of people's verdicts against the judge's: 12 both fail, 6 people fail but the judge passes, 5 the judge fails but people pass, 77 both pass](07-judge-vs-people.svg)
<p align="center">Figure 3: The judge against two senior officers on 100 summaries</p>

Agreement is (12 + 77) / 100 = 0.89, which sounds good. Chance agreement, from the judge failing 17% of cases and people 18%, is $0.18 \times 0.17 + 0.82 \times 0.83 = 0.711$, so

$$\kappa = \frac{0.89 - 0.711}{1 - 0.711} = 0.62$$

That is moderate. The failure numbers say more: the judge caught 12 of the 18 failures, 67%, so one unsupported summary in three gets past it. Of its 17 FAIL verdicts, 12 were right, 71%.

Next, read the 11 disagreements side by side. Some will be the people's mistakes, such as a wrong date an officer missed; fix those labels. Some show a pattern the judge misses; perhaps five of the six misses describe a late call back as made on time. Add a failing example of exactly that, and a sentence to the question. The rest are honest borderline cases that call for a sharper definition.

Then measure again, carefully. Tuned on these 100 cases, the judge will look better on them whether or not it has improved, so keep a second set of 50 marked cases only for confirming the change.

How good must a judge be? For a must question, failures caught matters most: a judge that misses a third of unsupported summaries makes a version that invents more look nearly as good as one that invents fewer. False alarms matter less when a person reads every flag anyway. Check the judge again whenever its model or prompt changes, and every few months regardless.

## Is the difference real?

Version B wins 28 of 50 comparisons. That sounds like progress. But with two equal versions, how often would chance alone give a result at least this lopsided?

If the versions are equal, each decisive comparison is a coin toss, and you can add up exactly how likely each split is. Counting every split at least as uneven, in either direction, is the *sign test*.

### Python
```python
from math import comb

def chance_of_split(wins, total):
    """How often two equal versions would give a split at least this uneven."""
    extreme = max(wins, total - wins)
    tail = sum(comb(total, k) for k in range(extreme, total + 1)) / 2 ** total
    return min(1.0, 2 * tail)
```

`extreme` is the larger side, so 28 wins and 22 wins give the same answer. The sum counts the ways of getting at least that many wins among the $2^{50}$ equally likely sequences of results; doubling adds the mirror image, and `min` caps an even split at 1, where the two tails overlap.

For 28 of 50 the answer is about 48%, so it tells you nothing. For 35 of 50 it is under 1%: 0.66%. Leave ties out, and decide how many comparisons to run before you look.

![Bars show the chance of each number of wins out of 50 for two equal versions, peaking at 25; the tails at 28 or more and 22 or fewer are shaded and hold 48 percent; the far tails at 35 or more and 15 or fewer are darker and hold 0.66 percent](07-chance-bars.svg)
<p align="center">Figure 4: What two equal versions do in 50 comparisons</p>

A tie says nothing about which version is better, so 28 wins, 12 losses and 10 ties is a 28 to 12 split. Still report the ties.

The same test answers the question Chapter 2 left open. There, a prompt change *fixed* 5 of 40 cases and *broke* 2. Cases that passed or failed both times say nothing about the change, so only the 7 that moved count, and `chance_of_split(5, 7)` is 0.45: equal versions do this almost half the time. Applied this way to pass and fail results on the same cases, the sign test is known as McNemar's test.

### How sure is a pass rate?

Sometimes the question is "good enough?": the association releases summaries only if at least 90% pass every must. A new version passes 46 of 50 cases, 92%. Is it over the bar?

### Python
```python
from math import ceil, sqrt
from statistics import NormalDist

def pass_rate_range(passes, total, z=1.96):
    """A range that holds the true pass rate 95% of the time (Wilson's method)."""
    if total <= 0 or not 0 <= passes <= total:
        raise ValueError("need 0 <= passes <= total, and total > 0")
    rate, zz = passes / total, z * z
    centre = (rate + zz / (2 * total)) / (1 + zz / total)
    spread = z * sqrt(rate * (1 - rate) / total + zz / (4 * total * total)) / (1 + zz / total)
    return max(0.0, centre - spread), min(1.0, centre + spread)
```

This is Wilson's interval. The simpler range, the rate plus or minus $1.96\sqrt{p(1-p)/n}$, misbehaves for small samples and rates near 0 or 1: for 50 out of 50 it has zero width, as if a perfect score on 50 cases proved perfection. Wilson's method pulls the centre slightly towards one half and stays between 0 and 1.

| Passes | Rate | 95% range |
| --- | --- | --- |
| 46 of 50 | 92% | 81% to 97% |
| 50 of 50 | 100% | 93% to 100% |
| 9 of 10 | 90% | 60% to 98% |
| 460 of 500 | 92% | 89% to 94% |

So 46 of 50 fits a true rate anywhere from 81% to 97% and does not show the bar is cleared; even 460 of 500 still touches it. The range, not the rate, belongs in a release note. *Learning Systems* (Chapter 2) gives the general rule for sizing a test set.

### How many comparisons do you need?

Turn the question round: how many decisive comparisons give a good chance of detecting a real improvement?

### Python
```python
def comparisons_needed(share, alpha=0.05, power=0.8):
    """Decisive comparisons needed to tell a version that truly wins `share` of them
    from an equal one, `power` of the time (a normal approximation)."""
    if not 0 < share < 1 or share == 0.5:
        raise ValueError("share must lie between 0 and 1, and not be 0.5")
    normal = NormalDist()
    need = (normal.inv_cdf(1 - alpha / 2) * 0.5
            + normal.inv_cdf(power) * sqrt(share * (1 - share))) / abs(share - 0.5)
    return ceil(need * need)
```

`alpha` is the chance you accept of declaring a winner between equal versions, and `power` the chance of detecting a version that really wins `share` of comparisons. The normal approximation is close to exact above a few dozen comparisons.

| True win share of the new version | Decisive comparisons needed |
| --- | --- |
| 80% | 20 |
| 70% | 47 |
| 65% | 85 |
| 60% | 194 |
| 55% | 783 |

A version that wins seven times in ten shows itself in about 50 comparisons; one that wins 55%, a modest real gain, needs nearly 800 decisive ones, or about 1,100 pairs if 30% end in ties. This is why small prompt improvements so often "disappear": they were never measurable on 50 cases.

### Decide before you look

It is tempting to check the score after every 10 comparisons and stop when it looks convincing. Each look is another chance for luck to cross the line.

### Python
```python
def false_win_rate(looks, step, rng, trials=4000, alpha=0.05):
    """Two equal versions, compared `step` more times before each of `looks` looks.
    Stop at the first look whose split has a chance below `alpha`. Returns the
    share of trials that stopped, that is, declared a winner that does not exist."""
    stopped = 0
    for _ in range(trials):
        wins = 0
        for look in range(1, looks + 1):
            wins += sum(rng.random() < 0.5 for _ in range(step))
            if chance_of_split(wins, look * step) < alpha:
                stopped += 1
                break
    return stopped / trials
```

The versions are exactly equal, so every "winner" is false. Computed exactly, one look after 100 comparisons finds a false winner 3.5% of the time, within the 5% you signed up for. Looking after every 10, up to 100, finds one 14.3% of the time, and after every 5, 17.0%.

So fix the number of comparisons in advance and look once. If you must be able to halt a clearly harmful change early, use a much stricter threshold at the early looks, such as 0.001, and keep 0.05 for the planned end.

### The model's own randomness

The system samples its answers (Chapter 1), so a case can pass on one run and fail on the next. Run each case three times and record its share of passes. Cases that flip between runs deserve a look: the model is torn on them, usually because the prompt or the notes allow two readings.

## Build the test set from real life

Begin with 50 real requests that cover the common cases, the odd ones and the dangerous ones. Whenever something goes wrong in use, add it. After a year this collection is worth more than the prompt.

Real cases, because invented ones are tidier than life. After six months the association's set has 200 cases, chosen so that rare but important kinds are not drowned out by routine ones:

| Slice | Cases | Examples |
| --- | --- | --- |
| Routine repairs | 120 | Dripping taps, broken locks, fences |
| Complaints | 30 | Missed appointments, repeat visits, angry tenants |
| Long cases | 15 | Over 40 notes, several contractors, months of history |
| Safety | 20 | Gas, electrics, mould where someone has a health condition |
| Other | 15 | Notes in two languages, interpreter's comments, cases merged by mistake |

For each case, an experienced officer writes what a summary must contain and must not say. These *labels* make the judge's job easier, since "does it mention the asthma?" is narrower than "is it complete?".

The cases hold names, addresses and health details. Replace names consistently across a case's notes, keep health details only where they matter, and limit who can read the set and for how long (Chapter 9, Keeping People Safe).

### Report by slice

An overall pass rate can rise while the slice that matters most falls.

### Python
```python
def slice_report(old, new, drop=0.1):
    """old, new: lists of (slice, passed) for the same cases in the same order.
    Returns slice -> (old rate, new rate, fell by at least `drop`)."""
    if [s for s, _ in old] != [s for s, _ in new]:
        raise ValueError("both runs must cover the same cases in the same order")
    report = {}
    for name in sorted({s for s, _ in old}):
        before = [passed for s, passed in old if s == name]
        after = [passed for s, passed in new if s == name]
        a, b = sum(before) / len(before), sum(after) / len(after)
        report[name] = (a, b, a - b >= drop - 1e-12)
    return report
```

The tiny allowance in the comparison stops rounding from hiding a fall of exactly 10 points.

A new prompt raised the overall pass rate from 166 of 200 (83%) to 176 (88%). By slice:

| Slice | Old | New | Flag |
| --- | --- | --- | --- |
| Complaints | 80% | 90% | |
| Long cases | 60% | 80% | |
| Other | 80% | 80% | |
| Routine repairs | 85% | 92% | |
| Safety | 95% | 75% | fell |

Safety went from 19 of 20 to 15. If 4 cases broke and none were fixed, `chance_of_split(4, 4)` is 0.125, "not significant", which only means 20 cases cannot *prove* a fall. For a must-pass slice the burden runs the other way: read all four. Perhaps a new instruction to "focus on the next action" pushed the child's asthma out. Any safety regression blocks the release until it is understood.

### Keep part of it hidden

Keep one part hidden from daily work. If you tune against the same cases for months, you will be good at those cases.

Set aside a fifth of the cases, across all slices, and run them only before a release. If the visible set scores 90% and the hidden set 78%, the prompt has been fitted to the visible cases. And never copy a test case into the prompt, or into the judge's examples; either makes it too easy.

## Watch it in use

Offline tests cannot foresee everything. Useful signals include how often people edit the answer, ask again, copy it, or give up and call. A thumbs-down button helps, but few people press it, and those who do are not typical.

| Signal | What it suggests | Watch out for |
| --- | --- | --- |
| Officers edit drafts heavily | The draft was wrong or unusable | Some officers rewrite everything out of habit |
| Tenant writes again within a week | The reply did not answer the complaint | Some complaints need several letters |
| Complaint escalated to a manager | Tone or substance failed | Rare, slow, and affected by much else |
| Thumbs down | Something was wrong | Few press it; the angriest are over-represented |

For draft replies, the strongest signal is free: the officer's edit. Compare the draft with what was sent.

### Python
```python
from difflib import SequenceMatcher

def edit_share(draft, sent):
    """Roughly what share of a draft was changed before it was sent, word by word."""
    a, b = draft.split(), sent.split()
    if not a and not b:
        return 0.0
    return 1 - SequenceMatcher(None, a, b, autojunk=False).ratio()
```

`ratio` is twice the number of matching words over the total in both texts, so the result is 0 for an untouched draft and 1 for a rewrite. `autojunk=False` stops the matcher ignoring common words in long texts.

Here is a draft, and the version an officer sent:

> **Draft:** Dear Ms Okafor, thank you for your call on 23 February. I am sorry that we did not call you back by 26 February as promised. The new extractor fan and the mould wash are booked for 6 March, and an inspector will visit on 20 March to check the work. If the mould returns before then, please call us on the repairs line.

> **Sent:** Dear Ms Okafor, thank you for your call on 23 February. I am sorry that we did not call you back by 26 February as promised. The new extractor fan and the mould wash are booked for 6 March between 8am and noon, and an inspector will visit on 20 March to check the work. If the mould returns before then, please call me directly on 01632 960418.

Of 64 and 68 words, 59 match, so the ratio is $2 \times 59 / 132 = 0.894$ and the edit share 0.106. The officer added an arrival window and a direct number, neither of which was in the notes. That points to a change in the system, not the prompt: give the model the booking's time slot and the officer's line.

Track the distribution, not only the average. If drafts sent nearly unchanged rise from 30% to 60% after a release, either they got much better or officers stopped reading them; a sample tells you which. A rise in drafts rewritten by more than half is the clearest early warning you will get. To compare versions online, give half the officers the new one for two weeks, with the measures and the length fixed in advance.

Read a sample of conversations every week. It is slow, and it is where most good ideas come from. Thirty cases, a few from each slice, read by someone who knows the work, noting what was wrong and whether it should join the test set.

## Common mistakes

| Mistake | What you see | Fix |
| --- | --- | --- |
| One score from 1 to 10 | Scores move and nobody knows why | Yes-or-no questions, each about one property |
| Trusting a judge nobody has checked | Scores improve while users complain | Measure agreement with people, especially failures caught |
| Asking in one order only | The version shown first keeps winning | Swap the order; count only wins that survive |
| Comparing totals on a few dozen cases | "Improvements" that vanish later | Sign test on the cases that changed; enough comparisons |
| Checking results as they come in | Winners that are not real | Fix the number of comparisons before starting |
| Only an overall pass rate | A safety slice gets worse unnoticed | Report every slice; any must-pass regression blocks |
| Tuning on the whole test set | Good on the test cases, worse in use | Keep a hidden part, used only before release |

## Interview questions

**How would you evaluate a summarisation feature?** Break "good" into yes-or-no questions marked must or should. Check in code what code can check, on every output. Use a model judge for support and coverage, one question at a time with the source and examples, and measure it against people on about a hundred cases. Build the test set from real cases with slices for the dangerous kinds, report by slice, keep part hidden, and watch edits and complaints once live.

**Why not ask a model for a score from 1 to 10?** The scale is used inconsistently, a number does not say what to fix, and an average hides a single serious failure. Yes-or-no questions are easier to agree on and map directly to fixes.

**How do you know you can trust an LLM judge?** Compare its verdicts with people's on the same cases: agreement and kappa, and above all the share of people's failures it catches. Read the disagreements, fix labels and question, confirm on a second set, and recheck whenever the judge changes.

**Your judge prefers your new version in 80% of comparisons. What could be wrong?** Position bias, if the new version is always shown first; length bias, if it writes more; self-preference, if both come from one model family. Swap orders, compare lengths, check the judge against people on these pairs, and confirm the must-pass checks still hold.

**A new prompt raises the pass rate from 83% to 88% on 200 cases. Ship it?** Run the sign test on fixed against broken, read every regression in a must-pass slice, run the hidden set, then release to part of the traffic and watch the online measures.

## Try it

1. Write five yes-or-no questions for judging a reply to an angry customer.
2. A judge model prefers version A in 80% of cases, and people prefer B in 60%. What do you do next?
3. Version B wins 33 comparisons, loses 17 and ties 10. Is it better?
4. Your judge catches 9 of the 10 failures in your marked set and gives 30 FAIL verdicts in all. Is it useful?
5. A version passes 19 of 20 safety cases. Your rule says safety cases must pass at least 90% of the time. Does it?

### Worked answers

1. For example: Does it apologise for what the notes show went wrong, without admitting fault they do not support? Does it answer every question the customer asked? Does every date, amount and name match the notes? Does it say what happens next and when? Is it free of blame aimed at the customer? Each can be answered yes or no by a reader with the notes.
2. Trust neither number yet; find out why they differ. If A was always shown first, swap and recount. Check whether A is longer, and whether the judge comes from the model family that wrote A. Then read pairs where judge and people disagree. Often the judge rewards something people do not value, such as thoroughness when they want brevity; fix the question and examples, and re-measure agreement before using the judge again.
3. Leave the ties out: 33 against 17, and `chance_of_split(33, 50)` is 0.033. That is evidence of a real difference by the usual 5% standard, provided the 60 comparisons were fixed in advance. Report the ties, and check the musts separately: winning comparisons does not make B acceptable.
4. It catches 90% of failures, which matters most for a must. But only 9 of its 30 FAIL verdicts are right, so most flags are false alarms. It can still serve as a first filter if a person reads every flag. To improve it, look for a pattern in the 21 false alarms and add a passing example near the line.
5. Not shown. `pass_rate_range(19, 20)` is about 0.76 to 0.99, so the true rate could be well under 90%. Gather more safety cases over a longer period, and meanwhile read every failure.

## Summary

Open answers have no single correct form, so measure them with questions that do have answers: yes or no, one property each, must or should, with the awkward cases defined. Check in code everything code can check, on every answer, and use a model judge for meaning: one question at a time, with the source, examples and reasons before the verdict, claim by claim for long answers. Judges have habits, so swap orders, count only wins that survive, and judge the judge against people, above all on the failures it catches. Before calling a change better, rule out chance: leave ties out, test the cases that changed, give pass rates as ranges, size the comparison and decide before you look. Build the test set from real cases, report by slice, keep part hidden and add every incident. Then watch real use, where edits, repeat complaints and an hour of reading each week show what no test set foresaw.
