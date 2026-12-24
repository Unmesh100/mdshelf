# 01. Asking Better Questions

A system design starts as a sentence that is far too short. "Build a photo app" could mean a weekend project or a thousand-person company. The first job is to find out which one it is.

The two readings differ in kind, not just in size. A photo album for one family of 40 people holds perhaps 20,000 pictures and gets a handful of uploads a day. One small server and a database will serve it for a decade. A public sharing service with 10 million uploads a day needs a fleet of machines, storage measured in petabytes and a team to keep it running. Design the second when the first was meant and you waste months. Design the first when the second was meant and it falls over in its first week.

Questions are cheap, and five minutes of them can save a whole design. This chapter covers which questions to ask, how to turn vague answers into numbers you can test, how to find the one or two requirements that make a problem hard, and how to write it all down.

## Why questions come first

### What a short prompt hides

Here are three honest readings of "build a photo app":

| Reading | People | Uploads a day | What the design looks like |
| --- | --- | --- | --- |
| Family album | 40 | 30 | One server, one database, files on disk, a nightly backup |
| Gallery for a city's hiking clubs | 20,000 | 4,000 | One database, object storage for the files, a cache for thumbnails |
| Public sharing app | 50 million | 10 million | Many servers, split metadata, storage in several regions, feeds built in the background |

None of these is wrong. Each is the right answer to a different question, and the only way to know which question you have been given is to ask.

### Who you are talking to

In an interview, the vagueness is deliberate: the interviewer wants to see whether you narrow the problem before solving it, and whether you use the answers. At work, the person with the answers often does not know them until you ask in the right form. "How fast should search be?" gets a shrug. "If a search took two seconds, would anyone complain?" gets an answer. Either way, a wrong requirement is the most expensive kind of mistake: a bug is fixed in an hour, but a wrong guess about whether two people may change the same record is fixed with a rewrite.

### How long to spend

In a 45-minute design interview, spend about five to eight minutes on questions. Less, and you are guessing. More, and you run out of time for the design. Figure 1 shows one way to divide the session.

![A 45-minute interview divided into questions, rough numbers, high-level design, deep dives and wrap-up](01-interview-clock.svg)
<p align="center">Figure 1: Where the time goes in a 45-minute design interview</p>

By the end of the questions you want a short written sheet: the core actions, the numbers that size the system, the quality targets, the constraints, the awkward requirement and the things you will not build. Everything else in the design hangs from it.

## Three kinds of question

**What must it do?** Ask for the few actions that make the product worth having. Three is a good number. Everything else can be listed and set aside.

**How well must it do it?** Speed, availability and accuracy all cost money. Ask which one people would notice first if it slipped.

**What can we not change?** Budgets, laws, existing databases and team size shape a design more than any technology does.

These are usually called *functional requirements*, *non-functional requirements* (or quality attributes) and *constraints*. Most weak designs answer the first kind well and forget the other two.

### What must it do?

Start with the people, not the features. Name each kind of user, which design writing calls an *actor*, and what each one needs. Take a bakery that wants customers to order bread the day before:

| Actor | What they need | How often |
| --- | --- | --- |
| Customer | Choose loaves, pick a collection time, pay | A few times a week |
| Baker | See tomorrow's batch: how many of each loaf, ready by when | Once each evening |
| Shop assistant | Find an order at the counter and mark it collected | Hundreds of times each morning |
| Owner | Change the menu and prices, see sales | Weekly |

The customer's action is a write. The baker's is a summary over all of tomorrow's orders. The assistant's must be quick, with a queue at the counter. The owner's is rare and can be slow. Four actors make four different demands, all from a sentence that said "bread orders".

Then name the core actions as verbs: "order a loaf", "see tomorrow's batch", "mark collected". For each verb ask whether it is a read or a write, who does it, and how often. The answers feed straight into the estimates of Chapter 2, Rough Numbers.

Finally, follow the data through its life. What is created, changed and deleted, and how long is it kept? Tax rules may say invoices must be kept for six or seven years. A rule that a customer's data must be deleted on request is easy to meet if you plan for it, and very hard to add once their name has been copied into a dozen places. And ask what happens when things go wrong, such as a cancellation, a refund or a no-show, because the unhappy paths are where most of the rules live.

