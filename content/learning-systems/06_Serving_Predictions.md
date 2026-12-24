# 06. Serving Predictions

A trained model is a file. Turning it into something useful means getting the right facts to it, quickly, and doing something sensible when that fails.

This chapter follows one prediction service from the decision about when to compute answers, through the stages that narrow millions of items to a dozen, the budget of milliseconds and where it goes, caches, fallbacks and capacity, to the careful steps of going live and the log that feeds the next model. Chapter 3 made sure the features mean the same thing in training and serving; this chapter makes sure they arrive on time.

## A running example

A city library service has 38 branches, 600,000 members and 2.4 million items. When a member opens its app, the home screen shows a shelf called "For you": twelve books that are on the shelves of the member's branch right now. In the form from Chapter 1:

> When a member opens the app, we predict which books at their branch they are most likely to borrow, so that the home screen shows twelve worth walking over for.

On a typical day about 90,000 members open the app, 15% of the total; on Saturday mornings the peak reaches 120 opens a second. The shelf must be ready within 200 milliseconds for 99 requests in 100, measured at the server, or the app shows something simpler. All these figures are illustrative.

## When is the answer needed?

| Way of working | Suits | Watch out for |
| --- | --- | --- |
| Work everything out overnight | A weekly email, a list of leads | Stale answers, and new users with none |
| Work it out on request | Fraud checks, search | Every millisecond counts |
| Mix the two | A home page | Two paths to maintain |

Overnight work is simpler and cheaper. Use it whenever yesterday's answer is still a good one.

For the library, yesterday's answer is only partly good. Suppose scoring one member's candidates takes 35 milliseconds of processor time. A nightly run for all 600,000 members costs $600{,}000 \times 0.035 = 21{,}000$ processor-seconds, about 5.8 hours, which is cheap, and any failure has hours to be fixed before morning. But 85% of those shelves are never seen, because most members do not open the app that day. Worse, a nightly shelf cannot know that a book was borrowed at 10:00, that the member returned three books at 11:00, or that someone joined at noon. A shelf of books that are no longer on the shelf is worse than no shelf.

Working everything out on request costs only $90{,}000 \times 0.035 = 3{,}150$ processor-seconds a day, but every one of them must happen within the budget, at the peak, every time.

The library mixes the two. Each night, for the 200,000 members active in the last 90 days, a batch job finds and scores candidates, the slow part, and stores a few hundred per member. When the app opens, the service filters those by what is on the shelves now and what the member has borrowed since, adjusts the scores with today's facts, and applies the rules. New and inactive members get the shelf of the most borrowed books at their branch this week, refreshed every hour. The hard parts run in the batch, where time is plentiful; only the cheap, fresh parts run on request.

### Publishing the nightly batch

The batch half fails differently from the online half. It rarely fails loudly; it finishes on time and writes something wrong. A table of loans that loaded only partly, a feature filled with zeros after a change upstream, or a model file from the wrong run all produce a full set of shelves that look normal to every server chart.

So the job never writes over the live shelves. It writes tonight's into a new table, checks them against last night's, and only then moves a pointer: a single setting that says which table the service reads. Readers see either the old shelves or the new, never a half-written mix, and going back means moving the pointer again. Keep a week of old tables for that purpose.

### Python
```python
def batch_problems(new, old, max_change=0.1, max_empty=0.02):
    """Reasons not to publish tonight's shelves in place of last night's.

    `new` and `old` map each member to a list of (book, score), best first.
    An empty list means tonight's batch may replace last night's.
    """
    if not new:
        return ["no shelves at all"]
    problems = []
    if old and abs(len(new) - len(old)) > max_change * len(old):
        problems.append(f"members: {len(old)} last night, {len(new)} tonight")
    empty = sum(1 for shelf in new.values() if not shelf) / len(new)
    if empty > max_empty:
        problems.append(f"{empty:.1%} of members have an empty shelf")

    def mean_top(shelves):
        tops = [shelf[0][1] for shelf in shelves.values() if shelf]
        return sum(tops) / len(tops) if tops else 0.0

    before, after = mean_top(old), mean_top(new)
    if old and abs(after - before) > max_change * before:
        problems.append(f"average top score moved from {before:.2f} to {after:.2f}")
    return problems
```

