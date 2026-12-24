# 01. Asking Better Questions

A system design starts as a sentence that is far too short. "Build a photo app" could mean a weekend project or a thousand-person company. The first job is to find out which one it is.

The two readings differ in kind, not just in size. A photo album for one family of 40 people holds perhaps 20,000 pictures and gets a handful of uploads a day. One small server and a database will serve it for a decade. A public sharing service with 10 million uploads a day needs a fleet of machines, storage measured in petabytes and a team to keep it running. Design the second when the first was meant and you waste months. Design the first when the second was meant and it falls over in its first week.

Questions are cheap, and five minutes of them can save a whole design. This chapter covers which questions to ask, how to turn vague answers into numbers you can test, how to find the one or two requirements that make a problem hard, and how to write it all down. The organisations, people, prices and incidents in it are invented and the numbers illustrative. Output shown from code is real: it comes from running the listings printed here.

## How to read this chapter

The chapter follows a requirement from the first conversation to the day, two years later, when somebody wants to change it.

| Stretch | Sections | You will be able to |
| --- | --- | --- |
| Asking | "Why questions come first" to "Questions that change the design" | Decide which questions are worth the time, and phrase them so that people can answer |
| Measuring | "Turn adjectives into numbers" to "What each promise costs" | Write a target that can be tested, tell whether it was met, and price it |
| Finding the hard part | "Look for the awkward requirement" to "Two more worked examples" | Say in one sentence what makes a problem difficult |
| Whole briefs | A rescue team, a grain co-operative, a payroll, an advice centre and a choir | Take a new organisation from first question to decision |
| Writing and changing | "Write down what you will not build" to "When the requirements change" | Settle conflicts, cut scope, rank assumptions and absorb changes |
| Afterwards | Four incidents, keeping a requirement alive, replacing an old system | Notice when a requirement was wrong or has stopped being met |
| Practice | A mock interview, questions, exercises | Do it aloud against the clock |

On a first reading, take the first stretch, "Turn adjectives into numbers", "Look for the awkward requirement", the short example and any two briefs. Leave the simulations and the sections on changing for a second reading, ideally when you have a project of your own to hold beside them. The night before an interview, read "Questions that change the design", the requirements sheet, the mock interview and the questions, and do exercises 1, 6 and 9 aloud.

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

## What a question is worth

"Always ask" is poor advice, because every question costs somebody's time. You can put a figure on what one is worth.

A climbing wall wants a booking page. You could build it for one climber per booking, in 10 days. Or you could build it so that a booking may cover a party of any size, with one person paying and a waiver for each climber, in 16 days. If you build the first and school parties turn out to matter, the change reaches the payment, the capacity count and every email, and the total comes to 45 days. You guess there is a 30% chance that parties matter.

```python
def expected_costs(chances, costs):
    """Expected cost of each design, given the chance of each state of the world."""
    return {design: sum(p * c for p, c in zip(chances, row)) for design, row in costs.items()}


def worth_of_asking(chances, costs, right=1.0):
    """How much one question is expected to save, if its answer names the true state with probability `right`."""
    others = len(chances) - 1
    informed = 0.0
    for heard in range(len(chances)):
        weights = [p * (right if state == heard else (1 - right) / others) for state, p in enumerate(chances)]
        informed += min(sum(w * c for w, c in zip(weights, row)) for row in costs.values())
    return min(expected_costs(chances, costs).values()) - informed


CLIMBING = {"one climber": (10, 45), "parties": (16, 16)}      # days if parties do not matter, days if they do
```

With chances of `(0.7, 0.3)`, the simple design costs 20.5 days on average and the general one 16, so without asking you would build the general one. If you ask first and get a true answer, the average is $0.7 \times 10 + 0.3 \times 16 = 11.8$ days. The question is worth 4.2 days of work. It takes one minute.

![Expected days of work against the chance that parties matter. The one-climber design rises steeply from 10 to 45 days, the party design is flat at 16, and the line for asking first rises gently from 10 to 16. The widest gap is at about 17 per cent](01-worth-of-asking.svg)
<p align="center">Figure 2: The question is worth the gap between the better guess and the lower line, and is worth most where the two designs tie</p>

Figure 2 shows the same sum for every chance. Two things follow from its shape. A question is worth most when you are undecided between two designs, which here means a 17% chance of parties, and worth little when you are already nearly sure. And if the two rows of the table were the same, there would be no gap at all: a question whose answer changes nothing is worth nothing, however interesting it is.

Answers are not always right. The manager may say "parties? hardly ever" because she does not work on Saturdays. The last argument of `worth_of_asking` allows for that:

| The answer is right | 100% | 95% | 90% | 80% | 70% | 60% |
| --- | --- | --- | --- | --- | --- | --- |
| Days saved by asking | 4.2 | 3.6 | 2.9 | 1.6 | 0.3 | 0 |

At 60% the question has become worthless. An answer that weak would never persuade you to abandon the general design, so hearing it changes nothing. Asking a person who is guessing feels like progress and is not. It would be better to ask the person at the front desk, or to look at last month's bookings, and the next section but one is about getting answers of that kind.

You will not run this program in a meeting. Keep the three things it depends on: how unsure you are, how far apart the designs are, and how much the person answering really knows.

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

Ask about constraints early, before you design something that one of them rules out. Then test each one, because some constraints are only habits. "We must use the warehouse system" may be a contract that runs for four more years, or it may be that nobody has asked. "It has to be live by March" may be the start of a season or a date somebody typed into a plan. One further question sorts them: "What would happen if we did not?" A real constraint has an answer with a name, a law or a sum of money in it.

## Getting an answer out of people

People answer questions about what they did far better than questions about what they want. They also leave things out: the obvious, because surely you know it, and the embarrassing, because you might be writing it down. Here is an engineer talking to the person who runs the front desk of a veterinary practice with four vets. The practice wants "online appointments".

**Engineer:** How many appointments can a vet see in a morning?

**Desk:** They're ten minutes each, nine till twelve. Eighteen.

**Engineer:** Could I see last Tuesday?

**Desk:** Tuesday's a bad example. Mr Osei had twenty-three.

**Engineer:** What happened on Tuesday?

**Desk:** Well, two didn't turn up, they never all do. And there's always a dog that's eaten something, so I keep the ten-forty clear and don't tell anyone. Oh, and we double up the vaccinations, because the nurse does those really.

**Engineer:** What are the letters in the margin?

**Desk:** N is nervous. We ask them to wait in the car. And that one's a D for debt, but you mustn't put that on a screen.

The first answer was the official one, and it was wrong in four ways. Slots are not all ten minutes. The nurse is a second person whose time is being booked. Overbooking is deliberate. One slot is kept back by a person who has never told the vets. A booking page built on "18 slots of ten minutes" would let the public fill the 10:40 within a week, and there would be nowhere to put the dog.

What did the work was a question about a particular day, with the paper on the table. Some other questions of the same kind:

| Instead of | Ask | Because |
| --- | --- | --- |
| How many do you get? | How many did you get yesterday? Was that a normal day? | A count can be checked; an impression cannot |
| What are the steps? | Show me the last one, from the beginning | People skip the steps they no longer notice |
| What are the rules? | When did you last make an exception, and who decided? | The exceptions are the rules |
| Is it a problem? | What do you do when it happens? | A workaround shows that it does, and what it costs |
| Would you use this? | What did you do about it last week? | Politeness produces a yes; behaviour does not |
| What do you need? | If I could only fix one thing by Friday, which? | It forces an order |

Ask to see whatever they already use, too: the spreadsheet, the paper form, the notes stuck to the monitor. A form that has been in use for years is a requirements document. A column with a strange heading is a rule. A box that everybody leaves empty is a requirement that somebody once imagined. Handwriting in the margin is the most valuable of all, because it marks the place where the last system stopped short.

### Whom to ask

The person who commissions a system is seldom the person who uses it most. For the vets' practice there are at least five to talk to: the partner who pays, the desk, a vet, the nurse whose time is being given away, and an owner with a sick animal at eleven at night. If you can only have two, take the one who pays and the one who does the work, and see them separately. In the same room the second will agree with the first.

Then look for the person nobody has mentioned. Who works when the others are at home? Who puts it right when it goes wrong? Who receives what comes out of it: the accountant, the auditor, the courier at the back door? One of the four incidents later in this chapter happened because a night shift was not on anybody's list.

### Say it back

End every such conversation by saying what you heard, in your own words and with numbers in it. "So a vet's morning is 18 slots, you book about 23 into it, you keep one free for emergencies, and vaccinations go to the nurse. If the website offers a time, it must never be the ten-forty." The desk will correct you, usually about something neither of you had mentioned until then. People find it hard to list what they know and easy to spot what is wrong. A sheet with a mistake in it gets you more than an empty one.

Write it down the same day and send it to everyone you spoke to. "Reply if any of this is wrong" is weaker than "Please tell me which line is most wrong", which invites the reader to look for one.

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

### When the answer is "you decide"

Interviewers often turn a question back: "What do you think?" That is not a trap. They want to see you make a reasonable assumption and move on. State the assumption, give a number and a reason, and write it down: "I'll assume one country to start, with about a million registered users and 100,000 active on a normal day, because that is typical for a regional service. If it grows well past that, the main change is splitting the bookings table."

Pick assumptions that keep the problem interesting. Assume 200 users and there is nothing to design; assume a billion and you never reach the awkward requirement. Something in the middle, with a sentence about what changes at ten times the size, shows judgement.

At work, "you decide" can also mean "I have not noticed that this is my decision". Whether a cancelled lesson is refunded is not an engineer's choice, though somebody typing at speed on a Thursday will make it if nobody else does. Offer two options with their consequences, say which one you will build if you hear nothing by Monday, and put the name of the person who should have chosen beside it on the sheet.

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

### How many samples before you believe it

Twenty searches are enough to show what a percentile is. They are not enough to know one. Take the same system on another day and the p95 of 20 searches might be 260 ms or 1,800 ms. Before you argue about whether a target was met, ask how far the measured value could be from the true one.

There is a neat way to find out that makes no assumption about the shape of the data. Each sample falls below the true 95th percentile with probability 0.95, so the *number* of samples below it follows the binomial distribution, like counting heads with a loaded coin. That tells you which two samples, counted in sorted order, almost certainly stand on either side of the truth.

```python
import random


def percentile_ranks(n, p, confidence=0.95):
    """Ranks, from 1, of the sorted samples that bracket the true percentile. None: no sample lies far enough out."""
    q, tail = p / 100, (1 - confidence) / 2
    low = high = None
    at_most = 0.0
    for below in range(n + 1):
        at_most += math.exp(math.lgamma(n + 1) - math.lgamma(below + 1) - math.lgamma(n - below + 1)
                            + below * math.log(q) + (n - below) * math.log(1 - q))
        if at_most <= tail:
            low = below + 1
        if high is None and at_most >= 1 - tail and below < n:
            high = below + 1
    return low, high


def search_times(n, seed=7):
    """Made-up search times in ms: half are under 125, and a long tail reaches far beyond."""
    rng = random.Random(seed)
    return [rng.lognormvariate(math.log(125), 0.6) for _ in range(n)]
```

For the library, `percentile_ranks(20, 95)` returns `(17, None)`. The 17th smallest of the 20 times is 170 ms, so the true p95 is probably above 170 ms, and nothing in the sample limits it from above. The program can also draw from an invented source whose true p95 is known to be 335 ms and whose true p99 is 505 ms:

| Searches measured | p95 measured | True p95 is probably between | p99 measured | True p99 is probably between |
| --- | --- | --- | --- | --- |
| 100 | 306 ms | 245 and 480 | 450 ms | 428 and anything |
| 1,000 | 342 ms | 320 and 368 | 521 ms | 450 and 641 |
| 10,000 | 335 ms | 326 and 342 | 483 ms | 470 and 507 |

"Probably" means that at least 95 such ranges in 100 contain the truth, provided that the samples do not depend on each other. A thousand searches from one bad quarter of an hour are nearer to one sample than to a thousand, so take them from the whole period. With 100 samples, a target of 300 ms might be comfortably met or badly missed. Figure 3 draws the narrowing.

![Two bands narrowing from left to right as the number of samples grows from 100 to 100,000. The band around the 95th percentile, 335 ms, is already narrow at 1,000 samples; the band around the 99th, 505 ms, is wide until about 10,000; its lower edge is dashed where it has no upper one](01-sample-bands.svg)
<p align="center">Figure 3: Where the true percentile may lie, by number of samples. The upper edge of p99 does not exist below 368 samples</p>

Two rules follow. You need at least 72 samples before a p95 has any upper bound at all, 368 for a p99 and 3,688 for a p99.9. And a quiet service cannot promise a high percentile over a short period: with 40 orders an hour, "p99 each hour" is a statement about noise. Measure it over a week, or promise a p90.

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

Two database copies, either of which can serve, give `with_copies(0.999, 2)`, or 99.9999%, on paper. Figure 4 shows both arrangements.

![Four parts in a row multiply to a lower availability; two copies side by side multiply their chances of failing instead](01-availability-chain.svg)
<p align="center">Figure 4: Parts in a row lose nines; copies side by side gain them</p>

"On paper" matters. The formula assumes the copies fail independently. Two copies in one rack, on one power supply, running the same faulty release, fail together. That is why a good durability requirement talks about losing "any one data centre" rather than "any one disk". Chapter 7, When Things Fail, looks at how failures spread.

### Durability and recovery

Two numbers make durability testable. The *recovery point objective*, or RPO, is how much recent data you may lose in a disaster, measured in time. The *recovery time objective*, or RTO, is how long you may take to be working again. Each pair of answers points at a different mechanism and a different bill:

| Answer | What it implies | Rough cost |
| --- | --- | --- |
| RPO one day, RTO one day | A nightly backup to another region, restored by hand | Low |
| RPO five minutes, RTO one hour | The database's change log copied continuously; a rehearsed restore | Moderate |
| RPO zero, RTO a few minutes | A synchronous copy in a second site, and automatic failover | High: every write waits for two sites |

Ask it concretely: "If the building with our servers burned down at two in the afternoon, what is the latest change we must still have, and by when must customers be back?" People who say "we can never lose anything" often relax when they hear that zero loss makes every write slower. They usually settle on five minutes for most data and zero only for money.

### What a nightly backup really promises

A team that takes a backup every night will often say that its RPO is one day. Do the sum with a clock. The backup starts at 02:00 and describes the data as it was at 02:00. Copying it takes three hours. If the disk dies at 04:59, tonight's copy is unfinished and the last good one is from 02:00 yesterday: 26 hours and 59 minutes of work are gone.