### How well must it do it?

These qualities decide most of the architecture. Each has a plain meaning and a question that draws out a number.

| Quality | Plain meaning | Question to ask | Example answer |
| --- | --- | --- | --- |
| Latency | How long one action takes | How long can a person wait before it feels broken? | 95% of searches within 300 ms |
| Throughput | Actions per second | What is the busiest minute of the busiest day? | 2,000 orders a minute before a holiday |
| Availability | Share of time it works | How long a stoppage would people put up with in a month? | At most 45 minutes a month |
| Durability | Accepted data is not lost | Which data would be a disaster to lose? | Payments: none, ever. Draft notes: the last minute |
| Consistency | Everyone sees the same answer | May two people see different answers for a while? | The stock count may lag; the booking may not |
| Freshness | How old the data on screen may be | How old can the number on the screen be? | Bus positions at most 30 seconds old |
| Cost | Money each month to run it | Is there a budget, or a cost per user not to cross? | Under £2,000 a month at launch |
| Privacy | Who may see and change what | Who must never see this? | Lenders see a borrower's first name only |

You cannot buy the best of all of these at once. A board at a bus stop should show a minute-old position rather than an error: availability over freshness. A bank transfer should refuse to happen rather than happen twice: correctness over availability. Asking "which would people notice first if it slipped?" finds the order.

### What can we not change?

Constraints are facts about the world that the design must accept. They often decide more than any requirement.

| Kind | Example | Effect on the design |
| --- | --- | --- |
| Budget | £500 a month for hosting | Managed services on small machines; one region |
| Law | Health records must stay inside the country | Choice of region; backups in the same country |
| Existing systems | Stock lives in a warehouse system nobody may change | Read it through its interface; cache carefully; expect it to be slow |
| Team | Three engineers, nobody on call at night | Simple parts, managed databases, few alerts |
| Time | Must launch before the school term, in eight weeks | The smallest thing that works, with room left for later |
| Clients | Old phones on poor rural connections | Small pages, few round trips, work that survives a dropped connection |

Ask about constraints early, before you design something that one of them rules out.

## Turn adjectives into numbers

"Fast" and "reliable" cannot be tested. Push for a number, or offer one and see if anybody objects.

| Vague | Testable |
| --- | --- |
| Search should be fast | 95 of 100 searches return within 300 ms |
| It must not lose data | A confirmed upload survives the loss of any one data centre |
| It should always be up | At most 45 minutes of downtime in a month |
| Updates appear quickly | A change is visible to others within 5 seconds |

Notice the wording of the first row. An average hides the people who waited ten seconds, so describe the slow end as well.

Each testable row has the same shape: something you can measure, a limit and, where it matters, a share of cases. A target written like that is a *service level objective*, or SLO. The measurement behind it, such as "time from request to response, measured where requests enter the system", is a *service level indicator*, or SLI. A contract that promises money back when the objective is missed is a *service level agreement*, or SLA. Internal objectives are usually stricter than external agreements, so you notice trouble before you owe anyone.

### Percentiles, not averages

A *percentile* answers the question "how long did the slower people wait?" The 95th percentile, written p95, is the time that 95% of requests did not exceed. The 50th percentile, p50, is the median.

Here are 20 search times from a library catalogue, in milliseconds:

```text
120  95  140  110  900  130  105  125  160  115
135 100  145 1800  150   90  170  108  122  260
```

The average is 254 ms, which sounds fine against a 300 ms target. Now sort the times and look at the slow end. The p50 is 125 ms and the p90 is 260 ms, but the p95 is 900 ms, and the slowest search took 1,800 ms. One reader in twenty waited almost a second. "95 of 100 searches return within 300 ms" is missed; "the average is under 300 ms" is met. Only the first describes what people felt.

The simplest definition for a small sample, *nearest rank*, sorts the samples and picks the one at position $\lceil p \cdot n / 100 \rceil$. It always returns a real sample, which makes it easy to explain.