`batch_problems` compares the two nights on three things that should barely change: how many members have a shelf, how many shelves are empty, and the average score of each member's first book. Tonight's batch replaces last night's only if the list it returns is empty. Suppose last night produced shelves for 200,000 members with an average top score of 0.31. If tonight's loans table arrived half-loaded and only 151,000 members get a shelf, the check reports the drop and the pointer stays where it is. Members see shelves a day older, which is far better than 49,000 of them falling back to the popular shelf without anyone noticing. If a feature arrives filled with zeros and the average top score falls to 0.17, that is caught too.

The 10% limit is a starting point, to be tuned on a few months of history so that it rarely fires on ordinary nights. Holidays and the week a new model ships move these numbers for good reasons; when the check fires, someone looks, and either fixes the batch or publishes it by hand with a note. Also record the age of the shelves being served, and alert when it passes about 36 hours: a batch blocked for two nights is a problem even if every shelf in it is sound.

## Narrow it down in stages

You cannot run a heavy model over 10 million items for each visit. Use a funnel:

1. **Find** a few hundred candidates with something cheap, such as nearest neighbours of an embedding, recent items or popular ones.
2. **Rank** those with the careful model.
3. **Adjust** the final list with rules: remove what has been seen, mix the sources, respect stock.

The first stage only has to avoid missing good items. The second has to put them in order. Measure them separately, because no ranking can rescue an item that was never found.

![A funnel in three stages. Five candidate sources feed about 600 candidates out of 2.4 million items. A ranking model orders them. Rules remove borrowed and unavailable books and limit each author to two, leaving 12 on the shelf.](06-funnel.svg)
<p align="center">Figure 1: The library's funnel. Each stage is cheaper per item than the next, and sees far more items.</p>

The library's candidate sources each answer a simple question. *Borrowed together*: what did other members borrow alongside this member's recent books? *Same author or series*: what comes next? *Neighbours*: which books have embeddings close to the member's, compared by the dot product that Chapter 4 described? *New at your branch*, and *popular at your branch this week*. Each returns 100 to 200 books; after removing duplicates, about 600 remain.

### Python
```python
def recommend(member, sources, score, k=12, per_author=2):
    """Gather candidates from every source, rank them with `score`, then apply the
    rules: nothing already borrowed, only books on the shelf, at most per_author each."""
    candidates = {}
    for source in sources:
        for book in source(member):
            candidates.setdefault(book["id"], book)
    ranked = sorted(candidates.values(), key=lambda book: score(member, book), reverse=True)
    shelf, by_author = [], {}
    for book in ranked:
        if book["id"] in member["borrowed"] or not book["available"]:
            continue
        if by_author.get(book["author"], 0) >= per_author:
            continue
        shelf.append(book["id"])
        by_author[book["author"]] = by_author.get(book["author"], 0) + 1
        if len(shelf) == k:
            break
    return shelf


def candidate_recall(candidate_ids, later_borrowed):
    """Share of the books a member went on to borrow that the first stage had found."""
    if not later_borrowed:
        return None
    return len(set(candidate_ids) & set(later_borrowed)) / len(set(later_borrowed))
```

`recommend` keeps the first copy of each book, so a book found by two sources is ranked once. Ranking uses whatever `score` it is given, which in the library is a boosted-tree model like Chapter 4's, trained on what members borrowed after seeing a shelf. The rules come last, and they are kept out of the model on purpose: availability changes by the minute and must be exact, and a rule such as "at most two books by one author" is a choice the library makes, not something to learn.

Trace it with six books. One source returns A1, A2 and B1; another returns A3, C1, A1 and D1. Books A1 to A3 are by the same author, B1 is out on loan, and the member has already borrowed C1. With scores of 0.95 for B1, 0.9, 0.8 and 0.7 for A1 to A3, 0.6 for C1 and 0.5 for D1, and a shelf of three:

| Rank | Book | Score | Decision |
| --- | --- | --- | --- |
| 1 | B1 | 0.95 | Skipped: out on loan |
| 2 | A1 | 0.90 | Shelf |
| 3 | A2 | 0.80 | Shelf; the author now has two |
| 4 | A3 | 0.70 | Skipped: third book by the same author |
| 5 | C1 | 0.60 | Skipped: already borrowed |
| 6 | D1 | 0.50 | Shelf, which is now full |