```python
def worst_loss(every_hours, takes_hours, failed_in_a_row=0):
    """Hours of data lost if disaster strikes just before a backup completes, after some earlier ones failed."""
    return every_hours * (1 + failed_in_a_row) + takes_hours
```

`worst_loss(24, 3)` is 27 hours, and with two failed backups that nobody noticed it is 75. So the RPO on the sheet fixes three things: how often to copy, how long the copy may take, and how soon somebody must be told that one failed. RTO has the same kind of hidden part. Restoring 2 TB at 200 MB a second takes 2.8 hours before anybody has checked anything, so an RTO of one hour already rules that arrangement out.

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

## One outage, four answers

"99.5% available" sounds complete. It leaves out *available to whom, counted how*. A wholesale flower market shows how much hides there. About 2,000 florists buy through its site. The auction runs from 05:00 to 10:00, and by lunch there is nobody about. The promise in the contract is 99.5% a month, and last month went like this:

| Day | What happened | Length | Share of requests that failed |
| --- | --- | --- | --- |
| 4th | Planned upgrade, from 13:00 | 3 hours | All |
| 17th | Database restarted at 06:10 | 25 minutes | All |
| 23rd | One faulty server in twelve, from 05:00 | 4 hours | 8% |

Was the promise kept?

```python
OUTAGES = [(4, 13 * 60, 180, 1.0), (17, 6 * 60 + 10, 25, 1.0), (23, 5 * 60, 240, 0.08)]
# each is (day, first minute, length in minutes, share of requests failing)


def market_requests(minute):
    """Requests in one minute of a day at the flower market."""
    return 900 if 5 * 60 <= minute < 9 * 60 else 200 if 9 * 60 <= minute < 10 * 60 else 12


def share_lost(outages, weight, days=30, whole_minutes=False):
    """Share of a month lost, when minute m of a day counts for weight(m).
    With whole_minutes, a minute is down if at least half its requests fail, and otherwise up."""
    lost = 0.0
    for _, start, length, failing in outages:
        if whole_minutes:
            failing = 1.0 if failing >= 0.5 else 0.0
        lost += failing * sum(weight(minute) for minute in range(start, start + length))
    return lost / (days * sum(weight(minute) for minute in range(MINUTES_PER_DAY)))


def mornings_spoiled(outages, buyers=2000, days=30, requests=20, seed=3):
    """Share of buyers' mornings with at least one failed request. A buyer spends up to 40 minutes on the site."""
    rng = random.Random(seed)
    spoiled = mornings = 0
    for day in range(1, days + 1):
        today = [(start, start + length, failing) for d, start, length, failing in outages if d == day]
        for _ in range(buyers):
            if rng.random() < 0.7:                           # seven in ten come on any one day
                mornings += 1
                arrives = rng.uniform(5 * 60, 9 * 60)
                times = [arrives + rng.uniform(0, 40) for _ in range(requests)]
                spoiled += any(start <= t < end and rng.random() < failing
                               for t in times for start, end, failing in today)
    return spoiled / mornings
```

Four ways of counting give four answers to the same month:

| Counted by | Result | 99.5% kept? | What it does not see |
| --- | --- | --- | --- |
| Minutes of the month | 99.53% | Yes | The faulty server, since most requests worked |
| Minutes between 05:00 and 10:00 | 99.72% | Yes | The upgrade, rightly, and the faulty server, wrongly |
| Requests | 99.42% | No | How many people the failures reached |
| Mornings without a failed request | 96.6% | No | How bad each spoiled morning was |

The three-hour upgrade is 88% of the lost minutes and 5% of the lost requests. The faulty server is the other way round: not one minute of downtime, and yet 17,280 failed requests, almost as many as the total stop on the 17th. Figure 5 puts them next to the traffic. Those failures were also spread more widely. A total stop of 25 minutes spoiled the morning of about a quarter of that day's buyers. The faulty server, failing one request in twelve for four hours, reached three quarters.