```python
import math
from fractions import Fraction


def percentile(samples, p):
    """Nearest-rank percentile: the smallest sample that at least p% of samples do not exceed."""
    if not samples:
        raise ValueError("need at least one sample")
    if not 0 < p <= 100:
        raise ValueError("p must be above 0 and at most 100")
    ordered = sorted(samples)
    rank = math.ceil(Fraction(str(p)) * len(ordered) / 100)
    return ordered[rank - 1]


def meets_target(samples, p, limit):
    """True when the p-th percentile of the samples is within the limit."""
    return percentile(samples, p) <= limit
```

Ranks count from 1 and lists from 0, hence `rank - 1`. The `Fraction` is there for a reason: in floating point, `99.9 / 100 * 1000` comes out as `999.0000000000001`, whose ceiling is 1000, which picks the wrong sample. Turning `p` into an exact fraction through its decimal text removes the trap.

With the library numbers, `percentile(times, 95)` returns 900, `meets_target(times, 95, 300)` returns `False` and `meets_target(times, 90, 300)` returns `True`. Which of those you promise is a requirement decision. Promising p90 lets one search in ten be slow; promising p99 means chasing even rare slow cases, which can cost far more.

### Availability as a budget

*Availability* is the share of time, or of requests, for which the system works. It is usually written in "nines": 99.9% is "three nines". Each extra nine cuts the allowed downtime by ten and usually multiplies the cost by a good deal more.

| Target | Downtime in a 30-day month | Downtime in a year |
| --- | --- | --- |
| 99% | 7.2 hours | 3.65 days |
| 99.5% | 3.6 hours | 43.8 hours |
| 99.9% | 43 minutes | 8.8 hours |
| 99.95% | 22 minutes | 4.4 hours |
| 99.99% | 4.3 minutes | 53 minutes |
| 99.999% | 26 seconds | 5.3 minutes |

The "45 minutes a month" in the earlier table is three nines, near enough: 0.1% of a 31-day month is 44.6 minutes. At four nines, one bad release that takes ten minutes to roll back uses two months of allowance. Five nines leaves no time for a person to notice anything.

```python
MINUTES_PER_DAY = 24 * 60


def downtime_allowed(availability, days=30):
    """Minutes of downtime that an availability target allows over a period."""
    if not 0 <= availability <= 1:
        raise ValueError("availability is a fraction between 0 and 1")
    return (1 - availability) * days * MINUTES_PER_DAY


def availability_for(downtime_minutes, days=30):
    """The availability target that a downtime allowance works out to."""
    total = days * MINUTES_PER_DAY
    if not 0 <= downtime_minutes <= total:
        raise ValueError("downtime must fit inside the period")
    return 1 - downtime_minutes / total
```

`downtime_allowed(0.999)` gives 43.2 minutes. Reach for `availability_for` when someone says "we can live with an hour a month": over 30 days, an hour is 99.86%.

Many teams count requests rather than minutes, because a system can be half broken. Then the target reads "99.9% of requests succeed", and over 10 million requests a month it allows 10,000 failures. That allowance is an *error budget*. While budget remains, the team ships changes freely; when it is nearly spent, they fix reliability first.

```python
def budget_left(target, total_requests, failed_requests):
    """Failures still allowed this period before the target is missed (negative once it is)."""
    allowed = math.floor((1 - Fraction(str(target))) * total_requests)
    return allowed - failed_requests
```

If 7,400 requests have failed by the 20th, `budget_left(0.999, 10_000_000, 7_400)` returns 2,600: a quarter of the budget for the last third of the month, and a good reason to move the risky upgrade to next month. `Fraction` again keeps the sum exact; in plain floating point, `1 - 0.9999` is a shade under 0.0001, and a budget of 100 failures in a million quietly becomes 99.

### What your parts allow

A system is only as available as the chain of parts a request passes through. If every part must work, multiply their availabilities. If any one of several copies is enough, multiply their chances of being *down*, and take the result from one.

```python
def in_series(*parts):
    """Availability when every part must be up for the request to succeed."""
    result = 1.0
    for availability in parts:
        result *= availability
    return result


def with_copies(availability, copies):
    """Availability when any one of several independent copies is enough."""
    if copies < 1:
        raise ValueError("need at least one copy")
    return 1 - (1 - availability) ** copies
```