The best-scored book never appears, because it is not there to borrow. If rules remove most of the top of the ranking, the shelf ends up made of leftovers, which is a sign that the first stage should filter earlier, for example by finding candidates only among books at the member's branch.

`candidate_recall` measures the first stage on its own: of the books a member borrowed in the following week, what share was among the candidates? If it is 62%, then 38% of what members wanted was invisible to the ranker, and no ranking work can recover it. Raise it by adding a source or widening one; watch the ranker separately with the measures of Chapter 5, such as NDCG at 12.

## Where the time goes

It is often not the model. Fetching features from several places can take longer than the prediction. Fetch them in parallel, keep the popular ones in memory, and set a limit after which you go on without the missing ones.

A budget makes this concrete. The library's 200 milliseconds, at the server, might be spent like this:

| Step | Milliseconds |
| --- | --- |
| Receive the request, check who it is | 10 |
| Fetch features from four stores, in parallel | 40 |
| Read last night's candidates and filter them | 20 |
| Score about 600 candidates | 35 |
| Apply the rules and build the reply | 10 |
| Left as a margin | 85 |

A budget is a promise about the slow requests, not the typical ones, so it is written as a *percentile*: the time within which a given share of requests finish. The 99th percentile, *p99*, is the time that 99 requests in 100 beat.

### Python
```python
import math


def percentile(values, p):
    """The smallest value with at least p percent of the values at or below it."""
    ordered = sorted(values)
    rank = max(1, math.ceil(p / 100 * len(ordered)))
    return ordered[rank - 1]


def chance_some_slow(slow_share, calls):
    """Chance that at least one of `calls` independent calls is slow."""
    return 1 - (1 - slow_share) ** calls
```

Take twenty measured requests, in milliseconds: 38, 41, 42, 44, 45, 46, 47, 48, 50, 51, 52, 53, 55, 57, 60, 64, 70, 85, 140 and 410. The median, p50, is 51. The p95 is 140 and the p99 is 410. The mean is 74.9, which describes no request at all: it is pulled up by one slow call and still hides how slow that call was. A member who opens the app twenty times a month will meet the p95 about once, so the tail is not rare for people, only for requests.

The tail gets worse with *fan-out*, when one request waits for several calls. If each feature store is slow on 1% of calls, independently, the chance that a request meets at least one slow call is:

| Calls per request | 1 | 5 | 20 | 50 |
| --- | --- | --- | --- | --- |
| Chance at least one is slow | 1.0% | 4.9% | 18.2% | 39.5% |

A store's p99 becomes the request's p95 with five calls, and its median with seventy. So every call a request waits for must have a deadline, and the fewer calls the better. Fetching in parallel makes the request as slow as the slowest call instead of the sum of all of them, as Figure 2 shows. A *hedged* request goes further: if a call has not answered by its usual p95, send a second copy to another replica and take whichever answers first, which trims the tail for a few percent more load.

![Two timelines of one request against a budget of 200 milliseconds. In the first, four feature fetches run one after another and the request overruns. In the second, they run side by side with a 40-millisecond deadline; one slow store is cut off and its default used, and the request finishes well inside the budget.](06-request-timeline.svg)
<p align="center">Figure 2: Fetching one after another adds the delays; fetching side by side with a deadline caps them.</p>

## Fetching features with a deadline

### Python
```python
from concurrent.futures import ThreadPoolExecutor, wait


def fetch_all(fetchers, defaults, timeout):
    """Run every fetcher at once and wait at most `timeout` seconds.

    Returns (features, missing). A fetcher that is late or fails gets its default,
    the same default that training used, and its name goes in `missing`.
    """
    pool = ThreadPoolExecutor(max_workers=max(1, len(fetchers)))
    futures = {name: pool.submit(fetch) for name, fetch in fetchers.items()}
    done, _ = wait(futures.values(), timeout=timeout)
    pool.shutdown(wait=False, cancel_futures=True)
    features, missing = {}, []
    for name, future in futures.items():
        if future in done and future.exception() is None:
            features[name] = future.result()
        else:
            features[name] = defaults[name]
            missing.append(name)
    return features, sorted(missing)
```