![A day's traffic drawn as a tall block from 05:00 to 09:00, a lower step to 10:00 and almost nothing after. The three outages are drawn below at their times of day: the short one and the partial one lie under the tall block, the long one under the empty afternoon](01-outage-day.svg)
<p align="center">Figure 5: The longest outage sits under the empty afternoon. The two short or partial ones sit under the auction</p>

None of the four is the correct one. Ask what the number is for. To hold a supplier to a contract, minutes in trading hours are easy to agree on, provided a minute with one failure in twelve counts as bad. To steer engineers, count requests. To know how your customers feel, count customers: the florists would say the site failed them on one morning in 29, and they would be right. The words to put on the sheet are: "Of requests between 05:00 and 10:00, 99.5% succeed in each calendar month, measured at the load balancer. Planned work happens after 12:00."

The period matters as well. Suppose the site is down for 40 minutes on 31 January and for 40 minutes on 1 February. Each month's report is within a 43-minute budget. Nobody who lived through those two days would call it one good month followed by another.

```python
def worst_window(minutes_by_day, length=30):
    """The most downtime in any `length` days in a row, given minutes of downtime by day number."""
    return max((sum(minutes for day, minutes in minutes_by_day.items() if first <= day < first + length)
                for first in minutes_by_day), default=0)
```

`worst_window({31: 40, 32: 40})` is 80. Count over a rolling 30 days for your own steering, so that a bad day stays with you for a month, and keep calendar months for invoices.

## Twelve vague sentences, repaired

Each of these came with a request, in one invented organisation or another. The middle column is what the person said when asked for the last time it had gone wrong. The right-hand one is what went on the sheet.

| What was asked for | What lay behind it | What was written down |
| --- | --- | --- |
| The map must be accurate | A footpath gate was drawn across a river | 95% of gates within 5 m of a surveyed position, checked on 200 gates a year |
| It must be easy to use | New volunteers give up at the second screen | 8 of 10 new volunteers record a donation within 3 minutes, unaided, at the first attempt |
| It must be secure | A clerk looked up a neighbour | A clerk cannot open another office's record; every attempt is kept with a name and a time |
| Reports must be up to date | Monday's report lacked Sunday | Includes every sale up to midnight; ready by 06:30 on 99 mornings in 100; prints the period it covers |
| It must cope with growth | December | All other targets hold at three times last December's busiest hour, shown by a test each October |
| It must be accessible | A blind customer had to telephone | Meets WCAG 2.2 at level AA; a person using a screen reader completes a booking, tried every release |
| It must work offline | A valley without signal | A full day of 25 visits recorded without a connection; all of them at the office within 10 minutes of regaining one |
| It must be auditable | A price nobody would own up to | For any price charged in the last 7 years, show who set it, when, and what it was before, within 2 minutes |
| No duplicate records | Two files for one patient | Of 500 new records sampled a month, at most 1 already existed |
| It must talk to the accounts | Totals that differed by £14 for a year | By 07:00 each day's invoices are in the accounts and the totals agree to the penny; if not, nothing is posted and a named person is told |
| Emails must always arrive | A cancelled class full of people | 99% accepted by the receiving mail server within 5 minutes; the rest listed for the office by 08:00 |
| It should be easy to change | A new ticket type took six weeks | The office adds a ticket type in 15 minutes without a developer |

The middle column does the work. "It must be secure" cannot be tested and can hardly be discussed. "A clerk looked up a neighbour" names a person, a thing worth protecting and an act, and from those three you can write the rule, the log entry and the test: sign in as a clerk of the northern office, ask for a southern record, expect a refusal and a line in the log. If a security requirement does not name who, what and which act, it is a wish.

Accessibility is a different case, because here a standard has done the work for you. The Web Content Accessibility Guidelines, version 2.2, contain criteria you can check one by one. Level AA asks among other things for a contrast of at least 4.5 to 1 for ordinary text, for text that can be enlarged to 200% without losing anything, and for buttons and other targets of at least 24 by 24 CSS pixels or with enough space around them. Naming a version and a level turns an adjective into a list. The second half of that row matters as much, though. A page can pass every criterion and still be impossible to finish, so the requirement also has a person completing a task.

"Easy to use" looks hopeless, and became a small experiment. Ten people who have never seen the screen, one task, a stopwatch and an observer who keeps quiet. Ten is too few to measure a rate precisely, and it does not need to: if six people out of ten are stuck at the same button, you know what to do tomorrow.

### Write the cheat beside the target

Every number can be met in a way that nobody wanted. A helpline promises to answer 90% of calls within 30 seconds, and does it by picking up and putting the caller on hold. A repair service promises to close tickets within two days, and closes them unsolved. So before a target goes on the sheet, ask how a tired team would reach it dishonestly, and write down a second line that would show it: "90% of calls answered by a person within 30 seconds, and at most 5% of callers ring again about the same thing within a week." If you cannot think of a cheat, ask somebody whose bonus would depend on the number.

### A target that can say "too early to tell"

Targets on paper drift away from targets in code. If you write them as data, a program can check them, and it can also be honest about small samples. This one combines the target with the ranks from earlier.

```python
class Target:
    """At least `share` per cent of measurements must be at most `limit`."""

    def __init__(self, name, share, limit, unit):
        self.name, self.share, self.limit, self.unit = name, share, limit, unit

    def __str__(self):
        return f"{self.name}: {self.share}% within {self.limit} {self.unit}"

    def verdict(self, samples):
        ordered = sorted(samples)
        low, high = percentile_ranks(len(ordered), self.share) if ordered else (None, None)
        if high is not None and ordered[high - 1] <= self.limit:
            return "met"
        if low is not None and ordered[low - 1] > self.limit:
            return "missed"
        return "too early to tell"
```

Take `Target("search", 95, 300, "ms")` and the invented search times, whose true p95 is 335 ms, so the target is really being missed. With 100 measurements the verdict is "too early to tell"; with 1,000 it is "missed". Against a limit of 400 ms the same two samples give "too early to tell" and "met". A dashboard that can say "too early to tell" is trusted for longer than one that flickers between green and red all morning because 20 people have used the service.

## What each promise costs

People ask for 99.99% because it is free to say. Put the price beside it and the conversation changes. To do that you need a model of the parts, and one correction to the formula for copies.

`with_copies` assumes that copies fail independently. They mostly do not. A bad release goes to all of them. A certificate expires on all of them at midnight. A practical way to allow for this is to say that some share of each part's failures strike every copy at the same moment, and only the rest are independent. Reliability engineers call that share the *beta factor*. If one copy is down for a fraction $u$ of the time and a share $\beta$ of that is common to all, then $n$ copies are all down for about:

$$\beta u + \big((1 - \beta)\,u\big)^n$$

The second term melts away as you add copies. The first does not move.

```python
from itertools import product


def with_shared_faults(availability, copies, shared):
    """Availability of `copies` copies when a share of the faults hits all of them at once."""
    down = 1 - availability
    return availability if copies == 1 else 1 - (shared * down + ((1 - shared) * down) ** copies)


def cheapest(parts, target, shared=0.0, most=4):
    """(monthly price, copies of each part, availability) of the cheapest arrangement that reaches the target."""
    found = []
    for copies in product(range(1, most + 1), repeat=len(parts)):
        up = math.prod(with_shared_faults(part[1], n, shared) for part, n in zip(parts, copies))
        if up >= target:
            found.append((sum(part[2] * n for part, n in zip(parts, copies)), copies, up))
    return min(found, default=None)


PARTS = [("balancer", 0.9995, 20), ("web server", 0.995, 45), ("database", 0.997, 160)]   # availability, £ a month
```

Those are illustrative figures for a small booking service. The program tries every arrangement of up to four copies of each part and keeps the cheapest that is good enough:

| Promise | No shared faults | 5% of faults shared | 10% shared | 20% shared |
| --- | --- | --- | --- | --- |
| 99% | £225 | £225 | £225 | £225 |
| 99.5% | £270 | £270 | £270 | £270 |
| 99.9% | £430 | £430 | £450 | Not possible |
| 99.95% | £450 | £450 | Not possible | Not possible |
| 99.99% | £450 | Not possible | Not possible | Not possible |

![Availability reached against monthly price for four shares of common faults. With no shared faults the line climbs past 99.99 per cent; with 5, 10 and 20 per cent shared it flattens at about three and a half, three and just under three nines, however much is spent](01-price-of-nines.svg)
<p align="center">Figure 6: Copies buy nines only until the shared faults are all that is left. After that, more money on the same arrangement buys nothing</p>

The left-hand column is the one in proposals: four nines for £450, a bargain. The others are nearer to life. With one fault in ten shared, nothing you can buy in this shape gets beyond about 99.92%, and Figure 6 shows the ceiling. Going higher means attacking the shared faults themselves: releasing to one copy at a time, a second site with its own power and network, a database that does not take every site down with it. That is a different kind of design, and a different kind of month for the team.

### The part of the bill with a telephone in it

Machines are the smaller half. Count what 43 minutes a month, or three nines, means at three in the morning. An alarm fires after 5 minutes of trouble. Somebody wakes, finds the laptop and signs in: 10. They work out what is wrong: 15. They fix it or undo it: 10. That is 40 minutes, so three nines allow one night like that a month, if the person on call answers at once. Four nines allow 4.3 minutes, which is over before anybody has found their glasses. A promise of four nines is a promise that no human being will be involved.

| Promise | Who must respond, and how fast | What it costs besides machines (illustrative) |
| --- | --- | --- |
| 99% (7.2 hours a month) | Somebody, the next morning | Nothing extra |
| 99.5% (3.6 hours) | Somebody within an hour, evenings and weekends included | A phone passed around; about £600 a month in allowances |
| 99.9% (43 minutes) | A person on call, awake within 5 minutes | A rota of at least five or six people, about £2,000 a month, and tired mornings |
| 99.95% (22 minutes) | The same person, but most faults must be undone automatically | The above, and perhaps six weeks of engineering a year on releases and rehearsals |
| 99.99% (4.3 minutes) | Nobody: machines only | A second site, practised failover, and a team for whom this is the main work |

Fewer than five people cannot carry a rota for long, because each is on call more than one week in five, for ever. A team of three that promises 99.9% round the clock has promised its own weekends. That is a constraint from the "Team" row of the sheet, and it belongs in the same sentence as the number.

With this table in front of them, people choose differently. The booking service settled on 99.9% between 07:00 and 22:00, when its customers are awake, and "back by nine" for a failure in the night. That cost one rota that nobody hated, and it covered 98% of the bookings.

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

## One answer, two systems

Some answers do not adjust a design, they replace it. A city's 11 swimming pools offer 4,200 places on children's lessons each term, and about 9,500 families want one. The request reads: "Sign-up opens on Monday at nine, first come, first served. Last term the website fell over. Please make it stay up."

Everything in that request is about the website. The question that matters is about the rule: **does it have to be first come, first served?** The obvious other rule is a draw. Families apply at any time in the week, and on Sunday evening the places are handed out by lot.

The simulation below tries both. Under "first", families whose parents are free at nine arrive within a minute or so of the opening. Some of them are quick. Some are slow, because the phone is old, or the form is not in their language, or there are three children to enter. And some parents are at work until noon. Each family needs six pages.

```python
import heapq
from collections import Counter


def sign_up(rule, families=9500, places=4200, pages=6, answers_per_second=400, seed=11):
    """(share of each kind of family that gets a place, requests by minute) under the rule 'first' or 'draw'."""
    rng = random.Random(seed)
    kinds = rng.choices(["quick", "slow", "at work"], weights=(45, 25, 30), k=families)
    think = {"quick": 8, "slow": 20, "at work": 8}                   # average seconds spent on a page
    asks, by_minute = [], Counter()
    for family, kind in enumerate(kinds):
        if rule == "draw":
            start = rng.uniform(0, 7 * 24 * 3600)
        elif kind == "at work":
            start = 3 * 3600 + rng.expovariate(1 / 600)
        else:
            start = rng.expovariate(1 / 60)
        asks.append((start, family, 1))
    heapq.heapify(asks)
    server_free, finished = 0.0, []
    while asks:
        now, family, page = heapq.heappop(asks)
        by_minute[int(now // 60)] += 1
        server_free = max(server_free, now) + 1 / answers_per_second     # requests wait in one line
        if page == pages:
            finished.append(family)
        else:
            again = server_free + rng.expovariate(1 / think[kinds[family]])
            heapq.heappush(asks, (again, family, page + 1))
    if rule == "draw":
        rng.shuffle(finished)
    got, wanted = Counter(kinds[family] for family in finished[:places]), Counter(kinds)
    return {kind: got[kind] / wanted[kind] for kind in sorted(wanted)}, by_minute
```

| | First come, first served | A draw |
| --- | --- | --- |
| Busiest minute, requests a second | 274 | 0.6 |
| Quick families who get a place | 76% | 44% |
| Slow families who get a place | 39% | 45% |
| Families at work at nine who get a place | 0% | 45% |

![Requests a minute on a logarithmic scale. First come, first served rises at once to about sixteen thousand and is over in ten minutes, with a second, lower hump at noon. The draw stays below ten a minute or so all week](01-two-rules.svg)
<p align="center">Figure 7: The same 9,500 families under two rules. The peaks differ by a factor of about 500</p>

The draw needs one small server that any council already owns. The race needs a fleet for ten minutes a term, or a waiting room, and the techniques of Chapter 9, Selling the Last Seat. A real draw would not be as flat as this one, since people respond to reminders and leave things late. If a tenth of all families came in the last hour, that would still be under two requests a second.

The table's lower half is the more important one, and nobody had asked about it. Under the old rule, not one of roughly 2,800 families with a parent at work at nine got a place. Making the website faster would not have helped them, and it would have widened the gap between the other two groups. Run the simulation with 80 answers a second instead of 400 and slow families get 48% of what they ask for; with the faster servers they get 39%, because an overloaded server at least makes everybody wait alike.

So the engineer's question went back to the city as a choice with two columns. The pools' manager had never thought of the rule as something to choose. It had come with the paper form, when people queued outside the door, and with 60 children in one pool it had worked well. Watch for rules like this one in a request, stated in passing as if they were facts. First come, first served; one account per person; payment before delivery; results at midnight. Each is a decision somebody once took for a smaller world.

The draw brings its own questions, and they are the ones to put on the sheet next. Do brothers and sisters win together? Does a child who has started the course keep a place? What is a losing family told, and is there a waiting list? Can anybody check that the draw was fair? For the last, publish the numbered list of applications before the draw, and make the draw from a number that nobody controls, such as that evening's national lottery result. Then anyone can repeat it at home.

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

The first question removed work, the second set the scale and the third found the hard part. Figure 8 draws the narrowing.

![A funnel: each question narrows a tool-lending service and sets something aside, ending at one city, one database and one booking rule](01-narrowing.svg)
<p align="center">Figure 8: Each answer removes options until the hard part is all that is left</p>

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

## A brief: calling out a rescue team

The next four sections are complete briefs. Each goes from the first conversation to a decision, and in each the difficulty lies somewhere else. This one has almost no load at all.

A mountain rescue team has 48 volunteers. The police ring the duty controller, and the controller has to get people out of bed, or out of a meeting, and up a hill. The request is for "an app that alerts everybody instantly".

**Engineer:** Tell me about the last call-out.

**Leader:** Sunday, twenty to five. A walker with a broken ankle, light going. I sent a text to everyone from my phone and wrote names on the back of my hand as they answered.

**Engineer:** How many people did you need?

**Leader:** Eight to carry a stretcher. Twelve if it's far. You can't start with six.

**Engineer:** How long before you knew you had eight?

**Leader:** Eleven minutes. Two said later they never got the text. One was in the bath.

**Engineer:** If you'd known after five minutes that you only had six, what would you have done?

**Leader:** Rung the team in the next valley. I nearly did. That's the worst part, sitting there not knowing whether to ring them.

**Engineer:** So is it the sending that's slow, or the not knowing?

**Leader:** The not knowing. Yes.

The request was for sending. The need is an answer to "do I have eight, and if not, who has not even seen this?", and it is needed within five minutes. That changes the main screen from a button into a list of names in three groups: coming, not coming, and no answer.

### The numbers that matter

There are about 110 call-outs a year. At three messages a person that is 16,000 messages a year, which a laptop could send in a minute. Capacity is not a subject here. Two other calculations are.

```python
def at_least(needed, asked, chance):
    """Chance that at least `needed` of `asked` people say yes, if each does so independently with this chance."""
    return sum(math.comb(asked, k) * chance ** k * (1 - chance) ** (asked - k) for k in range(needed, asked + 1))


def chance_of_miss(works, events):
    """Chance of at least one failure in this many events, if each succeeds with probability `works`."""
    return 1 - works ** events
```

The first asks how much reaching everybody really helps. The leader's notebook suggests that about 35 in 100 volunteers can come in the evening and 20 in 100 on a working day.

| Volunteers reached | Eight or more in the evening | Eight or more on a working day |
| --- | --- | --- |
| All 48 | 99.9% | 77% |
| 90% of them | 99.4% | 65% |
| 80% of them | 97.7% | 51% |

Reaching the last tenth of the team hardly matters in the evening and matters a great deal at eleven on a Tuesday. But look at the 77%. Even a perfect system fails to raise a stretcher party on nearly one working day in four. No software repairs that. It needs an agreement with the neighbouring team, made in advance, to be called automatically when five minutes have passed with fewer than eight. The leader had been treating that phone call as an admission of failure. The arithmetic made it part of the plan.

The second calculation is about availability. A service that is up 99.9% of the time sounds excellent, and `chance_of_miss(0.999, 110)` is 10%: one year in ten contains a call-out that fails. At 99.5% it is 42%. But the team does not need the service to be up all the time, only at 110 moments. Two independent routes, one working 99.5% of the time and the other 98%, both fail once in 10,000 call-outs, which brings the figure down to about 1% a year. For a system used at a few critical moments, a second and *different* route is worth far more than polishing the first.

### The design in one picture

![A time line from zero to ten minutes. Messages go out by the first provider at once; those who have not answered after one minute are rung by a second provider; at three minutes they are rung again; at five minutes fewer than eight acceptances calls the neighbouring team; a printed list stands below for the case that nothing works](01-callout.svg)
<p align="center">Figure 9: Each step needs only the silence that came before it</p>

The first provider sends a message with two buttons. After one minute, everyone who has not answered is rung by a second company's voice service, since a ringing telephone wakes people whom a message does not. If that service makes ten calls at a time and each takes 25 seconds, 40 calls need 100 seconds, which fits before the second round at three minutes. The controller's page shows the three groups and one number: "6 of 8".

The team decided to build only that page, the roster behind it and the glue between two bought services, for £35 a month. They would not write their own message sending, because the hardest thing about it is dealing with telephone networks, and a provider does that all day.

```text
Purpose        Tell the controller within 5 minutes whether enough people are coming.
Actors         Controller; 48 volunteers; the neighbouring team; the two providers.
Core actions   1. Start a call-out with a place and a sentence (write).
               2. Answer: coming, with minutes to arrival, or not coming (write).
               3. See who is coming, who is not, who has not answered (read).
Scale          110 call-outs a year, 48 people. One call-out at a time, two at most.
Quality        Everyone tried once within 60 s, by voice within 3 minutes, in 99 of 100 call-outs.
               Answers on the controller's page within 5 s. Works from a phone on a poor signal.
               Both routes fail together at most once in 10,000 call-outs.
Constraints    £50 a month. No one on call but the controllers themselves.
Awkward part   Silence must be visible: who has not been reached, and when to stop waiting.
Data           Volunteers' numbers; answers kept 1 year for training. No casualty details, ever.
Not building   Not now: maps, radio, equipment lists. Never: replacing the police call.
Assumptions    35% can come in the evening, 20% by day. Checked against the log each quarter.
```

One line is missing from most sheets of this kind and was added at the end: how will they know that it works? A system used twice a week fails silently in between. So every Monday at 19:00 it calls out the whole team with the word TEST, and anyone who has not answered by 19:10 is telephoned by a human being the next day. The test finds changed numbers, dead phones and expired contracts. It is worth more than any monitoring of the servers. And in the controller's jacket there is a printed list with 48 numbers on it, in the order in which to ring them.

## A brief: grain at harvest

A farmers' co-operative takes in wheat and barley at 17 sites. During six weeks of harvest, lorries queue from dawn. Each is weighed full, sampled for moisture, emptied, weighed again and sent off with a ticket, and the farmer is paid by that ticket. The tickets are written by hand and typed in later. The request: "Replace the paper with a central system, so that head office can see everything live."

Two people came to the meeting, and it was a good thing they both did.

**Engineer:** How many lorries at a busy site?

**Operations:** Twenty-two an hour, for fourteen hours. We have 17 sites.

**Engineer:** So about 5,200 loads on the biggest day, and one every ten seconds across all sites. That's a small system. What's the connection like at the sites?

**Operations:** Fine. We put in broadband last year.

**Foreman:** It's fine until there's a storm. Then it's off till somebody drives out. Three times last harvest. Once for a day and a half.

**Engineer:** What did you do when it was off?

**Foreman:** Nothing. Paper doesn't need broadband.

**Engineer:** And if the new system had been running?

**Foreman:** I'd have had forty lorries on the public road, and grain getting wet.

**Operations:** They could write it down and type it in afterwards.

**Foreman:** Who could? I've got two students and a dog.

There is the constraint, and it was about to be missed. If a site cannot weigh without head office, then every storm closes the site, and storms are what everyone is trying to beat. So the system must work with no connection, for two days, without any change in what the staff do.

### How fast is fast enough?

A web page that answers in one second feels quick. Here the person at the keyboard is not the one who waits. Each lorry occupies the weighbridge for 150 seconds in all, and 22 an hour arrive at random. That keeps the bridge 92% busy, which is already uncomfortable, and any time the system adds is added to every lorry in the queue.

```python
def harvest_day(added_seconds=0, lorries_an_hour=22, hours=14, bridge_seconds=150, stop=None, days=300, seed=5):
    """(average wait, longest wait of the day) in minutes, averaged over many simulated days at one weighbridge."""
    rng = random.Random(seed)
    average = longest = 0.0
    for _ in range(days):
        clock = bridge_free = 0.0
        waits = []
        while (clock := clock + rng.expovariate(lorries_an_hour / 3600)) <= hours * 3600:
            start = max(clock, bridge_free)
            if stop and stop[0] <= start < stop[1]:
                start = stop[1]                                      # nothing is weighed during a stop
            bridge_free = start + rng.uniform(0.8, 1.2) * bridge_seconds + added_seconds
            waits.append(start - clock)
        average += sum(waits) / len(waits) / 60 / days
        longest += max(waits) / 60 / days
    return average, longest
```

| Added to each lorry | Average wait | Longest wait of the day |
| --- | --- | --- |
| Nothing | 11 minutes | 33 minutes |
| 5 seconds | 15 minutes | 40 minutes |
| 10 seconds | 20 minutes | 49 minutes |
| 20 seconds | 34 minutes | 74 minutes |
| 30 seconds | 54 minutes | 110 minutes |
| Nothing, but one stop of 30 minutes at midday | 19 minutes | 52 minutes |

Ten seconds more per lorry nearly doubles the average queue, and costs about as much as half an hour of standing still. Chapter 2, Rough Numbers, explains why a busy line reacts so violently. The requirement follows from the table and not from how patient people are: *the ticket step adds at most 5 seconds to a lorry, including printing.* It rules out a form with eight fields. It rules in a list of the farmers expected today, with the last one's grain already chosen.

### Who owns a ticket?

If sites work alone, two decisions have to be taken with care.

*The number.* Head office cannot hand out ticket numbers when it cannot be reached. So each site has its own series, `KELD-0412`, `KELD-0413`, and no two can clash. Gaps in a series are easy to notice too, which the auditors liked.

*The correction.* The site prints a ticket and the farmer drives off with it. From that moment nobody may change it, neither the site nor head office. A mistake is corrected by a second ticket that cancels the first. That one rule removes the entire problem of merging, because tickets are only ever added. Head office receives copies, in any order, any number of times, and keeps one of each.

![Two lanes, site and head office. The site issues tickets 412 to 418 without interruption. The line between them is cut from 14:10 to 16:45; tickets 414 to 417 wait at the site and are sent together afterwards, with one sent twice and stored once](01-grain-tickets.svg)
<p align="center">Figure 10: The site never waits for head office. Head office sees less while the line is down, and says so</p>

"Head office can see everything live" now needs a second half. The page for each site shows the time of the last message, and a site that has been silent for five minutes is shown in grey: "KELD, 212 tickets, as of 14:10." Operations had asked for live figures and turned out to need honest ones, to decide where to send an empty lorry.

What cannot be done without a connection was listed and put to both of them. A farmer's storage allowance is shared between sites, so on a stormy day he might exceed it. How often, and what would it cost? Twice a year, said Operations, and they would settle it afterwards. Prices are set at head office in any case, days later. A lorry from a farmer who is not in the list gets a ticket marked "unknown", because the grain has to go somewhere. Not one of the three was worth stopping a lorry for.

```text
Purpose        Weigh, sample and ticket every load without paper, connected or not.
Actors         Site staff; lorry drivers; farmers; head office; auditors.
Core actions   1. Issue a ticket (write, at the site). 2. Cancel one (write, at the site).
               3. See the day by site (read, at head office).
Scale          17 sites, 5,200 loads a day, 210,000 a harvest, about 100 MB. One write in 10 s.
Quality        Adds at most 5 s a lorry. A site works 48 hours without a connection.
               A printed ticket is never lost: on two disks at the site before it is printed.
               Head office at most 1 minute behind when connected, and always shows how far.
Constraints    Weighbridges and their sealed scales stay. Two students and a dog. Ready by 1 July.
Awkward part   Tickets are money, and are issued where there is no connection.
Data           Tickets kept 7 years. Farmers' list copied to each site every night.
Not building   Not now: booking of arrival times. Never: prices at the site.
Assumptions    Longest cut 36 hours, from last harvest. Allowance exceeded twice a year.
```

The result is a small computer at each site with its own database, and a very modest one at head office. The first sketch, one central database and 17 browsers, would have been cheaper to build and would have worked in the demonstration, in April.

What about the site's computer itself? It is now the thing that can close the site. There is a second one in the same cupboard that receives every ticket as it is made, and a pad of pre-printed tickets with their own series, `KELD-P001`, in the drawer. The foreman chose the drawer.

## A brief: paying the festival crew

An agency supplies casual staff to 40 summer festivals: 6,500 people, about three shifts each a week, paid on Fridays. The payroll is a set of spreadsheets, and the request is "a system where supervisors enter the hours and everyone gets paid automatically".

The size is quickly dealt with. 19,500 shifts a week is one every 30 seconds. A year fits on a memory stick. After ten minutes of agreeable conversation the engineer asked a question that is worth asking in every business that deals in money, hours or stock.

**Engineer:** What happens when last week turns out to be wrong?

**Payroll:** It always is. Four in a hundred, I'd say. The supervisor finds a timesheet in the van.

**Engineer:** Do you change last week's sheet?

**Payroll:** Heavens, no. That's what they were paid on. I put the difference on this week.

**Engineer:** And if someone rings about last week's payslip?

**Payroll:** I need to see what we thought at the time. And then what we think now. I keep a copy of every version. There are four hundred files.

**Engineer:** What else changes afterwards?

**Payroll:** Rates. We agreed a night rate in the middle of August and it counted from the first.

**Engineer:** Has anyone been paid twice?

**Payroll:** Once. The bank file went in on Thursday, it said "error", so I sent it again.

The awkward requirement is in the third answer. Two questions have to be answerable for ever: *what do we now believe about the week of the 8th?* and *what did we believe on the 14th, when we paid?* A table with one row per shift, corrected in place, can answer only the first. Every fact here has two dates, the day it is about and the day we learned it.

### Two dates on everything

Never change a shift. Record it again, with today's date, and let the latest record win. Then both questions are the same query with a different last day.

```python
class PayBook:
    """Shifts are never altered, only recorded again. Money is in pence; `when` is the day something was recorded."""

    def __init__(self):
        self.records, self.payments = [], []

    def record(self, when, person, shift, minutes, pence_an_hour):
        self.records.append((when, person, shift, minutes, pence_an_hour))

    def earned(self, person, as_of):
        """What this person has earned, according to everything recorded up to and including day `as_of`."""
        latest = {}
        for when, who, shift, minutes, rate in sorted(self.records, key=lambda record: record[0]):
            if who == person and when <= as_of:
                latest[shift] = (minutes * rate + 30) // 60          # half a penny rounds up
        return sum(latest.values())

    def pay(self, when, person):
        """Pay what has been earned and not yet paid. Negative means the person has had too much."""
        already = sum(pence for _, who, pence in self.payments if who == person)
        due = self.earned(person, when) - already
        self.payments.append((when, person, due))
        return due
```

Follow one shift through August. Dana works on Saturday the 8th. On Monday the 10th her supervisor enters 10 hours at £12.40. On Friday the 14th she is paid £124.00. On the 18th somebody finds the timesheet: it was eleven and a half hours. On the 19th the night rate of £13.65 is agreed, counting from the 1st. On Friday the 21st the program works out that she has earned £156.98 for that shift, has had £124.00, and is owed £32.98. Nobody typed in the difference. And `earned("Dana", 14)` still returns 12,400 pence today, which is the answer to a telephone call about the first payslip.

![Days recorded run from left to right, from the 10th to the 21st. The amount believed for one shift steps up from 124.00 pounds to 142.60 on the 18th and 156.98 on the 19th. Payments on the 14th and 21st each bring the amount paid up to the belief of that day](01-two-dates.svg)
<p align="center">Figure 11: One Saturday, believed three different things. Each payday settles the gap as it stands on that day</p>

The obvious alternative was to correct rows in place and keep a log of changes. It was turned down for a practical reason. A log can prove that something changed, but to rebuild the payslip of the 14th you would have to undo 11 days of changes in the right order, with a program nobody has written, while the person is on the telephone.

Other lines on the sheet came from the same few minutes. The bank file "sent again" means that each payment run needs an identity which the bank or the agency can recognise; Chapter 5, Work That Can Wait, shows how. A negative amount must not be collected automatically, because taking money back is a conversation, so those go to Payroll as a list. And the availability target turned out to have an odd shape. If the system is down on Monday, supervisors enter their hours on Tuesday and nobody minds. The bank's cut-off is Thursday at 16:00. So the sheet says: *99% on other days; on Thursdays between 10:00 and 16:00, never down for more than 20 minutes, and by 14:00 last week's figures can be sent instead.* The last clause works because the book settles any difference the week after. No release goes out on a Thursday. That costs nothing, and it does more for payday than another server.

```text
Purpose        Pay every shift worked, correctly in the end, and say at any time how a payment came about.
Actors         Supervisors (90); payroll (3); staff (6,500); the bank; the tax office.
Core actions   1. Record or re-record a shift (write). 2. Run the week's payments (write, once).
               3. Explain a payslip as of its payday (read).
Scale          19,500 shifts a week, 800 of them corrected later. Busiest: Monday morning.
Quality        Every payment can be rebuilt to the penny for 6 years. Never paid twice for one run.
               Thursday 10:00 to 16:00: down for at most 20 minutes. Other days 99%.
Constraints    Bank cut-off Thursday 16:00. Three people in payroll, nobody on call.
Awkward part   The past changes after it has been paid.
Not building   Not now: rotas, holiday pay. Never: collecting overpayments by itself.
Assumptions    4% of shifts corrected; nearly all within a month.
```

## A brief: an advice centre that must not say

A charity gives free legal advice at 22 offices, with 300 volunteers and about 31,000 enquiries a year. People come about rent, debts, dismissal and separation. The request: "One shared client database for all offices, so that people don't have to tell their story twice."

**Engineer:** Who'd be harmed if an office could see another office's clients?

**Supervisor:** We have a rule. We can't advise both sides of a dispute. If a landlord has been to us, we can't take his tenant.

**Engineer:** How do you check today?

**Supervisor:** Inside one office, somebody remembers. Between offices we don't, really, and last year we had a couple. He'd been to one office on Monday about the house. She went to another on Wednesday.

**Engineer:** What happened when you found out?

**Supervisor:** We had to drop them both. She'd already told us where she was staying.

**Engineer:** So the check must come before she tells you anything. What does the volunteer say to her, if the check finds him?

**Supervisor:** That we can't help and she should go to the centre in the next town.

**Engineer:** Will she understand from that that he's been here?

There was a long silence.

This is a requirement that a list of features would never have shown. Two rules collide. *We must refuse if the other side is a client.* *We must never reveal who is a client.* If the only people sent away are those with a conflict, being sent away tells them everything.

### How much does a refusal give away?

You can put a number on it. Suppose the enquirer thinks there is a 10% chance that the other person has been here. Suppose too that some share of ordinary enquirers is also sent elsewhere, for lack of time.

```python
def suspicion(before, sent_away_anyway):
    """Chance, in the enquirer's mind, that the other side is a client, after being sent elsewhere with no reason."""
    return before / (before + (1 - before) * sent_away_anyway)
```

| Ordinary enquirers sent elsewhere | What a refusal tells her |
| --- | --- |
| None | 100%: he has been here |
| 8%, on a busy day | 58% |
| 30% | 27% |
| Everyone | 10%: exactly what she thought before |

Better wording does not help, and neither does saying "for administrative reasons". What leaks is the difference in treatment. The last row holds the remedy: treat everyone alike. A program cannot do that on its own, so the *process* was redesigned. Nobody is told on the spot whether they can be helped here. Everyone gives three things at the desk, their own name, the other side's name and the kind of problem, and hears the same sentence: "A caseworker will ring you by tomorrow evening with an appointment, at one of our offices or a partner's." A small central desk runs the check and books either one.

Is everyone now treated alike? Not quite, and the same function says how far short it falls. If partners take a fifth of ordinary cases, for distance and workload, then an appointment at a partner's still moves her suspicion from 10% to 36%. For a dispute with an employer or a housing company the supervisor could live with that, since companies seldom drop in for free advice. For separations she could not. So the tenth of enquiries that concern a separation go to a partner every time, conflict or none, and there the last row of the table holds exactly. The desk still checks, because the other side may have been sent to the same partner.

![The enquirer gives three facts to any office. The office passes them to a central desk, which alone can search the index of names and case numbers. Either way the enquirer receives the same sentence and later an appointment. Case files stay in the office that owns them](01-same-answer.svg)
<p align="center">Figure 12: The office cannot reveal the result of the check, because the office never learns it</p>

A person in this situation may be in danger, and 24 hours is a long wait. The desk therefore has a second path that involves no check: anyone who says they are not safe is given the emergency numbers and a private room with a telephone at once, whoever else is a client. That line went to the top of the sheet.

### Names are not keys

The check compares people by name, and names are untidy. "Jon Mbeki" may be "Jonathan Mbeki". Matching strictly misses real conflicts; matching loosely stops innocent people. The two mistakes are not equal. A missed conflict can cost both clients their adviser. A false alarm costs a caseworker five minutes of looking. So match loosely, on the sound of the surname and the first letter of the first name, and let a person decide.

Is that affordable? An invented but plausible count: loose matching on names alone flags 6% of 31,000 enquiries, 1,860 a year, or about 7 each working day. At five minutes each that is 35 minutes a day for the desk. If they had all come to the same office on the same morning the answer would be different, so the limit goes on the sheet too: when the flags pass 20 a day, ask for a year of birth.

### Kept, and forgotten

The insurer wants case files kept for six years. The law gives people a right to ask for their data to be erased. In the United Kingdom such a request must generally be answered within one month, and there are exceptions, one of which covers data needed for legal claims. So "delete everything when asked" and "keep everything for six years" are both wrong, and the sheet has to say which data falls where. The team split it. Case files stay for six years after closing and are then destroyed, and a client who asks for erasure earlier gets a reasoned reply from a named person within the month. The shared index that the desk searches holds only a name, an office and a case number, for as long as the file exists. A volunteer who is curious about a neighbour can find nothing in it, because volunteers cannot search it at all.

```text
Purpose        Give anyone an adviser who is free of conflict, without revealing who else is a client.
Actors         Enquirer; volunteer; central desk (4 people); caseworkers; partner centres.
Core actions   1. Take three facts and promise a call (write). 2. Check for a conflict (read, desk only).
               3. Book an appointment here or at a partner (write).
Scale          31,000 enquiries a year, about 125 a working day; 7 possible matches a day.
Quality        Call back by the next evening in 98 of 100 cases. No real conflict missed
               in a yearly test with 50 planted pairs.
Constraints    Volunteers change monthly. Files stay in their office. £900 a month.
Awkward part   Nothing in words, timing or paperwork may show the result of the check.
Data           Files 6 years after closing. Index: name, office, case number only.
Not building   Not now: a shared case file. Never: a search box for volunteers.
Assumptions    6% loose matches; partners can take 3 cases in 10: all separations, a fifth of the rest.
```

"So that people don't have to tell their story twice", the original request, is in the "not now" line. It could be granted later, inside one office. As first asked, it would have built the leak into the foundations. Notice the word *timing*, too. If calls about an appointment here came the same afternoon and calls about a partner the next evening, the clock would tell people what the volunteer could not. The desk makes all its calls the following day.

## A brief that ended in a spreadsheet

A choir of 90 singers wants "a system for attendance". The conductor would like to know on Friday whether there will be enough tenors on Tuesday.

**Engineer:** How do you do it now?

**Secretary:** I send round a spreadsheet and people type an X. Then somebody sorts one column and everyone's a bass.

**Engineer:** Does it matter if two people write at once?

**Secretary:** It's only ever their own row.

**Engineer:** How wrong can it be before it hurts?

**Secretary:** Oh, two or three either way. We just ring the tenors.

Ninety people, one write each a week, a reader who tolerates being two or three out, and no harm if it is down on a Wednesday. The engineer looked for an awkward requirement under each of the usual stones and found none. Many people at one moment? No. A mistake that cannot be undone? No. One user far larger than the rest? The basses, perhaps.

What was broken was sorting. The remedy was a shared form with one question and a sheet that nobody but the secretary can edit, set up in 20 minutes. It costs nothing, and when the secretary moves away anyone can take it over. A web application, however small, would have needed a server, an owner, a password reset and somebody to renew the certificate each year, for the benefit of nine tenors.

The sheet for this brief had one interesting line, under "Assumptions": *stays below about 200 people, and nobody is paid by attendance.* If the choir ever paid its soloists by the rehearsal, the numbers would become money, and somebody should read "A brief: paying the festival crew" again.

## Write down what you will not build

A list of exclusions is as useful as a list of features. It keeps the discussion on track and shows that you left things out on purpose.

Split the list in two. *Not now* covers what the product will probably want later: payments for the tool library, ratings, chat. *Never* covers what is outside its purpose: insurance, delivery. For a "not now" item, leave room: give each loan a status field that could one day include "deposit held", rather than a yes-or-no flag. For a "never" item, spend nothing. At work, the same list appears in design documents as *non-goals*. It ends the review comment "but what about X?" in one line, and lets the reviewer argue with the scope rather than the design.

## The requirements sheet

Every brief in this chapter ended in the same place. Here is the template:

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

### Settle a rule with examples

Some lines on the sheet are rules, and rules are read differently by different people. "A tool cannot be lent twice for the same day" sounded finished until the tool library's engineer drew up a table and asked the owner to fill in the last column.

| The drill is already lent | Somebody asks for | Allowed? |
| --- | --- | --- |
| Friday to Sunday | Monday to Tuesday | Yes |
| Friday to Sunday | Sunday | No |
| Friday to Sunday, but brought back on Saturday morning | Sunday | "Oh. Yes, I suppose" |
| Friday to Sunday, not brought back by Monday | Monday | "Yes, and then what?" |
| Friday to Sunday | Monday, by the same person | "She just keeps it" |
| Requested by Ana, no answer from the lender yet | The same day, by Ben | "Hm" |

The first two rows confirm the rule. The next four each found one that was missing. An early return must free the remaining days, so loans need a real end as well as a planned one. A late return needs a message to the next borrower and a decision about who waits. An extension by the same person should not require bringing the drill back. And the last row is the largest: does an *unanswered* request block the day? If it does, a lender on holiday can block a tool for a week. If it does not, two people may both be hoping. The owner chose to block for 24 hours.

It took fifteen minutes. The table went into the project as it stood, each row became an automatic test, and the last column is still the place where new colleagues learn how the library works. Put the easy cases first, to agree on what is being discussed, then change one thing at a time until somebody hesitates. The hesitation is what you came for.

### A sheet to mark

Here is one as it was handed in, for a museum that takes school visits. Before reading on, take a pencil and find at least five faults.

```text
Purpose        A modern booking platform for the museum.
Actors         Users.
Core actions   Book, change, cancel, pay, manage guides, email, report, give feedback.
Scale          250 schools. About 6 bookings a day.
Quality        99.99% availability. Pages load instantly. Data is never lost.
Constraints    PostgreSQL. A message queue. Must be cloud-native.
Awkward part   Scaling.
Data           Booking data.
Not building   None.
Assumptions    None.
```

*Purpose* describes a product and nobody's gain. "Lets a teacher reserve a visit, a guide and somewhere to eat lunch, in one go" would have given the rest away.

*Actors*: "users" hides three people, a teacher, the bookings officer and the guides, who want different things from the same record. The guide wants to know on Monday what Thursday looks like.

*Core actions* has eight, unranked. Which three would you open with?

*Scale* gives an average, and nobody has asked about the worst day. Somebody rang the bookings officer. The calendar for the year opens on the first Tuesday in September at 16:00, when lessons are over, and 200 of the 250 schools try within the hour. That is still only a few requests a second. But it means that forty teachers want the same three Fridays in June.

*Quality* contains one figure copied from elsewhere and two words that cannot be tested. The office is open from nine to five.

*Constraints* lists choices. PostgreSQL may be an excellent one, and it belongs in the design with a reason. The real constraints were missing: the guides are volunteers who can withdraw, and the lunch room seats 60.

*Awkward part* contradicts the line for scale. Six bookings a day is not a scaling problem. The hard part, once somebody looked, is that a visit needs three things at the same moment, a time slot, a guide and lunch places, and a booking that gets two of them is worse than none.

*Not building: none* and *Assumptions: none* are the most alarming lines on the page. The first says that nothing has been decided. The second says that nobody has noticed.

## When two people want opposite things

Requirements conflict because people do. A city marathon has 18,000 runners, each with a chip in the bib that is read at 20 points on the course. Three people from the organising committee are in the room.

**Director:** Families love this. Type any name, see your runner on the map, live. The sponsor's name goes at the top.

**Safety:** Absolutely not. Two years ago a woman was met at the twentieth mile by a man she'd changed cities to get away from.

**Medical:** I don't care about families. I need to see everyone who has stopped moving, and I need to see it first.

**Engineer:** Can I take those one at a time? Director, when a family looks somebody up, how do they know that person is running?

**Director:** Well, they've been told. It's their daughter.

**Engineer:** So they already know her. Does it have to work for people who don't?

**Director:** The local paper likes to look up the mayor. No, I suppose it doesn't.

**Engineer:** Safety, is the trouble that a runner can be seen, or that she can be seen by someone she hasn't chosen?

**Safety:** The second. If she sends her sister a link, that's her business.

The two of them had been arguing about "public tracking", and they meant different things by it. Written as tests, their needs are: *a supporter who has been told about a runner finds her within 30 seconds*, and *a person who knows only a runner's name learns nothing*. Both can be true at once. Most conflicts shrink like this when each side is asked for the story behind the demand and the demand is rewritten as something you could check. The third need was not in conflict at all: a private screen for the medical team, from the same data.

### Gates first, then scores

Three options were on the table. It is tempting to give each a mark for everything and add up. Do it in two steps instead, because some requirements are not for trading. "Nothing by name alone" is a *gate*: an option that fails it is out, whatever else it offers. Only the rest is scored.

```python
def weighted(scores, weights):
    """Average score, counting each criterion by its weight."""
    return sum(scores[name] * weight for name, weight in weights.items()) / sum(weights.values())


def rank_options(options, weights, gates):
    """[(score, option)], best first, of the options that pass every gate."""
    passing = [name for name, scores in options.items() if all(scores[gate] for gate in gates)]
    return sorted(((weighted(options[name], weights), name) for name in passing), reverse=True)


def tipping_weight(first, second, weights, criterion):
    """The share of the total weight at which two options tie, if only this criterion's weight moves. None: never."""
    others = {name: weight for name, weight in weights.items() if name != criterion}
    behind = weighted(second, others) - weighted(first, others)
    ahead = first[criterion] - second[criterion]
    if ahead + behind == 0:
        return None
    share = behind / (ahead + behind)
    return share if 0 <= share <= 1 else None


TRACKING = {
    "search by name": {"private": False, "supporters": 10, "runners": 9, "organisers": 8, "race day": 4},
    "search by bib number": {"private": True, "supporters": 7, "runners": 8, "organisers": 6, "race day": 6},
    "a link the runner sends": {"private": True, "supporters": 6, "runners": 5, "organisers": 9, "race day": 8},
}
TRACKING_WEIGHTS = {"supporters": 5, "runners": 2, "organisers": 1, "race day": 2}
```

The marks out of ten are for how well supporters find someone, how little the runner has to do, how little the organisers have to do, and how calm the servers stay on the day. Without the gate, searching by name wins easily with 8.4. With it, the bib number scores 6.9 and the link 6.5.

So the bib number wins? A lead of 0.4 between numbers that four people made up in ten minutes is not a result. `tipping_weight` asks the useful question: how far would one weight have to move before the answer changed? Figure 13 shows it for each criterion.

![Four horizontal scales from 0 to 100 per cent, one for each criterion. On each, a dot marks the weight used and a bar the weights for which the link wins. For organisers the dot is at 10 per cent and the link wins from 21; for race day, 20 and 33; for supporters, 50, and below 17; for runners, 20, and below 8](01-tipping.svg)
<p align="center">Figure 13: How far each weight is from changing the winner. The organisers' own work is the closest</p>

If the organisers' effort counted for 21% instead of 10%, the link would win. Nobody on the committee would defend 10% against 21%. The table has done its job all the same, by showing *where* to look: at what the organisers must do in each case. And there a fact turned up that no weight could have shown. The start list, with names and bib numbers side by side, had been printed in the evening paper every year since 1987. With that list in circulation, a bib number is a name, and the second option fails the gate.

They chose the link. The registration form gained one tick box, "give me a link to share", and the director got a page for the mayor, with the mayor's consent.

### Other ways out

When a conflict is real, look for something along which it can be divided before you pick a winner.

| Divide by | Example |
| --- | --- |
| Person | The nurse sees the allergy, the receptionist sees "see nurse" |
| Time | Prices may be edited until 18:00 and are then fixed for the next day |
| Kind of data | Stock counts may be a minute old; the last item is checked at the till |
| Process | Everybody receives the same answer, as at the advice centre |
| Money | Same-day changes are possible, at a price that covers what they cost |

If nothing divides it, somebody must choose, and that somebody is not the engineer. Put both options on one page with their consequences, name the person who decides and the date by which you need it, and write the answer on the sheet with the name beside it. A decision without a name is reopened in every meeting.

## What goes into the first release

A network of 35 repair cafés, where volunteers mend toasters and trousers, wants a website before the autumn. There are 25 working days. The wish list has ten items, with a value from 1 to 10 agreed by the organisers, an estimate in days, and what each needs to be of any use.

The usual advice is to do the best value for effort first. A program that does precisely that, and one that tries every combination, need not agree.

```python
from itertools import combinations

WISHES = {                                    # value, days, needs
    "list of dates": (8, 3, ()),
    "book a repair": (10, 8, ("list of dates",)),
    "volunteer rota": (9, 6, ("list of dates",)),
    "reminder the day before": (6, 3, ("book a repair",)),
    "waiting list": (5, 5, ("book a repair",)),
    "record of repairs": (4, 4, ("book a repair",)),
    "photographs": (3, 4, ("record of repairs",)),
    "weight saved from the tip": (2, 2, ("record of repairs",)),
    "second language": (6, 6, ()),
    "spare parts wanted": (3, 5, ()),
}


def best_release(wishes, days):
    """(value, days used, items) of the most valuable set that fits and contains everything its items need."""
    best = (0, 0, ())
    for size in range(len(wishes) + 1):
        for chosen in combinations(wishes, size):
            used = sum(wishes[item][1] for item in chosen)
            value = sum(wishes[item][0] for item in chosen)
            if used <= days and (value, -used) > (best[0], -best[1]):
                if all(need in chosen for item in chosen for need in wishes[item][2]):
                    best = (value, used, chosen)
    return best


def best_ratio_first(wishes, days):
    """The rule of thumb: take items by value per day, whenever they fit and their needs are already there."""
    chosen, used = [], 0
    for item in sorted(wishes, key=lambda item: -wishes[item][0] / wishes[item][1]):
        if used + wishes[item][1] <= days and all(need in chosen for need in wishes[item][2]):
            chosen.append(item)
            used += wishes[item][1]
    return sum(wishes[item][0] for item in chosen), used, tuple(chosen)


def how_often_chosen(wishes, days, trials=500, seed=2):
    """How often each item belongs to the best set when values and estimates are off by plausible amounts."""
    rng, count = random.Random(seed), Counter()
    for _ in range(trials):
        guess = {item: (value * rng.uniform(0.6, 1.4), effort * rng.uniform(0.7, 1.8), needs)
                 for item, (value, effort, needs) in wishes.items()}
        count.update(best_release(guess, days)[2])
    return {item: count[item] / trials for item in wishes}
```

The rule of thumb gets the dates, the rota, bookings and the waiting list, for a value of 32, and leaves three days unused. The exhaustive search reaches 38: the same four and *reminders*, which take exactly those three days. The rule went wrong because reminders have the second-best ratio of all and were passed over, when their turn came, for want of the bookings they depend on. When you rank by hand, rank bundles: "bookings with reminders" is one item worth 16 for 11 days.

But 38 against 32 rests on estimates, and estimates of effort are usually too low. `how_often_chosen` lets every value move by 40% either way and every effort come out between 30% shorter and 80% longer, 500 times, and counts:

| Item | In the best release | | Item | In the best release |
| --- | --- | --- | --- | --- |
| List of dates | 100% | | Second language | 25% |
| Book a repair | 94% | | Waiting list | 22% |
| Reminder the day before | 70% | | Weight saved from the tip | 11% |
| Volunteer rota | 55% | | Spare parts wanted | 8% |
| Record of repairs | 30% | | Photographs | 3% |

Three groups appear. Dates and bookings are right almost whatever the truth is, so start on them on Monday without another meeting. The weight saved, the spare parts and the photographs are wrong almost whatever the truth is, so stop discussing them. The debate belongs to the five between, and it can wait: the first two take 11 of the 25 days, and by then you will know how good the estimates are.

There is a check that no number replaces. Read the chosen list and ask: "If exactly this existed on the first day, and nothing else, would a volunteer in the smallest café be better off than with the notebook?" If the answer is no, something essential was left off the wish list, probably because everyone thought it was obvious.

## Which assumption deserves the phone call

A sheet may have ten assumptions on it and you have time to check two. Which two? The ones that could move the answer, and not the ones that are easiest to look up.

Sixty opticians' practices want to keep photographs of the retina for ten years. The cheapest design is one server with a copy elsewhere, and it is comfortable up to 60 TB. Beyond that, the photographs go to object storage, with a monthly bill and a different contract. For each input the team wrote down the lowest value they could believe, the likeliest and the highest.

```python
RETINA = {                                     # lowest, likeliest, highest believable
    "practices": (55, 60, 65),
    "eye tests a day at each": (14, 18, 24),
    "share photographed": (0.5, 0.7, 0.95),
    "photographs a visit": (2, 2, 4),
    "megabytes a photograph": (3, 8, 45),
    "open days a year": (290, 300, 310),
    "years kept": (7, 10, 10),
}


def terabytes(practices, tests, share, photographs, megabytes, days, years):
    return practices * tests * share * photographs * megabytes * days * years / 1e6


def swings(model, guesses):
    """(likeliest answer, [(input, lowest answer, highest answer)]), moving one input at a time, widest swing first."""
    likely = [middle for _, middle, _ in guesses.values()]
    rows = []
    for i, (name, (low, _, high)) in enumerate(guesses.items()):
        ends = [model(*likely[:i], value, *likely[i + 1:]) for value in (low, high)]
        rows.append((name, min(ends), max(ends)))
    return model(*likely), sorted(rows, key=lambda row: row[1] - row[2])


def chance_over(model, guesses, limit, tries=20_000, seed=4):
    """Chance that the answer exceeds the limit when every input varies at once within its range."""
    rng = random.Random(seed)
    draws = (model(*(rng.triangular(low, high, middle) for low, middle, high in guesses.values())) for _ in range(tries))
    return sum(draw > limit for draw in draws) / tries
```

The likeliest values give 36 TB, well under 60, and that is the figure that would have gone into the proposal. Yet `chance_over(terabytes, RETINA, 60)` says 74%. The guesses are lopsided: a photograph can hardly be smaller than 3 MB and might be 45, so nearly every surprise is in the same direction. Multiplying seven likeliest values does not give the likeliest answer.

![A chart of seven horizontal bars around a line at 36 terabytes, widest at the top. Megabytes a photograph runs from 14 to 204; photographs a visit from 36 to 73; the other five bars lie between 25 and 49 and stay below the limit at 60](01-swings.svg)
<p align="center">Figure 14: One input can cross the 60 TB line on a large scale, a second just about. The other five cannot</p>

Figure 14 says whom to ring: whoever supplies the cameras. The number of practices, which the team had already spent an afternoon confirming, does not matter. The supplier needed four minutes. The cameras store compressed files of 4 to 6 MB, and the 45 came from a research model that nobody had bought. With that range in the table the chance of exceeding 60 TB is about one in 700, and the one-server design stands. Had the supplier said 40, the chance would have been 100% and the design would have been the other one. The same call was worth making either way.

Then write down the rest honestly, with a cheap way to find out and a date:

| Assumption | If it is wrong | Cheapest way to find out | By |
| --- | --- | --- | --- |
| Two photographs a visit | Four doubles the storage | Ask three practices for one day's count | Before the design is reviewed |
| Kept 10 years | Longer, for children | Read the professional body's rules, then ask its helpline | Before any purchase |
| 70% of visits photographed | Rises if it becomes free | Nothing to check; review each year | Yearly |
| Practices upload in the evening | Lines are saturated by day | Try it for a week in one practice | Before the second practice joins |

An assumption with no date in the last column will be checked by your first customers.

## When the requirements change

The tool library from the short example has been running for two years, and it has been a success. That is why its owner has come with a list.

**Owner:** Just four small things. The next city wants to join. We'd like to take deposits. The hire shop on Mill Lane will lend us forty identical drills. And people keep asking to have the pressure washer for an afternoon instead of a day.

They sound alike and cost very different amounts. The size of a change has nothing to do with the length of the sentence that asks for it. It depends on which line of the sheet moves, and how much was built on that line. If you noted the reasons for each decision at the time, a few lines of code can tell you.

```python
TOOL_LINES = ["one city", "50,000 people", "whole days", "each tool is a single thing", "no payments",
              "search within 2 km", "approximate locations", "notify within 1 minute", "loans kept 1 year"]
TOOL_DECISIONS = {
    "one database in one region": ["one city", "50,000 people"],
    "one row for each tool and day": ["whole days", "each tool is a single thing"],
    "index by grid square": ["search within 2 km", "approximate locations"],
    "notices sent by a job every 30 seconds": ["notify within 1 minute"],
    "a loan has a status": ["no payments"],
    "old loans deleted nightly": ["loans kept 1 year"],
    "a separate search server": [],
}


def rests_on(decisions, line):
    """The decisions that must be looked at again if this line of the sheet changes."""
    return [decision for decision, reasons in decisions.items() if line in reasons]


def gaps(lines, decisions):
    """(lines of the sheet no decision answers, decisions with no line behind them)"""
    used = {line for reasons in decisions.values() for line in reasons}
    return [line for line in lines if line not in used], [name for name, reasons in decisions.items() if not reasons]
```

![A grid with nine requirements down the side and seven decisions across. Dots mark which decision rests on which requirement. The rows for whole days and single tools both lead to the same column, one row for each tool and day, which is marked. The last column, a separate search server, has no dots](01-trace.svg)
<p align="center">Figure 15: Two of the four requests land on the same decision. One decision rests on nothing</p>

`gaps` finds something before anybody has changed anything: a separate search server that answers no requirement. It had been put in "for scale", costs £90 a month and breaks every spring. It was switched off the same week. Look for such orphans once a year. A line with no decision is just as interesting, since it is a promise that nobody is keeping.

Now the four requests.

**The next city** moves "one city". One database still holds twice as many people without noticing. The change is a column for the city and a filter in the search: a day's work. Whether the *next twenty* cities can join is a different question, and the sheet should say so.

**Deposits** move "no payments". The status field was left there for this reason, so a loan can now be "waiting for deposit". But the outside world comes in with it: a payment provider that is up 99.5% of the time, refunds, and a new awkward part, the payment that succeeds after the loan has been given to someone else. Chapter 9 spends a whole section on that. Five weeks, and a new sheet of its own.

**Forty identical drills** move "each tool is a single thing". The unique row for a tool and a day is the heart of the design, and it now says that one drill exists. There is a small repair: number the units 1 to 40, make the row unique for model, unit and day, and when somebody asks for a drill, try the units until one insert succeeds. The database still decides, and two people still cannot get the same unit. Four days. It works because the shop's drills really are interchangeable. If one of them is always the good one, they are 40 tools with similar names.

**Half a day** moves "whole days", the other support of the same decision. Two rows per day, morning and afternoon, would be cheap. The engineer asked what would be next, and the answer was "by the hour, I should think". So the row for each day has to give way to a start and an end, with a rule that no two loans of a unit may overlap. PostgreSQL can enforce that itself with an exclusion constraint; elsewhere, each booking must lock the tool's row before it looks. Two weeks, most of them spent on moving the live data.

Two of the requests land on the same decision, and that was worth more than the estimates. Done one after the other they would have rebuilt the heart of the system twice.

### Moving without a bad day

| Step | What happens | Go on when | Way back |
| --- | --- | --- | --- |
| 1. Add | New table for loans with unit, start and end. Empty | It exists and nothing is slower | Drop it |
| 2. Write both | Every booking writes the old rows and the new record in one transaction | A week with no difference between them | Stop writing the new one |
| 3. Copy | Old loans are converted, oldest first, a thousand at a time | Counts agree for every tool and month | Empty the table, start again |
| 4. Decide by the new | The new constraint refuses clashes. The old rows are still written | Two weekends | Decide by the old rows again |
| 5. Offer hours | People can book by the hour | | None: the old rows cannot express it |
| 6. Remove | The old rows go | A month | Backups |

The fifth row is the one to show the owner. Until then every step can be undone in minutes. Once a single loan by the hour exists, the old table cannot hold the truth and there is no way back. Say so beforehand, and choose a Tuesday.

### Keep the old sheet

Change the sheet itself, with a date, a reason and a name, and do not overwrite what stood there:

```text
2028-03-07  "whole days" -> "whole hours, 08:00 to 20:00".  Asked by: Ines.  Agreed by: Ines, Tomasz.
            Why: 60 requests for the pressure washer in February were for half a day.
            Touches: rows per tool and day; opening hours page; reminder job.  Cost: 2 weeks.
            Not changed: one loan per unit at a time.
```

In two years somebody will ask why loans are in hours, and will propose going back to days. Without this entry the argument starts from nothing.

## Four incidents that began as sentences

All four are invented. In each, the software did what the sheet said, and the sheet was wrong in a way that somebody could have found with one question.

### Available

A wholesale nursery grows shrubs and herbs for garden centres. Its new web shop shows one number for each plant, labelled "available".

| Day | Event |
| --- | --- |
| Monday | The growing team enters 2,400 lavender, counted in bed 7 |
| Tuesday | The web shop sells 1,100 |
| Wednesday, 10:00 | A garden centre rings to confirm 1,500, promised by telephone in January |
| Wednesday, 15:00 | The web shop sells 800 more. Total sold: 1,900 |
| Thursday, 05:30 | Dispatch finds 1,650 plants fit to send, and 3,400 owed |
| Thursday, 09:00 | An engineer starts looking for a race between two baskets |

*Believed:* the shop has oversold, so two orders must have taken the same stock. The engineer read locking code for a day and a half. *True:* there was no race. To the growers, "available" meant alive and in a pot of that size. To the sales office it meant not yet promised to anyone. To dispatch it meant on a trolley, in flower and fit to be seen. The three numbers that morning were 2,400, 900 and 1,650, all of them correct, and the shop had taken the first and labelled it with a word that customers understood as the second.

*Changed afterwards:* the word was banned. The screens now say "growing", "promised" and "free", and free is worked out as the plants fit to send, less those promised. A telephone promise is entered as a promise before the call ends. The sheet has a section of nine words with one meaning each, and the first exercise for a new engineer is to ask three departments to count the same tray.

**The question:** "When you say *available*, what would make you take one off the number?"

### When nobody is there

A hospital laundry tracks theatre gowns and drapes by scanning a tag at each step. The sheet says: *Maintenance in the small hours of Monday, 02:00 to 04:00, when nobody is using the system.* The laundry manager had agreed to it. He works from seven until four.

For five months the monthly report shows wrong tags, always entered before dawn on a Monday, always by the night shift. In March a Monday's theatre list starts 50 minutes late, because a set recorded as clean was still in a cage. The report goes to management under the heading "Night shift: scanning discipline", with a proposal for retraining.

*Believed:* tired people make mistakes. *True:* eleven people pack the sets for Monday's operations between 23:00 on Sunday and 06:00. At 02:00 the scanners stopped answering. The shift had complained once, had been told that maintenance was agreed, and had found a way round it. They wrote the seven-digit codes on cardboard and typed them in at about 05:00. Of some 600 codes typed by hand, one in fifty had a wrong digit.

Nobody hid any of this. The training officer, who came at 01:45 to observe the poor discipline, found out in 20 minutes, because she was holding the cardboard.

*Fix:* the same evening, maintenance moved to 14:15 on weekdays, between two shifts, where the log of scans showed 25 quiet minutes. *Changed afterwards:* no maintenance time is chosen any more without a count of actions by hour of the week, which one query on the log provides. And typed codes are checked: the last digit of a tag is now worked out from the others, so a single wrong digit is refused.

**The question:** "Who is working when you are asleep?"

### The deadline with two midnights

A foundation gives small grants to choirs, brass bands and theatre groups. The page said: *Applications close at midnight on 31 October.* The year was 2021, and the 31st was a Sunday.

| London time | Event |
| --- | --- |
| Saturday 30 October, 22:00 | 640 applications in, about 400 expected on Sunday |
| Sunday, 01:00 | The form closes |
| Sunday, 02:00 | Clocks in the United Kingdom go back to 01:00 |
| Sunday, 09:10 | The first of 212 messages: "It says closed. It's only the 31st." |
| Sunday, 11:30 | The director decides to reopen until midnight tonight |
| Sunday, 23:00 | The form closes again, an hour early |

*Believed, in the morning:* somebody typed the wrong date. *True:* the date was right. "Midnight on the 31st" can be the first moment of that day or the last, and the engineer had taken the first, `2021-10-31 00:00`. It was stored in Coordinated Universal Time, UTC, which was an hour behind the clocks on London's walls. So the form closed at a time that nobody had meant at all, one in the morning.

The second closure had a different cause. The volunteer who reopened the form counted 24 hours from the start of Sunday. But that Sunday had 25.

```python
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo


def two_midnights(year, month, day, zone="Europe/London"):
    """(first moment, last moment, hours between) of a local calendar day, with both moments in UTC."""
    first = datetime(year, month, day, tzinfo=ZoneInfo(zone))
    last = first + timedelta(days=1)                              # the next midnight on the wall, not 24 hours later
    first, last = first.astimezone(timezone.utc), last.astimezone(timezone.utc)
    return first, last, (last - first) / timedelta(hours=1)
```

For 31 October 2021 it returns 23:00 on the 30th, 00:00 on 1 November and 25.0 hours. (`ZoneInfo` reads the operating system's time-zone tables. Where there are none, as on Windows, Python needs its `tzdata` package.) Figure 16 lays the two midnights and the two closures along one line.

![A line from Saturday evening to Monday morning in London time and UTC. Sunday the 31st is 25 hours long. Marks show the first midnight, the actual closure at one in the morning, the clocks going back at two, the second closure at 23:00 and the last midnight](01-two-midnights.svg)
<p align="center">Figure 16: Neither closure happened at a midnight, and the day between them was 25 hours long</p>

*Changed afterwards:* the foundation never uses the word midnight. The next year's page read: *Applications close on Thursday 27 October at 17:00, London time.* It shows the reader's own time beside it, a form opened before five can be sent until half past, and the deadline falls in office hours, when somebody can answer the telephone. All of that is cheaper than the clock arithmetic it avoids.

**The question:** "Would someone sending it on the evening of the 31st be in time?"

### The target that was met

People who give blood fill in a questionnaire of 22 questions on their own phones in the waiting room. The service has a target, *95% of requests answered within 500 ms*, and the dashboard has been green for 14 months. The figure stands at 380 ms.

Only 31% of donors finish the questionnaire on the phone. The others are handed a clipboard. A paper goes to the board: donors prefer paper, and the feature should be withdrawn.

*Believed:* the speed is fine, so people must dislike it. *True:* the measurement began when a request *reached the server* and ended when the answer left. Most sessions are held in church halls and school gyms, where one trip from phone to server and back takes about 900 ms. The form sent each answer separately and waited, so 22 questions meant 22 waits: 20 seconds of looking at a spinner, of which the server accounted for less than one. And when the connection dropped, the request never arrived. The worst cases were not slow in the figures. They were absent from them.

*Fix:* the phone keeps the answers and sends them all at the end, trying again by itself until they arrive. *Changed afterwards:* the target became a sentence about people. *Of donors who open the questionnaire in a hall, 85% finish it, within 6 minutes of starting*, counted on the phone and reported with the answers, with those who never finish counted as failures. In the first month 78% did. The dashboard, for the first time, was red, and everybody agreed that the service had never been better.

**The question:** "Where are you standing when you measure that?"

## Keeping a requirement alive

A target on a sheet begins to decay on the day of the launch. To stay alive it needs a place where it is measured, somebody who hears when it is in danger, and an agreement about what happens then.

### Say where, by whom and how often

| Line on the sheet | Measured where | Counted how | Looked at by |
| --- | --- | --- | --- |
| 95% of searches within 500 ms | In the reader's browser, one visit in ten | Search pressed to results drawn; visits abandoned while waiting count as slow | The team, weekly |
| 99.5% available | At the load balancer, and by a probe outside | Good requests over all requests, rolling 30 days | Alarm; the owner, monthly |
| A tool is never lent twice for one day | In the database, by a query each night | Pairs of loans that overlap; the answer must be 0 | Alarm on 1 |
| Notifications within 1 minute | Time stored on the loan and on the message | Slowest 1% each day | The team, weekly |
| Accounts deleted on request | The log of requests | Age of the oldest open request | The owner, monthly |

The third row deserves a remark. "Never" cannot be promised, as the checker for vague words points out, but it can be *looked for*. A query that searches for the impossible every night costs nothing, and on the day it finds something you want to hear it from the query.

### Alarms from the budget

When should somebody be woken? "More than 1% of requests failing for 5 minutes" is a common rule and a poor one, in both directions. Think instead about how fast the month's allowance is being spent. If the target is 99.9% and 0.1% of requests fail, the budget will last exactly the month: call that a *burn rate* of 1. If everything fails, the rate is 1,000 and the month is gone in 43 minutes.

Google's published workbook on site reliability recommends three alarms for a target of 99.9% over 30 days: wake somebody at a rate of 14.4 measured over an hour, or 6 measured over six hours, and leave a note for the working day at a rate of 1 measured over three days. At those moments 2%, 5% and 10% of the budget have gone. Each has a second, shorter window that must also be over the limit, so that the alarm stops soon after the trouble does. You can try them out on troubles of different shapes.

```python
BURN_RULES = {"page, fast": (14.4, 60, 5), "page, slow": (6, 6 * 60, 30), "ticket": (1, 3 * 1440, 6 * 60)}
# burn rate, long window and short window in minutes


def first_alarms(failing, target=0.999, rules=BURN_RULES, days=30):
    """({rule: first minute it sounds, or None}, minute the budget is spent, or None).
    failing(minute) is the share of requests that fail in that minute; before minute 0 all was well."""
    running = [0.0]
    for minute in range(days * MINUTES_PER_DAY):
        running.append(running[-1] + failing(minute))

    def over(minute, window, burn):
        return (running[minute] - running[max(0, minute - window)]) / window >= burn * (1 - target) - 1e-12

    alarms = {name: next((m for m in range(1, len(running)) if over(m, long, burn) and over(m, short, burn)), None)
              for name, (burn, long, short) in rules.items()}
    allowance = days * MINUTES_PER_DAY * (1 - target)
    return alarms, next((m for m, spent in enumerate(running) if spent >= allowance - 1e-9), None)
```

| Trouble | "Over 1% for 5 minutes" | First burn alarm | Budget gone after |
| --- | --- | --- | --- |
| Everything fails | 5 minutes | Page after 1 minute | 43 minutes |
| One request in five fails | 5 minutes | Page after 5 minutes | 3.6 hours |
| 2% fail | 5 minutes | Page after 44 minutes | 36 hours |
| 0.5% fail | Never | Ticket after 14 hours | 6 days |
| 0.15% fail | Never | Ticket after 2 days | 20 days |
| 2% fail for 6 minutes during each night's backup | Every night | Never | Never |

![Budget left against time on a logarithmic scale for five kinds of trouble. Each curve holds near 100 per cent and then falls away; a dot on each marks the first alarm, always while 90 per cent of the budget or more is left](01-burn.svg)
<p align="center">Figure 17: The first alarm for each kind of trouble. The slower the leak, the later the alarm, but nine tenths of the budget is still there when it sounds</p>

The last three rows are the ones that matter. The simple rule wakes somebody every night for a blip that uses about 8% of the budget in a month, and never mentions the two slow leaks that miss the target altogether. Within a few weeks the people on call would have switched it off.

Do not copy 14.4 without thought. It suits a service with steady traffic. The rescue team sends 110 call-outs a year, and one failure is an emergency, not a rate. The flower market has no traffic at three in the afternoon, so one failed request there looks like a disaster in percentages. For a small service, alarm on a count, or let a probe place a test order every minute to keep the percentage honest.

### Decide beforehand what a spent budget means

An alarm without an agreement leads to an argument at the worst time. The booking service put this on one page and had it signed by the owner and the team while the sun was shining:

| Budget left in the rolling 30 days | What changes |
| --- | --- |
| More than half | Release when ready |
| A quarter to a half | Risky changes go to 5% of users first, for a day |
| Less than a quarter | Only fixes, and nothing on a Friday. The owner hears why |
| None | New features stop until the cause of the largest loss is removed. The owner may overrule this, in writing |

"In writing" was invoked once in the first year. That is about right. If it is never used, the target is too loose. If it is used every month, nobody believes in the target, and it should be lowered to something people are willing to defend.

### Rehearse the sheet

A load test is often a machine asking for the front page as fast as it can. Build one from the sheet instead. For the tool library's worst hour, a Saturday at ten, that means a handful of searches a second spread over the city as the members are, a request for every eight searches, and forty people asking for the *same* pressure washer inside one minute. The last item adds no load to speak of, and it is the only one that tests the awkward requirement.

Go down the quality lines and break something for each. Restore last night's backup on another machine and time it: that is the RTO, whatever the sheet says. Turn off the notification service for ten minutes and see whether the messages arrive afterwards, once each. Ask somebody who has never seen the system to delete an account. Write your prediction beside each before you start. The predictions that fail are the assumptions nobody had written down.

## Replacing a system nobody wrote down

The hardest sheet to write is for a system that already exists. A county's music service lends 22,000 sets of choir and orchestra parts, using a program written in 1998 by someone who has since retired. The request is: "The same, but new." Nobody can say what "the same" is.

Asking people yields about half of it, because they know what they do and not what the program does for them. The rest has to be taken from the machine.

**Watch what goes in and out.** Before reading any code, list everything that leaves the system: screens, printed slips, files, messages, and the report that lands in somebody's folder on the first of the month. For each, find a living person who uses it. The team found 31 outputs, and 12 of them had no reader. One of the 12 had been printed, stapled and filed every Friday for nine years.

**Turn things off gently.** For the outputs that nobody claimed, stop delivering and keep producing for a full cycle, which for this service means one school year. A line in place of the report says whom to ring. Two people rang. One of them was the county's auditor.

**Run both and compare.** The new program was fed the 9,000 loans of a past leap year and its decisions laid beside the old ones. They agreed on 8,712. The 288 differences were the most useful document of the project:

| Differences | Cause | Decision |
| --- | --- | --- |
| 180 | Fines rounded up in the old program, to the nearest penny in the new | Round up; the price list says so |
| 52 | The old program counted 29 February twice | A fault. Do not copy it; tell the people charged |
| 41 | Loans to two postcodes ran three weeks longer | See below |
| 15 | Unknown after two days of looking | Listed, with a name, and accepted |

The 41 had nothing in common until somebody put them on a map. Both postcodes were islands. The boat with the parcels ran every third week in winter, and in 1999 someone had added a line to the program without a comment. No one in the office had known that the rule existed. Every one of them, when told, said, "Oh, of course." Had the new system gone live without it, about 41 island choirs a year would have been fined for the timetable of a boat.

A difference is not automatically a mistake in the new program. Sort each into one of three heaps: a rule to keep, a fault to drop, or a question for a person. The proportions tell you how well you understood the old system, and you stop when the last heap is small enough to list by name.

**Move by group, with a way back.** The changeover went by kind of borrower: first the service's own orchestras, whose complaints arrive in the corridor, then schools, then choirs outside the county. During each step the old program still received every loan, so that going back meant opening the old screen in the morning. The way back was kept until the first yearly report from the new system had been accepted by the auditor. Then the old machine was switched off, and on that day the sheet was complete for the first time since 1998.

## Common mistakes

**Starting with technology.** "We'll use a message queue and a document database" in the first minute says you have a favourite answer and want a question to fit it. Each technology choice should point back to a line on the sheet.

**Asking everything, or asking and not using.** Twenty questions eat the clock; ask the five that change the design and state assumptions for the rest. And if you ask about the busiest day and never mention it again, the question was wasted.

**Forgetting the unhappy paths and the people behind the scenes.** Cancellations, refunds, double presses and deleted accounts are where the hard rules hide. Support staff, moderators and engineers on call are users too; a support agent who cannot look up an order turns a small bug into an angry customer.

**Treating every requirement as equally important.** If everything is critical, nothing is. "Correct bookings first, then availability, then speed" is a sentence that settles arguments later.

**Silent assumptions.** An assumption that is not said aloud cannot be corrected. "I'm assuming one country" takes two seconds and may save twenty minutes.

**Asking the question that shows how much you know.** "Do you need exactly-once delivery?" is a question for an engineer, and it gets a polite yes. "If the message came twice, what would go wrong?" can be answered by the person in front of you.

**Taking the first number.** The first number is usually the official one, the average, or last year's. "Was that a normal day?" takes two seconds to ask, and so does "Who counted that?"

**Hearing a solution as a requirement.** "We need an app", "we need a central database" and "we need a dashboard" are designs. Ask what would be different on the day after it was delivered. For the rescue team that turned an alert button into a list of names.

**Letting the sheet grow old in a drawer.** A sheet that nobody has changed for a year describes a system that no longer exists.

## A mock interview: lost property

Forty-five minutes, shortened, with most of the time where this chapter has put it. The comments say what the interviewer is weighing.

**Interviewer:** Design a lost property service for a railway.

**Candidate:** So that people get back what they left on a train. Before I draw anything, may I ask how it works today, say with an umbrella somebody left this morning?

**Interviewer:** A cleaner hands it in at the last station. Staff write it in a book. After a week it goes to a warehouse. The owner rings a number and somebody looks through the books.

**Candidate:** How many items, and how many come back to their owners?

**Interviewer:** 310 stations, 900 items a day. About 2,600 people a day report that they've lost something. Nine items in a hundred are returned.

**Candidate:** What would the company call a success?

**Interviewer:** You tell me.

**Candidate:** Then I'd say the share of items returned within a week, going from 9% to perhaps 30%. After a week the item moves to the warehouse and people have bought another umbrella. I'll use that unless you object.

> Four questions, and there is a measure of success. "You tell me" was answered with a number, a reason and an invitation to disagree.

**Candidate:** Size first, because I think it'll be small. 900 items a day, kept for, what, 90 days? That's 81,000 items. With three photographs of half a megabyte each, about 120 GB. Reports of losses, 2,600 a day, 234,000 in 90 days. Everything fits one ordinary database, with the photographs in object storage. So scale isn't the difficulty here.

**Interviewer:** What is?

**Candidate:** I'm not sure yet. Let me say the core actions and look for it. Staff register an item. The public search for theirs. And they claim it. For the search I'd have a page with photographs, filtered by date and line...

**Interviewer:** I'm on your page. I see a photograph of a nice black umbrella with a wooden handle. I'd like it. What do I do?

**Candidate:** You press "that's mine", and... ah. You describe the photograph to me, and I hand you somebody else's umbrella.

> The wrong turn. The candidate had reached for the usual catalogue. What counts is the next minute.

**Candidate:** Then the page can't exist in that form. Everything we show helps the wrong person as much as the right one. That's the awkward part: we have to find the owner without telling the public what we've got. I'd turn it round. The person who lost something describes it, and we compare that with what has been handed in. The only answer they see is "we may have something, please tell us more".

**Interviewer:** And "tell us more" is what?

**Candidate:** One or two questions about something we can see and haven't mentioned. For an umbrella, what the handle is made of. For a bag, one thing in it. Staff see the item and the answer side by side and decide. I'd have a person decide, not a program, because giving it to the wrong person can't be undone, and 900 a day over 310 stations is three each.

**Interviewer:** Two people both describe the black umbrella convincingly.

**Candidate:** Black umbrellas are going to do that. Some kinds of thing can't be proved. For those I'd ask when and on which train, since we know the train it was found on. If two claims are still equal, the item is held for three days and the first good claim gets it, with a record of who decided and why. For a wallet or a phone there's nearly always something that settles it. So the rule depends on the value, and I'd like the company to choose the line. Say £50. Whoever gets it, handing over is one change from "held" to "returned" in one database, so two counters can't both do it.

> The candidate noticed that the hard rule is a policy and gave it back to its owner, with a suggestion. The technical half took one sentence, which is all it needed.

**Interviewer:** Where is the umbrella while all this is going on?

**Candidate:** At the station where it was handed in. The end of the line, you said. And the owner lives... somewhere in the middle. I hadn't thought about that. How would they get it?

**Interviewer:** They won't travel two hours for an umbrella.

**Candidate:** Then returning things is a transport question as much as a search question. You run trains between all 310 stations. Can an item travel with the guard to a station the owner picks?

**Interviewer:** The guards' union would have views.

**Candidate:** So that's a constraint to settle before launch, and I'd write it at the top. If the answer's no, there's a parcel service and the owner pays, and I'd expect umbrellas to stay at 9% and phones to do much better. If it's yes, an item needs a location that changes, and "in transit" is where things will get lost for the second time.

> The most valuable question of the hour came from the interviewer, and the candidate took it in and saw what it moved. Compare it with "good point", followed by the previous sentence.

**Interviewer:** Quality targets?

**Candidate:** Staff are the busy ones, usually at the end of a shift. If registering an item takes three minutes, they won't. So: 90% of items registered within 60 seconds, on a phone, by someone wearing gloves. One photograph, a kind, a place, and everything else optional. Matching can happen in the background, within the hour. Availability of 99.5% is plenty. If it's down, they put a numbered tag on the item and enter it later.

**Interviewer:** And privacy?

**Candidate:** Wallets and phones say who the owner is, so staff should use that, and it shouldn't be typed in where anybody can search it. Photographs of the contents are seen only by the people deciding. Passports go to whoever issued them. The report of a loss contains a name and a telephone number, and is deleted with the item, at 90 days or a month after the return.

**Interviewer:** The marketing director wants passengers to photograph what they find and post it in the app.

**Candidate:** What moves on the sheet? Today "handed in" means we have it. A passenger's photograph means someone once saw it. It'd be a different state, "seen", with no promise attached. And it puts pictures of other people's things in public, which is the problem we've just designed away. I'd say not now. If they want help from passengers, a button that says "I've found something, where do I hand it in?" gets us the item instead of a picture.

> A new requirement was tested against the sheet and answered with an alternative that serves the wish behind it.

**Interviewer:** Two minutes. Sum up.

**Candidate:** We're building a way to get 30% of 900 items a day back to their owners within a week. Scale is small: one database and a store for pictures. The hard part is proving ownership without showing what we have, so the public describe and staff decide. The second hard part is moving things, and that depends on an agreement with the guards. We're not building a public catalogue, ever, or posts by passengers, for now. I've assumed 90 days, a £50 line and two questions at most. The one I'd check first is how many reports mention something only the owner could know, because if that's rare, the design doesn't work. I'd read two hundred of last month's.

> It ends with the assumption that could sink it and a cheap test. Little was drawn. Nobody would hesitate over this candidate.

### The same ten minutes, going wrong

**Interviewer:** Design a lost property service for a railway.

**Candidate:** Okay. How many users? What's the read and write ratio? Do we need strong consistency? What's the latency requirement?

**Interviewer:** What do you think it should be?

**Candidate:** Let's say 100 million users, 100 to 1 reads, 99.99% availability and p99 under 100 ms. So we'll need sharding. I'd put the items in a document database, partitioned by item, with a search cluster and a message queue...

**Interviewer:** Why a search cluster?

**Candidate:** For scale.

All four questions are good ones to have answers to. They were asked as a ritual, so the replies changed nothing. The candidate never found out that there are 900 items a day. It is not lost yet. Here is how to recover from that point, and interviewers do respect it: "Let me stop. I've designed for a number I made up. How many things are handed in on a normal day?"

### What to say in an interview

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

**You have two minutes for questions, not eight. Which do you ask?**
Four. Who uses it, and what is the one thing they must be able to do? What does the busiest hour look like, in numbers? What is the most expensive mistake it could make? What can we not change? The first gives the actions, the second the size, the third nearly always the awkward requirement, and the fourth saves me from a design that is ruled out. I would state everything else as an assumption.

**The interviewer says "a billion users" for a system that lends books in a school. What now?**
Say what I heard and what surprises me: "A billion would be a large part of all the schoolchildren on Earth. Do you mean one service for all schools, or did you want to see how the design changes at that size?" It may be a slip, a test of whether I notice, or a real wish to discuss scale. Any of the three is easier once it has been said aloud. I would then design for one school district and say what breaks on the way up.

**What do you do when everything is a must-have?**
Stop asking about importance and ask about consequences. "If this were missing on the first day, would you still open?" Most items fail that test at once. For those left over, I ask for an order by pairs: if only one of these two could be ready, which? People who cannot rate ten items from 1 to 10 can nearly always choose between two.

**How do you estimate load for a product that does not exist yet?**
From what people do now without it. Somebody is already lending tools, by telephone or not at all, and can be counted. Then I use a low, a likely and a high value for each input, see which input moves the answer most, and spend the effort there. If the design is the same from the low end to the high end, I stop. If not, I choose the design for the likely case whose way up to the high case is cheapest.

**p95 or p99: how do you choose?**
I ask who is in the tail. If slow requests are spread at random, p95 tells most of the story. But the slowest 2% are often the same people every time, the customers with the most data, who also pay the most. Then a p95 can look perfect while the best customer is waiting. I would look at the percentile for each customer. And I would check the volume, because a p99 needs several hundred measurements before it means anything.

**A customer wants the figures "in real time". How do you respond?**
"Who does something about them, and how quickly?" If a person looks at the dashboard each morning, an hour old is real time. If a machine opens a valve, it may be 50 milliseconds. The need is set by the fastest reaction to the figure, so there is no sense in delivering it much faster than anybody can act. The page should also say how old the figure is, which often satisfies the wish entirely.

**Does planned maintenance count as downtime?**
For the person who cannot use the system it does. In a contract it is commonly excluded, so read the contract. In my own targets I count it, unless it falls outside the hours that the target covers, because an excluded category grows. The better question is whether it needs a window at all, since most changes can be made one copy at a time.

**What is the difference between durability and RPO?**
Durability is about accepted data in ordinary life, when a disk fails or a machine dies, and good storage loses practically nothing then. RPO is about a disaster or a mistake that takes the main copy with it, such as a fire or somebody deleting the wrong table. Three synchronous copies give excellent durability and do nothing about the second, since a deletion is copied faithfully to all three. So I ask both: what survives a failed machine, and what survives us?

**How do you write a requirement for something subjective, such as "search results should be good"?**
Turn the judgement into a test that people perform. Collect 50 real searches, let two people who know the collection mark which results they would want to see, and require that for 45 of the 50 a wanted result is among the first three. Repeat it with each large change. The marks are opinions, but the comparison between last month and this month is not. Chapter 5 of Learning Systems, Measuring What Matters, goes much further.

**The lawyer and the product owner disagree. Whose requirement wins?**
Neither, until I know whether they are the same kind of statement. "The law requires this" is a gate and "the law might be read to require this" is a risk with a size. I ask the lawyer to say which, and what would satisfy it. Often there is a version both accept. If not, it goes to the person responsible for both, on one page, with my estimate of what each option costs. My job is to make sure that they choose, and know what they are choosing.

**What do you do about a requirement you think is harmful?**
Name the harm in concrete terms, to the person who can change it, with an alternative that serves the purpose behind it. "Runners findable by name" had a purpose that a shared link served as well. Most such requirements come from not having thought of the case. If it is unlawful, or somebody would plainly be hurt, I would not build it, and I would say so in writing.

**A new requirement arrives in week six of eight. What do you say?**
"Yes, and which of these goes?" I show the list for the release with the days beside each item, and the new one with its own days. What I would not do is add it silently and let the testing shrink, because then the decision has been made and nobody knows. If it is truly a condition for opening, such as something the law demands, the date is what moves.

**When is the sheet finished?**
When none of the open questions would change what I draw. That is a test I can apply: for each open question, name the two designs it decides between. If I cannot, it can wait. Another sign is that two engineers who read the sheet separately draw much the same boxes. It is never finished in the sense that it stops changing.

## Exercises

1. Write five questions for "design a service that sends birthday reminders". Which answer would change the design most?
2. Take an app you use every day and guess its most awkward requirement.
3. Rewrite as testable requirements: "the checkout should be quick", "messages must never be lost", "the dashboard is real-time".
4. A service needs a database at 99.95%, a cache at 99.9% that it cannot work without, and a login service at 99.9%. What availability can it promise at best, and how many minutes a month is that?
5. A team has a 99.5% monthly target counted by requests and expects 4 million requests this month. By the 15th, 14,000 have failed. Should they ship a risky change on the 16th?
6. An island airfield has 12 parking stands and wants visiting pilots to reserve one online. Write down the first four questions you would ask, and say what you expect the awkward requirement to be.
7. A design that assumes one currency takes 8 days. If a second currency turns out to be needed, the total becomes 30. A design for several takes 14 either way. You think the chance of a second currency is 25%. What do you build without asking, and what is it worth to ask? At what chance does your answer change?
8. A service promises p99 within 2 seconds. In 500 measurements, 4 took longer than 2 seconds. A colleague says the target is met, since 99.2% were quick enough. Do you agree?
9. For each target, write down a way of meeting it that nobody wanted, and a second line that would expose it: (a) "95% of support tickets are closed within two days", (b) "the import finishes by 06:00", (c) "the page shows its first content within one second".
10. A service receives 1,200 requests a minute from 08:00 to 20:00 and 60 a minute at night. In one 30-day month it was fully down for 90 minutes at 02:00, and half of all requests failed for 10 minutes at noon. Work out the availability by minutes, counting a half-broken minute as half, and by requests. Which would you put in the contract of an office supplier?
11. Backups run every six hours and take 45 minutes. What is the worst loss if one of them has failed unnoticed? What should the alarm be?
12. Dana rings to ask why her pay for one week has changed. Write a function that lists, for a `PayBook`, every shift whose earnings differ between two days of belief, with both amounts.
13. A society of botanists runs a public map of wild plants. Volunteers want every sighting shown at once, because it is their reward. The conservation officer wants the places of nine rare orchids kept secret, because collectors dig them up. Write both needs as tests, name the gate, and find an arrangement that satisfies both.
14. Your target is 99.5% over 30 days. Using the burn rates 14.4, 6 and 1, what share of failing requests sets off each alarm? If everything fails, how long until the first one sounds?

### Answers

**1.** How many people, and how many reminders a day? Through which channels: email, text message, app notification? Must a reminder arrive at a set local time, such as 9:00 in each person's time zone? Can people set reminders about others? What happens when one fails to send?

The question about timing changes the design most. "Send at 9:00 local time" bunches the work into a few minutes in each time zone: a service with 10 million reminders a day might have a million due in the same minute in its largest zone. That calls for a schedule split by time zone and a queue of sending work, as in Chapter 5, Work That Can Wait. If reminders may go out any time of day, the same volume is a gentle trickle. The channel comes second, because text messages cost money each and their providers limit how fast you may send.

**2.** For a food delivery app, it is matching couriers to orders while both move: the best courier changes minute by minute, and a poor match leaves food cold. For a train ticket app, it is the last seats on a popular train. A good answer also says why an ordinary design fails at it, and which question would have revealed it.

**3.** "95% of checkouts complete within 2 seconds, from pressing Pay to seeing the confirmation." "A message acknowledged to its sender survives the loss of any one data centre." "Figures on the dashboard are at most 10 seconds old, and the dashboard shows their age."

**4.** In series, $0.9995 \times 0.999 \times 0.999 \approx 0.9975$, or 99.75%. Over a 30-day month that allows $(1 - 0.9975) \times 43{,}200 \approx 108$ minutes. The service cannot honestly promise 99.9% unless it stops needing one of those parts for every request, for example by reading from the database when the cache is down.

**5.** The budget is $0.005 \times 4{,}000{,}000 = 20{,}000$ failures. They have used 70% of it in half the month and have 6,000 left. A risky change that might fail a few thousand requests could use up the rest. The sensible answer is to wait, or to release the change to a small share of users first and watch the failure count.

**6.** How many aircraft come on the busiest day, and was that a normal summer? Are the stands alike, or do some take only small aircraft? What happens when the weather keeps a pilot on the ground, here or elsewhere? Who decides today, and how? The awkward requirement is probably neither booking nor numbers but *departure*. A stand is free only when somebody leaves it, and fog can keep twelve aircraft where they are while twelve more have reservations. So a reservation cannot be a promise of a particular stand at a particular hour. It has to say what happens on the bad day: a call to the pilot before take-off, an overflow area on the grass, and somebody in the tower with the right to overrule the system.

**7.** Without asking, the first design costs $0.75 \times 8 + 0.25 \times 30 = 13.5$ days on average, a little less than 14, so you would build for one currency. With a true answer the average is $0.75 \times 8 + 0.25 \times 14 = 9.5$. Asking is worth 4 days. The two designs tie when $8 + 22p = 14$, at $p \approx 27\%$. You are almost exactly on the line, which is where a question is worth most.

**8.** Not yet. `percentile_ranks(500, 99)` gives `(490, 500)`: the true p99 lies between the 490th and the 500th of the sorted times. Four slow ones means that numbers 497 to 500 are above 2 seconds, so the upper edge of that range is above the limit and the lower edge below it. The honest verdict is "too early to tell", and if slow ones go on appearing at 8 in 1,000, so close to the limit of 10, it takes about ten thousand measurements to settle.

**9.** (a) Close every ticket after a day and a half with "please open a new one if it persists". Second line: at most 5% of customers open another ticket on the same subject within 14 days. (b) Finish at 05:50 by skipping the records that cause trouble. Second line: the number of records imported and skipped adds up to the number received, and skipped ones are listed for a person. (c) Show a grey frame at once and the figures after six seconds. Second line: 90% of visitors can *use* the page, meaning press its main button and get a result, within 3 seconds.

**10.** By minutes: $90 + 0.5 \times 10 = 95$ of 43,200 are lost, so 99.78%. By requests: a day has $1{,}200 \times 720 + 60 \times 720 = 907{,}200$, a month 27.2 million. Lost are $90 \times 60 + 10 \times 600 = 11{,}400$, or 0.042%, which leaves 99.96%. The office supplier's customers order during the day. I would promise a share of requests between 08:00 and 20:00, where the night counts for nothing and the ten minutes at noon show up properly.

**11.** `worst_loss(6, 0.75, failed_in_a_row=1)` is 12.75 hours. An alarm on "a backup failed" is not enough, because it stays silent when the job does not start at all. Alarm on age instead: when the newest *complete and readable* backup describes a moment more than 7 hours ago, tell somebody. And restore one every month, since a backup that has never been restored is an assumption.

**12.** The records already hold the answer. Ask for the belief of each day, and compare.

```python
def what_changed(book, person, earlier, later):
    """{shift: (pence believed on day `earlier`, pence believed on day `later`)} for the shifts that differ."""
    def believed(day):
        latest = {}
        for when, who, shift, minutes, rate in sorted(book.records, key=lambda record: record[0]):
            if who == person and when <= day:
                latest[shift] = (minutes * rate + 30) // 60
        return latest

    before, after = believed(earlier), believed(later)
    return {shift: (before.get(shift, 0), after.get(shift, 0))
            for shift in sorted(before.keys() | after.keys()) if before.get(shift, 0) != after.get(shift, 0)}
```

For Dana, between the 14th and the 21st, it returns one line, her Saturday, with 12,400 and 15,698. To say *why* as well, store who recorded each entry and a short reason. That is a new line on the sheet, and the supervisors will need to be asked whether they are willing to type one.

**13.** *A volunteer who records any plant sees it on her own map within a minute, with her name.* *A person who is not one of six named officers cannot learn the place of a listed orchid to within 10 km, from the map, the search, the photograph or the download.* The second is the gate, since a plant dug up cannot be put back. The conflict disappears when you divide by person and by precision: the finder sees her own sighting exactly, the officers see all of them, and the public sees that the orchid grows "in this 10 km square". The words "the photograph" matter, because a phone may write its position into the picture file. So does the list itself. If the map says "place withheld" for a species, a reader still learns that it exists there, and the officer should be asked whether even that is too much.

**14.** The budget is 0.5%, so the alarms sound at 7.2%, 3% and 0.5% of requests failing, over their windows. If everything fails, the average over the last hour reaches 7.2% after $0.072 \times 60 \approx 4.3$ minutes, so in the fifth minute. That is slower than for 99.9%, and rightly so: the budget is 216 minutes instead of 43, and in both cases about 2% of it has been used when the alarm sounds.

## Summary

A design is only as good as the question it answers. Ask what decides between two designs, and ask people about last Tuesday, with the paper on the table. An answer that could not change your mind is not worth the time.

Turn every adjective into a number with a percentile, a limit and a place where it is measured. Check that you have enough measurements to know. Say who is counted and over what hours, because the same month can be 99.7% good or have one spoiled morning in 29. Know what each nine allows, and what it costs in money and in sleep. Parts in a row multiply their weaknesses, and copies help only until shared faults are all that is left.

Look hard for the one or two awkward requirements. They are rarely about size. In this chapter they were silence, a broken line, a past that changes, and a refusal that says too much. If there are none, say so and keep the design small, even as small as a spreadsheet.

Write it all on one screen, including what you will not build and what you assumed. When people disagree, get the story behind each demand, separate the gates from the wishes, and look for a way to divide the problem before you choose a winner. Check the assumption that swings the answer most before any of the others.

Then keep the sheet alive. Record the reason for every decision, so that a change can be traced to what rests on it. Measure where the person stands. Let alarms follow the budget. And when something goes wrong while everything works as specified, read the sentence again: the fault is probably in there.