Suppose an order passes through a load balancer (99.95%), an application server (99.9%), a database (99.9%) and an outside payment provider (99.5%). In series that is about 99.25%, more than five hours of trouble a month, which is worse than any single part. You cannot promise 99.9% on top of a 99.5% dependency, however good your own code is. You either loosen the promise or stop needing that part for every request, for instance by taking the order now and charging the card a moment later.

Two database copies, either of which can serve, give `with_copies(0.999, 2)`, or 99.9999%, on paper. Figure 2 shows both arrangements.

![Four parts in a row multiply to a lower availability; two copies side by side multiply their chances of failing instead](01-availability-chain.svg)
<p align="center">Figure 2: Parts in a row lose nines; copies side by side gain them</p>

"On paper" matters. The formula assumes the copies fail independently. Two copies in one rack, on one power supply, running the same faulty release, fail together. That is why a good durability requirement talks about losing "any one data centre" rather than "any one disk". Chapter 7, When Things Fail, looks at how failures spread.

### Durability and recovery

Two numbers make durability testable. The *recovery point objective*, or RPO, is how much recent data you may lose in a disaster, measured in time. The *recovery time objective*, or RTO, is how long you may take to be working again. Each pair of answers points at a different mechanism and a different bill:

| Answer | What it implies | Rough cost |
| --- | --- | --- |
| RPO one day, RTO one day | A nightly backup to another region, restored by hand | Low |
| RPO five minutes, RTO one hour | The database's change log copied continuously; a rehearsed restore | Moderate |
| RPO zero, RTO a few minutes | A synchronous copy in a second site, and automatic failover | High: every write waits for two sites |

Ask it concretely: "If the building with our servers burned down at two in the afternoon, what is the latest change we must still have, and by when must customers be back?" People who say "we can never lose anything" often relax when they hear that zero loss makes every write slower. They usually settle on five minutes for most data and zero only for money.

### Freshness and consistency

"Updates appear quickly" hides two questions. The first is about other people: how soon must a change be visible to everyone else? "Within 5 seconds" allows copies, caches and background work; "immediately" rules most of them out. The second is about the person who made the change. People are upset when they save something, refresh, and see the old version. A rule called *read your own writes*, meaning a person always sees their own changes even if others see them a little later, removes most complaints for little cost. Chapter 6, Splitting and Copying, explains the machinery.

### Offering a number when nobody has one

Often nobody has a number. Then offer one, with a reason, and invite correction. A few anchors from how people perceive waiting help. About a tenth of a second feels instant. About one second keeps a person's train of thought, though they notice the pause. Beyond about ten seconds, attention wanders. So: "I'll assume 95% of searches finish within 300 ms, because anything under half a second feels immediate on a phone. Tell me if you need it tighter." The sentence names a percentile, gives a limit, shows the reasoning and leaves the door open.

### A quick check for vague words

You can review your own requirement sheet for the words that usually signal a missing number. A few lines of code make a first pass:

```python
import re

VAGUE = {
    "fast", "quick", "quickly", "slow", "instant", "instantly", "real-time",
    "scalable", "reliable", "available", "always", "never", "robust",
    "secure", "easy", "many", "lots", "large", "huge", "soon", "seamless",
}


def review(requirement):
    """Reasons a requirement may be hard to test. An empty list is not proof that it is fine."""
    text = requirement.lower()
    words = set(re.findall(r"[a-z]+(?:-[a-z]+)*", text))
    has_number = re.search(r"\d", text) is not None
    problems = []
    if not has_number:
        problems += [f"'{word}' needs a number" for word in sorted(words & VAGUE)]
    elif words & {"always", "never"}:
        problems.append("'always' and 'never' cannot be measured; give a percentage")
    if words & {"average", "mean"}:
        problems.append("an average hides the slow end; name a percentile")
    return problems
```