`fetch_all` starts every fetch at once, waits until all have finished or the timeout passes, and then fills the gaps. A fetch that is late or raises an error gets its default, and its name is returned in `missing`. The defaults matter more than they look. They must be exactly the values training used for missing data, because a model trained with "no history" coded as an empty list and served with `None` meets a value it has never seen, which is the training-serving skew of Chapter 3 in its purest form.

Log `missing` with every request. A feature that is missing on 0.1% of requests is a nuisance; one that is missing on 30% has silently turned the model into a different model, and an alert on each feature's missing rate is the cheapest monitor you will ever build. Two details of the listing are simplifications. A real service keeps one pool of threads for all requests rather than one per request. And a late fetch keeps running after the request has moved on, so a store that slows down receives ever more abandoned work; limit how many calls may wait on each store at once, so that one slow store cannot use up every thread.

## Keep the popular facts close

A cache keeps recent answers in memory so that the next request does not fetch them again. Each kind of fact has its own useful life.

### Python
```python
import time
from collections import OrderedDict


class TTLCache:
    """Keep at most `size` values, each for `ttl` seconds, dropping the least recently used."""

    def __init__(self, size, ttl, clock=time.monotonic):
        self.size, self.ttl, self.clock = size, ttl, clock
        self.items = OrderedDict()
        self.hits = self.misses = 0

    def get(self, key, load):
        now = self.clock()
        if key in self.items:
            value, stored_at = self.items[key]
            if now - stored_at < self.ttl:
                self.items.move_to_end(key)
                self.hits += 1
                return value
            del self.items[key]
        self.misses += 1
        value = load(key)
        self.items[key] = (value, now)
        if len(self.items) > self.size:
            self.items.popitem(last=False)
        return value
```

`TTLCache` stores each value with the time it was loaded. A value older than `ttl` seconds counts as missing and is loaded again. When the cache is full, it drops the *least recently used* value: `move_to_end` marks a value as just used, and `popitem(last=False)` removes the one at the front. The clock is a parameter so that tests can control time.

| Fact | Changes | Sensible lifetime |
| --- | --- | --- |
| A book's author, series and embedding | Rarely | A day, or until the next model |
| A member's recent loans | When they borrow | Minutes, or clear on each loan |
| Whether a copy is on the shelf | Every few minutes | Seconds, or do not cache |
| The branch's popular shelf | Hourly | An hour |

Caches improve the average far more than the tail. If 80% of lookups hit the cache in 1 millisecond and 20% miss and take 20, the average is $0.8 \times 1 + 0.2 \times 20 = 4.8$ milliseconds, a fourfold gain. But with 20% misses, the p95 is still a miss, 20 milliseconds. And after a new release starts with an empty cache, every lookup misses at once; warm the cache before sending traffic, or let traffic in gradually.

## What if it fails?

Decide in advance. If the model does not answer in 50 milliseconds, show the most popular items. If a feature is missing, use the same default as in training. A plain answer on time is better than a perfect one that never arrives.

The library's shelf has a ladder of answers, each cheaper and less personal than the one before: the live ranking; the member's shelf from last night's batch, filtered by availability; the most borrowed books at the branch this week; and finally a list chosen by staff, shipped inside the app, which needs no server at all.

### Python
```python
def serve(steps, last_resort, budget, clock=time.monotonic):
    """Try each (name, step) in turn until one answers within the budget, in seconds.

    A step is called with the seconds left and returns an answer, or None, or raises.
    A late answer is thrown away. If nothing answers in time, return the last
    resort, which must need no work at all.
    """
    start = clock()
    for name, step in steps:
        left = budget - (clock() - start)
        if left <= 0:
            break
        try:
            answer = step(left)
        except Exception:
            continue
        if answer is not None and clock() - start <= budget:
            return name, answer
    return "last resort", last_resort
```

`serve` gives each step the time that is left, so a step can pass it on as its own timeout, for example to `fetch_all`. A step that raises, returns `None` or answers after the budget has run out is passed over. The last resort is a value, not a step, because it must never fail. The listing cannot interrupt a step that ignores its time limit, which is why each step must respect `left`.