A sentence with no digit gets each vague word reported. A sentence with a number and "always" is still warned, because "always respond within 200 ms" means 100% of responses, and nothing reaches 100%. `review("Search should be fast")` returns `["'fast' needs a number"]`, and `review("95 of 100 searches return within 300 ms")` returns an empty list. So does `review("It must not lose data")`, which is as vague as anything in the table but has no tell-tale word. A checker catches the common slips; a person still has to ask of every line, "How would I test this?"

## Look for the awkward requirement

Most of a design is routine. Usually one or two requirements make it hard, and they deserve most of your time. Some places to look:

- Many people want the same thing at the same moment.
- Two people can change the same thing at once.
- A mistake costs money or trust and cannot be undone.
- One user is a thousand times bigger than the rest.

If you cannot find an awkward requirement, a single server and a database may be the right answer. Say so.

Each signal forces a particular kind of design, and later chapters take them one at a time:

| Signal | Example | What it forces | Where this book covers it |
| --- | --- | --- | --- |
| Many want one thing at once | 3,000 people want the last 40 seats for a concert | One place that decides each sale; holds that run out | Chapter 9, Selling the Last Seat |
| Many act at the same moment | Every student hands in homework at 23:59 | Accept quickly, process later; capacity for the spike | Chapter 5, Work That Can Wait |
| Two people change one thing | Two flatmates edit one shopping list offline | A rule for merging changes | Chapter 11, A Shared Shopping List |
| A mistake cannot be undone | A customer is charged twice | Each action carries an identity, so a repeat does nothing | Chapter 5, Work That Can Wait |
| One user dwarfs the rest | One supermarket chain has 2,000 shops; most customers have one | Splitting data so one customer cannot swamp one machine | Chapter 6, Splitting and Copying |
| Events arrive out of order | "Delivered" arrives before "out for delivery" | Ordering by when things happened, not when they arrived | Chapter 10, Tracking Parcels |

A few questions flush these out. "What is the worst day of the year?" finds spikes. "What if two people press the button at the same moment?" finds contention. "What is the most expensive mistake it could make?" finds what must happen exactly once. "How much bigger is your biggest customer than a typical one?" finds skew.

## A short example

**Interviewer:** Design a service that lets neighbours lend tools to each other.

**Candidate:** Which matters more at launch: finding a tool nearby, or handling deposits and payments?

**Interviewer:** Finding tools. There are no payments yet.

**Candidate:** Roughly how many people, and are they in one city or many?

**Interviewer:** About 50,000 people in one city.

**Candidate:** Can two people request the same drill for the same day?

**Interviewer:** Yes, and only one of them should get it.

Six lines have removed payments, removed the need for many regions and uncovered the awkward requirement: two requests for one drill.

### What the six lines bought

| Question | Answer | What it changed |
| --- | --- | --- |
| Finding tools or payments? | Finding | No payment provider, no refunds: a whole subsystem gone |
| How many people, how many cities? | 50,000 in one city | One region, one database, search over a small area |
| Two requests for one drill? | Only one should get it | Each booking decided in one place, all at once |

The first question removed work, the second set the scale and the third found the hard part. Figure 3 draws the narrowing.

![A funnel: each question narrows a tool-lending service and sets something aside, ending at one city, one database and one booking rule](01-narrowing.svg)
<p align="center">Figure 3: Each answer removes options until the hard part is all that is left</p>

### Carrying on

Two more answers fill in the rest: people will travel about two kilometres for a tool, and loan history is kept for a year so borrowers can see a lender's track record.

Now some rough numbers. If 50,000 people each search twice a week and make one request a month, that is about 14,000 searches and 1,700 requests a day. Even a busy Saturday morning at ten times the average gives under two searches a second, which one modest database handles easily.

The only rule that needs care is the booking. The simplest correct design stores one row for each tool and each day it is lent, and asks the database to refuse a second row for the same tool and day. A loan from Friday to Sunday becomes three rows, so overlapping requests collide on the first shared day. The database, not the application code, decides who wins, so two requests in the same millisecond cannot both succeed. Chapter 3, Choosing Where Data Lives, shows such rules at work.

Written down, the result looks like this:

```text
Purpose        Neighbours lend and borrow tools in one city.
Actors         Borrower, lender, and later a moderator.
Core actions   1. Search for a tool within about 2 km (read).
               2. Request a tool for one or more days (write).
               3. Lender accepts or declines; borrower is notified (write).
Scale          50,000 people. About 14,000 searches and 1,700 requests a day.
               Busiest hour about 10 times the average: still a few per second.
Quality        95% of searches within 500 ms. A tool is never lent twice for one day.
               Notifications within 1 minute. 99.5% availability is acceptable.
Constraints    Small team; a managed database; one region.
Awkward part   Two requests for the same tool and day: exactly one wins.
Data           Loans kept for 1 year. Accounts deleted on request.
Not building   Not now: payments, deposits, ratings, chat. Never: insurance, delivery.
Assumptions    Locations stored to about 100 m, not exact addresses, for privacy.
```

That is the output of the first eight minutes.

## Two more worked examples

The tool library is small. The next two show the same method finding very different hard parts.

### Live bus times

**Interviewer:** A regional bus company wants live arrival times on screens at stops and in an app.

**Candidate:** How many buses, stops and screens?

**Interviewer:** 400 buses and 2,000 stops, 150 of them with screens.

**Candidate:** How often does each bus report where it is, and how many people use the app?

**Interviewer:** Every 15 seconds, over a mobile connection that drops in the hills. About 60,000 riders a weekday, mostly at rush hour.

**Candidate:** If a bus hasn't reported for two minutes, what should a screen show: the last estimate, a guess, or nothing?

**Interviewer:** Riders hate a time that counts down to zero with no bus in sight. Better to say the time is uncertain.

Numbers first. 400 buses reporting every 15 seconds is about 27 updates a second. If each rider checks the app four times, that is 240,000 reads a day; squeeze 60% of them into two rush hours and you get 20 a second. The screens add 10 more. One small server copes.

So scale is not the hard part. The awkward requirement is honesty about old data. A bus in a valley with no signal is still moving. The design needs, for each bus, its last known position, how old that position is, and an estimate whose uncertainty grows with age. The screen shows "4 min" when the data is fresh, "about 5 min" when it is a minute old, and "times uncertain" after three minutes.

As a testable requirement: "A displayed arrival time is based on a position at most 60 seconds old; otherwise the display marks it as approximate." It came from a question about failure, not about size, and it can be monitored by recording the age of the position behind every number shown.

### Homework at midnight

**Interviewer:** A school district wants a portal where students hand in homework.

**Candidate:** How many students, and how big are the files?

**Interviewer:** 40,000 students. Documents and photos of written work, up to 20 MB each.

**Candidate:** When is work due?

**Interviewer:** Most assignments are due on Sunday at 23:59.

**Candidate:** If a student presses submit at 23:59:40 and the upload finishes at 00:00:30, is it late?

**Interviewer:** It must count as on time. Teachers apply penalties for lateness, and parents complain.

**Candidate:** Must teachers see submissions straight away?

**Interviewer:** No. They mark on Monday.

The average load is tiny: about 80,000 submissions a week if each student hands in two pieces. The peak is not. If a fifth of them arrive in the final five minutes, the portal sees about 50 new uploads a second just before midnight, around 100 MB of data a second at a typical 2 MB each. Chapter 2, Rough Numbers, works through this spike.

Two awkward requirements fall out. The first is the spike: a system sized for the average falls over at exactly the moment it matters most. The second is fairness. The time that counts is when the student pressed submit, not when processing finished. A sensible rule records a receipt time when the upload starts and counts the work as on time if the upload completes within a grace period, say 30 minutes. That pushes the design towards accepting uploads straight into storage, stamping the receipt time at once, and doing virus checks and previews afterwards. The answer to "must teachers see them straight away?" is what makes the delay acceptable.

## Questions that change the design

Every question costs time, so ask the ones whose answers would change what you draw. Before asking, think: "If the answer were A, I would build X; if it were B, I would build Y." If X and Y are the same, skip the question.

| Weak question | Better question | What the answer decides |
| --- | --- | --- |
| Should it be scalable? | How many people use it on the busiest day, now and in two years? | One machine or many; whether to split the data |
| Which database should we use? | Must two changes succeed or fail together? | Whether you need transactions, and where |
| Should it be fast? | Which action is a person waiting on, and how long is too long? | Where to cache; what to move to the background |
| Do you want it secure? | Who must never see another person's data? | Access rules; what to encrypt; what to log |
| Do we need real-time updates? | If a change took ten seconds to appear, who would be hurt? | Pushing changes or asking for them; how fresh caches must be |

The weak questions are questions for you, not for the person with the requirements. Order matters too: first ask what could remove whole subsystems (payments or not, one city or many), then what sets the scale, then the awkward cases.

## When the answer is "you decide"

Interviewers often turn a question back: "What do you think?" That is not a trap. They want to see you make a reasonable assumption and move on. State the assumption, give a number and a reason, and write it down: "I'll assume one country to start, with about a million registered users and 100,000 active on a normal day, because that is typical for a regional service. If it grows well past that, the main change is splitting the bookings table."

Pick assumptions that keep the problem interesting. Assume 200 users and there is nothing to design; assume a billion and you never reach the awkward requirement. Something in the middle, with a sentence about what changes at ten times the size, shows judgement.

## Write down what you will not build

A list of exclusions is as useful as a list of features. It keeps the discussion on track and shows that you left things out on purpose.

Split the list in two. *Not now* covers what the product will probably want later: payments for the tool library, ratings, chat. *Never* covers what is outside its purpose: insurance, delivery. For a "not now" item, leave room: give each loan a status field that could one day include "deposit held", rather than a yes-or-no flag. For a "never" item, spend nothing. At work, the same list appears in design documents as *non-goals*. It ends the review comment "but what about X?" in one line, and lets the reviewer argue with the scope rather than the design.

## The requirements sheet

Every example in this chapter ended in the same place. Here is the template:

```text
Purpose        One sentence: who it is for and what it lets them do.
Actors         Each kind of user, including staff and other systems.
Core actions   About three verbs, each marked read or write.
Scale          People, actions per day, the busiest period, data kept, growth.
Quality        Testable targets: latency percentile, availability, RPO and RTO, freshness.
Constraints    Budget, law, existing systems, team, deadline, devices.
Awkward part   The one or two requirements that make it hard, and why.
Data           What is kept, for how long, and what must be deletable.
Not building   Split into "not now" and "never".
Assumptions    Every number or rule you chose yourself, so it can be challenged.
```

Keep it to one screen. If it needs two, some of it is design rather than requirement.

## Common mistakes

**Starting with technology.** "We'll use a message queue and a document database" in the first minute says you have a favourite answer and want a question to fit it. Each technology choice should point back to a line on the sheet.

**Asking everything, or asking and not using.** Twenty questions eat the clock; ask the five that change the design and state assumptions for the rest. And if you ask about the busiest day and never mention it again, the question was wasted.

**Forgetting the unhappy paths and the people behind the scenes.** Cancellations, refunds, double presses and deleted accounts are where the hard rules hide. Support staff, moderators and engineers on call are users too; a support agent who cannot look up an order turns a small bug into an angry customer.

**Treating every requirement as equally important.** If everything is critical, nothing is. "Correct bookings first, then availability, then speed" is a sentence that settles arguments later.

**Silent assumptions.** An assumption that is not said aloud cannot be corrected. "I'm assuming one country" takes two seconds and may save twenty minutes.

## What to say in an interview

A good first five minutes sounds roughly like this. Restate the problem in one sentence, to check you heard it. Ask who the users are and which two or three things they must be able to do. Ask for scale: people, actions and the busiest moment. Ask what must never go wrong, and how quickly things must happen. Ask about constraints: region, existing systems, budget. Then summarise: "So we are building X for Y people. The hard part is Z. We are not building A, B or C. I'll start with rough numbers." Write the summary where both of you can see it.

Signposting helps. "I'll assume this; correct me if not" shows you know it is an assumption. "That answer means we don't need a separate search system" shows you are using what you hear.

## Questions an interviewer may ask you

**Why did you ask about the mix of reads and writes?**
Because they grow in different ways. Reads can be served from copies and caches, so a read-heavy system grows by adding copies. Writes must reach the one place that holds the truth, so a write-heavy system needs that place to be fast, or split. Knowing the mix early tells me which half of the design deserves the time.