Suppose the live ranking takes 150 milliseconds and then fails because the ranking server has run out of memory. `serve` moves on with 50 milliseconds left, and last night's shelf, read from a store in 8 milliseconds, is shown. If the batch shelf store is down too, the branch's popular shelf, cached in memory, answers in under a millisecond. The member sees a reasonable shelf every time, and the log records which step answered.

| Failure | How you notice | What the service does |
| --- | --- | --- |
| Ranking server slow or down | p99 latency; error rate; fallback share | Batch shelf, then popular shelf |
| One feature store slow | That feature's missing rate | Training default; model still runs |
| Last night's batch failed | Age of the newest batch | Serve the previous night's, up to a limit |
| A bad model version | Rising fallback share; falling loans per shelf | Switch back to the previous version |
| Availability data stale | Age of the latest stock update | Hide availability-sensitive shelves |

Watch the share of requests answered by each step. A service that quietly answers 30% of requests from the popular shelf looks healthy on every latency chart while showing nearly a third fewer personal shelves than planned.

## Capacity and cost

### Python
```python
def servers_needed(peak_per_second, cpu_ms, cores_per_server, busy=0.6, spare=1):
    """Servers for the peak with each core busy at most `busy` of the time, plus spares."""
    cores = peak_per_second * cpu_ms / 1000 / busy
    return math.ceil(cores / cores_per_server) + spare
```

At the Saturday peak of 120 requests a second, with 35 milliseconds of processor time each, the service keeps $120 \times 0.035 = 4.2$ cores busy. Planning for each core to be busy only 60% of the time gives 7 cores, which is one 8-core server, plus one spare in case a server fails: `servers_needed(120, 35, 8)` returns 2.

The 60% is not caution for its own sake. When requests arrive at random, they sometimes arrive together and must wait for each other. In the simplest queueing model, the average time a request spends in the system is its working time divided by $1 - \rho$, where $\rho$ is the share of time the server is busy:

| Busy share $\rho$ | 50% | 60% | 80% | 90% | 95% |
| --- | --- | --- | --- | --- | --- |
| Time, as a multiple of working time | 2 | 2.5 | 5 | 10 | 20 |

At 90% busy, a 35-millisecond request takes 350 on average, and the tail is far worse. Waiting time explodes as a server approaches full, so leave room.

Two changes show how capacity follows the design. A reading challenge that doubles the peak to 240 a second needs 3 servers. A heavier model that takes 120 milliseconds instead of 35 needs 4 at the normal peak. The cost of serving is roughly the servers times the hours: at an illustrative 0.40 a server-hour, two servers cost 19.20 a day, about 0.21 per 1,000 shelves. That number is worth knowing before anyone proposes a model ten times larger. Cheaper models come from scoring fewer candidates, smaller trees, or *distillation*, training a small model to imitate a large one.

Large neural models are usually served on graphics processors, which are fast only when given many inputs at once. A server can then gather requests for a few milliseconds and score them together, which is called *batching requests*. Suppose, illustratively, that one graphics card scores one request's candidates in 4 milliseconds, or 32 requests' candidates in 12. Waiting up to 5 milliseconds to fill a batch adds at most 5 milliseconds to each request, but raises throughput from 250 to about 2,700 requests a second. The waiting limit trades latency for cost, and it belongs in the budget like every other step.

## Packaging a model

What ships is more than the model file. A deployable package holds the model, the list of features it expects with their types and defaults, any calibration map from Chapter 5, a version number, and the record of the run that trained it, from Chapter 4. When the service loads a package, it should check that it can supply every expected feature with the right type, and refuse to start otherwise; a mismatch caught at start-up costs a minute, while one caught by members costs a week of poor shelves. Keep the previous version loaded beside the new one, so that switching back is a change of setting, not a new release.

## Going live in steps

1. **Shadow.** The new model gets real traffic and its answers are only recorded. This finds crashes, slow calls and features that differ from training.
2. **Small share.** Send it 1% of users and watch closely.
3. **Experiment.** Compare it properly with the old one.
4. **Everyone,** with the old model ready to return at the flip of a switch.

![Four stages from left to right. Shadow: everyone sees the old shelf while the new model's answers are logged. Small share: 1% see the new shelf. Experiment: half and half. Everyone: 100%, with a switch back to the old model.](06-rollout.svg)
<p align="center">Figure 3: Going live in steps. Each stage has its own question, and a way back.</p>

| Stage | Question | Watch | Move on when |
| --- | --- | --- | --- |
| Shadow | Does it run correctly on real traffic? | Errors, latency, missing features, scores compared with the old model's | A week without surprises |
| 1% | Does it hurt anyone? | Fallback share, complaints, loans per shelf | A few days with guards steady |
| Experiment | Is it better? | The main measure and guards, as in Chapter 5 | The planned end |
| Everyone | Does it stay better? | Everything above, and drift, as in Chapter 7 | Never stop watching |

In shadow mode the new model runs beside the old one and only its answers are logged. Compare the two shelves for the same requests.

### Python
```python
def overlap_at_k(first, second, k):
    """Share of the top k items that two lists have in common."""
    return len(set(first[:k]) & set(second[:k])) / k
```

If the old and new shelves share 7 of their 12 books, the overlap is 0.58. That is neither good nor bad: a new model is supposed to change something. What shadow mode can judge is everything else: whether the new model crashes, how its latency and missing-feature rates compare, and whether its scores look like the scores it produced offline. A shadow model whose scores are all lower than in testing is almost always reading a feature differently.

A stable way of choosing who is in the small share matters, so that a person does not switch between models at every visit.

### Python
```python
import hashlib

def in_rollout(user_id, experiment, percent):
    """The same user always gets the same answer for one experiment."""
    digest = hashlib.sha256(f"{experiment}:{user_id}".encode()).digest()
    return int.from_bytes(digest[:8], "big") % 10_000 < percent * 100
```

Including the experiment's name keeps experiments independent. Without it, the same unlucky 1% would test everything. Raising the percentage only adds people, so nobody loses a feature they had.

The hash turns each member and experiment into a *bucket* from 0 to 9,999, and a member is in the rollout when their bucket is below the percentage times 100. This is the same idea that Chapter 2 used to split sellers into training and test.

| Member | Bucket for "shelf-v2" | In at 1% | In at 10% | In at 50% | Bucket for "new-search" |
| --- | --- | --- | --- | --- | --- |
| m-1084 | 36 | Yes | Yes | Yes | 144 |
| m-1041 | 507 | No | Yes | Yes | 8,380 |
| m-1001 | 2,492 | No | No | Yes | 800 |
| m-1002 | 5,858 | No | No | No | 7,266 |

Member m-1084 is among the first 1% for the new shelf, yet only joins the new search at 2%, because the two experiments hash differently. Rolling back is setting the percentage to 0, which should be a setting that takes effect in seconds, not a new release. Practise it before you need it.

## Save what you served

Log the features, the model version, the score and what the user was shown. You will need it to find out what went wrong, and it becomes the training data for the next version.

| Field | Example | Why |
| --- | --- | --- |
| Request id and time | `r-7f3a…`, 10:04:12 | To join outcomes later |
| Member, as a pseudonym | `c41e…` | To group requests without storing who it is, as in Chapter 2 |
| Branch | Leith | Availability and popularity depend on it |
| Model version and step used | shelf-v2, live ranking | To compare versions and count fallbacks |
| Feature values and missing names | 23 values; `history` missing | To rebuild what the model saw, and catch skew |
| Books shown, in order, with scores | 12 ids and scores | Position matters, and the next model learns from it |
| Latency | 84 ms | To watch the tail |

The outcome, whether the member borrowed a shelf book within a week, is joined later by request id. Record the position of each book too, because books in the first two places are seen far more often than those at the end, and a model trained without positions learns that whatever the old model put first was popular. Log every shelf shown, but only a sample of the full candidate lists, which are fifty times larger. Keep the log only as long as the next few trainings need it, and delete a member's entries when they leave.

## Common mistakes

**Computing everything on request.** If yesterday's answer is good enough, a nightly batch is simpler, cheaper and easier to repair.

**Ranking without measuring the first stage.** A ranker cannot show what candidates never contained.

**Quoting average latency.** Budgets are promises about the tail; report p95 and p99.

**Waiting for every feature.** Without a deadline, the slowest store sets the speed of every request.

**Serving defaults that differ from training.** A missing value must look the same in both.

**Overwriting last night's results.** Write tonight's batch to a new table, check it, then switch a pointer.

**A fallback nobody watches.** Count how often each step answers.

**A rollback that needs a release.** It should be a setting, practised in advance.

## In an interview

Start with when the answer is needed and how fresh it must be, because that decides batch, online or both. Then draw the funnel with rough numbers at each stage, give the latency budget as a percentile and split it between the steps, and say what happens when each part fails. Finish with how the model goes live and what is logged.

**"Why not score all 2.4 million books for every request?"** At even 0.05 milliseconds each, that is two minutes of processor time per request. A cheap first stage finds a few hundred candidates in milliseconds, and the careful model scores only those. I would measure the first stage's recall separately, because it limits everything after it.

**"Your p99 latency doubled after adding one feature. Why?"** The new feature probably comes from another store, adding a call to the fan-out, or from a slow one. I would check that fetches run in parallel with a deadline, look at that store's own p99, and consider caching the feature or computing it in the nightly batch.

**"How do you know the new model is safe to send to everyone?"** Shadow it first, to find crashes, slow calls and skewed features without affecting anyone. Then a small, stable share of users, watching guards and the fallback rate, then a proper experiment, with rollback as a setting throughout.

**"How many servers do you need?"** Peak requests per second times processor time per request gives busy cores. Divide by a target busy share, around 60%, because queueing delays explode near full, and add a spare. For 120 a second at 35 milliseconds, that is 7 cores, so two 8-core servers including the spare.

**"What does a new member see?"** They have no history, so the personal sources return nothing. Serve the popular shelf for their branch, perhaps narrowed by interests they chose when joining, and switch to the personal shelf once they have borrowed a few books. Measure new members separately, because an average over everyone hides them.

**"What do you log, and why?"** The features, including which were missing, the model version and fallback step, the items shown with positions and scores, and the latency, under a request id that outcomes join to later. It explains failures and becomes the next training set.

## Try it

1. A bank checks card payments in 100 milliseconds. What should happen when the model is down?
2. Which stage of the funnel would you improve if good items never appear at all?
3. Each request calls 8 services, each slow on 0.5% of calls. How often is a request delayed by at least one?
4. Peak traffic is 300 requests a second at 20 milliseconds of processor time each, on 16-core servers. How many servers, with a 60% target and one spare?
5. A shadow model's scores are all about 0.1 lower than in offline testing. What do you suspect?
6. Experiments "A" and "B" each run at 10% using `in_rollout`. About what share of members are in both?

## Worked answers

**1.** Decide in advance, and it depends on the cost of each mistake. Usually the payment goes ahead under simple rules: approve below a set amount, decline a few clear patterns such as a card used in two countries within an hour, and send the rest for a later check. Declining every payment would turn an outage into a disaster for customers. Log every decision made without the model, so that it can be reviewed when the model returns.

**2.** The first stage, candidate generation. If good items never reach the ranker, no ranking can show them. Measure the first stage's recall on what users went on to choose, and add or widen sources.

**3.** $1 - 0.995^8 \approx 3.9\%$, about one request in 25.

**4.** $300 \times 0.02 = 6$ busy cores; at 60%, 10 cores; one 16-core server plus a spare makes 2.

**5.** A feature read differently in serving, such as a missing value replaced by a different default, a unit change, or a store that returns stale data. Compare the logged features with a rebuild of the training features for the same requests, as in Chapter 3. A shift in every score is rarely the model itself.

**6.** About 1%, since the two experiments hash independently: 10% of 10%.

## Summary

Decide first how fresh the answer must be: compute in a nightly batch whatever yesterday's facts can answer, and on request only what must be fresh. Publish each batch by checking it against the last and switching a pointer. Narrow millions of items in stages: cheap sources find candidates, a careful model ranks them, and exact rules finish the list; measure the first stage's recall on its own. Write the latency budget as a percentile and split it between the steps. Fan-out makes tails common, so fetch in parallel with a deadline and use the training defaults for anything late, logging what was missing. Cache facts according to how fast they change. Build a ladder of fallbacks that ends in an answer needing no server, and watch how often each step answers. Size servers from peak traffic, processor time and a busy share well below full. Ship models as packages that check their features at start-up. Go live through shadow mode, a small stable share chosen by hashing, and an experiment, with rollback as a setting. Finally, log what you served, with positions, versions and missing features, because it is both your evidence and your next training set.