**The product owner wants 100% availability. What do you say?**
That 100% is out of reach for anything that depends on networks, power and software, and each extra nine costs more than the one before. I'd ask what an outage actually costs them, in lost sales per hour or lost trust. Then I'd propose a target such as 99.95%, about 22 minutes a month, and show what 99.99% would add. Usually we end with a firm target for the core action and a looser one for everything else.

**You asked about the busiest day. Why not use the average?**
Systems fail at the peak. A service with 1 million requests a day averages about 12 a second. If a quarter of them arrive in one hour, that hour runs at about 70 a second, six times the average. Capacity, queues and timeouts must be sized for the peak.

**How would you check later that the system meets these targets?**
Each target needs a measurement point and a dashboard. For latency, record how long each request takes where it enters the system, and plot p50, p95 and p99 each minute. For availability, count good and failed requests against the error budget. For freshness, record the age of the data at the moment it is shown. A target that nobody measures is a wish.

**Suppose your user estimate is ten times too low. What changes?**
I'd walk down the sheet. Ten times the reads may still fit one database with a cache in front. Ten times the writes may not, which brings in splitting the data. Ten times the storage changes the bill more than the architecture. The awkward requirement stays, though contention gets worse.

## Exercises

1. Write five questions for "design a service that sends birthday reminders". Which answer would change the design most?
2. Take an app you use every day and guess its most awkward requirement.
3. Rewrite as testable requirements: "the checkout should be quick", "messages must never be lost", "the dashboard is real-time".
4. A service needs a database at 99.95%, a cache at 99.9% that it cannot work without, and a login service at 99.9%. What availability can it promise at best, and how many minutes a month is that?
5. A team has a 99.5% monthly target counted by requests and expects 4 million requests this month. By the 15th, 14,000 have failed. Should they ship a risky change on the 16th?

### Answers

**1.** How many people, and how many reminders a day? Through which channels: email, text message, app notification? Must a reminder arrive at a set local time, such as 9:00 in each person's time zone? Can people set reminders about others? What happens when one fails to send?

The question about timing changes the design most. "Send at 9:00 local time" bunches the work into a few minutes in each time zone: a service with 10 million reminders a day might have a million due in the same minute in its largest zone. That calls for a schedule split by time zone and a queue of sending work, as in Chapter 5, Work That Can Wait. If reminders may go out any time of day, the same volume is a gentle trickle. The channel comes second, because text messages cost money each and their providers limit how fast you may send.

**2.** For a food delivery app, it is matching couriers to orders while both move: the best courier changes minute by minute, and a poor match leaves food cold. For a train ticket app, it is the last seats on a popular train. A good answer also says why an ordinary design fails at it, and which question would have revealed it.

**3.** "95% of checkouts complete within 2 seconds, from pressing Pay to seeing the confirmation." "A message acknowledged to its sender survives the loss of any one data centre." "Figures on the dashboard are at most 10 seconds old, and the dashboard shows their age."

**4.** In series, $0.9995 \times 0.999 \times 0.999 \approx 0.9975$, or 99.75%. Over a 30-day month that allows $(1 - 0.9975) \times 43{,}200 \approx 108$ minutes. The service cannot honestly promise 99.9% unless it stops needing one of those parts for every request, for example by reading from the database when the cache is down.

**5.** The budget is $0.005 \times 4{,}000{,}000 = 20{,}000$ failures. They have used 70% of it in half the month and have 6,000 left. A risky change that might fail a few thousand requests could use up the rest. The sensible answer is to wait, or to release the change to a small share of users first and watch the failure count.

## Summary

A design is only as good as the question it answers. Spend the first few minutes finding out what the system must do, how well, and within what limits. Turn every adjective into a number with a percentile, a limit and a place where it is measured. Know what each nine allows, and remember that parts in a row multiply their weaknesses. Look hard for the one or two awkward requirements, because that is where your time should go; if there are none, say so and keep the design small. Write it all on one screen, including what you will not build and what you assumed, and let every later decision point back to a line on that sheet.
